"""Izmjeri → Uredi je pravi editor (v7.0.2), stvarni index.html, dodir, 360 i 320 px.

Čuva: dodir na kartu NE produžava liniju, tačke se vuku prstom (meta ≥ 44 px), tačka se ubacuje na
sredini stranice i briše, Poništi vraća korak, ＋ izričito uključuje dodavanje na kraj, Odustani vraća
mjerenje kakvo je bilo, rupa se uređuje isto, a kartica ne raste.
"""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright

D = Path(__file__).parent
g = runpy.run_path(str(D / 'ui-editor.py'), run_name='u')
SNIMI = os.environ.get('SNIMI')

KV = [[44.8800, 16.1500], [44.8800, 16.1520], [44.8812, 16.1520], [44.8812, 16.1500]]
RUPA = [[44.8804, 16.1506], [44.8804, 16.1514], [44.8809, 16.1510]]
PTS = "()=>_msrPts.map(p=>[+p.lat.toFixed(6),+p.lng.toFixed(6)])"
REG = "id=>{const m=_msrRegistry.find(x=>x.id===id);return {n:m.pts.length,p:m.pts.map(p=>[+p.lat.toFixed(6),+p.lng.toFixed(6)]),r:(m.rupe||[]).map(r=>r.length),name:m.name,color:m.color}}"


