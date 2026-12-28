"""v6.8.3: admin briše projekat sa kartice i iz detalja; server provjerava broj vlaka."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Admin'}})
PRIPREMA = """() => {
  sbProfile = Object.assign({}, sbProfile || {}, {is_admin:true, odobren:true}); _primijeniUlogeUI(sbProfile);
  const P = (id, vl, ma, kr) => ({id, sumarija:'Cazin', gj:'Risovac Krupa', odjel:id, datum:'2026-12-10', povrsina:42.5, vlasnik:vl, korisnik_id:'ana', maticnih:ma, krakova:kr, ukupno_m:12345, zadnja_izmjena:new Date().toISOString()});
  window.BAZA = [P('11','Ana Anić',2,1), P('12','Boris B',30,14), P('13','Ceca C',0,0), P('14','Ana Anić',1,0)];
  const pts=[{la:44.9,lo:16.1,al:300},{la:44.902,lo:16.102,al:310}];
  const V=(pid,ime,n)=>Array.from({length:n},(_,i)=>({id:pid+ime+i,projekt_id:pid,korisnik_id:ime,projektant_ime:ime,nm:'T'+(i+1),br:i+1,kr:0,pts,updated_at:new Date().toISOString()}));
  window.VL = [...V('11','Ana Anić',2), ...V('11','Boris B',1), ...V('12','Boris B',44), ...V('14','Ana Anić',1)];
  window.RPC = []; window.NACIN = 'ok';
  const q = tab => { let pid=null; const o = {select:()=>o,order:()=>o,in:()=>o,range:()=>o,limit:()=>o,is:()=>o,maybeSingle:()=>o,delete:()=>{RPC.push('delete '+tab);return o;},eq:(k,v)=>{if(k==='projekt_id')pid=v;return o;},
    then:ok=>ok(NACIN==='mrtav'?{data:null,error:{message:'Failed to fetch'}}:{data: tab==='vlake'?VL.filter(v=>pid===null||v.projekt_id===pid):[],error:null})}; return o; };
  sb = {from:q, channel:()=>({on(){return this;},subscribe(){return this;}}), removeChannel(){}, auth:{getSession:async()=>({data:{session:null}})},
    rpc:async (fn,a)=>{ if(fn==='admin_projekti_pregled') return {data:BAZA.slice(),error:null};
      if(fn!=='admin_brise_projekat') return {data:[],error:null};
      RPC.push(a);
      if(NACIN==='nema-migracije') return {data:null,error:{code:'PGRST202',message:'Could not find the function'}};
      const ima=BAZA.some(p=>p.id===a.p_id); if(!ima) return {data:{nema:true},error:null};
      const n=VL.filter(v=>v.projekt_id===a.p_id).length+(NACIN==='nova-vlaka'?1:0); if(n!==a.p_vlaka) return {data:{promjena:n},error:null};
      BAZA=BAZA.filter(p=>p.id!==a.p_id); VL=VL.filter(v=>v.projekt_id!==a.p_id);
      if(NACIN==='izgubljen'){NACIN='ok';return {data:null,error:{message:'Failed to fetch'}};}
      return {data:{obrisan:true,vlaka:n},error:null}; }};
  window.TOAST=[]; const st=showToast; showToast=t=>{TOAST.push(t);st(t);};
  _mrezaProbaj=()=>true; window.__on=true; sbUser={id:sbUser.id}; kolegeMap={};
  return showProjectManagement(); }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        for tema, sirina in (('dark', 320), ('dark', 360), ('day', 390)):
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
            await page.evaluate(PRIPREMA)
            await page.wait_for_selector('#pm-list .pm-card')
            kante = page.locator('#pm-list .pm-card-del')
            assert await kante.count() == 4
            m = await page.evaluate("""() => [...document.querySelectorAll('#pm-list .pm-card-red')].map(r=>{const c=r.querySelector('.pm-card').getBoundingClientRect(),d=r.querySelector('.pm-card-del'),b=d.getBoundingClientRect(),i=d.querySelector('svg').getBoundingClientRect();
              const tekst=[...r.querySelectorAll('.pm-card-foot>span,.pm-card-metrics b,.pm-card-metrics small')].map(e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect();});
              return {w:b.width,h:b.height,uKartici:b.right<=c.right+.5&&b.bottom<=c.bottom+.5&&b.top>=c.top,visina:c.height,
                preko:tekst.some(t=>t.left<i.right&&t.right>i.left&&t.top<i.bottom&&t.bottom>i.top)};})""")
            for x in m: assert x['w'] >= 44 and x['h'] >= 44 and x['uKartici'] and not x['preko'], (sirina, x)
            assert await page.evaluate("()=>{const b=document.getElementById('pm-box');return b.scrollWidth<=b.clientWidth+1;}")
            if os.environ.get('SNIMI'): await page.screenshot(path=os.environ['SNIMI'] + f'-{tema}{sirina}.png')
            kanta = lambda i: page.locator(f'.pm-card-del[data-project="{i}"]')
            dlg = page.locator('#dlg-sheet.show')
            # Odustani: ništa se ne šalje, kartica se nije otvorila
            await kanta('11').click(); await dlg.wait_for()
            t = await page.locator('#dlg-msg').inner_text()
            assert 'Odjel 11' in t and 'Risovac Krupa' in t and 'Napravio: Ana Anić' in t and 'krakova: 3' in t and 'Ana Anić: 2' in t and 'Boris B: 1' in t, t
            if os.environ.get('SNIMI'): await page.wait_for_timeout(400); await page.screenshot(path=os.environ['SNIMI'] + f'-pitanje-{tema}{sirina}.png')
            await page.evaluate("_dlgDismiss()"); await page.wait_for_timeout(450)
            assert await page.evaluate("RPC.length===0 && _pmDetailId===null") and await kante.count() == 4
            async def potvrdi(i, nacin='ok'):
                await page.evaluate("n=>{NACIN=n;TOAST.length=0;RPC.length=0}", nacin)
                await kanta(i).click(); await dlg.wait_for(); await page.evaluate("_dlgCommit()")
                await page.wait_for_function("TOAST.length>0"); await page.wait_for_timeout(450)
                return await page.evaluate("TOAST.join('|')")
            # U međuvremenu nova vlaka / migracija nije pokrenuta: ništa se ne briše
            assert 'promijenile' in await potvrdi('11', 'nova-vlaka') and await kante.count() == 4
            # Migracija nije pokrenuta: razlog ostaje u prozoru dok ga admin ne zatvori
            await page.evaluate("()=>{NACIN='nema-migracije'}"); await kanta('11').click(); await dlg.wait_for(); await page.evaluate("_dlgCommit()")
            await page.wait_for_function("document.querySelector('#dlg-sheet.show')&&document.getElementById('dlg-msg').innerText.includes('pokreni_na_serveru')")
            await page.wait_for_timeout(300); await page.evaluate("_dlgCommit()"); await page.wait_for_timeout(450); assert await kante.count() == 4
            # Mreža pala prije pitanja: ni pitanje se ne pojavi
            await page.evaluate("()=>{NACIN='mrtav';TOAST.length=0;RPC.length=0}"); await kanta('11').click()
            await page.wait_for_function("TOAST.length>0"); assert 'Ništa nije obrisano' in await page.evaluate("TOAST[0]")
            assert await page.evaluate("RPC.length===0") and await dlg.count() == 0
            # Brisanje, i kad se prvi odgovor izgubi; projekat je bio na karti i aktivan, a u redu čeka ispravka vlake
            await page.evaluate("""()=>{NACIN='ok';_projekti=[{id:'11',odjel:'11',korisnik_id:'ana'},{id:'12',odjel:'12',korisnik_id:'boris'}];_aktivniProjektId='11';
              vlake.push({nm:'T9',br:9,kr:0,pts:[],projektId:'11'},{nm:'T8',br:8,kr:0,pts:[],projektId:'12'});
              localStorage.setItem(_OL.QUEUE,JSON.stringify([{_qid:'a',type:'uredi_vlaku',payload:{id:'x',projekt_id:'11'}},{_qid:'b',type:'uredi_vlaku',payload:{id:'y',projekt_id:'12'}}]));}""")
            assert 'Odjel 11 je obrisan' in await potvrdi('11', 'izgubljen')
            assert await page.evaluate("RPC.filter(x=>x.p_id==='11').length===2 && RPC[0].p_vlaka===3")
            assert await kante.count() == 3 and await kanta('11').count() == 0
            s = await page.evaluate("({p:_projekti.map(x=>x.id),a:_aktivniProjektId,v:vlake.map(x=>x.nm),q:JSON.parse(localStorage.getItem(_OL.QUEUE)).map(o=>o.payload.projekt_id),d:_deletedProjektIds.has('11')})")
            assert s == {'p': ['12'], 'a': None, 'v': ['T8'], 'q': ['12'], 'd': True}, s
            # Prazan projekat
            await page.evaluate("()=>{NACIN='ok'}"); await kanta('13').click(); await dlg.wait_for()
            assert 'nijedne vlake' in await page.locator('#dlg-msg').inner_text()
            await page.evaluate("TOAST.length=0;_dlgCommit()"); await page.wait_for_function("TOAST.length>0"); await page.wait_for_timeout(450)
            # Iz detalja: poslije brisanja nazad na spisak
            await page.locator('.pm-card[data-project="14"]').click()
            await page.locator('.pm-act-del').click(); await dlg.wait_for(); await page.evaluate("TOAST.length=0;_dlgCommit()")
            await page.wait_for_function("TOAST.length>0"); await page.wait_for_timeout(450)
            assert await page.evaluate("_pmDetailId===null") and await page.locator('#pm-list-wrap').is_visible()
            assert await page.evaluate("[...document.querySelectorAll('#pm-list .pm-card')].map(e=>e.dataset.project)") == ['12']
            # Dok se snima u aktivnom projektu brisanje čeka
            assert 'završi snimanje' in await page.evaluate("async()=>{TOAST.length=0;recOn=true;_aktivniProjektId='12';await _pmObrisi('12');recOn=false;_aktivniProjektId=null;return TOAST.join()}")
            # Projektant nema ni dugme ni pravo
            n = await page.evaluate("async()=>{sbProfile.is_admin=false;_pmRenderList();RPC.length=0;await _pmObrisi('12');return [document.querySelectorAll('.pm-card-del').length,RPC.length]}")
            assert n == [0, 0], n
            assert not err, err
            await ctx.close()
        await b.close()
    print('OK admin briše projekat')
asyncio.run(main())
