"""EDITOR izgleda (v6.1.0): admin mijenja gornju/donju traku po profilu, pregled je
uživo, a sačuvan izgled (iz keša) važi za korisnika tog profila.
Nad stvarnim index.html, offline, sa keširanim profilom."""
import asyncio, json, mimetypes, os
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
SNIMI = os.environ.get('SNIMI')


async def pokreni(p, prof_data, extra_ls=None):
    prof = json.dumps({'ts': 0, 'data': dict({'id': UID, 'odobren': True, 'ime': 'Test', 'prezime': 'Editor'}, **prof_data)})
    browser = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
    ctx = await browser.new_context(service_workers='block', viewport={'width': 390, 'height': 800}, device_scale_factor=2 if SNIMI else 1)

    async def route(r):
        url = r.request.url
        if not url.startswith('http://uie.test/'):
            await r.abort(); return
        name = url.split('uie.test/', 1)[1].split('?', 1)[0] or 'index.html'
        f = ROOT / name
        if f.is_file():
            await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
        else:
            await r.fulfill(status=404, body='')
    await ctx.route('**/*', route)
    await ctx.route_web_socket('**/*', lambda ws: ws.close())
    await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
    seed = f"localStorage.setItem('tvlake_ol_profile',{json.dumps(prof)});localStorage.setItem('tvlake_device_last_user','{UID}');localStorage.setItem('tvlake_field_theme_v1','night');"
    for k, v in (extra_ls or {}).items():
        seed += f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});"
    await ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + seed + "}")
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await page.goto('http://uie.test/')
    await page.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=60000)
    await page.wait_for_timeout(500)
    return browser, page, errors


TAB = "(()=>{const b=document.querySelector('#tab-bar .tab-btn:not(.active)');const s=getComputedStyle(b);return {c:s.color,r:s.borderTopLeftRadius,bg:s.backgroundColor}})()"


async def popupi(page):
    for dugme, pop in (('#ab-loc', 'ab-loc-popup'), ('#ab-izmjeri', 'ab-izmjeri-menu')):
        await page.click(dugme)
        await page.wait_for_timeout(250)
        r = await page.evaluate(f"(()=>{{const r=document.getElementById('{pop}').getBoundingClientRect(),a=document.getElementById('action-bar').getBoundingClientRect();return {{top:r.top,bottom:r.bottom,h:r.height,left:r.left,right:r.right,bar:a.top}}}})()")
        assert r['h'] > 20 and r['top'] >= 0 and r['bottom'] <= r['bar'] + 1 and r['left'] >= 0 and r['right'] <= 391, (dugme, r)
        # v6.1.6: prozor mora imati širinu trake, ne širinu svog dugmeta (sklopljen prozor na telefonu)
        assert r['right'] - r['left'] >= 300, (dugme, 'prozor sklopljen', r)
        x = await page.evaluate(f"(()=>{{const e=document.getElementById('{pop}'),r=e.getBoundingClientRect();const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(t)?'':(t&&(t.id||t.outerHTML.slice(0,150)))}})()")
        assert not x, (dugme, x, 'prozor prekriven ili odsječen', r)
        await page.evaluate(f"document.getElementById('{pop}').style.display='none'")


# Otvori dio ekrana i podtab
GO = "([t,p])=>{document.querySelector(`#uie-bg button[data-a=tab][data-v=${t}]`).click();document.querySelector(`#uie-bg button[data-a=pod][data-v=${p}]`).click()}"
SVI = "[...document.querySelectorAll('#uie-bg button[data-a=tab]')].flatMap(t=>{const v=t.dataset.v;document.querySelector(`#uie-bg button[data-a=tab][data-v=${v}]`).click();return [...document.querySelectorAll('#uie-bg button[data-a=pod]')].map(p=>[v,p.dataset.v])})"


