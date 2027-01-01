"""v5.7.6: filter Riješiti (slab GPS, bez lagera, čeka slanje) i bedž kvaliteta GPS-a."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Lista'}})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema, sirina in (('dark', 360), ('day', 390)):
            ctx = await b.new_context(service_workers='block', viewport={'width': sirina, 'height': 740}, has_touch=True)
            async def route(r):
                u = r.request.url
                if not u.startswith('http://vl.test/'): await r.abort(); return
                f = ROOT / (u.split('vl.test/', 1)[1].split('?', 1)[0] or 'index.html')
                if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
                else: await r.fulfill(status=404, body='')
            await ctx.route('**/*', route)
            await ctx.route_web_socket('**/*', lambda ws: ws.close())
            seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_field_theme_v1','{tema}');"
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');" + seed + "}")
            page = await ctx.new_page(); err = []
            page.on('pageerror', lambda e: err.append(str(e)))
            await page.goto('http://vl.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""() => {
              // Pokretanje neposlane vlake samo vraća u red za slanje; ovdje se gleda samo spisak.
              sbFlushVlaka = async () => {}; localStorage.removeItem(_OL.QUEUE);
              _projekti = [{id:'P1', odjel:'12', gj:'GJ Test', povrsina:40}]; _aktivniProjektId = 'P1';
              const mk = (nm, kr, ac, lager) => {
                const pts = []; for (let i = 0; i < 20; i++) pts.push({la:44.9 + i*0.00005, lo:16.1, al:800 + i, ac});
                return {nm, kr, color:'#22c55e', pts, projektId:'P1', lager, sbId:null, strana:null, naPutu:false};
              };
              vlake.length = 0;
              vlake.push(mk('T1', 0, 4, 'L1'), mk('T2', 0, 18, ''), mk('T2.1', 1, 4, ''), mk('T3', 0, 5, ''));
              switchTab('vlake'); rndList(); }""")
            await page.locator('#vl-filteri').wait_for(state='visible')
            txt = await page.locator('#vl-filteri').inner_text()
            assert 'Riješiti 4' in txt, txt   # nijedna nije na serveru
            assert await page.locator('#vl .vrow').count() == 4
            assert await page.locator('#vl .vcard-sub', has_text='slab GPS').count() == 1
            # Spisak se dopuni usred dodira (visine, slanje): dugme mora ostati isto, inače se dodir izgubi
            await page.locator('#vl-filteri .vlf', has_text='Riješiti').hover(); await page.mouse.down()
            await page.evaluate("() => { vlake.forEach((v, i) => v.sbId = 's' + i); rndList(); }")
            await page.mouse.up(); assert await page.evaluate("_vlFilter") == 'rijesi', 'dodir izgubljen dok se spisak dopunjavao'; await page.evaluate("_vlFilterSet('sve')")
            await page.locator('#vl-filteri .vlf', has_text='Riješiti').click()
            await page.wait_for_function("_vlFilter==='rijesi'&&document.querySelectorAll('#vl .vrow').length===2", timeout=8000)
            names = await page.evaluate("() => [...document.querySelectorAll('#vl .vrow .vcard-name')].map(e=>e.textContent)")
            assert names == ['T2', 'T3'], names   # T2 slab GPS i bez lagera, T3 bez lagera; krak T2.1 nije na putu pa nema lager
            # stvarni indeks u vlake[] ostaje na redu
            vi = await page.evaluate("() => [...document.querySelectorAll('#vl .vrow')].map(r => vlake[+r.dataset.vi].nm).sort()")
            assert vi == ['T2', 'T3'], vi
            await page.locator('#vl-filteri .vlf', has_text='Sve').click()
            assert await page.locator('#vl .vrow').count() == 4
            # mete >= 44 px, bez horizontalnog skrola
            for h in await page.locator('#vl-filteri .vlf').all():
                bb = await h.bounding_box(); assert bb['height'] >= 43.5, bb
            sk = await page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
            assert sk, 'horizontalni skrol'
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK filteri liste vlaka + bedz kvaliteta')
asyncio.run(main())
