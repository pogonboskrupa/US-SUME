"""v6.7.8: vlasnik projekta i admin ispravljaju vlake kolega (Uredi). Zapis ostaje autoru, ništa ne ulazi među moje vlake,
ispravka preživi gašenje i izgubljen odgovor, a noviju verziju autora ne prepisuje."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('studio-uredi-675.py')), run_name='x')['UIE']
SNIMI = os.environ.get('SNIMI')
SEED = """async vl=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),u=sbUser.id;vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;localStorage.setItem(_OL.QUEUE,'[]');
_projekti=[{id:'P',odjel:'14',gj:'Risovac Krupa',datum:'2026-12-23',korisnik_id:vl?u:'k3',sumarija:'Krupa',clanovi:[{korisnik_id:'k2'},{korisnik_id:u}]}];_OL.save(_OL.PROJEKTI,_projekti);
const pts=(x,n)=>Array.from({length:n},(_,j)=>({la:44.9+j*2e-4,lo:16+x,al:300,t:1766400000+j*30}));
const red=(id,k,nm,p,ime)=>({id,korisnik_id:k,projekt_id:'P',sumarija:'Krupa',nm,br:parseInt(nm.slice(1)),kr:nm.split('.').length-1,strana:null,boja:'#f97316',lager:null,lager_pt:null,na_putu:false,projektant_ime:ime,pts:p,rev:3,updated_at:'2026-12-23T10:00:00Z'});
window.BAZA=[red('m1',u,'T1',pts(0,10),'Ja'),red('k1','k2','T2',pts(2e-3,12),'Marko Kolega'),red('k11','k2','T2.1',pts(2e-3,12).slice(5,6).concat(pts(3e-3,12).slice(6,11)),'Marko Kolega')];
window.RPC=[];window.GUBI=0;sb.rpc=async(fn,a)=>{if(fn!=='uredi_vlaku_projekta')return{data:null,error:null};RPC.push(a);const r=BAZA.find(x=>x.id===a.p_id);if(r.rev!==a.p_rev)return{data:{konflikt:true},error:null};
 Object.assign(r,JSON.parse(JSON.stringify(a.p)));r.rev++;r.updated_at=new Date().toISOString();if(GUBI-->0)return{data:null,error:{message:'Failed to fetch'}};return{data:{id:r.id,rev:r.rev,updated_at:r.updated_at},error:null}};
const from=sb.from.bind(sb);sb.from=t=>{if(t!=='vlake')return from(t);const f=[];let od=0;const q={select:()=>q,order:()=>q,range:a=>(od=a,q),limit:()=>q,eq:(k,v)=>(f.push(r=>k==='id'||k==='korisnik_id'||k==='projekt_id'?r[k]===v:true),q),neq:(k,v)=>(f.push(r=>r[k]!==v),q),
 maybeSingle:async()=>({data:JSON.parse(JSON.stringify(BAZA.find(r=>f.every(x=>x(r)))||null)),error:null}),then:(a,b)=>Promise.resolve({data:JSON.parse(JSON.stringify(BAZA.filter(r=>f.every(x=>x(r))).slice(od))),error:null}).then(a,b)};return q};
