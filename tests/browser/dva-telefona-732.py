"""v7.3.2: dva projektanta na istom projektu, dva telefona i jedan server (lažan, gubi zahtjeve i odgovore).
Naizmjenično crtaju, snimaju, preimenuju, brišu, dodaju krak na koleginu vlaku, vlasnik ispravlja koleginu vlaku,
aplikacija se gasi. Na kraju oba telefona i server moraju imati iste vlake. Više: python3 dva-telefona-732.py <od> <do> <koraka>."""
import asyncio, json, random, sys
from pathlib import Path
from playwright.async_api import async_playwright
src = Path(__file__).with_name('nasumicno-slanje-654.py').read_text(encoding='utf8').split('\nTRAG=r')[0]
g = {'__file__': str(Path(__file__).with_name('nasumicno-slanje-654.py')), '__name__': 'x'}; exec(src, g)
U1, U2 = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'
SERVER = g['JS'].split('\n window.__fuzz=')[0] + r"""
 window.__naj=0;const Z=()=>{const n=Date.now();window.__naj=Math.max(n,window.__naj+1);return __naj};
 sb.rpc=async(n,a)=>{await new Promise(r=>setTimeout(r,0));if(n!=='uredi_vlaku_projekta')return{data:null,error:{code:'PGRST202',message:'nema'}};
  const mreza={message:'TypeError: Failed to fetch'};if(__F.rn()<__F.pad)return{data:null,error:mreza};const r=DB.vlake.find(x=>x.id===a.p_id);
  if(!r||DB.projekti.find(p=>p.id===r.projekt_id)?.korisnik_id!==sbUser.id)return{data:null,error:{code:'42501',message:'Vlaku kolege mijenja samo vlasnik projekta ili admin'}};
  if(r.rev!==a.p_rev)return{data:{konflikt:true},error:null};
  if(DB.vlake.some(x=>x!==r&&x.korisnik_id===r.korisnik_id&&x.projekt_id===r.projekt_id&&x.nm===a.p.nm))return{data:null,error:{code:'23505',message:'duplicate key'}};
  Object.assign(r,cp(a.p));r.rev++;r.updated_at=new Date(Z()).toISOString();if(__F.rn()<__F.gubi)return{data:null,error:mreza};return{data:{id:r.id,rev:r.rev,updated_at:r.updated_at},error:null}};
 const W=ms=>new Promise(r=>setTimeout(r,ms));_vlSig=null;_dlgConfirm=async()=>true;window.BR=0;
 const mir=async()=>{for(let i=0;i<200&&(_syncInProgress||_serverSaljem);i++)await W(5)};
 const moje=()=>vlake.filter(v=>!v._tudja&&v.projektId==='p1'),kol=()=>Object.values(kolegeVlakeMap).filter(v=>v.projektId==='p1'&&v.sbId);
 const svi=()=>new Set([...moje().map(v=>v.nm),...kol().map(v=>v.nm)]);
 window.__pocni=async lon=>{window.LON=lon;_projekti.splice(0,99,{id:'p1',odjel:'105',gj:'G',korisnik_id:'%s',clanovi:[{korisnik_id:'%s',ime:'Edin'}]});_OL.save(_OL.PROJEKTI,_projekti);_aktivniProjektId='p1';localStorage.setItem('tvlake_akt_proj','p1');_applyProjektFields(_projekti[0])};
 const crta=async(nm,kr,la,lo)=>{const d=nm.split('.'),i=_vsdKreiraj(nm,+d[0].slice(1),kr,kr?'L':null,'#f97316',-1),v=vlake[i];if(kr)delete v.junctionOnParent;for(let j=0;j<5+__F.rn()*6;j++)addPt(i,la+j*1e-4,lo+(kr?j*1e-4:0),300);await sbFlushVlaka(i);return nm};
 window.__korak=async(op,sj)=>{let r=sj*7919+13;const rn=()=>{r=(r*16807)%%2147483647;return r/2147483647},pick=a=>a[Math.floor(rn()*a.length)];rn();__F.rn=rn;const v=pick(moje()),k=pick(kol());let sta='';
  if(op==='nova'){let n=1;while(svi().has('T'+n))n++;sta=await crta('T'+n,0,44.9,LON+(++BR)*.002)}
  else if(op==='krak'){const m=rn()<.5&&k||v;if(m){let n=1;while(svi().has(m.nm+'.'+n))n+=2;const q=m.pts[Math.floor(m.pts.length/2)];sta=await crta(m.nm+'.'+n,1,q.la,q.lo)}}
  else if(op==='dodaj'&&v){const z=v.pts.at(-1);sta=v.nm;addPt(vlake.indexOf(v),z.la+1e-4,z.lo,300);scheduleVlakaSave(vlake.indexOf(v))}
  else if(op==='lager'&&v){v.lager='L'+Math.floor(rn()*90);sta=v.nm;scheduleVlakaSave(vlake.indexOf(v))}
  else if(op==='ime'&&v&&!moje().some(x=>x.nm.startsWith(v.nm+'.'))&&!v.nm.includes('.')){const nm='T'+(20+Math.floor(rn()*60));if(!svi().has(nm)&&await renameVlaka(vlake.indexOf(v),nm))sta=nm}
  else if(op==='brisi'&&v&&!moje().some(x=>x.nm.startsWith(v.nm+'.'))){sta=v.nm;const i=vlake.indexOf(v);dlV(i);document.getElementById('del-modal-input').value=v.nm;_delConfirm()}
  else if(op==='snimaj'&&v){ // snima se, a usput stižu podaci sa servera
    sta=v.nm;actI=vlake.indexOf(v);recOn=true;recPaused=false;const z=v.pts.at(-1);for(let j=1;j<4;j++)addPt(vlake.indexOf(v),z.la+j*1e-4,z.lo,300);await sbLoadVlake(true);await sbLoadKolegeVlake();if(vlake[actI]!==v)return'POMJEREN actI';for(let j=4;j<6;j++)addPt(actI,z.la+j*1e-4,z.lo,300);recOn=false;await sbFlushVlaka(actI);actI=null}
  else if(op==='ispravi'&&k){if(!TudjeVlake.smije('p1'))return'';TudjeVlake.uzmi('p1');const x=vlake.find(y=>y._tudja&&y.sbId===k.sbId);if(x){sta=x.nm+'/'+x._tudja.ime;if(rn()<.5)x.lager='K'+Math.floor(rn()*90);else x.pts.push({la:x.pts.at(-1).la+1e-4,lo:x.pts.at(-1).lo,al:0});TudjeVlake.snimi(x);window.ISP=x.sbId}TudjeVlake.vrati(true)}
  else if(op==='posalji'||op==='lose'){__F.pad=op==='lose'?.15:0;__F.gubi=op==='lose'?.3:0;await serverPosalji();await mir();__F.pad=__F.gubi=0}
  else if(op==='primi'){await sbLoadVlake(true);await sbLoadKolegeVlake()}
  else if(op==='restart'){await _flushAllPendingVlake();_saveLocalVlake();vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;Object.values(kolegeVlakeMap).forEach(_removeVlakaMapLayers);kolegeVlakeMap={};const bez=rn()<.5;__F.pad=bez?1:0;await sbLoadVlake();await sbLoadKolegeVlake();__F.pad=0}
  await W(3);return op+(sta?':'+sta:'')};
 // Sukob (obojica mijenjali istu vlaku) rješava korisnik: moja ide svojim putem, ispravka kolege se odbaci.
 window.__sukobi=async()=>{const q=_OL.loadQueue().filter(o=>o._lastErr?.code==='LOCAL_CONFLICT');for(const o of q){if(o.type==='upsert_vlaka')await _syncSukob(o._qid,false);else{_OL.removeFromQueue(o._qid)}}return q.length};
 const red=r=>[r.nm,r.korisnik_id||r.korisnikId,(r.pts||[]).map(p=>(+p.la).toFixed(6)+','+(+p.lo).toFixed(6)).join(';'),r.lager||''];
 window.__slika=()=>{const s=new Map();moje().forEach(v=>s.set(red({...v,korisnik_id:sbUser.id}).join('|'),1));kol().forEach(v=>s.set(red(v).join('|'),1));return{tel:[...s.keys()].sort(),spisak:_projektVlakeRows('p1').map(r=>r.nm).sort(),srv:DB.vlake.map(r=>red(r).join('|')).sort(),srvNm:DB.vlake.map(r=>r.nm).sort(),red:_OL.loadQueue().map(o=>[o.type,o.payload.nm,o._lastErr?.code,o._lastErr?.message].join(' '))}};
}""" % (U1, U2)
SERVER = SERVER.replace('%%', '%')
OPS = ['nova', 'nova', 'krak', 'krak', 'dodaj', 'dodaj', 'dodaj', 'lager', 'ime', 'brisi', 'snimaj', 'snimaj', 'ispravi', 'ispravi', 'posalji', 'posalji', 'lose', 'lose', 'primi', 'primi', 'restart']


