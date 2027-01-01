"""v6.6.9: krak se računa kao krak + vlaka do mjesta gdje krak kreće; Word „Dužina traktorskih vlaka" po obrascu firme."""
import asyncio, io, os, re, runpy, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from playwright.async_api import async_playwright
D = runpy.run_path(str(Path(__file__).with_name('desktop-640.py')), run_name='d')
SNIMI, W = os.environ.get('SNIMI'), '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
# 0.001° geografske širine = 111,2 m. T1 je nacrtana sa DVIJE tačke, krak kreće između njih.
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'Odjel 23/2',gj:'Vojskova & "Una"',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
window._msrDemElevTacka=async()=>400;const mk=(nm,kr,pts,x)=>Object.assign({nm,br:+nm.slice(1).split('.')[0],kr,lager:'',projekt_id:'P',korisnik_id:me,pts:pts.map(p=>({la:44.9+p[0],lo:16+p[1],al:0}))},x||{});
_applyVlakeRows([mk('T1',0,[[0,0],[.005,0]],{lager:'L1'}),mk('T1.1',1,[[.002,0],[.002,.002]]),mk('T1.1.1',1,[[.002,.001],[.003,.001]]),mk('T1.2',2,[[.004,0],[.004,-.002]],{na_putu:true,lager:'L2'}),mk('T2',0,[[0,.005],[.001,.005]]),mk('T10',0,[[0,.007],[.002,.007]])]);
map.setView([44.9022,16.003],16,{animate:false});rndList()}"""

def tekst(e): return ''.join(t.text or '' for t in e.iter(W + 't'))
def citaj(b):
    z = zipfile.ZipFile(io.BytesIO(b)); assert z.testzip() is None
    for n in z.namelist():
        if n.endswith(('.xml', '.rels')): ET.fromstring(z.read(n))
    r = ET.fromstring(z.read('word/document.xml'))
    t = [[[tekst(c).strip() for c in q.findall(W + 'tc')] for q in x.findall(W + 'tr')] for x in r.iter(W + 'tbl')]
    return z, t, tekst(r), tekst(ET.fromstring(z.read('word/header1.xml')))

async def main():
    async with async_playwright() as p:
        for tema, w, h in (('night', 320, 700), ('day', 390, 800)):
            b, page, err = await D['UIE']['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': w, 'height': h}); await ev(SEED); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'"); await page.wait_for_timeout(300)
            r = await ev("()=>{const o={};for(const v of vlake){const l=_vlDoLagera(v);o[v.nm]=[l.svoj,l.uz,l.uk].map(Math.round)}return o}")
            k = 78.8 * 2   # 0.002° dužine na 44.9°
            assert r['T1'] == [556, 0, 556] and r['T2'][1] == 0, r
            assert abs(r['T1.1'][0] - k) < 2 and abs(r['T1.1'][1] - 222) <= 1, r                       # 222 m, ne 0 ni 556 (najbliža TAČKA)
            assert abs(r['T1.1.1'][1] - (222 + k / 2)) < 2, r                                          # krak kraka: preko oba
            assert r['T1.2'][1] == 0, r                                                                 # svoj lager na kraju
            # Isto piše u tabu Vlake, u prozoru vlake i u Projektu; mreža ostaje zbir stvarnih dužina
            await ev("()=>switchTab('vlake')"); red = page.locator('#vl .vrow', has_text='T1.1').first
            assert f"{r['T1.1'][2]} m" in await red.locator('.vcard-km').inner_text() and f"{r['T1.1'][0]} m" in await red.locator('.vcard-sub').inner_text()
            if SNIMI: await page.screenshot(path=f'{SNIMI}/w-vlake-{w}.png')
            await ev("()=>{switchTab('karta');const i=vlake.findIndex(v=>v.nm==='T1.1');showVlakaPopup(i,L.latLng(44.902,16.001))}"); t = await page.locator('#vp-info .vp-tiles').inner_text(); assert 'do lagera' in t.lower() and f"{r['T1.1'][2]} m" in t, t
            await ev("()=>{closeVlakaPopup();switchTab('projekat')}"); await page.wait_for_timeout(200)
            t = await page.locator('.project-vl-row', has_text='T1.1').first.inner_text(); assert f"{r['T1.1'][2]} m" in t and 'krak' in t, t
            uk = await ev("Math.round(vlake.reduce((s,v)=>s+calcL(v.pts),0))"); assert ('%.2f km' % (uk / 1000)) in await page.locator('#project-vlake-count').inner_text()
            # Prozor za Word: svi redovi, zone; krak prati svoju vlaku dok mu se ne izabere druga
            await ev("()=>_projTab('vise')"); await page.locator('#pd-word-btn').click(); await page.locator('.vw').wait_for()
            assert await page.locator('#vw-odjel').input_value() == '23/2' and await page.locator('.vw-r b').all_inner_texts() == ['T1', 'T1.1', 'T1.1.1', 'T1.2', 'T2', 'T10']
            m = await ev("()=>{const e=document.querySelector('.vw'),q=e.getBoundingClientRect();return [q.left>=0&&q.right<=innerWidth&&q.top>=0&&q.bottom<=innerHeight,e.scrollWidth<=e.clientWidth,[...e.querySelectorAll('.vw-r')].every(x=>x.scrollWidth<=x.clientWidth+1),[...e.querySelectorAll('button,select,input')].every(x=>x.offsetHeight>=44)]}"); assert all(m), m
            if SNIMI: await page.screenshot(path=f'{SNIMI}/w-prozor-{w}.png')
            async def preuzmi():
                async with page.expect_download() as d: await page.get_by_text('Sačuvaj Word').click()
                f = await d.value; assert f.suggested_filename == 'Duzina_vlaka_23_2.docx', f.suggested_filename
                q = await f.path(); return Path(q).read_bytes()
            z, tab, sve, zag = citaj(await preuzmi()); m = [r[n][2] for n in ('T1', 'T1.1', 'T1.1.1', 'T1.2', 'T2', 'T10')]
            assert len(tab) == 1 and tab[0][0][:2] == ['R/B', 'BROJ VLAKE'] and [x[1:] for x in tab[0][1:-1]] == [[n, str(v)] for n, v in zip(('T1', 'T1.1', 'T1.1.1', 'T1.2', 'T2', 'T10'), m)], tab
            assert [x[0] for x in tab[0][1:-1]] == ['1.', '2.', '3.', '4.', '5.', '6.'] and tab[0][-1] == ['UKUPNO', str(sum(m))], tab
            assert 'ZONA' not in sve and 'TRAKTORSKIH VLAKA' in sve and f'(STDP) iznosi:  {int(sum(m) / 6 + .5)}  metara' in sve and '{{' not in sve + zag and '23/2' in zag and 'Vojskova & "Una"' in zag, (sve, zag)
            if SNIMI: Path(f'{SNIMI}/w-jedna.docx').write_bytes(z.fp.getvalue())
            assert await page.locator('.vw-z').count() == 0 and f'STDP {int(sum(m) / 6 + .5)} m' in await page.locator('#vw-u').inner_text()
            await page.get_by_role('button', name='Transportne zone').click()
            uz = lambda nm, z: page.get_by_role('group', name='Transportna zona za ' + nm, exact=True).get_by_role('button', name=z, exact=True)
            await uz('T1', 'II').click(); assert await uz('T1.1.1', 'II').get_attribute('aria-pressed') == 'true'
            await uz('T1.2', 'I').click()
            o = await ev("()=>{const e=document.querySelector('.vw');return [e.scrollWidth<=e.clientWidth,[...e.querySelectorAll('.vw-r')].every(x=>x.scrollWidth<=x.clientWidth+1)]}"); assert o == [True, True], o
            if SNIMI: await page.screenshot(path=f'{SNIMI}/w-zone-{w}.png')
            z, tab, sve, _ = citaj(await preuzmi())
            assert [[x[1] for x in q[1:-1]] for q in tab] == [['T1.2', 'T2', 'T10'], ['T1', 'T1.1', 'T1.1.1']] and 'ZONA II' in sve, tab
            zI, zII = [r[n][2] for n in ('T1.2', 'T2', 'T10')], [r[n][2] for n in ('T1', 'T1.1', 'T1.1.1')]   # svaka zona svoj zbir i STDP
            assert [q[-1][1] for q in tab] == [str(sum(zI)), str(sum(zII))] and re.findall(r'\(STDP\) iznosi:  (\d+)', sve) == [str(int(sum(x) / 3 + .5)) for x in (zI, zII)], (tab, sve)
            await page.get_by_role('button', name='Bez zona').click(); _, tab, sve, _ = citaj(await preuzmi()); assert len(tab) == 1 and 'ZONA' not in sve; await page.get_by_role('button', name='Transportne zone').click()
            if SNIMI: Path(f'{SNIMI}/w-dvije.docx').write_bytes(z.fp.getvalue())
            # Izbor zona se pamti; 60 redova prelazi na drugu stranu sa zaglavljem tabele
            await page.get_by_label('Zatvori', exact=True).last.click(); await page.locator('#pd-word-btn').click(); assert await uz('T1', 'II').get_attribute('aria-pressed') == 'true'
            await page.keyboard.press('Escape')
            u = await ev("async()=>{const u=await VlakeWord.napravi({odjel:'1',gj:'X',zone:[{zona:'I',redovi:Array.from({length:60},(_,i)=>({nm:'T'+(i+1),m:100+i}))}]});return Array.from(u)}"); z, tab, _, _ = citaj(bytes(u)); assert len(tab[0]) == 62 and b'tblHeader' in z.read('word/document.xml')
            if SNIMI: Path(f'{SNIMI}/w-60.docx').write_bytes(bytes(u))
            assert not err, err
            await b.close()
    print('OK krak do lagera i Word dužina vlaka')
if __name__ == '__main__':
    asyncio.run(main())
