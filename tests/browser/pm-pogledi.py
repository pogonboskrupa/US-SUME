"""v5.7.8: Upravljanje projektima — izbor šumarije i pogledi liste."""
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
              sbProfile = Object.assign({}, sbProfile || {}, {is_admin:true, odobren:true});
              _pmNadzor = true; _pmSum = '';
              const dan = 86400000, sad = Date.now();
              const r = (id, sum, gj, datum, vl, d) => ({id, sumarija:sum, gj, odjel:id, datum, povrsina:10, vlasnik:vl, maticnih:2, krakova:1, ukupno_m:1500, zadnja_izmjena: d==null?null:new Date(sad-d*dan).toISOString()});
              _pmAdminRows = [r('11','Cazin','GJ1','2026-12-10','Ana A',0.1), r('12','Cazin','GJ2','2026-11-03','Boris B',5), r('13','Krupa','GJ1','2026-11-20','Ana A',40), r('14','Krupa','','2025-01-02','Ceca C',null)];
              document.getElementById('pm-modal').classList.add('show'); _pmShowList(); }""")
            chips = await page.evaluate("() => [...document.querySelectorAll('#pm-sum-chips .pm-chip')].map(e=>e.textContent.trim())")
            assert chips == ['Sve 4', 'Cazin 2', 'Krupa 2'], chips
            assert await page.locator('#pm-list .pm-card').count() == 4
            await page.locator('#pm-sum-chips .pm-chip', has_text='Krupa').click()
            assert await page.locator('#pm-list .pm-card').count() == 2
            await page.locator('#pm-view .pm-view-btn', has_text='Rad').click()
            hdr = await page.evaluate("() => [...document.querySelectorAll('#pm-list .pm-gj-hdr')].map(e=>e.textContent.trim())")
            assert hdr == ['Ranije', 'Bez rada'], hdr
            assert await page.locator('#pm-list .pm-card-rad').count() == 1
            await page.locator('#pm-view .pm-view-btn', has_text='Projektant').click()
            hdr = await page.evaluate("() => [...document.querySelectorAll('#pm-list .pm-gj-hdr')].map(e=>e.textContent.trim())")
            assert hdr[0].startswith('Ana A') and hdr[1].startswith('Ceca C'), hdr
            await page.locator('#pm-sum-chips .pm-chip', has_text='Sve').click()
            await page.locator('#pm-view .pm-view-btn', has_text='Projektant').click()
            hdr = await page.evaluate("() => [...document.querySelectorAll('#pm-list .pm-gj-hdr')].map(e=>e.textContent.trim())")
            assert any('Cazin' in h for h in hdr) and any('Krupa' in h for h in hdr), hdr
            await page.locator('#pm-view .pm-view-btn', has_text='Kreirano').click()
            hdr = await page.evaluate("() => [...document.querySelectorAll('#pm-list .pm-gj-hdr')].map(e=>e.textContent.trim())")
            assert hdr[0] == 'Decembar 2026', hdr
            # obican korisnik ne vidi cipove
            await page.evaluate("() => { sbProfile.is_admin = false; _pmNadzor = false; _pmRenderList(); }")
            assert await page.locator('#pm-sum-chips').is_hidden()
            await page.evaluate("() => { sbProfile.is_admin = true; _pmNadzor = true; _pmRenderList(); }")
            for sel in ('#pm-sum-chips .pm-chip', '#pm-view .pm-view-btn'):
                for h in await page.locator(sel).all():
                    bb = await h.bounding_box(); assert bb['height'] >= 43.5, (sel, bb)
            sk = await page.evaluate("() => { const b=document.getElementById('pm-box'); return b.scrollWidth <= b.clientWidth + 1; }")
            assert sk, 'horizontalni skrol'
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK filteri liste vlaka + bedz kvaliteta')
asyncio.run(main())
