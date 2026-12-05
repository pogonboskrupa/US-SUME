"""Explorer v5.3.0: lagani profil (slabiji uređaji) — manji 3D svijet, blaži nagib, rjeđa ažuriranja."""
import asyncio,importlib.util,mimetypes,os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('e239',Path(__file__).with_name('explorer-239.py'));e239=importlib.util.module_from_spec(spec);spec.loader.exec_module(e239)
ex,html=e239.ex,e239.html
async def mjeri(lite):
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None,args=['--no-sandbox']);context=await browser.new_context(offline=True,viewport={'width':390,'height':800});page=await context.new_page();errors=[]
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
  await page.evaluate('(l)=>{window.DendroRender=window.DendroRender||{};window.DendroRender.state=Object.assign(window.DendroRender.state||{},{lite:l});localStorage.removeItem("tvlake_explorer_tilt_v1")}',lite)
  await page.evaluate('vodiMeDoTacke(0)');await page.wait_for_function('!!document.querySelector(".ex-world")',timeout=2000)
  await page.evaluate('lastP={la:44.9,lo:16,ac:6,al:510};tick(35)');await page.wait_for_timeout(400)
  r=await page.evaluate('({side:parseFloat(document.querySelector(".ex-world").style.width),pitch:Explorer.view?Explorer.view.pitchDeg:null,st:document.querySelector(".ex-world").style.transform})')
  assert not errors,errors
  await browser.close();return r
async def main():
 puni=await mjeri(False);lagani=await mjeri(True)
 assert lagani['side']<puni['side']*.85,(puni,lagani)   # manji 3D svijet = manje pločica i teksture
 assert 'rotateX(36deg)' in lagani['st'] and 'rotateX(48deg)' in puni['st'],(puni,lagani)
 print('Explorer lite: svijet',puni['side'],'→',lagani['side'],'px, nagib 48° → 36° — OK')
if __name__=='__main__':asyncio.run(main())
