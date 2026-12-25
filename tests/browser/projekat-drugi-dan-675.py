"""v6.7.5: jučer rađen projekat, danas slab signal i istekla prijava. Server na upit bez prijave vraća
PRAZAN spisak bez greške; telefon ne smije zbog toga izgubiti projekte, aktivni odjel ni vlake.
Stvarni index.html i stvarna Supabase biblioteka, lažan je samo server."""
import asyncio, json, mimetypes, os, time, base64
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PID = '33333333-3333-4333-8333-333333333333'
PROJ = {'id': PID, 'odjel': '105', 'gj': 'Gomila', 'povrsina': 40, 'datum': '2026-12-24', 'korisnik_id': UID, 'sumarija': 'Krupa', 'clanovi': []}
VLAKA = {'id': '44444444-4444-4444-8444-444444444444', 'nm': 'T1', 'br': 1, 'kr': 0, 'boja': '#f97316', 'projekt_id': PID, 'korisnik_id': UID, 'sumarija': 'Krupa', 'rev': 1,
         'updated_at': '2026-12-24T10:00:00Z', 'pts': [{'la': 44.9 + i * 1e-4, 'lo': 16.1, 'al': 300} for i in range(40)]}
PROFIL = {'id': UID, 'odobren': True, 'ime': 'Test', 'prezime': 'Projektant', 'is_admin': False, 'sumarija': 'Krupa'}


def jwt(do):
    b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': UID, 'exp': do, 'role': 'authenticated', 'aud': 'authenticated'}) + '.eA'


