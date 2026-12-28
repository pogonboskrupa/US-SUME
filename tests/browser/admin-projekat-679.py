"""v6.8.0: admin iz Korisnika prikaže odjele na karti (dva projekta istog odjela); tab Projekat ih otvara sa svim vlakama."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('studio-uredi-675.py')), run_name='x')['UIE']
SNIMI = os.environ.get('SNIMI')
SEED = """async()=>{const u=sbUser.id;vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;localStorage.setItem(_OL.QUEUE,'[]');
const P=(id,k)=>({id,odjel:'14',gj:'Risovac Krupa',datum:'2026-12-23',korisnik_id:k,sumarija:'Krupa',povrsina:20,clanovi:[]});
window.PR=[P('A','k2'),P('B','k3'),P('C','k3')];_projekti=PR.slice();_OL.save(_OL.PROJEKTI,_projekti);kolegeMap.k2={ime:'Marko Kolega',color:'#f97316',sumarija:'Krupa'};kolegeMap.k3={ime:'Ivan Drugi',color:'#22c55e',sumarija:'Krupa'};
const pts=(x,n)=>Array.from({length:n},(_,j)=>({la:44.9+j*2e-4,lo:16+x,al:300}));
const red=(id,k,p,nm,x)=>({id,korisnik_id:k,projekt_id:p,sumarija:'Krupa',nm,br:1,kr:nm.split('.').length-1,boja:'#f97316',lager:null,lager_pt:null,na_putu:false,projektant_ime:null,pts:pts(x,10),rev:1,updated_at:'2026-12-23T10:00:00Z'});
window.BAZA=[red('a1','k2','A','T1',0),red('a2','k2','A','T2',2e-3),red('b1','k3','B','T1',4e-3),red('b2',u,'B','T5',6e-3),red('c1','k3','C','T9',8e-3)];
window.MREZA=true;window.UPITI=[];_mrezaProbaj=()=>MREZA;const from=sb.from.bind(sb);sb.from=t=>{if(t!=='vlake')return from(t);const f=[];let od=0;const q={select:()=>q,order:()=>q,range:a=>(od=a,q),limit:()=>q,eq:(k,v)=>(k==='projekt_id'&&UPITI.push(v),f.push(r=>r[k]===v),q),neq:(k,v)=>(f.push(r=>r[k]!==v),q),
 then:(a,b)=>Promise.resolve({data:JSON.parse(JSON.stringify(BAZA.filter(r=>f.every(x=>x(r))).slice(od))),error:null}).then(a,b)};return q};
_pmNadzor=true;_pmAdminRows=PR.map(p=>({...p,vlasnik:kolegeMap[p.korisnik_id].ime,maticnih:2,krakova:0,ukupno_m:400}));_pmTab='aktivni';document.getElementById('pm-modal').classList.add('show');_pmRenderList()}"""
SPISAK = "()=>[...document.querySelectorAll('#project-vlake-list .project-vl-row')].map(e=>JSON.parse(e.dataset.item)[1])"

async def jedan(p, w, h, tema):
    b, page, err = await UIE['pokreni'](p, {'is_admin': True, 'sumarija': 'Krupa'}); ev = page.evaluate
    await page.set_viewport_size({'width': w, 'height': h}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'"); await ev(SEED)
    async def ceka(ids): await page.wait_for_function(f"JSON.stringify(({SPISAK})())===JSON.stringify({ids})", timeout=8000)
    for i in ('A', 'B'):
        await page.locator(f'#pm-list input[data-project="{i}"]').check(); await page.wait_for_function(f"_pmKartaSet.has('{i}')")
    assert await ev("_aktivniProjektId") is None
    await ev("()=>{closeProjectManagement();switchTab('projekat')}")
    # Zadnji izabrani, uz vlaku snimljenu na adminov nalog (b2)
    await ceka("['b1','b2']"); assert await ev("_aktivniProjektId") == 'B' and await page.locator('#pd-uredi-vlake-btn').is_visible()
    assert await ev("!_pmKartaGrp.hasLayer(_pmKartaSet.get('B').grp)&&_pmKartaGrp.hasLayer(_pmKartaSet.get('A').grp)"), 'aktivni odjel je nacrtan dvaput'
    c = page.locator('#proj-na-karti button'); assert await c.count() == 2 and 'Marko' in await c.nth(0).inner_text() and await c.nth(1).get_attribute('aria-pressed') == 'true'
    m = await ev("()=>{const e=document.getElementById('proj-panel');return [e.scrollWidth-e.clientWidth,Math.min(...[...document.querySelectorAll('#proj-na-karti button')].map(x=>x.offsetHeight))]}"); assert m[0] <= 0 and m[1] >= 44, m
    if SNIMI: await page.wait_for_timeout(400); await page.screenshot(path=f'{SNIMI}/s679-{w}-{tema}.png')
    await c.nth(0).click(); await ceka("['a1','a2']"); assert await ev("_aktivniProjektId") == 'A'
    # Povratak na tab ostaje na onome što je korisnik izabrao
    await ev("()=>{switchTab('karta');switchTab('projekat')}"); await ceka("['a1','a2']")
    # Projekat sa spiska, bez aktiviranja: vlake se preuzmu za pregled
    await ev("showProjektDetalji('C')"); await ceka("['c1']"); assert await ev("_aktivniProjektId") == 'A'
    # Bez veze se to kaže, ne piše da vlaka nema
    await ev("()=>{_projVlakePreuzmi.kes.clear();_projVlakePreuzmi.kad={};MREZA=false;showProjektDetalji('C')}"); assert 'nema veze' in await page.locator('#project-vlake-list').inner_text()
    await ev("MREZA=true")
    # Skidanje kvačice aktivnom odjelu skida ga i sa karte; ostaje drugi
    await ev("()=>{document.getElementById('pm-modal').classList.add('show');_pmRenderList()}"); await page.locator('#pm-list input[data-project="A"]').uncheck()
    await page.wait_for_function("!_aktivniProjektId&&!Object.keys(kolegeVlakeMap).length&&_pmKartaGrp.hasLayer(_pmKartaSet.get('B').grp)")
    await ev("()=>{closeProjectManagement();switchTab('projekat')}"); await ceka("['b1','b2']"); assert await page.locator('#proj-na-karti').is_hidden()
    assert not err, err
    await b.close()

async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 360, 740, 'day'), jedan(p, 390, 844, 'night'), jedan(p, 1366, 768, 'night'))
    print('OK admin: odjeli sa karte se otvaraju u Projektu sa svim vlakama')

if __name__ == '__main__':
    asyncio.run(main())
