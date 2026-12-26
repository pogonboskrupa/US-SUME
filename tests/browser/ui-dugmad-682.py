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
        await page.click("#uie-bg button[data-a=tab][data-v=trake]")
        assert await page.locator('#uie-bg button[data-a=kstil]').count() == 7
        if SNIMI:
            await page.locator('.uie-dkar').scroll_into_view_if_needed()
            await page.screenshot(path=os.path.join(SNIMI, 'dk-editor.png'))
        slike = {}
        for stil in ('slicice', 'traka', 'natpis', 'krugovi', 'svijetle', 'zlato'):
            await page.click(f"#uie-bg button[data-a=kstil][data-v={stil}]")
            assert await page.get_attribute(f"#uie-bg button[data-a=kstil][data-v={stil}]", 'aria-pressed') == 'true'
            await page.click("#uie-bg button[data-a=karta]")
            await page.wait_for_timeout(300)
            m = await page.evaluate(MJERI)
            for d in m:
                assert d['klik'] and d['desno'] <= 390 and d['w'] >= 40 and d['h'] >= 40, (stil, d)
                assert d['slika'].startswith('url(') and not d['djeca'], (stil, d)
            for i in (1, 2):
                assert m[i]['y'] >= m[i - 1]['dno'] - 1, (stil, 'preklapanje', m)
            ocekivano = {'traka': ('rgba(13, 22, 36, 0.92)', None), 'natpis': ('rgba(13, 22, 36, 0.92)', '14px'),
                         'krugovi': ('rgb(180, 83, 9)', '50%'), 'svijetle': ('rgb(255, 250, 240)', '12px'), 'zlato': ('rgb(11, 11, 12)', '14px')}.get(stil)
            if ocekivano:
                assert m[1]['bg'] == ocekivano[0] and ocekivano[1] in (None, m[1]['rad']), (stil, m[1]['bg'], m[1]['rad'])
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
        # boje za trake ne poništavaju izabran izgled
        await page.click("#uie-bg button[data-a=tstil]")
        assert await page.get_attribute("#uie-bg button[data-a=kstil][data-v=slicice]", 'aria-pressed') == 'true'
        # Zadano vraća staro
        await page.click("#uie-bg button[data-a=zadano]")
        await page.evaluate("document.getElementById('layer-switch-btn').classList.remove('sat')")
        sad = await page.evaluate(MJERI)
        assert [d['w'] for d in sad] == [d['w'] for d in zadano] and sad[1]['slika'] == zadano[1]['slika'], (sad, zadano)
        assert not err, err
        await b.close()
    print('✓ šest izgleda dugmadi na karti')

asyncio.run(main())
