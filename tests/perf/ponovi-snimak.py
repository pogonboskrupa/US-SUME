"""Snimak sa telefona pusti ponovo kroz stvarni kod snimanja, zajedno sa dodirima (pauza, krak, nazad).
Prima izvještaj dana (Meni → Izvještaj snimanja, .kml) ili jedan snimak (Debug → Snimanje, .json).
UI_CHROMIUM=… python3 tests/perf/ponovi-snimak.py izvjestaj.kml [slika.png] [nove-vlake.kml]
Za svako snimanje ispiše šta je telefon tada uradio i šta bi SADAŠNJI kod uradio sa istim GPS-om.
nove-vlake.kml su ponovo složene vlake: poslije provjere se mogu vratiti kroz „Uvezi vlake"."""
import asyncio,base64,gzip,importlib.util,json,re,sys
from pathlib import Path
from playwright.async_api import async_playwright
T=Path(__file__).resolve().parents[1]/'browser'
def mod(n):
 s=importlib.util.spec_from_file_location(n.replace('-','_'),T/n);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def ucitaj(put):
 t=Path(put).read_text(encoding='utf8')
 m=re.search(r'<Data name="dendro_snimanje"><value>(gz|b64):([A-Za-z0-9+/=]+)</value>',t)
 if not m:d=json.loads(t);assert d.get('vrsta')=='us-sume-snimak','nije snimak iz aplikacije';return {'sesije':[{'meta':d['meta'],'f':d['f']}],'vlake':[],'greske':[]}
 b=base64.b64decode(m[2]);return json.loads(gzip.decompress(b) if m[1]=='gz' else b)
JS="""async d=>{const z=DebugSnimak.analiza(d.meta,d.f),pre=new Set(vlake),D=Date.now,po={},prop=[];let T=d.meta.poc;Date.now=()=>T;
 try{const v=__nova(),od=d.meta.od,g8=j=>{if(j)_vlSigFix=JSON.parse(j).map(([t,la,lo,ac])=>({t,la,lo,ac}))};g8(d.meta.gps8);if(d.f.some(f=>f[6]==='signal')&&d.f[0]?.[6]==='signal')_vlSig={od:T,t0:0};if(od){v.pts=od.p.map(([la,lo])=>({la,lo,al:0}));v.poly.setLatLngs(od.p);_vlSesijaPocetak[actI]=v.pts.length}
  const im=new Map([[od?od.nm:d.meta.nm,v]]),dog=d.meta.dog.slice().sort((a,b)=>a[0]-b[0]);let k=0;
  const uradi=([t,vr,op])=>{T=t;
   if(vr==='pauza'){if(!recPaused)toggleRecPause(true)}else if(vr==='nastavak'){if(recPaused)toggleRecPause(true);g8(op)}
   else if(vr==='krak'){const[,st,nm,la,lo]=/^(\\S+) (\\S+)(?: @([-\\d.]+),([-\\d.]+))?/.exec(op)||[];const p=recPaused;if(p)recPaused=false;const pr=vlake[actI];noviKrakStrana(st,null,la?{la:+la,lo:+lo}:undefined);if(p)recPaused=true;if(vlake[actI]!==pr)im.set(nm,vlake[actI]);else prop.push(vr+' '+op)}
   else if(vr==='nazad')vratiSeNaRoditelja();
   else if(vr==='vlaka'){const w=im.get(op);if(w&&w!==vlake[actI])_vlPrebaciNa(w);else if(!w)prop.push(vr+' '+op)}};
  for(const[t,la,lo,ac,sp,al,isho,baf,,akt,mir]of d.f){while(k<dog.length&&dog[k][0]<=t)uradi(dog[k++]);T=Math.max(T,t);if(recPaused||(isho==='signal'&&!_vlSig))continue;if(_vlSig&&isho!=='signal'&&po.signal)_vlSigPocni();_kret.dobar=akt==null?0:T;if(akt!=null){_kret.akt=akt;_kret.zadAkt=T-mir*1000}lastP={la,lo,ac};_lastGpsFixTime=t;_vlIshod='';_vlakaProcessGpsPoint(la,lo,ac,al||0,sp,t,!!baf);const i=_vlIshod||'ok';po[i]=(po[i]||0)+1}
  while(k<dog.length)uradi(dog[k++]);
  stopRec();_stodaljIzletiRender();const nud=_vlNeup.map(n=>Math.round(calcL(n.pts)));
  const ime=new Map([...im].map(([a,b])=>[b,a])),x=vlake.filter(q=>!pre.has(q)&&q.pts.length>1);
  return {tada:{pocetak:new Date(d.meta.poc).toISOString(),vlake:d.meta.vlake,po:z.po,nalazi:z.nalazi.map(n=>n[1])},sada:{vlake:x.map(q=>({nm:ime.get(q)||q.nm,m:Math.round(calcL(q.pts)),tac:q.pts.length})),po,neupisanHod:nud,nijePonovljeno:prop},p:x.map(q=>({nm:ime.get(q)||q.nm,p:q.pts.map(p=>[p.la,p.lo])}))}
 }finally{Date.now=D;if(recOn)stopRec()}}"""
async def ponovi(z,slika=None):
 V=mod('vlaka-snimanje-615.py');R=[]
 async with async_playwright() as p:
  b,page,err=await V.U.pokreni(p,{'is_admin':True,'sumarija':'Krupa'},V.LS);await page.evaluate(V.PRIPREMA)
  for s in z['sesije']:
   if s['f']:R.append(await page.evaluate(JS,{'meta':s['meta'],'f':s['f']}))
  if slika:
   await page.evaluate("p=>{document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.remove());switchTab('karta');if(p.length)map.fitBounds(L.latLngBounds(p).pad(.1),{animate:false})}",[q for r in R for v in r['p'] for q in v['p']])
   await page.wait_for_timeout(600);await page.screenshot(path=slika)
  await b.close();return R,err
def kml(R):
 return '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>'+''.join('<Placemark><name>%s</name><LineString><coordinates>%s</coordinates></LineString></Placemark>'%(v['nm'],' '.join(f'{q[1]:.6f},{q[0]:.6f}' for q in v['p'])) for r in R for v in r['p'])+'</Document></kml>'
if __name__=='__main__':
 z=ucitaj(sys.argv[1]);A=sys.argv[2:]
 for k in ('ver','uredjaj','baterijaIzuzeta','napomena'):
  if z.get(k) not in (None,''):print(k+':',z[k])
 if z['vlake']:print('na telefonu:',', '.join('%s %d m'%(v['nm'],v['m']) for v in z['vlake']))
 for g in z['greske']:print('GREŠKA',g['m'],g.get('g'),'×',g['n'])
 R,err=asyncio.run(ponovi(z,next((a for a in A if a.endswith('.png')),None)))
 for r in R:print(json.dumps({k:r[k] for k in ('tada','sada')},ensure_ascii=False,indent=1))
 if err:print('greške pri ponavljanju:',err[:5])
 for a in A:
  if a.endswith('.kml'):Path(a).write_text(kml(R),encoding='utf8')
