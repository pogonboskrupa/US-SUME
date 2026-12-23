"""Debug → Provjera aplikacije: stvarni index, admin. Provjere nalaze stvarno stanje, popravka ga mijenja."""
import asyncio,json,os,runpy
from pathlib import Path
from playwright.async_api import async_playwright
R=Path(__file__).resolve().parent;u=runpy.run_path(str(R/'ui-editor.py'),run_name='u');OUT=os.environ.get('SNIMI')
ADMIN={'id':'admin-1','ime':'Ado','prezime':'Admin','sumarija':'Bosanska Krupa','is_admin':True,'odobren':True}
RED="(ime)=>{const r=[...document.querySelectorAll('#provjere-card .dbp-r')].find(e=>e.querySelector('b').textContent===ime);return r?[r.className.split('dbp-')[2],r.textContent]:null}"
async def main():
 async with async_playwright() as p:
  star=json.dumps([{'raw':'{"t":1000,"la":44.9,"lo":16}'}])
  dbg=json.dumps({'local-quota':{'id':'local-quota','title':'Lokalni upis nije uspio','text':'proba <b>','state':'aktivno','updatedAt':1}})
  br,page,err=await u['pokreni'](p,ADMIN,{'tvlake_native_journal':star,'tvlake_admin_debug_v1':dbg,'tvlake_debug_ocisceno_v154':'1','tvlake_debug_ocisceno_v339':'1'})
  gotovo=lambda:page.wait_for_function("document.querySelector('#provjere-card .dbp-s')&&!document.querySelector('#provjere-card .dbp-a button').disabled",timeout=20000)
  # prazan renderer u panelu iznad mjerenja guta dodire; app ga sam ne skida
  await page.evaluate("s=>{const c=L.circleMarker([44.9,16],{pane:'refKarte'}).addTo(map);map.removeLayer(c);localStorage.setItem('tvlake_native_journal',s);switchTab('debug')}",star);await gotovo()
  n=await page.evaluate("document.querySelectorAll('#provjere-card .dbp-r').length");assert n==20,n
  assert not await page.evaluate("[...document.querySelectorAll('#provjere-card .dbp-r')].filter(e=>/nije uspjela|na vrijeme/.test(e.textContent)).map(e=>e.textContent)")
  a=await page.evaluate(RED,'Dodir na kartu i dugmad');assert a[0]=='kvar' and 'refKarte' in a[1],a
  j=await page.evaluate(RED,'Zaostali GPS zapis');assert j[0]=='paznja' and '1 tačaka' in j[1],j
  await page.click('.dbt [data-d=greske]');assert 'proba <b>' in await page.locator('#greske-card .dbp-z pre').first.text_content();await page.click('.dbt [data-d=provjere]')
  for tema in ('night','day'):
   for w in (360,390):
    await page.set_viewport_size({'width':w,'height':780});await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}",tema);await page.wait_for_timeout(150)
    m=await page.evaluate("()=>{const c=document.getElementById('provjere-card');return [c.scrollWidth-c.clientWidth,Math.min(...[...c.querySelectorAll('button,summary')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().height))]}")
    assert m[0]<=0 and m[1]>=43.5,(tema,w,m)
    if OUT:await page.screenshot(path=f'{OUT}/dbg-{tema}-{w}.png')
  await page.evaluate("()=>{[...document.querySelectorAll('.dbp-r')].find(e=>e.textContent.includes('refKarte')).querySelector('button').click()}");await gotovo();await page.wait_for_timeout(200)
  a=await page.evaluate(RED,'Dodir na kartu i dugmad');assert a[0]=='ok',a
  await page.evaluate("s=>{localStorage.setItem('tvlake_native_journal',s);DebugProvjere.pokreni()}",star);await page.wait_for_timeout(100);await gotovo()
  await page.evaluate("()=>{[...document.querySelectorAll('.dbp-r')].find(e=>e.textContent.includes('Zaostali GPS')).querySelector('button').click()}");await page.wait_for_timeout(300);await gotovo()
  assert await page.evaluate("localStorage.getItem('tvlake_native_journal')") is None
  await page.click('.dbt [data-d=greske]');await page.click('#greske-card .dbp-z:has([data-id=local-quota]) summary');await page.click('[data-id=local-quota]');assert await page.locator('[data-id=local-quota]').count()==0
  t=await page.evaluate("DebugProvjere.tekst()");assert '[ok] Dodir na kartu i dugmad' in t
  assert not err,err;await br.close();print('debug-provjere OK')
asyncio.run(main())
