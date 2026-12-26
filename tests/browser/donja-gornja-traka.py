"""Plan 1: kad je u donjoj traci samo Lokacija (pregledni nalog), traka je
plutajuće dugme u boji stanja GPS-a. Plan 2: gornja traka s tabovima se na
Karti sakriva jezičkom, izbor se pamti, a drugi tabovi je uvijek imaju.
Nad stvarnim index.html, offline, sa keširanim admin profilom."""
import asyncio, json, mimetypes, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
SNIMI = os.environ.get('SNIMI')


async def pokreni(p, admin, tema='night'):
    prof = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'is_admin': admin, 'sumarija': 'Krupa', 'ime': 'Test', 'prezime': 'Traka'}})
    browser = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
    ctx = await browser.new_context(service_workers='block', viewport={'width': 360, 'height': 740}, device_scale_factor=2 if SNIMI else 1)

    async def route(r):
        url = r.request.url
        if not url.startswith('http://traka.test/'):
            await r.abort(); return
        name = url.split('traka.test/', 1)[1].split('?', 1)[0] or 'index.html'
        f = ROOT / name
        if f.is_file():
            await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
        else:
            await r.fulfill(status=404, body='')
    await ctx.route('**/*', route)
    await ctx.route_web_socket('**/*', lambda ws: ws.close())
    await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
    seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(prof)});localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_field_theme_v1','{tema}');"
    await ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + seed + "}")
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto('http://traka.test/')
    await page.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000)
    await page.wait_for_timeout(600)
    return browser, page, errors


def bb(page, sel):
    return page.evaluate(f"(()=>{{const e=document.querySelector('{sel}');if(!e)return null;const r=e.getBoundingClientRect();return {{x:r.x,y:r.y,w:r.width,h:r.height,vis:getComputedStyle(e).display!=='none'&&r.height>0}}}})()")


