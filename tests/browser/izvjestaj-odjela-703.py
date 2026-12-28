"""Izvještaj odjela (v7.0.3): odjel aktivnog projekta jednim dodirom, vlake u odjelu, PDF sa kartama, naziv prati granicu."""
import asyncio,importlib.util,mimetypes,os,json,math,struct,zlib
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('boundary',Path(__file__).with_name('doznaka-project-boundary-276.py'));b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
OUT=ROOT/'outputs/282';OUT.mkdir(parents=True,exist_ok=True)
A='11111111-1111-4111-8111-111111111111';B='22222222-2222-4222-8222-222222222222'
def tile(z,x,y):
 n=256*2**z;origin=(16+180)/360*n;split=.004/360*n
 lat=math.radians(44.902);metres=math.cos(lat)*156543.03392/2**z;raw=bytearray()
 for py in range(256):
  raw.append(0)
  for px in range(256):
   gx=x*256+px-origin;v=800+metres*(min(gx,split)*.15+max(0,gx-split)*.45)+32768
   whole=int(v);raw.extend((whole//256,whole%256,int((v-whole)*256),255))
 def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
  ctx=await browser.new_context(service_workers='block',viewport={'width':390,'height':800});errors=[];writes=[];dem=[]
  async def route(r):
   url=r.request.url
   if 'elevation-tiles-prod/terrarium/' in url:
    z,x,y=url.rsplit('/',3)[1:];dem.append(url);await r.fulfill(content_type='image/png',body=tile(int(z),int(x),int(y.split('.')[0])),headers={'Access-Control-Allow-Origin':'*'});return
   if not url.startswith('https://device.test/'):
    if r.request.method not in ['GET','HEAD']:writes.append(url)
    await r.abort();return
   name=url.split('device.test/',1)[1].split('?',1)[0] or 'index.html';f=ROOT/name
   if name=='GRANICE.kml':await r.fulfill(content_type='application/xml',body='<kml><Document/></kml>')
   elif f.is_file():await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream',body=f.read_bytes())
   else:await r.fulfill(status=404,body='fixture')
  await ctx.route('**/*',route);await ctx.route_web_socket('**/*',lambda ws:ws.close())
  await ctx.add_init_script("""Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};
   const uid='11111111-1111-4111-8111-111111111111';localStorage.setItem('tvlake_ol_profile',JSON.stringify({ts:Date.now(),data:{id:uid,odobren:true,sumarija:'TEST',ime:'Adnan',prezime:'Mahmic'}}));localStorage.setItem('tvlake_device_last_user',uid);""")
  page=await ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto('https://device.test/');await page.wait_for_function('_startupRestore._done&&!!window.DepartmentReport')
  await page.evaluate("""()=>{sbUser={id:'11111111-1111-4111-8111-111111111111'};sbProfile={id:sbUser.id,odobren:true,sumarija:'TEST'};_revealApp();sbLoadProfile=async()=>{};sbInitData=async()=>{};sbLoadProjekti=async()=>{};sb={auth:{signOut:async()=>({error:null})}};}""")
  assert await page.locator('#project-polygon-context').count()==0,'Poligon i teren su premješteni iz Projekta'
  await page.evaluate("""async()=>{if(!crypto.randomUUID)crypto.randomUUID=()=>Math.random().toString(16).slice(2);const poly=(a,c)=>`<Placemark><name>Ne preuzimaj ovaj atribut</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${a},44.9 ${c},44.9 ${c},44.904 ${a},44.904 ${a},44.9</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;const kml='<kml><Document>'+poly(16,16.004)+poly(16.004,16.008)+'</Document></kml>';await _localLayerKml('GRANICE.kml',kml,sbUser.id,{id:'github-kml-27709',size:kml.length});map.setView([44.902,16.004],16,{animate:false});_dozCreateBoundary=null;_dozCreateGj='Doznaka nije mijenjana';_dozCreateOdjel='987';}""")

  SN=os.environ.get('SNIMI')
  if os.environ.get('SIROK'):await page.add_style_tag(content='*{font-family:"DejaVu Sans"!important}')
  await page.evaluate("""()=>{_mrezaProbaj=()=>true;_netDozvoliZahtjev=()=>true;
   const u=sbUser.id;_projekti.length=0;_projekti.push({id:'P1',odjel:'105',gj:'GRMEČ JASENICA',korisnik_id:u,sumarija:'TEST',clanovi:[]});_aktivniProjektId='P1';
   ProjectTerrain.dataFor=id=>id==='P1'?{ring:[[44.900,16.001],[44.900,16.007],[44.904,16.007],[44.904,16.001]]}:null;
   const V=(nm,kr,pts,x={})=>({nm,kr,br:1,projektId:'P1',sbId:nm,pts:pts.map(p=>({la:p[0],lo:p[1],al:0})),color:'#f97316',lager:'',...x});
   vlake.length=0;vlake.push(V('T1',0,[[44.902,15.999],[44.902,16.009]],{lager:'L4'}),V('T1.1',1,[[44.902,16.004],[44.9037,16.004]]),V('T9',0,[[44.95,16.1],[44.951,16.1]]));
   kolegeVlakeMap={'k::T2':{nm:'T2',pts:[{la:44.901,lo:16.002},{la:44.901,lo:16.005}],ime:'Emir K.',projektId:'P1',sbId:'t2'},'k::T1':{nm:'T1',pts:vlake[0].pts,ime:'x',projektId:'P1',sbId:'T1'}};}""")
  await page.evaluate("DepartmentReport.open()");await page.locator('#dr-aktivni').wait_for(state='visible')
  await page.locator('#dr-aktivni').click()
  await page.wait_for_function('!DepartmentReport.snapshot().busy&&!!DepartmentReport.snapshot().result',timeout=30000)
  assert 'Odjel 105 · GRMEČ JASENICA' in await page.locator('#dr-title-odjel').inner_text()
  # vlake: samo dio unutar granice, bez duplikata i bez tuđeg odjela
  v=await page.evaluate("(()=>{const r=IzvjestajOdjela.podaci(DepartmentReport.snapshot().state.geometry);return {nm:r.vlake.map(o=>o.v.nm),d:r.duzina,ha:r.ha,p:r.pokriveno}})()")
  await page.wait_for_function("document.querySelector('#dr-vlake').textContent.includes('Strmije od 20 %')",timeout=8000)
  assert await page.evaluate("(()=>{const r=IzvjestajOdjela.podaci(DepartmentReport.snapshot().state.geometry);return r.strmoM>0&&r.strmoM<=r.duzina+1})()"),'strma dionica je duža od mreže u odjelu'
  sir=111320*math.cos(math.radians(44.902));ocek=.006*sir+.0017*110540+.003*sir
  assert v['nm']==['T1','T1.1','T2'] and abs(v['d']-ocek)<12 and abs(v['ha']-.006*sir*.004*110540/1e4)<.4,(v,ocek)
  for w,tema in ((360,'dark'),(320,'day')):
   await page.set_viewport_size({'width':w,'height':760});await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}",tema)
   await page.evaluate("DepartmentReport.open()");await page.wait_for_timeout(150)
   t=await page.locator('#dr-vlake').inner_text();assert 'm/ha' in t and '2 krak' not in t and '2 vlake i 1 krak' in t and 'bs-' not in t,t
   m=await page.evaluate("(()=>{const b=document.querySelector('.dr-body');return {s:b.scrollWidth-b.clientWidth,sece:[...document.querySelectorAll('.dr-brzo button,#dr-vlake .dr-metrics>div')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)}})()")
   if SN:
    await page.screenshot(path=f'{SN}/od-{w}-1.png');await page.locator('#dr-vlake').scroll_into_view_if_needed();await page.screenshot(path=f'{SN}/od-{w}-2.png')
   assert m['s']<=0 and not m['sece'],(w,m)
  assert ',' in await page.locator('#dr-area').inner_text() and '.' in await page.locator('#dr-status').inner_text()
  # PDF: put nacrtan rukom, smjer vožnje se uračuna sam
  await page.evaluate("DepartmentReport.snapshot().state.roadSrc='';DepartmentReport.snapshot().state.roads=[[[44.8995,16.004],[44.9045,16.004]]]")
  await page.locator('#dr-pdf').scroll_into_view_if_needed();await page.locator('#dr-pdf').click();await page.wait_for_selector('#rep-ov',timeout=30000)
  r=await page.evaluate("(async()=>{const s=document.querySelector('.rep-papir').shadowRoot,im=[...s.querySelectorAll('img')];await Promise.all(im.map(i=>i.decode()));const c=document.createElement('canvas'),x=c.getContext('2d');const boje=im.map(i=>{c.width=i.naturalWidth;c.height=i.naturalHeight;x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height).data,m=new Set();for(let k=0;k<d.length;k+=404)m.add((d[k]>>5)+','+(d[k+1]>>5)+','+(d[k+2]>>5));return m.size});return {t:s.textContent,boje}})()")
  for x in ('Izvještaj odjela — Odjel 105','Nagib terena','Ekspozicija','Smjer vožnje','Vlake u odjelu','T1.1','L4','Emir K.'):assert x in r['t'],(x,r['t'][-500:])
  assert len(r['boje'])==3 and all(n>=4 for n in r['boje']) and 'T9' not in r['t'],r['boje']
  if SN:
   await page.screenshot(path=f'{SN}/od-pdf.png');await page.emulate_media(media='print');open(f'{SN}/od.pdf','wb').write(await page.pdf(prefer_css_page_size=True));await page.emulate_media(media='screen')
  await page.click('[aria-label="Zatvori izvještaj"]');await page.wait_for_selector('#rep-ov',state='detached')
  # naziv upisan rukom ostaje uz istu granicu, a ne prelazi na odjel na drugom mjestu
  n=await page.evaluate("""async()=>{const g=(a,o)=>({type:'Polygon',coordinates:[[[o,a],[o+.004,a],[o+.004,a+.003],[o,a+.003],[o,a]]]}),P=ProjectTerrain.dataFor,ime=()=>DepartmentReport.snapshot().state.name;
   DepartmentReport.change('name','Moj naziv');const uzmi=async(a,o)=>{const start=DoznakaProjectBoundary.startForReport;DoznakaProjectBoundary.startForReport=x=>x.confirmed(g(a,o),1,'x');DepartmentReport.choose();DoznakaProjectBoundary.startForReport=start;for(let i=0;i<200&&(DepartmentReport.snapshot().busy||JSON.stringify(DepartmentReport.snapshot().state.geometry)!==JSON.stringify(g(a,o)));i++)await new Promise(r=>setTimeout(r,50));return ime()};
   return [await uzmi(44.901,16.002),await uzmi(44.95,16.05)]}""")
  assert n[0]=='Moj naziv' and n[1]!='Moj naziv',n
  assert not errors,errors
  await browser.close();print('izvjestaj-odjela-703: OK')
asyncio.run(main())
