"""v7.4.0: kvačica „Prikaži vlake" u Projektu i dodir na vlaku samo u aktivnom projektu (stvarni dodiri i miš na karti)."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u'); SNIMI = os.environ.get('SNIMI')
# P (aktivan): T1 + krak T1.1; Q (drugi odjel): T5 + krak T5.1, ispod T5 leži KML poligon
SEED = """()=>{const me=sbUser.id,kx=111195*Math.cos(44.9*Math.PI/180);window.P=(x,y)=>[44.9+y/111195,16+x/kx];window.sbLoadKolegeVlake=()=>{};
const pr=(id,odjel)=>({id,odjel,gj:'Gomila',povrsina:30,datum:'2026-12-01',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]});_projekti=[pr('P','81'),pr('Q','14')];_OL.save(_OL.PROJEKTI,_projekti);_aktivniProjektId='P';
const l=(x0,y0,x1,y1)=>Array.from({length:9},(_,i)=>{const q=P(x0+(x1-x0)*i/8,y0+(y1-y0)*i/8);return {la:q[0],lo:q[1],al:400,ac:5}});
const v=(nm,kr,pid,pts,lager)=>({nm,br:+nm.slice(1).split('.')[0],kr,strana:kr?'L':null,lager,projekt_id:pid,korisnik_id:me,pts});
_applyVlakeRows([v('T1',0,'P',l(0,0,0,300),'L1'),v('T1.1',1,'P',l(0,150,-90,200),''),v('T5',0,'Q',l(150,0,150,300),'L5'),v('T5.1',1,'Q',l(150,150,210,200),'')]);
window.KL=0;const g=L.polygon([P(120,-20),P(230,-20),P(230,320),P(120,320)],{color:'#d4a52a',fillOpacity:.2});g._kmlIsPolygon=true;g._kmlName='Odsjek a';kmlLs.push({name:'granice',vis:true,col:'#d4a52a',grp:L.featureGroup([g]).addTo(map)});
const H=_kmlOpenPopup;_kmlOpenPopup=(...a)=>{KL++;};switchTab('karta');map.setView(P(75,150),17,{animate:false})}"""
POP = "(()=>{const e=document.getElementById('vlaka-popup');return getComputedStyle(e).display==='none'?'':document.getElementById('vp-nm').textContent})()"
NAK = "n=>{const v=vlake.find(x=>x.nm===n);return [v.poly,v.labelMk,v.lagerMk,...(v.extraLabels||[])].filter(x=>x&&map.hasLayer(x)).length}"


async def main():
    async with async_playwright() as p:
        for sir, tema, uloga in ((360, 'night', False), (390, 'day', False), (360, 'night', True)):
            b, pg, err = await U['pokreni'](p, {'is_admin': uloga, 'sumarija': 'Krupa'}); ev = pg.evaluate
            await pg.set_viewport_size({'width': sir, 'height': 760}); await ev("t=>{document.documentElement.dataset.fieldTheme=t}", tema); await ev(SEED); await pg.wait_for_timeout(400)
            async def dodir(x, y):
                q = await ev("([x,y])=>{const c=map.latLngToContainerPoint(P(x,y)),r=map.getContainer().getBoundingClientRect();return [c.x+r.left,c.y+r.top]}", [x, y]); await pg.mouse.click(*q); await pg.wait_for_timeout(450)
            # 1. Aktivan projekat: vlaka i krak se otvaraju
            await dodir(0, 60); assert await ev(POP) == 'T1', await ev(POP)
            await ev("closeVlakaPopup()"); await dodir(-40, 172); assert await ev(POP) == 'T1.1'; await ev("closeVlakaPopup()")
            # 2. Drugi projekat: linija, početak kraka i dodir pored linije ne otvaraju vlaku, a dodir stiže do KML-a ispod
            sel = await ev('actI'); await ev('()=>{KL=0;map.setView(P(75,150),17,{animate:false})}')
            for q in ((150, 60), (150, 150), (154, 250)): await dodir(*q); assert await ev(POP) == '' and await ev('actI') == sel, (q, await ev(POP))
            assert await ev('KL') == 3, await ev('KL')
            await ev("()=>{window.__T=[];const s=showToast;showToast=(m,...a)=>{__T.push(m);return s(m,...a)}}")
            r = await ev("()=>{const i=vlake.findIndex(v=>v.nm==='T5');_vlUredi(i);const a=[_vsdOn,_activeTab,activeTool];actI=i;mtEditLine();a.push(activeTool,__T.filter(x=>/aktiviraj/.test(x)).length);actI=null;return a}")
            assert r[0] is False and r[1] == 'karta' and 'edit' not in (r[2], r[3]) and r[4] == 2, r
            # Dok se snima: dodir na vlaku drugog odjela ne nudi nastavak
            if not uloga:
                await ev("()=>{map.setView(P(75,150),17,{animate:false});recOn=true;actI=0}"); await dodir(150, 60); assert await ev(POP) == ''; await dodir(-40, 172); assert await ev(POP) == 'T1.1'; await ev("()=>{recOn=false;actI=null;closeVlakaPopup()}")
            # 3. Kvačica na radnom ekranu: skine liniju, brojeve i lager samo tog odjela
            await ev("switchTab('projekat')"); await pg.wait_for_timeout(300); k = pg.locator('#pd-vlk input'); assert await k.is_checked()
            m = await pg.locator('#pd-vlk label').bounding_box(); assert m['height'] >= 44 and m['x'] >= 0 and m['x'] + m['width'] <= sir, m
            if SNIMI: await pg.screenshot(path=f'{SNIMI}/pv-{sir}-{tema}-{uloga}.png')
            await k.uncheck(); assert [await ev(NAK, n) for n in ('T1', 'T1.1')] == [0, 0] and await ev(NAK, 'T5') >= 3
            await ev("()=>{switchTab('karta');map.setZoom(16,{animate:false});rndList();vlake.forEach((v,i)=>updateVlakaLabel(i))}"); await pg.wait_for_timeout(500); assert [await ev(NAK, n) for n in ('T1', 'T1.1')] == [0, 0], 'zum i novo crtanje ne smiju vratiti oznake'
            await ev("()=>{map.setView(P(75,150),17,{animate:false})}"); await dodir(0, 60); assert await ev(POP) == ''
            # Izbor preživi novo učitavanje vlaka
            assert await ev("()=>{const r=vlake.map(v=>({id:null,nm:v.nm,br:v.br,kr:v.kr,lager:v.lager,projekt_id:v.projektId,pts:v.pts,korisnik_id:sbUser.id}));_applyVlakeRows(r);return localStorage.tvlake_hidden_projekti}") == '["P"]' and await ev(NAK, 'T1') == 0
            # 4. Spisak projekata ima istu kvačicu po odjelu
            await ev("()=>{switchTab('projekat');showProjektiList(true)}"); await pg.wait_for_timeout(300)
            kp, kq = pg.locator('#projekti-list [data-vlk=P]'), pg.locator('#projekti-list [data-vlk=Q]'); assert not await kp.is_checked() and await kq.is_checked()
            m = await ev("[...document.querySelectorAll('#projekti-list .proj-card')].map(e=>[e.scrollWidth-e.clientWidth,e.querySelector('.pr-vlk').offsetHeight,e.querySelector('.pk-otvori').getBoundingClientRect().top<e.querySelector('.pr-vlk').getBoundingClientRect().top])"); assert all(x[0] <= 1 and x[1] >= 44 and x[2] for x in m), m
            if SNIMI: await pg.screenshot(path=f'{SNIMI}/pvl-{sir}-{tema}-{uloga}.png')
            await kq.uncheck(); assert await ev(NAK, 'T5') == 0; await kp.check(); await kq.check(); assert await ev(NAK, 'T1') >= 3 and await ev(NAK, 'T1.1') >= 2 and await ev(NAK, 'T5') >= 3
            assert await ev("_aktivniProjektId") == 'P' and await ev("_OL.loadQueue().length") == 0, 'kvačica ne mijenja podatke'
            # 5. Aktivan postaje drugi odjel: pravilo se okrene
            await ev("()=>{_aktivniProjektId='Q';_updVlakeMapVisibility();switchTab('karta');map.setView(P(75,150),17,{animate:false})}"); await pg.wait_for_timeout(400); await dodir(150, 60); assert await ev(POP) == 'T5'; await ev("()=>{closeVlakaPopup();map.setView(P(75,150),17,{animate:false})}"); await dodir(0, 60); assert await ev(POP) == ''
            # 6. Snimanje i Studio vrate sakrivene vlake odjela na kartu; usred snimanja se ne mogu sakriti
            if not uloga:
                await ev("()=>{_projVlakePrikazi('Q',false)}"); assert await ev(NAK, 'T5') == 0; await ev("vlakeStudioOpen()"); await pg.wait_for_timeout(300); assert await ev("_vsdOn&&!_getHiddenProjektIds().has('Q')") and await ev(NAK, 'T5') >= 3; await ev("vlakeStudioClose()")
                await ev("()=>{_projVlakePrikazi('Q',false);actI=vlake.findIndex(v=>v.nm==='T5');_togRecBegin()}"); assert await ev("recOn&&!_getHiddenProjektIds().has('Q')"); await ev("_projVlakePrikazi('Q',false)"); assert not await ev("_getHiddenProjektIds().has('Q')"); await ev("()=>{recOn=false}")
            # Bez aktivnog projekta nijedna vlaka nekog odjela nije kliktiva
            await ev("()=>{_aktivniProjektId=null;actI=null;map.setView(P(75,150),17,{animate:false})}"); await dodir(150, 60); assert await ev(POP) == ''
            assert not err, err; await b.close()
    print('OK Prikaži vlake i dodir samo u aktivnom projektu')
if __name__ == '__main__': asyncio.run(main())
