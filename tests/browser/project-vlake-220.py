"""Stvarni Leaflet: boje vlastitih/koleginih vlaka, projekat, Snimi vlaku i upute."""
import asyncio,importlib.util,mimetypes,os,re
from pathlib import Path
from playwright.async_api import async_playwright
spec=importlib.util.spec_from_file_location('shared',Path(__file__).with_name('server-map-218.py'))
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);b=s.b
start=b.SOURCE.index('// Boje i stil prikaza po projektu')
code=b.SOURCE[start:b.SOURCE.index('function buildC()',start)]
code+='\n'.join(b.function(n) for n in ['_patchKolegaVlaka','togSnimVlaku','_brzoSnimanjeMoguce','_openLayerSheet','closeLayerSheet','_lsTab','_helpUloga','showHelp','closeHelp','helpTab','toggleHelpSec'])
APP_VERSION=re.search(r"const APP_VER = 'v([^']+)'",b.SOURCE).group(1)
code+="\nconst APP_VER='v"+APP_VERSION+"';"
code+='''
let pickerClicks=0,brzoStart=0;function dodiISnimi(){brzoStart++}function isSpdField(){return false}
const _openVlakaPicker=()=>{pickerClicks++},_schedKolegeFullSync=()=>{};
const _ovlState={},_wbOn=false,_instUpdateStats=()=>{},_lsRenderSqlite=()=>{},_activeLayerKey=()=>'',_lsRenderGranice=()=>{},_lsPrikazanoSync=()=>{},_lsRenderCache=()=>{},_lsRenderTem=()=>{};
function uiProjectShow(){document.querySelector('#fixture-project').style.display='block';}
window.fixtureReady=(async()=>{
 _OL.loadQueue=()=>[]; // izolovan projekat bez reda slanja iz osnovnog Server testa
 for(const nm of ['T10','T1.10','T1.2']){const poly=L.polyline([[44.9,16],[44.901,16.001]],{color:'#112233'}).addTo(map);vlake.push({nm,kr:nm.includes('.')?1:0,sbId:nm,projektId:'P',color:'#112233',pts:fixturePoints,poly});}
 await sbLoadKolegeVlake([...fixtureRows,{...fixtureRows[0],id:'rC',nm:'T2.1',kr:1}]);_rndBojaPresets();
 document.querySelector('#action-bar').style.display='flex';
 for(const e of document.querySelectorAll('#action-bar>button,#action-bar>div'))if(!['brec','btragovi','ab-loc-wrap'].includes(e.id))e.style.display='none';
 document.querySelector('#btragovi').style.display='flex';uiProjectShow();
})();
'''
colors=b.section('      <!-- BOJE VLAKA -->','      <!-- /BOJE VLAKA -->')+b.section('      <section class="sec proj-akt-only project-vlake"','      <details class="sec proj-akt-only workflow-group" id="project-reports"')
action=b.section('<div id="action-bar">','<!-- Trag quick meta panel')
help_html=b.section('<div id="help-modal"','<!-- M&T BOTTOM SHEET -->')
sheet=b.section('<div id="layer-sheet-bg"','<!-- Modal: učitaj KML') if '<!-- Modal: učitaj KML' in b.SOURCE else b.section('<div id="layer-sheet-bg"','<div id="layer-import-modal"')
markup='<div id="fixture-project" style="position:fixed;inset:12px 0 88px;overflow:auto;z-index:1800;background:var(--field-bg);padding:12px">'+colors+'</div>'+action+help_html+sheet
fixture=s.fixture.replace('</body>',markup+'<script>'+code+'</script></body>')
async def main():
 b.OUT.mkdir(parents=True,exist_ok=True)
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True,**({'executable_path':os.environ['UI_CHROMIUM']} if os.environ.get('UI_CHROMIUM') else {}))
  page=await browser.new_page(viewport={'width':390,'height':800});errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  async def route(r):
   if r.request.url=='https://ui.test/':await r.fulfill(content_type='text/html',body=fixture)
   elif r.request.url.startswith('https://ui.test/'):
    f=b.ROOT/r.request.url.split('ui.test/',1)[1].split('?',1)[0]
    if f.is_file():await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream',body=f.read_bytes())
    else:await r.fulfill(status=404,body='fixture')
   else:await r.abort()
  await page.route('**/*',route);await page.goto('https://ui.test/');await page.evaluate('fixtureReady');assert not errors,errors
  await page.evaluate("_bojaVlChange('#123456');_bojaKrChange('#654321')")
  assert await page.evaluate("vlake[0].poly.options.color==='#123456'&&vlake[1].poly.options.color==='#654321'&&kolegeVlakeMap['B::T2'].poly.options.color==='#123456'&&kolegeVlakeMap['B::T2.1'].poly.options.color==='#654321'")
  names=await page.evaluate('_projektVlakeRows().map(r=>r.nm)')
  assert names==['T1.2','T1.10','T2','T2.1','T10'],names
  assert 'Amir Kolega' in await page.locator('#project-vlake-list').inner_text()
  await page.evaluate("_patchKolegaVlaka({...fixtureRows[0],boja:'#ffffff',kr:0})")
  assert await page.evaluate("kolegeVlakeMap['B::T2'].poly.options.color==='#123456'")
  for theme in ['day','dark']:
   for w,h in [(320,568),(390,800),(568,320),(800,600)]:
    await page.set_viewport_size({'width':w,'height':h})
    await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t;uiProjectShow();document.querySelector('#fixture-project').scrollTop=0}",theme)
    await b.bounds(page,'#brec',w,h)
    if theme=='day':
     assert await page.locator('.project-colors>div:last-child>div>span').first.evaluate("e=>getComputedStyle(e).color")==await page.locator('#boja-project-context').evaluate("e=>getComputedStyle(e).color")
    assert await page.evaluate("document.querySelector('#fixture-project').scrollWidth<=document.querySelector('#fixture-project').clientWidth+1")
    await page.screenshot(path=str(b.OUT/f'project-colors-{theme}-{w}-{h}.png'))
    await page.locator('#fixture-project').evaluate('(e)=>e.scrollTop=e.scrollHeight')
    await page.screenshot(path=str(b.OUT/f'project-vlake-{theme}-{w}-{h}.png'))
    await page.evaluate('showHelp()');await page.locator('#help-pane-gen .help-sec-hdr:visible').first.click()
    await b.bounds(page,'#help-modal',w,h)
    await page.screenshot(path=str(b.OUT/f'help-{theme}-{w}-{h}.png'))
    if w==320:
     # Stvarne upute moraju biti čitljive i potpuno dostupne i bez mreže.
     for tab in ['gen','projektant','simboli']:
      await page.locator('.help-tab:visible').nth(['gen','projektant','simboli'].index(tab)).click()
      pane=page.locator('#help-pane-'+tab)
      assert await pane.is_visible()
      assert await page.locator('#help-body').evaluate('e=>e.scrollTop')==0
      if tab!='simboli':
       assert await pane.locator('.help-start .help-steps li').count()>=4
       assert await pane.locator('.help-start li').first.evaluate("e=>parseFloat(getComputedStyle(e).fontSize)")>=14
      for header in await pane.locator('.help-sec-hdr').all():
       if not await header.is_visible(): continue  # tuđi profil u uputama je sklonjen
       body=header.locator('xpath=following-sibling::*[1]')
       if not await body.is_visible():
        await header.focus();await page.keyboard.press('Enter')
       assert await body.is_visible()
       assert await header.get_attribute('aria-expanded')=='true'
      assert await page.locator('#help-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
      if tab in ['gen','projektant']:
       assert await pane.locator('svg[role=img]').count()>=3
       await page.locator('#help-body').evaluate('e=>e.scrollTop=0')
       await page.screenshot(path=str(b.OUT/f'help-249-{tab}-{theme}.png'))
      await page.locator('#help-body').evaluate('e=>e.scrollTop=e.scrollHeight')
      assert await pane.locator('.help-sec-hdr:visible').last.is_visible()
     await page.locator('.help-tab').first.click()
     assert await page.locator('#help-body').evaluate('e=>e.scrollTop')==0
     assert 'v'+APP_VERSION in await page.locator('#help-app-version').inner_text()
     for header in await page.locator('#help-modal .help-sec-hdr').all():
      # Sakriveni tabovi se ovdje vraćaju preko iste stvarne funkcije.
      if await header.get_attribute('aria-expanded')=='true':await header.evaluate('e=>toggleHelpSec(e)')

    await page.evaluate('closeHelp()')
    await page.evaluate("document.querySelector('#help-pane-gen .help-sec-body').classList.remove('open')")
  await page.set_viewport_size({'width':390,'height':800});await page.click('#brec');assert await page.evaluate('brzoStart')==1 and await page.evaluate('pickerClicks')==0
  await page.evaluate("document.querySelector('#fixture-project').style.display='none';_openLayerSheet();_lsTab('inst')")
  assert await page.locator('#ls-pane-inst').is_visible()
  assert not await page.locator('#ls-pane-karte').is_visible()
  await page.evaluate('closeLayerSheet()')
  await page.context.set_offline(True);await page.reload();await page.evaluate('fixtureReady')
  assert await page.evaluate("vlake[0].poly.options.color==='#123456'&&kolegeVlakeMap['B::T2'].poly.options.color==='#123456'")
  await page.evaluate("_aktivniProjektId='Q';_rndBojaPresets()")
  assert await page.evaluate('getBojaVlake()')=='#60a5fa'
  await page.evaluate("_aktivniProjektId='P';sbUser={id:'B'}")
  assert await page.evaluate('getBojaVlake()')=='#60a5fa'
  # Cijeli stvarni panel: redoslijed, sklopive radnje i prikaz na uskom telefonu.
  full_project=b.section('    <div id="proj-panel">','    </div><!-- /proj-panel -->')+'</div>'
  full_vlake=b.section('    <div id="panel">','    </div><!-- /panel -->')+'</div>'
  for theme in ['day','dark']:
   for w,h in [(320,568),(390,800),(568,320)]:
    await page.set_viewport_size({'width':w,'height':h})
    await page.evaluate("([markup,theme])=>{document.documentElement.dataset.fieldTheme=theme;const root=document.querySelector('#fixture-project');root.innerHTML=markup;root.style.display='block';root.scrollTop=0;const p=document.querySelector('#proj-panel');p.style.cssText='display:block;width:100%;height:auto;position:static;overflow:visible';document.querySelector('#projekti-list').textContent='Odjel 105 · Gornja Una';_rndBojaPresets()}",[full_project,theme])
    ids=await page.locator('#proj-panel>*').evaluate_all("es=>es.map(e=>e.id||e.className)")
    assert ids.index('project-routes')<ids.index('project-reports')<ids.index('project-export')
    assert not await page.locator('#proj-panel .project-colors,#proj-panel .project-arrows').count()
    assert 'Stil i boja vlaka' in b.section('<!-- STIL I BOJA VLAKA MODAL -->','<!-- /STIL I BOJA VLAKA MODAL -->')
    assert 'sec proj-akt-only project-polygon' not in ids
    assert not await page.locator('#project-reports').evaluate('e=>e.open')
    await page.screenshot(path=str(b.OUT/f'project-workflow-{theme}-{w}-{h}.png'))
    await page.locator('#project-reports>summary').click();assert await page.locator('#rekap-card').is_visible()
    assert await page.locator('#fixture-project').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    await page.evaluate("markup=>{const root=document.querySelector('#fixture-project');root.innerHTML=markup;root.scrollTop=0;const p=document.querySelector('#panel');p.style.cssText='display:block;width:100%;height:auto;position:static;overflow:visible'}",full_vlake)
    assert not await page.locator('#vlake-buffers').evaluate('e=>e.open')
    await page.locator('#vlake-buffers>summary').click();assert await page.locator('#buf-sel').is_visible()
    assert await page.locator('#refkarta-file').count()==0
    assert await page.locator('#fixture-project').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    await page.locator('#fixture-project').evaluate('e=>e.scrollTop=0');await page.screenshot(path=str(b.OUT/f'vlake-workflow-{theme}-{w}-{h}.png'))
  # Već ugrađene upute rade nakon isključivanja mreže, bez dodatnog zahtjeva.
  await page.context.set_offline(True)
  await page.evaluate('showHelp()')
  await page.locator('.help-tab:visible').nth(1).click()
  assert 'Snimi moj pojas' in await page.locator('#help-pane-projektant').inner_text()
  await page.locator('#help-pane-projektant .help-sec-hdr',has_text='Raspored ekipe').click()
  assert 'jedan iznad drugog' in await page.locator('#help-pane-projektant').inner_text()
  await page.get_by_role('button',name='Zatvori upute',exact=True).click()
  # Terenski profil: vidi O aplikaciji + Terenski profil + Simboli, ne vidi projektantski dio.
  await page.evaluate("window.isSpdField=()=>true;showHelp()")
  tabovi=await page.locator('.help-tab:visible').all_inner_texts()
  assert tabovi==['O aplikaciji','Terenski profil','Simboli'],tabovi
  await page.locator('.help-tab:visible').nth(1).click()
  assert await page.locator('#help-pane-teren').is_visible() and not await page.locator('#help-pane-projektant').is_visible()
  assert 'Moja lokacija' in await page.locator('#help-pane-teren').inner_text()
  assert await page.locator('#help-pane-teren svg[role=img]').count()>=3
  assert await page.locator('#help-body').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  await page.evaluate("closeHelp();delete window.isSpdField")
  assert not await page.locator('#help-modal').is_visible()
  assert not errors,errors
  await browser.close()
 print('OK: vlastite/kolegine boje, realtime, offline preferencije, numerički spisak, Snimi, instalirane karte i upute; 24 PNG')
if __name__=='__main__':asyncio.run(main())
