"""v6.6.0: 40 minuta bez ijednog dodira — vlaka i trag se snimaju do kraja, ništa ne prekida; prekinuto snimanje se nastavlja samo."""
import asyncio, importlib.util
from pathlib import Path
from playwright.async_api import async_playwright
spec = importlib.util.spec_from_file_location('t', Path(__file__).with_name('vlaka-snimanje-615.py')); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
# Hod 1 m/s na sjever sa šumom, 5 min stajanja od 15. minute; svi tajmeri aplikacije idu po istom (ubrzanom) satu.
HOD = """([od,do_])=>{for(let s=od;s<do_;s+=2){const h=s<900?s:s<1200?900:s-300,t=__T0+s*1000;onP({timestamp:t,coords:{latitude:44.9+h/111195+Math.sin(s*1.7)*.000004,longitude:16.13+Math.cos(s*2.3)*.000005,altitude:500,accuracy:5,speed:s>=900&&s<1200?0:1,heading:0}})}}"""
async def main():
    async with async_playwright() as p:
        for vrsta in ('vlaka', 'trag'):
            b, pg, err = await T.U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, T.LS); ev = pg.evaluate
            await pg.clock.install(); await ev(T.PRIPREMA); await ev("()=>{window.__T0=Date.now();gpsOn=true;window.__r=0;addEventListener('beforeunload',()=>__r++)}")
            await ev(HOD, [0, 2]); await ev("()=>{switchTab('karta');" + ("window.__v=__nova()" if vrsta == 'vlaka' else "fabSnimTrag()") + "}")
            await pg.clock.run_for(1500)
            for m in range(40):   # pa minutu po minutu
                await ev(HOD, [m * 60 + 2, m * 60 + 62]); await pg.clock.run_for(60000)
            r = await ev("v=>{const p=v==='vlaka'?__v.pts:_tragPts.map(q=>({la:q[0],lo:q[1]}));return {on:v==='vlaka'?recOn&&!recPaused:_tragOn&&!_tragPaused,m:Math.round(calcL(p)),kraj:Math.round((p.at(-1).la-44.9)*111195),prijava:getComputedStyle(document.getElementById('auth-screen')).display}}", vrsta)
            assert r['on'] and r['prijava'] == 'none', (vrsta, r)
            assert 2020 < r['m'] < 2230 and r['kraj'] > 2060, (vrsta, 'hod je 2102 m', r)
            assert not err, err; await b.close()
        # Prekinuto usred snimanja: bez odgovora se nastavlja samo
        b, pg, err = await T.U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, T.LS); ev = pg.evaluate; await pg.clock.install()
        await ev("()=>{localStorage.setItem(_CRASH_TRAG_KEY,JSON.stringify({ts:Date.now()-60000,pts:[[44.9,16.13,500,Date.now()-90000,5],[44.9003,16.13,500,Date.now()-60000,5]]}));_crashCheck();}")
        await pg.clock.run_for(1000); assert 'nastavlja se samo' in await pg.locator('#dlg-msg').inner_text(); assert not await ev('_tragOn')
        await pg.clock.run_for(16000); await pg.wait_for_function('()=>_tragOn&&_tragPts.length>=2', timeout=8000)
        assert not err, err; await b.close(); print('OK bez dodira 40 min')
if __name__ == '__main__': asyncio.run(main())
