"""v7.0.5: vlake po danima (Projekat i Upravljanje projektima, admin i projektant), dan na karti; admin vidi zašto brisanje ne prolazi."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('studio-uredi-675.py')), run_name='x')['UIE']
SNIMI, SIROK = os.environ.get('SNIMI'), os.environ.get('SIROK')
# Projekat P: moja T1 (dva dana, tačka u sredini bez vremena), krak T1.1 (drugi dan), kolegina T2 (prvi dan), nacrtana T3 (nastala treći dan) i stara T4.
SEED = """()=>{const u=sbUser.id;vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;localStorage.setItem(_OL.QUEUE,'[]');kolegeVlakeMap={};
const P=(id,k,o)=>({id,odjel:o,gj:'Risovac Krupa',datum:'2026-12-01',korisnik_id:k,sumarija:'Krupa',povrsina:20,clanovi:[]});
_projekti=[P('P',u,'105'),P('Z','k2','106')];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);kolegeMap={k2:{ime:'Emir Kolega',color:'#38bdf8',sumarija:'Krupa'}};
const D=(d,h,m)=>new Date(2026,11,d,h,m).getTime()/1000;
const lin=(x,y,n,t)=>Array.from({length:n},(_,j)=>({la:44.9+(y+j*10)/111195,lo:16+x,...(t(j)?{al:300,ac:5,t:t(j)}:{al:0})}));
const red=(id,k,nm,pts,c)=>({id,korisnik_id:k,projekt_id:'P',sumarija:'Krupa',nm,br:1,kr:nm.split('.').length-1,boja:'#f97316',lager:null,lager_pt:null,na_putu:false,projektant_ime:k===u?null:'Emir Kolega',pts,rev:1,updated_at:'2026-12-27T10:00:00Z',created_at:c||'2026-12-20T10:00:00Z'});
window.BAZA=[red('a1',u,'T1',lin(0,0,41,j=>j===10?0:j<=20?D(14,8,j):D(15,9,j))),red('a2',u,'T1.1',lin(1e-3,200,11,j=>D(15,11,j))),red('b1','k2','T2',lin(2e-3,0,31,j=>D(14,10,j))),
 red('a3',u,'T3',lin(3e-3,0,21,()=>0),new Date(2026,11,17,12).toISOString()),{...red('a4',u,'T4',lin(4e-3,0,11,()=>0)),created_at:null}];
window.RPC=[];window.NACIN='nema';window.KOPIJA='';
const from=sb.from.bind(sb);sb.from=t=>{if(t!=='vlake'&&t!=='dnevni_log')return from(t);const f=[];let od=0;const q={select:()=>q,order:()=>q,range:a=>(od=a,q),limit:()=>q,eq:(k,v)=>(f.push(r=>r[k]===v),q),neq:(k,v)=>(f.push(r=>r[k]!==v),q),
 then:(a,b)=>Promise.resolve({data:t==='vlake'?JSON.parse(JSON.stringify(BAZA.filter(r=>f.every(x=>x(r))).slice(od))):[],error:null}).then(a,b)};return q};
sb.rpc=async(fn,a)=>{RPC.push(fn);if(fn==='admin_projekti_pregled')return{data:_projekti.map(p=>({...p,vlasnik:p.korisnik_id===u?'Test Editor':'Emir Kolega',maticnih:3,krakova:1,ukupno_m:1300,zadnja_izmjena:'2026-12-27T10:00:00Z'})),error:null};
 if(fn==='admin_brise_projekat')return NACIN==='nema'?{data:null,error:{code:'PGRST202',message:'x'}}:NACIN==='kvar'?{data:null,error:{code:'23503',message:'update or delete violates foreign key'}}:{data:{obrisan:true},error:null};return{data:[],error:null}};
