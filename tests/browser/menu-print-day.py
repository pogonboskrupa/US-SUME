"""Stvarni HTML/CSS i funkcije Menija/štampe, sa lokalnim lažnim projektom."""
import asyncio, json, mimetypes, os, re
from pathlib import Path
from playwright.async_api import async_playwright
from _izvor import izvor  # index.html + izdvojeni fajlovi na izvornom mjestu

ROOT = Path(__file__).resolve().parents[2]
SOURCE = izvor()
OUT = ROOT / 'outputs/ui-preview'
VERSION = re.search(r"const APP_VER = '([^']+)'", SOURCE)[1]

def function(name):
    match = re.search(r'(?:async )?function ' + name + r'\(', SOURCE)
    assert match, name
    start = match.start()
    depth = 0
    for i in range(SOURCE.index('{', start), len(SOURCE)):
        depth += SOURCE[i] == '{'
        depth -= SOURCE[i] == '}'
        if depth == 0:
            return SOURCE[start:i+1]
    raise ValueError(name)

menu_start = SOURCE.index('<div id="menu-dropdown"')
menu = SOURCE[menu_start:SOURCE.index('<!-- ─── STIL LINIJA MODAL', menu_start)]
action_start = SOURCE.index('<div id="action-bar">')
action = SOURCE[action_start:SOURCE.index('<!--', SOURCE.index('\n</div>\n', action_start)+10)]
tab_start = SOURCE.index('<div id="tab-bar">')
tabs = SOURCE[tab_start:SOURCE.index('<div id="offline-import-status"', tab_start)]
sprite_start = SOURCE.rfind('<svg', 0, SOURCE.index('<symbol id="ic-zatvori"'))
sprite = SOURCE[sprite_start:SOURCE.index('</svg>', sprite_start)+6]
styles = '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', SOURCE[:SOURCE.index('</head>')], re.S))
styles += '\n' + (ROOT / 'static/css/field-design.css').read_text()
print_start = SOURCE.index('const _STP_FORMATI =')
print_js = SOURCE[print_start:SOURCE.index("map.on('moveend zoomend'", print_start)]
javascript = 'const APP_VER='+json.dumps(VERSION)+';'+'''
 let sbUser={id:'A'},sbProfile={id:'A',ime:'Emina',prezime:'Projektant',sumarija:'Šumarija Bos.Krupa'};
let _aktivniProjektId='P',_activeTab='karta',vlake=[],_projekti=[{id:'P',odjel:'105',gj:'Gornja Una'}];
const switchTab=(t)=>{_activeTab=t;document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active',(b.getAttribute('onclick')||'').includes("switchTab('"+t+"')")));};
const isVodeci=()=>false,isAdmin=()=>!!sbProfile?.is_admin,isSpdField=()=>false,getOdjelBounds=()=>null,showToast=()=>{};
const map={options:{zoomSnap:1},center:{lat:44.9,lng:16},zoom:13,getCenter(){return this.center;},getZoom(){return this.zoom;},setView(c,z){this.center=c;this.zoom=z;},invalidateSize(){}};
''' + '\n'.join(function(n) for n in ['_escHtml','_niceScaleLen','_fmtScaleLen','_nalogInicijali','_menuRacunBroj','_menuSekKljuc','_menuSekSklopljena','_menuSekPostavi','_menuSekPrimijeni','_menuSek','_menuSekRacun','_menuNorm','_menuTrazi','_menuIdentityRender','toggleMenuDropdown','closeMenuDropdown']) + '\n' + print_js
javascript += '\n' + (ROOT / 'static/js/field-design.js').read_text()
pm_start=SOURCE.index('<div id="pm-modal"')
pm_html=SOURCE[pm_start:SOURCE.index('<!-- ─── IZVJEŠTAJI',pm_start)]
pm_code=SOURCE[SOURCE.index('let _pmDetailId ='):SOURCE.index('function _isManualVlaka(')]
javascript += "\nconst kolegeMap={B:{ime:'Amir Kolega'}};let dnevniLog=[],serverRows=[];const _OL={VLAKE:'vlake',load:()=>serverRows,loadQueue:()=>[]};const _kvcLoad=()=>[];const _mrezaProbaj=()=>false;const _enrichVlakeElevation=async()=>{};"
javascript += '\n'+'\n'.join(function(n) for n in ['_distToRoad','_duzDoSpoja','_distToMainRoad','_vlDoLagera','_lag2','_lagTxt','_lagPtNovo','dst','calcL','calcElev','fmtL','fmtHa','fmtDate','fmtDateShort','_esc','_projektTimIds','_projektIme','_logEntryMatchesProject','_pmOpenDetail','_pmBuildDetail','_vlSpoji','_vlakeStablo','_vlakeStatsSecsHtml','_pmTime','_radPoDanima'])+'\n'+pm_code
javascript += '\n'+(ROOT/'static/js/server-panel.js').read_text()
fixture = '<!DOCTYPE html><html lang="bs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color"><style>' + styles + '''
#tab-bar{position:fixed;left:0;right:0;top:0;z-index:900}
#wrapper{position:fixed;inset:0}#main{position:absolute;inset:60px 0 65px}#map{position:absolute;inset:0;background:repeating-linear-gradient(30deg,#dce9d5 0 35px,#e9f1e4 36px 70px)}
</style></head><body>''' + sprite + '<div id="wrapper">' + tabs + '''<div id="main"><div id="map">
<div id="print-naslov" class="stp-el"></div><div id="print-legend" class="stp-el"></div>
<div id="print-scalebar" class="stp-el"><div id="psb-mj"></div><div id="psb-bar"></div><span id="psb-mid"></span><span id="psb-full"></span></div>
</div></div>''' + action + '</div>' + menu + pm_html + '<div id="stampa-kontrole"></div><script>' + javascript + '</script></body></html>'

