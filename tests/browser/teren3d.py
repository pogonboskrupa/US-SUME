"""3D teren (v5.5.0): vlastiti WebGL pregled iz Izvještaja odjela / Studija vlaka / pogleda karte, na stvarnoj aplikaciji.
Visine su sintetički Terrarium (brdo), pa se provjerava cijeli put: DEM pločice → mreža → WebGL → kontrole → zatvaranje."""
import asyncio,importlib.util,math,mimetypes,os,struct,sys,zlib
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
html='''<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/static/libs/leaflet.min.css"><link rel="stylesheet" href="/static/css/teren3d.css">
<style>html,body{margin:0;height:100%}#map{position:absolute;inset:0}</style></head><body><div id="map"></div>
<script src="/static/libs/leaflet.min.js"></script><script src="/static/libs/turf.min.js"></script>
<script>const showToast=m=>{window.__toast=m;console.log('toast',m)};const map=L.map('map').setView([44.9,16],15);let vlake=[],_vsdPid=null,_tacke=[],_locFotos=[],_sqlLayers=[],lastP=null;const calcL=pts=>pts.length*100;
window._getTerrariumTile=async(z,x,y)=>{const r=await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+x+'/'+y+'.png');return r.ok?createImageBitmap(await r.blob()):null};
window._terrariumDecodeTile=b=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0);const d=g.getImageData(0,0,256,256).data,o=new Float32Array(65536);for(let i=0;i<65536;i++)o[i]=d[i*4]*256+d[i*4+1]+d[i*4+2]/256-32768;return o};
L.tileLayer('http://fixture.test/tile/{z}/{x}/{y}.png',{maxZoom:19,crossOrigin:'anonymous'}).addTo(map);</script>
<script src="/static/js/teren3d.js"></script><script src="/static/js/teren3d-adapter.js"></script></body></html>'''
class ex:tile='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#8fbf7a"/><path d="M0 128H256M128 0V256" stroke="#d9c75a" stroke-width="3"/></svg>'
OUT=os.environ.get('T3D_SHOT')
def png(w,h,rgb):
 raw=b''.join(b'\x00'+bytes(rgb[y]) for y in range(h))
 def ch(t,d):c=struct.pack('>I',len(d))+t+d;return c+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+ch(b'IDAT',zlib.compress(raw))+ch(b'IEND',b'')