async def main():
    async with async_playwright() as p:
        for sirina, tema in ((360, 'night'), (320, 'day')):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await page.set_viewport_size({'width': sirina, 'height': 740})
            cdp = await page.context.new_cdp_session(page)
            await cdp.send('Emulation.setDeviceMetricsOverride', {'width': sirina, 'height': 740, 'deviceScaleFactor': 1, 'mobile': True})
            await cdp.send('Emulation.setTouchEmulationEnabled', {'enabled': True})

            async def prst(x, y, na=None):
                t = lambda a, b: [{'x': a, 'y': b}]
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': t(x, y)})
                if na:
                    for i in range(1, 9):
                        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': t(x + (na[0] - x) * i / 8, y + (na[1] - y) * i / 8)})
                        await page.wait_for_timeout(20)
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                await page.wait_for_timeout(450)

            async def sredina(sel, i=0):
                r = await page.locator(sel).nth(i).bounding_box()
                return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2, r['width'], r['height']

            async def rucka(la, lo, kl='.msre-t'):
                """Ručka koja stoji na zadanoj koordinati."""
                pt = await page.evaluate("([a,o])=>{const p=map.latLngToContainerPoint([a,o]),r=map.getContainer().getBoundingClientRect();return [p.x+r.left,p.y+r.top]}", [la, lo])
                for i in range(await page.locator(kl).count()):
                    x, y, _, _ = await sredina(kl, i)
                    if abs(x - pt[0]) < 6 and abs(y - pt[1]) < 6:
                        return x, y
                raise AssertionError((sirina, 'nema ručke', la, lo, kl))

            async def uredi(mod, pts, rupe=None):
                await page.evaluate("""([mod,pts,rupe])=>{_msrRegistry.length=0;switchTab('karta');
                  const m={id:'mr_t',projektId:null,name:'Proba',date:new Date().toISOString(),gj:'',odjel:'',color:'#fcd34d',mode:mod,
                    pts:pts.map(p=>({lat:p[0],lng:p[1],elev:200}))};
                  if(rupe)m.rupe=[rupe.map(p=>({lat:p[0],lng:p[1]}))];
                  _msrRegistry.push(m);_msrRegSave();_msrFetchElev=async()=>200;map.setView([44.8806,16.1510],17,{animate:false});_msrRegZoom('mr_t')}""", [mod, pts, rupe])
                await page.wait_for_timeout(700)

            await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")

            # ── Površina: dodir na kartu ne dodaje ──
            await uredi('area', KV)
            prije = await page.evaluate(PTS)
            await prst(sirina * 0.5, 120)
            assert await page.evaluate(PTS) == prije, (sirina, 'dodir na kartu je produžio liniju')
            assert await page.locator('.msre-t').count() == 4, (sirina, 'ručke')
            _, _, w, h = await sredina('.msre-t')
            assert w >= 44 and h >= 44, (sirina, 'meta za prst', w, h)
            assert await page.locator('.msre-m').count() == 4, (sirina, 'sredine stranica')

            # kartica: ne raste, sve unutar ekrana
            async def kartica(n):
                m = await page.evaluate("""()=>{const e=document.getElementById('msr-quick-meta'),r=e.getBoundingClientRect(),b=[...e.querySelectorAll('button')].filter(x=>x.offsetParent);
                  return {h:Math.round(r.height),sire:e.scrollWidth-e.clientWidth,van:b.filter(x=>{const q=x.getBoundingClientRect();return q.right>innerWidth||q.bottom>innerHeight+1}).map(x=>x.id),
                  niska:b.filter(x=>x.getBoundingClientRect().height<39).map(x=>x.id),sece:b.filter(x=>x.id!=='mqm-mjesto'&&x.scrollWidth>x.clientWidth+1).map(x=>x.id||x.textContent)}}""")
                if SNIMI:
                    await page.screenshot(path=f'{SNIMI}/me-{sirina}-{n}.png')
                assert m['h'] <= 170 and m['sire'] <= 1 and not m['van'] and not m['niska'] and not m['sece'], (sirina, n, m)
            await kartica('povrsina')

            # ── vučenje tačke ──
            x, y = await rucka(*KV[0])
            await prst(x, y, (x - 30, y + 25))
            sad = await page.evaluate(PTS)
            assert len(sad) == 4 and sad[0] != prije[0] and sad[1:] == prije[1:], (sirina, 'vuča', sad)
            assert (await page.evaluate(REG, 'mr_t'))['p'] == sad
            await page.locator('#mqm-undo').click()
            assert await page.evaluate(PTS) == prije, (sirina, 'poništi vuču')

            # ── ubacivanje na sredini i brisanje ──
            x, y = await rucka((KV[0][0] + KV[1][0]) / 2, (KV[0][1] + KV[1][1]) / 2, '.msre-m')
            await prst(x, y)
            assert len(await page.evaluate(PTS)) == 5, (sirina, 'ubacivanje')
            assert await page.locator('.msre-t.on').count() == 1, 'ubačena je izabrana'
            await page.locator('#mqm-brisi-tacku').click()
            assert await page.evaluate(PTS) == prije, (sirina, 'brisanje ubačene')
            assert await page.locator('#mqm-brisi-tacku').is_disabled(), 'bez izbora nema brisanja'
            await prst(*(await rucka(*KV[1])))
            await page.locator('#mqm-brisi-tacku').click()
            assert len(await page.evaluate(PTS)) == 3
            await prst(*(await rucka(*KV[2])))
            assert await page.locator('#mqm-brisi-tacku').is_disabled(), 'poligon ne ide ispod 3'
            await page.locator('#mqm-undo').click()
            assert await page.evaluate(PTS) == prije

            # ── vuča sredine = nova tačka ──
            x, y = await rucka((KV[1][0] + KV[2][0]) / 2, (KV[1][1] + KV[2][1]) / 2, '.msre-m')
            await prst(x, y, (x - 35, y))
            assert len(await page.evaluate(PTS)) == 5, (sirina, 'vuča sredine')
            await page.locator('#mqm-undo').click()
            assert await page.evaluate(PTS) == prije

            # ── ＋ dodavanje na kraj samo kad je uključeno ──
            await page.locator('#mqm-dodaj').click()
            await prst(sirina * 0.5, 130)
            assert len(await page.evaluate(PTS)) == 5, (sirina, 'dodavanje na kraj')
            await page.locator('#mqm-dodaj').click()
            await prst(sirina * 0.3, 150)
            assert len(await page.evaluate(PTS)) == 5, 'isključeno dodavanje'

            # ── Odustani vraća sve ──
            await page.locator('#mqm-vise-btn').click()
            await page.locator('#mqm-boje .mqm-boja').nth(3).click()
            await page.locator('#mqm-vise-btn').click()
            assert await page.locator('.mqm-pre').inner_text() == 'Odustani'
            await page.locator('.mqm-pre').click()
            r = await page.evaluate(REG, 'mr_t')
            assert r['p'] == prije and r['color'] == '#fcd34d', (sirina, 'odustani', r)
            assert await page.locator('.msre-t').count() == 0 and not await page.locator('#msr-quick-meta').is_visible()

            # ── Sačuvaj zadržava ──
            await uredi('area', KV)
            x, y = await rucka(*KV[0])
            await prst(x, y, (x - 30, y + 25))
            sad = await page.evaluate(PTS)
            await page.locator('.mqm-ok').click()
            assert (await page.evaluate(REG, 'mr_t'))['p'] == sad and await page.locator('.msre-t').count() == 0

            # ── rupa se uređuje ──
            await uredi('area', KV, RUPA)
            assert await page.locator('.msre-t').count() == 7, (sirina, 'ručke rupe', await page.locator('.msre-t').count())
            x, y = await rucka(*RUPA[2])
            await prst(x, y, (x + 20, y - 15))
            r = await page.evaluate("()=>_msrRegistry[0].rupe[0].map(p=>[p.lat,p.lng])")
            assert len(r) == 3 and abs(r[2][0] - RUPA[2][0]) > 0.00005, (sirina, 'vuča rupe', r)
            assert await page.evaluate(PTS) == prije, 'vanjski obris netaknut'
            await page.locator('#mqm-brisi-tacku').click()
            assert (await page.evaluate(REG, 'mr_t'))['r'] == [], 'rupa sa 2 tačke se uklanja cijela'
            await page.locator('#mqm-undo').click()
            assert (await page.evaluate(REG, 'mr_t'))['r'] == [3]
            await page.locator('.mqm-pre').click()

            # ── nagib: dvije tačke, bez ubacivanja/brisanja/dodavanja ──
            await uredi('nagib', KV[:2])
            assert await page.locator('.msre-t').count() == 2 and await page.locator('.msre-m').count() == 0
            assert not await page.locator('#mqm-dodaj').is_visible()
            await prst(*(await rucka(*KV[0])))
            assert await page.locator('#mqm-brisi-tacku').is_disabled()
            await kartica('nagib')

            # ── prelaz na drugi tab zatvara editor, izmjena ostaje ──
            await page.evaluate("switchTab('vlake')")
            await page.wait_for_timeout(300)
            assert await page.locator('.msre-t').count() == 0 and not await page.locator('#msr-quick-meta').is_visible()
            assert await page.evaluate("_msrOn===false && _mqmId===null")

            # ── novo mjerenje nema editorske alate ──
            await page.evaluate("()=>{switchTab('karta');switchTab('mjtrg');_mjtrgTab('msr');_msrSetMode('dist');msrStart()}")
            await prst(sirina * 0.4, 200)
            await prst(sirina * 0.6, 260)
            await page.evaluate("msrStop()")
            assert await page.locator('#msr-quick-meta').is_visible() and not await page.locator('#mqm-undo').is_visible()
            assert await page.locator('.mqm-pre').inner_text() == 'Preskoči'
            assert not err, err
            await b.close()
    print('msr-editor-702: OK')


asyncio.run(main())
