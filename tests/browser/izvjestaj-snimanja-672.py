"""Izvještaj snimanja (v6.7.2): projektant snimi dan (krak, nazad, pauza, prekinuto snimanje), iz Menija pošalje jednim dodirom,
bez signala čeka i ode sam, bez migracije ide kao fajl; admin ga otvori, a ponovi-snimak.py iz njega složi iste vlake."""
import asyncio,importlib.util,json,os
from pathlib import Path
from playwright.async_api import async_playwright
R=Path(__file__).resolve()
def mod(p):
 s=importlib.util.spec_from_file_location(p.stem.replace('-','_'),p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
V=mod(R.with_name('vlaka-snimanje-615.py'));P=mod(R.parents[1]/'perf'/'ponovi-snimak.py');OUT=os.environ.get('SNIMI')
async def main():
 async with async_playwright() as p:
  b,page,err=await V.U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},V.LS);await page.evaluate(V.PRIPREMA)
  await page.set_viewport_size({'width':360,'height':740})
  ev=lambda js:page.evaluate("async()=>{"+js+"}")
  # dan: vlaka sa krakom i povratkom, pa zasebna; sat ide sa hodom (o.sad), kao na terenu
  r=await ev("""const D0=Date.now,W={x:0,y:0,t:D0()-3600e3};Date.now=()=>W.t+200;const v=__nova();__w=W;
   __walk([[0,0],[0,100]]);noviKrakStrana('D');const k=vlake[actI].nm;__walk([[60,130]]);vratiSeNaRoditelja();const pz=recPaused;W.x=0;W.y=100;W.t+=120e3;toggleRecPause(true);__walk([[0,220]]);toggleRecPause(true);W.t+=60e3;toggleRecPause(true);__walk([[0,260]]);stopRec();
   const W2={x:300,y:0,t:W.t+300e3};Date.now=()=>W2.t+200;const w=__nova();__w=W2;__walk([[300,0],[300,90]]);stopRec();Date.now=D0;document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.remove());await DebugSnimak.spreman();
   const S=await DebugSnimak.sesije();window.__vl=vlake.filter(x=>[v,w].includes(x)||x.nm===k).map(x=>[x.nm,Math.round(calcL(x.pts))]);return {k,pz,vl:__vl,dog:S[1].dog.map(d=>d[1]),od:S[1].od,n:S.length}""")
  assert r['pz'] and r['n']==2 and r['dog']==['krak','pauza','nazad','nastavak','pauza','nastavak'] and len(r['vl'])==3,r
  # iz Menija; prozor staje na 360 px u obje teme i uz širi font
  await page.locator('#menu-btn').click();await page.wait_for_timeout(450);await page.locator('#menu-izv-snimanja').click();await page.wait_for_selector('#izs-panel li')
  if os.environ.get('SIROK'):await page.add_style_tag(content="#izs-panel *{font-family:'DejaVu Sans'!important}")
  await page.locator('#izs-nap').fill('T5 ima "ravnu" liniju <kod> potoka & mosta')
  for tema in ('night','day'):
   await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}",tema);await page.wait_for_timeout(250)
   m=await page.evaluate("()=>{const e=document.getElementById('izs-panel');return [e.scrollWidth-e.clientWidth,Math.min(...[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)),[...e.querySelectorAll('button')].filter(x=>x.scrollWidth>x.clientWidth).map(x=>x.textContent),e.querySelector('footer').getBoundingClientRect().bottom<=innerHeight+1]}")
   assert m[0]<=0 and m[1]>=43.5 and not m[2] and m[3],(tema,m)
   if OUT:await page.screenshot(path=f'{OUT}/izs-{tema}.png')
  # slanje: bez signala čeka, pa ode sam; server bez funkcije → uputa na fajl; uspjeh se vidi
  r=await ev("""window.__zah=[];window.__odg={data:1,error:null};const rpc=sb.rpc.bind(sb);sb.rpc=(f,a)=>f==='posalji_izvjestaj_snimanja'?(__zah.push(a),Promise.resolve(__odg)):rpc(f,a);sbUser._cachedStub=false;
   const st=()=>document.querySelector('#izs-panel footer p')?.textContent||'',o=[];
   window._odlBezVeze=()=>true;await IzvjestajSnimanja.posalji();o.push(st(),__zah.length);window._odlBezVeze=()=>false;window._mrezaProbaj=()=>true;
   __odg={data:null,error:{code:'PGRST202',message:'Could not find the function'}};await IzvjestajSnimanja._t.cekaju();await new Promise(r=>setTimeout(r,200));o.push(st());
   __odg={data:1,error:null};await IzvjestajSnimanja.posalji();o.push(st(),__zah.length);return o""")
  assert 'Čeka signal' in r[0] and r[1]==0 and 'kao fajl' in r[2] and r[3].startswith('✓ Poslano') and r[4]==2,r
  z=await page.evaluate("__zah[1]");assert z['p_naziv'].startswith('Snimanje vlaka ') and len(z['p_sadrzaj'])<2.8e6,z['p_naziv']
  # fajl je ispravan KML i nosi cijeli zapis
  put=Path(os.environ.get('TMPDIR','/tmp'))/f'izv-{os.getpid()}.kml';put.write_text(z['p_sadrzaj'],encoding='utf8')
  d=P.ucitaj(put);put.unlink()
  assert d['napomena']=='T5 ima "ravnu" liniju <kod> potoka & mosta' and len(d['sesije'])==2 and len(d['vlake'])==3 and all(s['f'] for s in d['sesije']),d['napomena']
  k=await page.evaluate("t=>[_kmlJeIspravan(t),new DOMParser().parseFromString(t,'text/xml').querySelectorAll('parsererror').length,new DOMParser().parseFromString(t,'text/xml').querySelectorAll('LineString').length]",z['p_sadrzaj']);assert k[0] and k[1]==0 and k[2]>=5,k
  # fajl bez servera
  f=await ev("let x;window.AndroidShare={shareFile:(n,d)=>{x=[n,d.length]}};await IzvjestajSnimanja.fajl();delete window.AndroidShare;return x");assert f[0].endswith('.kml') and f[1]>1000,f
  # admin: pregled primljenog; dodir na „Pregled“ iz menija stavke
  await page.evaluate("async t=>{IzvjestajSnimanja.zatvori();await _kmlcSave('primljeno:q1',t.p_sadrzaj);_primljeniSpremi([{id:'q1',vrsta:'kml',naziv:t.p_naziv,od:'x',odIme:'Kolega',t:Date.now(),kb:9,vidjeno:false}]);_dlgActions=async(n,a)=>a.findIndex(x=>/Pregled/.test(x.label));await _primMeni('q1')}",z)
  await page.wait_for_selector('#izs-panel .izs-nap');t=await page.locator('#izs-panel').inner_text();assert '<kod>' in t and '3 vlaka i krakova' in t,t
  if OUT:await page.screenshot(path=f'{OUT}/izs-admin.png')
  # terenski profil ne snima vlake: nema stavke
  await page.locator('#izs-panel header button').click();assert await page.evaluate("()=>{const s=sbProfile.sumarija;sbProfile.sumarija='ŠPD US ŠUME';_primijeniUlogeUI(sbProfile);const h=document.getElementById('menu-izv-snimanja').hidden;sbProfile.sumarija=s;_primijeniUlogeUI(sbProfile);return h&&!document.getElementById('menu-izv-snimanja').hidden}")
  # admin „Na karti“: vidi samo vlake, sirovi GPS je zaseban sakriven sloj (inače liči na dupli trag)
  SL="()=>kmlLs.filter(k=>!k._key&&/Snimanje vlaka/.test(k.name)).map(k=>[k.name,k.vis!==false&&map.hasLayer(k.grp),k.grp.getLayers().length]).sort()"
  await page.evaluate("async()=>{await _primljeniNaKarti('q1')}");s1=await page.evaluate(SL)
  g=[x for x in s1 if 'sirovi GPS' in x[0]];v1=[x for x in s1 if x not in g]
  assert len(s1)==2 and len(v1)==1 and v1[0][1] and v1[0][2]==3 and not g[0][1] and g[0][2]>=2,s1
  assert await page.evaluate("()=>_primljeniUcitaj()[0].lokalno")==v1[0][0]
  # sloj učitan starijom verzijom (sve u jednom) se na sljedeći „Na karti“ sam razdvoji, a poruka ostaje u Pošti
  await page.evaluate("""async t=>{for(let i=kmlLs.length;i--;)if(/Snimanje vlaka/.test(kmlLs[i].name)){const l=_primljeniUcitaj();l[0].lokalno='';delete l[0].razdvojen;_primljeniSpremi(l);delK(i)}
    const o=await _localLayerKmlImpl('Staro.kml',t,sbUser.id,null,'');const l=_primljeniUcitaj();l[0].lokalno=o;delete l[0].razdvojen;_primljeniSpremi(l);await _primljeniNaKarti('q1')}""",z['p_sadrzaj'])
  s2=await page.evaluate(SL);assert len(s2)==2 and not [x for x in await page.evaluate("()=>kmlLs.map(k=>k.name)") if x.startswith('Staro')] and await page.evaluate("()=>_primljeniUcitaj().length")==1,s2
  await page.evaluate("async()=>{await _primljeniNaKarti('q1')}");assert await page.evaluate(SL)==s2
  vl=await page.evaluate("__vl");assert err==[],err;await b.close()
  # ponavljanje: sadašnji kod iz izvještaja složi iste vlake
  X,e2=await P.ponovi(d);assert not e2,e2
  S=[v for r in X for v in r['sada']['vlake']];assert not any(r['sada']['nijePonovljeno'] for r in X),X
  assert sorted(v['nm'] for v in S)==sorted(v[0] for v in vl),(S,vl)
  for nm,m in vl:
   n=next(v['m'] for v in S if v['nm']==nm);assert abs(n-m)<=max(3,m*.03),(nm,m,n)
  print('izvjestaj-snimanja-672 OK',vl,S)
asyncio.run(main())
