"""Popup traga na karti (v5.6.3). Stari opis harnessa: Primljeni podaci (v4.8.0): kartice Fajlovi/Poruke/Poslano/Kolege i prozor za poruku.

Stvarni index.html, keširan profil, bez mreže, 360 px, noć i dan. Provjerava da sve kartice
stanu bez horizontalnog skrola, da se poruka prikazuje kao oblačić sa tekstom, da otvaranje sa
samo nepročitanom porukom počinje na Porukama i da prozor za poruku ima tekst, brze odgovore,
lokaciju i dugme Pošalji koje je ugašeno dok je polje prazno.
"""
import asyncio, json, mimetypes, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Poruke'}})
OUT = os.environ.get('UI_OUT')


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        greske = []
        for tema in ('dark', 'day'):
            ctx = await browser.new_context(service_workers='block', viewport={'width': 360, 'height': 740}, device_scale_factor=1)

            async def route(r):
                url = r.request.url
                if not url.startswith('http://trp.test/'):
                    await r.abort(); return
                name = url.split('trp.test/', 1)[1].split('?', 1)[0] or 'index.html'
                f = ROOT / name
                if f.is_file():
                    await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
                else:
                    await r.fulfill(status=404, body='')
            await ctx.route('**/*', route)
            await ctx.route_web_socket('**/*', lambda ws: ws.close())
            seed = (f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');"
                    f"localStorage.setItem('tvlake_field_theme_v1','{tema}');")
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + seed + "}")
            page = await ctx.new_page()
            page.on('pageerror', lambda e: greske.append(str(e)))
            await page.goto('http://trp.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.wait_for_timeout(3500)
            await page.evaluate("""() => {
              switchTab('karta');
              map.setView([44.9, 16.1], 16, { animate: false });
              const c = map.getCenter();
              const t = { id: 'trag_t1', name: 'Obilazak odjela 105', date: Date.now() - 3600000, color: '#38bdf8', visible: true,
                pts: [[c.lat, c.lng, 0, Date.now() - 3600000], [c.lat + 0.002, c.lng + 0.002, 0, Date.now() - 600000], [c.lat + 0.003, c.lng + 0.001, 0, Date.now()]],
                fotos: [{ ts: 1 }, { ts: 2 }] };
              _tragRegistry.push(t); _tragRegAddLayer(t);
              _tragLayers[t.id].openPopup(L.latLng(c.lat + 0.001, c.lng + 0.001));
            }""")
            await page.wait_for_selector('.trp-popup .trp')
            await page.wait_for_timeout(600)
            assert await page.locator('.trp-popup .trp').count() == 1, 'popup ostaje otvoren'
            m = await page.evaluate("""() => { const p = document.querySelector('.trp-popup .trp'), r = p.getBoundingClientRect();
              const btns = [...p.querySelectorAll('button, summary')].filter(b => b.offsetParent);
              return { w: r.width, left: r.left, right: r.right, vw: innerWidth, over: p.scrollWidth - p.clientWidth,
                mete: btns.filter(b => b.getBoundingClientRect().height < 40).map(b => b.textContent.trim()),
                pos: !!p.querySelector('.trp-posalji') && p.querySelector('.trp-posalji').getBoundingClientRect().height,
                trajanje: p.querySelectorAll('.trp-c b')[1].textContent, slike: p.querySelectorAll('.trp-c b')[2].textContent,
                stilOtv: p.querySelector('.trp-stil').open, boja: getComputedStyle(p).color }; }""")
            assert m['over'] <= 1 and m['left'] >= 0 and m['right'] <= m['vw'] + 1, (tema, m)
            assert not m['mete'], ('premale mete', tema, m['mete'])
            assert m['pos'] >= 44, m
            assert m['trajanje'] == '1:00 h' and '2' in m['slike'], m
            assert not m['stilOtv'], 'stil zadano sklopljen'
            if OUT:
                await page.screenshot(path=f'{OUT}/trp-{tema}.png')
            await page.click('.trp-stil summary')
            await page.wait_for_timeout(150)
            assert await page.evaluate("localStorage.getItem('tvlake_trp_stil_otvoren')") == '1'
            seg = await page.evaluate("[...document.querySelectorAll('.trp-seg button')].map(b => b.getBoundingClientRect().height)")
            assert min(seg) >= 40, seg
            if OUT:
                await page.screenshot(path=f'{OUT}/trp-{tema}-stil.png')
            r2 = await page.evaluate("(() => { const p = document.querySelector('.trp-popup .trp').getBoundingClientRect(); return [p.left, p.right, p.top, innerWidth]; })()")
            assert r2[0] >= 0 and r2[1] <= r2[3] + 1 and r2[2] >= 50, ('otvoren stil ostaje u ekranu', r2)
            await page.click('.trp-seg button:nth-child(2)')
            await page.wait_for_timeout(400)
            await page.wait_for_function("document.querySelector('.trp-seg button:nth-child(2)')?.getAttribute('aria-pressed') === 'true'", timeout=3000)
            await ctx.close()
        await browser.close()
        assert not greske, greske
        print('OK popup traga (noć/dan, 360 px)')

asyncio.run(main())
