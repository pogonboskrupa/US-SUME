"""v6.7.6: isti odjel napravljen tri puta. Vlake se PREMJESTE u jedan projekat (isti zapis na serveru, lager i krak ostaju),
prazan projekat se briše tek kad je premještanje na serveru; neposlana vlaka ne ostaje duplirana. Lažni server briše kaskadno kao pravi."""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
I = Path(__file__).with_name('nasumicno-slanje-654.py')
N = {'__file__': str(I), '__name__': 'x'}
exec(I.read_text(encoding='utf8').split('\nasync def main')[0], N)
SNIMI = os.environ.get('SNIMI')
PRIPREMA = """async()=>{const u=sbUser.id,P=(id,d)=>({id,odjel:'105',gj:'Gomila',povrsina:40,datum:d,korisnik_id:u,sumarija:'Krupa',clanovi:[]});
 window.__sel=sb.from;sb.from=t=>{const q=__sel(t),run=q.run.bind(q);if(t==='projekti')q.run=async()=>{const prije=DB.projekti.map(p=>p.id),r=await run();if(q.op==='delete'){const sad=new Set(DB.projekti.map(p=>p.id));DB.vlake=DB.vlake.filter(v=>!v.projekt_id||sad.has(v.projekt_id)||!prije.includes(v.projekt_id))}return r};return q};
 window.DB=__DB;_projekti=[P('p1','2026-12-23'),P('p2','2026-12-24'),P('p3','2026-12-25'),{...P('p4','2026-12-20'),odjel:'31'}];DB.projekti=JSON.parse(JSON.stringify(_projekti));_OL.save(_OL.PROJEKTI,_projekti);_aktivniProjektId='p1';
 let y=0;const mk=async(pid,nm,x={})=>{const m=nm.slice(1).split('.').map(Number);y+=.001;const i=_vsdKreiraj(nm,m[0],m[1]||0,m[1]?'D':null,'#f97316',-1),v=vlake[i];v.projektId=pid;Object.assign(v,x);for(let j=0;j<8;j++)v.pts.push({la:44.9+j*1e-4,lo:16+y,al:300,ac:5,t:1.7e9+j});v.poly.setLatLngs(v.pts.map(p=>[p.la,p.lo]));await sbFlushVlaka(i)};
 _aktivniProjektId='p2';await mk('p2','T1',{lager:'L4'});await mk('p2','T1.1');await mk('p2','T2');_aktivniProjektId='p1';await mk('p1','T1',{lager:'L1'});await mk('p1','T1.1');
 _netKvalitet=()=>'dobra';await serverPosalji();for(let i=0;i<100&&(_syncInProgress||_serverSaljem);i++)await new Promise(r=>setTimeout(r,10));
 DB.vlake.push({id:'samo-server',rev:1,korisnik_id:u,projekt_id:'p2',nm:'T7',br:7,kr:0,boja:'#fff',sumarija:'Krupa',pts:[{la:44.91,lo:16.2,al:1},{la:44.911,lo:16.2,al:1}],updated_at:new Date().toISOString()});
 // treća se šalje, server je primi, a odgovor se izgubi
 _aktivniProjektId='p3';await mk('p3','T1',{lager:'L9'});__F.gubi=1;await serverPosalji();for(let i=0;i<200&&(_syncInProgress||_serverSaljem);i++)await new Promise(r=>setTimeout(r,10));__F.gubi=0;
 _aktivniProjektId='p1';switchTab('projekat');return [DB.vlake.length,_OL.loadQueue().length]}"""
IDS = "()=>Object.fromEntries(DB.vlake.map(v=>[v.projekt_id+' '+v.nm,v.id]))"


