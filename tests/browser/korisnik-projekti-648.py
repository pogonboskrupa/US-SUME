"""v6.4.8: admin iz Korisnika otvara projekte i vlake jednog projektanta."""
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
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>!!window.__on});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');" + seed + "}")
            page = await ctx.new_page(); err = []
            page.on('pageerror', lambda e: err.append(str(e)))
            await page.goto('http://vl.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""() => {
              sbProfile = Object.assign({}, sbProfile || {}, {is_admin:true, odobren:true}); _primijeniUlogeUI(sbProfile);
              const P = (id, vl, ma, kr) => ({id, sumarija:'Cazin', gj:'GJ1', odjel:id, datum:'2026-12-10', povrsina:10, vlasnik:vl, maticnih:ma, krakova:kr, ukupno_m:1500, zadnja_izmjena:new Date().toISOString()});
              const pregled = [P('11','Ana Anić',2,1), P('12','Boris B',3,1), P('13','Ceca C',5,0)];
              const V = [];                       // Ana: 3 u svom odjelu 11, 2 u Borisovom 12, 1 bez projekta; 1500 redova ukupno da se vidi stranicenje
              for (let i=0;i<3;i++) V.push({projekt_id:'11'}); V.push({projekt_id:null});
              for (let i=0;i<1400;i++) V.push({projekt_id:null});
              V.push({projekt_id:'12'},{projekt_id:'12'});
              V.forEach((v,i)=>{v.id=i;});
              const pts=[{la:44.9,lo:16.1,al:300},{la:44.902,lo:16.102,al:310},{la:44.904,lo:16.103,al:330}];
              window._padni = false;
              const q = (tab) => { let uid=null, pid=null, od=0, do_=999; const o = {
                select:()=>o, order:()=>o, in:()=>o, eq:(k,v)=>{ if(k==='korisnik_id')uid=v; if(k==='projekt_id')pid=v; return o; }, range:(a,b)=>{od=a;do_=b;return o;},
                then:(ok)=>ok(window._padni ? {data:null,error:{message:'server ne odgovara'}} :
                  tab==='projekti' ? {data: uid==='ana'?[{id:'11'}]:[], error:null}
                  : tab==='vlake' && pid ? {data:[{nm:'T1',br:1,kr:0,pts,lager:'L1',korisnik_id:'ana',projektant_ime:'Ana Anić',updated_at:new Date().toISOString()}],error:null}
                  : tab==='vlake' ? {data: uid==='ana'?V.slice(od,Math.min(do_,od+999)+1):[], error:null} : {data:[],error:null}) }; return o; };
              sb = {from:q, rpc:async n=>({data:n==='admin_projekti_pregled'?pregled:n==='admin_get_all_users'?window._kor:[],error:null}), auth:{getSession:async()=>({data:{session:null}})}, channel:()=>({on(){return this;},subscribe(){return this;}}), removeChannel(){}};
              _mrezaProbaj = () => true; window.__on = true; sbUser = {id: sbUser.id};
              const U=(id,ime,prezime,sum,extra)=>Object.assign({id,ime,prezime,sumarija:sum,odobren:true,is_admin:false,created_at:'2026-01-01',last_active_at:new Date().toISOString(),istice_at:null},extra||{});
              const kart = [U('ana','Ana','Anić','Cazin'), U('dan','Dino',"O'Brien",'Cazin'), U('ter','Teo','Teren','ŠPD US ŠUME')];
              window._kor = kart; switchTab('admin'); }""")
            await page.wait_for_selector('.adm-proj', timeout=8000)
            # terenski profil nema projekata vlaka
            assert await page.locator('.adm-proj').count() == 2
            for h in await page.locator('.adm-proj').all():
                bb = await h.bounding_box(); assert bb and bb['height'] >= 32 and bb['x'] + bb['width'] <= sirina, bb
            if os.environ.get('SNIMI'): await page.screenshot(path=os.environ['SNIMI'] + f'-kor-{tema}.png')
            await page.locator('.adm-ime', has_text='Ana').click()
            await page.wait_for_selector('#pm-list .pm-card')
            assert await page.locator('#pm-title').inner_text() == 'Projekti — Ana Anić'
            odj = await page.evaluate("() => [...document.querySelectorAll('#pm-list .pm-card')].map(e=>e.dataset.project).sort()")
            assert odj == ['11', '12'], odj            # svoj + tudji u kojem ima vlake (iza 1000. reda)
            assert 'Od ovog projektanta: 2 od 4' in await page.locator('.pm-card[data-project="12"]').inner_text()
            assert 'Od ovog projektanta' not in await page.locator('.pm-card[data-project="11"]').inner_text()
            assert await page.locator('#pm-sum-chips').is_hidden() and await page.locator('#pm-school-actions').is_hidden()
            sk = await page.evaluate("() => { const b=document.getElementById('pm-box'); return b.scrollWidth <= b.clientWidth + 1; }")
            assert sk, 'horizontalni skrol'
            if os.environ.get('SNIMI'): await page.screenshot(path=os.environ['SNIMI'] + f'-lista-{tema}.png')
            await page.locator('.pm-card[data-project="11"]').click()
            await page.wait_for_function("document.getElementById('pm-detail-body').innerText.includes('T1')")
            await page.locator('#pm-back-btn').click()
            assert await page.locator('#pm-title').inner_text() == 'Projekti — Ana Anić'
            await page.locator('.pm-card[data-project="11"]').click()
            await page.wait_for_function("document.getElementById('pm-detail-body').innerText.includes('T1')")
            await page.evaluate("_pmShowOnMap()")
            assert await page.evaluate("_pmKartaSet.has('11') && _activeTab==='karta' && !_aktivniProjektId")
            # apostrof u imenu + bez projekata
            await page.evaluate("switchTab('admin')")
            await page.wait_for_selector('.adm-proj', timeout=8000)
            await page.locator('[onclick*="\'dan\'"].adm-proj').click()
            await page.wait_for_function("document.getElementById('pm-list').innerText.includes('nema projekata na serveru')")
            assert "O'Brien" in await page.locator('#pm-title').inner_text()
            await page.locator('#pm-close-btn').click()
            # greska servera se kaze, ne prikazuje se kao 'nema projekata'
            await page.evaluate("window._padni=true"); await page.locator('[onclick*="\'ana\'"].adm-proj').click()
            await page.wait_for_function("document.getElementById('pm-list').innerText.includes('server ne odgovara')")
            await page.locator('#pm-close-btn').click()
            # obican ulaz iz Menija opet ima sve projekte; ne-admin ne moze
            await page.evaluate("()=>{ window._padni=false; return showProjectManagement(); }")
            assert await page.locator('#pm-list .pm-card').count() == 3
            assert await page.locator('#pm-title').inner_text() == 'Upravljanje projektima'
            await page.evaluate("()=>{ closeProjectManagement(); sbProfile.is_admin=false; adminKorisnikProjekti('ana','Ana'); }")
            assert await page.evaluate("!document.getElementById('pm-modal').classList.contains('show')")
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK projekti projektanta iz Korisnika')
asyncio.run(main())