def sesija(do):
    return {'access_token': jwt(do), 'refresh_token': 'r1', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': do, 'user': {'id': UID, 'email': 'a@b.c', 'aud': 'authenticated'}}


async def slucaj(p, ime, sess, osvjezi, ocekuj_projekat=True, server_projekti=None):
    """osvjezi: 'pad' (mreža), 'odbijeno' (token više ne važi), 'ok'."""
    br = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
    ctx = await br.new_context(service_workers='block', viewport={'width': 390, 'height': 800})
    anonimni, osvj = [], {'v': osvjezi}
    H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}

    async def ruta(r):
        u, rq = urlparse(r.request.url), r.request
        if u.netloc == 'uie.test':
            f = ROOT / (u.path.lstrip('/') or 'index.html')
            if f.is_file(): await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
            else: await r.fulfill(status=404, body='')
            return
        if 'supabase.co' not in u.netloc: await r.abort(); return
        if rq.method == 'OPTIONS': await r.fulfill(status=204, headers=H); return
        if u.path.startswith('/auth/v1/token'):
            if osvj['v'] == 'pad': await r.abort()
            elif osvj['v'] == 'odbijeno': await r.fulfill(status=400, headers=H, json={'code': 'refresh_token_not_found', 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token'})
            else: await r.fulfill(status=200, headers=H, json=sesija(int(time.time()) + 3600))
            return
        if u.path.startswith('/auth/'): await r.fulfill(status=200, headers=H, json={'id': UID}); return
        a = rq.headers.get('authorization', '')
        prijavljen = a.count('.') == 2
        t = u.path.rsplit('/', 1)[-1]
        if not prijavljen: anonimni.append(rq.method + ' ' + t)
        red = []
        if prijavljen: red = [] if rq.method == 'GET' and '&offset=' in '&' + u.query and 'offset=0' not in u.query else {'projekti': [PROJ] if server_projekti is None else server_projekti, 'vlake': [VLAKA], 'korisnici': [PROFIL]}.get(t, [])
        if 'vnd.pgrst.object' in rq.headers.get('accept', ''):
            if red: await r.fulfill(status=200, headers=H, json=red[0])
            else: await r.fulfill(status=406, headers=H, json={'code': 'PGRST116', 'message': 'no rows', 'details': '', 'hint': None})
        else: await r.fulfill(status=200, headers=H, json=red if rq.method == 'GET' else [])
    await ctx.route('**/*', ruta)
    await ctx.route_web_socket('**/*', lambda ws: ws.close())
    ls = {'tvlake_ol_profile': {'ts': 0, 'data': PROFIL}, 'tvlake_ol_projekti': {'ts': 0, 'data': [PROJ]}, 'tvlake_ol_vlake': {'ts': 0, 'data': [VLAKA]}, 'tvlake_local_vlake': [VLAKA]}
    if sess: ls['sb-djguplhaayjvwmdlxevx-auth-token'] = sess
    seed = ''.join(f"localStorage.setItem({json.dumps(k)},{json.dumps(json.dumps(v))});" for k, v in ls.items())
    seed += f"localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_akt_proj','{PID}');"
    await ctx.add_init_script("navigator.geolocation.watchPosition=()=>1;if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');" + seed + "}")
    g = await ctx.new_page(); err = []
    g.on('pageerror', lambda e: err.append(str(e)))
    STANJE = "()=>({p:_projekti.map(x=>x.odjel),akt:_aktivniProjektId,kes:(_OL.load(_OL.PROJEKTI)||[]).length,v:vlake.length,vkes:(_OL.load(_OL.VLAKE)||[]).length})"
    ok = {'p': ['105'], 'akt': PID, 'kes': 1, 'v': 1, 'vkes': 1}
    los = []
    for krug in ('prvo otvaranje', 'ponovno otvaranje'):
        await g.goto('http://uie.test/')
        await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000)
        await g.wait_for_timeout(1200)
        if ocekuj_projekat and await g.evaluate(STANJE) != ok: los.append((ime, krug, 'nije vidljivo odmah', await g.evaluate(STANJE)))
        await g.wait_for_timeout(5300)
        s = await g.evaluate(STANJE)
        if ocekuj_projekat and s != ok: los.append((ime, krug, s))
        if not ocekuj_projekat and s['p']: los.append((ime, krug, s))
    if ocekuj_projekat and not los:
        await g.evaluate("switchTab('projekat')"); await g.wait_for_timeout(200)
        t = await g.inner_text('#pd-title')
        if t != 'Odjel 105': los.append((ime, 'tab', t))
    if ime == 'važeća':   # prijava istekne usred rada, signal slab, pa aplikacija osvježi podatke; zatim se prijava obnovi
        osvj['v'] = 'pad'
        await g.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.expires_at=1;s.expires_in=0;localStorage.setItem(k,JSON.stringify(s))}", 'sb-djguplhaayjvwmdlxevx-auth-token')
        await g.evaluate("()=>{void _reloadCoreData()}"); await g.wait_for_timeout(4000)
        if await g.evaluate(STANJE) != ok: los.append((ime, 'istekla usred rada', await g.evaluate(STANJE)))
        osvj['v'] = 'ok'; await g.evaluate("async()=>{await sb.auth.refreshSession();await _reloadCoreData()}")
        if await g.evaluate(STANJE) != ok or await g.evaluate("!!sbUser._cachedStub"): los.append((ime, 'poslije obnove', await g.evaluate(STANJE)))
    if osvjezi == 'odbijeno':   # slanje bez prijave traži PIN umjesto da tiho ne uradi ništa
        await g.evaluate("void serverPosalji()"); await g.wait_for_timeout(600)
        if 'PIN' not in await g.inner_text('#dlg-sheet'): los.append((ime, 'slanje ne traži PIN'))
    citanja = sorted({x for x in anonimni if x.startswith('GET')})
    if citanja: los.append((ime, 'upiti bez prijave', citanja))
    if err: los.append((ime, err))
    await br.close()
    return los


async def main():
    sad = int(time.time())
    async with async_playwright() as p:
        r = await asyncio.gather(
            slucaj(p, 'istekla, slab signal', sesija(sad - 40000), 'pad'),
            slucaj(p, 'istekla, odbijena', sesija(sad - 40000), 'odbijeno'),
            slucaj(p, 'samo profil', None, 'pad'),
            slucaj(p, 'istekla, obnovljena', sesija(sad - 40000), 'ok'),
            slucaj(p, 'važeća', sesija(sad + 3000), 'ok'))
    los = [x for y in r for x in y]
    for x in los: print('PAO', x)
    assert not los
    print('OK drugi dan: projekat, aktivni odjel i vlake ostaju i kad prijava istekne na slabom signalu')

if __name__ == '__main__':
    asyncio.run(main())
