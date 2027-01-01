"""v7.1.7: stabla u dohvatu vitla — karta, tab Vlake, Studio, Doznaka (i vlake kolega), kamionski put i štampa."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
g = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u'); SNIMI = os.environ.get('SNIMI')
# T1 (moja) x=0, T2 (kolegina) x=300; stabla: 10 uz T1, 10 uz T2, 12 na x=150, 8 uz put na x=520
SEED = """async()=>{const u=sbUser.id;window._mrezaProbaj=()=>false;window.sbLoadKolegeVlake=()=>{};const kx=111195*Math.cos(44.9*Math.PI/180),P=window.P=(x,y)=>[44.9+y/111195,16+x/kx];
_projekti.push({id:'P',gj:'GOMILA',odjel:'81',datum:'2026-12-10',korisnik_id:u,sumarija:'Bosanska Krupa',clanovi:[]});_aktivniProjektId='P';
const v=(nm,x,o)=>({nm,br:+nm.slice(1),kr:0,projektId:'P',sbId:nm,lager:'L1',color:'#eab308',pts:[0,100,200,300,400].map(y=>({la:P(x,y)[0],lo:P(x,y)[1],al:0})),poly:L.polyline([P(x,0),P(x,400)],{color:'#eab308',weight:4,pane:'vlakeLines'}).addTo(map),...o});
vlake.push(v('T1',0,{korisnikId:u}));kolegeVlakeMap['k::T2']=v('T2',300,{korisnikId:'k',ime:'Kolega'});updateVlakaLabel(0);
const st=[];for(let i=0;i<10;i++)st.push(P(15,40*i),P(312,40*i));for(let i=0;i<12;i++)st.push(P(150,33*i));for(let i=0;i<8;i++)st.push(P(500,30*i));window.ST=st;
window.KML='<kml><Document>'+st.map((t,i)=>`<Placemark><name>${i+1}</name><ExtendedData><Data name="Vrsta"><value>Bukva</value></Data></ExtendedData><Point><coordinates>${t[1]},${t[0]},0</coordinates></Point></Placemark>`).join('')+`<Placemark><name>okvir</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${[P(-50,-50),P(600,-50),P(600,450),P(-50,-50)].map(q=>q[1]+','+q[0]).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>`;
const dodaj=async(name,kml)=>{const grp=await _kmlGrupaIzSadrzaja(kml,'#ef4444');kmlLs.push({name,_key:name,vis:true,col:'#ef4444',grp:grp.addTo(map)});applyKmlStyle(kmlLs.length-1)};
await dodaj('stabla 81.kml',KML);await dodaj('kamionski put.kml',`<kml><Document><Placemark><LineString><coordinates>${[P(520,-100),P(520,500)].map(q=>q[1]+','+q[0]).join(' ')}</coordinates></LineString></Placemark></Document></kml>`);
switchTab('karta');map.fitBounds(L.latLngBounds(st),{animate:false,padding:[40,40]});}"""
SIR = "s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {l:r.left,d:r.right-innerWidth,n:e.scrollWidth-e.clientWidth,m:[...e.querySelectorAll('button,select')].filter(x=>x.offsetParent).filter(x=>x.getBoundingClientRect().height<40||x.scrollWidth>x.clientWidth+1).map(x=>x.outerHTML.slice(0,90)),t:e.innerText}}"

async def main():
    async with async_playwright() as p:
        for tema, sir in (('night', 360), ('day', 390)):
            b, page, err = await g['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'}); ev = page.evaluate
            await page.set_viewport_size({'width': sir, 'height': 760}); await ev(SEED)
            if os.environ.get('SIROK'): await page.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
            await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
            async def slika(n):
                if SNIMI: await page.wait_for_timeout(350); await page.screenshot(path=f'{SNIMI}/dv-{tema}-{n}.png')
            st = lambda: ev("Dohvat.stanje()")
            # Bez Dohvata: okvir iz fajla sa stablima ne ide na papir, tačke su sitne
            await ev("showPrintModal()"); await ev("_stpCb(true)")
            o = await ev("()=>{const l=[];kmlLs[0].grp.eachLayer(x=>l.push(x));const q=l.find(x=>x._kmlIsPolygon),t=l.find(x=>x._kmlIsPoint);return [q.options.opacity,t.options.radius,t.options.fill]}")
            assert o == [0, 2.2, True], o
            await ev("_stpCb(false)"); await ev("_stpZatvoriInterno()")
            # Tab Vlake: prekidač uz bafer
            await ev("switchTab('vlake')"); await page.locator('#dv-vlake .vl-baf-sw input').check(); await page.wait_for_function("Dohvat.stanje()&&_activeTab==='karta'")
            s = await st(); assert [s['u'], s['uzPut']] == [28, 8], s   # v7.2.4: kamionski put se zadano računa
            await ev("Dohvat.put(false)")
            s = await st(); assert [s['n'], s['u'], s['van'], s['grupe'], s['uzPut']] == [40, 20, 20, [12, 8], 8], s   # kolegina T2 se računa
            assert await ev("!map.hasLayer(kmlLs[0].grp)&&kmlLs[0].vis"), 'iste tačke nisu nacrtane dvaput'
            await ev("_ozrPrimijeni()"); assert not await ev("map.hasLayer(kmlLs[0].grp)")
            await page.locator('#dv-kart').wait_for(state='visible'); m = await ev(SIR, '#dv-kart'); assert m['l'] >= 0 and m['d'] <= 0 and m['n'] <= 0 and not m['m'] and '20 u dohvatu' in m['t'], m; await slika('karta')
            boja = "([x,y])=>{const c=map.latLngToContainerPoint(P(x,y)),b=map.getContainer().getBoundingClientRect(),o=[];for(const e of document.querySelectorAll('.dv-canvas')){const r=e.getBoundingClientRect(),k=e.width/r.width,d=e.getContext('2d').getImageData(Math.round((c.x+b.left-r.left)*k),Math.round((c.y+b.top-r.top)*k),1,1).data;o.push([...d])}return o}"
            c = await ev(boja, [150, 33]); assert c[1][0] > 180 and c[1][1] < 80 and c[1][3] > 200, c   # van dohvata: crveno, gore
            c = await ev(boja, [-20, 200]); assert 60 < c[0][3] < 130 and c[1][3] == 0, c   # pojas je jedan i providan
            # Dodir na stablo i na broj grupe
            q = await ev("()=>{const c=map.latLngToContainerPoint(P(150,33*5)),b=map.getContainer().getBoundingClientRect();return [c.x+b.left,c.y+b.top]}")
            await page.mouse.click(*q); await page.wait_for_selector('.dv-pop'); t = await page.locator('.dv-pop').inner_text(); assert 'Van dohvata vitla' in t and '150 m do najbliže vlake' in t and 'Bukva' in t, t
            await ev("()=>{map.closePopup()}"); await page.get_by_label('Sljedeća grupa').click(); await page.wait_for_function("document.querySelector('#dv-kart').innerText.includes('grupa 1: 12')"); await slika('grupa')
            # Dodir na broj grupe; za vrijeme zumiranja sloj ide za kartom, pa na kraju stoji na istom mjestu
            tr = await ev("()=>{const z=map.getZoom();map.fire('zoomanim',{center:map.getCenter(),zoom:z+1});const t=[...document.querySelectorAll('.dv-canvas')].map(e=>e.style.transform);map.fire('moveend');return t}"); assert tr and all('scale(2)' in x for x in tr), tr
            assert await ev("""()=>{const c=map.getSize();for(let y=60;y<c.y-60;y+=6)for(let x=20;x<c.x-20;x+=6){map.closePopup();if(Dohvat.klik(map.containerPointToLatLng([x,y]))&&/^Grupa 1/.test(document.querySelector('.dv-pop .dv-vt')?.textContent||''))return /12 stabala van dohvata/.test(document.querySelector('.dv-pop').textContent)}return 'nema'}""") is True
            await ev("()=>{map.closePopup()}")
            # Kamionski put i drugi radijus (zajednički bafer)
            await ev("Dohvat.put(true)"); s = await st(); assert [s['u'], s['grupe']] == [28, [12]], s
            await page.locator('#dv-kart select').select_option('60'); assert await ev("[bufRadius,_dozBufRadius,Dohvat.stanje().R]") == [60, 60, 60]
            await ev("Dohvat.radijus(40);Dohvat.put(false)")
            # v7.2.4: teren — hrbat od 40 m između T2 (x=300) i njenih stabala (x=312)
            await ev("""()=>{window._visN=0;window.__nv=DemQuality.tileSample;DemQuality.tileSample=(T,fx,fy)=>{const n=2**14,lo=fx/n*360-180,x=(lo-16)*111195*Math.cos(44.9*Math.PI/180);return x>290&&x<325?300+40*Math.max(0,1-Math.abs(x-306)/6):300};
              window._getTerrariumTile=async()=>{_visN++;const c=document.createElement('canvas');c.width=c.height=256;return c}}""")
            await ev("switchTab('vlake')"); t = await page.locator('#dv-vlake').inner_text(); assert 'Računaj teren' in t, t
            await page.locator('#dv-vlake .dv-ter input').check(); await page.wait_for_function("Dohvat.stanje().visine"); s = await st(); assert [s['u'], s['teren']] == [10, 10], s
            t = await page.locator('#dv-vlake').inner_text(); assert 'ne stiže do 10 stabala' in t, t; m = await ev(SIR, '#dv-vlake'); assert m['n'] <= 0 and not m['m'], m; await page.locator('#dv-vlake').scroll_into_view_if_needed(); await slika('teren-vlake')
            # Ucrtana vrtača: dodir na kartu, dubina u prozoru, brisanje
            await ev("()=>{DemQuality.tileSample=()=>300}"); await ev("Dohvat.teren(false)"); await ev("Dohvat.teren(true)"); await ev("switchTab('karta')"); await ev("Dohvat.radijus(60)")
            await ev("()=>{map.setView(P(22,200),17,{animate:false})}"); await ev("switchTab('vlake')"); await page.locator('.dv-vuc button').click(); await page.wait_for_function("_activeTab==='karta'"); await page.wait_for_timeout(300)
            pre = (await st())['u']; q = await ev("()=>{const c=map.latLngToContainerPoint(P(9,200)),b=map.getContainer().getBoundingClientRect();return [c.x+b.left,c.y+b.top]}"); await page.mouse.click(*q)
            await page.wait_for_selector('.dv-vr');
            for _ in range(3): await page.get_by_label('Dubina više').click()
            t = await page.locator('.dv-pop').inner_text(); assert '40 m' in t and '35 m' in t, t; m = await ev(SIR, '.dv-pop'); assert m['l'] >= 0 and m['d'] <= 0 and m['n'] <= 2 and not m['m'], m; await slika('vrtaca')
            s = await st(); assert s['vrtace'] == 1 and s['u'] <= pre, (pre, s); assert await ev("JSON.parse(localStorage.getItem('tvlake_vrtace_v1'))[0].h") == 35
            await page.locator('.dv-vd .br').click()
            await ev("()=>{map.setView(P(30,200),18,{animate:false})}"); await ev("Dohvat.ucrtaj()"); q = await ev("()=>{const c=map.latLngToContainerPoint(P(22,200)),b=map.getContainer().getBoundingClientRect();return [c.x+b.left,c.y+b.top]}"); await page.mouse.click(*q); await page.wait_for_selector('.dv-vr')
            for _ in range(4): await page.get_by_label('Dubina više').click()
            await ev("()=>{map.closePopup()}"); await page.wait_for_timeout(1500); c = await ev(boja, [55, 200]); assert c[0][0] > c[0][1] + 40 and c[0][3] > 60, ('iza vrtače sajla ne stiže', c)
            c = await ev(boja, [-55, 200]); assert c[0][1] > c[0][0], c; await slika('primjer')
            await page.wait_for_timeout(200); await ev("Dohvat.vrt(0)"); assert (await st())['vrtace'] == 0 and not await page.locator('.dv-pop').count()
            await ev("()=>{DemQuality.tileSample=__nv}"); await ev("Dohvat.teren(false)"); await ev("Dohvat.radijus(40)"); assert (await st())['u'] == 20
            # Studio: nova vlaka kroz grupu 1 odmah mijenja broj
            await ev("vlakeStudioOpen()"); await ev("""()=>{const pts=[0,200,400].map(y=>({la:P(150,y)[0],lo:P(150,y)[1],al:0}));vlake.push({nm:'T3',br:3,kr:0,projektId:'P',korisnikId:sbUser.id,lager:'',color:'#38bdf8',pts,poly:L.polyline(pts.map(q=>[q.la,q.lo]),{pane:'vlakeLines'}).addTo(map)});_vsdSelect(vlake.length-1,false)}""")
            await page.wait_for_function("Dohvat.stanje().van===8",timeout=8000); m = await ev(SIR, '#dv-studio'); assert 'T3 hvata 12, od toga samo ona 12' in m['t'] and m['n'] <= 0 and not m['m'], m; await slika('studio')
            assert not await page.locator('#dv-kart').is_visible(); await ev("vlakeStudioClose()"); await ev("()=>{map.removeLayer(vlake.at(-1).poly);vlake.pop();rndList()}"); await page.wait_for_function("Dohvat.stanje().van===20",timeout=8000)
            # Štampa: legenda, deblja vlaka, brojevi; vraća se sve
            w = await ev("vlake[0].poly.options.weight"); await ev("showPrintModal()"); assert not await page.locator('#dv-kart').is_visible()
            for cb in ('false', 'true'):
                await ev(f"_stpCb({cb})"); t = await page.locator('#print-legend').inner_text(); assert all(x in t for x in ('Dohvat vitla 40 m', 'Stablo u dohvatu (20)', 'Stablo van dohvata (20)', 'Grupa van dohvata')), t
                assert await ev("vlake[0].poly.options.weight") == 2.4; await slika('stampa-' + cb)
            await ev("_stpZatvoriInterno()"); assert await ev("vlake[0].poly.options.weight") == w
            await page.locator('#dv-kart').wait_for(state='visible'); await page.get_by_label('Zatvori dohvat vitla').click()
            assert await ev("map.hasLayer(kmlLs[0].grp)&&!Dohvat.aktivan()&&!document.querySelector('.dv-canvas')")
            # Doznaka: stabla iz KML-a odjela, spisak grupa, ponovo otvoren odjel
            await ev("""()=>{_dozOdjeli.push({id:'D',name:'GOMILA · 81',gj:'GOMILA',created_by:sbUser.id,status:'active'});switchTab('doznaka');dozRenderOdjeli();return dozSelectOdjel('D')}"""); await ev("dozGoSection('vlake')")
            await page.set_input_files('#doz-trees-file', {'name': 's.kml', 'mimeType': 'application/xml', 'buffer': (await ev('KML')).encode()}); await page.wait_for_selector('.dv-g')
            assert await ev("Dohvat.stanje().teren") is None
            s = await st(); assert s['izvor'] == 'doz:D' and [s['u'], s['grupe']] == [20, [12, 8]], s
            assert await ev("_dozTreePts.filter(t=>!t.inReach).length") == 20
            await page.locator('#doz-trees-summary').scroll_into_view_if_needed(); m = await ev(SIR, '#doz-trees-summary'); assert m['n'] <= 0 and not m['m'] and '50 %' in m['t'] and '12 stabala' in m['t'], m; await slika('doznaka')
            await page.locator('.dv-g').first.click(); await page.wait_for_function("_activeTab==='karta'&&document.querySelector('#dv-kart').innerText.includes('grupa 1')")
            await ev("()=>{switchTab('doznaka');dozBackToList()}"); assert not await ev("Dohvat.aktivan()")
            await ev("dozSelectOdjel('D')"); assert (await st())['n'] == 40, 'stabla ostaju zapamćena'
            await ev("dozTreesRemoveSaved()"); assert not await ev("Dohvat.aktivan()"); assert not err, err
            await b.close()
    print('dohvat-vitla-717 OK')
asyncio.run(main())
