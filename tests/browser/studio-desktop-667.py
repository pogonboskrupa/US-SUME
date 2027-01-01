"""v6.6.7: Nacrtaj vlake – desktop: dugme u Projektu, pomjeranje i sakrivanje prozora, trasa po nagibu, slobodna ruka."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = runpy.run_path(str(Path(__file__).with_name('studio-desktop-644.py')), run_name='x')
UIE, SNIMI = T['D']['UIE'], os.environ.get('SNIMI')
PAN = "()=>{const r=document.getElementById('vsd-panel').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"

async def main():
    async with async_playwright() as p:
        for tema in ('night', 'day'):
            b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': 1366, 'height': 768}); await ev(T['SEED']); await page.wait_for_timeout(300)
            await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def slika(n):
                await page.wait_for_timeout(250)
                if SNIMI: await page.screenshot(path=f'{SNIMI}/s667-{tema}-{n}.png')
            # Dugme: red ispod Snimi vlaku, dijeli ga sa Uredi; zajedno zauzimaju cijelu širinu
            await ev("()=>{switchTab('projekat')}"); await page.wait_for_timeout(300)
            g = await page.locator('#pd-studio-btn').bounding_box(); n = await page.locator('#proj-akcije').bounding_box()
            assert g['y'] >= n['y'] + n['height'] and g['height'] >= 48 and g['width'] > 220, (g, n)
            u = await page.locator('#pd-uredi-vlake-btn').bounding_box(); assert abs(u['y'] - g['y']) < 1 and u['x'] >= g['x'] + g['width'] and abs(u['x'] + u['width'] - n['x'] - n['width']) < 2, (g, u, n)
            assert await page.locator('#pd-studio-btn').inner_text() == 'Nacrtaj vlake – desktop'; await slika('projekat')
            await page.locator('#pd-studio-btn').click(); await ev("()=>{_vsdSelect(vlake.findIndex(v=>v.nm==='T1'),false)}")
            # Pomjeranje za zaglavlje; ostaje poslije ponovnog crtanja i nikad van ekrana; dvoklik vraća
            p0 = await ev(PAN); h = await page.locator('#vsd-panel .vsd-drz').bounding_box()
            async def vuci(x, y):
                k = await page.locator('#vsd-panel .vsd-drz').bounding_box(); await page.mouse.move(k['x'] + 5, k['y'] + 8); await page.mouse.down(); await page.mouse.move(k['x'] + 5 + x, k['y'] + 8 + y, steps=6); await page.mouse.up()
            await vuci(600, 60); await ev('_vsdRender()'); p1 = await ev(PAN)
            assert abs(p1[0] - p0[0] - 600) < 3 and abs(p1[1] - p0[1] - 60) < 3 and p1[3] <= await ev("document.getElementById('dsk-st').getBoundingClientRect().top"), (p0, p1)
            await ev('_vsdZoomSel()'); await page.wait_for_timeout(500)
            x = await ev("()=>Math.max(...vlake[_vsdSel].pts.map(p=>map.latLngToContainerPoint([p.la,p.lo]).x+map.getContainer().getBoundingClientRect().left))"); assert x < p1[0], (x, p1)
            await slika('pomjeren'); await vuci(3000, 3000); q = await ev(PAN); assert q[2] <= 1366 and q[1] < 768 - 150, q
            await page.locator('#vsd-panel .vsd-drz').dblclick(); q = await ev(PAN); assert abs(q[0] - p0[0]) < 1 and abs(q[1] - p0[1]) < 1, (p0, q)
            # Sakrivanje: ostaje mala traka, crtanje radi dalje
            await page.keyboard.press('c'); await page.keyboard.press('h'); q = await ev(PAN); assert q[3] - q[1] < 70 and q[2] - q[0] < 420, q; await slika('skriven')
            m = await ev('vlake[_vsdSel].pts.length'); await ev("()=>{map.setView([44.9035,16.002],17,{animate:false})}"); await page.wait_for_timeout(600); await page.mouse.click(1000, 300); assert await ev('vlake[_vsdSel].pts.length') == m + 1
            await page.locator('#vsd-panel button', has_text='↩').click(); assert await ev('vlake[_vsdSel].pts.length') == m
            await page.locator('#vsd-panel button', has_text='Prikaži').click(); assert await page.locator('.vsd-list').is_visible(); await page.wait_for_timeout(600)   # klik do 450 ms poslije panela se namjerno ne prima
            # Trasa po nagibu: kosina 30 % prema sjeveru, cilj 200 m uzbrdo; pravo je 30 %, trasa mora ostati do 15 %
            await ev("()=>{window._vsdVisina=(la,lo)=>400+(la-44.9)*111195*.30}")
            await ev("()=>{_vsdFinishInterno(false);const i=_vsdKreiraj('T9',9,0,null,'#ff0000',-1);addPt(i,44.9022,16.002,0);_vsdSelect(i,true);map.setView([44.9031,16.002],17,{animate:false})}")
            await page.keyboard.press('t'); assert await page.locator('.vsd-pct select').input_value() == '15'
            px = lambda la, lo: ev("([a,b])=>{const c=map.latLngToContainerPoint([a,b]),r=map.getContainer().getBoundingClientRect();return [c.x+r.left,c.y+r.top]}", [la, lo])
            x, y = await px(44.9040, 16.0021); await page.mouse.move(x - 5, y); await page.mouse.move(x, y)
            await page.wait_for_function("document.querySelector('.vsd-kur')?.innerText.includes('najviše')"); await slika('nagib')
            await page.mouse.click(x, y)
            r = await ev("()=>{const P=vlake[_vsdSel].pts;let m=0;for(let i=1;i<P.length;i++){const d=dst(P[i-1].la,P[i-1].lo,P[i].la,P[i].lo);m=Math.max(m,Math.abs(_vsdVisina(P[i].la)-_vsdVisina(P[i-1].la))/d*100)}return [P.length,m,calcL(P),P.at(-1).la,_vsdIst.length]}")
            assert r[0] > 2 and r[1] <= 16.5 and 380 < r[2] < 620 and abs(r[3] - 44.9040) < 2e-5, r
            await page.keyboard.press('Control+z'); assert await ev('vlake[_vsdSel].pts.length') == 1, 'cijela trasa je jedan korak'
            t = await ev("()=>{const a={la:44.9022,lo:16.002},t0=performance.now();for(let i=0;i<10;i++)StudioD.trasa(a,{la:44.907,lo:16.004+i*1e-5},12,_vsdVisina);return (performance.now()-t0)/10}"); print('trasa ms', round(t, 1)); assert t < 120, t
            # Granica koju teren ne dopušta: kaže se, ne izmišlja trasa
            await ev("()=>{window._vsdVisina=(la,lo)=>la>44.903?900:400}"); await page.mouse.move(x + 40, y + 3); await page.wait_for_function("document.querySelector('.vsd-kur')?.innerText.includes('nema trase')")
            # Slobodna ruka: jedan potez, jedan korak za poništavanje, karta se ne pomjera
            if not await page.locator('.vsd-pct select').count(): await page.keyboard.press('t')
            await page.locator('.vsd-pct select').select_option(index=1); assert await ev("()=>localStorage.tvlake_vsd_trasa_pct===document.querySelector('.vsd-pct select').value&&document.activeElement===document.body")
            await page.keyboard.press('s'); c0 = await ev('map.getCenter().lat'); x, y = await px(44.9022, 16.002)
            await page.mouse.move(x, y); await page.mouse.down()
            for i in range(30): await page.mouse.move(x + i * 8, y - 40 * (i % 10) / 10 - i * 3)
            await page.mouse.up(); await page.wait_for_timeout(150)
            r = await ev("()=>[vlake[_vsdSel].pts.length,calcL(vlake[_vsdSel].pts)]"); assert r[0] > 5 and await ev('map.getCenter().lat') == c0, r; await slika('ruka')
            await page.keyboard.press('Control+z'); assert await ev('vlake[_vsdSel].pts.length') == 1
            await page.keyboard.press('Escape'); assert await ev('map.dragging.enabled()'), 'poslije crtanja karta se opet vuče'
            await ev('()=>{vlakeStudioClose()}'); assert await page.locator('#vsd-panel').count() == 0 and not err, err
            await b.close()
        # Telefon: dugme postoji, prozor se pomjera i sakriva prstom, sve mete ≥ 44 px
        b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
        for w in (320, 360):
            await page.set_viewport_size({'width': w, 'height': 740}); await ev(T['SEED']); await ev("()=>{switchTab('projekat')}"); await page.wait_for_timeout(200)
            g = await page.locator('#pd-studio-btn').bounding_box(); assert g['x'] >= 0 and g['x'] + g['width'] <= w, g
            if SNIMI: await page.screenshot(path=f'{SNIMI}/s667-tel-proj{w}.png')
            await page.locator('#pd-studio-btn').click(); await ev("()=>{_vsdSelect(0,true)}"); await page.wait_for_timeout(200)
            if SNIMI: await page.screenshot(path=f'{SNIMI}/s667-tel-{w}.png')
            assert await page.locator('.vsd-nacin').count() == 0
            k = await page.locator('.vsd-skrij').bounding_box(); assert k['width'] >= 44 and k['height'] >= 44
            await page.locator('.vsd-skrij').click(); q = await ev(PAN); assert q[0] >= 0 and q[2] <= w and q[3] - q[1] < 70, q
            if SNIMI: await page.screenshot(path=f'{SNIMI}/s667-tel-skriven{w}.png')
            await page.locator('#vsd-panel button', has_text='Prikaži').click(); a = await ev(PAN)
            k = await page.locator('#vsd-panel .vsd-drz').bounding_box(); await page.mouse.move(k['x'] + 5, k['y'] + 8); await page.mouse.down(); await page.mouse.move(k['x'] + 5, k['y'] - 200, steps=5); await page.mouse.up()
            q = await ev(PAN); assert q[1] < a[1] - 150 and q[0] >= 0 and q[2] <= w and q[3] <= 740, (a, q)
            await ev('()=>{_vsdPozVrati();vlakeStudioClose()}')
        assert not err, err
        await b.close()
    print('OK nacrtaj vlake desktop')
if __name__ == '__main__':
    asyncio.run(main())
