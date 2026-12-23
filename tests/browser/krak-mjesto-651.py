"""v6.5.1: „Nastavi" ide od kraja vlake; za krak se bira mjesto na vlaci."""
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
        T1 = "if(recOn)stopRec();_vlMjZatvori();vlake.length=0;actI=null;_gpsStabPending=false;_applyVlakeRows([{nm:'T1',br:1,kr:0,projekt_id:'p1',korisnik_id:sbUser.id,pts:lin(0,0,0,100)}]);const naY=q=>Math.round((q.la-44.9)/st);map.setView(LL(0,50),18,{animate:false});"
        # dodir na vlaku na 30 m, GPS na kraju: prijedlog je dodirnuto mjesto, ne kraj
        r = await ev(T1 + "gps(0,60);showVlakaPopup(0,LL(1,30));vpNastavi('L');await W(500);return [naY(_vlMj.q),recOn,document.getElementById('vl-mj').innerText]")
        assert 29 <= r[0] <= 31 and r[1] is False and 'T1.1' in r[2] and '30 m od početka' in r[2] and 'žuti dio' in r[2], r
        # nudi se samo 50 m oko mene; dodir dalje od toga ostaje na rubu, kraj vlake se ne može izabrati slučajno
        r = await ev("gps(0,20);_vlMjZatvori();showVlakaPopup(0,LL(0,95));vpNastavi('L');await W(400);const a=[naY(_vlMj.q)];_vlMjPostavi(LL(0,100).lat,LL(0,100).lng);a.push(naY(_vlMj.q));_vlMjZatvori();gps(0,60);showVlakaPopup(0,LL(0,30));vpNastavi('L');await W(400);return a".replace('naY(','((q)=>Math.round((q.la-44.9)/st))('))
        assert r == [20, 70], r
        # pravi dodir na kartu (i preko same vlake) pomjera početak, ne otvara prozor vlake
        q = await ev("const r=map.getContainer().getBoundingClientRect(),p=map.latLngToContainerPoint(LL(0,60));return [r.left+p.x,r.top+p.y]")
        await page.mouse.click(q[0], q[1]); await page.wait_for_timeout(120)
        r = await ev("return [Math.round((_vlMj.q.la-44.9)/st),document.getElementById('vlaka-popup').style.display]")
        assert 58 <= r[0] <= 62 and r[1] == 'none', r
        # povlačenje oznake ostaje na vlaci
        m = await ev("const b=document.querySelector('.vl-mj-ico').getBoundingClientRect();return [b.x+22,b.y+22]")
        await page.mouse.move(*m); await page.mouse.down(); await page.mouse.move(m[0]+30, m[1]+40, steps=5); await page.mouse.up()
        r = await ev("const p=_vlMj.mk.getLatLng();return [Math.round((_vlMj.q.la-44.9)/st),Math.abs(p.lng-16.13)/kx]")
        assert r[0] < 57 and r[1] < 1, r
        # na mjestu si: krak kreće odmah tačno odatle, T1 ostaje cijela
        r = await ev("_vlMjPostavi(LL(0,50).lat,LL(0,50).lng);gps(2,50);_vlMjPocni();await W(450);const k=vlake[actI],v=vlake[0];const a=[k.nm,recPaused,Math.round((k.pts[0].la-44.9)/st),Math.round(calcL(v.pts)),Math.round((v.pts[k.junctionOnParent].la-44.9)/st),document.getElementById('vl-mj').style.display];stopRec();return a")
        assert r == ['T1.1', False, 50, 100, 50, 'none'], r
        # daleko si: čeka u pauzi; 75 m od vlake se krak ne može početi (v6.5.3), 25 m pita, na mjestu kreće sa izabranog mjesta
        r = await ev(T1 + "gps(75,20);const D=_dlgConfirm;let pit='';_dlgConfirm=async m=>{pit=m;return false};showVlakaPopup(0,LL(0,20));vpNastavi('D');await W(80);_vlMjPocni();await W(450);const a=[recPaused,vlake.length];toggleRecPause();await W(60);a.push(pit);gps(25,20);toggleRecPause();await W(60);a.push(recPaused,vlake.length,pit);gps(3,20);toggleRecPause();await W(80);const k=vlake[actI];a.push(k.nm,recPaused,naY(k.pts[0]));_dlgConfirm=D;stopRec();return a")
        assert r[:5] == [True, 1, '', True, 1] and '25 m' in r[5] and r[6:] == ['T1.2', False, 20], r
        # bez GPS-a: krak ne skače na kraj, sam kreće sa izabranog mjesta kad GPS stigne
        r = await ev(T1 + "lastP=null;_lastGpsFixTime=0;showVlakaPopup(0,LL(0,40));vpNastavi('L');await W(80);const g=document.querySelector('.vl-mj-ja').disabled;_vlMjPocni();await W(450);const a=[g,recOn,recPaused,vlake.length];gps(2,41);await W(1000);const k=vlake[actI];a.push(k.nm,recPaused,naY(k.pts[0]));stopRec();return a")
        assert r == [True, True, True, 1, 'T1.1', False, 40], r
        # Nastavi iz izbornika: od kraja, bez rezanja; L/D i upisan broj kraka traže mjesto
        r = await ev(T1 + "gps(0,99);_openVlakaPicker();const t=document.getElementById('vpicker-list').innerText;_pickVlaka(0);await W(700);const a=[/Odaberi tačku/.test(t),vlake[actI].nm,recOn,recPaused,Math.round(calcL(vlake[0].pts))];stopRec();_openVlakaPicker();document.getElementById('vpick-input').value='1.6';await _vpickGo();await W(400);a.push(_vlMj.strana,document.getElementById('vl-mj').innerText.includes('T1.6'));_vlMjPocni();await W(500);a.push(vlake[actI].nm);switchTab('teren');stopRec();switchTab('karta');return a")
        assert r == [False, 'T1', True, False, 100, 'D', True, 'T1.6'], r
        # izgled
        for w, tema in ((320, 'day'), (360, 'night'), (412, 'day')):
            await page.set_viewport_size({'width': w, 'height': 760}); await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            r = await ev(T1 + "gps(0,99);showVlakaPopup(0,LL(0,30));vpNastavi('D');await W(300);const e=document.getElementById('vl-mj'),q=e.getBoundingClientRect(),m=document.querySelector('.vl-mj-ico').getBoundingClientRect();return [q.height,q.left>=0&&q.right<=innerWidth&&q.bottom<=innerHeight,[...e.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1||b.offsetHeight<40).map(b=>b.innerText),m.bottom<q.top]")
            assert r[0] <= 150 and r[1] and not r[2] and r[3], (w, r)
            if SNIMI: await page.screenshot(path=f'{SNIMI}-{w}.png')
        await ev("switchTab('teren');return 1"); assert await ev("return document.getElementById('vl-mj').style.display") == 'none'
        # krak se nikad ne otvara sam: 40 m od vlake se ne snima i to piše na traci
        r = await ev(T1 + "const v=__nova();__walk([[0,0],[0,60]],{sad:1});__walk([[0,60],[0,25]],{sad:1});__walk([[0,25],[40,25]],{sad:1});const e=document.querySelector('.st-van'),a=[vlake.filter(x=>x.br===v.br).length,getComputedStyle(e).display!=='none',Math.round(calcL(v.pts))];stopRec();return a")
        assert r[:2] == [1, True] and 55 <= r[2] <= 66, r
        # ista vlaka dva projektanta: jedan red, zbir dužine, oba imena; nepovezane ostaju dvije
        r = await ev(T1 + "vlake[0].pts=lin(0,100,0,150);const kp=lin(0,0,0,100);const K=p=>({'d::T1':{nm:'T1',korisnikId:'d',sbId:'z',pts:p,poly:L.polyline(p.map(q=>[q.la,q.lo])),projektId:'p1',ime:'Dino',kr:0,br:1}});kolegeVlakeMap=K(kp);const a=_projektVlakeRows('p1').filter(x=>x.nm==='T1');kolegeVlakeMap=K(lin(80,0,80,60));const b=_projektVlakeRows('p1').filter(x=>x.nm==='T1');kolegeVlakeMap={};const h=_vlakeStatsSecsHtml(1,[{nm:'T1',kr:0,pts:kp,projektant_ime:'Dino'},{nm:'T1',kr:0,pts:lin(0,100,0,150),projektant_ime:'Ana'}]);return [a.length,Math.round(calcL(a[0].pts)),a[0].ime,b.length,h.includes('Dino + Ana'),h.includes('1 + 0')]")
        assert r[0] == 1 and r[1] == 150 and r[2].startswith('Dino + ') and r[3:] == [2, True, True], r
        assert not err, err
        await b.close(); print('krak-mjesto OK')
asyncio.run(main())