async def telefon(p, uid, lon):
    b, page, err = await g['U'].pokreni(p, {'id': uid, 'is_admin': False, 'sumarija': 'Krupa'}, g['LS'] if 'LS' in g else g['g']['LS'])
    await page.evaluate(g['g']['PRIPREMA']); await page.evaluate("u=>{sbUser={id:u,email:''};sbProfile.id=u;kolegeMap={}}", uid); await page.evaluate(SERVER)
    return b, page, err


async def igra(tel, seed, n):
    R = random.Random(seed); db = {'vlake': [], 'projekti': [{'id': 'p1', 'korisnik_id': U1, 'odjel': '105'}], 'projekt_clanovi': []}; log = []
    SET = "d=>{for(const k in d)__DB[k]=d[k]}"; GET = "()=>({vlake:__DB.vlake,projekti:__DB.projekti,projekt_clanovi:__DB.projekt_clanovi})"
    for i, (_, pg, _) in enumerate(tel):
        await pg.evaluate("()=>{vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;Object.values(kolegeVlakeMap).forEach(_removeVlakaMapLayers);kolegeVlakeMap={};actI=null;recOn=false;BR=0;for(const k in _vlakaSaveTimers){clearTimeout(_vlakaSaveTimers[k]);delete _vlakaSaveTimers[k]}[_OL.QUEUE,_OL.VLAKE,LOCAL_VLAKE_KEY,_KVC_KEY].forEach(k=>localStorage.removeItem(k));_projVlakePreuzmi.kes?.clear()}"); await pg.evaluate('l=>__pocni(l)', 16.2 + i * .2)
    async def radi(i, izraz, arg=None):
        nonlocal db; pg = tel[i][1]; await pg.evaluate(SET, db); r = await pg.evaluate(izraz, arg); db = await pg.evaluate(GET); return r
    for k in range(n):
        i = R.randrange(2); r = await radi(i, "([o,s])=>__korak(o,s)", [R.choice(OPS), seed * 1000 + k]); log.append('AB'[i] + ' ' + (r or '-'))
        if r and 'POMJEREN' in r: return ['snimanje je prešlo na drugu vlaku'], log[-12:]
    for krug in range(5):
        for i in (0, 1): await radi(i, "()=>__korak('posalji',1)"); await radi(i, "()=>__sukobi()")
        for i in (0, 1): await radi(i, "()=>__korak('primi',1)")
    los = []; s = [await radi(i, "()=>__slika()") for i in (0, 1)]
    for i in (0, 1):
        x = s[i]
        if x['red']: los.append(['red ' + 'AB'[i], x['red'][:3]])
        if x['tel'] != x['srv']: los.append(['telefon ' + 'AB'[i] + ' ≠ server', 'samo tel', [q[:40] + '…' + str(q.count(';')) + q[-4:] for q in x['tel'] if q not in x['srv']][:3], 'samo srv', [q[:40] + '…' + str(q.count(';')) + q[-4:] for q in x['srv'] if q not in x['tel']][:3]])
        if x['spisak'] != x['srvNm']: los.append(['spisak ' + 'AB'[i], x['spisak'], x['srvNm']])
    return los, log


async def main():
    od, do, n = map(int, sys.argv[1:4]) if len(sys.argv) > 3 else (1, 6, 40)
    async with async_playwright() as p:
        tel = [await telefon(p, U1, 0), await telefon(p, U2, 1)]; pao = []
        # 204, 205: vlasnik ispravio vlaku koju je autor u međuvremenu obrisao; ispravka je vječno čekala
        for s, n in [(s, n) for s in range(od, do)] + ([] if len(sys.argv) > 3 else [(204, 90), (205, 90)]):
            los, log = await igra(tel, s, n)
            if los: pao.append(s); print('PAO', s, json.dumps(los, ensure_ascii=False)[:900]); print('   ', ' · '.join(log)[-900:])
        for b, _, e in tel:
            assert not e, e[:3]
            await b.close()
    assert not pao, pao; print('OK dva telefona')


if __name__ == '__main__': asyncio.run(main())
