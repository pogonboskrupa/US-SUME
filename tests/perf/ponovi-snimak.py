"""Snimak sa telefona (Debug → Snimanje → Pošalji snimak) pusti ponovo kroz stvarni kod snimanja.
UI_CHROMIUM=… python3 tests/perf/ponovi-snimak.py snimak-T4-….json [slika.png]
Ispisuje šta je telefon tada uradio i šta bi SADAŠNJI kod uradio sa istim GPS-om — za provjeru popravke prije terena."""
import asyncio,importlib.util,json,sys
from pathlib import Path
from playwright.async_api import async_playwright
T=Path(__file__).resolve().parents[1]/'browser'
def mod(n):
 s=importlib.util.spec_from_file_location(n.replace('-','_'),T/n);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
async def ponovi(d,slika=None):
 V=mod('vlaka-snimanje-615.py')
 async with async_playwright() as p:
  b,page,err=await V.U.pokreni(p,{'is_admin':True,'sumarija':'Krupa'},V.LS);await page.evaluate(V.PRIPREMA)
  r=await page.evaluate("""async d=>{const z=DebugSnimak._t.analiza(d.meta,d.f),v=__nova(),po={},pre=new Set(vlake);const pauze=[];let p=null;for(const [t,k]of d.meta.dog){if(k==='pauza')p=t;if(k==='nastavak'&&p){pauze.push([p,t]);p=null}}
   for(const [t,la,lo,ac,sp,al]of d.f){if(pauze.some(([a,b])=>t>a&&t<b))continue;_vlIshod='';_vlakaProcessGpsPoint(la,lo,ac,al||0,sp,t,true);const k=_vlIshod||'ok';po[k]=(po[k]||0)+1}
   const x=vlake.filter(q=>q===v||!pre.has(q));stopRec();if(x[0].pts.length>1)map.fitBounds(L.latLngBounds(x.flatMap(q=>q.pts.map(p=>[p.la,p.lo]))).pad(.2),{animate:false});switchTab('karta');
   return {tada:{vlake:d.meta.vlake,po:z.po,nalazi:z.nalazi.map(n=>n[1])},sada:{vlake:x.map(q=>({nm:q.nm,m:Math.round(calcL(q.pts)),tac:q.pts.length})),po}}}""",d)
  if slika:await page.wait_for_timeout(600);await page.screenshot(path=slika)
  await b.close();return r
if __name__=='__main__':
 d=json.loads(Path(sys.argv[1]).read_text());assert d.get('vrsta')=='us-sume-snimak','nije snimak iz aplikacije'
 print(json.dumps(asyncio.run(ponovi(d,sys.argv[2] if len(sys.argv)>2 else None)),ensure_ascii=False,indent=1))
