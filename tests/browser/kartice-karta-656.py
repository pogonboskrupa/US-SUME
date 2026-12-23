"""v6.5.6: kartica sačuvanog mjerenja i fotografije na karti, slika preko ekrana, tačka mjerenja sa GPS-a."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SNIMI = os.environ.get('SNIMI')
SEED = '''()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const x=c.getContext('2d');x.fillStyle='#5a7d4a';x.fillRect(0,0,300,400);const U=c.toDataURL('image/jpeg');
gpsOn=true;lastP={la:44.881,lo:16.152,al:200,ac:6};_lastGpsFixTime=Date.now();map.setView([44.88,16.15],17,{animate:false});_msrFetchElev=async(la)=>200+(la-44.88)*30000;
[1,2].forEach(i=>_locFotos.push({la:44.88,lo:16.15,ts:1790000000000+i,thumb:U,full:U,opis:i===1?'Loš šumski red, Visok panj, Bespravna sječa uz put':'',odjel:'105',gj:'GRMEČ JASENICA',ac:6}));
_sharedFotos.push({la:44.88,lo:16.15,ts:1790000000009,thumb:U,full:U,korisnik_id:'k1'});kolegeMap.k1={ime:'Ana Anić'};
const P=a=>a.map(([lat,lng,elev])=>({lat,lng,elev}));
_msrRegistry.push({id:'a',name:'Sječina <b>',mode:'area',pts:P([[44.8795,16.149,200],[44.8805,16.1492,210],[44.8804,16.1512,215],[44.8794,16.151,205]]),color:'#5eead4',gj:'GRMEČ JASENICA',odjel:'105',date:'2026-12-20'},
{id:'d',name:'Put',mode:'dist',pts:P([[44.8795,16.149,200],[44.8805,16.1492,210]]),color:'#f97316',date:'2026-12-20'},{id:'n',name:'Strana',mode:'nagib',pts:P([[44.8795,16.149,200],[44.8805,16.149,220]]),color:'#f97316',date:'2026-12-20'});_msrDrawAllSaved();}'''
MJERE = '''sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect(),v=[...e.querySelectorAll('button')].filter(x=>x.offsetParent&&!x.disabled);
return {h:r.height,van:r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight+1,niska:v.filter(x=>x.getBoundingClientRect().height<39.5||x.getBoundingClientRect().width<39.5).map(x=>x.textContent||x.id),
sece:[...e.querySelectorAll('button span,.trp-c b')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!=='inline').map(x=>x.textContent)}}'''

async def main():
    async with async_playwright() as p:
        for w, tema in ((320, 'night'), (360, 'day'), (1366, 'day')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': w, 'height': 740})
            if os.environ.get('SIROK'): await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
            await page.evaluate(SEED); await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def kartica(sel, najvise, n):
                await page.wait_for_timeout(400)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/k656-{w}-{n}.png')
                m = await page.evaluate(MJERE, sel)
                assert m['h'] <= najvise + (15 if os.environ.get('SIROK') else 0) and not m['van'] and not m['niska'] and not m['sece'], (w, n, m)
            ocek = {'a': ('1.77 ha', '541 m', '4'), 'd': ('112 m', '↑ 10 m', '↓ 0 m'), 'n': ('+18.0 %', '111 m', '+20 m')}
            for i, c in ocek.items():
                await page.evaluate("i=>{const m=_msrRegistry.find(x=>x.id===i);_msrOpenPopupNa(m,L.latLng(44.8795,16.149))}", i)
                await kartica('.leaflet-popup', 280, 'm-' + i)
                assert tuple(await page.locator('.trp-c b').all_inner_texts()) == c, await page.locator('.trp-c b').all_inner_texts()
                assert await page.locator('.trp-sporedno button').count() == (3 if i == 'a' else 4)
            # Vodi me ide do najbliže tačke mjerenja; brisanje pita
            await page.locator('.trp-vodi').click()
            assert await page.evaluate('Explorer.active&&Math.abs(Explorer.destination.la-44.8805)<1e-6'); await page.evaluate('stopTackaNav()')
            await page.evaluate("()=>{_msrAskDelete('d')}"); await page.locator('#dlg-cancel').click()
            assert await page.evaluate("_msrRegistry.length") == 3
            await page.wait_for_timeout(500)
            await page.evaluate("()=>{_msrAskDelete('d')}"); await page.locator('#dlg-ok').click()
            await page.wait_for_function("_msrRegistry.length===2"); await page.wait_for_timeout(450)

            # Fotografija: moja sa opisom, bez opisa, kolegina
            for ts, moja, n in ((1790000000001, 'true', 4), (1790000000002, 'true', 4), (1790000000009, 'false', 3)):
                await page.evaluate(f"()=>{{map.setView([44.88,16.15],17,{{animate:false}});window._fm=L.marker([44.88,16.15]).addTo(map);_setupFotoPopup(_fm,0,44.88,16.15,{ts},_locFotos[0].full,{moja},false);_fm.openPopup()}}")
                await kartica('.leaflet-popup', 385, f'f-{ts % 10}')
                t = await page.locator('.fpk').inner_text()
                assert await page.locator('.fpk .trp-sporedno button').count() == n and ('Ana Anić' in t) == (moja == 'false') and 'od tebe' in t, t
                await page.evaluate("()=>{map.closePopup();map.removeLayer(_fm)}")

            # Preko ekrana: slika, podaci i radnje se ne preklapaju
            await page.evaluate("()=>{openFotoFullscreen(1790000000001,false)}"); await page.wait_for_timeout(300)
            if SNIMI: await page.screenshot(path=f'{SNIMI}/k656-{w}-puna.png')
            r = await page.evaluate("()=>{const q=i=>document.getElementById('foto-fullscreen-'+i).getBoundingClientRect();return {img:q('img').height,red:['img','opis','meta','akcije'].map(q).every((x,i,a)=>!i||x.top>=a[i-1].bottom-1),dno:q('akcije').bottom<=innerHeight,vrh:q('close').bottom<=q('img').top+60}}")
            assert r['img'] > 250 and r['red'] and r['dno'], (w, r)
            await page.locator('#foto-fullscreen-akcije button', has_text='Opis').click(); await page.locator('#fop-bg').wait_for()
            await page.evaluate("document.getElementById('fop-bg').remove()")

            # Tačka tamo gdje stojim: tačno na GPS poziciji, stara pozicija se odbija
            await page.evaluate("()=>{_izmjeriPick('area')}")
            if w < 900:
                await page.locator('#btn-msr-gps').click()
                assert await page.evaluate("_msrPts.length===1&&_msrPts[0].lat===44.881&&_msrPts[0].lng===16.152")
                await page.evaluate("()=>{_lastGpsFixTime=Date.now()-9e4}"); await page.locator('#btn-msr-gps').click()
                assert await page.evaluate("_msrPts.length") == 1
            assert not err, err
            await b.close()
    print('OK kartice mjerenja i fotografije')
if __name__ == '__main__':
    asyncio.run(main())
