"""v5.6.7: tab Fotografije u Pošti (galerija, značka, album, 5 kartica na 360 px)."""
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
              const l=[]; for (let j=1;j<=3;j++) { const id='f'+j; const im=slika(['#c00','#0a0','#00c'][j-1]);
                await _kmlcSave('primljeno:'+id, '<kml><Placemark><description><![CDATA[<img src="'+im+'" width="320"/>]]></description><ExtendedData><Data name="Opis"><value>Opis '+j+'</value></Data></ExtendedData><Point><coordinates>17,44,0</coordinates></Point></Placemark></kml>');
                l.push({id, vrsta:'kml', naziv:'Foto '+j, foto:{thumb:im}, od:'k1', odIme:'Ana Anić', t:Date.now()-j*1000, kb:1, vidjeno:false}); }
              l.push({id:'t1', vrsta:'trag', naziv:'Trag 1', od:'k1', odIme:'Ana Anić', t:Date.now(), kb:1, vidjeno:true});
              localStorage.setItem('tvlake_primljeni_v1:'+uid, JSON.stringify(l)); }""", UID)
            await page.evaluate("() => { primljeniOtvori(); }")
            await page.wait_for_selector('#primljeni-panel .prm-tabovi')
            sel = await page.evaluate("document.querySelector('#primljeni-panel .prm-tabovi [aria-selected=true]').textContent")
            assert 'Fotografije' in sel and '3' in sel, 'čekaju samo fotografije → otvara se na Fotografijama: ' + sel
            m = await page.evaluate("""() => { const el=document.getElementById('primljeni-panel'); const t=[...el.querySelectorAll('.prm-tabovi button')];
              return { n:t.length, cell:el.querySelectorAll('.prm-gal-c').length, nova:el.querySelectorAll('.prm-gal-c.nova').length, over:document.documentElement.scrollWidth-innerWidth, naslov:el.querySelector('.prm-head b').textContent,
                tt:t.map(b=>{const e=b.querySelector('.prm-tt'); return e.scrollWidth<=e.clientWidth+1;}) }; }""")
            assert m['n']==5 and m['cell']==3 and m['nova']==3 and m['over']<=1, m
            assert all(m['tt']), ('naziv kartice odsječen', m)
            assert 'Pošta' in m['naslov'], m
            await page.screenshot(path=f'/tmp/pf-{tema}.png')
            await page.evaluate("() => _primTabPostavi('f')")
            await page.locator('#primljeni-panel .prm-gal-c').nth(1).click()
            await page.wait_for_function("document.getElementById('foto-fullscreen-brojac').textContent==='2 / 3'")
            await page.evaluate("() => closeFotoFullscreen()")
            await page.wait_for_function("document.querySelectorAll('#primljeni-panel .prm-gal-c.nova').length===2")
            await page.evaluate("() => _primTabPostavi('p')")
            assert await page.locator('#primljeni-panel .prm-red').count() == 4, 'Fajlovi imaju i fotografije i trag'
            for k in ('ArrowRight','ArrowRight'):
                await page.keyboard.press(k)
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK Pošta: tab Fotografije')
asyncio.run(main())