if(!isReadOnly())_applyVlakeRows([JSON.parse(JSON.stringify(BAZA[0]))]);aktivirajProjekt('P');await w(300);await sbLoadKolegeVlake();switchTab('projekat');await w(300);}"""
POSALJI = """async()=>{_redUkloni(o=>o.type==='upsert_odjel');_mrezaProbaj=()=>true;_serverSaljem=true;try{for(let i=0;i<3;i++)await _processOfflineQueue(true)}finally{_serverSaljem=false}return _OL.loadQueue().filter(o=>o.type==='uredi_vlaku').map(o=>o._lastErr?.code||'ceka')}"""
STANJE = "({moje:vlake.map(v=>v.nm),kol:Object.keys(kolegeVlakeMap).sort(),lok:_loadLocalVlake().map(r=>r.nm),red:_OL.loadQueue().filter(o=>o.type!=='upsert_odjel').map(o=>[o.type,o.payload.nm])})"


async def jedan(p, w, h, tema, uloga):
    adm = uloga == 'admin'
    b, page, err = await UIE['pokreni'](p, {'is_admin': adm, 'sumarija': 'Krupa'}); ev = page.evaluate
    await page.set_viewport_size({'width': w, 'height': h}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
    if os.environ.get('SIROK'): await page.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
    await ev(SEED, uloga == 'vlasnik')
    moje = [] if adm else ['T1']; svi = 3; ja = ['11111111-1111-4111-8111-111111111111::T1'] if adm else []
    panel = page.locator('#vsd-panel')
    if uloga == 'clan':   # član projekta: samo svoje vlake, u prozoru kolegine nema Uredi
        await page.click('#pd-uredi-vlake-btn'); await page.wait_for_selector('#vsd-panel .vsd-li'); assert await panel.locator('.vsd-li').count() == 1
        await ev("()=>{vlakeStudioClose();showKolegeVlakaInfo('k2::T2',map.getCenter())}"); assert await page.locator('#vlaka-popup').is_visible() and not await page.locator('#vp-tudja').is_visible()
        assert not err, err; await b.close(); return
    await page.click('#pd-uredi-vlake-btn'); await page.wait_for_selector('#vsd-panel .vsd-li')
    assert await panel.locator('.vsd-li').count() == svi and await page.locator('.vsd-au').count() == 2 + len(ja), await panel.inner_text()
    async def sirina(ime):
        m = await ev("()=>{const e=document.getElementById('vsd-panel'),r=e.getBoundingClientRect();return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.innerText),r.left<0||r.right>innerWidth+1]}")
        assert m[0] <= 0 and not m[1] and not m[2], (w, ime, m)
        if SNIMI: await page.wait_for_timeout(250); await page.screenshot(path=f'{SNIMI}/s678-{w}-{tema}-{uloga}-{ime}.png')
    await sirina('spisak')
    # Svaka vlaka sa spiska se može izabrati
    for i in range(svi):
        if not await page.locator('#vsd-panel .vsd-li').count(): await ev('StudioU.sve()')
        await panel.locator('.vsd-li').nth(i).click(); assert await ev("_vsdSel!==null&&!!document.querySelector('.vsd-cijela')")
    assert (await ev(STANJE))['red'] == [], 'sam izbor ne smije ništa mijenjati'
    # Kolegina T2: nema Obriši i Spoji; pomjeranje spoja povuče krak; ispravka ide u svoj red, ne među moje vlake
    await ev("_vsdSelect(vlake.findIndex(v=>v.nm==='T2'),false)")
    t = await panel.text_content(); assert 'Marko Kolega' in t and 'Obriši vlaku' not in t and 'Spoji' not in t and (await ev("document.querySelector('#vsd-panel .vsd-main').textContent.includes('Nova')")) != adm, t
    await sirina('kolegina')
    await ev("()=>{const v=vlake[_vsdSel],{pts,spoj}=_vsdSpojevi(v);_vsdZamijeni(v,pts.slice(0,9),spoj);_vsdRender()}")
    await page.locator('.vsd-undo').first.click(); assert await ev("vlake[_vsdSel].pts.length") == 12
    await ev("()=>{const v=vlake[_vsdSel],{pts,spoj}=_vsdSpojevi(v);_vsdZamijeni(v,pts.slice(0,9),spoj);v.lager='L4';_vsdRender();_saveLocalVlake()}")   # upis svih mojih vlaka usred uređivanja
    await ev("vlakeStudioClose()"); await page.wait_for_timeout(300)
    s = await ev(STANJE); assert s == {'moje': moje, 'kol': ja + ['k2::T2', 'k2::T2.1'], 'lok': moje, 'red': [['uredi_vlaku', 'T2']]}, s
    r = await ev("(()=>{const e=kolegeVlakeMap['k2::T2'],p=_projektVlakeRows('P').filter(x=>x.nm==='T2');return [e.pts.length,e.lager,map.hasLayer(e.poly),p.length,p[0].pts.length,p[0].korisnik_id,BAZA[1].pts.length,Object.keys(_vlakaSaveTimers).length]})()")
    assert r == [9, 'L4', True, 1, 9, 'k2', 12, 0], r
    # Dodir na vlaku kolege: Uredi vodi na nju. Preimenovanje T2 → T7 povuče i krak
    await ev("()=>{switchTab('karta');showKolegeVlakaInfo('k2::T2',map.getCenter())}"); await page.wait_for_timeout(150)
    if SNIMI: await page.screenshot(path=f'{SNIMI}/s678-{w}-{tema}-{uloga}-prozor.png')
    await page.locator('#vp-tudja').click(); await page.wait_for_function("_vsdOn&&_vsdTab==='uredi'&&vlake[_vsdSel]?.nm==='T2'")
    assert await ev("_vlPreimenujStablo(vlake[_vsdSel],'T7')"); await ev("vlakeStudioClose()"); await page.wait_for_timeout(300)
    s = await ev(STANJE); assert s['kol'] == ja + ['k2::T7', 'k2::T7.1'] and s['moje'] == moje and sorted(s['red']) == [['uredi_vlaku', 'T7'], ['uredi_vlaku', 'T7.1']], s
    # Ponovno učitavanje prije slanja (i bez servera, iz keša) pokazuje moju ispravku
    await ev("sbLoadKolegeVlake()"); assert (await ev(STANJE))['kol'] == ja + ['k2::T7', 'k2::T7.1']
    if not adm: assert await ev("_kvcLoad('P').find(r=>r.id==='k1').pts.length") == 9
    # Slanje uz izgubljen odgovor: drugi pokušaj ne pravi konflikt, autor i projekat ostaju
    await ev("GUBI=1"); await ev(POSALJI); q = await ev(POSALJI); assert q == [], (uloga, w, q, await ev("[RPC.map(a=>[a.p_id,a.p_rev,a.p.nm]),BAZA.map(x=>[x.id,x.rev]),_OL.loadQueue().map(o=>[o.type,o.payload.id,o.knownRev,o._lastErr,o._prevPayloads?.length,o._verPoslana])]"))
    r = await ev("BAZA.slice(1).map(x=>[x.nm,x.korisnik_id,x.projekt_id,x.pts.length,x.lager,x.projektant_ime])")
    assert r[0] == ['T7', 'k2', 'P', 9, 'L4', 'Marko Kolega'] and r[1][:3] == ['T7.1', 'k2', 'P'], r
    assert await ev("RPC.every(a=>!('korisnik_id' in a.p)&&!('projekt_id' in a.p))")
    await ev("sbLoadKolegeVlake()"); assert (await ev(STANJE))['kol'] == ja + ['k2::T7', 'k2::T7.1']
    # Nova ispravka poslije slanja ide sa novom verzijom
    ur = "n=>{TudjeVlake.otvori('k1');const v=vlake[_vsdSel],{pts,spoj}=_vsdSpojevi(v);_vsdZamijeni(v,pts.slice(0,n),spoj);vlakeStudioClose()}"
    await ev(ur, 8); assert await ev(POSALJI) == [] and await ev("BAZA[1].pts.length") == 8
    # Autor je u međuvremenu poslao svoje: ne prepisuje se, ispravka ostaje u redu; i poslije ponovnog učitavanja
    await ev(ur, 7); await ev("()=>{BAZA[1].rev++;BAZA[1].lager='L9'}"); await ev("sbLoadKolegeVlake()"); await ev(ur, 6)
    assert await ev(POSALJI) == ['LOCAL_CONFLICT'] and await ev("[BAZA[1].pts.length,BAZA[1].lager]") == [8, 'L9']
    # Moja vlaka se i dalje šalje kao moja
    if not adm:
        await ev("()=>{vlakeStudioUredi(vlake.findIndex(v=>v.nm==='T1'));const v=vlake[_vsdSel],{pts,spoj}=_vsdSpojevi(v);_vsdZamijeni(v,pts.slice(0,8),spoj);vlakeStudioClose()}"); await page.wait_for_timeout(2700)
        assert ['upsert_vlaka', 'T1'] in (await ev(STANJE))['red']
    assert not err, err
    await b.close()


async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 360, 740, 'day', 'vlasnik'), jedan(p, 1366, 768, 'night', 'vlasnik'), jedan(p, 390, 844, 'night', 'admin'), jedan(p, 390, 844, 'day', 'clan'))
    print('OK vlake kolega: vlasnik i admin ispravljaju, autor ostaje, novija verzija se ne prepisuje')

if __name__ == '__main__':
    asyncio.run(main())
