"""v6.8.2: šest izgleda tri dugmeta na karti (EDITOR) nad stvarnom aplikacijom."""
import asyncio, importlib.util, os
from pathlib import Path
from playwright.async_api import async_playwright
spec = importlib.util.spec_from_file_location('e', Path(__file__).with_name('ui-editor.py'))
e = importlib.util.module_from_spec(spec); spec.loader.exec_module(e)
SNIMI = os.environ.get('SNIMI')
MJERI = """()=>['layer-switch-btn','map-fav-btn','oznake-btn'].map(i=>{const b=document.getElementById(i),r=b.getBoundingClientRect(),
  s=getComputedStyle(b,'::before'),a=getComputedStyle(b,'::after');const t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  const c=getComputedStyle(b);return {bg:c.backgroundColor,rub:c.borderTopColor,rad:c.borderTopLeftRadius,w:Math.round(r.width),h:Math.round(r.height),x:r.x,desno:r.right,y:r.y,dno:r.bottom,slika:s.backgroundImage.slice(0,40),cijela:s.backgroundImage,natpis:a.content,klik:b.contains(t),
    djeca:[...b.children].some(c=>getComputedStyle(c).display!=='none')}})"""

async def main():
    async with async_playwright() as p:
        b, page, err = await e.pokreni(p, {'is_admin': True, 'sumarija': 'Krupa'})
        zadano = await page.evaluate(MJERI)
        await page.evaluate("UiEditor.otvori()")
        await page.click("#uie-bg button[data-a=profil][data-v=admin]")
        await page.click("#uie-bg button[data-a=tab][data-v=karta]"); await page.click("#uie-bg button[data-a=pod][data-v=sabloni]")
        assert await page.locator('#uie-bg button[data-a=kstil]').count() == 7
        if SNIMI:
            await page.evaluate("document.querySelector('#uie-bg input[data-k=velicina]').closest('label').scrollIntoView({block:'center'})")
            await page.screenshot(path=os.path.join(SNIMI, 'dk-editor.png'))
        slike = {}
        for stil in ('slicice', 'traka', 'natpis', 'krugovi', 'svijetle', 'zlato'):
            await page.click(f"#uie-bg button[data-a=kstil][data-v={stil}]")
            assert await page.get_attribute(f"#uie-bg button[data-a=kstil][data-v={stil}]", 'aria-pressed') == 'true'
            await page.click("#uie-bg button[data-a=karta]")
            await page.wait_for_timeout(300)
            m = await page.evaluate(MJERI)
            for d in m:
                assert d['klik'] and d['desno'] <= 390 and 34 <= d['w'] <= 48 and 34 <= d['h'] <= 48, (stil, d)
                assert d['slika'].startswith('url(') and not d['djeca'], (stil, d)
            for i in (1, 2):
                assert m[i]['y'] >= m[i - 1]['dno'] - 1, (stil, 'preklapanje', m)
            # Strelica i + / - su ista cjelina: iste sirine kao dugmad, ista podloga i boja znaka, bez stakla.
            c = await page.evaluate("""()=>{const g=i=>getComputedStyle(document.getElementById(i)),t=document.getElementById('tb-btn').getBoundingClientRect();
              return {w:Math.round(t.width),h:t.height,dno:t.bottom,sl:g('tb-btn').backgroundImage+g('tb-btn').backgroundColor,z:g('map-zoom-btns').backgroundImage+g('map-zoom-btns').backgroundColor,
                panel:g('map-layer-btns').backgroundImage,znak:g('tb-btn').color,zz:getComputedStyle(document.querySelector('#map-zoom-btns button')).color,blur:g('tb-btn').backdropFilter,rad:g('map-fav-btn').borderTopLeftRadius}}""")
            assert c['w'] == m[0]['w'] and c['h'] >= 30 and c['dno'] <= m[0]['y'] + 1 and c['znak'] == c['zz'] and c['blur'] in ('none', ''), (stil, c)
            assert (c['panel'].startswith('linear') and c['z'].startswith('linear')) if stil == 'traka' else c['sl'] == c['z'] and c['panel'] == 'none', (stil, c)
            assert (c['rad'] == '50%') == (stil == 'krugovi'), (stil, c)
            assert len({d['cijela'] for d in m}) == 3, (stil, 'iste slike')
            assert (m[0]['natpis'] == '"Karte"') == (stil == 'natpis'), (stil, m[0]['natpis'])
            assert (m[1]['y'] - m[0]['dno'] < 1) == (stil == 'traka'), (stil, m)
            slike[stil] = m[0]['cijela']
            if SNIMI:
                await page.screenshot(path=os.path.join(SNIMI, f'dk-{stil}.png'))
            # strelica i dalje krije i vraća sva tri
            await page.click('#tb-btn'); await page.wait_for_timeout(200)
            assert await page.evaluate("['layer-switch-btn','map-fav-btn','oznake-btn'].every(i=>!document.getElementById(i).offsetWidth)"), stil
            await page.click('#tb-btn'); await page.wait_for_timeout(200)
            await page.click('#uie-nazad')
        assert len(set(slike.values())) >= 4
        # sličica karte u prvom stilu i dalje prati satelit
        await page.click("#uie-bg button[data-a=kstil][data-v=slicice]")
        prije = (await page.evaluate(MJERI))[0]['cijela']
        await page.evaluate("document.getElementById('layer-switch-btn').classList.toggle('sat')")
        assert (await page.evaluate(MJERI))[0]['cijela'] != prije
        # klizač smanjuje sva dugmad zajedno (i + / -), u svakom izgledu
        KLIZ = "(v)=>{const i=document.querySelector('#uie-bg input[data-k=velicina]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}"
        ZUM = "document.querySelector('#map-zoom-btns button').getBoundingClientRect().width"
        for stil in ('zadano', 'natpis', 'traka', 'slicice'):
            await page.click(f"#uie-bg button[data-a=kstil][data-v={stil}]")
            await page.evaluate(KLIZ, 100); m1 = await page.evaluate(MJERI); z1 = await page.evaluate(ZUM)
            await page.evaluate(KLIZ, 75); m2 = await page.evaluate(MJERI); z2 = await page.evaluate(ZUM)
            for x, y in zip(m1, m2):
                assert abs(y['w'] - x['w'] * .75) <= 1 and abs(y['h'] - x['h'] * .75) <= 1 and y['desno'] <= 390, (stil, x, y)
            assert abs(z2 - z1 * .75) <= 1, (stil, z1, z2)
            if SNIMI:
                await page.click("#uie-bg button[data-a=karta]"); await page.wait_for_timeout(300)
                await page.screenshot(path=os.path.join(SNIMI, f'dk75-{stil}.png')); await page.click('#uie-nazad')
        # boje za trake ne poništavaju izabran izgled
        await page.click("#uie-bg button[data-a=tstil]")
        assert await page.get_attribute("#uie-bg button[data-a=kstil][data-v=slicice]", 'aria-pressed') == 'true'
        assert await page.input_value('#uie-bg input[data-k=velicina]') == '75'
        # Zadano vraća staro
        await page.click("#uie-bg button[data-a=zadano]")
        await page.evaluate("document.getElementById('layer-switch-btn').classList.remove('sat')")
        sad = await page.evaluate(MJERI)
        assert [d['w'] for d in sad] == [d['w'] for d in zadano] and sad[1]['slika'] == zadano[1]['slika'], (sad, zadano)
        assert not err, err
        await b.close()
    print('✓ šest izgleda dugmadi na karti')

asyncio.run(main())
