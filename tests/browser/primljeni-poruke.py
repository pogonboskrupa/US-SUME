"""Primljeni podaci (v4.8.0): kartice Fajlovi/Poruke/Poslano/Kolege i prozor za poruku.

Stvarni index.html, keširan profil, bez mreže, 360 px, noć i dan. Provjerava da sve kartice
stanu bez horizontalnog skrola, da se poruka prikazuje kao oblačić sa tekstom, da otvaranje sa
samo nepročitanom porukom počinje na Porukama i da prozor za poruku ima tekst, brze odgovore,
lokaciju i dugme Pošalji koje je ugašeno dok je polje prazno.
"""
import asyncio, json, mimetypes, os, sys
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
UID = '11111111-1111-4111-8111-111111111111'
PROFIL = json.dumps({'ts': 0, 'data': {'id': UID, 'odobren': True, 'sumarija': 'TEST', 'ime': 'Test', 'prezime': 'Poruke'}})
OUT = os.environ.get('UI_OUT')


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get('UI_CHROMIUM') or None)
        greske = []
        for tema in ('dark', 'day'):
            ctx = await browser.new_context(service_workers='block', viewport={'width': 360, 'height': 740}, device_scale_factor=1)

            async def route(r):
                url = r.request.url
                if not url.startswith('http://prm.test/'):
                    await r.abort(); return
                name = url.split('prm.test/', 1)[1].split('?', 1)[0] or 'index.html'
                f = ROOT / name
                if f.is_file():
                    await r.fulfill(content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream', body=f.read_bytes())
                else:
                    await r.fulfill(status=404, body='')
            await ctx.route('**/*', route)
            await ctx.route_web_socket('**/*', lambda ws: ws.close())
            seed = (f"localStorage.setItem('tvlake_ol_profile',{json.dumps(PROFIL)});localStorage.setItem('tvlake_device_last_user','{UID}');"
                    f"localStorage.setItem('tvlake_field_theme_v1','{tema}');")
            await ctx.add_init_script("Object.defineProperty(navigator,'onLine',{get:()=>false});navigator.geolocation.watchPosition=()=>1;navigator.geolocation.clearWatch=()=>{};")
            await ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + seed + "}")
            page = await ctx.new_page()
            page.on('pageerror', lambda e: greske.append(str(e)))
            await page.goto('http://prm.test/')
            await page.wait_for_function('window._startupTiming', timeout=60000)
            await page.evaluate("""(uid) => {
              const sad = Date.now();
              const l = [
                {id:'m1', vrsta:'kml', naziv:'✉ Stižem za 10 min, čekaj kod rampe', poruka:'Stižem za 10 min, čekaj kod rampe na ulazu u odjel 42.', lok:[44.9,16.1], od:'k1', odIme:'Ana Anić', t:sad-300000, kb:1, vidjeno:false},
                {id:'f1', vrsta:'trag', naziv:'Trag 18.11. obilazak granice', od:'k1', odIme:'Ana Anić', t:sad-7200000, kb:42, vidjeno:true},
                {id:'f2', vrsta:'kml', naziv:'Foto 18.11.26 10:15 · odjel 42', od:'k2', odIme:'Edin Edić', t:sad-86400000, kb:310, vidjeno:true},
                {id:'f3', vrsta:'poligon', naziv:'Izmjerena površina sječe', od:'k2', odIme:'Edin Edić', t:sad-2*86400000, kb:3, vidjeno:true}];
              localStorage.setItem('tvlake_primljeni_v1:' + uid, JSON.stringify(l));
              localStorage.setItem('tvlake_poslani_v1:' + uid, JSON.stringify([{t:sad-60000, vrsta:'kml', naziv:'✉ Gdje si?', kome:'Ana Anić', ids:['k1'], imena:['Ana Anić'], srv:['s9'], prim:['s9']},{t:sad-3600000, vrsta:'trag', naziv:'Trag jutro', kome:'Edin Edić'}]));
              localStorage.setItem('tvlake_kontakti_v1:' + uid, JSON.stringify([{id:'k1', ime:'Ana Anić', sumarija:'Krupa'},{id:'k2', ime:'Edin Edić', sumarija:'Cazin'}]));
              localStorage.setItem('tvlake_odlazno_v1:' + uid, JSON.stringify([
                {oid:'o1', t:sad-30000, vrsta:'kml', naziv:'✉ Krećem sad', kome:{id:'k1', ime:'Ana Anić'}, meta:{tekst:'Krećem sad prema rampi'}, status:'ceka', razlog:'nema veze', kb:1},
                {oid:'o2', t:sad-20000, vrsta:'trag', naziv:'Trag popodne', kome:{id:'k2', ime:'Edin Edić'}, meta:null, status:'nepoznato', razlog:'timeout', kb:40}]));
              primljeniOtvori();
            }""", UID)
            await page.wait_for_selector('#primljeni-panel .prm-tabovi')
            sel = await page.evaluate("document.querySelector('#primljeni-panel .prm-tabovi [aria-selected=true]').textContent")
            assert 'Poruke' in sel, 'samo nepročitana poruka → otvara se na Porukama: ' + sel
            for tab in ('m', 'p', 'f', 's', 'k'):
                await page.evaluate(f"_primTabPostavi('{tab}')")
                m = await page.evaluate("""() => { const el = document.getElementById('primljeni-panel'), b = el.querySelector('.prm-body');
                  const sir = [...el.querySelectorAll('.prm-tabovi button')].map(x => x.getBoundingClientRect().width);
                  return { over: b.scrollWidth - b.clientWidth, page: document.documentElement.scrollWidth - innerWidth, sir, mete: [...el.querySelectorAll('button')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 38).map(x => x.textContent.trim()).slice(0, 5) }; }""")
                assert m['over'] <= 1 and m['page'] <= 1, (tema, tab, m)
                assert min(m['sir']) > 58, ('kartice preuske', m['sir'])
                assert not m['mete'], ('premale dodirne mete', tema, tab, m['mete'])
                if tab == 'm':
                    # v5.6.0: lista razgovora (primljeno + moje poslano spojeno po kolegi)
                    assert await page.locator('#primljeni-panel .prm-razg').count() == 1, 'jedan razgovor (Ana)'
                    isj = await page.evaluate("document.querySelector('#primljeni-panel .prm-razg small').textContent")
                    assert isj.startswith('Ti: Krećem sad'), ('isječak je zadnja poruka (moja, iz reda za slanje)', isj)
                    assert await page.evaluate("document.querySelectorAll('#primljeni-panel .prm-razg.nepr').length") == 1
                    nep = await page.evaluate("JSON.parse(localStorage.getItem('tvlake_primljeni_v1:' + '11111111-1111-4111-8111-111111111111')).find(x=>x.id==='m1').vidjeno")
                    assert nep is False, 'lista razgovora ne označava poruku viđenom'
                if tab == 'p':
                    assert await page.locator('#primljeni-panel .prm-red').count() == 3, 'poruke nisu među fajlovima'
                if tab == 's':
                    assert await page.locator('#primljeni-panel .prm-odl').count() == 2, 'red za slanje u Poslano'
                    st = await page.evaluate("[...document.querySelectorAll('#primljeni-panel .prm-odl-st')].map(x=>x.textContent).join('|')")
                    assert 'čeka signal' in st and 'nije potvrđeno' in st, st
                    assert await page.locator('#primljeni-panel .prm-odl button', has_text='Pošalji ponovo').count() == 1
                    assert 'primljeno' in await page.evaluate("document.querySelector('#primljeni-panel .prm-isp').textContent")
                    # tastatura: strelica desno sa kartice Poslano prelazi na Kolege
                    await page.focus('#prm-tab-s'); await page.keyboard.press('ArrowRight')
                    assert await page.evaluate("document.activeElement.id") == 'prm-tab-k'
                    await page.evaluate("_primTabPostavi('s')")
                    assert await page.evaluate("document.querySelector('#primljeni-panel .prm-x').getAttribute('aria-label')") == 'Zatvori primljene podatke'
                if OUT:
                    await page.screenshot(path=f'{OUT}/prm-{tema}-{tab}.png')
            # Razgovor: moja poruka desno, primljena lijevo, pisanje dolje, bez horizontalnog skrola
            await page.evaluate("_primTabPostavi('m'); _primRazgovorOtvori('k1','Ana Anić')")
            await page.wait_for_selector('#primljeni-panel .prm-pisi textarea')
            r = await page.evaluate("""() => { const el = document.getElementById('primljeni-panel'), b = el.querySelector('.prm-body');
              const moja = el.querySelector('.prm-por.moja .prm-por-b'), tud = el.querySelector('.prm-por:not(.moja) .prm-por-b');
              return { over: b.scrollWidth - b.clientWidth, mojaTxt: moja && moja.textContent, tudTxt: tud && tud.textContent,
                mojaDesno: !!(moja && tud && moja.getBoundingClientRect().right > tud.getBoundingClientRect().right),
                mete: [...el.querySelectorAll('button, label.prm-pisi-lok')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 38).map(x => x.textContent.trim()).slice(0, 5),
                salji: el.querySelector('#prm-pisi-salji').disabled }; }""")
            assert r['over'] <= 1, r
            assert 'Gdje si' in (r['mojaTxt'] or ''), r
            assert 'primljeno' in (r['mojaTxt'] or ''), ('status isporuke u oblačiću', r)
            assert 'rampe na ulazu' in (r['tudTxt'] or ''), r
            assert r['mojaDesno'], ('moja poruka desno', r)
            assert not r['mete'], ('premale mete u razgovoru', r)
            assert r['salji'], 'Pošalji ugašen dok je prazno'
            odl = await page.evaluate("(()=>{const b=document.querySelector('#primljeni-panel .prm-por.odl');return b&&b.textContent})()")
            assert odl and 'Krećem sad prema rampi' in odl and 'čeka signal' in odl, odl
            assert await page.locator('#primljeni-panel .prm-por-a button', has_text='Lokacija').count() == 1
            assert await page.evaluate("JSON.parse(localStorage.getItem('tvlake_primljeni_v1:' + '11111111-1111-4111-8111-111111111111')).find(x=>x.id==='m1').vidjeno") is True, 'otvoren razgovor označava viđeno'
            await page.fill('#prm-pisi-tekst', 'Nacrt za Anu')
            assert await page.evaluate("localStorage.getItem('tvlake_poruka_nacrt_v1:k1')") == 'Nacrt za Anu', 'nacrt po kolegi'
            if OUT:
                await page.screenshot(path=f'{OUT}/prm-{tema}-razgovor.png')
            await page.evaluate("_primRazgovorZatvori()")
            # Fajlovi: način odabira
            await page.evaluate("_primTabPostavi('p')")
            await page.click('#primljeni-panel .prm-odb-btn')
            await page.click('#primljeni-panel .prm-red.prm-odb >> nth=0')
            b2 = await page.evaluate("""() => { const el = document.getElementById('primljeni-panel'), bar = el.querySelector('.prm-odabir-bar');
              return { izb: el.querySelectorAll('.prm-red.izb').length, bar: bar && bar.textContent, over: el.querySelector('.prm-body').scrollWidth - el.querySelector('.prm-body').clientWidth,
                mete: [...bar.querySelectorAll('button')].filter(x => x.getBoundingClientRect().height < 40).length }; }""")
            assert b2['izb'] == 1 and '1 odabrano' in b2['bar'] and 'Obriši (1)' in b2['bar'] and b2['over'] <= 1 and not b2['mete'], b2
            if OUT:
                await page.screenshot(path=f'{OUT}/prm-{tema}-odabir.png')
            await page.evaluate("_primOdabirUkljuci(false); _primTabPostavi('m')")
            assert await page.locator('#primljeni-panel .prm-razg').count() == 1
            await page.evaluate("porukaNova('k1','Ana Anić')")
            assert await page.evaluate("document.querySelector('#por-tekst').value") == 'Nacrt za Anu', 'modal i razgovor dijele nacrt po kolegi'
            await page.click('#por-bg .por-odu')
            await page.evaluate("localStorage.removeItem('tvlake_poruka_nacrt_v1:k1')")
            await page.evaluate("porukaNova('k1','Ana Anić')")
            await page.wait_for_selector('#por-bg .por-sh')
            assert await page.evaluate("document.querySelector('#por-bg .por-salji').disabled"), 'Pošalji ugašen dok je prazno'
            assert await page.locator('#por-bg .por-brze').count() == 0, 'nema gotovih poruka'
            await page.fill('#por-tekst', 'Probna poruka')
            assert not await page.evaluate("document.querySelector('#por-bg .por-salji').disabled")
            assert await page.evaluate("localStorage.getItem('tvlake_poruka_nacrt_v1:k1')") == 'Probna poruka', 'nacrt se čuva (po kolegi)'
            assert 'Ana' in await page.evaluate("document.querySelector('#por-bg .por-salji').textContent"), 'dugme imenuje primaoca'
            if OUT:
                await page.screenshot(path=f'{OUT}/prm-{tema}-poruka.png')
            await page.click('#por-bg .por-odu')
            assert await page.locator('#por-bg').count() == 0
            await ctx.close()
        await browser.close()
        assert not greske, greske
        print('OK primljeni podaci + poruke (noć/dan, 360 px)')

asyncio.run(main())
