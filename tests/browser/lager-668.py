"""v6.6.8: lager kraka je na njegovom kraju; vlaka s jednog puta na drugi ima i drugi lager na drugom kraju."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = runpy.run_path(str(Path(__file__).with_name('studio-desktop-644.py')), run_name='x')
UIE, SNIMI = T['D']['UIE'], os.environ.get('SNIMI')
MK = """nm=>{const v=vlake.find(x=>x.nm===nm),g=m=>m&&map.hasLayer(m)?[m.getLatLng().lat,m.getLatLng().lng,m.getElement().innerText.trim()]:null;return {a:g(v.lagerMk),b:g(v.lagerMk2),l:v.lager,p:v.lagerPt,na:v.naPutu,k:v.pts.at(-1),s:v.pts[0]}}"""

async def main():
    async with async_playwright() as p:
        for tema, w, h in (('night', 320, 700), ('day', 360, 760), ('night', 1366, 768)):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': w, 'height': h}); await ev(T['SEED']); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'"); await page.wait_for_timeout(300)
            dlg = page.locator('#lager-dlg')
            async def otvori(nm):
                await ev("n=>{const i=vlake.findIndex(v=>v.nm===n),v=vlake[i];closeVlakaPopup();showVlakaPopup(i,L.latLng(v.pts[0].la,v.pts[0].lo))}", nm)
                await page.locator('#vlaka-popup .vp-b-lager').click(); await page.locator('#lager-input').wait_for(state='visible'); await page.wait_for_timeout(350)
            # Krak: jedan lager, uvijek na kraju; sam postaje "na putu"
            await otvori('T1.1'); t = await dlg.inner_text()
            assert 'Na kraju kraka' in t and not await page.locator('#ld-dodaj').is_visible() and await page.locator('#lager-input').input_value() == 'L2', t
            if SNIMI: await page.screenshot(path=f'{SNIMI}/l668-krak-{w}.png')
            await page.locator('#lager-input').fill('L9'); await dlg.get_by_text('Potvrdi').click(); await page.wait_for_timeout(300)
            m = await ev(MK, 'T1.1'); assert m['l'] == 'L9' and m['na'] and abs(m['a'][0] - m['k']['la']) < 1e-9 and abs(m['a'][1] - m['k']['lo']) < 1e-9 and m['b'] is None, m
            # Vlaka: početak, pa + drugi kraj; prijedlog je prvi slobodan
            await otvori('T1'); assert await page.locator('#lager-input').input_value() == 'L1' and 'Na početku vlake' in await dlg.inner_text()
            await page.locator('#ld-dodaj').click(); assert await page.locator('#lager-input2').input_value() == 'L2'
            for s in ('#lager-input', '#lager-input2', '#ld-pomjeri'):
                q = await page.locator(s).bounding_box(); assert q and q['x'] >= 0 and q['x'] + q['width'] <= w and q['y'] + q['height'] <= h, (s, q)
            if SNIMI: await page.screenshot(path=f'{SNIMI}/l668-vlaka-{w}.png')
            await page.locator('#lager-input2').fill('L5'); await page.keyboard.press('Enter'); await page.wait_for_timeout(300)
            m = await ev(MK, 'T1'); assert m['a'][2] and abs(m['a'][0] - m['s']['la']) < 1e-9 and abs(m['b'][0] - m['k']['la']) < 1e-9 and m['p']['l2'] == 'L5' and m['p']['a'] == 1 and m['p']['la'] == m['s']['la'], m
            if SNIMI: await ev("()=>{closeVlakaPopup();map.setView([44.9022,16.001],16,{animate:false})}"); await page.wait_for_timeout(300); await page.screenshot(path=f'{SNIMI}/l668-karta-{w}.png')
            # Pomjeranje prvog, stil i ponovno učitavanje ne gube drugi; prvi ručno pomjeren ostaje gdje je
            await ev("()=>{const v=vlake.find(x=>x.nm==='T1');v.lagerPt=_lagPtNovo(v,{la:44.9001,lo:16.001});updateVlakaLabel(vlake.indexOf(v));VlakaLager.refresh()}")
            m = await ev(MK, 'T1'); assert m['a'][:2] == [44.9001, 16.001] and m['b'] and m['p']['l2'] == 'L5' and 'a' not in m['p'], m
            r = await ev("()=>{const v=vlake.find(x=>x.nm==='T1'),q=_vlakaSyncPayload(v);return [q.lager,q.lager_pt.l2,_lagTxt(q)]}"); assert r == ['L1', 'L5', 'L1 / L5'], r
            # Pomjeranje kraja vlake nosi i drugi lager
            await ev("()=>{const v=vlake.find(x=>x.nm==='T1');v.pts.push({la:44.9055,lo:16.0004,al:0});updateVlakaLabel(vlake.indexOf(v))}"); m = await ev(MK, 'T1'); assert m['b'][0] == 44.9055, m
            # Srednja transportna: krak pri dnu ide bližem putu
            r = await ev("()=>{const v=vlake.find(x=>x.nm==='T1'),k={nm:'T1.8',kr:8,pts:[v.pts[2]]},L_=calcL(v.pts),d=_distToRoad(v.pts,2);const s=_distToMainRoad([v,k],k);const o=v.lagerPt;v.lagerPt=null;const bez=_distToMainRoad([v,k],k);v.lagerPt=o;return [s,bez,d,L_-d]}")
            assert abs(r[0] - min(r[2], r[3])) < 1e-6 and abs(r[1] - r[2]) < 1e-6 and r[0] < r[1], r
            # Isto se vidi u listi vlaka; prazno polje uklanja drugi lager
            await ev("()=>{switchTab('vlake');selI(vlake.findIndex(v=>v.nm==='T1'))}"); await page.wait_for_timeout(300)
            assert 'L1 / L5' in await page.locator('#vl').inner_text()
            await page.locator('#vl .vact', has_text='Lager').click(); await page.locator('#lager-input2').wait_for(state='visible')
            # Prozor sam označi prvo polje poslije 80 ms; to ne smije oteti fokus polju koje je korisnik već dodirnuo.
            await page.focus('#lager-input2'); await page.wait_for_timeout(200); assert await ev('document.activeElement.id') == 'lager-input2'
            await page.locator('#lager-input2').fill(''); await dlg.get_by_text('Potvrdi').click(); await page.wait_for_timeout(300)
            m = await ev(MK, 'T1'); assert m['b'] is None and not (m['p'] or {}).get('l2') and m['l'] == 'L1', m
            if w > 1000:   # Studio: dugme uz izabranu; okretanje ostavlja lagere na svojim putevima, Ctrl+Z vraća
                await ev("()=>{const v=vlake.find(x=>x.nm==='T1');v.lagerPt=_lagPtNovo(v,null,'L5');vlakeStudioOpen();_vsdSelect(vlake.indexOf(v),false)}")
                await page.locator('.vsd-mini', has_text='Lager').get_by_text('Lager').click(); await page.locator('#lager-input').wait_for(state='visible'); await dlg.get_by_text('Preskoči').click(); await page.wait_for_timeout(300)
                await page.keyboard.press('r'); m = await ev(MK, 'T1'); assert m['l'] == 'L5' and m['p']['l2'] == 'L1', m
                await page.keyboard.press('Control+z'); m = await ev(MK, 'T1'); assert m['l'] == 'L1' and m['p']['l2'] == 'L5', m
                if SNIMI: await page.screenshot(path=f'{SNIMI}/l668-studio.png')
            assert not err, err
            await b.close()
    print('OK lager na kraju kraka i na drugom kraju vlake')
if __name__ == '__main__':
    asyncio.run(main())
