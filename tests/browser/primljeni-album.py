"""v5.6.5: album primljenih fotografija u panelu Primljeni podaci (listanje, brojač, zum)."""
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
            await page.evaluate("""async (uid) => {
              const slika = (b) => { const c=document.createElement('canvas'); c.width=300; c.height=400; const g=c.getContext('2d'); g.fillStyle=b; g.fillRect(0,0,300,400); return c.toDataURL('image/png'); };
              const l=[]; for (let j=1;j<=3;j++) { const id='f'+j;
                const kml='<kml><Placemark><description><![CDATA[<img src="'+slika(['#c00','#0a0','#00c'][j-1])+'" width="320"/>]]></description><ExtendedData><Data name="Opis"><value>Opis '+j+'</value></Data></ExtendedData><Point><coordinates>17,44,0</coordinates></Point></Placemark></kml>';
                await _kmlcSave('primljeno:'+id, kml);
                l.push({id, vrsta:'kml', naziv:'Foto '+j, foto:{thumb:''}, od:'k1', odIme:'Ana', t:Date.now()-j*1000, kb:1, vidjeno:false}); }
              localStorage.setItem('tvlake_primljeni_v1:'+uid, JSON.stringify(l)); }""", UID)
            await page.evaluate("() => { _primFotoOtvori('f2'); }")
            await page.wait_for_function("document.getElementById('foto-fullscreen').style.display==='flex'")
            br = page.locator('#foto-fullscreen-brojac')
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='2 / 3'")
            await page.locator('#foto-fullscreen-next').click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='3 / 3'")
            assert await page.locator('#foto-fullscreen-next').is_disabled()
            await page.locator('#foto-fullscreen-prev').click(); await page.locator('#foto-fullscreen-prev').click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='1 / 3'")
            await page.wait_for_function("document.getElementById('foto-fullscreen-opis') && document.getElementById('foto-fullscreen-opis').textContent.includes('Opis 1')")
            # zum u albumu: dvostruki dodir na sliku
            await page.evaluate("() => { _fz.s = 2.5; _fotoFullPrimijeni(); }")
            assert await page.evaluate("() => _fz.s") == 2.5
            await page.locator('#foto-fullscreen-next').click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='2 / 3'")
            await page.wait_for_function("document.getElementById('foto-fullscreen-opis').textContent.includes('Opis 2') && _fz.s === 1")
            vid = await page.evaluate("(u) => JSON.parse(localStorage.getItem('tvlake_primljeni_v1:'+u)).filter(x=>x.vidjeno).length", UID)
            assert vid == 3, vid
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK album primljenih fotografija')
asyncio.run(main())
