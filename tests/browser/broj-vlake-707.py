"""v7.0.7: broj na dugmetu „Snimi vlaku T…" je broj koji se stvarno snima (teren: pisalo T1, snimalo T6).
Snimanje je uzimalo zaostali broj iz skrivenog polja, npr. iz drugog projekta ili 1 poslije pokretanja."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('studio-uredi-675.py')), run_name='x')['UIE']
SEED = """()=>{const P=(id,o)=>({id,odjel:o,gj:'Risovac Krupa',datum:'2026-12-23',korisnik_id:sbUser.id,sumarija:'Krupa',povrsina:20,clanovi:[]});_projekti=[P('A','14'),P('B','15'),P('C','16')];_OL.save(_OL.PROJEKTI,_projekti);
navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};_checkBatteryOptHint=()=>{};vlake.length=0;
window.__v=(p,n)=>vlake.push({nm:'T'+n,br:n,kr:0,color:'#f97316',pts:Array.from({length:10},(_,j)=>({la:44.9+j*2e-4,lo:16+n*2e-3,al:300})),projektId:p,sbId:null,wpts:[],extraLabels:[],poly:L.polyline([],{pane:'vlakeLines',renderer:_vlakeRenderer}).addTo(map)});
for(let i=1;i<=5;i++)__v('A',i);__v('C',1);__v('C',3)}"""

async def main():
    async with async_playwright() as p:
        b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
        await page.set_viewport_size({'width': 390, 'height': 844}); await ev(SEED)
        async def snimi(pid, dugme):
            await ev(f"aktivirajProjekt('{pid}')"); await page.wait_for_function(f"_aktivniProjektId==='{pid}'"); await page.wait_for_timeout(500)
            await ev("switchTab('projekat')"); await page.wait_for_timeout(300)
            pise = (await page.locator('#pr-snimi span').inner_text()).split()[-1]
            if dugme == 'karta': await ev("switchTab('karta')")
            await page.locator('#pr-snimi' if dugme == 'projekat' else '#brec').click()
            await page.wait_for_function("recOn", timeout=4000); r = await ev("[vlake[actI].nm,document.getElementById('rec-nm').textContent,vlake[actI].projektId]")
            await ev("()=>{__v(vlake[actI].projektId,vlake[actI].br);stopRec();document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none')}")
            return [pise] + r
        assert await snimi('A', 'projekat') == ['T6', 'T6', 'T6', 'A']      # poslije pokretanja (ranije: „T1 već postoji")
        assert await snimi('B', 'projekat') == ['T1', 'T1', 'T1', 'B']      # drugi projekat poslije toga (ranije: T7)
        assert await snimi('C', 'karta') == ['T2', 'T2', 'T2', 'C']         # preskočen broj, dugme na karti
        assert await snimi('A', 'karta') == ['T7', 'T7', 'T7', 'A']
        assert not err, err
        await b.close(); print('broj-vlake-707 OK')
asyncio.run(main())