async def nove_mogucnosti(page):
    """v7.2.0: dodir trake, nijansa, ponovi, prije, stavke Menija, raniji izgledi."""
    BOJA = "getComputedStyle(document.querySelector('#tab-bar .tab-btn:not(.active):not(#admin-tab-btn)')).backgroundColor"
    ED = "UiEditor._stanje().ed"
    await page.add_style_tag(content='*{transition:none!important}')
    # dodir na traku otvara njene boje i NE pokreće tab; isto prstom
    await page.evaluate(GO, ['meni', 'sabloni'])
    await page.click('#btn-projekat, #tab-bar .tab-btn >> nth=2')
    assert await page.evaluate(f"[{ED}.tab,{ED}.pod,{ED}.boja,_activeTab].join()") == 'gornja,boje,btnBg,karta', await page.evaluate(f"[{ED}.tab,{ED}.pod,{ED}.boja,_activeTab].join()")
    await page.click('#admin-tab-btn'); assert await page.evaluate(ED + '.boja') == 'korBg'
    await page.click('#layer-switch-btn')
    assert await page.evaluate(ED + '.tab') == 'karta' and not await page.evaluate("getComputedStyle(document.getElementById('layer-sheet')).display!=='none'"), 'dugme na karti ne smije otvoriti karte'
    # nijansa: polazi od osnovne boje, vlastita boja ostaje u nizu zadnjih
    await page.evaluate(GO, ['gornja', 'boje'])
    await page.click("#uie-bg button[data-a=boja][data-v=btnBg]")
    await page.click("#uie-bg button[data-a=paleta][data-v='#5f7f63']")
    osnova = await page.evaluate(BOJA)
    KL = "v=>{const i=document.querySelector('#uie-bg input[data-k=nijansa]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}"
    for v in (40, -40, 0):
        await page.evaluate(KL, v)
        n = await page.evaluate(ED + '.nacrti.admin.gornja.btnBg')
        assert (n == '#5f7f63') == (v == 0), (v, n)
    await page.evaluate(KL, 40)
    svjetla = await page.evaluate(ED + '.nacrti.admin.gornja.btnBg')
    assert await page.locator(f"#uie-bg button[data-a=paleta][data-v='{svjetla}']").count() == 1, 'zadnja boja se nudi ponovo'
    # Poništi / Ponovi
    sad = await page.evaluate(BOJA)
    await page.click("#uie-bg button[data-a=ponisti]"); assert await page.evaluate(BOJA) != sad
    await page.click("#uie-bg button[data-a=ponovi]"); assert await page.evaluate(BOJA) == sad
    assert await page.locator("#uie-bg button[data-a=ponovi]").is_disabled()
    # Prije: dok se drži vidi se izgled koji korisnici imaju sada
    p = await page.locator("#uie-bg button[data-a=prije]").bounding_box()
    await page.mouse.move(p['x'] + 10, p['y'] + 10); await page.mouse.down()
    assert not await page.evaluate("document.getElementById('ui-izgled-css')")
    await page.mouse.up(); assert await page.evaluate(BOJA) == sad
    # Stavke Menija po profilu: sklonjeno se ne vidi, pretraga ga nalazi, šablon izbor ne mijenja
    await page.evaluate(GO, ['meni', 'stavke'])
    assert await page.locator('#uie-bg input[data-st=izvjestaji]').count() == 1, 'admin ima sedmične izvještaje'
    await page.uncheck('#uie-bg input[data-st=granice]'); await page.uncheck('#uie-bg input[data-st=s_proj]')
    assert await page.locator('#uie-bg input[data-st=stampa]').is_disabled()
    await page.click("#uie-bg button[data-a=pod][data-v=sabloni]"); await page.click("#uie-bg button[data-a=mstil] >> nth=1")
    assert await page.evaluate(ED + '.nacrti.admin.meni.skrij.join()') == 'granice,s_proj'
    VID = "q=>{const e=document.querySelector('#menu-dropdown '+q);return !!e&&e.getBoundingClientRect().height>0}"
    await page.click("#uie-bg button[data-a=pogled]"); await page.locator('#menu-dropdown').wait_for(state='visible')
    G, K = '[onclick*=openGraniceModal]', '[onclick*=showTemModal]'
    assert [await page.evaluate(VID, x) for x in (G, K, '.mdrop-sek-proj')] == [False, True, False]
    await page.fill('#menu-trazi', 'granice'); assert await page.evaluate(VID, G), 'pretraga nalazi sklonjenu stavku'
    await page.fill('#menu-trazi', ''); assert not await page.evaluate(VID, G)
    await page.click('#uie-nazad')
    # Raniji izgled ostaje poslije čuvanja i može se vratiti
    await page.evaluate("()=>{const o=UiEditor._stanje();o.sve.admin=UiEditor.normalizuj({gornja:{btnBg:'#112233',btnAlfa:100}});window.__rpc=sb;sb={rpc:async()=>({error:null})};window.__nav=Object.getOwnPropertyDescriptor(window,'navigator');Object.defineProperty(window,'navigator',{value:{onLine:true},configurable:true})}")
    await page.click("#uie-bg button[data-a=sacuvaj]")
    await page.wait_for_function("document.getElementById('uie-status').textContent.startsWith('Sačuvano')")
    await page.evaluate("()=>{sb=window.__rpc;Object.defineProperty(window,'navigator',window.__nav)}")
    await page.evaluate(GO, ['sabloni', 'vise'])
    if SNIMI: await page.screenshot(path=os.path.join(SNIMI, 'ed-historija.png'))
    await page.click("#uie-bg button[data-a=vrati]")
    assert await page.evaluate(BOJA) == 'rgb(17, 34, 51)'
    await page.evaluate("()=>{delete UiEditor._stanje().sve.admin}")


