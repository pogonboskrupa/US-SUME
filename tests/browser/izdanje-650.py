"""v6.5.0: snimanje od crtane i kolegine vlake, površina sa rupom, štampa bez boje, upis odjela rukom."""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('miruje-nastavi-649.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('\nasync def main')[0], g)
U = g['U']; SNIMI = os.environ.get('SNIMI')
POM = """const W=ms=>new Promise(r=>setTimeout(r,ms)),st=1/111320,kx=1/78850;const LL=(x,y)=>L.latLng(44.9+y*st,16.13+x*kx);
 const gps=(x,y)=>{const q=LL(x,y);lastP={la:q.lat,lo:q.lng,ac:5};_lastGpsFixTime=Date.now()};const tap=(x,y)=>{_lastVlakaClickTs=0;_vpJustOpened=false;map.fire('click',{latlng:LL(x,y)})};
 const lin=(x0,y0,x1,y1,n=11)=>Array.from({length:n},(_,i)=>{const q=LL(x0+(x1-x0)*i/(n-1),y0+(y1-y0)*i/(n-1));return {la:q.lat,lo:q.lng}});const nast=()=>document.getElementById('vp-nast');"""
async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['g']['LS'])
        await page.evaluate(g['g']['PRIPREMA'])
        ev = lambda js: page.evaluate('async()=>{' + POM + js + '}')
        await ev("window._baterija=1;switchTab('karta');map.setView([44.9005,16.13],18,{animate:false})")
        # 1: nacrtana u Studiju -> „Snimaj na terenu" -> popup nudi nastavak i krak
        r = await ev("""vlake.length=0;actI=null;_applyVlakeRows([{nm:'T1',br:1,kr:0,projekt_id:'p1',korisnik_id:sbUser.id,pts:lin(0,0,0,100)}]);window.matchMedia=(m=>q=>/coarse/.test(q)?{matches:true,addEventListener(){}}:m.call(window,q))(window.matchMedia);
          vlakeStudioOpen();_vsdSelect(0,false);const d=document.querySelector('.vsd-snimi');d.click();await W(200);return [_vsdOn,nast().hidden,nast().innerText]""")
        assert r[0] is False and r[1] is False and 'Nastavi T1' in r[2] and 'T1.2' in r[2], r
        # krak daleko od vlake: ne povlači liniju, čeka u pauzi i kreće kad se stigne
        r = await ev("gps(150,50);vpNastavi('L');await W(60);_vlMjPostavi(LL(0,40).lat,LL(0,40).lng);_vlMjPocni();await W(450);const a=[recOn,recPaused,vlake.length,__T.at(-1)];gps(3,40);toggleRecPause();await W(80);const k=vlake[actI];a.push(k.nm,recPaused,k.pts.length,Math.round(map.distance([k.pts[0].la,k.pts[0].lo],LL(0,40))));stopRec();return a")
        assert r[:3] == [True, True, 1] and 'kraka T1.1' in r[3] and r[4:7] == ['T1.1', False, 1] and r[7] <= 1, r
        # 2: vlaka kolege: krak i nastavak se snimaju kao moja, kolegina ostaje kakva je
        KOL = "vlake.length=0;actI=null;const kp=lin(0,0,0,100);kolegeVlakeMap={'d::T4':{nm:'T4',korisnikId:'d',sbId:'z',pts:kp,poly:L.polyline(kp.map(p=>[p.la,p.lo])).addTo(map),projektId:'p1',ime:'Dino'}};"
        r = await ev(KOL + "gps(2,60);showKolegeVlakaInfo('d::T4',LL(0,50));const t=nast().innerText;vpNastavi('D');await W(60);_vlMjKodMene();_vlMjPocni();await W(450);const v=vlake[actI];const a=[t,recOn,recPaused,v.nm,v.kr,v.projektId,Math.round(map.distance([v.pts[0].la,v.pts[0].lo],LL(0,60))),kp.length,_nextKrakNm('T4','D')];stopRec();return a")
        assert 'Nastavi T4' in r[0] and 'kao tvoja' in r[0] and r[1:] == [True, False, 'T4.2', 1, 'p1', 0, 11, 'T4.4'], r
        r = await ev(KOL + "gps(1,99);showKolegeVlakaInfo('d::T4',LL(0,50));vpNastavi();await W(450);const v=vlake[actI];const a=[v.nm,v.kr,recPaused,Math.round(map.distance([v.pts[0].la,v.pts[0].lo],LL(0,100)))];stopRec();closeVlakaPopup();kolegeVlakeMap={};return a")
        assert r == ['T4', 0, False, 0], r
        # vlaka u drugom projektu: ponudi aktiviranje i nastavi
        r = await ev("""vlake.length=0;_projekti.push({id:'p2',odjel:'77',gj:'G'});_applyVlakeRows([{nm:'T1',br:1,kr:0,projekt_id:'p2',korisnik_id:sbUser.id,pts:lin(0,0,0,100)}]);gps(1,99);let t='';_dlgConfirm=async m=>{t=m;return true};showVlakaPopup(0,LL(0,50));vpNastavi();await W(700);
          const a=[t,_aktivniProjektId,recOn];stopRec();_aktivniProjektId='p1';return a""")
        assert 'odjelu 77' in r[0] and r[1:] == ['p2', True], r
        # 3: površina sa rupom — 100×100 m, rupa 50×40, dio rupe van poligona se ne oduzima
        KV = "const kv=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(q=>{const l=LL(...q);return {lat:l.lat,lng:l.lng}});"
        r = await ev(KV + "return [_msrNeto(kv(0,0,100,100)),_msrNeto(kv(0,0,100,100),[kv(20,20,50,40)]),_msrNeto(kv(0,0,100,100),[kv(20,20,50,40),kv(20,20,50,40)]),_msrNeto(kv(0,0,100,100),[kv(80,0,60,100)])].map(x=>Math.round(x/100))")
        assert abs(r[0] - 100) <= 1 and abs(r[1] - 80) <= 1 and r[1] == r[2] and abs(r[3] - 80) <= 1, r
        for w, tema in ((320, 'day'), (360, 'night')):
            await page.set_viewport_size({'width': w, 'height': 760}); await page.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
            r = await ev(KV + """_msrRegistry.length=0;_msrVeziSet(false);_izmjeriPick('area');for(const q of kv(0,0,100,100))map.fire('click',{latlng:L.latLng(q.lat,q.lng)});msrStop();await W(80);const b=document.getElementById('mqm-izgled'),a=[b.hidden];
              document.getElementById('mqm-vise-btn').click();document.querySelector('#mqm-rupa button').click();await W(80);a.push(getComputedStyle(document.getElementById('msr-quick-meta')).display,_msrRegistry[0].pts.length);
              for(const q of kv(20,20,50,40))map.fire('click',{latlng:L.latLng(q.lat,q.lng)});a.push(document.getElementById('msr-main-val').textContent,document.getElementById('msr-st').innerText);window.__a=a;""")
            await page.wait_for_timeout(200)
            if SNIMI: await page.screenshot(path=f'{SNIMI}-rupa1-{w}.png')
            r = await ev("""const a=__a;msrStop();await W(150);const e=document.getElementById('msr-quick-meta'),q=e.getBoundingClientRect();a.push(document.getElementById('mqm-title').textContent,_msrRegistry[0].pts.length,_msrRegistry[0].rupe.length,
              q.left>=0&&q.right<=innerWidth&&[...e.querySelectorAll('button')].filter(x=>x.offsetParent&&x.id!=='mqm-mjesto'&&!x.classList.contains('mqm-boja')&&(x.scrollWidth>x.clientWidth+1||x.getBoundingClientRect().right>q.right-6)).length===0);return a""")
            if SNIMI: await page.screenshot(path=f'{SNIMI}-rupa2-{w}.png')
            assert r[0] is True and r[1] == 'none' and r[2] == 4 and r[3].startswith(('0.80', '0,80')) and 'Rupa' in r[4] and r[5].startswith(('0.80', '0,80')) and r[6:] == [4, 1, True], r
            r = await ev("_mqmSave();await W(150);const m=_msrRegistry[0];const o=[...document.querySelectorAll('.msr-oz')].map(x=>x.textContent.trim()),k=_msrToKml(m),p=_msrPopupHtml(m);return [o.some(x=>x.startsWith('0.80')),/innerBoundaryIs/.test(k),/rupa 0\\.20 ha/.test(p),JSON.parse(localStorage.getItem(_MSR_REG_KEY))[0].rupe[0].length]")
            assert r == [True, True, True, 4], r
        # X usred rupe odbacuje samo rupu
        r = await ev("const m=_msrRegistry[0];_msrRegZoom(m.id);_mqmVise(true);_msrRupaPocni();map.fire('click',{latlng:LL(5,5)});_msrIzlaz();await W(100);const a=[m.pts.length,m.rupe.length,_msrPts.length,getComputedStyle(document.getElementById('msr-quick-meta')).display!=='none'];_msrRupeUkloni();a.push(m.rupe===undefined,document.getElementById('msr-main-val').textContent);_mqmClose();return a")
        assert r[:5] == [4, 1, 4, True, True] and r[5].startswith(('1.00', '1,00')), r
        # 4: štampa bez boje: vlake crne sa omotom, podloga kroz filter, sve se vrati; bez datuma i bez „Una"
        await page.set_viewport_size({'width': 360, 'height': 760})
        r = await ev("""vlake.length=0;_aktivniProjektId='p1';_applyVlakeRows([['T1',0,0],['T1.1',1,30]].map(([nm,kr,x])=>({nm,br:1,kr,projekt_id:'p1',korisnik_id:sbUser.id,pts:lin(x,0,x+20,100)})));const o=vlake[0].poly.options,pr=[o.color,o.weight,o.dashArray];
          const C=L.GridLayer.extend({createTile(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#b9dba4';x.fillRect(0,0,256,256);return c}});const sl=new C().addTo(map);
          stampaOtvori();await W(300);const boja=getComputedStyle(document.querySelector('.leaflet-tile-pane canvas')).filter;_stpCb(true);await W(300);
          const t=document.querySelector('#stp-cb-filter feFuncR').getAttribute('tableValues').split(' ').map(Number),i=Math.round(.8*20);
          const a=[boja,o.color,o.vlakaOutline,!o.dashArray&&o.weight===vlake[1].poly.options.weight,/stp-cb-filter/.test(getComputedStyle(document.querySelector('.leaflet-tile-pane canvas')).filter),t[i]>.85,t[10]<.5,document.getElementById('print-naslov').innerText,/#000000/.test(document.getElementById('print-legend').innerHTML)];
          _stpUredi();a.push(/Una/.test(document.getElementById('stampa-kontrole').innerHTML),[...document.querySelectorAll('.stk-sadr .stk-chip')].filter(x=>x.scrollWidth>x.clientWidth+1).length,JSON.parse(localStorage.getItem('tvlake_stampa_v1')).cb);
          _stpZatvoriInterno();map.removeLayer(sl);a.push(document.body.classList.contains('stampa-cb'),JSON.stringify([o.color,o.weight,o.dashArray])===JSON.stringify(pr));localStorage.removeItem('tvlake_stampa_v1');return a""")
        assert r[0] == 'none' and r[1] == '#000000' and all(r[2:7]) and '20' not in r[7].replace('105', '') and r[8] and r[9:12] == [False, 0, True] and r[12:] == [False, True], r
        # 5: preglednik: odjel se kuca u redu, bez liste
        await ev("_locFotos.push({la:44.9,lo:16.13,ts:Date.now(),thumb:'',marker:L.marker([44.9,16.13]).addTo(map)});_libraryFilter('photos');openOznakePanel()")
        await page.locator('.ml-assign').first.click(); await page.keyboard.type('106a'); await page.keyboard.press('Enter')
        r = await ev("return [_libraryModel().find(r=>r.category==='photos').odjel,document.querySelectorAll('#oznake-panel datalist,.ml-dodjela').length]")
        assert r == ['106a', 0], r
        assert not err, err
        await b.close(); print('izdanje 6.5.0 OK')
asyncio.run(main())
