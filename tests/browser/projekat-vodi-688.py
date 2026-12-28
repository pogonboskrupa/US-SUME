"""Novi projekat i Vodi me (v6.8.8), stvarni index.html, 360 px, noć i dan.

Čuva: površina se upisuje iz jednog ili više poligona, a forma zadrži upisano; novi projekat se sam šalje i na
slabom signalu; Vodi me radi dodirom na kartu i po koordinatama u izabranom sistemu.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
SNIMI = os.environ.get('SNIMI')
SEED = """async()=>{sbUser={id:sbUser.id};const pm=(od,a,c)=>`<Placemark><name>${od}</name><ExtendedData><Data name="gj"><value>GOMILA</value></Data><Data name="odjel"><value>${od}</value></Data></ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>${a},44.9 ${c},44.9 ${c},44.904 ${a},44.904 ${a},44.9</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
const k='<kml><Document>'+pm('81',16,16.004)+pm('81',16.004,16.008)+pm('82',16.03,16.034)+'</Document></kml>';await _localLayerKml('GRANICE.kml',k,sbUser.id,{id:'github-kml-27709',size:k.length});
lastP={la:44.89,lo:16.0,al:300,ac:5};map.setView([44.7,16.4],13,{animate:false});}"""


async def main():
    async with async_playwright() as p:
        b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
        await page.set_viewport_size({'width': 360, 'height': 740})
        await page.evaluate(SEED)
        poligon = lambda i: page.evaluate(f"()=>{{const c=kmlLs[0].grp.getLayers().filter(l=>l._kmlIsPolygon)[{i}].getBounds().getCenter(),p=map.latLngToContainerPoint(c),r=map.getContainer().getBoundingClientRect();return [p.x+r.x,p.y+r.y]}}")
        for tema in ('night', 'day'):
            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")

            async def snimi(n):
                await page.wait_for_timeout(250)
                assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (tema, n)
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/pv-{tema}-{n}.png')
            # Površina iz dva odsjeka; karta sama stane na upisani odjel
            await page.evaluate("()=>{switchTab('projekat');showNovProjektForm();_npGjValue=()=>'GOMILA'}")
            await page.fill('#np-odjel', '81')
            await page.click('#nov-proj-sec .np-poligon')
            await page.wait_for_function('_dozKmlSelMode')
            await page.wait_for_function('map.getBounds().contains([44.902,16.004])')
            assert await page.locator('#doz-kmlsel-banner .dks-lbl').first.inner_text() == 'Upiši površinu'
            await page.wait_for_timeout(300)
            for i in (0, 1):
                await page.mouse.click(*await poligon(i))
                await page.wait_for_timeout(350)
            await snimi('izbor')
            await page.locator('#doz-kmlsel-banner .confirm').click()
            await page.wait_for_function("document.getElementById('np-povrsina').value!==''", timeout=35000)
            ha = await page.evaluate("[+document.getElementById('np-povrsina').value,turf.area(turf.polygon([[[16,44.9],[16.008,44.9],[16.008,44.904],[16,44.904],[16,44.9]]]))/1e4]")
            assert abs(ha[0] - ha[1]) < ha[1] * .005, ha
            st = await page.evaluate("[_activeTab,document.getElementById('proj-panel').dataset.v,document.getElementById('np-odjel').value,document.getElementById('np-pov-info').textContent]")
            assert st == ['projekat', 'novi', '81', 'Iz 2 izabranih poligona'], st
            await snimi('forma')
            # Odustajanje vraća formu i ne dira upisanu površinu
            await page.click('#nov-proj-sec .np-poligon')
            await page.wait_for_function('_dozKmlSelMode')
            await page.evaluate('dozCancelKmlSel()')
            assert await page.evaluate("document.getElementById('proj-panel').dataset.v==='novi'&&+document.getElementById('np-povrsina').value") == ha[0]
            # Vodi me: dodir na kartu, naziv odjela iz granica
            await page.evaluate("()=>{switchTab('karta');map.setView([44.902,16.004],15,{animate:false});showGuideChoice()}")
            await snimi('vodi')
            await page.locator('.guide-choice').first.click()
            await page.wait_for_timeout(350)
            await page.mouse.click(180, 380)
            await page.wait_for_function('!!Explorer.destination')
            assert '81' in await page.evaluate('Explorer.destination.name')
            await page.evaluate('stopTackaNav()')
            # Koordinate u sva tri sistema
            for sis in ('z6', 'z5', 'wgs'):
                await page.evaluate(f"()=>{{_koordSisSet('{sis}');switchTab('karta');showGuideChoice()}}")
                assert not await page.locator('#vm-koo').is_visible()
                await page.click('#vm-koo-dugme')
                par = await page.evaluate('_tackaKoordTxt(44.901,16.032).txt')   # zapis koji aplikacija sama kopira
                await page.fill('#vm-koo-1', par)
                assert await page.input_value('#vm-koo-2'), 'zalijepljen par popunjava oba polja'
                assert 'odjel 82' in await page.locator('#vm-koo-info').inner_text() and 'km' in await page.locator('#vm-koo-info').inner_text()
                await snimi('koord-' + sis)
                await page.click('.vm-koo-go')
                await page.wait_for_function('!!Explorer.destination')
                d = await page.evaluate('map.distance([Explorer.destination.la,Explorer.destination.lo],[44.901,16.032])')
                assert d < 1.5, (sis, d)
                await page.evaluate("()=>{stopTackaNav();document.getElementById('vm-koo-1').value=document.getElementById('vm-koo-2').value=''}")
            # Pogrešna zona: poruka, bez vođenja
            await page.evaluate("()=>{_koordSisSet('z6');showGuideChoice();VodiMe.koordOtvori(true)}")
            await page.fill('#vm-koo-1', '5590828'); await page.fill('#vm-koo-2', '4970500')
            await page.click('.vm-koo-go')
            assert 'zone 5' in await page.locator('#vm-koo-info').inner_text() and not await page.evaluate('!!Explorer.destination')
            await snimi('greska')
            await page.evaluate('closeGuideChoice()')
        # Slab signal: novi projekat ide sam, vlaka čeka ručno slanje
        r = await page.evaluate("""async()=>{_netOsLazeDo=Date.now()+1e9;sbUser={id:sbUser.id};window.poslano=[];
          _netKvalitet=()=>'slaba';_serverInsertPotvrdjeno=async(t,row)=>{poslano.push(t,_netDozvoliZahtjev());return {data:{id:row.id},error:null}};
          _OL.enqueue({type:'upsert_vlaka',payload:{nm:'T1',korisnik_id:sbUser.id,projekt_id:null,pts:[]}});
          switchTab('projekat');showNovProjektForm();document.getElementById('np-odjel').value='99';await saveNovProjekt();
          for(let i=0;i<40&&!poslano.length;i++)await new Promise(r=>setTimeout(r,50));await new Promise(r=>setTimeout(r,200));
          return {poslano,red:_OL.loadQueue().map(o=>o.type),ceka:_projekti.find(p=>p.odjel==='99')._pendingSync}}""")
        assert r['poslano'] == ['projekti', True] and r['red'] == ['upsert_vlaka'] and r['ceka'] is False, r
        # Isto dugme u izmjeni podataka odjela
        await page.evaluate("()=>{const p=_projekti.find(p=>p.odjel==='99');p.odjel='82';p.gj='GOMILA';showProjektDetalji(p.id);_projUredi()}")
        await page.click('#pr-uredi-bg .np-poligon')
        await page.wait_for_function('_dozKmlSelMode&&map.getBounds().contains([44.902,16.032])')
        assert not await page.locator('#pr-uredi-bg').is_visible()
        await page.wait_for_timeout(300)
        await page.mouse.click(*await poligon(2))
        await page.locator('#doz-kmlsel-banner .confirm').click()
        await page.wait_for_function("document.querySelector('#pr-uredi-bg [name=povrsina]').value!==''", timeout=35000)
        assert await page.locator('#pr-uredi-bg').is_visible()
        await page.click('#pr-uredi-bg [type=submit]')
        assert 13.5 < await page.evaluate("_projekti.find(p=>p.odjel==='82').povrsina") < 14.5
        assert not err, err
        await b.close()
    print('OK površina iz poligona, automatsko slanje projekta, Vodi me po koordinatama')


if __name__ == '__main__':
    asyncio.run(main())
