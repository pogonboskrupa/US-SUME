"""v6.2.8: Dijeljenje kretanja, Dodaj fajl (KMZ), Tematska, Referentna karta, Granice — stvarni tokovi, noć/dan."""
import asyncio, base64, io, os, runpy, zipfile
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
ROOT = Path(__file__).resolve().parents[2]
SNIMI = os.environ.get('SNIMI')
K = '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>%s</Document></kml>'
def poly(n, x): return f'<Placemark><name>{n}</name><Polygon><outerBoundaryIs><LinearRing><coordinates>{16.15+x*.01},44.88,0 {16.159+x*.01},44.88,0 {16.159+x*.01},44.886,0 {16.15+x*.01},44.886,0 {16.15+x*.01},44.88,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>'
GRANICE = (K % ''.join(poly(100 + i, i) for i in range(4))).encode()
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
def kmz(nacin):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', nacin) as z:
        z.writestr('doc.kml', K % '<Placemark><name>Loš šumski red</name><description><![CDATA[<img src="files/slika1.png">]]></description><Point><coordinates>16.16,44.89</coordinates></Point></Placemark>')
        z.writestr('files/slika1.png', PNG)
    return b.getvalue()
SEED = '''()=>{window._mrezaProbaj=()=>false;for(let i=0;i<11;i++)kolegeMap['k'+i]={ime:['Ana Anić','Edin Edić','Đuro Đurić'][i]||'Kolega '+i,color:'#22c55e',sumarija:sbProfile.sumarija};
lastP={la:44.888,lo:16.17,ac:6};map.setView([44.888,16.17],14);}'''
MJERE = '''(k)=>{const e=document.querySelector(k),r=e.getBoundingClientRect(),lose=[];
 e.querySelectorAll('button,select,summary,input[type=search]').forEach(b=>{const q=b.getBoundingClientRect();if(!q.width)return;if(q.left<r.left-1||q.right>r.right+1)lose.push('van: '+b.textContent.trim().slice(0,30));if(q.height<39.5)lose.push('nisko '+q.height+': '+(b.textContent.trim()||b.getAttribute('aria-label')).slice(0,30));if(b.scrollWidth>b.clientWidth+1&&getComputedStyle(b).overflow==='visible')lose.push('tekst: '+b.textContent.trim().slice(0,30))});
 return {sw:e.scrollWidth,cw:e.clientWidth,lose}}'''
KONTRAST = '''(s)=>{const L=c=>{const a=c.match(/[\\d.]+/g).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
 return [...document.querySelectorAll(s)].filter(e=>e.offsetHeight).map(e=>{let b=e,c;do{c=getComputedStyle(b).backgroundColor;b=b.parentElement}while(b&&/, 0\\)|transparent/.test(c));const x=L(getComputedStyle(e).color),y=L(c);return [e.textContent.slice(0,20),(Math.max(x,y)+.05)/(Math.min(x,y)+.05)]}).filter(v=>v[1]<4.5)}'''

