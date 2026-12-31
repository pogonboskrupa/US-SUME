"""v7.2.9: Studio „Nova” prima svaku vlaku ili krak (6, 3.1, 3.1.2), i krak vlake koje nema u projektu."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
A = runpy.run_path(str(Path(__file__).parent / 'ref-karta-725.py'), run_name='x'); U = A['U']; SNIMI = os.environ.get('SNIMI')


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = g.evaluate
        await g.set_viewport_size({'width': 360, 'height': 760}); await g.reload(); await g.wait_for_function("typeof StudioD!=='undefined'&&document.readyState==='complete'&&_startupRestore._done"); await g.wait_for_timeout(700)
        await ev("""()=>{window.T=[];showToast=t=>T.push(t);_projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';_projGranica=()=>null;map.setView([44.9,16.2],16,{animate:false});vlakeStudioOpen(true)}""")
        async def nova(br, tacke):
            await ev("()=>{_vsdNova()}"); await g.wait_for_selector('#dlg-input'); await g.wait_for_timeout(350)
            if SNIMI and br == '1': await g.screenshot(path=f'{SNIMI}/nova.png')
            await ev("v=>{document.getElementById('dlg-input').value=v}", br); await g.get_by_role('button', name='Crtaj', exact=True).click(); await g.wait_for_timeout(400)
            if tacke:
                await ev("t=>{t.forEach(p=>_vsdDodajTacku(L.latLng(...p),true));_vsdAutoNext=false;vlakeStudioFinish()}", tacke)
        V = "n=>{const v=vlake.find(x=>x.nm===n);return v&&[v.br,v.kr>0,v.strana,v.pts[0].la,v.pts[0].lo,v.junctionOnParent]}"
        await nova('1', [[44.9, 16.198], [44.9, 16.200], [44.9, 16.202]])
        # krak bez biranja vlake: početak legne na T1 i kad se dodirne pored nje
        await nova('1.2', [[44.9003, 16.200], [44.902, 16.201]]); k = await ev(V, 'T1.2'); assert k[:3] == [1, True, 'D'] and abs(k[3] - 44.9) < 1e-5 and k[5] >= 0, k
        await nova('T1.2.1', [[44.901, 16.2006], [44.9015, 16.203]]); k = await ev(V, 'T1.2.1'); assert k[:3] == [1, True, 'L'] and k[5] >= 0, k
        # T3 nije u projektu: krak se svejedno crta, i to baš gdje je dodirnuto
        await nova('3,6', [[44.898, 16.199], [44.897, 16.2]]); k = await ev(V, 'T3.6'); assert k[:5] == [3, True, 'D', 44.898, 16.199] and k[5] == -1 and 'T3 nije među' in await ev("T.filter(t=>/T3.6/.test(t))[0]"), k
        # zauzet broj i besmislica pitaju ponovo
        for los in ('1.2', '1..2', '1.x'): await nova(los, None); assert '⚠' in await g.locator('#dlg-msg').inner_text(), los; await ev('()=>{_dlgCancel?.()}') if await ev("typeof _dlgCancel==='function'") else await g.get_by_role('button', name='Odustani', exact=True).click(); await g.wait_for_timeout(450)
        assert await ev("vlake.map(v=>v.nm).sort()") == ['T1', 'T1.2', 'T1.2.1', 'T3.6']
        await nova('6', [[44.895, 16.2], [44.894, 16.2]]); assert (await ev(V, 'T6'))[:2] == [6, False]
        assert not err, err; await b.close()
    print('OK Nova: vlaka ili krak')


if __name__ == '__main__': asyncio.run(main())
