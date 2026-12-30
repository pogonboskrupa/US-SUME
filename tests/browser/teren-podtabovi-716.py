"""Teren u podtabovima (v7.1.6): U blizini (šta je najbliže i kojim smjerom), Zapisi (jedan spisak, samo odjel u kojem
stojim, slanje više odjednom), Alati (da li sve radi bez signala). Stvarni index.html, 360 i 320 px, noć i dan."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = Path(__file__).parent
u = runpy.run_path(str(D / 'ui-editor.py'), run_name='u')
SEED = runpy.run_path(str(D / 'terenski-alati-626.py'), run_name='u')['SEED']
T629 = runpy.run_path(str(D / 'teren-629.py'), run_name='u')
SNIMI = os.environ.get('SNIMI')
# Odjel 105 ima dva odsjeka; ja sam u odsjeku a, 60 m od granice prema odjelu 106 (istok).
def pm(od, os_, x1, x2): return f'<Placemark><name>{od}{os_}</name><ExtendedData><Data name="GJ"><value>GRMEČ JASENICA</value></Data><Data name="Odjel"><value>{od}</value></Data><Data name="Odsjek"><value>{os_}</value></Data></ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>{x1},44.876,0 {x2},44.876,0 {x2},44.884,0 {x1},44.884,0 {x1},44.876,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>'
KML = '<kml xmlns="http://www.opengis.net/kml/2.2"><Document>' + pm(105, 'a', 16.146, 16.15076) + pm(105, 'b', 16.142, 16.146) + pm(106, 'a', 16.15076, 16.156) + '</Document></kml>'
PRIPREMA = """k=>{gpsOn=true;_lastGpsFixTime=Date.now();_compassHeading=90;lastP={la:44.88,lo:16.15,ac:6,al:350};
 localStorage.setItem(_LOCAL_KML_KEY,JSON.stringify({'Granice odjela.kml':{content:k}}));kmlLs.push({name:'Granice odjela.kml',_origName:'Granice odjela.kml',grp:L.featureGroup(),vis:false,_lijeno:true});
 _nvDemSync=(a,b)=>300+(a-44.88)*111320*.18;
 const T=(x,y,n)=>Array.from({length:n},(_,i)=>({la:44.88+(y+i*20)/111320,lo:16.15+x/78880,al:300}));
 const i=_vsdKreiraj('T5',5,0,null,'#f97316',-1);T(-40,-100,11).forEach(p=>addPt(i,p.la,p.lo,300));vlake[i].lager='L4';
 kolegeVlakeMap={'x::T8':{nm:'T8',ime:'Ana Anić',pts:T(300,0,8),kr:0}};
 localStorage.setItem(_TRN_SHARED_KEY,JSON.stringify([{code:'ABCD1234',projekat:{odjel:'105',vlasnik:'Emir E.'},vlake:[{nm:'T9',pts:T(-200,0,8)}]}]));
 switchTab('teren')}"""

async def main():
    async with async_playwright() as p:
        for sir in (360, 320):
            b, page, err = await u['pokreni'](p, {'is_admin': False, 'sumarija': 'ŠPD US ŠUME'})
            ev = page.evaluate
            await page.set_viewport_size({'width': sir, 'height': 760}); await ev(SEED); await ev(PRIPREMA, KML)
            await page.locator('#trn-odjel button').click()
            await page.wait_for_function("/odsjek a/.test(document.getElementById('trn-odjel-info').innerText)&&/odjel \\d/.test(document.getElementById('trn-odjel-info').innerText)")
            info = await page.locator('#trn-odjel-info').inner_text()
            assert 'granica 60 m I' in info, info            # istočna granica prema 106; granica između odsjeka se ne računa
            assert await page.locator('#trn-nagib').inner_text() == '18 %, pad J'
            y = await ev("()=>['trn-y','trn-x'].map(i=>{const e=document.getElementById(i);return e.scrollWidth<=e.clientWidth+1})"); assert all(y), 'koordinate odsječene'
            await page.wait_for_function("!document.querySelector('#toast.show')", timeout=15000)

            # U blizini: po udaljenosti, vlake moje + kolege + po šifri, lager, granica
            await page.locator('#trn-pod-blizu').click()
            r = await ev("[...document.querySelectorAll('#trn-bl-lista .trn-bl')].map(e=>[e.querySelector('b').textContent,e.querySelector('.trn-bl-d').textContent.replace(/\\u00a0/g,' '),+e.querySelector('.trn-str').style.getPropertyValue('--b'),e.querySelector('small').textContent])")
            n = {x[0]: x for x in r}
            assert n['Vlaka T5'][1] == '40 mZ' and n['Vlaka T5'][2] == 270, n['Vlaka T5']
            assert n['Vlaka T8'][1] == '300 mI' and 'Ana Anić' in n['Vlaka T8'][3] and 'Emir E.' in n['Vlaka T9'][3], n
            assert n['Granica odjela'][1] == '60 mI' and '106' in n['Granica odjela'][3] and '±6' in n['Granica odjela'][3], n['Granica odjela']
            assert 'Lager L4' in n and n['Lager L4'][1].startswith('108'), n['Lager L4']
            # strelica prati okretanje: 270° − 90° = 180°
            a = await ev("getComputedStyle([...document.querySelectorAll('#trn-bl-lista .trn-bl')].find(e=>/T5/.test(e.textContent)).querySelector('svg')).transform")
            assert a.startswith('matrix(-1'), a
            await ev("()=>{_compassHeading=270;terenUpdCompass()}")
            a = await ev("getComputedStyle([...document.querySelectorAll('#trn-bl-lista .trn-bl')].find(e=>/T5/.test(e.textContent)).querySelector('svg')).transform")
            assert a in ('none', 'matrix(1, 0, 0, 1, 0, 0)'), a
            await page.locator('#trn-bl-vrste button', has_text='Lageri').click()
            assert await page.locator('#trn-bl-lista .trn-bl').count() == 1
            await ev("()=>{window._v=[];window._vp=_vodiDo;_vodiDo=(a,b,c)=>_v.push([a,b,c])}")
            await page.locator('#trn-bl-lista .trn-bl button', has_text='Vodi').click()
            assert (await ev("_v[0][2]")) == 'Lager L4'
            await ev("()=>{_vodiDo=_vp;TerenP.vrsta('sve')}")

            # Zapisi: samo ovaj odjel, pa svi; radnje; slanje više odjednom
            await ev("()=>{_tacke[0].la=44.95;TerenP.odjel(true)}"); await page.locator('#trn-pod-zapisi').click()
            c = lambda: ev("+document.getElementById('trn-sve-cnt').textContent")
            uodj = await c(); await page.locator('#trn-odj-izbor button', has_text='Svi odjeli').click(); svi = await c()
            assert 0 < uodj < svi and svi == await ev("_tacke.length+_locFotos.length+_tragRegistry.length+_msrRegistry.length"), (uodj, svi)
            ts = await ev("TerenP.sviZapisi().map(r=>r.ts)"); assert ts == sorted(ts, reverse=True)
            await page.locator('#trn-seg-msr').click(); assert ' ha' in await page.locator('#trn-zapisi-list').inner_text()
            await page.locator('#trn-seg-sve').click()
            await page.locator('#trn-zapisi-list .trn-z[data-v=tacke] .trn-z-m').first.click()
            assert await page.locator('#dlg-actions-list button').count() >= 5; await page.wait_for_selector('#dlg-sheet.show'); await page.keyboard.press('Escape'); await page.wait_for_function("!document.getElementById('dlg-sheet').classList.contains('show')")
            await ev("()=>{const c=document.getElementById('dlg-cancel');c&&c.offsetParent&&c.click()}"); await page.wait_for_timeout(450)
            await page.locator('#trn-odabir button').click()
            for v in ('foto', 'tacke', 'trag', 'msr'): await page.locator(f'#trn-zapisi-list .trn-z[data-v={v}] .trn-bl-t').first.click()
            assert 'Pošalji (4)' in await page.locator('#trn-odabir').inner_text()
            assert await page.locator('#trn-zapisi-list [aria-checked=true]').count() == 4
            await ev("()=>{window._p=[];podaciPosalji=async(...a)=>{_p.push(a)}}")
            await page.locator('#trn-odabir .trn-btn-pos').click(); await page.locator('#tiz-bg [data-r=kolegi]').click()
            await page.wait_for_function("_p.length===1")
            g = await ev("()=>{const d=new DOMParser().parseFromString(_p[0][2],'text/xml');return [d.querySelectorAll('parsererror').length,d.querySelectorAll('Point').length,d.querySelectorAll('LineString,Polygon').length,/data:image/.test(_p[0][2]),[...d.querySelectorAll('coordinates')].every(c=>c.textContent.trim()),_p[0][1]]}")
            assert g[0] == 0 and g[1] >= 2 and g[2] == 2 and g[3] and g[4] and g[5].startswith('Teren '), g
            await page.wait_for_function("!document.querySelector('#trn-zapisi-list [role=checkbox]')")

            # Alati: šta fali i preuzimanje visina
            await ev("()=>{window._kes=new Set();const k={match:async u=>_kes.has(u)?{}:undefined};Object.defineProperty(window,'caches',{configurable:true,value:{open:async()=>k,keys:async()=>[]}});window.AndroidGps={hasBatteryOptExemption:()=>false,requestBatteryOptExemption(){window._bat=1}}}")
            await page.locator('#trn-pod-alati').click(); await page.wait_for_function("/Visine terena/.test(document.getElementById('trn-spremno').innerText)")
            s = await page.locator('#trn-spremno').inner_text(); assert 'fali: 3' in s and 'Nema offline karte' in s and 'baterije može' in s, s
            await page.locator('#trn-spremno button', has_text='Isključi').click(); assert await ev('window._bat') == 1
            await ev("()=>{_mrezaZaPreuzimanje=async()=>true;_nvDemPreuzmi=async pl=>{pl.forEach(t=>_kes.add(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${t.z}/${t.x}/${t.y}.png`));return {novih:pl.length,vec:0,gresaka:0,ukupno:pl.length}};AndroidGps.hasBatteryOptExemption=()=>true;_sqlLayers.push({name:'KARTA.sqlitedb',meta:{bounds:'16,44.7,16.4,45'}})}")
            await page.locator('#trn-spremno button', has_text='Preuzmi').click()
            await page.wait_for_function("/spremno/.test(document.getElementById('trn-spremno').innerText)")
            await ev("()=>{_sqlLayers.pop();delete window.AndroidGps}")
            # GPS se gasi i pali oznakom u zaglavlju; bez GPS-a veliko dugme stoji uz položaj
            await ev("()=>{switchTab('karta');switchTab('teren');TerenP.izaberi('ovdje');window._g=0;toggleGPS=()=>_g++;_trnChipsRender()}")
            await page.locator('.trn-chip-gps').click(); assert await ev('_g') == 1
            await ev("()=>{gpsOn=false;terenRender()}"); assert await page.locator('#trn-gps-btn').is_visible()
            await ev("()=>{gpsOn=true;terenRender()}"); assert not await page.locator('#trn-gps-btn').is_visible()
            for tema in ('night', 'day'):
                await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
                for k in ('ovdje', 'blizu', 'zapisi', 'alati'):
                    await ev("k=>TerenP.izaberi(k)", k); await page.wait_for_timeout(120)
                    m = await ev(T629['MJERE']); assert m['over'] <= 1 and not m['niska'] and not m['sece'], (sir, tema, k, m)
                    if k == 'ovdje' and sir == 360: assert await ev("()=>{const e=document.getElementById('teren-panel');return e.scrollHeight-e.clientHeight}") <= 20, 'Ovdje mora stati na jedan ekran'
                    if SNIMI: await page.screenshot(path=f'{SNIMI}/t716-{sir}-{tema}-{k}.png')
            assert not err, err
            await b.close()
    print('OK teren podtabovi')

if __name__ == '__main__': asyncio.run(main())
