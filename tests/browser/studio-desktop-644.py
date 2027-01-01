"""Studio vlaka i desktop v6.4.4: umetanje tačke, krak ostaje na čvorištu, Ctrl+Z/Y, natpis uz kursor, profil, lager u tabeli, prethodni prikaz."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = runpy.run_path(str(Path(__file__).with_name('desktop-640.py')), run_name='d')
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
window._msrDemElevTacka=async(la,lo)=>400+(la-44.9)*11132;window._vsdVisina=(la,lo)=>400+(la-44.9)*11132;
const mk=(nm,kr,pts,lager,x)=>Object.assign({nm,br:+nm.slice(1).split('.')[0],kr,lager,projekt_id:'P',korisnik_id:me,pts:pts.map(p=>({la:44.9+p[0],lo:16+p[1],al:0}))},x||{});
const gps=[];for(let i=0;i<300;i++)gps.push([.0001+i*.00001,.006]);
_applyVlakeRows([mk('T1',0,[[0,0],[.0015,0],[.003,.0004],[.0045,.0004]],'L1'),mk('T1.1',1,[[.003,.0004],[.0035,.0015],[.004,.002]],''),mk('T2',0,gps,'')]);map.setView([44.9022,16.003],17,{animate:false});switchTab('karta');rndList()}"""
async def main(slike=None):
    async with async_playwright() as p:
        b, page, err = await D['UIE']['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
        await page.set_viewport_size({'width': 1366, 'height': 768}); await ev(SEED); await page.wait_for_timeout(500)
        i = lambda nm: ev("n=>vlake.findIndex(v=>v.nm===n)", nm)
        T1, K = await i('T1'), await i('T1.1')
        # Desni klik na vlaku nudi uređivanje.
        px = lambda la, lo: ev("([a,b])=>{const c=map.latLngToContainerPoint([a,b]),r=map.getContainer().getBoundingClientRect();return [c.x+r.left,c.y+r.top]}", [la, lo])
        # Karta se poslije otvaranja taba zna još pomjeriti, a pomak zatvara meni: mjesto se zato mjeri ponovo.
        for _ in range(10):
            x, y = await px(44.90225, 16.0002); await page.mouse.click(x, y, button='right'); await page.wait_for_timeout(300)
            if await page.get_by_role('menuitem', name='Uredi u Studiju').is_visible(): break
        await page.get_by_role('menuitem', name='Uredi u Studiju').click(); await page.wait_for_timeout(900)
        assert await ev('_vsdOn&&vlake[_vsdSel].nm') == 'T1'
        # Sa karte se ulazi pravo u Uredi; lista stoji uz crtanje, panel ne prekriva statusnu traku.
        assert await ev('_vsdTab') == 'uredi' and await page.locator('#vsd-panel .vsd-uredi .ok').is_visible(); await ev("_vsdTabSet('crtaj')")
        assert await page.locator('#vsd-panel .vsd-list').is_visible()
        g = await ev("[document.getElementById('vsd-panel').getBoundingClientRect().bottom,document.getElementById('dsk-st').getBoundingClientRect().top]"); assert g[0] <= g[1], g
        await ev("()=>{map.setView([44.9022,16.0],17,{animate:false})}"); await page.wait_for_timeout(500)
        assert 'Nagib' in await page.locator('#vsd-panel .vsd-ng').inner_text()
        assert await ev('[_vsdHandles.length,_vsdMids.length]') == [4, 3]
        if slike: await page.screenshot(path=slike + '1.png')
        # Umetanje: "+" između 1. i 2. tačke; indeks kraka na roditelju se pomjera.
        await ev(f"()=>{{vlake[{K}].junctionOnParent=2}}")
        m = await page.locator('.vsd-m').nth(0).bounding_box(); await page.mouse.move(m['x'] + 8, m['y'] + 8); await page.mouse.down(); await page.mouse.move(m['x'] + 60, m['y'] + 8, steps=5); await page.mouse.up(); await page.wait_for_timeout(200)
        s = await ev(f"[vlake[{T1}].pts.length,vlake[{K}].junctionOnParent,vlake[{T1}].pts[1].lo>16.0002,vlake[{T1}].pts[1].la>44.9]"); assert s == [5, 3, True, True], s
        # Pomjeranje čvorišta vuče i početak kraka.
        q = await ev(f"vlake[{T1}].pts[3]"); x, y = await px(q['la'], q['lo']); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 50, y + 30, steps=5); await page.mouse.up(); await page.wait_for_timeout(200)
        s = await ev(f"(()=>{{const a=vlake[{T1}].pts[3],k=vlake[{K}];return [a.la===k.pts[0].la&&a.lo===k.pts[0].lo,k.junctionOnParent,a.la!=={q['la']}]}})()"); assert s == [True, 3, True], s
        # Vrati oba koraka (i krak), pa ponovi.
        await page.keyboard.press('Control+z'); s = await ev(f"[vlake[{K}].pts[0].la,vlake[{K}].pts[0].lo]"); assert abs(s[0] - q['la']) < 1e-9 and abs(s[1] - q['lo']) < 1e-9, s
        await page.keyboard.press('Control+z'); assert await ev(f"[vlake[{T1}].pts.length,vlake[{K}].junctionOnParent]") == [4, 2]
        await page.keyboard.press('Control+y'); assert await ev(f"[vlake[{T1}].pts.length,vlake[{K}].junctionOnParent]") == [5, 3]
        await page.keyboard.press('Control+z')
        # Crtanje: natpis uz kursor.
        await page.keyboard.press('c'); x2, y2 = await px(44.9045, 16.0004); await page.mouse.move(x2 + 150, y2 + 60); await page.wait_for_timeout(150)
        t = await page.locator('.vsd-kur').inner_text(); assert ' m' in t and '%' in t and 'ukupno' in t, t
        b0 = await page.locator('#vsd-panel .vsd-ds').bounding_box(); assert b0['height'] < 60, b0
        if slike: await page.screenshot(path=slike + '2.png')
        await page.keyboard.press('Escape'); assert await page.locator('.vsd-kur').count() == 0
        # GPS vlaka: ručke rijetko, ne neprekinuta traka.
        T2 = await i('T2'); await ev(f"()=>{{_vsdSelect({T2},false);_vsdZoomSel()}}"); await page.wait_for_timeout(600)
        n = await ev('_vsdHandles.length'); assert 5 < n < 60, n
        # Profil izabrane vlake; miš pokazuje mjesto na karti.
        await page.keyboard.press('v'); await page.wait_for_timeout(900); assert await page.locator('#dsk-prof svg polyline').count() == 1
        assert await page.locator('#dsk-prof-n').inner_text() == 'T2' and 'uspon' in await page.locator('#dsk-prof-t').inner_text()
        r = await page.locator('#dsk-prof-g').bounding_box(); await page.mouse.move(r['x'] + r['width'] / 2, r['y'] + 40); await page.wait_for_timeout(100)
        assert await page.locator('.dsk-pt').count() == 1 and 'nagib' in await page.locator('#dsk-prof-t').inner_text()
        if slike: await page.screenshot(path=slike + '3.png')
        await page.mouse.move(700, 200); assert await page.locator('.dsk-pt').count() == 0
        # Tabela i Studio dijele izbor; lager se upisuje dvoklikom.
        await page.locator('#dsk-tab-b').click(); await page.wait_for_timeout(300); red = page.locator('#dsk-tab-t tbody tr')
        await red.nth(0).click(); await page.wait_for_timeout(150); assert await ev('vlake[_vsdSel].nm') == 'T1'
        await page.locator('#dsk-tab-t tbody tr').nth(2).locator('td').nth(8).dblclick(); await page.locator('#dsk-tab-t td input').fill('L7'); await page.keyboard.press('Enter'); await page.wait_for_timeout(500)
        assert await ev(f"vlake[{T2}].lager") == 'L7' and 'L7' in await red.nth(2).inner_text()
        m = await ev("[document.getElementById('map').getBoundingClientRect().bottom,document.getElementById('dsk-prof').getBoundingClientRect().top,document.getElementById('dsk-prof').getBoundingClientRect().bottom,document.getElementById('dsk-tab').getBoundingClientRect().top,document.getElementById('vsd-panel').getBoundingClientRect().bottom]"); assert m[0] <= m[1] + 1 and m[2] <= m[3] + 1 and m[4] <= m[1], m
        if slike: await page.screenshot(path=slike + '4.png')
        await ev("()=>vlakeStudioClose()"); await page.keyboard.press('b'); await page.keyboard.press('v'); await page.wait_for_timeout(600); assert not await page.locator('#dsk-prof').is_visible()
        # Prethodni i sljedeći prikaz.
        await ev("()=>{map.setView([44.95,16.05],14,{animate:false})}"); await page.wait_for_timeout(500); await ev("()=>{map.setView([44.8,16.2],12,{animate:false})}"); await page.wait_for_timeout(500)
        await page.keyboard.press('Alt+ArrowLeft'); await page.wait_for_timeout(500); assert await ev('map.getZoom()') == 14
        await page.keyboard.press('Alt+ArrowRight'); await page.wait_for_timeout(500); assert await ev('map.getZoom()') == 12
        assert not err, err; await b.close()
    print('PASS: Studio i desktop 6.4.4')
if __name__ == '__main__':
    import sys; asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else None))
