"""Rad na terenu (v6.2.9), stvarni index.html, 360 i 320 px, noć i dan.

Čuva: pozicija i svih šest radnji su na prvom ekranu; odjel se čita i iz preuzetih KML granica (ranije
samo iz starog popisa, pa je pisalo da granice nisu učitane); površina se piše u ha; podijeljena i
kopirana visina je nadmorska, ne GPS; podjela pozicije ide kroz Android.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

D = Path(__file__).parent
g = runpy.run_path(str(D / 'ui-editor.py'), run_name='u')
SEED = runpy.run_path(str(D / 'terenski-alati-626.py'), run_name='u')['SEED']
SNIMI = os.environ.get('SNIMI')
KML = '''<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>105</name><ExtendedData><Data name="GJ"><value>GRMEČ JASENICA</value></Data><Data name="Odjel"><value>105.000</value></Data></ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>16.14,44.87,0 16.16,44.87,0 16.16,44.89,0 16.14,44.89,0 16.14,44.87,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>'''
MJERE = """()=>{const e=document.getElementById('teren-panel'),v=[...e.querySelectorAll('button')].filter(x=>x.offsetParent);
 return {over:e.scrollWidth-e.clientWidth,niska:v.filter(x=>x.getBoundingClientRect().height<43.5).map(x=>x.textContent.trim()),
 sece:v.filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent.trim())}}"""


async def main():
    async with async_playwright() as p:
        for sirina, prof in ((360, 'Bosanska Krupa'), (320, 'ŠPD US ŠUME')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': prof})
            await page.set_viewport_size({'width': sirina, 'height': 760})
            await page.evaluate(SEED)
            await page.evaluate("()=>{gpsOn=true;_lastGpsFixTime=Date.now();_compassHeading=48;localStorage.setItem('tvlake_teren_tab','tacke');switchTab('teren')}")

            async def snimi(n):
                m = await page.evaluate(MJERE)
                assert m['over'] <= 1 and not m['niska'] and not m['sece'], (sirina, n, m)
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/t629-{sirina}-{n}.png')

            # Prvi ekran: pozicija + šest radnji
            dno = await page.evaluate("Math.max(...[...document.querySelectorAll('#teren-panel .trn-quick button')].map(x=>x.getBoundingClientRect().bottom))")
            assert dno <= 640, dno
            assert await page.locator('#trn-search-wrap').is_hidden(), 'tri tačke ne traže pretragu'
            # Granice: nema → preuzmi; preuzete a neučitane → pokaži; učitane → naziv
            assert 'nisu na telefonu' in await page.locator('#trn-odjel').inner_text()
            await page.evaluate("()=>{kmlLs.push({name:'Granice odjela.kml',_origName:'Granice odjela.kml',grp:L.featureGroup(),vis:false,_lijeno:true});_trnPozicijaRender()}")
            assert 'Koji je ovo odjel' in await page.locator('#trn-odjel').inner_text()
            await page.evaluate("k=>localStorage.setItem(_LOCAL_KML_KEY,JSON.stringify({'Granice odjela.kml':{content:k}}))", KML)
            await page.locator('#trn-odjel button').click()
            await page.wait_for_function("/105/.test(document.getElementById('trn-odjel').innerText)")
            t = await page.locator('#trn-odjel').inner_text()
            assert 'GRMEČ JASENICA' in t and 'odjel 105' in t, t
            await page.evaluate("()=>{lastP={...lastP,la:44.95};_trnPozicijaRender()}")
            assert 'Izvan' in await page.locator('#trn-odjel').inner_text()
            await page.evaluate("()=>{lastP={...lastP,la:44.88};_trnPozicijaRender()}")
            # Podijeli i kopiraj: visina iz terena, kroz Android
            await page.evaluate("()=>{_nvDemSync=()=>312.4;window._dij=[];window.AndroidShare={shareText:(n,t)=>_dij.push(t)};_trnPozicijaRender()}")
            await page.locator('.trn-position-actions button', has_text='Podijeli').click()
            d = await page.evaluate('_dij[0]')
            assert 'Visina: 312 m' in d and 'maps.google.com' in d, d
            for tema in ('night', 'day'):
                await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
                await snimi(f'{tema}-gore')
                await page.evaluate("document.querySelector('.trn-ostalo').scrollIntoView({block:'end'})")
                await snimi(f'{tema}-dole')
                await page.evaluate("document.getElementById('teren-panel').scrollTop=0")
            # Mjerenja: površina u ha, ne dužina
            await page.locator('#trn-seg-msr').click()
            red = await page.locator('#trn-msr-list .trn-row', has_text='Sječina jug').inner_text()
            assert ' ha' in red and 'Površina' in red, red
            await snimi('mjerenja')
            await page.locator('#trn-seg-trag').click()
            await snimi('tragovi')
            await page.locator('#trn-seg-tacke').click()
            # Navođenje: cilj stoji uz kompas
            await page.evaluate("()=>{vodiMeDoTacke(1);switchTab('teren');terenRender(true);document.getElementById('trn-azimuth-card').scrollIntoView({block:'center'})}")
            assert await page.locator('#trn-nav-name').inner_text() == 'Izvor kod rampe'
            await snimi('navodjenje')
            await page.locator('#trn-nav-target button').click()
            assert await page.locator('#trn-nav-target').is_hidden()
            # Snimanje: kartica odmah ispod pozicije
            await page.evaluate("()=>{_tragOn=true;_tragPts=[[44.88,16.15,200,Date.now()-6e5,5],[44.881,16.151,205,Date.now(),5]];terenRender(true);document.getElementById('teren-panel').scrollTop=0}")
            assert await page.evaluate("document.querySelectorAll('#teren-panel .trn-body>section')[1].id") == 'trn-trag-active'
            assert await page.locator('#trn-q-trag-txt').inner_text() == 'Završi trag'
            await snimi('snima')
            await page.evaluate("()=>{_tragOn=false;_tragPts=[];terenRender(true)}")
            # Izmjeri nudi sve tri vrste
            await page.locator('.q-izmjeri').click()
            await page.locator('#dlg-actions-list button', has_text='Nagib').click()
            await page.wait_for_function("_msrMode==='nagib'&&_msrOn")
            assert not err, err
            await b.close()
    print('OK teren')

if __name__ == '__main__':
    asyncio.run(main())