async def main():
    async with async_playwright() as p:
        b, page, err = await pokreni(p, True)
        # Plan 1: samo Lokacija → solo-loc pilula
        assert await page.evaluate("document.getElementById('action-bar').classList.contains('solo-loc')"), 'admin: traka nije solo-loc'
        st = await page.evaluate("(()=>{const ab=getComputedStyle(document.getElementById('action-bar'));const l=document.getElementById('ab-loc');const r=l.getBoundingClientRect();return {bg:ab.backgroundColor,pe:ab.pointerEvents,w:r.width,h:r.height,cx:r.x+r.width/2,bc:getComputedStyle(l).borderTopColor,sub:document.getElementById('ab-loc-sub').textContent,subVis:getComputedStyle(document.getElementById('ab-loc-sub')).display}})()")
        assert st['bg'] in ('rgba(0, 0, 0, 0)', 'transparent'), st
        assert st['pe'] == 'none', st
        assert 44 <= st['h'] <= 60 and st['w'] < 240, st
        assert abs(st['cx'] - 180) < 3, st
        assert st['bc'] == 'rgb(239, 68, 68)', ('isključeno nije crveno', st)
        assert st['subVis'] != 'none' and 'isklj' in st['sub'], st
        # klik na kartu pored pilule ne hvata traka
        hit = await page.evaluate("(()=>{const e=document.elementFromPoint(30,700);return e&&!!e.closest('#action-bar')})()")
        assert not hit, 'prazna traka hvata dodir pored pilule'
        if SNIMI: await page.screenshot(path=f'{SNIMI}/p1-off.png')
        # GPS uključen → zeleno
        await page.evaluate("gpsOn=true;lastP={la:44.87,lo:16.15,ac:6};_lastGpsFixTime=Date.now();_updLocBtn&&_updLocBtn();")
        await page.wait_for_timeout(100)
        st2 = await page.evaluate("({bc:getComputedStyle(document.getElementById('ab-loc')).borderTopColor,sub:document.getElementById('ab-loc-sub').textContent})")
        assert st2['bc'] == 'rgb(34, 197, 94)', ('uključeno nije zeleno', st2)
        assert '±6' in st2['sub'], st2
        if SNIMI: await page.screenshot(path=f'{SNIMI}/p1-on.png')
        # popup se otvara dodirom na pilulu
        await page.click('#ab-loc')
        await page.wait_for_timeout(200)
        assert await page.evaluate("getComputedStyle(document.getElementById('ab-loc-popup')).display!=='none'"), 'popup se ne otvara'
        assert await page.evaluate("getComputedStyle(document.getElementById('ab-loc')).visibility") == 'hidden', 'pilula vidljiva uz otvoren prozor'
        gp = await page.evaluate("(()=>{const pr=document.getElementById('ab-loc').getBoundingClientRect();const mr=document.getElementById('ab-loc-popup').getBoundingClientRect();return {pilulaDno:pr.bottom,modalDno:mr.bottom}})()")
        assert abs(gp['modalDno'] - gp['pilulaDno']) <= 2, ('donja ivica prozora nije na mjestu pilule', gp)
        await page.evaluate("_toggleLocPopup()")
        await page.wait_for_timeout(50)
        assert await page.evaluate("getComputedStyle(document.getElementById('ab-loc')).visibility") == 'visible', 'pilula se nije vratila'

        # Dugo držanje: gornja traka se sakriva, traka koordinata ostaje na istom mjestu
        tb = await bb(page, '#tab-bar'); nv = await bb(page, '#nv-badge')
        assert tb['vis'], tb
        nv_top = await page.evaluate("getComputedStyle(document.getElementById('nv-badge')).top")
        assert nv_top == '59px', ('traka koordinata nije ispod gornje trake (v6.0.2)', nv_top)
        # v6.0.2: ista staklena podloga na svim kontrolama nad kartom, trake ~15 % niže
        st3 = await page.evaluate("(()=>{const o={};for(const s of ['#tab-bar','#nv-badge','#ab-loc','#map-zoom-btns','#layer-switch-btn','#tb-btn'])o[s]=[getComputedStyle(document.querySelector(s)).backgroundColor,Math.round(document.querySelector(s).getBoundingClientRect().height)];return o})()")
        for k, v in st3.items():
            assert v[0] == 'rgba(10, 18, 30, 0.11)', (k, v)
        assert st3['#tab-bar'][1] <= 51 and st3['#nv-badge'][1] <= 30, st3
        async def drzi(sel, ms=750):
            b_ = await bb(page, sel)
            await page.mouse.move(b_['x'] + 8, b_['y'] + b_['h'] / 2)
            await page.mouse.down(); await page.wait_for_timeout(ms); await page.mouse.up()
            await page.wait_for_timeout(200)
        # kratak dodir na traku ne sakriva
        await drzi('#tab-bar', 150)
        assert (await bb(page, '#tab-bar'))['vis'], 'kratak dodir sakrio traku'
        await page.evaluate("closeMenuDropdown()")
        await page.evaluate("toggleMenuDropdown()")  # kao touchstart na Meni prije dugog držanja
        await drzi('#tab-bar')
        assert await page.evaluate("document.getElementById('menu-dropdown').style.display") == 'none', 'Meni ostao otvoren poslije dugog držanja'
        await drzi('#tab-bar')
        assert not (await bb(page, '#tab-bar'))['vis'], 'dugo držanje nije sakrilo traku'
        assert not (await bb(page, '#nv-badge'))['vis'], 'traka koordinata nije sakrivena zajedno sa gornjom'
        assert await page.evaluate("localStorage.getItem('tvlake_tabbar_skrivena')==='1'")
        # v6.8.1: strelica sakriva i dugmad ispod sebe; zum ostaje
        for sel in ['#layer-switch-btn', '#map-fav-btn', '#oznake-btn']:
            assert not (await bb(page, sel))['vis'], ('dugme ispod strelice ostalo', sel)
        assert (await bb(page, '#map-zoom-btns'))['vis'], 'zum nije smio nestati'
        assert await page.evaluate("_activeTab") == 'karta', 'klik poslije dugog držanja promijenio tab'
        assert (await bb(page, '#tb-btn'))['y'] <= 10, 'dugme nije na vrhu uz sakrivene trake'
        # offline tačka na dugmetu za trake
        await page.evaluate("_setOfflineMode(true)")
        await page.wait_for_timeout(100)
        dot = await page.evaluate("(()=>{const c=getComputedStyle(document.getElementById('tb-btn'),'::after');return {d:c.content,bg:c.backgroundColor}})()")
        assert dot['d'] != 'none' and dot['bg'] == 'rgb(220, 38, 38)', dot
        if SNIMI: await page.screenshot(path=f'{SNIMI}/p2-skrivena.png')
        # drugi tab → sakrivena traka ostaje sakrivena, jezičak je vraća (v6.0.6)
        await page.evaluate("switchTab('teren')")
        await page.wait_for_timeout(150)
        assert (await bb(page, '#tab-bar'))['vis'], 'obican prelaz tabova mora vratiti traku'
        await page.evaluate("switchTab('karta')")
        await page.wait_for_timeout(100)
        # prelaz iz Menija sam sakrije traku, jezičak je vraća (v6.0.7)
        await page.evaluate("document.getElementById('menu-dropdown').style.display='block'; switchTab('teren'); closeMenuDropdown()")
        await page.wait_for_timeout(150)
        assert not (await bb(page, '#tab-bar'))['vis'], 'iz Menija traka nije sakrivena'
        assert (await bb(page, '#tb-x'))['vis'], 'nema jezička'
        await page.click('#tb-x')
        await page.wait_for_timeout(150)
        assert await page.evaluate("_activeTab") == 'karta', 'X nije vratio na kartu'
        await page.evaluate("switchTab('karta')")
        await page.wait_for_timeout(150)
        await page.evaluate("switchTab('karta')")
        await page.wait_for_timeout(150)
        assert not (await bb(page, '#tab-bar'))['vis'], 'izbor se nije zapamtio'
        # dugme vraća obje trake
        await page.click('#tb-btn')
        await page.wait_for_timeout(150)
        assert (await bb(page, '#tab-bar'))['vis'] and (await bb(page, '#nv-badge'))['vis'], 'dugme nije vratilo trake'
        for sel in ['#layer-switch-btn', '#map-fav-btn', '#oznake-btn']:
            assert (await bb(page, sel))['vis'], ('dugme se nije vratilo', sel)
        # v6.8.1: dugme za karte je sličica karte, na satelitskoj podlozi satelit
        slicica = "getComputedStyle(document.getElementById('layer-switch-btn'),'::before').backgroundImage"
        await page.evaluate("setLayer('⛰ Topo')")
        await page.wait_for_timeout(200)
        karta = await page.evaluate(slicica)
        await page.evaluate("setLayer('🛰 Satelit')")
        await page.wait_for_timeout(200)
        satelit = await page.evaluate(slicica)
        assert karta.startswith('url(') and satelit.startswith('url(') and karta != satelit, (karta[:60], satelit[:60])
        assert await page.evaluate("getComputedStyle(document.querySelector('#layer-switch-btn > *')).display") == 'none'
        await page.evaluate("setLayer('⛰ Topo')")
        await page.wait_for_timeout(200)
        assert await page.evaluate(slicica) == karta
        assert await page.evaluate("getComputedStyle(document.getElementById('tb-btn'),'::after').content") == 'none', 'tačka uz vidljivu traku'
        await page.click('#tb-btn')
        await page.wait_for_timeout(150)
        assert not (await bb(page, '#tab-bar'))['vis'], 'dugme nije sakrilo trake'
        if SNIMI: await page.screenshot(path=f'{SNIMI}/p2-dugme.png')
        await page.click('#tb-btn')
        await page.evaluate("_setOfflineMode(false)")
        assert not err, err
        await b.close()

        # Obični projektant: puna traka, nije solo
        b, page, err = await pokreni(p, False)
        assert not await page.evaluate("document.getElementById('action-bar').classList.contains('solo-loc')"), 'projektant ne smije imati solo-loc'
        ab = await page.evaluate("(()=>{const e=document.getElementById('action-bar');return [getComputedStyle(e).backgroundColor,Math.round(e.getBoundingClientRect().height)]})()")
        assert ab[0] == 'rgba(10, 18, 30, 0.11)' and ab[1] <= 52, ('donja traka', ab)
        # v6.0.3: preko cijelog ekrana (3D teren, Štampa, GPS kontrole doznake) donja traka mora nestati
        for k in ['t3-otvoren', 'stampa-on', 'doz-gps-controls-on']:
            await page.evaluate(f"document.body.classList.add('{k}')")
            d = await page.evaluate("getComputedStyle(document.getElementById('action-bar')).display")
            assert d == 'none', ('donja traka ostaje uz ' + k, d)
            await page.evaluate(f"document.body.classList.remove('{k}')")
        assert not err, err
        await b.close()

        # Dnevna tema: pilula i jezičak
        b, page, err = await pokreni(p, True, 'day')
        bc = await page.evaluate("getComputedStyle(document.getElementById('ab-loc')).borderTopColor")
        assert bc == 'rgb(220, 38, 38)', bc
        if SNIMI: await page.screenshot(path=f'{SNIMI}/p1-dan.png')
        await b.close()
        print('✓ donja traka (solo Lokacija) i sakrivanje gornje trake')

asyncio.run(main())