_mrezaProbaj=()=>true;
const j=r=>JSON.parse(JSON.stringify(r));if(!sbProfile.is_admin){_applyVlakeRows(j(BAZA.filter(r=>r.korisnik_id===u)));}
BAZA.filter(r=>r.korisnik_id!==u||sbProfile.is_admin).forEach(r=>{kolegeVlakeMap[r.korisnik_id+'::'+r.nm]={nm:r.nm,kr:r.kr,pts:j(r.pts),color:'#38bdf8',korisnikId:r.korisnik_id,projektId:'P',sbId:r.id,ime:r.korisnik_id===u?'Test Editor':'Emir Kolega'}});}"""

DANI = "s=>[...document.querySelectorAll(s+' .rd-dan')].map(d=>[d.dataset.dan,d.querySelector('.rd-m').textContent])"


async def jedan(p, w, tema, admin):
    b, page, err = await UIE['pokreni'](p, {'is_admin': admin, 'sumarija': 'Krupa'}); ev, loc = page.evaluate, page.locator; page.set_default_timeout(6000)
    await page.set_viewport_size({'width': w, 'height': 740}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
    if SIROK: await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
    await ev(SEED)

    async def slika(i):
        if SNIMI: await page.wait_for_timeout(350); await page.screenshot(path=f'{SNIMI}/rd-{w}-{"adm" if admin else "pro"}-{i}.png')

    async def stane(s):
        m = await ev("""s=>{const e=document.querySelector(s);return {s:e.scrollWidth-e.clientWidth,b:[...e.querySelectorAll('.rad-dani button,.rad-dani summary,#pm-list button')].filter(x=>x.offsetParent&&(x.offsetHeight<43.5||x.scrollWidth>x.clientWidth+1)).map(x=>x.className+x.innerText+x.offsetHeight)}}""", s)
        assert m['s'] <= 0 and not m['b'], (w, s, m)

    # ── Projekat → Po danima ──
    await ev("switchTab('projekat')"); await loc('#pr-tab-dnevnik').click()
    assert await loc('#pr-tab-dnevnik').inner_text() == 'Po danima'
    await page.wait_for_function("document.querySelectorAll('#proj-dani .rd-dan').length===3")
    # Najnoviji prvi; tačka bez vremena pripada danu u kojem je snimljena, pa je zbir tačan. Dan 14.: T1 200 + T2 300; 15.: T1 200 + T1.1 100; nacrtana po danu nastanka.
    assert await ev(DANI, '#proj-dani') == [['2026-12-17', '200 m'], ['2026-12-15', '300 m'], ['2026-12-14', '500 m']], await ev(DANI, '#proj-dani')
    t = await loc('#proj-dani').inner_text()
    assert 'Bez datuma' in t and '100 m' in t and '3 dana' in t, t
    d14 = loc('#proj-dani .rd-dan[data-dan="2026-12-14"]'); await d14.locator('summary').click(); t = await d14.inner_text()
    assert '14.12.2026' in t and 'pon' in t.lower() and 'T1' in t and 'T2' in t and 'T1.1' not in t and 'Emir Kolega' in t and '08:00' in t and '10:30' in t, t
    assert 'nacrtan' in (await loc('#proj-dani .rd-dan[data-dan="2026-12-17"]').text_content()).lower()
    # nastavak vlake drugi dan je označen
    d15 = loc('#proj-dani .rd-dan[data-dan="2026-12-15"]'); await d15.locator('summary').click(); assert 'nastavak' in await d15.inner_text()
    await stane('#proj-panel'); await d14.scroll_into_view_if_needed(); await slika('projekat')
    # izbor projektanta
    await loc('#proj-dani .rd-ko button', has_text='Emir').click()
    assert await ev(DANI, '#proj-dani') == [['2026-12-14', '300 m']]
    await loc('#proj-dani .rd-ko button', has_text='Svi').click()

    # ── Dan na karti ──
    await d14.locator('summary').click() if not await d14.evaluate('e=>e.open') else None
    await d14.get_by_role('button', name='Prikaži na karti').click()
    await page.wait_for_selector('#rd-karta'); assert await ev("_activeTab") == 'karta'
    m = await ev("()=>({dan:RadPoDanima.stanje().dan,ist:RadPoDanima.stanje().istaknuto,ev:getComputedStyle(document.querySelector('.leaflet-rad-dani-pane')||document.body).pointerEvents,t:document.getElementById('rd-karta').innerText})")
    assert m['dan'] == '2026-12-14' and abs(m['ist'] - 500) < 3 and '500 m' in m['t'], m
    k = await ev("""()=>{const r=document.getElementById('rd-karta').getBoundingClientRect(),a=document.getElementById('action-bar').getBoundingClientRect();return {l:r.left,d:r.right,dno:r.bottom,a:a.height?a.top:9999,s:[...document.querySelectorAll('#rd-karta button')].filter(x=>x.offsetHeight<43.5).length}}""")
    assert k['l'] >= 0 and k['d'] <= w and k['dno'] <= k['a'] + 1 and not k['s'], k
    await slika('dan')
    # Klik na kartu i dalje prolazi ispod prikaza
    assert await ev("()=>{const r=map.getContainer().getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !e.closest('.leaflet-rad-dani-pane')||getComputedStyle(e).pointerEvents==='none'}")
    await loc('#rd-karta button[data-dan="2026-12-15"]').click(); assert abs(await ev("RadPoDanima.stanje().istaknuto") - 300) < 3
    await loc('#rd-karta button[data-dan=""]').click(); assert abs(await ev("RadPoDanima.stanje().istaknuto") - 1000) < 5; await slika('svi')
    await loc('#rd-karta').get_by_role('button', name='Zatvori prikaz po danima').click()
    assert await loc('#rd-karta').count() == 0 and await ev("!RadPoDanima.stanje().dan&&!document.querySelectorAll('.leaflet-rad-dani-pane canvas').length")

    # ── Upravljanje projektima: isto u detaljima, za admina i projektanta ──
    await ev("showProjectManagement()"); await page.wait_for_selector('#pm-list .pm-card')
    y = await ev("()=>document.querySelector('#pm-list .pm-card').getBoundingClientRect().top"); assert y < 400, ('prvi projekat je prenisko', y)
    await stane('#pm-box'); await slika('spisak')
    await loc('#pm-list .pm-card[data-project="P"]').click(); await page.wait_for_selector('#pm-detail .rd-dan')
    assert [x[0] for x in await ev(DANI, '#pm-detail')] == ['2026-12-17', '2026-12-15', '2026-12-14']
    await stane('#pm-box'); await loc('#pm-detail .rad-dani').scroll_into_view_if_needed(); await slika('detalj')
    q = loc('#pm-detail .rd-dan[data-dan="2026-12-15"]'); await q.locator('summary').click(); await q.get_by_role('button', name='Prikaži na karti').click()
    await page.wait_for_selector('#rd-karta'); assert not await ev("document.getElementById('pm-modal').classList.contains('show')"); await ev("RadPoDanima.skloni()")

    # ── Brisanje ──
    await ev("showProjectManagement()"); await page.wait_for_selector('#pm-list .pm-card')
    kante = loc('#pm-list .pm-card-del'); assert await kante.count() == (2 if admin else 0)
    if admin:
        dlg = loc('#dlg-sheet.show')
        for nacin, ocek in (('nema', 'pokreni_na_serveru_2026-12-28.sql'), ('kvar', 'foreign key')):
            await ev("n=>{NACIN=n}", nacin); await loc('#pm-list .pm-card-del[data-project="P"]').click(); await dlg.wait_for(); await page.wait_for_timeout(350); await ev("_dlgCommit()")
            # Razlog ostaje na ekranu dok ga admin ne zatvori (prije: kratka poruka koja nestane)
            await page.wait_for_function("t=>document.querySelector('#dlg-sheet.show')&&document.getElementById('dlg-msg').innerText.includes(t)", arg=ocek)
            t = await loc('#dlg-msg').inner_text(); assert 'Ništa nije obrisano' in t, t
            await slika('razlog-' + nacin); await ev("_dlgCommit()"); await page.wait_for_timeout(450)
        await loc('#pm-tabs button', has_text='Aktivni odjeli').click(); assert await loc('#pm-list .pm-card-del').count() == 2, 'kanta i u drugom podtabu'
        await stane('#pm-box'); await ev("()=>{NACIN='ok'}"); await loc('#pm-list .pm-card-del[data-project="Z"]').click(); await dlg.wait_for(); await page.wait_for_timeout(350); await ev("_dlgCommit()")
        await page.wait_for_function("!_projekti.some(p=>p.id==='Z')")
    assert not err, err
    await b.close()


async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 360, 'night', True), jedan(p, 320, 'day', False), jedan(p, 390, 'day', True))
    print('OK rad po danima + upravljanje projektima')

asyncio.run(main())
