"""v6.3.2: nalazi pregleda koda — KML izvoz, brisanje vlaka bez projekta, izbor vlake usred snimanja, puna memorija, datum."""
import asyncio, runpy
from pathlib import Path
from playwright.async_api import async_playwright
UIE = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='uie')
SEED = """()=>{const me=sbUser.id;_projekti=['P','Q'].map((id,i)=>({id,odjel:i?'106':'105',gj:'Risovac',povrsina:40,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}));_aktivniProjektId='P';_pdProjektId=null;
const mk=(nm,p,k=0)=>({nm,br:1,kr:0,lager:'',projekt_id:p,korisnik_id:me,pts:Array.from({length:12},(_,i)=>({la:44.9+i*.0001,lo:16+k,al:400+i,ac:5}))});
_applyVlakeRows([mk('T1','P'),mk('T2 <"&>','P',.001),mk('T9','Q',.002)]);}"""
async def main():
    async with async_playwright() as p:
        b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'})
        ev = page.evaluate
        await ev(SEED)
        # KML: nazivi u <name> (bilo <n>, pa ih drugi programi ne vide), ispravan XML, samo prikazani projekat, boja bez '#'.
        k = await ev("""()=>{const d=new DOMParser().parseFromString(mkKML(),'application/xml');
          return {gr:!!d.querySelector('parsererror'),n:[...d.querySelectorAll('Placemark>name')].map(e=>e.textContent),c:d.querySelector('color').textContent,f:mkKMLNaziv()}}""")
        assert not k['gr'] and k['n'] == ['T1', 'T2 <"&>'] and len(k['c']) == 8 and k['f'].startswith('105_'), k
        k = await ev("()=>{_pdProjektId='Q';const r=[mkKML().includes('T9'),mkKML().includes('T1<'),mkKMLNaziv()];_pdProjektId=null;return r}")
        assert k[0] and not k[1] and k[2].startswith('106_'), k
        # Bez učitanog spiska projekata lista ne nudi brisanje vlaka koje pripadaju projektima.
        await ev("()=>{window.__p=_projekti;_projekti=[];_aktivniProjektId=null;switchTab('vlake');rndList()}")
        assert 'sačuvane na telefonu' in await page.locator('#nv').inner_text() and await page.locator('#nv button').count() == 0
        await ev("()=>{vlake[2].projektId=null;window.__del=[];_sbDeleteVise=async l=>{l.forEach(v=>__del.push(v.nm))};rndList()}")
        await page.locator('#nv button').click(); await page.locator('#dlg-ok').click()
        await page.wait_for_function("vlake.length===2")
        assert await ev("__del.join()+'|'+vlake.map(v=>v.nm).join()") == 'T9|T1,T2 <"&>'
        # Izbor druge vlake, crtanje i uređivanje ne smiju preusmjeriti snimanje.
        await ev("()=>{_projekti=__p;_aktivniProjektId='P';actI=0;recOn=true;recPaused=false;selI(1);showVlakaOnMap(1);startManualVlakaDraw();_vpIdx=1;vpEdit();_openVlakaPicker()}")
        assert await ev('actI') == 0 and await ev('vlake.length') == 2
        await ev("()=>{recPaused=true;selI(1)}"); assert await ev('actI') == 1
        await ev("()=>{recOn=false;recPaused=false}")
        # Puna memorija ne prekida radnju; dnevnik koji nije upisan ne javlja "Zabilježeno".
        r = await ev("""()=>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(){const e=new Error('puno');e.name='QuotaExceededError';throw e};
          try{_togForestMode();_setDozHidden('x',true);logDan();return 'ok'}catch(e){return String(e)}finally{Storage.prototype.setItem=s}}""")
        assert r == 'ok', r
        # Dužina iz memorije se mijenja čim se pomjeri i jedna tačka.
        assert await ev("()=>{const q=vlake[0].pts,a=calcL(q);if(calcL(q)!==a)return false;q[5].lo+=.0001;const b=calcL(q);q[5].lo-=.0001;return b>a&&Math.abs(calcL(q)-a)<1e-9}")
        assert await ev("()=>{const d=new Date();return todayStr()===[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}")
        # Ulaz u Projekat crta listu vlaka jednom, ne po koraku.
        assert await ev("()=>{let n=0;const o=_projektVlakeRows;_projektVlakeRows=p=>{n++;return o(p)};switchTab('karta');n=0;switchTab('projekat');_projektVlakeRows=o;return n}") <= 4
        assert not err, err; await b.close()
    print('PASS: KML izvoz, vlake bez projekta, zaštita snimanja, puna memorija, dužina, datum')
if __name__ == '__main__': asyncio.run(main())
