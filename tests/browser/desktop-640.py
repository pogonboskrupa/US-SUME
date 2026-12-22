"""v6.4.0: desktop alati — tražilica, tabela vlaka, statusna traka, desni klik, prečice, širina panela; telefon ih nema."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='uie')
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
const mk=(nm,kr,n,x,lager)=>({nm,br:1,kr,lager,projekt_id:'P',korisnik_id:me,pts:Array.from({length:n},(_,i)=>({la:44.9+i*.00008,lo:16+x,al:400+i,ac:5}))});
_applyVlakeRows([mk('T2',0,40,.003,''),mk('T10',0,20,.006,'L10'),mk('T1',0,60,0,'L1'),mk('T1.1',1,15,.001,'')]);map.setView([44.902,16.003],15,{animate:false});switchTab('vlake');rndList()}"""
async def main():
    async with async_playwright() as p:
        b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
        assert await page.locator('#dsk').count() == 0, 'telefon ne smije dobiti desktop alate'
        await page.set_viewport_size({'width': 1366, 'height': 768}); await ev(SEED); await page.wait_for_timeout(500)
        # Projekat je na desktopu bio razbijen u kolonu široku par slova.
        await page.keyboard.press('2'); assert await ev('_activeTab') == 'projekat'
        assert await page.locator('#pd-title').evaluate('e=>e.getBoundingClientRect().height') < 40
        assert await page.locator('#proj-panel').evaluate('e=>e.scrollWidth<=e.clientWidth')
        await page.keyboard.press('3'); assert await ev('_activeTab') == 'vlake'
        # Tabela: prirodni redoslijed, sortiranje, izbor, filter, isticanje na karti.
        await page.keyboard.press('b'); ime = lambda: ev("[...document.querySelectorAll('#dsk-tab-t tbody tr')].map(r=>r.cells[0].textContent)")
        assert await ime() == ['T1', 'T1.1', 'T2', 'T10'], await ime()
        await page.locator('#dsk-tab-t th button', has_text='Dužina').click(); assert (await ime())[0] == 'T1' and (await ime())[-1] == 'T1.1'
        await page.locator('#dsk-tab-t tbody tr').nth(0).click(); await page.locator('#dsk-tab-t tbody tr').nth(2).click(modifiers=['Shift'])
        assert 'Izabrano 3 od 4' in await page.locator('#dsk-tab-s').inner_text()
        n = await ev("()=>{let n=0;map.eachLayer(l=>{if(l.options?.color==='#fde047')n++});return n}"); assert n == 1, 'red pod mišem se ističe na karti'
        async with page.expect_download() as d: await page.locator('#dsk-tab-c').click()
        csv = Path(await (await d.value).path()).read_text('utf-8-sig'); assert csv.count('\n') == 3 and csv.startswith('Vlaka;Vrsta;') and ';' in csv, csv
        await page.locator('#dsk-tab-q').fill('L10'); assert await ime() == ['T10']
        m = await ev("[document.getElementById('map').getBoundingClientRect().bottom,document.getElementById('dsk-tab').getBoundingClientRect().top]"); assert m[0] <= m[1] + 1, ('tabela pokriva kartu', m)
        await page.get_by_role('button', name='Zatvori tabelu vlaka').click()
        # Tražilica: odjel, koordinate GK, alat iz Menija.
        await page.locator('#map').click(position={'x': 300, 'y': 300}); await page.keyboard.press('Control+k'); await page.keyboard.type('risovac 105')
        assert 'Odjel 105' in await page.locator('#dsk-cmd-l [aria-selected=true]').inner_text()
        await page.keyboard.press('Enter'); assert await ev('_activeTab') == 'projekat'
        c = await ev("Desktop.koordinate('6343366 4975342')"); assert abs(c['la'] - 44.905) < .01 and abs(c['lo'] - 16.011) < .01, c
        assert await ev("Desktop.koordinate('105')") is None and await ev("Desktop.stavke('stampa').some(x=>x.g==='Alati')")
        await page.keyboard.press('Control+k'); await page.keyboard.press('Escape'); assert not await page.locator('#dsk-cmd').is_visible()
        # Statusna traka prati miš; desni klik nudi koordinate i mjerenje od tog mjesta.
        await ev("()=>switchTab('karta')"); await page.wait_for_timeout(200); await page.mouse.move(600, 300); await page.wait_for_timeout(100); a = await page.locator('#dsk-xy').inner_text()
        await page.mouse.move(800, 420); await page.wait_for_timeout(100); assert a != await page.locator('#dsk-xy').inner_text() and a.startswith('Y 6')
        await page.mouse.click(700, 350, button='right'); await page.get_by_role('menuitem', name='Mjeri udaljenost odavde').click(); await page.wait_for_timeout(500)
        assert await ev('_msrOn&&_msrPts.length') == 1
        await page.keyboard.press('b'); assert not await page.locator('#dsk-tab').is_visible(), 'prečice miruju dok se mjeri'
        await ev("()=>{msrClear();msrStop(true);switchTab('vlake')}"); await page.wait_for_timeout(200)
        # Širina panela se vuče i pamti.
        v = await page.locator('#dsk-vuci').bounding_box(); await page.mouse.move(v['x'] + 4, 300); await page.mouse.down(); await page.mouse.move(v['x'] + 124, 300, steps=4); await page.mouse.up()
        w = await page.locator('#panel').evaluate('e=>e.offsetWidth'); assert 540 <= w <= 556 and await ev("localStorage.getItem('tvlake_dsk_pw')"), w
        assert not err, err; await b.close()
    print('PASS: desktop — tražilica, tabela, status, desni klik, prečice, širina panela')
if __name__ == '__main__': asyncio.run(main())
