"""v7.3.2: stare vlake sa papira kao podloga dok se snimaju nove (stvarno snimanje kroz GPS put), kartica u Vlakama i
Projektu, slanje kolegi zajedno sa kartom; vlake iz projekta kojeg više nema mogu se prebaciti."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent; A = runpy.run_path(str(D / 'ref-projekat-730.py'), run_name='x'); U = A['U']; RING = A['RING']; SNIMI = os.environ.get('SNIMI'); SIROK = os.environ.get('SIROK')
S1 = [[44.8980, 16.2040], [44.8980, 16.2080]]; S2 = [[44.9010, 16.2040], [44.9010, 16.2070]]
MJERE = """(s)=>{const e=document.querySelector(s),B=e.getBoundingClientRect(),o=[];e.querySelectorAll('button,b,small').forEach(b=>{const r=b.getBoundingClientRect();if(r.left<B.left-1||r.right>B.right+1||b.tagName==='BUTTON'&&(r.height<43.5||b.scrollWidth>b.clientWidth+1))o.push([b.textContent,r.height,b.scrollWidth,b.clientWidth])});return o}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        async def spremno():
            await g.wait_for_function("typeof StareVlake!=='undefined'&&document.readyState==='complete'&&_startupRestore._done"); await g.wait_for_timeout(700); await ev(A['SEED'], RING)
            if SIROK: await g.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await spremno()
        async def snimak(n):
            await g.wait_for_timeout(250)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/sv-{n}.png')
        # 1) Bez papira kartica vodi na dodavanje
        await ev("()=>{switchTab('vlake');StareVlake.odmah()}"); assert 'Dodaj papir' in await g.locator('#stv-vlake').inner_text(); m = await ev(MJERE, '#stv-vlake'); assert not m, m
        kid = await ev(A['KARTA']); await ev("()=>{StareVlake.odmah()}"); assert 'Precrtaj stare vlake' in await g.locator('#stv-vlake').inner_text()
        # 2) Precrtane linije ostaju na karti, papir ne mora biti upaljen
        await ev("""async([id,t])=>{const k=RefKarta.karte().find(k=>k.id===id);await RefKarta.izaberi(id);for(const [nm,l] of t)ReferenceVlake.dodajLiniju(nm,l);k.vis=false;StareVlake.odmah()}""", [kid, [['T1', S1], ['T2', S2]]])
        t = await g.locator('#stv-vlake').inner_text(); assert '2 sa papira' in t, t; m = await ev(MJERE, '#stv-vlake'); assert not m, m; await snimak('1')
        assert await ev("vlake.length===0&&_OL.loadQueue().length===0"), 'stare vlake nisu vlake projekta'
        await ev("()=>{switchTab('projekat')}"); await g.wait_for_timeout(500); assert await g.locator('#stv-proj').is_visible() and 'Stare vlake' in await g.locator('#stv-proj').inner_text(); m = await ev(MJERE, '#stv-proj'); assert not m, m; await snimak('2')
        OZ = "[...document.querySelectorAll('.stv-oz')].map(e=>e.textContent+(e.classList.contains('g')?'*':''))"
        await ev("()=>{switchTab('karta')}"); assert await ev(OZ) == ['stara T1', 'stara T2']; assert await ev("getComputedStyle(map.getPane('stareVlake')).pointerEvents") == 'none'
        # Papir se odavde upali na karti i ugasi
        await ev("()=>{switchTab('vlake')}"); await g.locator('#stv-vlake button', has_text='Papir na kartu').click(); await g.wait_for_function("RefKarta.karte().find(k=>k.crtano?.length).vis&&_activeTab==='karta'")
        await ev("()=>{switchTab('vlake')}"); await g.locator('#stv-vlake button', has_text='Sakrij papir').click(); await g.wait_for_function("!RefKarta.karte().find(k=>k.crtano?.length).vis"); await ev("()=>{switchTab('karta')}")
        # 3) Snima se nova T1 uz staru T1: broj smije biti isti, traka kaže stranu, a gotova stara izblijedi
        await ev("""()=>{_dlgActions=async()=>0;_updFabVisibility();document.getElementById('brec').click();}"""); await g.wait_for_timeout(700); assert await ev('recOn'), await ev('T')
        HOD = """async([la0,lo0,dla,dlo,n])=>{_vlSig=null;const z=[];window.__t=window.__t||Date.now()-3e6;for(let i=0;i<n;i++){__t+=1000;_kret.dobar=0;lastP={la:la0+dla*i,lo:lo0+dlo*i,ac:5};_lastGpsFixTime=Date.now();_vlakaProcessGpsPoint(lastP.la,lastP.lo,5,300,1,__t);StareVlake.poz();z.push(document.getElementById('stara-info')?.hidden?null:document.getElementById('stara-info')?.textContent)}return z}"""
        d = .9 / 111132; e_ = 1.1 / 78900
        z = await ev(HOD, [44.8980 - 40 / 111132, 16.2045, 0, e_, 25]); assert 'Stara T1 · 40 m ← lijevo' in z[-1], z[-3:]   # ide na istok, stara je sjeverno
        await snimak('3'); r = await ev("(()=>{const e=document.getElementById('stara-info').getBoundingClientRect();return [e.left>50,e.right<innerWidth-50,e.top>80]})()"); assert all(r), r
        z = await ev(HOD, [44.8980 - 38 / 111132, 16.2045 + 25 * e_, d, 0, 41]); assert 'pravo' in z[8] and z[-1] == 'Na staroj T1', (z[8], z[-1])
        await ev(HOD, [44.8980, 16.2045 + 25 * e_, 0, e_, 225]); assert await ev("document.getElementById('stara-info').classList.contains('na')")
        await ev("()=>{stopRec();document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none')}"); await g.wait_for_timeout(500)
        assert await ev("document.getElementById('stara-info').hidden") and await ev("vlake.map(v=>v.nm)") == ['T1'], await ev("vlake.map(v=>v.nm)")
        assert await ev("StareVlake.stanje().l.map(x=>x.u>=.7)") == [True, False] and await ev(OZ) == ['stara T1*', 'stara T2'], await ev("StareVlake.stanje().l.map(x=>x.u)")
        await ev("()=>{switchTab('vlake')}"); await g.wait_for_timeout(400); assert 'snimljeno 1' in await g.locator('#stv-vlake').inner_text()
        # 4) Zauzet broj: stara T1 ide u projekat pod drugim brojem
        await ev("async id=>{await RefKarta.vlake(id)}", kid); await g.wait_for_timeout(200); assert await ev(OZ) == [], 'u alatu se crta samo ono što se bira'
        await g.get_by_role('button', name='Drugi broj').click(); await g.wait_for_timeout(200); n = await ev("RefKarta.aktivna().crtano.map(c=>c.nm)"); assert n == ['T3', 'T2'], n; m = await ev("[...document.querySelectorAll('#refkarta-results button')].every(b=>b.scrollWidth<=b.clientWidth+1)"); assert m; await snimak('4')
        await ev("RefKarta.kraj(true)"); assert await ev(OZ) == ['stara T3*', 'stara T2']
        # 5) Prekidač, i poslije gašenja; kolega dobija kartu zajedno sa precrtanim vlakama
        await ev("()=>{switchTab('vlake')}"); await g.locator('#stv-vlake .vl-baf-sw').click(); await g.wait_for_timeout(300); assert await ev(OZ) == []
        await g.wait_for_timeout(200); await g.reload(); await spremno(); await ev("()=>{StareVlake.odmah()}"); assert await ev(OZ) == [] and '2 sa papira' in await ev("document.getElementById('stv-vlake').textContent"); await ev("StareVlake.prikazi(true)"); assert len(await ev(OZ)) == 2
        await ev("async id=>{await RefKarta.otvori();podaciPosalji=async(...a)=>{window.PAK=a;return true};AK=2;await RefKarta.vise(id);await RefKarta.izKml(PAK[2],'Edin')}", kid); k = await ev("RefKarta.karte().map(k=>(k.crtano||[]).map(c=>c.nm))"); assert k == [['T3', 'T2']] * 2, k
        # 6) Projekat kojeg više nema: vlake se prebace, a upis na server ne stane jer je stari red obrisan
        await ev("""()=>{AK=null;vlake.forEach(v=>{v.projektId='NEMA';v.sbId='srv1';v.rev=4});localStorage.removeItem(_OL.QUEUE);T.length=0;_vlBezPristupaJavi();impVlakaOpen('P14');_impProjekti()}"""); assert 'kojeg više nema' in ' '.join(await ev('T')); t = await g.locator('#imv-projekti').inner_text(); assert t.startswith('Projekat kojeg više nema'), t; await snimak('5')
        await g.locator('#imv-projekti .imv-izb').first.click(); await g.wait_for_timeout(300); await ev("()=>{_impSve();return impVlakaConfirm()}"); await g.wait_for_timeout(400)
        assert await ev("vlake.map(v=>v.projektId)") == ['P14'] and await ev("_OL.loadQueue().filter(o=>o.type==='upsert_vlaka').map(o=>[o.payload.projekt_id,!!o._mojom])") == [['P14', True]]
        # 7) 320 px, dan
        await g.set_viewport_size({'width': 320, 'height': 640}); await ev("()=>{document.documentElement.dataset.fieldTheme='day';_aktivniProjektId='P81';switchTab('vlake');StareVlake.odmah()}"); await g.wait_for_timeout(300); m = await ev(MJERE, '#stv-vlake'); assert not m, m; await g.locator('#stv-vlake').scroll_into_view_if_needed(); await snimak('6')
        assert not err, err; await b.close()
    print('OK stare vlake')


if __name__ == '__main__': asyncio.run(main())
