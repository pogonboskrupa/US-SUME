"""Album slika preko cijelog ekrana (v5.6.4): swipe i strelice listaju, uvećana slika se samo pomjera."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Album'}})
OUT = os.environ.get('UI_OUT')
PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        ctx = await browser.new_context(service_workers='block', viewport={'width': 360, 'height': 740}, has_touch=True)

        async def route(r):
            url = r.request.url
            if not url.startswith('http://fal.test/'):
                await r.abort(); return
            f = ROOT / (url.split('fal.test/', 1)[1].split('?', 1)[0] or 'index.html')
            if f.is_file():
                await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
            else:
                await r.fulfill(status=404, body='')
        await ctx.route('**/*', route)
        await ctx.route_web_socket('**/*', lambda ws: ws.close())
        seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');"
        await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
        await ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + seed + "}")
        page = await ctx.new_page()
        greske = []
        page.on('pageerror', lambda e: greske.append(str(e)))
        await page.goto('http://fal.test/')
        await page.wait_for_function('window._startupTiming', timeout=60000)
        await page.evaluate("() => { window.PXB = (()=>{const c=document.createElement('canvas');c.width=300;c.height=400;c.getContext('2d').fillRect(0,0,300,400);return c.toDataURL('image/png');})(); }")
        PX2 = await page.evaluate('window.PXB')
        await page.evaluate("(px) => { [3000,1000,2000].forEach((ts,i)=>_locFotos.push({la:44,lo:16,ts,thumb:px,full:px,marker:null,opis:'Slika '+(i+1)})); openFotoFullscreen(1000,false); }", PX2)
        await page.wait_for_selector('#foto-fullscreen', state='visible')
        br = lambda: page.inner_text('#foto-fullscreen-brojac')
        opis = lambda: page.inner_text('#foto-fullscreen-opis')
        assert await br() == '1 / 3', await br()          # poredak po ts: 1000 je prva
        assert await opis() == 'Slika 2', await opis()
        assert await page.locator('#foto-fullscreen-prev').is_disabled()
        for sel in ('#foto-fullscreen-prev', '#foto-fullscreen-next'):
            b = await page.locator(sel).bounding_box()
            assert b['width'] >= 44 and b['height'] >= 44, (sel, b)
        await page.click('#foto-fullscreen-next')
        assert await br() == '2 / 3'
        cdp = await ctx.new_cdp_session(page)

        async def swipe(x0, x1, y=370):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': (x0 + x1) / 2, 'y': y}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x1, 'y': y}]})
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            await page.wait_for_timeout(150)
        r = await page.locator('#foto-fullscreen-img').bounding_box()
        cy = int(r['y'] + r['height'] / 2); cx = int(r['x'] + r['width'] / 2)
        await swipe(cx + 100, cx - 100, cy)                # ulijevo → sljedeća
        assert await br() == '3 / 3', await br()
        assert await page.locator('#foto-fullscreen-next').is_disabled()
        await swipe(cx - 100, cx + 100, cy)                # udesno → prethodna
        assert await br() == '2 / 3', await br()
        await page.evaluate("() => { _fz.s = 2.5; _fotoFullPrimijeni(); }")
        await swipe(cx + 100, cx - 100, cy)                # uvećana: samo pomjeranje
        assert await br() == '2 / 3', await br()
        await page.evaluate("() => _fotoFullReset()")
        await page.keyboard.press('ArrowLeft')
        assert await br() == '1 / 3'
        if OUT:
            await page.screenshot(path=os.path.join(OUT, 'foto-album.png'))
        await page.evaluate("() => closeFotoFullscreen()")
        await page.evaluate("(px) => { _locFotos.length = 0; _locFotos.push({la:44,lo:16,ts:5,thumb:px,full:px,marker:null,opis:''}); openFotoFullscreen(5,false); }", PX)
        assert await page.locator('#foto-fullscreen-next').is_hidden() and await page.locator('#foto-fullscreen-brojac').is_hidden()
        assert not greske, greske
        await browser.close()
    print('ok foto-album')

asyncio.run(main())
