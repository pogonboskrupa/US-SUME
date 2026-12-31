"""v6.5.4: nasumičan rad i slanje. Lažni server gubi zahtjeve i odgovore, aplikacija se gasi i osvježava;
poslije svakog koraka telefon mora imati tačno ono što je korisnik uradio, a na kraju i server.
Više sjemena: python3 nasumicno-slanje-654.py <od> <do> <koraka>. Uz to: trag poslije dužeg stajanja."""
import asyncio, sys, json
from pathlib import Path
from playwright.async_api import async_playwright
R=str(Path(__file__).with_name('vlaka-snimanje-615.py'))
g={'__file__':R,'__name__':'x'}
exec(Path(R).read_text(encoding='utf8').split('\nasync def main')[0],g)
import types;U=types.ModuleType('u');U.__file__=str(Path(__file__).with_name('ui-editor.py'))
exec(Path(U.__file__).read_text(encoding='utf8').replace('get:()=>false','get:()=>!!window.__onl'),U.__dict__)
JS=r"""()=>{
 // ── lažni PostgREST ──
 const DB=window.__DB={vlake:[],projekti:[],projekt_clanovi:[],doz_projects:[],doz_area_markings:[],doz_project_members:[],doz_track_points:[],odjeli:[]};
 window.__F={gubi:0,pad:0,rn:Math.random,log:[]};let seq=0;const uuid=()=>_genUUID(),cp=x=>JSON.parse(JSON.stringify(x));
 const JED={vlake:r=>[r.korisnik_id,r.projekt_id||'',r.nm].join('|')};
 class Q{constructor(t){this.t=t;this.f=[];this.op='select';this.one=0}
  select(c){this.sel=1;return this}insert(x){this.op='insert';this.x=x;return this}update(x){this.op='update';this.x=x;return this}upsert(x){this.op='upsert';this.x=x;return this}delete(){this.op='delete';return this}
  eq(k,v){this.f.push(r=>String(r[k]??null)===String(v));return this}neq(k,v){this.f.push(r=>String(r[k]??null)!==String(v));return this}is(k,v){this.f.push(r=>(r[k]??null)===v);return this}in(k,a){this.f.push(r=>a.includes(r[k]));return this}not(k,o,v){this.f.push(r=>(r[k]??null)!==v);return this}
  gte(k,v){this.f.push(r=>r[k]>=v);return this}lte(k,v){this.f.push(r=>r[k]<=v);return this}gt(k,v){this.f.push(r=>r[k]>v);return this}lt(k,v){this.f.push(r=>r[k]<v);return this}or(){return this}order(){return this}limit(){return this}range(a,b){this.r=[a,b];return this}
  single(){this.one=2;return this}maybeSingle(){this.one=1;return this}abortSignal(){return this}
  async run(){await new Promise(r=>setTimeout(r,__F.rn()<.3?2:0));const mreza={message:'TypeError: Failed to fetch'};if(__F.rn()<__F.pad)return{data:null,error:mreza};
   const T=DB[this.t]||(DB[this.t]=[]),ok=r=>this.f.every(f=>f(r));let d=[],e=null;const dup=(r,osim)=>JED[this.t]&&T.some(x=>x!==osim&&JED[this.t](x)===JED[this.t](r));
   if(this.op==='select')d=T.filter(ok);
   else if(this.op==='delete'){d=T.filter(ok);d.forEach(r=>T.splice(T.indexOf(r),1))}
   else if(this.op==='update'){d=T.filter(ok);for(const r of d){const n={...r,...cp(this.x)};if(dup(n,r)){e={code:'23505',message:'duplicate key'};d=null;break}Object.assign(r,cp(this.x));r.rev=(r.rev||0)+1;r.updated_at=new Date(Date.now()+(++seq)).toISOString()}}
   else{for(const x of [].concat(this.x)){const r={id:uuid(),rev:1,...cp(x)};if(T.some(y=>y.id===r.id)||dup(r)){if(this.op==='upsert')continue;e={code:'23505',message:'duplicate key'};d=null;break}T.push(r);d.push(r)}}
   if(d)d=cp(d);if(d&&this.r)d=d.slice(this.r[0],this.r[1]+1);else if(d)d=d.slice(0,1000);
   if(this.op!=='select'&&__F.rn()<__F.gubi)return{data:null,error:mreza};
   if(e)return{data:null,error:e};if(this.one){if(d.length>1)return{data:null,error:{code:'PGRST116',message:'multiple'}};return{data:d[0]||null,error:!d.length&&this.one===2?{code:'PGRST116',message:'none'}:null}}
   return{data:this.sel||this.op==='select'?d:null,error:null}}
  then(a,b){return this.run().then(a,b)}}
 sb.from=t=>new Q(t);sb.rpc=async()=>({data:null,error:{code:'PGRST202',message:'nema'}});
 sb.auth.getUser=async()=>__F.rn()<__F.pad?{data:null,error:{message:'Failed to fetch'}}:{data:{user:{id:sbUser.id}},error:null};sb.auth.getSession=async()=>({data:{session:{user:sbUser}}});sb.auth.refreshSession=async()=>({data:{session:null}});
 window.__onl=true;sbUser={id:sbUser.id,email:''};
 _mrezaProbaj=()=>true;_mrezaSila=()=>{};
 window.__fuzz=async(seed,N)=>{
  let r=seed*7919+13;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647},pick=a=>a[Math.floor(rn()*a.length)];__F.rn=rn;
  const W=ms=>new Promise(r=>setTimeout(r,ms));Object.keys(DB).forEach(k=>DB[k]=[]);vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;actI=null;recOn=false;
  Object.keys(_vlakaSaveTimers).forEach(k=>{clearTimeout(_vlakaSaveTimers[k]);delete _vlakaSaveTimers[k]});
  [_OL.QUEUE,_OL.VLAKE,LOCAL_VLAKE_KEY].forEach(k=>localStorage.removeItem(k));DB.projekti.push({id:'p1',korisnik_id:sbUser.id,odjel:'105'},{id:'p2',korisnik_id:sbUser.id,odjel:'106'});
  const model=new Map(),log=[];let br=0,px=0;__F.pad=0;__F.gubi=0;const kljuc=v=>v.projektId+'|'+v.nm;
  const otisak=p=>p.map(q=>q.la.toFixed(6)+','+q.lo.toFixed(6)).join(';');
  const zapisi=v=>model.set(v._m,{k:kljuc(v),o:otisak(v.pts),l:v.lager||''});
  let mid=0;const posalji=async()=>{await serverPosalji();for(let i=0;i<100&&(_syncInProgress||_serverSaljem);i++)await W(5)};
  const los=[];
  for(let k=0;k<N;k++){const op=pick(['nova','nova','dodaj','dodaj','dodaj','ime','lager','brisi','posalji','posalji','posaljiLose','posaljiLose','restart','osvjezi','cekaj','isto']);const v=pick(vlake);log.push(op+(v?':'+v.nm:''));
   try{
   if(op==='nova'||(op==='isto'&&!v)){const pid=pick(['p1','p2']);let n=1;while(vlake.some(x=>x.projektId===pid&&x.nm==='T'+n))n++;_aktivniProjektId=pid;const i=_vsdKreiraj('T'+n,n,0,null,'#f97316',-1),w=vlake[i];w._m=++mid;px+=.001;for(let j=0;j<4+rn()*6;j++)addPt(i,44.9+j*1e-4+rn()*1e-5,16+px,300);zapisi(w);await sbFlushVlaka(i)}
   else if(op==='dodaj'&&v){const i=vlake.indexOf(v),z=v.pts.at(-1);addPt(i,z.la+1e-4+rn()*1e-5,z.lo+1e-5,300);scheduleVlakaSave(i);zapisi(v)}
   else if(op==='ime'&&v){const nm='T'+(20+Math.floor(rn()*30));if(await renameVlaka(vlake.indexOf(v),nm))zapisi(v)}
   else if(op==='lager'&&v){v.lager='L'+k;scheduleVlakaSave(vlake.indexOf(v));zapisi(v)}
   else if(op==='brisi'&&v){_aktivniProjektId=v.projektId;const i=vlake.indexOf(v);dlV(i);document.getElementById('del-modal-input').value=v.nm;const m=v._m;_delConfirm();if(!vlake.includes(v))model.delete(m)}
   else if(op==='posalji'){__F.pad=0;__F.gubi=0;await posalji()}
   else if(op==='posaljiLose'){__F.pad=.15;__F.gubi=.3;await posalji();__F.pad=0;__F.gubi=0}
   else if(op==='osvjezi'){await sbLoadVlake(true)}
   else if(op==='cekaj'){await W(30)}
   else if(op==='restart'){ // app ugašena: ostaje samo localStorage
     const m=new Map(vlake.map(x=>[kljuc(x),x._m]));if(rn()<.7){await _flushAllPendingVlake();_saveLocalVlake()}else{ /* debounce izgubljen, ali lokalni upis pri pozadini postoji */ _saveLocalVlake();Object.keys(_vlakaSaveTimers).forEach(t=>{clearTimeout(_vlakaSaveTimers[t]);delete _vlakaSaveTimers[t]})}
     vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;__F.pad=rn()<.5?1:0;await sbLoadVlake();__F.pad=0;vlake.forEach(x=>{x._m=m.get(kljuc(x))??('višak '+kljuc(x))})}
   }catch(e){los.push(['IZUZETAK',op,(e.stack||''+e).slice(0,300)]);break}
   // telefon == model
   const tel=new Map(vlake.map(x=>[x._m,{k:kljuc(x),o:otisak(x.pts),l:x.lager||''}]));
   for(const[m,e]of model){const t=tel.get(m);if(!t)los.push(['telefon izgubio',e.k]);else if(t.k!==e.k||t.o!==e.o||t.l!==e.l)los.push(['telefon drugačije',e.k,t.k,t.o===e.o?'':'trasa '+t.o.split(';').length+'/'+e.o.split(';').length,t.l+'/'+e.l])}
   for(const m of tel.keys())if(!model.has(m))los.push(['telefon višak',m]);
   if(los.length){los.push(['TRAG',JSON.stringify(window.__tr?.slice(-6)),'red',JSON.stringify(_OL.loadQueue().map(o=>[o.type,o.payload.nm,o.payload.id?.slice(0,4),o.payload.pts?.length,o.knownRev,o._lastErr])),'srv',JSON.stringify(DB.vlake.map(x=>[x.nm,x.id.slice(0,4),x.pts.length,x.rev])),'tel',JSON.stringify(vlake.map(x=>[x.nm,x.sbId?.slice(0,4),x.pts.length,x.rev]))]);break}}
  if(!los.length){__F.pad=0;__F.gubi=0;for(let i=0;i<4;i++)await posalji();const q=_OL.loadQueue();if(q.length)los.push(['red nije prazan',q.map(o=>o.type+' '+o.payload?.nm+' '+JSON.stringify(o._lastErr))]);
   const srv=new Map(DB.vlake.map(x=>[x.projekt_id+'|'+x.nm,x]));for(const e of model.values()){const s=srv.get(e.k);if(!s)los.push(['server nema',e.k]);else if(otisak(s.pts)!==e.o||(s.lager||'')!==e.l)los.push(['server drugačije',e.k,otisak(s.pts)===e.o?'':'trasa '+s.pts.length+'/'+e.o.split(';').length,(s.lager||'')+'/'+e.l]);srv.delete(e.k)}
   for(const k of srv.keys())los.push(['server višak',k])}
  return los.length?{los:los.slice(0,4),log:log.slice(-14).join(' ')}:null}}"""
