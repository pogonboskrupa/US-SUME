"""v7.0.9: vlaka obrisana i poslana na server nestane i iz spiska projekta, ne samo sa karte.
Projektant: „Preuzmi podatke” je spremao i vlastite vlake u keš kolega. Admin: spisak je pamtio i ono čega na serveru više nema."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = Path(__file__).parent
S = runpy.run_path(str(T / 'spajanje-projekata-676.py'), run_name='x')
A = runpy.run_path(str(T / 'admin-projekat-679.py'), run_name='x')
N = S['N']
SPISAK = "()=>[...document.querySelectorAll('#project-vlake-list .project-vl-row')].map(e=>JSON.parse(e.dataset.item)[2])"
SEED = """async()=>{const u=sbUser.id;window.DB=__DB;_projekti=[{id:'p1',odjel:'105',gj:'Gomila',povrsina:40,datum:'2026-12-23',korisnik_id:u,sumarija:'Krupa',clanovi:[]}];DB.projekti=JSON.parse(JSON.stringify(_projekti));
 _OL.save(_OL.PROJEKTI,_projekti);_aktivniProjektId='p1';let y=0;for(const nm of ['T1','T2','T2.1']){const m=nm.slice(1).split('.').map(Number);y+=.001;const i=_vsdKreiraj(nm,m[0],m[1]||0,m[1]?'D':null,'#f97316',-1),v=vlake[i];
  for(let j=0;j<8;j++)v.pts.push({la:44.9+j*1e-4,lo:16+y,al:300,ac:5,t:1.7e9+j});v.poly.setLatLngs(v.pts.map(p=>[p.la,p.lo]));await sbFlushVlaka(i)}
 _netKvalitet=()=>'dobra';await POSALJI();_kvcSave('p1',DB.vlake.filter(r=>r.projekt_id==='p1'));switchTab('projekat')}"""
POSALJI = "window.POSALJI=async()=>{await serverPosalji();for(let i=0;i<200&&(_syncInProgress||_serverSaljem);i++)await new Promise(r=>setTimeout(r,10))}"

async def projektant(p):
    b, g, err = await N['U'].pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = g.evaluate
    await g.set_viewport_size({'width': 360, 'height': 760}); await ev(N['JS']); await ev(POSALJI); await ev(SEED); await g.wait_for_timeout(300)
    assert await ev(SPISAK) == ['T1', 'T2', 'T2.1'], await ev(SPISAK)
    await ev("()=>{for(const nm of ['T2.1','T2'])_vlakaObrisi(vlake.findIndex(v=>v.nm===nm))}"); await g.wait_for_timeout(300)
    assert await ev(SPISAK) == ['T1'], ('brisanje čeka slanje', await ev(SPISAK))
    await ev("()=>POSALJI()"); await ev("()=>{switchTab('karta');switchTab('projekat')}"); await g.wait_for_timeout(300)
    assert await ev("DB.vlake.map(r=>r.nm)") == ['T1'] and await ev("_OL.loadQueue().length") == 0
    assert await ev(SPISAK) == ['T1'], ('poslije slanja', await ev(SPISAK))
    # Keš zatečen od ranije verzije, i vlaka obrisana dok ga je još bilo
    await ev("()=>{const a=JSON.parse(localStorage.getItem(_KVC_KEY)||'{}');a.p1={...a.p1,[sbUser.id+'::T9']:{id:'staro',nm:'T9',korisnik_id:sbUser.id,projekt_id:'p1',pts:vlake[0].pts},'k9::T3':{id:'kol',nm:'T3',korisnik_id:'k9',ime:'Marko',projekt_id:'p1',pts:vlake[0].pts.map(p=>({...p,lo:p.lo+.004}))}};localStorage.setItem(_KVC_KEY,JSON.stringify(a));_projektVlakeRender()}")
    assert await ev(SPISAK) == ['T1', 'T3'], await ev(SPISAK)
    assert not err, err; await b.close()

# v7.1.0: kolega obriše svoju vlaku — nestaje i kod mene, sa karte i iz spiska; bez signala ostaje sačuvano
async def clan(p):
    b, g, err = await A['UIE']['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = g.evaluate
    await g.set_viewport_size({'width': 390, 'height': 844}); await ev(A['SEED'])
    await ev("async()=>{closeProjectManagement();_projekti.forEach(p=>p.clanovi=[{korisnik_id:sbUser.id}]);await aktivirajProjekt('A');await sbLoadKolegeVlake();switchTab('projekat')}")
    KARTA = "()=>Object.values(kolegeVlakeMap).filter(v=>map.hasLayer(v.poly)).map(v=>v.nm).sort()"
    await g.wait_for_function(f"JSON.stringify(({SPISAK})())==='[\"T1\",\"T2\"]'", timeout=8000); assert await ev(KARTA) == ['T1', 'T2']
    # Greška servera ili prekid ne smije ništa skinuti
    await ev("async()=>{window._pravi=_vlakePreuzmiStranice;_vlakePreuzmiStranice=async()=>{throw new Error('prekid')};await sbLoadKolegeVlake();_vlakePreuzmiStranice=_pravi}")
    assert await ev(SPISAK) == ['T1', 'T2'] and await ev(KARTA) == ['T1', 'T2'] and await ev("_kvcLoad('A').length") == 2
    # Uživo stiže samo ID obrisane vlake
    await ev("()=>{BAZA=BAZA.filter(r=>r.id!=='a2');_onVlakaRtEvent({eventType:'DELETE',new:{},old:{id:'a2'}})}")
    await g.wait_for_function("Object.values(kolegeVlakeMap).length===1", timeout=8000)
    assert await ev(SPISAK) == ['T1'] and await ev(KARTA) == ['T1'] and await ev("_kvcLoad('A').map(r=>r.nm)") == ['T1']
    # Zadnja vlaka: prazan, ali uspješan odgovor
    await ev("async()=>{BAZA=BAZA.filter(r=>r.projekt_id!=='A');await sbLoadKolegeVlake()}")
    assert await ev(SPISAK) == [] and await ev(KARTA) == [] and await ev("_kvcLoad('A')") == []
    assert not err, err; await b.close()

async def admin(p):
    b, g, err = await A['UIE']['pokreni'](p, {'is_admin': True, 'sumarija': 'Krupa'}); ev = g.evaluate
    await g.set_viewport_size({'width': 1366, 'height': 768}); await ev(A['SEED'])
    # Sve zatečeno na telefonu od ranijeg preuzimanja
    await ev("async()=>{closeProjectManagement();_kvcSave('B',BAZA.filter(r=>r.projekt_id==='B'));await _projVlakePreuzmi('B');await aktivirajProjekt('B');switchTab('projekat')}")
    await g.wait_for_function(f"JSON.stringify(({SPISAK})())==='[\"T1\",\"T5\"]'", timeout=8000)
    await ev("async()=>{BAZA=BAZA.filter(r=>r.id!=='b1');await sbLoadKolegeVlake()}")
    assert await ev(SPISAK) == ['T5'], ('kolega obrisao', await ev(SPISAK))
    await ev("async()=>{BAZA=BAZA.filter(r=>r.id!=='b2');await sbLoadKolegeVlake()}")
    assert await ev(SPISAK) == [], ('sve obrisano', await ev(SPISAK))
    assert not err, err; await b.close()

async def main():
    async with async_playwright() as p:
        r = await asyncio.gather(projektant(p), admin(p), clan(p), return_exceptions=True)
        for x in r:
            if isinstance(x, Exception): raise x if len([y for y in r if y]) < 2 else AssertionError([repr(y) for y in r])
    print('OK obrisana vlaka nestaje i iz spiska projekta')

if __name__ == '__main__':
    asyncio.run(main())