async def main():
    async with async_playwright() as p:
        for w, tema in ((360, 'day'), (1366, 'night')):
            b, g, err = await N['U'].pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = g.evaluate
            await g.set_viewport_size({'width': w, 'height': 760}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
            await ev(N['JS']); r = await ev(PRIPREMA); assert r == [7, 1], r
            ids = await ev(IDS)

            async def slika(n):
                await g.wait_for_timeout(300)
                if SNIMI: await g.screenshot(path=f'{SNIMI}/s676-{w}-{n}.png')
            # Projekat sam kaže da odjel postoji više puta i vodi na spajanje
            await g.wait_for_timeout(300); t = await g.inner_text('#proj-fali'); assert 'Ovaj odjel imaš u 3 projekta' in t, t
            await slika('nudi'); await g.locator('#proj-fali button', has_text='Spoji').click()
            t = await g.inner_text('#imv-projekti'); assert '24.12.2026' in t and '25.12.2026' in t and t.index('105') < t.index('31'), t
            await g.click('[data-project=p2]'); await g.wait_for_selector('.imv-red'); await slika('premjesti')
            assert await g.get_attribute('#imv-nacin [data-n=premjesti]', 'aria-pressed') == 'true'
            red = await ev("[..._impTracks.keys()].map(i=>[_impTracks[i].name,document.getElementById('imv-nm-'+i).value])")
            assert red == [['T1', 'T3'], ['T1.1', 'T3.1'], ['T2', 'T2'], ['T7', 'T7']], red
            m = await ev("(()=>{const M=document.getElementById('imv-modal'),b=M.querySelector('.imv-body');return [b.scrollWidth-b.clientWidth,[...M.querySelectorAll('button')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.innerText)]})()"); assert m == [0, []], m
            await g.click('.imv-red:nth-child(2) label'); assert await ev("document.getElementById('imv-chk-0').checked") and not await ev("document.getElementById('imv-chk-2').checked")
            await g.click('#imv-sve'); assert 'Premjesti (4)' in await g.inner_text('#imv-ok')
            await g.click('#imv-ok'); await g.wait_for_selector('#dlg-sheet.show, #dlg-sheet[style*="block"], #dlg-ok:visible')
            assert 'prazan' in await g.inner_text('#dlg-msg'); await slika('prazan')
            assert await ev("DB.vlake.filter(v=>v.projekt_id==='p2').length") == 4, 'još nije poslano'
            await g.click('#dlg-ok'); await g.wait_for_function("document.getElementById('dlg-msg').innerText.includes('nisu poslane')"); await g.wait_for_timeout(350)
            await g.click('#dlg-ok'); await g.wait_for_function("!_projekti.some(p=>p.id==='p2')", timeout=20000); await g.wait_for_timeout(300)
            sad = await ev(IDS)
            assert sad['p1 T3'] == ids['p2 T1'] and sad['p1 T3.1'] == ids['p2 T1.1'] and sad['p1 T2'] == ids['p2 T2'] and sad['p1 T7'] == 'samo-server', (ids, sad)
            assert sad['p1 T1'] == ids['p1 T1'] and not any(k.startswith('p2') for k in sad) and not await ev("DB.projekti.some(p=>p.id==='p2')")
            q = await ev("(()=>{const v=vlake.find(v=>v.projektId==='p1'&&v.nm==='T3'),k=vlake.find(v=>v.nm==='T3.1');return [v.lager,v.pts[0].t,_parentOf(k)===vlake.indexOf(v),DB.vlake.find(x=>x.nm==='T3').lager]})()")
            assert q == ['L4', 1.7e9, True, 'L4'], q
            # Treći projekat: vlaka je na serveru, a telefon to ne zna (izgubljen odgovor)
            await ev("_impSpojiOdjel('p1')"); await g.click('[data-project=p3]'); await g.wait_for_selector('.imv-red'); await g.click('#imv-sve'); await g.click('#imv-ok')
            await g.wait_for_function("document.getElementById('dlg-msg').innerText.includes('prazan')"); await g.wait_for_timeout(350); await g.click('#dlg-cancel'); await g.wait_for_timeout(300)
            await ev("async()=>{await serverPosalji();for(let i=0;i<100&&(_syncInProgress||_serverSaljem);i++)await new Promise(r=>setTimeout(r,10))}")
            r = await ev("[DB.vlake.map(v=>v.projekt_id+' '+v.nm).sort(),_OL.loadQueue().length,vlake.map(v=>v.projektId+' '+v.nm).sort()]")
            assert r[0] == ['p1 T1', 'p1 T1.1', 'p1 T2', 'p1 T3', 'p1 T3.1', 'p1 T4', 'p1 T7'] and r[1] == 0 and r[2] == r[0], r
            # Bez veze se projekat ne briše
            await ev("()=>{__F.pad=1;_pdProjektId='p3';window.__d=deleteProjektUI();}"); await g.wait_for_timeout(500)
            assert await ev("_projekti.some(p=>p.id==='p3')&&DB.projekti.some(p=>p.id==='p3')")
            # Ponovno pokretanje sa telefona: premještene ostaju u novom projektu
            await ev("async()=>{__F.pad=0;_saveLocalVlake();vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;await sbLoadVlake()}")
            assert await ev("vlake.map(v=>v.projektId+' '+v.nm).sort()") == r[0]
            assert not err, err
            await b.close()
    print('OK spajanje projekata: premještanje, slanje pa brisanje praznog, izgubljen odgovor')

if __name__ == '__main__':
    asyncio.run(main())
