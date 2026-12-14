"""v5.6.6: odjel i GJ u opisu fotografije + album samo iz istog odjela."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Popup'}})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema in ('dark',):
            ctx = await b.new_context(service_workers='block', viewport={'width': 360, 'height': 740}, has_touch=True)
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
            await page.evaluate("""() => {
              const c=document.createElement('canvas'); c.width=300; c.height=400; const im=c.toDataURL('image/png');
              [[1,'105','GJ Grmeč'],[2,'106','GJ Grmeč'],[3,'105','GJ Grmeč'],[4,'105','']].forEach(([j,o,g]) => _locFotos.push({la:44,lo:17,ts:1000+j,thumb:im,full:im,marker:null,shared:false,odjel:o,gj:g,opis:''})); }""")
            await page.evaluate("() => { openFotoFullscreen(1001, false); }")
            await page.wait_for_function("document.getElementById('foto-fullscreen').style.display==='flex'")
            bt = page.locator('#foto-fullscreen-odjel'); await bt.wait_for()
            assert '3 slika' in await bt.inner_text(), await bt.inner_text()
            assert 'odjel 105' in await page.locator('#foto-fullscreen-meta').inner_text()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='1 / 4'")
            await bt.click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='1 / 3'")
            await page.locator('#foto-fullscreen-next').click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-meta').textContent.includes('odjel 105') && document.getElementById('foto-fullscreen-brojac').textContent==='2 / 3'")
            await bt.click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='3 / 4'")
            await page.evaluate("() => closeFotoFullscreen()")
            # opis: izbor odjela i GJ
            await page.evaluate("() => { _fotoOpisPitaj(1002); }")
            await page.locator('#fop-odjel').wait_for()
            opts = await page.evaluate("() => [...document.querySelectorAll('#fop-odjeli option')].map(o=>o.value)")
            assert opts == ['105','106'], opts
            await page.fill('#fop-odjel', '107'); await page.fill('#fop-gj', 'GJ Test')
            await page.locator('#fop-bg .fop-sac').click()
            r = await page.evaluate("() => { const f=_locFotos.find(x=>x.ts===1002); return [f.odjel,f.gj]; }")
            assert r == ['107','GJ Test'], r
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK odjel/GJ fotografije + album po odjelu')
asyncio.run(main())
