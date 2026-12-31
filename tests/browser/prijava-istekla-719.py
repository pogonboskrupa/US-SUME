"""v7.1.9: korisnik koji dugo nije ulazio (istekla prijava) mora moći slati i ažurirati.
Stvarna Supabase biblioteka i stvarna aplikacija, lažan samo server. Spor server ili pao pokušaj nije istekla prijava."""
import asyncio, json, mimetypes, os, re, sys, time, base64
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = {'id': UID, 'odobren': True, 'ime': 'Test', 'prezime': 'Stari', 'login_email': 'a@b.c', 'is_admin': False, 'sumarija': 'ŠUMARIJA CAZIN'}
H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
SUPA = re.search(r'https://([a-z0-9]+)\.supabase\.co', (ROOT / 'index.html').read_text(encoding='utf8')).group(1)
def jwt(do):
    b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': UID, 'exp': do, 'role': 'authenticated', 'aud': 'authenticated'}) + '.eA'
def sesija(do): return {'access_token': jwt(do), 'refresh_token': 'r1', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': do, 'user': {'id': UID, 'email': 'a@b.c', 'aud': 'authenticated'}}

async def slucaj(br, ime, obnova='odbijeno', saved='1234', pravi='1234', spor=0, ime_na_serveru=True, unos=(), padova=0, bez_profila=False, sat=False):
    ctx = await br.new_context(service_workers='block', viewport={'width': 360, 'height': 740})
    S = {'log': [], 'padova': padova, 'upisi': 0, 'spor': 0}
    async def ruta(r):
        rq = r.request; u = urlparse(rq.url)
        if u.netloc == 'uie.test':
            f = ROOT / (u.path.lstrip('/') or 'index.html')
            if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
            else: await r.fulfill(status=404, body='')
            return
        if 'supabase.co' not in u.netloc: await r.abort(); return
        if rq.method == 'OPTIONS': await r.fulfill(status=204, headers=H); return
        t = u.path.rsplit('/', 1)[-1]
        async def daj(status, o):
            try: await r.fulfill(status=status, headers=H, json=o)
            except Exception: pass
        if u.path.startswith('/auth/v1/token'):
            if 'password' in u.query:
                pin = json.loads(rq.post_data)['password']; S['log'].append('pin ' + pin)
                if S['padova'] > 0: S['padova'] -= 1; await r.abort(); return
                await asyncio.sleep(spor)
                if pin == pravi.ljust(6, '0'): S['prijavljen'] = True; await daj(200, sesija(int(time.time()) + 3600))
                else: await daj(400, {'code': 'invalid_credentials', 'error_code': 'invalid_credentials', 'msg': 'Invalid login credentials'})
            elif obnova == 'odbijeno': await daj(400, {'code': 'refresh_token_not_found', 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token: Refresh Token Not Found'})
            elif obnova == 'pad': await r.abort()
            return
        if u.path.startswith('/auth/'): await daj(200, {'id': UID}); return
        if t == 'get_login_email': await asyncio.sleep(min(spor, 3)); await daj(200, 'a@b.c' if ime_na_serveru else None); return
        ok = rq.headers.get('authorization', '').count('.') == 2 and (not sat or S.get('prijavljen'))
        if not ok: await daj(401, {'code': 'PGRST303', 'message': 'JWT expired', 'details': None, 'hint': None}); return
        if rq.method in ('POST', 'PATCH') and t == 'projekti': S['upisi'] += 1; await daj(201, [json.loads(rq.post_data)] if rq.post_data[0] == '{' else json.loads(rq.post_data)); return
        red = [PROFIL] if t == 'korisnici' else []
        if 'vnd.pgrst.object' in rq.headers.get('accept', ''): await daj(200, red[0]) if red else await daj(406, {'code': 'PGRST116', 'message': 'no rows', 'details': '', 'hint': None})
        else: await daj(200, red)
    await ctx.route('**/*', ruta); await ctx.route_web_socket('**/*', lambda ws: ws.close())
    seed = {'tvlake_device_last_user': UID, 'sb-' + SUPA + '-auth-token': json.dumps(sesija(int(time.time()) + (3600 if sat else -90 * 86400)))}
    if not bez_profila: seed['tvlake_ol_profile'] = json.dumps({'ts': 0, 'data': PROFIL})
    else: seed.pop('sb-' + SUPA + '-auth-token')
    if saved: seed['tvlake_saved_user'] = json.dumps({'ime': 'Test', 'prezime': 'Stari', 'pin': saved})
    await ctx.add_init_script("navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');const S=" + json.dumps(seed) + ";for(const k in S)localStorage.setItem(k,S[k]);}")
    p = await ctx.new_page(); err = []; p.on('pageerror', lambda e: err.append(str(e)))
    await p.goto('http://uie.test/')
    if bez_profila:
        await p.wait_for_function("window._startupTiming||document.readyState==='complete'"); await p.wait_for_timeout(1500)
        r = await p.evaluate("""()=>{const b=document.getElementById('auth-azuriraj');if(!b)return 'nema dugmeta';const q=b.getBoundingClientRect();const e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);if(!b.contains(e))return 'dugme pokriveno';if(q.height<40)return 'usko';
          window.AndroidUpdate={checkAndInstall(){window._az=1;}};_azurirajNapredak({faza:'provjera',poruka:'Provjeravam'});const m=document.getElementById('upd-sheet').getBoundingClientRect();const v=document.elementFromPoint(m.x+m.width/2,m.y+m.height/2);return document.getElementById('upd-sheet').contains(v)?'vidi se':'panel ispod prijave';}""")
        if os.environ.get('SNIMI'):
            await p.evaluate("document.getElementById('upd-bg')?.classList.remove('show')")
            await p.screenshot(path=os.environ['SNIMI'] + '/prijava-azuriraj.png')
        await ctx.close(); return r, S, [], err
    await p.wait_for_function('window._startupTiming && _appEntered && sbProfile', timeout=60000)
    await p.evaluate("""()=>{window._t=[];const o=showToast;showToast=function(m){_t.push(m);return o.apply(this,arguments);};}""")
    await p.wait_for_timeout(6500)
    await p.evaluate("""()=>{_OL.enqueue({type:'insert_projekt',payload:{id:'22222222-2222-4222-8222-222222222222',korisnik_id:sbUser.id,odjel:'14',gj:'GJ',sumarija:'S'}});window._r=null;_t.push('— slanje —');serverPosalji().then(x=>_r=x||{});}""")
    unos = list(unos); pitao = 0; a = time.time()
    while time.time() - a < 75:
        s = await p.evaluate("({r:_r&&{ok:_r.ok},d:document.getElementById('dlg-sheet').classList.contains('show')&&!!_dlgResolve?document.getElementById('dlg-msg').innerText:''})")
        if s['r']: break
        if s['d']:
            pitao += 1; S['log'].append('PITA: ' + s['d'][:90])
            if unos: await p.fill('#dlg-input', unos.pop(0)); await p.click('#dlg-ok')
            else: await p.click('#dlg-cancel')
            await p.wait_for_timeout(500)
        await p.wait_for_timeout(150)
    t = await p.evaluate('_t'); s = await p.evaluate("({r:_r,saved:localStorage.getItem('tvlake_saved_user')})")
    await ctx.close()
    ishod = ('poslano' if S['upisi'] else 'NIJE POSLANO') + f', pitao {pitao}x'
    if any('stekla' in x for x in t + S['log']): ishod += ', piše ISTEKLA'
    if s['saved'] and json.loads(s['saved'])['pin'] == pravi: ishod += ', PIN zapamćen'
    return ishod, S, t, err

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        C = [('token ne važi, PIN zapamćen', {}, 'poslano, pitao 0x, PIN zapamćen'),
             ('isto, server odgovara 12 s', {'spor': 12}, 'poslano, pitao 0x, PIN zapamćen'),
             ('isto, prva dva pokušaja se prekinu', {'padova': 2}, 'poslano, pitao 0x, PIN zapamćen'),
             ('isto, admin je u međuvremenu ispravio ime', {'ime_na_serveru': False}, 'poslano, pitao 0x, PIN zapamćen'),
             ('PIN nije zapamćen, upiše ga', {'saved': None, 'unos': ['1234']}, 'poslano, pitao 1x, PIN zapamćen'),
             ('admin promijenio PIN: pogrešan pa pravi', {'pravi': '5678', 'unos': ['1111', '5678']}, 'poslano, pitao 2x, PIN zapamćen'),
             ('server ne odgovara', {'obnova': 'pad', 'padova': 99}, 'NIJE POSLANO, pitao 0x, PIN zapamćen'),
             ('sat telefona pogrešan, server odbija prijavu', {'sat': True}, 'poslano, pitao 0x, PIN zapamćen'),
             ('nema profila, ekran prijave: ažuriranje', {'bez_profila': True, 'saved': None}, 'vidi se')]
        lose = 0
        if os.environ.get('SAMO'): C = [c for c in C if os.environ['SAMO'] in c[0]]
        for i in range(0, len(C), 3):
            for (ime, _, treba), (v, S, t, err) in zip(C[i:i+3], await asyncio.gather(*[slucaj(br, n, **k) for n, k, _ in C[i:i+3]])):
                ok = v == treba and not err; lose += not ok
                print('OK ' if ok else 'PAO', ime, '→', v, '' if ok else ('\n    treba: ' + treba, S['log'], t, err))
        await br.close()
        if lose: sys.exit(1)
asyncio.run(main())
