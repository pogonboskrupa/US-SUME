"""v5.2.0: iskačuća poruka sa crvenim X (noć/dan, 360 px) + dugme slanja u prozoru opisa slike."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Popup'}})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema in ('dark', 'day'):
            ctx = await b.new_context(service_workers='block', viewport={'width': 360, 'height': 740})
            async def route(r):
                u = r.request.url
                if not u.startswith('http://pp.test/'): await r.abort(); return
                f = ROOT / (u.split('pp.test/', 1)[1].split('?', 1)[0] or 'index.html')
                if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
                else: await r.fulfill(status=404, body='')
            await ctx.route('**/*', route)
            await ctx.route_web_socket('**/*', lambda ws: ws.close())
            seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_field_theme_v1','{tema}');"
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');" + seed + "}")
            page = await ctx.new_page(); err = []
            page.on('pageerror', lambda e: err.append(str(e)))
            await page.goto('http://pp.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""(uid) => { const l=[{id:'m1',vrsta:'kml',naziv:'✉ Stižem',poruka:'Stižem za 10 min',od:'k1',odIme:'Ana Anić',t:Date.now(),kb:1,vidjeno:false}];
              localStorage.setItem('tvlake_primljeni_v1:'+uid, JSON.stringify(l)); _primljeniObavijesti(l); }""", UID)
            x = page.locator('#por-pop-box .por-pop-x')
            await x.wait_for()
            bb = await x.bounding_box(); assert bb['width'] >= 40 and bb['height'] >= 40, bb
            assert bb['x'] + bb['width'] <= 360, 'X unutar ekrana'
            boja = await x.evaluate('e=>getComputedStyle(e).color')
            assert boja in (('rgb(248, 113, 113)',) if tema == 'dark' else ('rgb(185, 28, 28)',)), (tema, boja)
            await x.click()
            assert await page.locator('#por-pop-box').count() == 0, 'X uklanja karticu'
            nep = await page.evaluate("(u) => JSON.parse(localStorage.getItem('tvlake_primljeni_v1:' + u) || '[]')", UID)
            assert nep and not nep[0].get('vidjeno'), 'poruka ostaje nepročitana'
            await page.evaluate("() => { _fotoOpisPitaj(123); }")
            pos = page.locator('#fop-bg .fop-pos'); await pos.wait_for()
            pb = await pos.bounding_box(); assert pb['height'] >= 44 and pb['x'] + pb['width'] <= 360, pb
            sw = await page.evaluate('document.documentElement.scrollWidth'); assert sw <= 360, sw
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK primljeni popup + slanje slike (noć/dan, 360 px)')
asyncio.run(main())
