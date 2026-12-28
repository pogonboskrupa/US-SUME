"""v6.3.1: tab Vlake — lista na prvoj trećini ekrana, jedan red filtera, otvorena vlaka, kartica snimanja.
Dodir na drugu vlaku usred snimanja ne smije promijeniti vlaku u koju ulaze GPS tačke."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='uie')
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
const mk=(nm,br,kr,n,x,y,g,ac,lager,strana)=>({nm,br,kr,lager,strana,projekt_id:'P',korisnik_id:me,pts:Array.from({length:n},(_,i)=>({la:44.9+y+i*.00008,lo:16+x,al:420+i*9*g/100,ac}))});
_applyVlakeRows([mk('T1',1,0,62,0,0,8,5,'L1'),mk('T1.1',1,1,24,.002,.0016,34,6,'','L'),mk('T2',2,0,48,.005,0,9,17,''),mk('T3',3,0,71,.008,.001,31,6,'L3')]);
switchTab('vlake');rndList()}"""
async def main():
    async with async_playwright() as p:
        for w, tema in ((360, 'dark'), (320, 'day')):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'})
            ev = page.evaluate
            await page.set_viewport_size({'width': w, 'height': 760})
            await ev("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
            # Telefoni i CI imaju šire fontove od razvojnog računara: natpisi moraju stati i u najširem.
            await page.add_style_tag(content='#panel *{font-family:"DejaVu Sans",Verdana,sans-serif!important}')
            await ev(SEED); await page.wait_for_timeout(500)
            r = page.locator('#vl .vrow')
            # Ranije je lista počinjala na 490 px, a red je bio visok ~90 px.
            top = await r.first.evaluate('e=>e.getBoundingClientRect().top')
            assert top < 230, ('lista počinje prenisko', top)
            assert await ev("[...document.querySelectorAll('#vl .vrow')].every(e=>e.offsetHeight>=44&&e.offsetHeight<=50)")
            assert await page.locator('#vl-snimi-t').inner_text() == 'Snimi T4'
            assert 'Odjel 105' in await page.locator('.dc-odj').first.inner_text()
            # Nagib je običan broj: ni jedan element reda nema boju iz skale strmine.
            assert not await ev("[...document.querySelectorAll('#vl .vcard-nag')].some(e=>e.hasAttribute('style'))")
            f = lambda t: page.locator('#vl-filteri .vlf', has_text=t)
            nazivi = lambda: ev("[...document.querySelectorAll('#vl .vcard-name')].map(e=>e.textContent)")
            await f('Strme').click()
            assert set(await nazivi()) == {'T1.1', 'T3'}, await nazivi()
            assert await page.locator('#vl-nagib-traka button').count() == 6 and 'preko 20 %' in await r.first.inner_text()
            await page.locator('#vl-nagib-traka button', has_text='30').click(); assert await ev('_vlNagibLimit()') == 30
            await page.locator('#vl-nagib-traka button', has_text='20').click()
            await f('Riješiti').click(); assert len(await nazivi()) == 4 and not await page.locator('#vl-nagib-traka').is_visible()   # sve čekaju slanje
            await f('Sve').click(); assert await nazivi() == ['T1', 'T1.1', 'T2', 'T3']
            await page.get_by_role('button', name='Traži i poredaj', exact=True).click()
            await page.locator('#vl-trazi').fill('L3'); assert await nazivi() == ['T3']
            await page.get_by_role('button', name='Očisti filtere').click(); assert len(await nazivi()) == 4
            await page.get_by_role('button', name='Traži i poredaj', exact=True).click(); await page.get_by_role('button', name='Poredaj', exact=True).click()
            await page.locator('#dlg-actions-list button', has_text='Najduže').click()
            await page.wait_for_function("_vlSort==='duzina'"); assert (await nazivi())[0] == 'T3' or (await nazivi())[0] == 'T1'
            await ev("_vlSortSet('naziv')")
            # Otvorena vlaka: brojke i radnje samo na njoj, mete ≥ 44 px, bez vodoravnog skrola.
            await page.locator('#vl .vrow', has_text='T2').click()
            assert await page.locator('#vl .vact').all_inner_texts() == ['Nastavi', '+ Krak', 'Karta', 'Uredi', 'Lager', 'Više']
            assert await ev("[...document.querySelectorAll('#panel button,#panel .vl-baf-sw')].filter(e=>e.offsetParent).every(e=>e.offsetHeight>=43.5&&e.scrollWidth<=e.clientWidth+1)"), await ev("[...document.querySelectorAll('#panel button')].filter(e=>e.offsetParent&&(e.offsetHeight<43.5||e.scrollWidth>e.clientWidth+1)).map(e=>e.textContent+e.offsetHeight)")
            assert await ev("document.getElementById('panel').scrollWidth<=document.getElementById('panel').clientWidth")
            await page.locator('#vl .vact', has_text='Lager').click(); await page.locator('#lager-input').wait_for(state='visible')
            assert await page.locator('#lager-input').input_value() == 'L2'; await ev("()=>{_rsList('lager-dlg',false)}")
            # Bafer je jedan prekidač.
            await page.locator('#vl-baf-sw').dispatch_event('click'); assert await ev('bufLayers.length') == 4
            await page.locator('#vl-baf-sw').dispatch_event('click'); assert await ev('bufLayers.length') == 0
            assert not await ev("document.getElementById('vlake-buffers').open")
            # Snimanje: jedna kartica (bez donje trake), a dodir na drugu vlaku ne preusmjerava tačke.
            await ev("()=>{actI=1;recOn=true;recPaused=false;_recParentIdx=0;lastP={la:44.9,lo:16,ac:6};_updRecStatusBar();_recBarSync();updBan()}")
            assert await page.locator('#rec-status-bar').is_visible() and not await page.locator('#rec-bar').is_visible()
            assert 'nastavi T1' in await page.locator('#rsb-parent').inner_text() and not await page.locator('.dc-snimi').is_visible()
            await page.locator('#vl .vrow', has_text='T3').click()
            assert await ev('actI') == 1, 'dodir na T3 je preusmjerio snimanje'
            await ev("()=>{switchTab('vlake');recPaused=true;_updRecStatusBar()}")
            await page.locator('#vl .vrow', has_text='T3').click()
            assert await ev('vlake[actI].nm') == 'T3' and await page.locator('#rsb-nm').inner_text() == 'T3'
            await ev("()=>{recOn=false;recPaused=false;_recParentIdx=null;_updRecStatusBar();_recBarSync()}")
            assert not err, err; await b.close()
    print('PASS: tab Vlake — jedan red filtera, otvorena vlaka, bafer, snimanje se ne preusmjerava dodirom na listu')
if __name__ == '__main__': asyncio.run(main())
