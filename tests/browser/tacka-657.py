"""v6.5.7: koordinatni sistem se bira u Meniju i vrijedi svuda; modal tačke ostaje nizak; kartica tačke; boja mjerenja."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent
g = runpy.run_path(str(D / 'ui-editor.py'), run_name='u')
MJERE = runpy.run_path(str(D / 'kartice-karta-656.py'), run_name='u')['MJERE'].replace('39.5', '35.5')
SNIMI, SIROK = os.environ.get('SNIMI'), os.environ.get('SIROK')

async def main():
    async with async_playwright() as p:
        for w, tema in ((320, 'night'), (360, 'day'), (1366, 'night')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': w, 'height': 740})
            if SIROK: await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
            await page.evaluate("()=>{gpsOn=true;lastP={la:44.88,lo:16.15,al:200,ac:6};_lastGpsFixTime=Date.now();map.setView([44.88,16.15],16,{animate:false})}")
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def mjeri(sel, h, n):
                await page.wait_for_timeout(350)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/t657-{w}-{n}.png')
                m = await page.evaluate(MJERE, sel)
                assert m['h'] <= h and not m['van'] and not m['niska'] and not m['sece'], (w, n, m)
            await page.evaluate("_izmjeriPick('tacka')"); await mjeri('#tacka-modal', 164, 'modal-izmjeri')
            await page.evaluate("()=>{_tackaCancelModal();addTacka()}")   # iz Moje lokacije i Terena izbor "Ovdje" ostaje
            await mjeri('#tacka-modal', 164, 'modal')
            assert await page.locator('#tacka-modal input').count() == 1, 'modal bez izbora sistema'
            await page.fill('#tacka-nm-input', 'Kamen <b>'); await page.locator('#tacka-btn-confirm').click()
            await page.wait_for_function('_tacke.length===1'); await page.wait_for_timeout(500)
            for natpis, y, x, prvi in (('MGI zona 5', 'Y', 'X', '559'), ('WGS 84', 'Š', 'D', '44.88'), ('MGI zona 6', 'Y', 'X', '635')):
                await page.evaluate("()=>{toggleMenuDropdown()}"); await page.locator('#menu-postavke').click(); await page.locator('#post-bg [data-t=izgled]').first.click(); await page.locator('#post-bg [data-a=koord]').click()
                await page.wait_for_timeout(350)
                if SNIMI and prvi == '559': await page.screenshot(path=f'{SNIMI}/t657-{w}-izbor.png')
                await page.locator('#dlg-sheet button', has_text=natpis).click(); await page.wait_for_timeout(500)
                assert natpis in await page.locator('#post-bg [data-a=koord] em').text_content(); await page.locator('#post-bg .pst-x').click()
                r = await page.evaluate("()=>{const t=i=>document.getElementById(i)?.textContent.replace(/\\s/g,'')||'';const l=[...document.querySelectorAll('#nv-koord .nv-lbl')].map(e=>e.textContent);return {l,y:t('omgi-y'),dsk:t('dsk-xy'),kopija:_tackaKoordTxt(44.88,16.15).txt,k:document.getElementById('nv-koord').scrollWidth-document.getElementById('nv-koord').clientWidth}}")
                assert r['l'] == [y, x] and r['y'].startswith(prvi) and r['k'] <= 1 and (w < 1000 or r['dsk'].startswith(y + prvi)), (natpis, r)
                assert prvi in r['kopija'], r
                await page.evaluate("()=>{_tacke[0].marker.openPopup()}"); await mjeri('.leaflet-popup', 320, 'kartica-' + prvi)
                assert prvi in await page.locator('.ks-koo').inner_text()
                await page.evaluate("()=>{map.closePopup();switchTab('teren')}"); await page.wait_for_timeout(200)
                assert (await page.locator('#trn-y').inner_text()).replace('\u00a0', '').startswith(prvi)
                await page.evaluate("()=>{switchTab('karta')}"); await page.wait_for_timeout(150)
            assert await page.evaluate("localStorage.getItem('tvlake_koord_sistem')") == 'z6'
            # v6.6.3: ni najduži brojevi se ne smiju odsjeći u traci koordinata, ni uz širi font telefona
            if w < 1000:
                for font in ('', 'DejaVu Sans'):
                    if font: await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
                    t = await page.evaluate("()=>{const s={'nv-val':'1208 m','omgi-y':'6\u00a0488\u00a0888','omgi-x':'4\u00a0988\u00a0888','map-scale-val':'200\u00a0000'};for(const k in s)document.getElementById(k).textContent=s[k];return [...document.querySelectorAll('#nv-badge .nv-cell')].map(c=>c.scrollWidth-c.clientWidth)}")
                    assert max(t) <= 1, (w, font, t)
            assert await page.evaluate('_msrColor') == '#fcd34d'
            assert not err, err
            await b.close()
    print('OK koordinatni sistem iz Menija, tačka i zadana boja')
if __name__ == '__main__':
    asyncio.run(main())
