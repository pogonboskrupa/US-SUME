"""Meni kao mreža pločica (v5.7.2): stvarni markup, CSS (field-design + navigation-design) i ikone.

Provjerava: nema horizontalnog skrola, pločice >= 44 px, nema rupa u mreži za običnog korisnika,
uloge (admin stavke samo adminu), bedževi u uglu, Dnevni mod prekidač, ukupna visina sadržaja.
"""
import asyncio, json, os, re
from pathlib import Path
from playwright.async_api import async_playwright
from _izvor import izvor

ROOT = Path(__file__).resolve().parents[2]
SOURCE = izvor()
OUT = ROOT / 'outputs/ui-preview'
VERSION = re.search(r"const APP_VER = '([^']+)'", SOURCE)[1]


def function(name):
    m = re.search(r'(?:async )?function ' + name + r'\(', SOURCE)
    assert m, name
    depth = 0
    for i in range(SOURCE.index('{', m.start()), len(SOURCE)):
        depth += SOURCE[i] == '{'
        depth -= SOURCE[i] == '}'
        if depth == 0:
            return SOURCE[m.start():i + 1]


menu_start = SOURCE.index('<div id="menu-dropdown"')
menu = SOURCE[menu_start:SOURCE.index('<div id="nalog-modal"', menu_start)]
sprite_start = SOURCE.rfind('<svg', 0, SOURCE.index('<symbol id="ic-zatvori"'))
sprite = SOURCE[sprite_start:SOURCE.index('</svg>', sprite_start) + 6]
styles = '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', SOURCE[:SOURCE.index('</head>')], re.S))
for css in ['field-design.css', 'navigation-design.css', 'terrain-workspace.css', 'spd-profile.css']:
    styles += '\n' + (ROOT / 'static/css' / css).read_text()
js = 'const APP_VER=' + json.dumps(VERSION) + ''';
let sbUser={id:'A'},sbProfile={id:'A',ime:'Emina',prezime:'Projektant',sumarija:'Šumarija Bos.Krupa'};
const isVodeci=()=>false,isSpdField=()=>false,showToast=()=>{};
''' + '\n'.join(function(n) for n in ['_nalogInicijali', '_menuRacunBroj','_menuSekKljuc','_menuSekSklopljena','_menuSekPostavi','_menuSekPrimijeni','_menuSek','_menuSekRacun','_menuNorm','_menuTrazi', '_menuIdentityRender', 'toggleMenuDropdown', 'closeMenuDropdown'])
js += '\n' + (ROOT / 'static/js/field-design.js').read_text()
fixture = ('<!DOCTYPE html><html lang="bs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'
           + styles + '#menu-btn{position:fixed;right:8px;top:4px}</style></head><body>' + sprite
           + '<button id="menu-btn" onclick="toggleMenuDropdown(event)">Meni</button>' + menu + '<script>' + js + '</script></body></html>')

