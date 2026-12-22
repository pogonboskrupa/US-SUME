"""3D teren (v6.2.2): brzi red umjesto velikog panela, očitanje dodirom, Odozgo/Cijelo, pomjeranje sa dva prsta,
raspored alata u uspravnom i položenom ekranu i na računaru. Isti sintetički teren kao teren3d.py."""
import asyncio,mimetypes,os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
g={'__file__':str(ROOT/'tests/browser/teren3d.py')};exec((ROOT/'tests/browser/teren3d.py').read_text(encoding='utf8').split('async def main()')[0],g)
OUT=os.environ.get('SNIMI')
JS_KAM='''()=>{const k=JSON.parse(localStorage.getItem('tvlake_t3_kamere')||'{}');return Object.values(k).pop()||null}'''
RASP='''()=>{const s=document.querySelector('#t3d .t3-scena').getBoundingClientRect(),b=[...document.querySelectorAll('#t3d .t3-alati>button')].map(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {id:e.id,x:r.x,y:r.y,r:r.right,b:r.bottom,w:r.width,h:r.height,ok:e.contains(t)}});
return {s:{x:s.x,y:s.y,r:s.right,b:s.bottom,h:s.height},b,nac:[...document.querySelectorAll('#t3d .t3-nacin button')].map(e=>[e.scrollWidth-e.clientWidth,e.getBoundingClientRect().height])}}'''
async def main():
 async with async_playwright() as p:
  br=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  async def otvori(w,h,dodir=True):
   ctx=await br.new_context(viewport={'width':w,'height':h},has_touch=dodir,is_mobile=dodir);page=await ctx.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)))
   async def route(r):
    u=r.request.url
    if u=='http://fixture.test/':await r.fulfill(status=200,content_type='text/html',body=g['html'])
    elif 'elevation-tiles-prod/terrarium' in u:
     z,x,y=[int(v) for v in u.split('terrarium/')[1].replace('.png','').split('/')];await r.fulfill(status=200,content_type='image/png',body=teren(z,x,y),headers={'access-control-allow-origin':'*'})
    elif '/tile/' in u:await r.fulfill(status=200,content_type='image/svg+xml',body=g['ex'].tile)
    elif u.startswith('http://fixture.test/static/') and (f:=ROOT/u.split('fixture.test/',1)[1].split('?',1)[0]).is_file():await r.fulfill(status=200,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream',body=f.read_bytes())
    else:await r.abort()
   await page.route('**/*',route);await page.goto('http://fixture.test/');await page.wait_for_function('!!window.Teren3D')
   await page.evaluate("()=>{lastP={la:44.9,lo:16.0,ac:5};map.setView([44.9,16.0],15,{animate:false});Teren3D.pogledKarte()}")
   await page.wait_for_function("!document.querySelector('#t3d .t3-ctl')?.hidden&&/z\\d/.test(document.getElementById('t3-pstat').textContent)",timeout=25000);await page.wait_for_timeout(500)
   return ctx,page,err
  kes={}
  def teren(z,x,y):
   k=(z,x,y)
   if k not in kes:kes[k]=g['terrarium'](z,x,y)
   return kes[k]
  def provjeri(o,ime,w):
   for b in o['b']:
    assert b['ok'] and b['w']>=44 and b['h']>=44 and b['x']>=0 and b['r']<=w and b['y']>=o['s']['y'] and b['b']<=o['s']['b']+1,(ime,b,o['s'])
   assert all(n[0]<=0 and n[1]>=44 for n in o['nac']),(ime,o['nac'])

  # ── uspravan telefon ──
  ctx,page,err=await otvori(360,740)
  o=await page.evaluate(RASP);provjeri(o,'uspravno',360)
  assert o['s']['h']>740*.75,('teren mora imati bar 3/4 ekrana',o['s'])
  assert not await page.locator('#t3-podloga').is_visible(),'postavke su na telefonu zatvorene'
  if OUT:await page.screenshot(path=OUT+'/t3-uspravno.png')
  await page.click('#t3d .t3-skupi');assert await page.locator('#t3-podloga').is_visible() and await page.get_attribute('#t3d .t3-skupi','aria-expanded')=='true'
  await page.click('#t3d .t3-tabs [data-t=teren]');assert await page.locator('#t3-zr').is_visible()
  if OUT:await page.screenshot(path=OUT+'/t3-postavke.png')
  await page.click('#t3d .t3-skupi');assert not await page.locator('#t3-zr').is_visible()
  # sakrij/prikaži dugmad desno: ostaje samo tipka, na istom mjestu; izbor se pamti
  vid="()=>[...document.querySelectorAll('#t3d .t3-alati>button')].filter(e=>e.offsetParent).map(e=>e.id)";sve=await page.evaluate(vid)
  m0=await page.locator('#t3-skrij').bounding_box();await page.click('#t3-skrij')
  assert await page.evaluate(vid)==['t3-skrij'] and await page.get_attribute('#t3-skrij','aria-label')=='Prikaži dugmad'
  assert await page.locator('#t3-skrij').bounding_box()==m0
  if OUT:await page.screenshot(path=OUT+'/t3-skriveno.png')
  await page.click('#t3d .t3-x');await page.evaluate("Teren3D.pogledKarte()");await page.wait_for_function("!document.querySelector('#t3d .t3-ctl')?.hidden",timeout=25000)
  assert await page.evaluate(vid)==['t3-skrij'],'izbor se pamti'
  await page.click('#t3-skrij');assert await page.evaluate(vid)==sve and len(sve)==8;await page.wait_for_timeout(300)
  # način se mijenja jednim dodirom
  await page.click('#t3d .t3-nacin [data-n=nagib]');assert await page.locator('#t3-leg').is_visible()
  # dodir na teren: visina, nagib, strana, udaljenost; karta se ne pomjera
  await page.wait_for_timeout(200);sx,sy=180,o['s']['y']+o['s']['h']/2+20
  await page.touchscreen.tap(sx,sy);await page.wait_for_timeout(250)
  t=await page.locator('#t3-tacka').inner_text();assert all(x in t for x in ('Visina','Nagib','Strana','Od tebe',' m',' %')),t
  c=await page.evaluate("()=>{const a=document.getElementById('t3-tacka').getBoundingClientRect(),n=document.getElementById('t3-nisan').getBoundingClientRect(),l=document.getElementById('t3-leg').getBoundingClientRect();return {l:a.left,r:a.right,b:a.bottom,nx:n.x+n.width/2,ny:n.y+n.height/2,lt:l.top}}")
  assert c['l']>=0 and c['r']<=300 and c['b']<=c['lt'],c
  assert abs(c['nx']-sx)<6 and abs(c['ny']-sy)<6,('oznaka mora biti pod prstom',c)
  if OUT:await page.screenshot(path=OUT+'/t3-dodir.png')
  await page.click('#t3-tacka button');assert not await page.locator('#t3-tacka').is_visible() and not await page.locator('#t3-nisan').is_visible()
  # Odozgo i nazad na cijelo
  await page.click('#t3-gore');await page.wait_for_timeout(1500);k=await page.evaluate(JS_KAM);assert k['pitch']>1.45 and abs(k['yaw'])<.02,k
  if OUT:await page.screenshot(path=OUT+'/t3-odozgo.png')
  await page.click('#t3-reset');await page.wait_for_timeout(1500);p0=await page.evaluate(JS_KAM);assert .7<p0['pitch']<.8 and p0['px']==0,p0
  # dva prsta pomjeraju teren (ranije su samo naginjala)
  cdp=await ctx.new_cdp_session(page);tt=lambda ty,pts:cdp.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[{'x':a,'y':b,'id':i} for i,(a,b) in enumerate(pts)]})
  await tt('touchStart',[(120,400),(200,400)])
  for i in range(1,7):await tt('touchMove',[(120+i*8,400),(200+i*8,400)])
  await tt('touchEnd',[]);await page.wait_for_timeout(1000);p1=await page.evaluate(JS_KAM)
  assert abs(p1['px']-p0['px'])+abs(p1['pz']-p0['pz'])>20 and abs(p1['dist']-p0['dist'])<p0['dist']*.03 and abs(p1['pitch']-p0['pitch'])<.01,(p0,p1)
  assert not await page.locator('#t3-tacka').is_visible(),'povlačenje nije dodir'
  assert not err,err;await ctx.close()

  # ── položen telefon i računar ──
  for w,h,d in ((740,360,True),(1366,768,False)):
   ctx,page,err=await otvori(w,h,d);provjeri(await page.evaluate(RASP),(w,h),w)
   assert await page.locator('#t3-podloga').is_visible()==(not d)
   if OUT:await page.screenshot(path=f'{OUT}/t3-{w}.png')
   assert not err,err;await ctx.close()
  await br.close();print('teren3d-alati OK')
asyncio.run(main())
