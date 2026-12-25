"""v6.6.6: tudje vlake u admin pregledu (Prikazi na karti) moraju se jasno vidjeti."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Admin'}})

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema, sirina in (('dark', 390), ('day', 360)):
            ctx = await b.new_context(service_workers='block', viewport={'width': sirina, 'height': 780}, has_touch=True, device_scale_factor=2)
            async def route(r):
                u = r.request.url
                if not u.startswith('http://vl.test/'): await r.abort(); return
                f = ROOT / (u.split('vl.test/', 1)[1].split('?', 1)[0] or 'index.html')
                if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
                else: await r.fulfill(status=404, body='')
            await ctx.route('**/*', route)
            await ctx.route_web_socket('**/*', lambda ws: ws.close())
            seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_field_theme_v1','{tema}');"
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};" + seed)
            page = await ctx.new_page(); err = []
            page.on('pageerror', lambda e: err.append(str(e)))
            await page.goto('http://vl.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""async () => {
              sbProfile = Object.assign({}, sbProfile || {}, {is_admin:true, odobren:true}); _primijeniUlogeUI(sbProfile);
              // podloga kao topo karta: zeleno, izohipse, plave granice, crven put
              const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
              x.fillStyle='#a9d6a2'; x.fillRect(0,0,256,256); x.strokeStyle='#a5743f';
              for (let i=0;i<9;i++){ x.lineWidth=i%4?1:2; x.beginPath(); for(let a=0;a<=256;a+=8) x.lineTo(a, 14+i*28+12*Math.sin(a/256*Math.PI*2+i)); x.stroke(); }
              x.strokeStyle='#2a3fd0'; x.lineWidth=2; x.setLineDash([8,5]); x.beginPath(); x.moveTo(60,0); x.lineTo(60,256); x.stroke();
              x.setLineDash([]); x.strokeStyle='#e2572b'; x.lineWidth=3; x.beginPath(); x.moveTo(0,200); x.lineTo(256,200); x.stroke();
              L.tileLayer(c.toDataURL()).addTo(map);
              switchTab('karta'); map.setView([44.902,16.104],16,{animate:false});
              const lin = (a,b,n) => Array.from({length:n},(_,i)=>({la:a[0]+(b[0]-a[0])*i/(n-1)+.00012*Math.sin(i/3), lo:a[1]+(b[1]-a[1])*i/(n-1), al:300}));
              const t4 = lin([44.8995,16.1015],[44.9045,16.1065],50), t5 = lin([44.9045,16.1015],[44.8995,16.103],50);
              const k1 = lin([t4[20].la,t4[20].lo],[44.9000,16.1065],25);
              const R = (nm,kr,pts,lager)=>({nm,kr,pts,lager,korisnik_id:'kolega'});
              const rows = [R('T4',0,t4,'L4'),R('T4.1',1,k1),R('T4.1.2',2,lin([k1[10].la,k1[10].lo],[44.8993,16.1045],15)),R('T4.2',2,lin([t4[33].la,t4[33].lo],[44.9045,16.1035],20)),R('T5',0,t5,'L5')];
              _pmProjectRows = () => rows;
              const P = {id:'o1',odjel:'105',gj:'GJ',sumarija:'X'}; _projekti = [P]; _pmNadzor = false;
              if (!(await _pmKartaUkljuci('o1'))) throw Error('nije prikazano');
            }""")
            await page.wait_for_timeout(500)
            d = await page.evaluate("""() => { const ls=[]; _pmKartaSet.get('o1').grp.eachLayer(l=>{ if(l._pmLin) ls.push({t:l._pmLin,...l.options,renderer:0}); });
              const c=document.querySelector('.leaflet-vlakePregled-pane canvas');
              return {ls:ls.map(o=>({t:o.t,c:o.color,w:o.weight,o:o.opacity,ob:o.vlakaOutline,i:o.interactive})), pe:c&&getComputedStyle(c).pointerEvents,
                l:[...document.querySelectorAll('.vlaka-lbl-boja')].filter(e=>e.style.visibility!=='hidden').map(e=>e.textContent),
                lager:document.querySelectorAll('.vlaka-lager-mk').length}; }""")
            v = [o for o in d['ls'] if o['t'] == 'vlaka']; k = [o for o in d['ls'] if o['t'] == 'krak']
            assert len(v) == 2 and len(k) == 3, d
            assert all(o['ob'] and o['o'] == 1 and not o['i'] for o in d['ls']), d
            assert min(o['w'] for o in v) > max(o['w'] for o in k) >= 3 and v[0]['c'] != k[0]['c'], d
            assert d['pe'] == 'none', d            # sloj ne smije hvatati dodir namijenjen karti
            assert {'T4', 'T5', 'T4.1', 'T4.2', 'T4.1.2'} <= set(d['l']), d
            assert d['lager'] == 2, d
            if os.environ.get('SNIMI'): await page.screenshot(path=os.environ['SNIMI'] + f'/vl-{tema}.png')
            # daleko: linije ostaju (pregled cijelog odjela), samo tanje
            await page.evaluate("()=>{map.setZoom(13,{animate:false})}"); await page.wait_for_timeout(300)
            w = await page.evaluate("()=>{let m=0;_pmKartaSet.get('o1').grp.eachLayer(l=>{if(l._pmLin==='vlaka')m=l.options.weight});return [m,getComputedStyle(map.getPane('vlakePregled')).display]}")
            assert 2 <= w[0] < v[0]['w'] and w[1] != 'none', w
            await page.evaluate("_pmKartaIskljuci('o1')")
            assert await page.evaluate("!document.querySelector('.vlaka-lbl-boja') && !_pmKartaSet.size")
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK vlake u pregledu se vide')
asyncio.run(main())