ADMIN = ['menu-admin-item', 'menu-gj-item', 'menu-debug-item', 'mdrop-izvjestaji']


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, **({'executable_path': os.environ['UI_CHROMIUM']} if os.environ.get('UI_CHROMIUM') else {}))
        page = await browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))

        async def route(r):
            path = r.request.url.split('ui.test', 1)[-1].split('?', 1)[0].split('#', 1)[0]
            if path == '/':
                await r.fulfill(content_type='text/html', body=fixture)
            elif path == '/static/icons/navigation.svg':
                await r.fulfill(content_type='image/svg+xml', body=(ROOT / 'static/icons/navigation.svg').read_bytes())
            elif path == '/icon-192.png':
                await r.fulfill(content_type='image/png', body=(ROOT / 'icon-192.png').read_bytes())
            else:
                await r.fulfill(status=404, body='')
        await page.route('**/*', route)
        await page.goto('https://ui.test/')
        # Obični korisnik: admin stavke skrivene (kao što ih ostavlja _primijeniUlogeUI), Dijagnostika vidljiva.
        await page.evaluate("()=>{document.getElementById('menu-dijag-item').style.display='';document.getElementById('menu-school-report').hidden=true;}")
        # Karte i slojevi prvi, zatim Rad na terenu; Učitaj kartu istaknuta bojom (izričit zahtjev)
        assert await page.evaluate("()=>[...document.querySelectorAll('#menu-dropdown .mdrop-sections>[data-sek]')].slice(0,2).map(e=>e.dataset.sek).join()") == 'karte,teren'
        assert await page.evaluate("()=>{const [a,b]=document.querySelectorAll('.mdrop-sek-karte .mdrop-item');return a.id==='menu-ucitaj-kartu'&&getComputedStyle(a).backgroundColor==='rgb(3, 105, 161)'&&getComputedStyle(b).backgroundColor!=='rgb(3, 105, 161)'}")
        for theme in ['dark', 'day']:
            for w, h in [(360, 740), (390, 800), (768, 900)]:
                await page.set_viewport_size({'width': w, 'height': h})
                await page.evaluate('(t)=>{document.documentElement.dataset.fieldTheme=t;closeMenuDropdown()}', theme)
                await page.locator('#menu-btn').click()
                await page.locator('#menu-dropdown').wait_for(state='visible')
                r = await page.evaluate('''()=>{
                  const m=document.getElementById('menu-dropdown'),s=m.querySelector('.mdrop-scroll');
                  const vis=e=>e.offsetParent!==null&&getComputedStyle(e).display!=='none';
                  const tiles=[...m.querySelectorAll('.mdrop-item')].filter(vis);
                  const mala=tiles.filter(t=>t.getBoundingClientRect().height<44).map(t=>t.id||t.textContent.trim());
                  // Rupe: broj vidljivih pločica po sekciji (bez široke) mora biti djeljiv brojem kolona.
                  const rupe=[...m.querySelectorAll('.mdrop-sections > section')].map(sec=>{
                    const n=[...sec.querySelectorAll(':scope > .mdrop-item')].filter(vis).filter(t=>!t.classList.contains('mdrop-siroka')).length;
                    const k=getComputedStyle(sec).gridTemplateColumns.split(' ').length;return n%k?sec.className+':'+n+'/'+k:null}).filter(Boolean);
                  const odsjeceno=tiles.filter(t=>{const l=t.querySelector('.mdrop-lbl');return l&&l.scrollWidth>l.clientWidth+1}).map(t=>t.textContent.trim());
                  const b=document.querySelector('#mdrop-server-cnt');
                  return {hscroll:s.scrollWidth>s.clientWidth+1,mala,rupe,odsjeceno,visina:s.scrollHeight,
                          admin:['menu-admin-item','menu-gj-item','menu-debug-item','mdrop-izvjestaji'].filter(id=>vis(document.getElementById(id)))}}''')
                assert not r['hscroll'], (theme, w, r)
                assert not r['mala'], (theme, w, r['mala'])
                assert not r['rupe'], (theme, w, r['rupe'])
                assert not r['odsjeceno'], (theme, w, r['odsjeceno'])
                assert not r['admin'], (theme, w, r['admin'])
                if w == 390:
                    print(theme, 'visina sadržaja Menija', r['visina'], 'px')
                    assert r['visina'] < 1400, r['visina']
                await page.screenshot(path=str(OUT / f'meni-mreza-{theme}-{w}.png'), full_page=False)
        # Bedž servera stoji u gornjem desnom uglu pločice.
        await page.evaluate("()=>{const c=document.getElementById('mdrop-server-cnt');c.style.display='';c.firstElementChild.textContent='12'}")
        b = await page.evaluate("()=>{const t=document.getElementById('mdrop-server').getBoundingClientRect(),c=document.getElementById('mdrop-server-cnt').getBoundingClientRect();return {dx:t.right-c.right,dy:c.top-t.top}}")
        assert 0 <= b['dx'] <= 12 and 0 <= b['dy'] <= 12, b
        # Admin: stavke se pojavljuju (JS stavlja display '' ) i "Račun i pomoć" broji ih.
        await page.evaluate("()=>{for(const id of %s)document.getElementById(id).style.display='';document.getElementById('menu-dijag-item').style.display='none';_menuRacunBroj()}" % json.dumps(ADMIN[:3]))
        await page.evaluate("()=>{document.getElementById('menu-racun').open=false}")
        await page.locator('#menu-racun > summary').click()
        assert await page.evaluate("document.getElementById('menu-racun').open")
        n = await page.locator('#menu-racun-n').inner_text()
        assert n == '6 stavki', n
        assert await page.locator('#menu-admin-item').evaluate("e=>getComputedStyle(e).flexDirection") == 'column'
        # Dnevni mod: prekidač mijenja aria-pressed, ikona ostaje dm-sun.
        await page.locator('#field-theme-toggle').click()
        assert await page.locator('#field-theme-toggle').get_attribute('aria-pressed') in ('true', 'false')
        assert await page.locator('#field-theme-toggle svg use').get_attribute('href') == 'static/icons/navigation.svg#dm-sun'
        assert await page.locator('#field-theme-toggle .mdrop-sw').count() == 1
        # Pretraga (v5.7.3): "mjer" ostavlja Mjerenja, nepostojeća riječ daje poruku, zatvaranje briše pretragu.
        await page.evaluate("()=>{closeMenuDropdown()}");await page.locator('#menu-btn').click();await page.wait_for_timeout(450)
        await page.locator('#menu-trazi').fill('mjer')
        vid = await page.evaluate("()=>[...document.querySelectorAll('#menu-dropdown .mdrop-item')].filter(b=>b.offsetParent!==null).map(b=>b.textContent.trim())")
        assert any('Mjerenja' in v for v in vid) and not any('Učitaj kartu' in v for v in vid), vid
        await page.locator('#menu-trazi').fill('stampa')
        vid = await page.evaluate("()=>[...document.querySelectorAll('#menu-dropdown .mdrop-item')].filter(b=>b.offsetParent!==null).map(b=>b.textContent.trim())")
        assert vid == ['Print / štampa'], vid
        await page.locator('#menu-trazi').fill('xyzqw')
        assert await page.locator('#menu-trazi-nema').is_visible()
        await page.evaluate("()=>closeMenuDropdown()")
        assert await page.locator('#menu-trazi').input_value() == ''
        # Sklapanje: dodir na zaglavlje sklapa sekciju i to se pamti; prekidač Dnevnog moda ne sklapa Izgled.
        await page.locator('#menu-btn').click();await page.wait_for_timeout(450)
        await page.locator('.mdrop-sek-karte > .mdrop-hdr').click()
        assert not await page.locator('#menu-installed-maps').is_visible()
        assert await page.evaluate("localStorage.getItem('tvlake_menu_sek_karte')") == '1'
        await page.evaluate("()=>closeMenuDropdown()");await page.locator('#menu-btn').click();await page.wait_for_timeout(450)
        assert not await page.locator('#menu-installed-maps').is_visible()
        await page.locator('#menu-trazi').fill('instalirane')
        assert await page.locator('#menu-installed-maps').is_visible(), 'pretraga otvara sklopljenu sekciju'
        await page.locator('#menu-trazi').fill('')
        assert not await page.locator('#menu-installed-maps').is_visible(), 'prazna pretraga vraća sklopljeno'
        await page.locator('#field-theme-toggle').click()
        assert await page.locator('.mdrop-sek-izg .mdrop-item').first.is_visible()
        await page.locator('.mdrop-sek-karte > .mdrop-hdr').press('Enter')
        assert await page.locator('#menu-installed-maps').is_visible()
        assert not errors, errors
        await browser.close()
    print('OK Meni: mreža pločica')

asyncio.run(main())