async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, **({'executable_path':os.environ['UI_CHROMIUM']} if os.environ.get('UI_CHROMIUM') else {}))
        page = await browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        async def route(r):
            path = r.request.url.split('ui.test',1)[-1].split('?',1)[0]
            if path == '/':
                await r.fulfill(content_type='text/html', body=fixture)
            elif path == '/icon-192.png':
                await r.fulfill(content_type='image/png', body=(ROOT/'icon-192.png').read_bytes())
            elif path == '/forwarder.svg':
                await r.fulfill(content_type='image/svg+xml', body=(ROOT/'forwarder.svg').read_bytes())
            else:
                await r.fulfill(status=404, body='fixture only')
        await page.route('**/*', route)
        await page.goto('https://ui.test/')
        for theme in ['day','dark']:
            await page.evaluate('(theme)=>{localStorage.setItem("tvlake_field_theme_v1",theme);document.documentElement.dataset.fieldTheme=theme}',theme)
            for width,height in [(320,568),(390,650),(768,800),(568,320)]:
                await page.set_viewport_size({'width':width,'height':height})
                await page.evaluate('closeMenuDropdown()')
                await page.click('#menu-btn')
                await page.wait_for_timeout(450)
                await page.wait_for_function('document.querySelector(".mdrop-brand img").complete')
                assert await page.locator('#menu-user-label').inner_text() == 'Emina Projektant'
                assert await page.locator('#menu-app-ver').inner_text() == 'Verzija '+VERSION
                assert await page.locator('.mdrop-brand b').inner_text() == 'DENDRO MAP'
                assert await page.locator('#menu-user-role').inner_text() == 'Projektant · Šumarija Bos.Krupa'
                assert await page.locator('.mdrop-brand img').evaluate('(e)=>e.naturalWidth') == 192
                dims = await page.evaluate('''()=>{const m=document.querySelector('#menu-dropdown'),f=document.querySelector('.mdrop-footer'),s=document.querySelector('.mdrop-scroll');const b=m.getBoundingClientRect(),fb=f.getBoundingClientRect();return {left:b.left,right:b.right,bottom:b.bottom,footerTop:fb.top,scroll:s.clientHeight,top:s.scrollTop,width:m.clientWidth,content:m.scrollWidth};}''')
                assert dims['left']>=0 and dims['right']<=width and dims['bottom']<=height, dims
                assert dims['top']==0 and dims['scroll']>40 and dims['content']<=dims['width'], dims
                await page.screenshot(path=str(OUT/f'menu-{theme}-{width}-{height}.png'))
                bottom = await page.evaluate('''()=>{const s=document.querySelector('.mdrop-scroll');s.scrollTop=s.scrollHeight;const f=document.querySelector('.mdrop-footer').getBoundingClientRect(),b=s.getBoundingClientRect();return {top:s.scrollTop,footerTop:f.top,footerBottom:f.bottom,scrollBottom:b.bottom};}''')
                assert bottom['top']>0 and abs(dims['footerTop']-bottom['footerTop']-bottom['top'])<2, (dims,bottom)
                assert bottom['footerBottom']<=bottom['scrollBottom']+1 and bottom['footerTop']>=0, bottom
                await page.screenshot(path=str(OUT/f'menu-bottom-{theme}-{width}-{height}.png'))
                await page.evaluate('closeMenuDropdown()')
                await page.click('#vlake-tab-btn')
                # Postojeći prijelaz pozadine ikone traje 180 ms; provjeri završno stanje.
                await page.wait_for_function('getComputedStyle(document.querySelector("#vlake-tab-btn .tbi")).backgroundColor === "rgb(22, 101, 52)"')
                assert await page.evaluate('_activeTab') == 'vlake'
                assert await page.locator('#vlake-tab-btn').evaluate('(e)=>e.classList.contains("active")')
                nav = await page.locator('#vlake-tab-btn').evaluate('(e)=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,icon:getComputedStyle(e.querySelector(".tbi")).color,bg:getComputedStyle(e.querySelector(".tbi")).backgroundColor}}')
                assert nav['left']>=0 and nav['right']<=width and nav['height']>=48, nav
                assert nav['icon']=='rgb(255, 255, 255)' and nav['bg']=='rgb(22, 101, 52)', nav
                await page.screenshot(path=str(OUT/f'vlake-button-{theme}-{width}-{height}.png'))
                await page.evaluate("switchTab('karta')")
                if theme=='day':
                    colors=await page.evaluate('''()=>['ab-loc','ab-izmjeri'].map(id=>getComputedStyle(document.getElementById(id)).color)''')
                    assert colors==['rgb(16, 32, 51)','rgb(16, 32, 51)'],colors
        await page.evaluate("""()=>{_projekti=Array.from({length:18},(_,i)=>({id:i?'P'+i:'P',odjel:i?String(200+i):'105',gj:i%3===0?'Gornja Una':'Grmeč',datum:'2026-10-02',povrsina:42.5,korisnik_id:i%2?'B':'A',clanovi:[{korisnik_id:'A'}]}));serverRows=_projekti.flatMap(p=>[0,1,2].map((k)=>({id:p.id+'-'+k,nm:k===2?'T1 - krak 1':'T'+(k+1),br:k+1,kr:k===2?1:0,projekt_id:p.id,korisnik_id:k?'B':'A',projektant_ime:k?'Amir Kolega':'Emina Projektant',pts:[{la:44.9,lo:16,al:300},{la:44.903,lo:16,al:340}]})));} """)
        for theme in ['day','dark']:
            await page.evaluate('(t)=>document.documentElement.dataset.fieldTheme=t',theme)
            for width,height in [(320,568),(390,800),(768,900),(568,320)]:
                await page.set_viewport_size({'width':width,'height':height})
                await page.evaluate('showProjectManagement()')
                assert await page.locator('button.pm-card').count()==18
                dims=await page.locator('#pm-box').evaluate('(e)=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom,width:e.clientWidth,content:e.scrollWidth}}')
                assert dims['left']>=0 and dims['right']<=width and dims['bottom']<=height and dims['content']<=dims['width'],dims
                await page.screenshot(path=str(OUT/f'projects-{theme}-{width}-{height}.png'))
                await page.select_option('#pm-filter','active')
                assert await page.locator('button.pm-card').count()==1
                await page.locator('button.pm-card').click()
                await page.wait_for_selector('.pm-detail-hero')
                assert 'Odjel 105' in await page.locator('.pm-detail-hero').inner_text()
                assert 'Amir Kolega' in await page.locator('#pm-detail-body').inner_text()
                assert '3 vlaka i krakova' in await page.locator('.pm-hero-length').inner_text()
                assert await page.locator('.pm-table-scroll').count()>=2
                overflow=await page.locator('#pm-body').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
                assert overflow
                await page.screenshot(path=str(OUT/f'project-detail-{theme}-{width}-{height}.png'))
                await page.click('#pm-back-btn')
                await page.select_option('#pm-filter','shared')
                await page.fill('#pm-search','Amir')
                assert await page.locator('button.pm-card').count()==9
                await page.fill('#pm-search','nepostojeći')
                assert await page.locator('button.pm-card').count()==0
                assert 'Nema projekata' in await page.locator('#pm-list-inner').inner_text()
                await page.evaluate('closeProjectManagement()')
        await page.set_viewport_size({'width':390,'height':800})
        await page.evaluate('document.documentElement.dataset.fieldTheme="day";stampaOtvori();_stpUredi()')
        await page.locator('textarea').nth(0).fill('Plan vlaka 2026\nOpis radilišta <test>')
        await page.locator('textarea').nth(1).fill('Zajednička mreža\nSve dužine su u metrima.')
        await page.evaluate("_stpLegStavka('vlaka',true);_stpLegNaziv('vlaka','Projektovana traktorska vlaka')")
        assert 'Šumarija Bos.Krupa' not in await page.locator('#print-naslov').inner_text()
        assert 'Opis radilišta <test>' in await page.locator('#print-naslov').inner_text()
        assert await page.locator('#print-naslov test').count()==0
        assert 'Projektovana traktorska vlaka' in await page.locator('#print-legend').inner_text()
        before=await page.evaluate('({w:document.querySelector("#map").style.width,h:document.querySelector("#map").style.height,m:_stp.mjerilo})')
        await page.evaluate('_stpPregled()')
        assert await page.locator('textarea').count()==0
        after=await page.evaluate('({w:document.querySelector("#map").style.width,h:document.querySelector("#map").style.height,m:_stp.mjerilo})')
        assert before==after
        await page.screenshot(path=str(OUT/'print-preview-day.png'))
        await page.emulate_media(media='print')
        assert not await page.locator('#stampa-kontrole').is_visible()
        assert await page.locator('#print-naslov').is_visible()
        assert await page.locator('#map').evaluate('(e)=>getComputedStyle(e).transform')=='none'
        await page.pdf(path=str(OUT/'karta-provjera.pdf'),width='297mm',height='210mm',print_background=True)
        assert not errors,errors
        await browser.close()
    print('OK: Meni, projekti/detalji 8 veličina/tema, filteri, identitet na kraju skrola, Dnevni kontrast, opisi i print/PDF')

asyncio.run(main())