def terrarium(z,x,y):
 rows=[]
 for py in range(256):
  r=bytearray()
  for px in range(256):
   gx=(x*256+px)/(256*2**z);gy=(y*256+py)/(256*2**z)
   # brdo ~ 450 m iznad ravnice, sa dolinom
   h=500+450*math.exp(-(((gx-0.5445)*9000)**2+((gy-0.3485)*9000)**2)/2.0)+25*math.sin(px/9.0)
   v=h+32768;r+=bytes((int(v//256),int(v%256),int((v-int(v))*256)))
  rows.append(r)
 return png(256,256,rows)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  context=await browser.new_context(viewport={'width':390,'height':800});page=await context.new_page();errors=[]
  page.on('pageerror',lambda e:(errors.append(str(e)),print('PAGEERR',e,getattr(e,'stack',''))));page.on('console',lambda m:print('CONSOLE',m.text[:200]))
  async def route(r):
   u=r.request.url
   if u=='http://fixture.test/':await r.fulfill(status=200,content_type='text/html',body=html)
   elif 'elevation-tiles-prod/terrarium' in u:
    z,x,y=[int(v) for v in u.split('terrarium/')[1].replace('.png','').split('/')]
    await r.fulfill(status=200,content_type='image/png',body=terrarium(z,x,y),headers={'access-control-allow-origin':'*'})
   elif '/tile/' in u:await r.fulfill(status=200,content_type='image/svg+xml',body=ex.tile)
   elif u.startswith('http://fixture.test/static/'):
    path=ROOT/u.split('fixture.test/',1)[1].split('?',1)[0]
    if path.is_file():await r.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
    else:print('404',u);await r.fulfill(status=404,body='fixture')
   else:await r.abort()
  await page.add_init_script('addEventListener("error",e=>console.log("ERRLOC",e.filename,e.lineno,e.colno))');await page.route('**/*',route);await page.goto('http://fixture.test/');await page.wait_for_function('!!window.Teren3D&&!!window.USFTeren3D',timeout=8000)
  assert await page.evaluate('typeof USFSlika.plocica==="function"&&typeof USFTacke.citaj==="function"&&typeof _izvozFajl==="function"')
  # offline sloj: pločica se čita direktno, mimo Leafletovog rasporeda (inače ostane prazna)
  r=await page.evaluate('''(async()=>{
    const b64=%r;const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    window._tileMime=()=>'image/png';
    window._wTileScheduleCall=async()=>({data:bin.buffer});
    const lay=new L.GridLayer({});_sqlLayers.push({name:'test.sqlitedb',layer:lay});
    const e=await USFSlika.plocica(lay,1,1,3);
    return {e:!!e,w:e&&(e.width||e.naturalWidth),n:typeof _sqlLayers,nat:typeof NativeOfflineMaps};})()'''%__import__('base64').b64encode(terrarium(1,0,0)).decode())
  print(r);r=r['e'] and r['w']>0
  assert r,'offline pločica ostaje prazna'
  # izbor: tri dugmeta, Nacrtaj poligon otvara 3D
  await page.evaluate('map.setView([44.9,16.0],15,{animate:false})');await page.wait_for_timeout(300)
  await page.evaluate('Teren3D.izbor()')
  labels=await page.evaluate('[...document.querySelectorAll("#t3-izbor .t3-iz-b b")].map(x=>x.textContent)')
  assert labels==['Nacrtaj poligon','Pregled sa karte','Oko mene 1 km × 1 km'],labels
  await page.click('#t3-izbor [data-a=crtaj]')
  assert await page.evaluate('!document.getElementById("t3-izbor")&&!!document.getElementById("t3-crtaj-bar")')
  for dx,dy in [(-60,-60),(60,-60),(0,60)]:
   await page.mouse.click(195+dx,300+dy)
  assert await page.evaluate('document.querySelector("#t3-crtaj-t").textContent.includes("3 tačaka")')
  await page.click('#t3-crtaj-bar [data-a=kraj]')
  await page.wait_for_selector('#t3d canvas',timeout=15000)
  assert await page.evaluate('!document.getElementById("t3-crtaj-bar")')
  await page.evaluate('USFTeren3D.zatvori()');await page.wait_for_timeout(200)
  # pogled karte oko brda
  await page.evaluate('map.setView([44.9,16.0],15,{animate:false})');await page.wait_for_timeout(300)
  await page.evaluate('Teren3D.pogledKarte()')
  await page.wait_for_selector('#t3d canvas',timeout=15000);await page.wait_for_timeout(2500)
  st=await page.evaluate('(()=>{const c=document.querySelector("#t3d canvas");const g=c.getContext("webgl")||c.getContext("experimental-webgl");return {w:c.clientWidth,h:c.clientHeight,gl:!!g,txt:document.querySelector("#t3d .t3-naz")?.textContent}})()')
  print(st);assert st['w']>200 and st['h']>200,st
  if OUT:await page.screenshot(path=OUT+'/t3d-pogled.png')
  assert await page.evaluate('document.body.classList.contains("t3-otvoren")')
  assert await page.evaluate('(()=>{const b=document.createElement("div");b.id="action-bar";b.style.cssText="position:fixed;bottom:0;display:flex";b.textContent="x";document.body.appendChild(b);const d=getComputedStyle(b).display;return d})()')=='none'
  # kontrole: nagib, vertikalno uvećanje 4×
  await page.evaluate('(()=>{const r=document.getElementById("t3-zr");r.value="4";r.dispatchEvent(new Event("input",{bubbles:true}));})()');await page.wait_for_timeout(800)
  assert await page.evaluate('document.getElementById("t3-zr").max')=='4'
  if OUT:await page.screenshot(path=OUT+'/t3d-4x.png')
  # v5.5.6: moja pozicija uživo, tragovi, pogled sa tačke, pamćenje kamere
  await page.evaluate("""(()=>{lastP={la:44.9,lo:16.0,ac:5};window._compassHeading=90;window._tragRegistry=[{id:'t1',color:'#22c55e',visible:true,pts:[[44.898,15.998,0,1,5],[44.9,16.0,0,2,5],[44.902,16.003,0,3,5]]},{id:'t2',color:'#000000',visible:false,pts:[[44.898,15.998],[44.9,16.0]]}];})()""")
  await page.evaluate('USFTeren3D.zatvori()');await page.wait_for_timeout(200)
  await page.evaluate('map.setView([44.9,16.0],15,{animate:false})');await page.evaluate('Teren3D.pogledKarte()')
  await page.wait_for_selector('#t3d canvas',timeout=15000);await page.wait_for_timeout(2800)
  assert await page.evaluate('!document.querySelector("#t3d .t3-ja").hidden'),'marker moje pozicije mora biti vidljiv'
  assert await page.evaluate('!!document.querySelector("#t3-grupe [data-gr=tragovi]")'),'grupa tragova (samo vidljivi trag)'
  if OUT:await page.screenshot(path=OUT+'/t3d-ja.png')
  await page.click('#t3-fpb');await page.wait_for_timeout(500)
  assert await page.evaluate('document.getElementById("t3-fpb").classList.contains("on")&&document.querySelector("#t3d .t3-ja").hidden')
  if OUT:await page.screenshot(path=OUT+'/t3d-fp.png')
  await page.keyboard.press('ArrowLeft');await page.wait_for_timeout(300)
  await page.click('#t3-fpb');await page.wait_for_timeout(300)
  assert await page.evaluate('!document.getElementById("t3-fpb").classList.contains("on")&&!document.querySelector("#t3d .t3-ja").hidden')
  await page.keyboard.press('ArrowRight');await page.wait_for_timeout(1000)
  kam=await page.evaluate('JSON.parse(localStorage.getItem("tvlake_t3_kamere")||"{}")');assert len(kam)==1,kam
  await page.click('#t3-gpsb');await page.wait_for_timeout(300)
  await page.evaluate('USFTeren3D.zatvori()');await page.wait_for_timeout(300)
  assert await page.evaluate('!document.getElementById("t3d")')
  assert await page.evaluate('!document.body.classList.contains("t3-otvoren")')
  assert await page.evaluate('getComputedStyle(document.getElementById("action-bar")).display')=='flex'
  # v5.5.7: veliko područje → gruba tekstura, oko kamere se učita detalj (viši zum) u drugu teksturu
  await page.evaluate('map.setView([44.9,16.0],12,{animate:false})');await page.wait_for_timeout(300)
  await page.evaluate('Teren3D.pogledKarte()')
  await page.wait_for_selector('#t3d canvas',timeout=15000)
  for _ in range(30):
   await page.wait_for_timeout(500)
   txt=await page.evaluate('document.getElementById("t3-pstat").textContent')
   if 'detalj z' in txt:break
  print('podloga:',txt);assert 'detalj z' in txt,txt
  if OUT:await page.screenshot(path=OUT+'/t3d-detalj.png')
  await page.evaluate('USFTeren3D.zatvori()');await page.wait_for_timeout(300)
  # vlake kroz Studio put
  await page.evaluate('''(()=>{
    vlake.length=0;vlake.push({nm:'T1',kr:0,color:'#f59e0b',lager:'L1',projektId:null,pts:[{la:44.896,lo:15.996},{la:44.9,lo:16.0},{la:44.903,lo:16.005}]},{nm:'T1.1',kr:1,color:'#38bdf8',lager:'',projektId:null,pts:[{la:44.9,lo:16.0},{la:44.9,lo:16.006}]});
    Teren3D.vlake();})()''')
  await page.wait_for_selector('#t3d canvas',timeout=15000);await page.wait_for_timeout(2500)
  if OUT:await page.screenshot(path=OUT+'/t3d-vlake.png')
  await page.evaluate('USFTeren3D.zatvori()')
  real=[e for e in errors if 'ResizeObserver' not in e];assert not real,real
  await browser.close();print('OK')
asyncio.run(main())
