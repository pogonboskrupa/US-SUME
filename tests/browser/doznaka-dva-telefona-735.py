"""v7.3.5: dva projektanta doznače isti odjel, dva telefona i jedan server koji gubi zahtjeve i odgovore.
Snimaju pojaseve, crtaju i brišu zone, mijenjaju status, aplikacija se gasi, član se ukloni, odjel se obriše.
Na kraju oba telefona i server imaju isto, svaka snimljena tačka je na serveru tačno jednom.
Više: python3 doznaka-dva-telefona-735.py <od> <do> <koraka>."""
import asyncio, json, random, sys
from pathlib import Path
from playwright.async_api import async_playwright
src = Path(__file__).with_name('nasumicno-slanje-654.py').read_text(encoding='utf8').split('\nTRAG=r')[0]
g = {'__file__': str(Path(__file__).with_name('nasumicno-slanje-654.py')), '__name__': 'x'}; exec(src, g)
U1, U2 = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'
SERVER = g['JS'].split('\n window.__fuzz=')[0] + r"""
 const W=ms=>new Promise(r=>setTimeout(r,ms)),izv=sb.from;_dlgConfirm=async()=>true;_kretSudi=()=>null;_serverDozReceived=()=>{};
 const clan=(pid,u)=>{const o=DB.doz_projects.find(o=>o.id===pid);return!!o&&(o.created_by===u||DB.doz_project_members.some(m=>m.project_id===pid&&m.user_id===u&&m.is_active))};
 // prava kao na serveru: čita i piše samo član, a u obrisan odjel se ne može upisati
 window.__zahtjeva=0;sb.from=t=>{const q=izv(t),run=q.run.bind(q);q.run=async()=>{__zahtjeva++;if(t.startsWith('doz_')){const u=sbUser.id;
   if(q.op==='select')q.f.push(t==='doz_projects'?r=>clan(r.id,u):r=>clan(r.project_id,u));
   else if(q.op==='insert'&&t!=='doz_projects'){for(const x of [].concat(q.x)){const e=!DB.doz_projects.some(o=>o.id===x.project_id)?{code:'23503',message:'violates foreign key'}:!clan(x.project_id,u)?{code:'42501',message:'new row violates row-level security'}:null;if(e){if(__F.rn()<__F.pad)return{data:null,error:{message:'TypeError: Failed to fetch'}};return{data:null,error:e}}}}
   else if(q.op==='update')q.f.push(t==='doz_projects'?r=>r.created_by===u:r=>clan(r.project_id,u))}
  return run()};return q};
 const mir=async()=>{for(let i=0;i<300&&(_syncInProgress||_serverSaljem);i++)await W(5)};
 window.MOJE={};let br=0;const sq=(la,lo,d)=>({type:'Polygon',coordinates:[[[lo,la],[lo+d,la],[lo+d,la+d],[lo,la+d],[lo,la]]]});
 const otvori=async o=>{if(_dozSelId!==o.id)await dozSelectOdjel(o.id);return _dozSelId===o.id};
 window.__korak=async(op,sj,arg)=>{let r=sj*7919+13;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647},pick=a=>a[Math.floor(rn()*a.length)];rn();__F.rn=rn;const o=pick(_dozOdjeli);let sta='';
  if(op==='odjel'&&_dozOdjeli.length<4){_dozCreateBoundary=sq(44.9+(++br)*.01,LON,.006);_dozCreateAreaHa=30;const e=document.getElementById('doz-create-gj');e.innerHTML='<option>G</option>';e.value='G';const d=document.getElementById('doz-create-odjel');if(d.tagName==='SELECT')d.innerHTML='<option>'+IME+br+'</option>';d.value=IME+br;await dozSaveOdjel();await mir();sta=IME+br}
  else if(op==='zona'&&o&&await otvori(o)){_dozDrawType='zabrana';_dozPendingSavePolygon=sq(44.9+rn()*.01,LON+rn()*.005,.001);const n=IME+'z'+(++br);document.getElementById('doz-save-label').value=n;await dozConfirmSave();sta=n}
  else if(op==='brisiZonu'&&o&&await otvori(o)){const z=pick(_dozMarkings.filter(m=>m.created_by===sbUser.id));if(z){await dozDeleteMarking(z.id);sta=z.label}}
  else if(op==='status'&&o&&o.created_by===sbUser.id&&await otvori(o)){await dozSetStatus(pick(['active','paused','completed']));sta=o.name}
  else if(op==='pojas'&&o&&await otvori(o)){navigator.geolocation.watchPosition=()=>1;await _dozStartGPSBegin();if(!_dozGpsOn)return'NE SNIMA';let t=__VR.v+=3600000;const la=44.9+rn()*.005,lo=LON+rn()*.005,n=5+Math.floor(rn()*25);
    for(let j=0;j<n;j++){await _dozProcessGpsPoint(la+j*5e-5,lo,300,6,1,t+j*5000);(MOJE[o.id]=MOJE[o.id]||[]).push((t+j*5000)+'|'+(la+j*5e-5))}await dozStopGPS();sta=o.name+' '+n}
  else if(op==='posalji'||op==='lose'){__F.pad=op==='lose'?.15:0;__F.gubi=op==='lose'?.3:0;const z=__zahtjeva;await serverPosalji();await mir();__F.pad=__F.gubi=0;if(__zahtjeva-z>160)return'PREVIŠE ZAHTJEVA '+(__zahtjeva-z)}
  else if(op==='primi'){await dozLoadOdjeli();if(_dozSelId)await dozLoadLayers(_dozSelId)}
  else if(op==='restart'){await dozBackToList();_dozOdjeli=[];_dozMarkings=[];_dozTracks=[];_dozMembers=[];__F.pad=rn()<.5?1:0;await dozLoadOdjeli();__F.pad=0}
  else if(op==='obrisi'&&o&&o.created_by===sbUser.id&&await otvori(o)){const ima=DB.doz_projects.some(x=>x.id===o.id);await dozDeleteOdjel();if(ima&&!DB.doz_projects.some(x=>x.id===o.id))sta=o.name}
  await W(2);return op+(sta?':'+sta:'')};
 sb.rpc=async(n,a)=>{if(n!=='codex_delete_doz_project')return{data:null,error:{code:'PGRST202',message:'nema'}};for(const t of ['doz_area_markings','doz_project_members','doz_track_points'])DB[t]=DB[t].filter(r=>r.project_id!==a.pid);DB.doz_projects=DB.doz_projects.filter(r=>r.id!==a.pid);return{data:{deleted:true,project_id:a.pid},error:null}};
 window.__slika=async()=>{const los=[];if(_dozSelId)await dozBackToList();await dozLoadOdjeli();const u=sbUser.id,smije=DB.doz_projects.filter(o=>clan(o.id,u));
  if(JSON.stringify(_dozOdjeli.map(o=>o.id+o.status).sort())!==JSON.stringify(smije.map(o=>o.id+o.status).sort()))los.push(['odjeli',_dozOdjeli.map(o=>o.name+o.status),smije.map(o=>o.name+o.status)]);
  for(const o of smije){await dozSelectOdjel(o.id);const z=_dozMarkings.map(m=>m.label).sort(),s=DB.doz_area_markings.filter(m=>m.project_id===o.id&&m.is_visible).map(m=>m.label).sort();if(JSON.stringify(z)!==JSON.stringify(s))los.push(['zone '+o.name,z,s]);
   const t=_dozTragoviPoKorisniku(),br=Object.values(t).reduce((n,a)=>n+a.length,0),n=DB.doz_track_points.filter(p=>p.project_id===o.id).length;if(br!==n)los.push(['tačke '+o.name,br,n]);
   const ms=DB.doz_track_points.filter(p=>p.project_id===o.id&&p.user_id===u).map(p=>Date.parse(p.recorded_at)+'|'+p.latitude).sort(),ja=(MOJE[o.id]||[]).slice().sort();if(JSON.stringify(ms)!==JSON.stringify(ja))los.push(['moj pojas '+o.name,'snimljeno '+ja.length,'server '+ms.length])}
  const red=_OL.loadQueue().map(o=>[o.type,o.payload?.label||o.payload?.name||o.payload?.status,o._lastErr?.code].join(' ')),ceka=FieldStore.view(u).filter(p=>!_dozSirocad().has(p.project_id)&&clan(p.project_id,u)).length;
  const mrtvo=_OL.loadQueue().filter(o=>!/23503|42501/.test(o._lastErr?.code));if(mrtvo.length||ceka)los.push(['neposlano',red.slice(0,4),ceka]);await dozBackToList();return los};
}"""
OPS = ['odjel', 'zona', 'zona', 'zona', 'brisiZonu', 'brisiZonu', 'status', 'pojas', 'pojas', 'pojas', 'posalji', 'posalji', 'lose', 'lose', 'primi', 'primi', 'restart', 'restart', 'obrisi']
TAB = ['doz_projects', 'doz_area_markings', 'doz_project_members', 'doz_track_points']