TRAG=r"""async(tac)=>{const o=[];for(const nacin of ['ekran','dzep']){_tragOn=true;_tragPaused=false;_tragPts=[];_tragBuf=[];_tragLastT=0;_tragLastMoveT=0;_tragRetraceReset(0);_pauziResetuj(_tragPauseWin);_addTragPoint.auto=null;_gpsStabPending=false;_kret.dobar=0;
 _tragAccReset();_tragLine=L.polyline([]).addTo(map);let t=Date.now()-3600e3,x=0;const f=v=>{t+=1000;x+=v;const p=[44.9,16.13+x/78850,6,300,v,t];
  if(nacin==='dzep'){if((_tragPaused&&_addTragPoint.auto)||!_uPauziIntervalu(_tragPauseWin,t))_addTragPoint(...p,true)}else _addTragPoint(...p)};
 for(let k=0;k<100;k++)f(1);for(let k=0;k<200;k++)f(0);const p=_tragPaused;for(let k=0;k<300;k++)f(1);
 const rucno=()=>{togTragPause();const n=_tragPts.length;for(let k=0;k<60;k++)f(1);return _tragPaused&&_tragPts.length<=n+1};
 o.push([nacin,p,_tragPaused,Math.round(dst(_tragPts[0][0],_tragPts[0][1],_tragPts.at(-1)[0],_tragPts.at(-1)[1])),nacin==='ekran'?rucno():true]);_tragOn=false}return o}"""
async def main():
    od,do,N=map(int,(sys.argv[1:4] if len(sys.argv)>3 else (6,22,50)))   # sjemena na kojima je v6.5.3 gubila ili duplirala vlake
    async with async_playwright() as p:
        b,page,err=await U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},g['LS'])
        await page.evaluate(g['PRIPREMA'])
        r=await page.evaluate(TRAG)
        for nacin,pauza,ostao,m,rucna in r: assert pauza and not ostao and m>380 and rucna,(nacin,pauza,ostao,m,rucna)
        await page.evaluate("()=>{_dlgConfirm=async()=>true}");await page.evaluate(JS)
        lose=[]
        # 206…323: vlaka dobila ID osvježavanjem dok je njen upis čekao bez njega; nastajala je druga kopija ili vječni sukob (v7.3.1)
        for s,n in [(s,N) for s in range(od,do)]+([] if len(sys.argv)>3 else [(206,70),(312,70),(313,70),(323,70)]):
            r=await page.evaluate(f"()=>__fuzz({s},{n})")
            if r: lose.append((s,json.dumps(r,ensure_ascii=False)[:900]))
        assert not lose,lose
        assert not err,err
        await b.close();print('nasumicno-slanje OK')
asyncio.run(main())
