"""Izmjeri: kompaktne kartice (v6.3.0), stvarni index.html, dodir, 360 i 320 px, noć i dan.

Čuva: kartice ostaju niske (karta se vidi), „Do križića“ prati kartu, nagib se ne zatvara sam nego
pokaže strminu i drugu tačku pusti da se premjesti, odjel se popuni iz granica, poslije čuvanja se
vraćaš na kartu, a X ne briše veće mjerenje bez pitanja.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

D = Path(__file__).parent
g = runpy.run_path(str(D / 'ui-editor.py'), run_name='u')
KML = runpy.run_path(str(D / 'teren-629.py'), run_name='u')['KML']
SNIMI = os.environ.get('SNIMI')
MJERE = """sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect(),v=[...e.querySelectorAll('button,label,input:not([type=checkbox]):not([type=range])')].filter(x=>x.offsetParent&&getComputedStyle(x).pointerEvents!=='none');
 return {h:Math.round(r.height),van:r.left<0||r.right>innerWidth||r.bottom>innerHeight+1,sire:e.scrollWidth-e.clientWidth,
 niska:v.filter(x=>x.getBoundingClientRect().height<35.5).map(x=>x.id||x.textContent.trim()),
 sece:v.filter(x=>x.tagName==='BUTTON'&&x.id!=='mqm-mjesto'&&x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.textContent.trim()),
 sudar:(()=>{const z=[...e.querySelectorAll('.msr-res,.msr-st,.msr-x,.msr-modes')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect());return z.some((a,i)=>z.some((b,k)=>k>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom&&b.top<a.bottom))})()}}"""


async def main():
    async with async_playwright() as p:
        for sirina, teme in ((360, ('night', 'day')), (320, ('day',))):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': sirina, 'height': 740})
            cdp = await page.context.new_cdp_session(page)
            await cdp.send('Emulation.setDeviceMetricsOverride', {'width': sirina, 'height': 740, 'deviceScaleFactor': 1, 'mobile': True})
            await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': True})
            assert await page.evaluate("matchMedia('(hover:none) and (pointer:coarse)').matches"), 'oponaša telefon'
            await page.evaluate("""k=>{gpsOn=true;lastP={la:44.88,lo:16.15,al:200,ac:6};_lastGpsFixTime=Date.now();
              window._visina={};_msrFetchElev=async(la,lo)=>200+(la-44.88)*30000;
              kmlLs.push({name:'Granice odjela.kml',_origName:'Granice odjela.kml',grp:L.featureGroup(),vis:false,_lijeno:true});
              localStorage.setItem(_LOCAL_KML_KEY,JSON.stringify({'Granice odjela.kml':{content:k}}));}""", KML)
            await page.evaluate("()=>_kmlLijenoUcitajSve()")
            await page.wait_for_timeout(2600)  # poruka o učitavanju sloja nestane prije snimaka

            async def mjeri(sel, najvise, n):
                m = await page.evaluate(MJERE, sel)
                assert await page.evaluate('innerWidth') == sirina
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/iz-{sirina}-{n}.png')
                assert m['h'] <= najvise and not m['van'] and m['sire'] <= 1 and not m['niska'] and not m['sece'] and not m['sudar'], (sirina, n, m)

            async def dodaj(la, lo):
                await page.evaluate("([a,o])=>{map.setView([a,o],17,{animate:false})}", [la, lo])
                await page.locator('#btn-msr-add').click()
                await page.wait_for_timeout(120)

            for tema in teme:
                await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
                t = lambda n: f'{tema}-{n}'
                await page.evaluate("()=>{_msrRegistry.length=0;switchTab('karta');map.setView([44.88,16.15],17,{animate:false})}")
                await page.locator('#ab-izmjeri').click()
                assert await page.locator('#ab-izmjeri-menu .abp-tile span').all_inner_texts() == ['Dužina', 'Površina', 'Nagib', 'Tačka', 'Moja']
                await mjeri('#ab-izmjeri-menu', 90, t('meni'))
                # Dužina
                await page.locator('#ab-izmjeri-menu .iz-dist').click()
                await mjeri('#mjtrg-panel', 118, t('duzina-prazna'))
                assert await page.locator('#btn-msr-undo').is_disabled()
                await dodaj(44.8800, 16.1500)
                await dodaj(44.8812, 16.1512)
                await page.evaluate("()=>{map.setView([44.8812,16.1530],17,{animate:false})}")
                await page.wait_for_timeout(150)
                st = await page.locator('#msr-st').inner_text()
                assert '↑ 36' in st and 'Do križića +142 m' in st, st
                assert await page.evaluate("!!_msrGum&&map.hasLayer(_msrGum)"), 'isprekidana linija do nišana'
                await mjeri('#mjtrg-panel', 118, t('duzina'))
                await page.locator('#msr-vezi-row').click()
                assert await page.evaluate('_msrVeziOn()')
                await page.locator('#msr-vezi-row').click()
                assert not await page.evaluate('_msrVeziOn()')
                await page.locator('#btn-msr-undo').click()
                assert await page.evaluate('_msrPts.length') == 1
                await page.locator('.msr-x').click()
                assert await page.evaluate("_activeTab==='karta'&&!_msrOn&&!_msrPts.length&&!_msrRegistry.length")
                # Površina, spremanje sa odjelom iz granica
                await page.evaluate("_izmjeriPick('area')")
                for q in ((44.8800, 16.1500), (44.8814, 16.1504), (44.8816, 16.1526), (44.8803, 16.1530)):
                    await dodaj(*q)
                st = await page.locator('#msr-st').inner_text()
                assert 'Obim' not in st and 'Zatvara' in st and ' ha' in await page.locator('#msr-main-val').inner_text(), st
                await mjeri('#mjtrg-panel', 118, t('povrsina'))
                await page.locator('.msr-x').click()
                await page.locator('#dlg-cancel').click()
                assert await page.evaluate('_msrPts.length') == 4, 'X pita prije brisanja'
                await page.wait_for_timeout(350)
                await page.locator('#btn-msr-start').click()
                assert await page.locator('#mjtrg-panel').is_hidden()
                assert await page.locator('#mqm-mjesto').inner_text() == '+ Odjel', 'odjel se ne nudi sam (v6.6.0)'
                assert ' ha' in await page.locator('#mqm-title').inner_text()
                await mjeri('#msr-quick-meta', 170, t('spremi'))
                await page.locator('#mqm-vise-btn').click()
                await mjeri('#msr-quick-meta', 400, t('spremi-vise'))
                await page.fill('#mqm-odjel', '105a')
                await page.evaluate("()=>{const s=document.getElementById('mqm-gj-sel');s.value='CUSTOM';_gjSelChange('mqm');const c=document.getElementById('mqm-gj-cust');c.value='GRMEČ JASENICA';_mqmMjesto()}")
                assert await page.locator('#mqm-mjesto').inner_text() == 'Odj. 105a · GRMEČ JASENICA'
                await page.locator('#mqm-boje .mqm-boja').nth(2).click()
                await page.fill('#mqm-name', 'Sječina')
                await page.locator('.mqm-ok').click()
                m = await page.evaluate("()=>{const m=_msrRegistry[0];return [m.name,m.gj,m.odjel,m.mode,m.color,m.pts.length,_activeTab,document.body.classList.contains('mqm-on')]}")
                assert m == ['Sječina', 'GRMEČ JASENICA', '105a', 'area', '#f97316', 4, 'karta', False], m
                # Uređivanje postojećeg
                await page.evaluate("_msrRegZoom(_msrRegistry[0].id)")
                assert await page.locator('#mqm-delete-btn').is_visible()
                await mjeri('#msr-quick-meta', 170, t('uredi'))
                await page.locator('.mqm-pre').click()
                # Nagib: ostaje otvoren, druga tačka se može premjestiti
                await page.evaluate("()=>{_izmjeriPick('nagib')}")
                await dodaj(44.8800, 16.1500)
                await dodaj(44.8812, 16.1500)
                assert await page.evaluate('_msrOn') and await page.locator('#btn-msr-add').is_hidden()
                assert await page.locator('#msr-skala-t').inner_text() == 'strmo', await page.locator('#msr-main-val').inner_text()
                await mjeri('#mjtrg-panel', 118, t('nagib'))
                await page.evaluate("()=>{_msrAddPoint(L.latLng(44.8812,16.1540))}")
                assert await page.evaluate('_msrPts.length') == 2
                assert await page.locator('#msr-skala-t').inner_text() == 'umjereno' or await page.locator('#msr-skala-t').inner_text() == 'blago'
                await page.locator('#btn-msr-start').click()
                assert ' %' in await page.locator('#mqm-title').inner_text()
                await page.locator('.mqm-pre').click()
                # Tačka
                n = await page.evaluate('_tacke.length')
                await page.evaluate("_izmjeriPick('tacka')")
                assert await page.evaluate("document.activeElement.id!=='tacka-nm-input'"), 'tastatura se ne otvara sama'
                await page.locator('#tkm-brzi button', has_text='Bespravna sječa').click()
                assert await page.input_value('#tacka-nm-input') == 'Bespravna sječa'
                await mjeri('#tacka-modal', 164, t('tacka'))
                assert await page.locator('#tacka-btn-confirm').is_hidden(), 'Izmjeri → Tačka nema GPS izbor (v6.6.1)'
                await page.locator('.tkm-k', has_text='Centar').click()
                await page.wait_for_function(f'_tacke.length==={n + 1}')
                assert await page.evaluate('_tacke.at(-1).nm') == 'Bespravna sječa'
            assert not err, err
            await b.close()
    print('OK izmjeri')

if __name__ == '__main__':
    asyncio.run(main())
