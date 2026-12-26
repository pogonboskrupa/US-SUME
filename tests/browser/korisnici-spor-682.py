"""v6.8.2: spor prvi odgovor servera (hladna veza) ne smije u tabu Korisnici javiti da server nije odgovorio."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Lista'}})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema, sirina in (('dark', 360),):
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
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>!!window.__on});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');" + seed + "}")
            page = await ctx.new_page(); err = []
            page.on('pageerror', lambda e: err.append(str(e)))
            await page.goto('http://vl.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""() => {
              sbProfile = Object.assign({}, sbProfile || {}, {is_admin:true, odobren:true}); _primijeniUlogeUI(sbProfile);
              _mrezaProbaj = () => true; window.__on = true; sbUser = {id: sbUser.id};
              const kart = [{id:'ana',ime:'Ana',prezime:'Anić',sumarija:'Cazin',odobren:true,is_admin:false,created_at:'2026-01-01',istice_at:null}];
              window._poziv = 0; window._nacin = 'sporo'; window._red = [];
              const odg = n => { window._red.push(n);
                if (n !== 'admin_get_all_users') return Promise.resolve({data:[], error:null});
                const k = ++window._poziv;
                if (window._nacin === 'sporo' && k === 1) return new Promise(r => setTimeout(() => r({data:kart, error:null}), 10000));
                if (window._nacin === 'pukne' && k === 1) return Promise.resolve({data:null, error:{message:'TypeError: Failed to fetch', code:''}});
                if (window._nacin === 'stalno') return Promise.resolve({data:null, error:{message:'TypeError: Failed to fetch', code:''}});
                if (window._nacin === 'baza') return Promise.resolve({data:null, error:{message:'function does not exist', code:'42883'}});
                return Promise.resolve({data:kart, error:null}); };
              const q = () => { const o = {select:()=>o, order:()=>o, in:()=>o, eq:()=>o, range:()=>o, limit:()=>o, then:ok=>ok({data:[],error:null})}; return o; };
              sb = {from:q, rpc:odg, auth:{getSession:async()=>({data:{session:null}})}, channel:()=>({on(){return this;},subscribe(){return this;}}), removeChannel(){}};
              switchTab('admin'); }""")
            lista = page.locator('#admin-panel-user-list')
            # spor server: poslije par sekundi kaze da jos ceka, pa prikaze spisak
            await page.wait_for_function("document.getElementById('admin-panel-user-list').innerText.includes('još čekam')", timeout=8000)
            await page.wait_for_selector('.adm-ime', timeout=15000)
            assert 'nije odgovorio' not in await lista.inner_text()
            red = await page.evaluate('window._red')
            assert red.index('admin_stats') > red.index('admin_get_all_users'), red      # statistika ne otima vezu spisku
            # veza pukne jednom: sam ponovi
            await page.evaluate("()=>{ window._nacin='pukne'; window._poziv=0; return adminLoadUsers(); }")
            assert await page.locator('.adm-ime').count() == 1 and await page.evaluate('window._poziv') == 2
            # stalno bez veze: dva pokusaja, poruka i dugme za ponovo
            await page.evaluate("()=>{ window._nacin='stalno'; window._poziv=0; return adminLoadUsers(); }")
            assert await page.evaluate('window._poziv') == 2
            assert await lista.locator('button', has_text='Pokušaj ponovo').count() == 1
            await page.evaluate("window._nacin='ok'")
            await lista.locator('button', has_text='Pokušaj ponovo').click()
            await page.wait_for_selector('.adm-ime', timeout=5000)
            # greska baze se ne ponavlja
            await page.evaluate("()=>{ window._nacin='baza'; window._poziv=0; return adminLoadUsers(); }")
            assert await page.evaluate('window._poziv') == 1
            assert not err, err
            await ctx.close()
        await b.close()
    print('✓ Korisnici: spor prvi odgovor i prekid veze')

asyncio.run(main())
