"""v6.5.8: Studio na desktopu — pokrivenost odjela, paralelna vlaka, okretanje smjera, upis dužine, granica nagiba; telefon bez toga."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = runpy.run_path(str(Path(__file__).with_name('studio-desktop-644.py')), run_name='x')
UIE, SNIMI = T['D']['UIE'], os.environ.get('SNIMI')
# Granica odjela 600 × 600 m sa T1 uz lijevi rub; T1 ide pravo na sjever
GR = """()=>{const kx=Math.cos(44.9*Math.PI/180);window._R=[[44.8995,15.9990],[44.8995,16.0066],[44.9049,16.0066],[44.9049,15.9990]];_projGranica=()=>_R;
const i=vlake.findIndex(v=>v.nm==='T1');vlake[i].pts=[0,.0015,.003,.0045].map(d=>({la:44.9+d,lo:16,al:0}));const k=vlake.find(v=>v.nm==='T1.1');k.pts[0]={la:44.903,lo:16,al:0};k.junctionOnParent=2;[vlake[i],k].forEach(v=>v.poly.setLatLngs(v.pts.map(p=>[p.la,p.lo])));}"""

async def main():
    async with async_playwright() as p:
        for tema in ('night', 'day'):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': 1366, 'height': 768}); await ev(T['SEED']); await ev(GR); await page.wait_for_timeout(400)
            await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
            await ev("()=>{vlakeStudioOpen();_vsdSelect(vlake.findIndex(v=>v.nm==='T1'),false)}")
            await page.wait_for_function("StudioD.stanje().stanje==='ok'")
            px = lambda la, lo: ev("([a,b])=>{const c=map.latLngToContainerPoint([a,b]),r=map.getContainer().getBoundingClientRect();return [c.x+r.left,c.y+r.top]}", [la, lo])
            async def mis(la, lo, dx=0, dy=0):   # preglednik pomak miša isporučuje sa sljedećom slikom; tipka zna stići prije njega
                for i in range(60):
                    x, y = await px(la, lo); await page.mouse.move(x + dx + i % 2, y + dy); await page.wait_for_timeout(60)
                    q = await ev("([x,y])=>{const r=map.getContainer().getBoundingClientRect(),q=window.__mis;return [!!q&&Math.hypot(q.x+r.left-x,q.y+r.top-y)<3&&!_vsdOkvir,q,_vsdOkvir]}", [x + dx, y + dy])
                    if q[0]: return x + dx, y + dy
                raise AssertionError(('miš nije stigao', x + dx, y + dy, q))
            await ev("()=>{map.on('mousemove',e=>{window.__mis=e.containerPoint})}")
            async def slika(n):
                await page.wait_for_timeout(300)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/s658-{tema}-{n}.png')
            # Pokrivenost se slaže sa nezavisnim računom (tačke mreže do bafera), i ništa u panelu ne ispada
            s = await ev("""()=>{const kx=Math.cos(44.9*Math.PI/180)*111195,L=vlake.filter(v=>v.projektId==='P').map(v=>v.pts.map(p=>[p.lo*kx,p.la*111195]));let n=0,ok=0;
              for(let a=.5;a<100;a++)for(let c=.5;c<100;c++){const x=(15.999+.0076*c/100)*kx,y=(44.8995+.0054*a/100)*111195;n++;if(L.some(P=>P.some((q,i)=>{if(!i)return 0;const o=P[i-1],dx=q[0]-o[0],dy=q[1]-o[1],t=Math.max(0,Math.min(1,((x-o[0])*dx+(y-o[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-o[0]-t*dx,y-o[1]-t*dy)<=bufRadius})))ok++}
              return [StudioD.stanje().pct,ok/n*100]}""")
            assert abs(s[0] - s[1]) < 1.5, s
            await page.keyboard.press('u'); await slika('pokrivenost')
            m = await ev("()=>{const e=document.getElementById('vsd-panel'),r=e.getBoundingClientRect();return {sire:e.scrollWidth-e.clientWidth,sece:[...e.querySelectorAll('button')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.textContent),t:document.getElementById('vsd-pok').innerText}}")
            assert m['sire'] <= 0 and not m['sece'] and 'Bez vlake' in m['t'], m
            await page.get_by_text('Sljedeći', exact=True).click()
            # Paralelna: 80 m desno od T1, bez petlji; upisan broj pobjeđuje miša; Esc ne ostavlja ništa
            await ev("()=>{map.setView([44.9022,16.002],17,{animate:false})}"); await page.wait_for_timeout(400)
            n = await ev('vlake.length'); await page.keyboard.press('p')
            x, y = await mis(44.902, 16.0012)
            assert ' m od T1' in await page.locator('.vsd-kur').inner_text()
            await page.keyboard.press('Escape'); assert await ev('_vsdOn&&!StudioD.radi()&&vlake.length') == n
            await page.keyboard.press('p'); await mis(44.902, 16.0012, 1); await page.keyboard.type('80'); await slika('paralelna')
            await page.mouse.click(x, y); await page.locator('#dlg-ok').click(); await page.wait_for_timeout(300)
            r = await ev("()=>{const v=vlake.at(-1),t=vlake.find(q=>q.nm==='T1'),l=turf.lineString(t.pts.map(p=>[p.lo,p.la]));const d=v.pts.map(p=>turf.pointToLineDistance([p.lo,p.la],l,{units:'meters'}));return [v.nm,Math.min(...d),Math.max(...d),v.pts[0].lo>16,calcL(v.pts),vlake[_vsdSel]===v]}")
            assert r[0] == 'T3' and abs(r[1] - 80) < 1.5 and abs(r[2] - 80) < 1.5 and r[3] and 480 < r[4] < 510 and r[5], r
            # Okretanje: krak ostaje na istom čvoru, Ctrl+Z vraća
            await ev("()=>{_vsdSelect(vlake.findIndex(v=>v.nm==='T1'),false)}"); await page.keyboard.press('r')
            q = "()=>{const v=vlake.find(q=>q.nm==='T1'),k=vlake.find(q=>q.nm==='T1.1');return [v.pts[0].la,k.junctionOnParent,v.pts[k.junctionOnParent].la===k.pts[0].la]}"
            assert await ev(q) == [44.9045, 1, True], await ev(q)
            await page.keyboard.press('Control+z'); assert await ev(q) == [44.9, 2, True], await ev(q)
            # Upisana dužina: 50 pa Enter u smjeru miša
            await page.keyboard.press('c'); await mis(44.9049, 16.0, 0, -1); await page.keyboard.type('50'); await page.wait_for_function("document.querySelector('.vsd-kur')?.innerText.includes('50 m')",timeout=8000)
            assert '50 m' in await page.locator('.vsd-kur').inner_text(); await page.keyboard.press('Enter')
            assert await ev("()=>{const p=vlake[_vsdSel].pts,n=p.length;return n===5&&Math.abs(dst(p[n-1].la,p[n-1].lo,p[n-2].la,p[n-2].lo)-50)<.5}")
            # Strmina preko granice se vidi prije klika
            await ev("()=>{_vsdVisina=(la,lo)=>400+(la-44.9)*111195*.35}"); await mis(44.9034, 16.0022); await page.locator('.vsd-kur.strmo').wait_for(state='attached',timeout=8000)
            assert await page.locator('.vsd-kur.strmo').count() == 1 and 'preko granice' in await page.locator('.vsd-kur').inner_text(); await slika('strmo')
            await page.keyboard.press('Escape'); await page.keyboard.press('i'); assert await ev('_ovlState.kont')
            await ev("()=>{vlakeStudioClose()}"); assert not await ev('_ovlState.kont'), 'sloj upaljen u Studiju se gasi'
            assert not err, err
            await b.close()
        # Telefon: Studio ostaje isti
        b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'})
        await page.set_viewport_size({'width': 360, 'height': 760}); await page.evaluate(T['SEED']); await page.evaluate("()=>{vlakeStudioOpen();_vsdSelect(0,false)}")
        assert await page.locator('#vsd-pok,.vsd-prikaz,.vsd-li .ng').count() == 0 and not err, err
        await b.close()
    print('OK studio na desktopu')
if __name__ == '__main__':
    asyncio.run(main())
