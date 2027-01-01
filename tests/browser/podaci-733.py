"""v7.3.3: podaci na telefonu se ne gube — promjena naloga prekinuta na pola, oštećeni zapisi, puna memorija."""
import asyncio, json, runpy
from pathlib import Path
from playwright.async_api import async_playwright
R = Path(__file__).parent
U = runpy.run_path(str(R / 'ui-editor.py'), run_name='x'); D = runpy.run_path(str(R / 'dan-offline-731.py'), run_name='x')
A, B = U['UID'], '22222222-2222-4222-8222-222222222222'; PROF = {'is_admin': False, 'sumarija': 'Bosanska Krupa'}
BROJ = "()=>({tragovi:_tragRegistry.length,mjerenja:_msrRegistry.length,tacke:_tacke.length,slike:_locFotos.length,vlake:vlake.length,projekti:_projekti.length})"
SVE = "()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o}"
PUNO = "()=>{let n=2e6,i=0;while(n>=1){try{localStorage.setItem('zz'+i++,'x'.repeat(n))}catch(e){n=Math.floor(n/2)}}}"


def prof(u): return json.dumps({'ts': 0, 'data': {'id': u, 'odobren': True, 'ime': 'T', 'prezime': 'E', **PROF}})


async def osvjezi(g, ms=30000):
    await g.reload(wait_until='domcontentloaded'); await g.wait_for_function('window._startupRestore&&_startupRestore._done&&_appEntered', timeout=ms); await g.wait_for_timeout(1200)


async def nalog(p, prekid):
    """Drugi radnik se prijavi na isti telefon; aplikacija se ugasi kad su podaci već sklonjeni."""
    b, g, _ = await U['pokreni'](p, PROF); await g.evaluate(D['RADI']); prije = await g.evaluate(BROJ); assert all(prije.values()), prije
    await g.evaluate("p=>localStorage.setItem('tvlake_ol_profile',p)", prof(B))
    if prekid:
        await g.context.add_init_script("if(sessionStorage.getItem('prekid')==='1')addEventListener('DOMContentLoaded',()=>{const w=_wipeAllLocalUserData;_wipeAllLocalUserData=async function(){await w();sessionStorage.setItem('prekid','2');throw new Error('ugašeno')}})")
        await g.evaluate("sessionStorage.setItem('prekid','1')"); await g.reload(wait_until='domcontentloaded'); await g.wait_for_function("sessionStorage.getItem('prekid')==='2'", timeout=30000); await g.wait_for_timeout(300)
    if prekid != 'vrati':
        await osvjezi(g); s = await g.evaluate(BROJ); assert not any(s.values()), ('drugi korisnik vidi tuđe', s)
    await g.evaluate("p=>localStorage.setItem('tvlake_ol_profile',p)", prof(A)); await osvjezi(g); posl = await g.evaluate(BROJ)
    assert posl == prije, ('izgubljeno pri promjeni naloga', prekid, prije, posl)
    assert await g.evaluate("localStorage.getItem('tvlake_nalog_prelaz')") is None; await b.close()


async def osteceno(p, sve):
    """Po jedan neispravan član u svakom spisku i odsječen red za slanje: ostalo mora biti tu, original zadržan."""
    sve = dict(sve)
    for k in ('tvlake_tragovi', 'tvlake_mjerenja', 'tvlake_tacke', 'tvlake_loc_fotos', 'tvlake_local_vlake'): sve[k] = json.dumps([None, {'la': None}, *json.loads(sve[k])])
    o = json.loads(sve['tvlake_ol_projekti']); o['data'].insert(0, None); sve['tvlake_ol_projekti'] = json.dumps(o)
    sve['tvlake_ol_queue'] = sve['tvlake_ol_queue'][:len(sve['tvlake_ol_queue']) // 2]
    b, g, err = await U['pokreni'](p, PROF, sve); await g.wait_for_timeout(1500)
    assert await g.evaluate(BROJ) == {'tragovi': 1, 'mjerenja': 1, 'tacke': 1, 'slike': 1, 'vlake': 3, 'projekti': 1}, await g.evaluate(BROJ)
    z = await g.evaluate("()=>Object.keys(localStorage).filter(k=>k.endsWith('_ostecen')).sort()")
    assert z == ['tvlake_loc_fotos_ostecen', 'tvlake_local_vlake_ostecen', 'tvlake_mjerenja_ostecen', 'tvlake_ol_queue_ostecen', 'tvlake_tacke_ostecen', 'tvlake_tragovi_ostecen'], z
    red = await g.evaluate("_OL.loadQueue(true).map(o=>o.type+':'+(o.payload.nm||''))")
    assert all(red.count('upsert_vlaka:' + n) == 1 for n in ('T1', 'T1.1', 'T9')), ('neposlana vlaka nije u redu', red)
    assert not err, err[:3]; await b.close()


async def puno(p, sve):
    """Kad memorija nema mjesta, upozorenje se ne smije prekriti potvrdom da je sačuvano."""
    b, g, _ = await U['pokreni'](p, PROF, sve); await g.evaluate(PUNO)
    for f in ("()=>_createTacka(44.9,16.2,'P')", "()=>{msrStart();_msrSetMode('area');[[44.9,16.2],[44.901,16.2],[44.901,16.202]].forEach(p=>_msrAddPoint(L.latLng(...p)));msrStop();document.getElementById('mqm-name').value='P';_mqmSave()}"):
        await g.evaluate(f); t = await g.evaluate("document.getElementById('toast-msg').textContent"); assert 'NEMA MJESTA' in t, t
    await g.wait_for_timeout(6100); assert await g.evaluate("()=>{showToast('obično');return document.getElementById('toast-msg').textContent}") == 'obično'; await b.close()


async def main():
    async with async_playwright() as p:
        b, g, _ = await U['pokreni'](p, PROF); await g.evaluate(D['RADI']); sve = await g.evaluate(SVE); await b.close()
        await asyncio.gather(nalog(p, ''), nalog(p, 'nastavi'), nalog(p, 'vrati'), osteceno(p, sve), puno(p, sve))
    print('OK podaci na telefonu')


if __name__ == '__main__': asyncio.run(main())
