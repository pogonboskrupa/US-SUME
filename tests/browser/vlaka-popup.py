"""Popup vlake (v6.2.1): bez broja tačaka, nagib iz terena i za nacrtanu vlaku, smjer zadano prema
početku bez strelica, dvosmjer određuje projektant na karti pa ga klizačem dotjera, donji list na telefonu."""
import asyncio, importlib.util, os
from pathlib import Path
from playwright.async_api import async_playwright

spec = importlib.util.spec_from_file_location('u', Path(__file__).with_name('ui-editor.py'))
u = importlib.util.module_from_spec(spec); spec.loader.exec_module(u)
SNIMI = os.environ.get('SNIMI')
# Vlaka od 1000 m prema sjeveru, nacrtana (bez GPS visina); teren raste 25 %.
SEED = """()=>{const st=1/111194.93;_msrDemElevTacka=async(la,lo)=>400+(la-44.9)/st*.25;
_projekti=[{id:'P',odjel:'78',gj:'Risovac Krupa',korisnik_id:sbUser.id,clanovi:[]}];_aktivniProjektId='P';
_applyVlakeRows([{nm:'T1',br:1,kr:0,projekt_id:'P',korisnik_id:sbUser.id,lager:'L3',pts:Array.from({length:41},(_,i)=>({la:44.9+i*25*st,lo:16}))}]);
switchTab('karta');map.setView([44.9045,16],15,{animate:false});showVlakaPopup(0,L.latLng(44.9045,16))}"""


async def main():
    async with async_playwright() as p:
        for w, h, tema in ((360, 740, 'night'), (320, 600, 'day'), (1280, 800, 'night')):
            b, g, err = await u.pokreni(p, {'sumarija': 'Krupa'})
            await g.set_viewport_size({'width': w, 'height': h})
            await g.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            await g.evaluate(SEED)
            await g.wait_for_function("/2[45] %/.test(document.querySelector('.vp-tiles').innerText)", timeout=9000)
            t = await g.inner_text('#vlaka-popup')
            assert 'tačaka' not in t.lower() and 'Lager L3' in t, t
            assert await g.get_attribute('[data-dir=start]', 'aria-pressed') == 'true'
            strelice = "vlake[0]._directionMarkers.map(m=>m._directionSign)"
            assert await g.evaluate(strelice) == [], 'strelice su zadano isključene'
            await g.click('.vp-dir-h label'); assert await g.evaluate(strelice) == [-1, -1]
            await g.click('[data-dir=both]'); assert await g.evaluate('VlakaDirection.isPicking()')
            await g.wait_for_timeout(200); await g.evaluate("()=>{map.fire('click',{latlng:L.latLng(vlake[0].pts[30].la,16)})}")
            await g.evaluate("()=>{map.setView([44.9045,16],15,{animate:false});showVlakaPopup(0,L.latLng(44.9045,16))}"); await g.wait_for_selector('.vp-dir-range')
            m = await g.evaluate("VlakaDirection.splitFor(vlake[0]).atM"); assert abs(m - 750) < 12, m
            assert await g.evaluate(strelice + ".filter(x=>x===0).length") == 1
            if SNIMI: await g.wait_for_timeout(400); await g.screenshot(path=f'{SNIMI}/popup-{w}-{tema}.png')
            r = await g.evaluate("""(()=>{const e=document.getElementById('vlaka-popup'),r=e.getBoundingClientRect(),a=document.getElementById('action-bar').getBoundingClientRect();
              return {van:r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight,preko:e.scrollWidth-e.clientWidth,traka:innerWidth<=640&&a.height&&r.bottom>a.top,visina:r.height,
              male:[...e.querySelectorAll('button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43).map(b=>b.innerText||b.className),odsjecen:[...e.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)}})()""")
            assert not r['van'] and r['preko'] <= 1 and not r['traka'] and not r['male'] and not r['odsjecen'], (w, r)
            # Projektant pomjera mjesto; prelazak na drugi smjer i nazad ga čuva.
            await g.evaluate("(()=>{const s=document.querySelector('.vp-dir-range');s.value=60;s.dispatchEvent(new Event('input'))})()")
            x = await g.inner_text('.vp-dir-txt'); assert 598 <= int(x.split(' m')[0]) <= 602, x
            await g.click('[data-dir=end]'); assert await g.evaluate(strelice) == [1, 1]
            await g.click('[data-dir=both]'); assert abs(await g.evaluate("VlakaDirection.splitFor(vlake[0]).atM") - 600) < 3
            await g.click('.vp-dir-h label'); assert await g.evaluate(strelice) == []
            await g.click('.vp-dir-h label'); assert abs(await g.evaluate("VlakaDirection.splitFor(vlake[0]).atM") - 600) < 3
            # Studio: promjena pravca usred crtanja, olovka ostaje spuštena.
            await g.evaluate("()=>{closeVlakaPopup();vlakeStudioOpen();_vsdSel=0;_vsdPen=true;_vsdRender()}"); await g.wait_for_timeout(200)
            await g.click('.vsd-ds'); assert await g.evaluate("_vsdPen&&Math.abs(VlakaDirection.splitFor(vlake[0]).atM-1000)<3")
            if SNIMI: await g.screenshot(path=f'{SNIMI}/studio-{w}-{tema}.png')
            assert not err, err
            await b.close()
        print('OK popup vlake: nagib, smjer, dvosmjer, 360/320/1280')

asyncio.run(main())