async def main():
    async with async_playwright() as p:
        for w, h, tema in ((360, 760, 'day'), (320, 600, 'dark')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'je_vodeci': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': w, 'height': h})
            await page.evaluate(SEED)
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def slika(n):
                await page.wait_for_timeout(200)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/v628-{n}-{tema}-{w}.png')
            async def raspored(k):
                m = await page.evaluate(MJERE, k)
                assert m['sw'] <= m['cw'] + 1 and not m['lose'], (w, tema, k, m)

            # 1) Dijeljenje kretanja
            await page.evaluate('shareSheetOpen()'); await slika('sh'); await raspored('#share-sheet')
            assert await page.evaluate(KONTRAST, '#share-sheet .shr-name,#share-sheet .shr-muted,#share-sheet h4,#share-sheet .shr-sum') == []
            await page.fill('.shr-trazi', 'duro')
            assert await page.locator('.shr-kol:visible').count() == 1, 'pretraga bez dijakritike'
            await page.fill('.shr-trazi', '')
            await page.locator('.shr-kol', has_text='Ana').locator('input').click()
            assert await page.evaluate('!_shareSvi&&_shareIds.length===10')
            await page.evaluate("()=>{_onShareLive({uid:'k0',la:44.893,lo:16.175,sid:'s1',all:true})}")
            await page.get_by_role('tab', name='Pratim druge').click()
            t = await page.locator('#share-sheet-body').inner_text()
            assert 'Ana Anić' in t and 'od tebe' in t, t
            await page.evaluate("_onShareLive({uid:'k0',la:44.9,lo:16.175,sid:'s1',all:true})")
            assert 'km od tebe' in await page.locator('#share-sheet-body').inner_text(), 'udaljenost prati novu poziciju'
            await raspored('#share-sheet'); await slika('sh2')
            await page.locator('.shr-kk').click(); await page.wait_for_timeout(200)
            assert await page.evaluate("document.getElementById('share-sheet').style.display==='none'&&Math.abs(map.getCenter().lat-44.9)<1e-3")
            await page.evaluate("_onShareStop({uid:'k0'})")

            # 2) Dodaj fajl: KMZ sa slikom (sa i bez kompresije), SHP tab prima KML, poruka se ne vuče
            await page.evaluate('openLayerImport()')
            await page.locator('#layer-file-kml').set_input_files([{'name': 'Trag.kmz', 'mimeType': 'application/octet-stream', 'buffer': kmz(zipfile.ZIP_STORED)}, {'name': 'Google.kmz', 'mimeType': 'application/octet-stream', 'buffer': kmz(zipfile.ZIP_DEFLATED)}])
            await page.wait_for_function('!_layerImportBusy&&kmlLs.length===2')
            assert await page.evaluate("Promise.all(['Trag.kml','Google.kml'].map(async n=>{const k=kmlLs.find(x=>x.name===n);let d='';k.grp.eachLayer(function f(l){if(l._kmlDesc)d=l._kmlDesc;l.eachLayer&&l.eachLayer(f)});return /data:image\\/png;base64,iVBOR/.test(d)})).then(a=>a.every(Boolean))"), 'slika iz KMZ-a mora biti u opisu tačke'
            await page.locator('#layer-file-kml').set_input_files({'name': 'los.kmz', 'mimeType': 'application/octet-stream', 'buffer': b'PK nije zip'})
            await page.wait_for_function("!_layerImportBusy&&document.querySelector('#layer-import-status').textContent.includes('KMZ')")
            await page.click('#layer-tab-shp')
            assert await page.locator('#layer-import-status').is_hidden()
            await page.locator('#layer-file-shp').set_input_files({'name': 'Granice odjela.kml', 'mimeType': 'text/xml', 'buffer': GRANICE})
            await page.wait_for_function('!_layerImportBusy&&kmlLs.length===3')
            await raspored('#layer-import-modal .layer-sheet'); await page.click('#layer-tab-kml'); await raspored('#layer-import-modal .layer-sheet'); await slika('im')
            await page.locator('.layer-row', has_text='Google').locator('[aria-label^="Sakrij"]').click()
            assert await page.evaluate("kmlLs.find(k=>k.name==='Google.kml').vis===false")
            await page.locator('.layer-row', has_text='Trag').locator('[aria-label^="Više"]').click()
            await page.wait_for_timeout(350); await page.get_by_text('Ukloni sa telefona').click()
            await page.wait_for_timeout(500); await page.locator('#dlg-ok').click()
            await page.wait_for_function('kmlLs.length===2'); await page.evaluate('closeLayerImport()')

            # 3) Granice iz vlastitog fajla slušaju isti prekidač
            await page.evaluate('openGraniceModal()'); await page.wait_for_timeout(250); await slika('gr'); await raspored('#layer-sheet')
            assert not await page.evaluate("/github|repozitorij/i.test(document.getElementById('ls-pane-granice').innerText)"), 'interni nazivi u prikazu'
            assert await page.locator('#granice-toggle').is_enabled() and await page.locator('#granice-toggle').is_checked()
            await page.locator('#granice-toggle').click()
            assert await page.evaluate("(()=>{const k=kmlLs.find(k=>/Granice/.test(k.name));return k.vis===false&&!map.hasLayer(k.grp)})()")
            await page.locator('#granice-toggle').click()
            assert await page.evaluate("map.hasLayer(kmlLs.find(k=>/Granice/.test(k.name)).grp)")
            await page.evaluate('closeLayerSheet()')

            # 4) Tematska: jedan fajl vodi odmah na temu
            await page.evaluate('showTemModal()')
            await page.locator('#tem-file-input').set_input_files(str(ROOT / 'tests/fixtures/tematska-mini.gpkg')); await page.evaluate('_temQueue')
            await page.evaluate('closeTemModal();showTemModal()')
            assert await page.evaluate("_temView==='style'") and '1 fajl ·' in await page.locator('#tem-file-count').inner_text()
            await page.locator('.tem-brze button', has_text='Uređajni razred').click()
            assert await page.evaluate("_temMaps[0].theme==='uredjajni_razred'") and await page.locator('.tem-pg-row').count() > 1
            await raspored('.tem-panel'); await slika('te'); await page.evaluate('closeTemModal()')

            # 5) Referentna karta: koraci
            await page.evaluate('openRefKartaPanel()')
            korak = lambda: page.evaluate("document.getElementById('refkarta-modal').dataset.korak")
            assert await korak() == '1' and await page.locator('.rk-steps button').nth(1).is_disabled()
            await page.set_input_files('#refkarta-file', str(ROOT / 'icon-192.png'))
            await page.wait_for_function("document.getElementById('refkarta-modal').dataset.korak==='2'")
            assert await page.locator('#refkarta-align-btn').is_visible() and not await page.locator('#refkarta-detect-btn').is_visible()
            await raspored('#refkarta-modal'); await slika('rk2')
            await page.locator('.rk-steps button').nth(2).click()
            assert await page.locator('#refkarta-detect-btn').is_visible() and not await page.locator('#refkarta-align-btn').is_visible()
            await raspored('#refkarta-modal'); await slika('rk3')
            assert await page.evaluate("(()=>{const a=document.getElementById('refkarta-quick').getBoundingClientRect(),b=document.getElementById('map-layer-btns').getBoundingClientRect();return a.right<=b.left+1||a.top>=b.bottom})()"), 'dugme Ref. karta prekriva dugmad karte'
            await page.locator('.rk-steps button').nth(1).click(); await page.click('#refkarta-calib-btn'); await page.wait_for_timeout(150)
            assert await page.evaluate("_refCalibOn&&document.getElementById('refkarta-modal').classList.contains('rk-min')")
            await page.evaluate("_refCalibStop();_rkMinimiziraj(false);refKartaRemove()"); await page.wait_for_timeout(150)
            if await page.locator('#dlg-sheet.show').count(): await page.locator('#dlg-ok').click(); await page.wait_for_timeout(400)
            await page.evaluate('_refKartaPanelSync()'); assert await korak() == '1'
            await page.evaluate('closeRefKartaPanel()')
            assert not err, err
            await b.close()
    print('OK pet sekcija')
if __name__ == '__main__': asyncio.run(main())