async def telefon(p, uid, lon, ime):
    b, page, err = await g['U'].pokreni(p, {'id': uid, 'is_admin': False, 'sumarija': 'Krupa'}, g['LS'] if 'LS' in g else g['g']['LS'])
    await page.evaluate(g['g']['PRIPREMA']); await page.evaluate("([u,l,i])=>{sbUser={id:u,email:''};sbProfile.id=u;kolegeMap={};window.LON=l;window.IME=i;window.__VR={v:1790000000000}}", [uid, lon, ime]); await page.evaluate(SERVER)
    return b, page, err


async def igra(tel, seed, n):
    R = random.Random(seed); db = {t: [] for t in TAB}; log = []
    for _, pg, _ in tel: await pg.evaluate("async()=>{if(_dozSelId)await dozBackToList();_dozOdjeli=[];MOJE={};[_OL.QUEUE,_OL.DOZ_ODJELI,_OL.DOZ_MEMBERS].forEach(k=>localStorage.removeItem(k));Object.keys(localStorage).filter(k=>/siro/i.test(k)).forEach(k=>localStorage.removeItem(k));const q=FieldStore.view(sbUser.id).map(p=>p._qid);if(q.length)await FieldStore.acknowledge(sbUser.id,q)}")

    async def radi(i, izraz, arg=None):
        nonlocal db; pg = tel[i][1]; await pg.evaluate("d=>{for(const k in d)__DB[k]=d[k]}", db); r = await pg.evaluate(izraz, arg); db = await pg.evaluate("t=>Object.fromEntries(t.map(k=>[k,__DB[k]]))", TAB); return r
    for k in range(n):
        i = R.randrange(2); op = R.choice(OPS) if k > 3 else ['odjel', 'posalji', 'clan', 'primi'][k]
        if op == 'obrisi' and R.random() < .6: op = 'izbaci'
        if op in ('clan', 'izbaci') or R.random() < .05:   # vlasnik doda ili ukloni drugog (radnja traži vezu, pa je odmah na serveru)
            for o in db['doz_projects']:
                kol = U2 if o['created_by'] == U1 else U1; m = next((m for m in db['doz_project_members'] if m['project_id'] == o['id'] and m['user_id'] == kol), None)
                if op == 'izbaci':
                    if m and R.random() < .4: m['is_active'] = False; log.append('izbačen iz ' + o['name'])
                elif m: m['is_active'] = True
                else: db['doz_project_members'].append({'id': f"m{seed}{k}{o['id'][:6]}", 'project_id': o['id'], 'user_id': kol, 'role': 'engineer', 'is_active': True, 'order_index': 1})
            if op in ('clan', 'izbaci'): continue
        r = await radi(i, "([o,s])=>__korak(o,s)", [op, seed * 1000 + k]); log.append('AB'[i] + ' ' + (r or '-'))
        if r and ('PREVIŠE' in r or 'NE SNIMA' in r): return [r], log[-14:]
    for krug in range(4):
        for i in (0, 1): await radi(i, "()=>__korak('posalji',1)")
    los = []
    for i in (0, 1): los += [['AB'[i], *x] for x in await radi(i, "()=>__slika()")]
    kl = [(p['user_id'], p['project_id'], p['recorded_at'], p['latitude']) for p in db['doz_track_points']]
    if len(kl) != len(set(kl)): los.append(['dvostruke tačke na serveru', len(kl) - len(set(kl))])
    return los, log


async def main():
    od, do, n = map(int, sys.argv[1:4]) if len(sys.argv) > 3 else (1, 7, 40)
    async with async_playwright() as p:
        tel = [await telefon(p, U1, 16.2, 'A'), await telefon(p, U2, 16.3, 'B')]; pao = []
        for s in range(od, do):
            los, log = await igra(tel, s, n)
            if los: pao.append(s); print('PAO', s, json.dumps(los, ensure_ascii=False)[:900]); print('   ', ' · '.join(log)[-900:])
        for b, _, e in tel:
            assert not e, e[:3]
            await b.close()
    assert not pao, pao; print('OK doznaka, dva telefona')


if __name__ == '__main__': asyncio.run(main())
