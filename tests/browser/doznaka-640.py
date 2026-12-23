"""v6.4.0: tab Doznaka — snimanje i napredak na prvom ekranu, tabovi, lista odjela."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='uie')
SEED = """()=>{const me=sbUser.id,poly={type:'Polygon',coordinates:[[[16,44.9],[16.006,44.9],[16.0065,44.9045],[16.0005,44.905],[16,44.9]]]};
_dozOdjeli=['active','active','paused','completed'].map((status,i)=>({id:'d'+i,name:'GJ · '+(105+i),status,created_by:me,known_area_ha:20,created_at:'2026-12-01',boundary_geojson:i?null:poly}));
const tr=(u,y)=>Array.from({length:200},(_,i)=>({project_id:'d0',user_id:u,latitude:44.901+y+Math.floor(i/40)*.00018,longitude:16.001+(i%40)*.000125,recorded_at:new Date(Date.now()-9e6+i*12000).toISOString(),accuracy:5}));
const L={m:[{user_id:me,role:'manager',_korisnik:{ime:'Emina'}},{user_id:'B',role:'member',_korisnik:{ime:'Amir',prezime:'Bajrić'}}],z:[{id:'m1',project_id:'d0',marking_type:'priority_felling',label:'Kamenjar',area_ha:1.2,created_at:'2026-12-04'}],t:[...tr(me,0),...tr('B',.0015)]};
_dozSubProject=()=>{};dozLoadOdjeli=async()=>dozRenderOdjeli();dozLoadLayers=async()=>{_dozMembers=L.m;_dozMarkings=L.z;_dozTracks=L.t;dozRenderMapLayers();dozRenderDetail();return true};
switchTab('doznaka');dozRenderOdjeli()}"""
async def main():
    async with async_playwright() as p:
        for w, tema in ((360, 'dark'), (320, 'day')):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': w, 'height': 760}); await ev("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
            await page.add_style_tag(content='#doznaka-panel *{font-family:"DejaVu Sans",Verdana,sans-serif!important}')
            await ev(SEED); await page.wait_for_timeout(400)
            assert '4 odjela' in await page.locator('#doz-lista-sub').inner_text() and not await page.locator('#doz-search').is_visible()
            assert await page.locator('.doz-odjel-card').count() == 4
            await page.locator('.doz-odjel-card').first.click(); await page.wait_for_timeout(500)
            # Glavni posao je na prvom ekranu (bio na ~700 px), a panel se u Radu ne skrola.
            y = await page.locator('#doz-gps-btn').evaluate('e=>e.getBoundingClientRect().bottom'); assert y < 420, y
            assert await ev("document.getElementById('doznaka-panel').scrollHeight") <= 710
            t = await page.locator('#doz-pregled').inner_text(); assert 'preostalo' in t and '%' in t, t
            e = await page.locator('#doz-ekipa').inner_text(); assert 'Ti' in e and 'Amir' in e and e.count(' ha') == 2, e
            vid = "[...document.querySelectorAll('#doz-panel-detail>[data-dt]')].filter(e=>e.offsetHeight).map(e=>e.dataset.dt).filter((x,i,a)=>a.indexOf(x)===i).join()"
            for ime, k in (('Zone', 'zone'), ('Vlake i stabla', 'vlake'), ('Više', 'vise'), ('Rad', 'rad')):
                await page.get_by_role('tab', name=ime, exact=True).click(); assert await ev(vid) == k, (ime, await ev(vid))
                losi = await ev("[...document.querySelectorAll('#doznaka-panel button')].filter(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.offsetHeight<36)).map(e=>e.textContent.trim()+' '+e.offsetHeight+' '+e.scrollWidth+'/'+e.clientWidth)")
                assert not losi, (w, ime, losi)
                assert await ev("(e=>e.scrollWidth<=e.clientWidth)(document.getElementById('doznaka-panel'))"), ime
            # Status ide u zaglavlje i u listu; pokrivenost se pamti za listu.
            await ev("()=>{_dozOdjeli[0].status='paused';_dozRenderStatusRow()}"); assert 'pauza' in await page.locator('#doz-detail-area').inner_text()
            await ev("()=>{_dozOdjeli[0].status='active';dozBackToList();dozRenderOdjeli()}")
            assert 'pokriveno' in await page.locator('.doz-odjel-card').first.inner_text()
            assert not err, err; await b.close()
    print('PASS: Doznaka — lista, napredak, snimanje na prvom ekranu, četiri taba')
if __name__ == '__main__': asyncio.run(main())
