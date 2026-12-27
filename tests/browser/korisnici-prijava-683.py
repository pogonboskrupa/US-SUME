"""v6.8.3: Korisnici poslije noći (istekla prijava). Stvarna Supabase biblioteka, lažan samo server.
Istekla ili spora prijava se obnavlja; ne smije se predstaviti kao "server nije odgovorio"."""
import asyncio, json, mimetypes, os, sys, time, base64
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = {'id': UID, 'odobren': True, 'ime': 'Test', 'prezime': 'Admin', 'is_admin': True, 'sumarija': 'Krupa'}
KOR = [{'id': 'ana', 'ime': 'Ana', 'prezime': 'Anić', 'sumarija': 'Cazin', 'odobren': True, 'is_admin': False, 'created_at': '2026-01-01', 'istice_at': None}]
H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}

def jwt(do):
    b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': UID, 'exp': do, 'role': 'authenticated', 'aud': 'authenticated'}) + '.eA'
def sesija(do):
    return {'access_token': jwt(do), 'refresh_token': 'r1', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': do, 'user': {'id': UID, 'email': 'a@b.c', 'aud': 'authenticated'}}

async def slucaj(br, ime, traje, token, pin, cekaj=0):
    """traje: koliko još važi prijava (s); token(sek od početka) -> 'pad' | 'odbijeno' | sekunde čekanja pa ok."""
    ctx = await br.new_context(service_workers='block', viewport={'width': 390, 'height': 800})
    T = {'t0': None, 'log': []}
    async def ruta(r):
        u, rq = urlparse(r.request.url), r.request
        if u.netloc == 'uie.test':
            f = ROOT / (u.path.lstrip('/') or 'index.html')
            if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
            else: await r.fulfill(status=404, body='')
            return
        if 'supabase.co' not in u.netloc: await r.abort(); return
        if rq.method == 'OPTIONS': await r.fulfill(status=204, headers=H); return
        t = u.path.rsplit('/', 1)[-1]
        if u.path.startswith('/auth/v1/token'):
            pinom = 'password' in u.query
            s = 0 if pinom else token(time.time() - T['t0'])
            T['log'].append(('pin' if pinom else 'obnova', round(time.time() - T['t0'], 1), s))
            if s == 'pad': await r.abort(); return
            if s == 'odbijeno': await r.fulfill(status=400, headers=H, json={'code': 'refresh_token_not_found', 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token'}); return
            await asyncio.sleep(s)
            try: await r.fulfill(status=200, headers=H, json=sesija(int(time.time()) + 3600))
            except Exception: pass
            return
        if u.path.startswith('/auth/'): await r.fulfill(status=200, headers=H, json={'id': UID}); return
        prijavljen = rq.headers.get('authorization', '').count('.') == 2
        if t.startswith('admin_get'): T['log'].append((t, round(time.time() - T['t0'], 1), prijavljen))
        if t == 'get_login_email': await r.fulfill(status=200, headers=H, json='a@b.c'); return
        if t == 'admin_get_all_users':
            if prijavljen: await r.fulfill(status=200, headers=H, json=KOR)
            else: await r.fulfill(status=400, headers=H, json={'code': 'P0001', 'message': 'Pristup odbijen — samo admin'})
            return
        red = [PROFIL] if t == 'korisnici' and prijavljen else []
        if 'vnd.pgrst.object' in rq.headers.get('accept', ''):
            if red: await r.fulfill(status=200, headers=H, json=red[0])
            else: await r.fulfill(status=406, headers=H, json={'code': 'PGRST116', 'message': 'no rows', 'details': '', 'hint': None})
        else: await r.fulfill(status=200, headers=H, json=red)
    await ctx.route('**/*', ruta)
    await ctx.route_web_socket('**/*', lambda ws: ws.close())
    kljuc = 'sb-' + SUPA + '-auth-token'
    seed = {'tvlake_ol_profile': json.dumps({'ts': 0, 'data': PROFIL}), 'tvlake_device_last_user': UID, kljuc: json.dumps(sesija(int(time.time()) + traje))}
    if pin: seed['tvlake_saved_user'] = json.dumps({'ime': 'Test', 'prezime': 'Admin', 'pin': '1234'})
    await ctx.add_init_script("navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');const S=" + json.dumps(seed) + ";for(const k in S)localStorage.setItem(k,S[k]);}")
    page = await ctx.new_page(); err = []
    page.on('pageerror', lambda e: err.append(str(e)))
    T['t0'] = time.time()
    await page.goto('http://uie.test/')
    # Profil iz keša se postavlja do 350 ms poslije pokretanja; otvoren tab prije toga ne učitava ništa
    # (korisnik to ne može, tab se tada ne vidi). Na sporom runneru samo "stranica učitana" nije dovoljno.
    await page.wait_for_function('window._startupTiming && _appEntered && !!sbProfile?.is_admin', timeout=60000)
    if cekaj: await page.wait_for_timeout(cekaj * 1000)
    a = time.time()
    await page.evaluate("switchTab('admin')")
    vidio = []
    while time.time() - a < 60:
        s = await page.evaluate("""()=>{const l=document.getElementById('admin-panel-user-list'),t=l?l.innerText:'';const d=document.getElementById('dlg-sheet').classList.contains('show')?document.getElementById('dlg-msg').innerText:'';
          return d?'PIN':l.querySelector('.adm-ime')||/Anić/.test(t)?'SPISAK':/Učitavam|još čekam|Obnavljam|Odaberi tab/.test(t)?'':t.slice(0,120);}""")
        if s and (not vidio or vidio[-1] != s): vidio.append(s)
        if s: break
        await page.wait_for_timeout(150)
    t = round(time.time() - a, 1)
    if not vidio: print('GDJE JE STALO', await page.evaluate("JSON.stringify({t:document.getElementById('admin-panel-user-list').innerText,profil:!!sbProfile?.is_admin,kes:!!sbUser?._cachedStub,brava:sb.auth.lockAcquired,ceka:sb.auth.pendingInLock?.length,obnova:!!sb.auth.refreshingDeferred})"))
    await ctx.close()
    return ime, (vidio or ['NIŠTA'])[0], t, T['log'], err

SUPA = ''
async def main():
    global SUPA
    import re
    SUPA = re.search(r'https://([a-z0-9]+)\.supabase\.co', (ROOT / 'static/js/app/glavni.js').read_text(encoding='utf8') + (ROOT / 'index.html').read_text(encoding='utf8')).group(1)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        S = [('važeća prijava', 3000, lambda s: 0, False, 0, 'SPISAK'),
             ('istekla, obnova traje 6 s', -3600, lambda s: 6, False, 0, 'SPISAK'),
             ('istekla, obnova traje 12 s', -3600, lambda s: 12, False, 0, 'SPISAK'),
             ('istekla, veza se javi poslije 16 s', -3600, lambda s: 'pad' if s < 16 else 0, False, 0, 'SPISAK'),
             ('istekla, token ne važi, PIN zapamćen', -3600, lambda s: 'odbijeno', True, 0, 'SPISAK'),
             ('istekla, server se nikako ne javlja', -3600, lambda s: 'pad', False, 0, 'Prijava se nije mogla obnoviti jer server ne odgovara. Provjeri internet.\n\nPokušaj ponovo'),
             ('istekla, token ne važi, bez PIN-a', -3600, lambda s: 'odbijeno', False, 0, 'PIN'),
             ('istekla, otvoreno poslije 8 s, obnova pala prvih 10 s', -3600, lambda s: 'pad' if s < 10 else 0, False, 8, 'SPISAK')]
        rez = await asyncio.gather(*[slucaj(br, *x[:5]) for x in S])
        lose = 0
        for (ime, v, t, log, err), x in zip(rez, S):
            ok = ''.join(v.split()) == ''.join(x[5].split()) and not err   # innerText skrivenog panela nema prelome; lose += not ok
            print('OK ' if ok else 'PAO', f'{ime}: {v!r} za {t} s', '' if ok else (log, err))
        await br.close()
        if lose: sys.exit(1)
asyncio.run(main())
