"""v6.7.5: na desktopu se u Studiju uređuje vlaka SNIMLJENA na terenu (stotine GPS tačaka, krak bez upisanog
spoja, kako stiže sa servera): izbor dijela mišem, brisanje, uglačavanje, Ctrl+Z; spoj kraka i krajevi ostaju."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = runpy.run_path(str(Path(__file__).with_name('studio-desktop-644.py')), run_name='x')
UIE, SNIMI = T['D']['UIE'], os.environ.get('SNIMI')
# T1: 400 m na sjever, tačka na 2 m sa šumom, u sredini stajanje (40 tačaka u mjestu); krak kreće sa 200 m.
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
let r=7;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5},M=1/111195,kx=Math.cos(44.9*Math.PI/180),t=(x,y)=>({la:44.9+y*M,lo:16+x*M/kx,al:300,ac:6,t:1.7e9});
const a=[];for(let y=0;y<=400;y+=2){a.push(t(y&&y<400&&y!==200?rn()*3:0,y));if(y===100)for(let i=0;i<40;i++)a.push(t(rn()*5,100+rn()*5))}
const k=[];for(let x=0;x<=80;x+=2)k.push(t(x,200+x*.3));
_applyVlakeRows([{id:'a1',rev:3,updated_at:'2026-12-24T10:00:00Z',nm:'T1',br:1,kr:0,projekt_id:'P',korisnik_id:me,pts:a},{id:'a2',rev:1,updated_at:'2026-12-24T10:00:00Z',nm:'T1.1',br:1,kr:1,projekt_id:'P',korisnik_id:me,pts:k}]);
switchTab('karta');map.setView([44.9018,16.0005],18,{animate:false});rndList()}"""
# spoj kraka je na istoj tački, krajevi su na svom mjestu
SPOJ = """()=>{const v=vlake.find(x=>x.nm==='T1'),k=vlake.find(x=>x.nm==='T1.1'),q=v.pts[k.junctionOnParent],M=111195,z=v.pts.at(-1);
return !!q&&q.la===k.pts[0].la&&q.lo===k.pts[0].lo&&Math.abs((z.la-44.9)*M-400)<.01&&Math.abs(v.pts[0].la-44.9)<1e-9&&v.poly.getLatLngs().length===v.pts.length}"""


