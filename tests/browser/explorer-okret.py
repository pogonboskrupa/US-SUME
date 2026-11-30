"""Explorer 3D v5.0.9: okret prstima lijevo/desno (jedan prst vodoravno, dva prsta uvijanje),
zum NE ide preko prstiju (samo +/−), dodir na kompas vraća smjer kretanja, nagib kamere."""
import asyncio,importlib.util,mimetypes,os,re
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('e239',Path(__file__).with_name('explorer-239.py'));e239=importlib.util.module_from_spec(spec);spec.loader.exec_module(e239)
ex,html=e239.ex,e239.html
INFO='(()=>{const w=document.querySelector(".ex-world"),t=w.style.transform,m=/rotate\\((-?[\\d.]+)deg\\)\\s*$/.exec(t),x=/rotateX\\((-?[\\d.]+)deg\\)/.exec(t);return {rot:m?+m[1]:null,pitch:x?+x[1]:null,zoom:map.getZoom(),yaw:Explorer.yaw}})()'
def ugao(rot):return (-rot)%360
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None,args=['--no-sandbox']);context=await browser.new_context(offline=True,viewport={'width':390,'height':800},has_touch=True,is_mobile=True);page=await context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  async def route(r):
   u=r.request.url
   if u=='http://fixture.test/':await r.fulfill(status=200,content_type='text/html',body=html)
   elif '/tile/' in u:await r.fulfill(status=200,content_type='image/svg+xml',body=ex.tile)
   elif u.startswith('http://fixture.test/'):
    path=ROOT/u.split('fixture.test/',1)[1].split('?',1)[0]
    if path.is_file():await r.fulfill(status=200,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream',body=path.read_bytes())
    else:await r.fulfill(status=404,body='fixture')
   else:await r.abort()
  await page.route('**/*',route);await page.goto('http://fixture.test/');await page.wait_for_function('!!window.Explorer')
  await page.evaluate('vodiMeDoTacke(0)');await page.wait_for_function('!!document.querySelector(".ex-world")',timeout=2000)
  await page.evaluate('lastP={la:44.9,lo:16,ac:6,al:510,ts:Date.now()};tick(35)');await page.wait_for_timeout(500)
  cdp=await context.new_cdp_session(page)
  box=await page.evaluate('(()=>{const r=document.getElementById("map").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height*.45}})()')
  async def touch(tip,pts):await cdp.send('Input.dispatchTouchEvent',{'type':tip,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
  a=await page.evaluate(INFO);assert abs(ugao(a['rot'])-35)<1.5 and a['pitch']==48,a
  z0=a['zoom']
  # jedan prst, 100 px udesno: okret za 40° (kamera ulijevo)
  cx,cy=box['x'],box['y']
  await touch('touchStart',[(cx,cy)])
  for i in range(1,11):await touch('touchMove',[(cx+i*10,cy)]);await page.wait_for_timeout(30)
  await touch('touchEnd',[]);await page.wait_for_timeout(500)
  b=await page.evaluate(INFO);assert abs(ugao(b['rot'])-355)<2 and round(b['yaw'])==320,b
  # dva prsta razmaknuta (pinch) NE mijenjaju zum i ne okreću
  await touch('touchStart',[(cx-40,cy),(cx+40,cy)])
  for i in range(1,9):await touch('touchMove',[(cx-40-i*8,cy),(cx+40+i*8,cy)]);await page.wait_for_timeout(30)
  await touch('touchEnd',[]);await page.wait_for_timeout(400)
  c=await page.evaluate(INFO);assert c['zoom']==z0 and abs(ugao(c['rot'])-355)<2,c
  # dva prsta uvijaju 30° u smjeru kazaljke -> kamera okrenuta ulijevo 30°
  import math
  def par(g):r=60;return [(cx-r*math.cos(math.radians(g)),cy-r*math.sin(math.radians(g))),(cx+r*math.cos(math.radians(g)),cy+r*math.sin(math.radians(g)))]
  await touch('touchStart',par(0))
  for g in range(5,31,5):await touch('touchMove',par(g));await page.wait_for_timeout(30)
  await touch('touchEnd',[]);await page.wait_for_timeout(500)
  d=await page.evaluate(INFO);assert abs(ugao(d['rot'])-325)<3 and d['zoom']==z0,d
  # dodir na kompas vraća smjer kretanja
  await page.evaluate('Explorer.compassTap()');await page.wait_for_timeout(500)
  e=await page.evaluate(INFO);assert abs(ugao(e['rot'])-35)<1.5 and e['yaw']==0,e
  # nagib kamere kruži 48 -> 56 -> 32 -> 48 i pamti se (62° je tražilo ~2500 px svijeta = sive pločice)
  await page.evaluate('Explorer.tilt()');await page.wait_for_timeout(300)
  f=await page.evaluate(INFO);assert f['pitch']==56,f
  assert await page.evaluate('localStorage.getItem("tvlake_explorer_tilt_v1")')=='56'
  await page.evaluate('Explorer.tilt()');await page.evaluate('Explorer.tilt()');await page.wait_for_timeout(300)
  g=await page.evaluate(INFO);assert g['pitch']==48,g
  # dodatak: +/− i dalje zumira
  await page.evaluate('Explorer.zoom(1)');g2=await page.evaluate(INFO);assert g2['zoom']==z0+1,g2
  assert not errors,errors
  await browser.close();print('Explorer okret: prst vodoravno + uvijanje okreću, pinch ne zumira, kompas resetuje, nagib kruži, +/− zumira — OK')
if __name__=='__main__':asyncio.run(main())
