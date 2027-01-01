"""3D teren: mjerenje udaljenosti i površine, profil između dvije tačke i snimanje preleta (do v7.3.8 bez testa)."""
import asyncio
from pathlib import Path
T = Path(__file__).with_name('teren3d-alati.py')
src = T.read_text(encoding='utf8').split("  # ── uspravan telefon ──")[0] + '''
  ctx,page,err=await otvori(412,860)
  s=await page.locator('#t3d .t3-scena').bounding_box();P=lambda x,y:(s['x']+s['width']*x,s['y']+s['height']*y)
  async def dodir(x,y):
   await page.touchscreen.tap(*P(x,y));await page.wait_for_timeout(420)
  await page.click('#t3-gore');await page.wait_for_timeout(900)
  await page.click('#t3-mjb');await page.wait_for_timeout(200);assert await page.locator('#t3-mjer').is_visible()
  await dodir(.3,.45);await dodir(.6,.45);t=await page.locator('#t3-mjer').inner_text();assert 'po terenu' in t and 'horizontalno' in t and 'NaN' not in t,t
  await dodir(.6,.6);b=await page.evaluate("()=>[...document.querySelectorAll('#t3-mjer button')].map(e=>e.textContent.trim()+'|'+(e.getAttribute('aria-label')||''))")
  pov=page.locator('#t3-mjer button',has_text='ovršin');await pov.first.click();await page.wait_for_timeout(200);t=await page.locator('#t3-mjer').inner_text();assert 'ravna' in t and 'obim' in t and 'NaN' not in t,(t,b)
  await page.click('#t3-mjb');await page.wait_for_timeout(200)
  await page.click('#t3-profb');await dodir(.25,.5);await dodir(.7,.5);await page.wait_for_timeout(400)
  assert await page.locator('#t3-profil').is_visible();t=await page.locator('#t3-profil').inner_text();assert ' m' in t and 'NaN' not in t and await page.locator('#t3-profil svg, #t3-profil canvas').count(),t
  await page.click('#t3-profb');await page.wait_for_timeout(200);assert not err,err
  await br.close()
 print('OK 3D mjerenje i profil')
asyncio.run(main())
'''
exec(compile(src, str(T), 'exec'), {'__file__': str(T), '__name__': 'x'})