async def jedan(p, tema):
    b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
    await page.set_viewport_size({'width': 1366, 'height': 768}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
    await ev(SEED); await page.wait_for_timeout(500)
    n = lambda: ev("vlake.find(v=>v.nm==='T1').pts.length")
    duz = lambda: ev("calcL(vlake.find(v=>v.nm==='T1').pts)")

    async def slika(ime):
        await page.wait_for_timeout(350)
        if SNIMI: await page.screenshot(path=f'{SNIMI}/s675-{tema}-{ime}.png')

    async def panel():
        m = await ev("()=>{const e=document.getElementById('vsd-panel');return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('.vsd-uredi button')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.innerText)]}")
        assert m[0] <= 0 and not m[1], m

    async def rucka(uz, shift=False):   # klik na ručku najbližu zadanoj udaljenosti od početka
        xy = await ev("""y=>{const v=vlake[_vsdSel],h=_vsdHandles.map(m=>[m,Math.abs((m.getLatLng().lat-44.9)*111195-y)]).sort((a,b)=>a[1]-b[1])[0][0],r=h.getElement().getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}""", uz)
        if shift: await page.keyboard.down('Shift')
        await page.mouse.click(*xy)
        if shift: await page.keyboard.up('Shift')
        await page.wait_for_timeout(150)
    await ev("()=>{vlakeStudioOpen();map.setView([44.9018,16.0005],18,{animate:false});_vsdSelect(vlake.findIndex(v=>v.nm==='T1'),false)}"); await page.wait_for_timeout(500)
    n0, d0 = await n(), await duz()
    assert await ev(SPOJ), 'spoj kraka sa servera nije prepoznat'
    # Izbor jedne tačke i brisanje, iako vlaka ima krak
    await rucka(60); assert await page.locator('.vsd-h.izb').count() == 1 and 'Izabrana tačka' in await page.inner_text('.vsd-uredi')
    await panel(); r = await ev("(()=>{const v=vlake[_vsdSel],k=StudioU.uvijek()[0];return [..._vsdRaspon(v,k),k]})()")
    assert r[1] - r[0] > 3, 'između vidljivih tačaka su skrivene'
    await page.keyboard.press('Delete'); assert await n() == n0 - (r[1] - r[0] - 1) and await ev(SPOJ), (n0, await n(), r)   # nestaje sve do susjednih vidljivih
    await page.keyboard.press('Delete'); assert await n() < n0 - (r[1] - r[0]) and await ev(SPOJ), 'Delete se može ponavljati'
    await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); assert await n() == n0 and await ev(SPOJ)
    # Povlačenje: skrivene tačke idu za njom (nema šiljka), i kad se linija uhvati između vidljivih tačaka
    for na_liniji in (False, True):
        await page.keyboard.press('Escape') if await page.locator('.vsd-h.izb').count() else None
        q = await ev("""nl=>{const v=vlake[_vsdSel],l=_vsdRaspon.l.i.filter(k=>v.pts[k].la>44.9+230/111195),k=nl?Math.round((l[1]+l[2])/2):l[2],c=map.latLngToContainerPoint([v.pts[k].la,v.pts[k].lo]),r=document.getElementById('map').getBoundingClientRect();return [c.x+r.x,c.y+r.y]}""", na_liniji)
        await page.mouse.move(q[0] - 3, q[1]); await page.mouse.move(*q); await page.wait_for_timeout(120)
        assert await page.locator('.vsd-hv').count() == (1 if na_liniji else 0)
        await page.mouse.down(); await page.mouse.move(q[0] + 25, q[1], steps=5); await page.mouse.move(q[0] + 50, q[1], steps=5); await page.mouse.up(); await page.wait_for_timeout(200)
        x = await ev("(()=>{const v=vlake[_vsdSel],P=v.pts.map(p=>map.latLngToContainerPoint([p.la,p.lo])),k=StudioU.uvijek()[0],[a,b]=_vsdRaspon(v,k);let m=0;for(let i=a+1;i<=b;i++)m=Math.max(m,Math.hypot(P[i].x-P[i-1].x,P[i].y-P[i-1].y));return [Math.max(...P.map(p=>p.x))+document.getElementById('map').getBoundingClientRect().x,m,b-a,Math.min(P[k].x-P[a].x,P[k].x-P[b].x)]})()")
        assert abs(x[0] - q[0] - 50) < 6 and x[2] > 3 and x[1] < 45 and x[3] > 30, (na_liniji, q, x)
        assert await n() in (n0, n0 + 1) and await ev(SPOJ)
        await slika('povuceno'); await page.keyboard.press('Control+z'); assert await n() == n0 and abs(await duz() - d0) < 1e-6
    # Bez izabrane tačke Delete ne dira vlaku
    await page.keyboard.press('Escape') if await page.locator('.vsd-h.izb').count() else None
    await page.keyboard.press('Delete'); assert await n() == n0 and not await ev("document.getElementById('dlg-sheet').classList.contains('show')")
    # Dio preko čvorišta: briše se sve osim tačke u kojoj počinje krak
    await rucka(170); await rucka(230, True); await panel(); await slika('dio')
    t = await page.inner_text('.vsd-uredi'); assert 'Izabran dio' in t and 'Obriši dio' in t, t
    await page.get_by_role('button', name='Obriši dio').click()
    assert n0 - await n() > 20 and await ev(SPOJ), await n()
    await page.keyboard.press('Control+z'); assert await n() == n0 and await ev(SPOJ)
    # Tačka spoja se ne briše
    await rucka(200); await page.keyboard.press('Delete'); assert await n() == n0; await page.keyboard.press('Escape')
    assert await ev('_vsdOn') and await page.locator('.vsd-h.izb').count() == 0, 'Esc prvo poništi izbor'
    # Uglačavanje: pregled, klizač, Odustani, Primijeni
    await page.keyboard.press('g'); await panel(); await slika('ugladi')
    i1 = await page.inner_text('#vsd-ugl-info'); assert 'tačaka' in i1, i1
    await page.locator('.vsd-ugl input').first.fill('0'); assert await page.inner_text('#vsd-ugl-krug') == 'isklj.' and await page.inner_text('#vsd-ugl-info') != i1
    assert await n() == n0, 'pregled ne mijenja vlaku'
    await page.get_by_role('button', name='Odustani').click(); assert await n() == n0 and await page.locator('.vsd-ugl').count() == 0
    await page.keyboard.press('g'); await page.get_by_role('button', name='Primijeni').click()
    n1, d1 = await n(), await duz()
    assert n1 < n0 / 2 and abs(d1 - 400) < 12 < d0 - 400 and await ev(SPOJ), (n0, d0, n1, d1)
    assert await ev("_OL.loadQueue().length>=0&&!!Object.keys(_vlakaSaveTimers).length"), 'izmjena se sprema'
    await slika('uglacano')
    await page.keyboard.press('Control+z'); assert await n() == n0 and abs(await duz() - d0) < 1e-6 and await ev(SPOJ)
    # Uglačava se samo izabrani dio: ostatak ostaje isti
    await rucka(80); await rucka(150, True); await page.keyboard.press('g'); assert 'izabrani dio' in await page.inner_text('.vsd-uredi')
    rep = "()=>vlake.find(v=>v.nm==='T1').pts.filter(p=>p.la>44.9+155/111195).map(p=>p.la+','+p.lo).join()"; r0 = await ev(rep)
    await page.keyboard.press('Enter'); assert await n() < n0 - 40 and await ev(rep) == r0 and await ev(SPOJ)
    # Povlačenje ručke i dalje radi, povučena tačka ostaje izabrana
    q = await ev("()=>{const r=_vsdHandles.map(m=>[m,Math.abs((m.getLatLng().lat-44.9)*111195-270)]).sort((a,b)=>a[1]-b[1])[0][0].getElement().getBoundingClientRect();return [r.x+7,r.y+7]}")
    await page.mouse.move(*q); await page.mouse.down(); await page.mouse.move(q[0] + 40, q[1], steps=4); await page.mouse.up(); await page.wait_for_timeout(150)
    assert await page.locator('.vsd-h.izb').count() == 1, 'povučena tačka ostaje izabrana za Delete'
    # Uređena vlaka ide na server kao ista vlaka
    await ev("()=>vlakeStudioClose()"); await page.wait_for_timeout(2800)
    q = await ev("_OL.loadQueue().filter(o=>o.type==='upsert_vlaka'&&o.payload.nm==='T1').map(o=>[o.payload.id,o.payload.pts.length===vlake.find(v=>v.nm==='T1').pts.length])")
    assert q == [['a1', True]], q
    assert not err, err
    await b.close()


async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 'night'), jedan(p, 'day'))
    print('OK studio: uređivanje snimljene vlake (izbor dijela, brisanje, uglačavanje, spoj kraka)')

if __name__ == '__main__':
    asyncio.run(main())
