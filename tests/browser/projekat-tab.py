"""Tab Projekat (v6.2.0): jedan radni ekran, podtabovi, lista, "Aktiviraj projekat", izmjena odjela, sve bez interneta."""
import asyncio, importlib.util
from pathlib import Path
from playwright.async_api import async_playwright

spec = importlib.util.spec_from_file_location('u', Path(__file__).with_name('ui-editor.py'))
u = importlib.util.module_from_spec(spec); spec.loader.exec_module(u)
SEED = """()=>{const me=sbUser.id,P=(id,o,g,h,k=me)=>({id,odjel:o,gj:g,povrsina:h,datum:'2026-10-02',korisnik_id:k,sumarija:'Krupa',clanovi:[{korisnik_id:me}]});
_projekti=[P('P','105','Risovac Krupa',42.5),P('Q','64/2','Grmeč Jasenica',null),P('R','31','Gomila',35,'22222222-2222-4222-8222-222222222222')];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
const mk=(nm,br,kr,x,lager)=>({nm,br,kr,lager,projekt_id:'P',korisnik_id:me,pts:Array.from({length:40},(_,i)=>({la:44.9+i*.0001,lo:16+x+i*.00002,al:400+i*2}))});
_applyVlakeRows([mk('T1',1,0,0,'L1'),mk('T1.1',1,1,.001,''),mk('T2',2,0,.003,'')]);ProjectTerrain.dataFor=id=>id==='P'||!id?{ring:[[44.899,15.998],[44.906,15.998],[44.906,16.006],[44.899,16.006]]}:null;switchTab('projekat')}"""
VID = "['project-routes','proj-tim','project-log','proj-vise','proj-list-sec','proj-detalji-sec'].filter(i=>document.getElementById(i).offsetParent)"


async def jedan(p, w, tema):
    b, g, err = await u.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'})
    await g.set_viewport_size({'width': w, 'height': 760})
    await g.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
    await g.evaluate(SEED); await g.wait_for_timeout(300)

    async def raspored(gdje):
        r = await g.evaluate("(()=>{const e=document.getElementById('proj-panel');return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button,summary,select')].filter(b=>b.offsetParent&&!b.closest('.pr-cip')&&b.getBoundingClientRect().height<43).map(b=>b.id||b.innerText)]})()")
        assert r[0] <= 1 and not r[1], (w, tema, gdje, r)
    # tab odmah otvara aktivni odjel: skica, sljedeći broj, šta fali
    assert await g.evaluate(VID) == ['project-routes', 'proj-detalji-sec']
    assert await g.inner_text('#pd-title') == 'Odjel 105'
    assert await g.locator('#proj-skica path').count() == 4
    assert 'T3' in await g.inner_text('#pr-snimi')
    fali = await g.inner_text('#proj-fali'); assert '1 vlaka bez lagera' in fali, fali
    red = await g.inner_text('#project-vlake-list'); assert red.count('bez lagera') == 1 and 'L1' in red, red
    await raspored('vlake')
    for t, sec in (('tim', 'proj-tim'), ('dnevnik', 'project-log'), ('vise', 'proj-vise')):
        await g.click('#pr-tab-' + t)
        assert await g.evaluate(VID) == [sec, 'proj-detalji-sec'], t
        await raspored(t)
    assert not await g.locator('#pd-delete-btn').is_visible(), 'brisanje je sklopljeno'
    await g.focus('#pr-tab-vise'); await g.keyboard.press('Home')
    assert await g.get_attribute('#pr-tab-vlake', 'aria-selected') == 'true'
    # Upiši lager vodi na postojeći popis
    await g.click('#proj-fali button'); await g.wait_for_selector('#vsd-panel')
    assert await g.evaluate('_vsdLagerMod===true'); await g.evaluate("vlakeStudioClose();switchTab('projekat')")
    # lista i aktiviranje jednim dodirom
    await g.click('#proj-detalji-sec .pr-svi'); assert await g.evaluate(VID) == ['proj-list-sec']
    await raspored('lista')
    await g.click('#proj-cipovi button:has-text("Moji 2")'); assert await g.locator('#projekti-list .proj-card').count() == 2
    await g.click('.proj-card-akt:not(.deakt)'); await g.wait_for_function("_aktivniProjektId==='Q'")
    assert await g.evaluate(VID) == ['project-routes', 'proj-detalji-sec'] and await g.inner_text('#pd-title') == 'Odjel 64/2'
    # deaktiviranje je na istom mjestu kao aktiviranje: u radnom ekranu i na kartici u listi
    assert await g.inner_text('#pd-aktiviraj-btn') == 'Deaktiviraj projekat'
    await raspored('deaktiviraj')
    await g.click('#pd-aktiviraj-btn'); assert await g.evaluate('_aktivniProjektId===null')
    assert await g.inner_text('#pd-aktiviraj-btn') == 'Aktiviraj projekat' and not await g.is_visible('#pr-snimi')
    await g.click('#pd-aktiviraj-btn'); await g.wait_for_function("_aktivniProjektId==='Q'")
    await g.click('#proj-detalji-sec .pr-svi'); await raspored('lista s aktivnim')
    await g.click('.proj-card-akt.deakt'); assert await g.evaluate("_aktivniProjektId===null&&!document.querySelector('.proj-card-akt.deakt')")
    await g.locator('.proj-card:has-text("64/2") .proj-card-akt').click(); await g.wait_for_function("_aktivniProjektId==='Q'")
    # površina fali: ista forma, čuva se lokalno i ide u red
    await g.click('#proj-fali button:has-text("Upiši")')
    await g.fill('.pr-ured [name=povrsina]', 'x'); await g.click('.pr-ured [type=submit]')
    assert 'hektara' in await g.inner_text('.pr-ured-gr')
    await g.fill('.pr-ured [name=povrsina]', '28,1'); await g.click('.pr-ured [type=submit]')
    assert await g.locator('#pr-uredi-bg').count() == 0 and '28.10 ha' in await g.inner_text('#pd-info')
    assert await g.evaluate("_OL.loadQueue().filter(o=>o.type==='update_projekt'&&o.payload.povrsina===28.1).length") == 1
    # tuđi projekat bez aktiviranja: pregled, bez snimanja i izmjene
    await g.evaluate("showProjektDetalji('R')")
    assert await g.is_visible('#pd-aktiviraj-btn') and not await g.is_visible('#pr-snimi')
    await g.click('#pr-tab-vise'); assert not await g.is_visible('#pd-uredi-btn') and not await g.is_visible('#project-export')
    # novi projekat otvara svoj radni ekran
    await g.evaluate("showProjektiList(true);showNovProjektForm();document.getElementById('np-odjel').value='77'")
    await g.evaluate('saveNovProjekt()'); await g.wait_for_function("document.getElementById('pd-title').textContent==='Odjel 77'")
    assert await g.evaluate('_pdProjektId===_aktivniProjektId') and not err, err
    await b.close()


async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 320, 'day'), jedan(p, 390, 'night'))
    print('OK projekat: radni ekran, podtabovi, lista, izmjena odjela, novi projekat')

if __name__ == '__main__':
    asyncio.run(main())