async def main():
    async with async_playwright() as p:
        b, page, err = await pokreni(p, {'is_admin': True, 'sumarija': 'Krupa'})
        assert await page.evaluate("getComputedStyle(document.getElementById('menu-editor-item')).display!=='none'"), 'admin ne vidi EDITOR'
        KOR = "(()=>{const s=getComputedStyle(document.getElementById('admin-tab-btn'));return [s.backgroundColor,s.color,s.display!=='none'].join('|')})()"
        assert await page.evaluate(KOR) == 'rgb(176, 141, 87)|rgb(20, 24, 29)|true', ('Korisnici je oker', await page.evaluate(KOR))
        prije = await page.evaluate(TAB)
        assert await page.evaluate("['vlaka-picker','dlg-sheet'].every(i=>getComputedStyle(document.getElementById(i)).boxShadow==='none')"), 'sjena zatvorenog lista tamni donju traku'
        await page.evaluate("UiEditor.otvori()")
        await page.locator('#uie-bg .uie-sh').wait_for(state='visible')
        await page.click("#uie-bg button[data-a=profil][data-v=admin]")
        await page.evaluate(GO, ['gornja', 'boje'])
        assert await page.locator('#uie-bg input[data-c]:checked').count() == 0, 'zadano se mijenja samo izabrani dio'
        # niži prozor: dugmad na karti ostaju vidljiva dok se mijenjaju
        assert await page.evaluate("document.querySelector('#uie-bg .uie-sh').getBoundingClientRect().top>=document.getElementById('oznake-btn').getBoundingClientRect().bottom"), 'editor prekriva dugmad na karti'
        await page.wait_for_timeout(600)
        traka = await page.evaluate(TAB)
        await page.click("#uie-bg button[data-a=boja][data-v=korBg]")
        await page.click("#uie-bg button[data-a=paleta][data-v='#9cc4dc']")
        await page.wait_for_timeout(600)
        assert (await page.evaluate(KOR)).startswith('rgb(156, 196, 220)|rgb(20, 24, 29)'), await page.evaluate(KOR)
        assert await page.evaluate(TAB) == traka, 'boja dugmeta Korisnici ne mijenja ostatak trake'
        if SNIMI: await page.screenshot(path=SNIMI + '/editor-korisnici.png')
        await page.evaluate(GO, ['gornja', 'sabloni'])
        await page.click("#uie-bg button[data-a=tstil] >> nth=3")
        await page.wait_for_timeout(600)
        assert (await page.evaluate(KOR)).startswith('rgb(156, 196, 220)'), 'šablon trake zadržava izabranu boju'
        await page.click("#uie-bg button[data-a=zadano]")
        await page.wait_for_timeout(600)
        assert (await page.evaluate(KOR)).startswith('rgb(176, 141, 87)'), 'Zadano vraća oker'
        await page.evaluate(GO, ['gornja', 'oblik'])
        await page.click("#uie-bg button[data-a=oblik][data-v='999']")
        await page.evaluate(GO, ['gornja', 'boje'])
        await page.click("#uie-bg button[data-a=boja][data-v=slova]")
        await page.evaluate("(()=>{const i=document.querySelector('#uie-bg input[type=color][data-k=slova]');i.value='#ff00ff';i.dispatchEvent(new Event('input',{bubbles:true}))})()")
        await page.wait_for_timeout(600)  # .tab-btn ima transition na boji
        poslije = await page.evaluate(TAB)
        assert poslije['c'] == 'rgb(255, 0, 255)', (prije, poslije)
        assert poslije['r'] == '999px', poslije
        # panel ne prekriva trake: gornja i donja ostaju vidljive za pregled
        sh = await page.evaluate("(()=>{const s=document.querySelector('#uie-bg .uie-sh').getBoundingClientRect(),t=document.getElementById('tab-bar').getBoundingClientRect();return {top:s.top,tb:t.bottom}})()")
        assert sh['top'] >= sh['tb'] - 1, sh
        hs = await page.evaluate("(()=>{const b=document.querySelector('#uie-bg .uie-body');return b.scrollWidth>b.clientWidth+1})()")
        assert not hs, 'horizontalni skrol u editoru'
        status = await page.text_content('#uie-status')
        assert 'Nesačuvano' in status, status
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-admin.png'))
        # Više ciljeva odjednom: ista boja ide na donju traku i dugmad na karti
        await page.check('#uie-bg input[data-c=donja]')
        await page.check('#uie-bg input[data-c=karta]')
        await page.click("#uie-bg button[data-a=boja][data-v=slova]")
        await page.click("#uie-bg button[data-a=paleta][data-v='#9cc4dc']")
        await page.wait_for_timeout(600)
        boje = await page.evaluate("['#tab-bar .tab-btn:not(.active)','#action-bar > button, #action-bar #ab-loc','#layer-switch-btn'].map(s=>getComputedStyle(document.querySelector(s)).color)")
        assert boje == ['rgb(156, 196, 220)'] * 3, boje
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-vise.png'))
        # Podtab Meni: pregled na pravom Meniju i povratak
        await page.evaluate(GO, ['meni', 'sabloni'])
        # v6.2.2: 6 šablona Menija — svaki provjeren na PRAVOM Meniju: raspored, čitljivost, ništa odsječeno, Ažuriraj zlatan
        sab = await page.evaluate("[...document.querySelectorAll('#uie-bg button[data-a=mstil]')].map(b=>b.dataset.v)")
        assert len(sab) == 12, sab
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'mstil-izbor.png'))
        trake_prije, rasporedi = await page.evaluate(TAB), set()
        for sirina in (360, 390):
            await page.set_viewport_size({'width': sirina, 'height': 800})
            for k in sab:
                await page.click(f"#uie-bg button[data-a=mstil][data-v={k}]")
                assert await page.get_attribute(f"#uie-bg button[data-a=mstil][data-v={k}]", 'aria-pressed') == 'true', k
                await page.click("#uie-bg button[data-a=pogled]")
                await page.locator('#menu-dropdown').wait_for(state='visible')
                await page.evaluate("document.querySelectorAll('#menu-dropdown .mdrop-section').forEach(e=>e.classList.remove('sklop'));document.getElementById('menu-racun').open=true")
                await page.wait_for_timeout(350)
                r = await page.evaluate("""(()=>{const M=document.getElementById('menu-dropdown'),B=M.getBoundingClientRect(),o=[];
                  const rgb=c=>c.match(/[\\d.]+/g).map(Number),l=c=>{const f=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
                  const pod=e=>{for(;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c.length<4||c[3]>.95)return c}return [0,0,0]};
                  const k=e=>{const a=l(rgb(getComputedStyle(e).color)),b=l(pod(e));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
                  let n=0;M.querySelectorAll('.mdrop-item,.mdrop-hdr,.mdrop-tema,#menu-user-btn,.mdrop-odjava').forEach(b=>{const r=b.getBoundingClientRect();if(!r.width)return;n++;const t=b.querySelector('.mdrop-lbl,#menu-user-label')||b;
                    if(b.matches('.mdrop-item')&&r.height<44||r.left<B.left-1||r.right>B.right+1||b.scrollWidth>b.clientWidth+1||k(t)<4.5)o.push([b.id||b.textContent.trim().slice(0,22),Math.round(r.height),b.scrollWidth-b.clientWidth,+k(t).toFixed(1)])});
                  const s=M.querySelector('.mdrop-sek-karte'),i=s.querySelector('.mdrop-item:not(#menu-ucitaj-kartu)'),c=getComputedStyle(i);
                  return {o,n,az:getComputedStyle(document.getElementById('menu-azuriraj')).backgroundColor,ras:[getComputedStyle(s).gridTemplateColumns.split(' ').length,c.flexDirection,getComputedStyle(i.querySelector('.mdrop-ico')).borderRadius,c.backgroundColor==='rgba(0, 0, 0, 0)'].join()}})()""")
                # v7.2.4: šabloni ne smiju biti u jednom tonu — pločica se mora odvojiti od podloge, a ikona od pločice
                j = await page.evaluate("""(()=>{const rgb=c=>c.match(/[\\d.]+/g).map(Number),l=c=>{const f=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]},
                  od=(a,b)=>{a=l(rgb(a));b=l(rgb(b));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)},pod=e=>{for(;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor,q=rgb(c);if(q.length<4||q[3]>.95)return c}return 'rgb(0,0,0)'},M=document.getElementById('menu-dropdown'),o=[];
                  for(const k of ['karte','teren','proj']){const i=[...M.querySelectorAll('.mdrop-sek-'+k+' .mdrop-item:not(#menu-ucitaj-kartu)')].find(x=>x.offsetWidth&&!x.querySelector('.dm-map-art')),c=i.querySelector('.mdrop-ico'),p=pod(i),s=pod(i.parentElement),r=parseFloat(getComputedStyle(i).borderTopWidth)?getComputedStyle(i).borderTopColor:p;
                    o.push([Math.max(od(p,s),od(r,s),od(s,pod(M.querySelector('.mdrop-top')))),od(pod(c),p),od(getComputedStyle(c).color,pod(c))].map(x=>+x.toFixed(2)))}return o})()""")
                assert all(x[1] >= 2.5 and x[2] >= 4.5 for x in j), (k, 'ikona, pločica i crtež moraju se razlikovati', j)
                assert max(j[0][0], j[0][1] if r['ras'].endswith('true') else 0) >= 1.3, (k, 'pločica se stapa sa sekcijom', j)
                assert not r['o'] and r['n'] > 25, (sirina, k, r['o'], r['n'])
                assert r['az'] == 'rgb(224, 172, 43)', (k, r['az'])
                rasporedi.add(r['ras'])
                if SNIMI and sirina == 390:
                    await page.screenshot(path=os.path.join(SNIMI, f'mstil-{k}.png'))
                await page.click('#uie-nazad')
        assert sum(x.endswith('true') for x in rasporedi) >= 2, ('lista i krugovi su bez okvira pločice', rasporedi)
        assert len(rasporedi) >= 6, ('šabloni moraju imati različit raspored', rasporedi)
        assert await page.evaluate(TAB) == trake_prije, 'šablon Menija ne smije dirati trake'
        await page.evaluate(GO, ['meni', 'boje'])
        await page.click("#uie-bg button[data-a=paleta][data-v='#b08d57']")
        await page.evaluate(GO, ['meni', 'oblik'])
        await page.click("#uie-bg button[data-a=izgled][data-v=plocice]")
        await page.click("#uie-bg button[data-a=kolone][data-v='2']")
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-meni-tab.png'))
        await page.click("#uie-bg button[data-a=pogled]")
        await page.locator('#menu-dropdown').wait_for(state='visible')
        await page.wait_for_timeout(600)
        m = await page.evaluate("(()=>{const q=s=>getComputedStyle(document.querySelector('#menu-dropdown '+s));return {c:q('#menu-editor-item').color,k:q('.mdrop-sek-karte').gridTemplateColumns.split(' ').length}})()")
        assert m == {'c': 'rgb(176, 141, 87)', 'k': 2}, m
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-meni.png'))
        await page.click('#uie-nazad')
        assert await page.evaluate("getComputedStyle(document.getElementById('menu-dropdown')).display==='none'&&getComputedStyle(document.getElementById('uie-bg')).display!=='none'")
        # Projektant: editor privremeno pokazuje njegovu donju traku, "Sve" mijenja sve
        await page.click("#uie-bg button[data-a=profil][data-v=projektant]")
        await page.evaluate(GO, ['gornja', 'boje'])
        await page.check('#uie-bg input[data-c=donja]')
        await page.check('#uie-bg input[data-c=karta]')
        await page.click("#uie-bg button[data-a=boja][data-v=btnBg]")
        await page.click("#uie-bg button[data-a=paleta][data-v='#5f7f63']")
        await page.wait_for_timeout(600)
        bg = await page.evaluate("['#tab-bar .tab-btn:not(.active)','#action-bar #btragovi','#action-bar #ab-loc','#action-bar #ab-izmjeri','#layer-switch-btn'].map(s=>getComputedStyle(document.querySelector(s)).backgroundColor)")
        assert all(x.startswith('rgba(95, 127, 99') or x.startswith('rgb(95, 127, 99') for x in bg), bg
        assert await page.locator('#action-bar #btragovi').is_visible(), 'projektantova donja traka'
        # Šabloni: jedan dodir mijenja sve; Poništi vraća
        await page.evaluate(GO, ['sabloni', 'gotovi'])
        assert await page.locator('#uie-bg button[data-a=sablon]').count() == 12
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-sabloni.png'))
        boje = "['#tab-bar .tab-btn:not(.active)','#action-bar #btragovi','#layer-switch-btn'].map(s=>getComputedStyle(document.querySelector(s)).color)"
        await page.click("#uie-bg button[data-a=sablon][data-v=nebo]")
        await page.wait_for_timeout(600)
        assert await page.evaluate(boje) == ['rgb(31, 47, 58)'] * 3
        if SNIMI:
            await page.evaluate("document.querySelector('#uie-bg').style.display='none'")
            await page.screenshot(path=os.path.join(SNIMI, 'ui-sablon-nebo.png'))
            await page.evaluate("document.querySelector('#uie-bg').style.display=''")
        await page.click("#uie-bg button[data-a=ponisti]")
        await page.wait_for_timeout(600)
        assert await page.evaluate(boje) != ['rgb(31, 47, 58)'] * 3
        # v6.4.5: šablon samo na jedan dio, filter tona, svi šabloni čitki na pravoj karti
        await page.click("#uie-bg button[data-a=dio][data-v=karta]")
        prije_t = await page.evaluate(TAB)
        await page.click("#uie-bg button[data-a=sablon][data-v=bakar]")
        await page.wait_for_timeout(600)
        assert await page.evaluate("getComputedStyle(document.querySelector('#layer-switch-btn')).color") == 'rgb(251, 233, 221)'
        assert await page.evaluate(TAB) == prije_t, 'šablon za dugmad na karti ne dira trake'
        await page.click("#uie-bg button[data-a=dio][data-v=sve]")
        await page.click("#uie-bg button[data-a=ton][data-v=svijetli]")
        assert await page.locator('#uie-bg button[data-a=sablon]').count() == 4
        await page.click("#uie-bg button[data-a=ton][data-v=svi]")
        CITKO = """(()=>{const rgb=c=>c.match(/[\\d.]+/g).map(Number),l=c=>{const f=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
          const pod=e=>{const s=[];for(;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c.length<4)c.push(1);s.push(c);if(c[3]>.99||e.id==='map')break}let o=[185,192,172];s.reverse().forEach(c=>{o=o.map((x,i)=>x*(1-c[3])+c[i]*c[3])});return o};
          const los=[];['#tab-bar .tab-btn:not(.active)','#tab-bar .tab-btn.active','#action-bar #btragovi','#action-bar #ab-izmjeri','#layer-switch-btn'].forEach(q=>{const e=document.querySelector(q),st=getComputedStyle(e),a=l(rgb(st.color)),b=l(pod(e)),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5&&!(st.textShadow!=='none'&&a>.35))los.push([q,+k.toFixed(1)])});return los})()"""
        await page.add_style_tag(content='*{transition:none!important}')
        for k in await page.evaluate("[...document.querySelectorAll('#uie-bg button[data-a=sablon]')].map(b=>b.dataset.v)"):
            await page.click(f"#uie-bg button[data-a=sablon][data-v={k}]")
            assert await page.get_attribute(f"#uie-bg button[data-a=sablon][data-v={k}]", 'aria-pressed') == 'true', k
            assert not await page.evaluate(CITKO), (k, await page.evaluate(CITKO))
            if SNIMI:
                await page.evaluate("document.querySelector('#uie-bg').style.display='none'")
                await page.screenshot(path=os.path.join(SNIMI, f'sab-{k}.png'))
                await page.evaluate("document.querySelector('#uie-bg').style.display=''")
        # Šabloni za trake i dugmad: idu samo na označeno, Meni ostaje
        await page.evaluate(GO, ['donja', 'sabloni'])
        await page.check('#uie-bg input[data-c=gornja]')
        await page.check('#uie-bg input[data-c=karta]')
        meni_prije = await page.evaluate("JSON.stringify(UiEditor._stanje().ed.nacrti.projektant.meni)")
        ts = await page.evaluate("[...document.querySelectorAll('#uie-bg button[data-a=tstil]')].map(b=>b.dataset.v)")
        assert len(ts) == 12, ts
        for k in ts:
            await page.click(f"#uie-bg button[data-a=tstil][data-v={k}]")
            assert await page.get_attribute(f"#uie-bg button[data-a=tstil][data-v={k}]", 'aria-pressed') == 'true', k
            assert not await page.evaluate(CITKO), (k, await page.evaluate(CITKO))
            assert await page.locator('#uie-bg .uie-upoz').count() == 0, k
            if SNIMI:
                await page.evaluate("document.querySelector('#uie-bg').style.display='none'")
                await page.screenshot(path=os.path.join(SNIMI, f'traka-{k}.png'))
                await page.evaluate("document.querySelector('#uie-bg').style.display=''")
        assert meni_prije == await page.evaluate("JSON.stringify(UiEditor._stanje().ed.nacrti.projektant.meni)")
        # v6.6.2: šabloni donje trake — samo ona, isti dodir i visina, bez odsječenog teksta, čitko u svakom stanju GPS-a i sa i bez projekta
        ostalo = "JSON.stringify((({gornja,karta,meni})=>[gornja,karta,meni])(UiEditor._stanje().ed.nacrti.projektant))"
        ost, izgledi = await page.evaluate(ostalo), set()
        visina = await page.evaluate("document.getElementById('action-bar').getBoundingClientRect().height")   # traka ne smije porasti
        ds = await page.evaluate("[...document.querySelectorAll('#uie-bg button[data-a=dstil]')].map(b=>b.dataset.v)")
        assert len(ds) == 8, ds
        for sir, font in ((320, ''), (360, ''), (412, ''), (320, 'DejaVu Sans'), (360, 'DejaVu Sans')):   # neki telefoni imaju širi font
            await page.set_viewport_size({'width': sir, 'height': 800})
            if font: await page.add_style_tag(content='#action-bar *{font-family:"DejaVu Sans"!important}')
            for k in ds:
                await page.click(f"#uie-bg button[data-a=dstil][data-v={k}]")
                assert await page.get_attribute(f"#uie-bg button[data-a=dstil][data-v={k}]", 'aria-pressed') == 'true', k
                for proj in (True, False):
                    for gps in ('', 'gps-trazi', 'gps-ok'):
                        x = await page.evaluate("""([proj,gps])=>{const B=document.getElementById('action-bar'),R=document.getElementById('brec'),L=document.getElementById('ab-loc');
                          R.style.display=proj?'flex':'none';document.getElementById('btragovi').style.display='flex';B.classList.toggle('proj-mode',proj);L.classList.remove('gps-ok','gps-trazi');if(gps)L.classList.add(gps);
                          const rgb=c=>c.match(/[\\d.]+/g).map(Number),l=c=>{const f=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
                          const pod=e=>{const s=[];for(;e;e=e.parentElement){const c=rgb(getComputedStyle(e).backgroundColor);if(c.length<4)c.push(1);s.push(c);if(c[3]>.99||e===B)break}let o=[185,192,172];s.reverse().forEach(c=>{o=o.map((x,i)=>x*(1-c[3])+c[i]*c[3])});return o};
                          const kon=(a,b)=>{a=l(a);b=l(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)},los=[],br=B.getBoundingClientRect();let zadnji=0;
                          for(const id of ['brec','btragovi','ab-izmjeri','ab-loc']){const e=document.getElementById(id);if(id==='brec'&&!proj)continue;const r=e.getBoundingClientRect(),n=[...e.children].find(c=>c.tagName==='SPAN'&&!c.classList.contains('ab-ico')&&!/^brec-/.test(c.id)),nr=n.getBoundingClientRect(),i=e.querySelector('.ab-ico'),ir=i.getBoundingClientRect(),t=document.createRange();t.selectNodeContents(n);const tr=t.getBoundingClientRect();
                            if(r.height<42||r.height>44||r.left<br.left-1||r.right>br.right+1||r.left<zadnji-1)los.push([id,'mjere',r.left,r.right,r.height]);zadnji=r.right;
                            if(tr.left<r.left-.5||tr.right>r.right+.5||tr.bottom>r.bottom+.5||ir.top<r.top-.5)los.push([id,'odsječeno',tr.left-r.left,r.right-tr.right,r.bottom-tr.bottom,ir.top-r.top]);
                            if(id==='brec'){const z=document.getElementById('brec-izbor').getBoundingClientRect();if(z.left<tr.right&&z.bottom>tr.top+2)los.push([id,'⋯ preko natpisa',z.left,tr.right])}
                            const a=kon(rgb(getComputedStyle(n).color),pod(e)),b=kon(rgb(getComputedStyle(i.querySelector('svg')).color),pod(i));if(a<4.5||b<3)los.push([id,'kontrast',+a.toFixed(1),+b.toFixed(1)])}
                          const c=getComputedStyle(document.getElementById('btragovi'));return {los,v:br.height,izg:[c.flexDirection,c.borderLeftWidth,c.borderRadius,c.backgroundColor,c.boxShadow!=='none',getComputedStyle(document.querySelector('#btragovi .ab-ico')).width].join()}}""", [proj, gps])
                        assert not x['los'] and x['v'] <= visina + .5, (visina, sir, font, k, proj, gps, x)
                    if proj: izgledi.add(x['izg'])
                if SNIMI and sir == 360 and not font:
                    await page.evaluate("(()=>{document.getElementById('brec').style.display='flex';document.getElementById('action-bar').classList.add('proj-mode');document.querySelector('#uie-bg').style.display='none'})()")
                    await page.screenshot(path=os.path.join(SNIMI, f'donja-{k}.png'), clip={'x': 0, 'y': 730, 'width': 360, 'height': 70})
                    await page.evaluate("document.querySelector('#uie-bg').style.display=''")
        assert len(izgledi) >= 8, izgledi
        assert ost == await page.evaluate(ostalo), 'šablon donje trake ne smije dirati ostalo'
        await page.set_viewport_size({'width': 390, 'height': 800})
        if SNIMI: await page.screenshot(path=os.path.join(SNIMI, 'donja-izbor.png'))
        # Nečitka slova: upozorenje i popravka jednim dodirom
        await page.click("#uie-bg button[data-a=tstil][data-v=papir]")
        await page.click("#uie-bg button[data-a=pod][data-v=boje]")
        await page.click("#uie-bg button[data-a=boja][data-v=slova]")
        await page.click("#uie-bg button[data-a=paleta][data-v='#f1f5f9']")
        await page.click("#uie-bg button[data-a=popravi]")
        assert await page.locator('#uie-bg .uie-upoz').count() == 0 and not await page.evaluate(CITKO)
        await page.evaluate(GO, ['sabloni', 'gotovi'])
        # Vlastiti šablon: sačuvaj → primijeni → obriši; pregled karte vraća editor
        await page.evaluate("window._dlgPrompt=async()=>'Moj izgled'")
        await page.click("#uie-bg button[data-a=pod][data-v=moji]")
        await page.click("#uie-bg button[data-a=mojdodaj]")
        await page.locator('#uie-bg .uie-moji button[data-a=sablon]').wait_for()
        assert await page.locator('#uie-bg button[data-a=sablon][aria-pressed=true]').count() == 1
        await page.click("#uie-bg button[data-a=mojbrisi]")
        assert await page.locator('#uie-bg .uie-moji').count() == 0
        await page.click("#uie-bg button[data-a=karta]")
        assert not await page.locator('#uie-bg .uie-sh').is_visible()
        await page.click('#uie-nazad')
        # Mete za prst i nijedan odsječen natpis (360 px, noć i dan)
        await page.set_viewport_size({'width': 360, 'height': 740})
        for tema in ('night', 'day'):
            await page.evaluate("t=>document.documentElement.setAttribute('data-field-theme',t)", tema)
            for tab, pod in await page.evaluate(SVI):
                await page.evaluate(GO, [tab, pod])
                lose = await page.evaluate("""(()=>{const o=[];const B=document.querySelector('#uie-bg .uie-sh').getBoundingClientRect();
                  document.querySelectorAll('#uie-bg button,#uie-bg summary').forEach(b=>{const r=b.getBoundingClientRect();if(r.height<39.5||r.left<B.left||r.right>B.right+1||b.scrollWidth>b.clientWidth+1)o.push([b.textContent.slice(0,24),Math.round(r.height),b.scrollWidth,b.clientWidth])});
                  const y=document.querySelector('#uie-bg .uie-body');if(y.scrollWidth>y.clientWidth+1)o.push('hskrol');return o})()""")
                assert not lose, (tema, tab, pod, lose)
                if SNIMI:
                    await page.screenshot(path=os.path.join(SNIMI, f'ed-{tema}-{tab}-{pod}.png'))
        await page.evaluate("document.documentElement.setAttribute('data-field-theme','night')")
        await page.set_viewport_size({'width': 390, 'height': 800})
        await page.click("#uie-bg button[data-a=profil][data-v=admin]")
        await nove_mogucnosti(page)
        # Sačuvaj offline: izmjena ostaje u editoru, poruka kaže zašto
        await page.click("#uie-bg button[data-a=sacuvaj]")
        assert 'internet' in await page.text_content('#uie-status')
        # Zatvaranje (potvrda prihvaćena) vraća stvarni izgled
        await page.click('#uie-bg .uie-x')
        assert await page.evaluate("!document.getElementById('uie-bg')")
        await page.wait_for_timeout(600)
        vraceno = await page.evaluate(TAB)
        assert vraceno['c'] == prije['c'], (prije, vraceno)
        assert not err, err
        # Admin u "Pregled kao: Projektant": Lokacija i Izmjeri se otvaraju na ekranu
        await page.evaluate("pregledKaoPostavi('projektant')")
        await page.wait_for_timeout(600)
        await popupi(page)
        await b.close()

        # Pravi projektant na slabom telefonu / bez zamućenja
        b, page, err = await pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'})
        await page.evaluate("document.documentElement.classList.add('render-lite')")
        await popupi(page)
        assert not err, err
        await b.close()

        # Terenski korisnik sa sačuvanim izgledom za svoj profil (iz keša) — važi offline.
        kes = json.dumps({'teren': {'gornja': {'slova': '#00ff00', 'radius': 4}}, 'projektant': {'gornja': {'slova': '#0000ff'}}})
        b, page, err = await pokreni(p, {'is_admin': False, 'sumarija': 'ŠPD US ŠUME'}, {'tvlake_ui_izgled_v1': kes})
        st = await page.evaluate(TAB)
        assert st['c'] == 'rgb(0, 255, 0)' and st['r'] == '4px', st
        assert await page.evaluate("getComputedStyle(document.getElementById('menu-editor-item')).display!=='none'"), 'EDITOR vide svi'
        if SNIMI:
            await page.screenshot(path=os.path.join(SNIMI, 'ui-editor-teren.png'))
        assert not err, err
        await b.close()
    print('ui-editor OK')

if __name__ == '__main__':
    asyncio.run(main())
