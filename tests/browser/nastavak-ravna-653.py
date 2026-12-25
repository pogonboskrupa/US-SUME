"""v6.5.3: T5 je dobila 440 m prave linije („Nazad na T5" sa kraja kraka T5.4, pa „Nastavi")."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('miruje-nastavi-649.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('\nasync def main')[0], g)
U = g['U']
# matična 100 m na jug, krak 440 m na istok; hod(dx,dy,m) snima 1 m po fiksu
JS = r"""()=>{window.__sc=async(izbor,f,gps=true)=>{const v=__nova();_gpsStabPending=false;const o={t:Date.now()-1800e3,x:0,y:0},nudi=[],D0=_dlgActions;
 _dlgActions=async(n,op)=>{const t=op.map(x=>x.label.replace(/<br>.*/,''));nudi.push([n,t]);return t.findIndex(x=>x.includes(izbor))};
 const hod=(dx,dy,m)=>{for(let k=0;k<m;k++){o.t+=1000;o.x+=dx;o.y+=dy;__senzor(true);lastP={la:44.9+o.y/111320,lo:16.13+o.x/78850,ac:8};_lastGpsFixTime=gps?Date.now():0;_vlakaProcessGpsPoint(lastP.la,lastP.lo,8,200,1,o.t)}};
 const ceka=ms=>new Promise(r=>setTimeout(r,ms));
 const seg=x=>x.pts.length<2?0:Math.round(Math.max(...x.pts.slice(1).map((p,i)=>dst(x.pts[i].la,x.pts[i].lo,p.la,p.lo))));
 let r,max;try{r=await f({v,o,hod,ceka,seg,duz:x=>Math.round(calcL(x.pts))});max=Math.max(...vlake.filter(x=>x.nm.startsWith(v.nm)).map(seg))}finally{_dlgActions=D0;if(recOn)stopRec()}
 return {...r,nudi,max,toast:__T.slice(-4)}}}"""
KRAK = "hod(0,-1,100);noviKrakStrana('L');const k=vlake[actI];hod(.9,-.43,440);vratiSeNaRoditelja();"

async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['g']['LS'])
        await page.evaluate(g['g']['PRIPREMA']); await page.evaluate(g['JS']); await page.evaluate(JS)
        sc = lambda izbor, js, gps='true': page.evaluate(f"()=>__sc('{izbor}',async({{v,o,hod,ceka,seg,duz}})=>{{{js}}},{gps})")
        # 1: slučaj sa terena — pita, nudi nastavak kraka, ravna linija se ne nudi
        r = await sc('Nastavi T', KRAK + "toggleRecPause();await ceka(300);const a=[vlake[actI]===k,recPaused];hod(0,-1,100);return {a,k:duz(k),g:duz(v)}")
        assert 'Kraj T' in r['nudi'][0][0] and len(r['nudi'][0][1]) == 2 and not any('odavde' in x for x in r['nudi'][0][1]), r
        assert r['a'] == [True, False] and r['max'] < 20 and 520 < r['k'] < 560 and 90 < r['g'] < 105, r
        # 2: „Vrati se": ostaje pauza; na kraju matične nastavlja bez pitanja
        r = await sc('Vrati se', KRAK + "toggleRecPause();await ceka(100);const a=recPaused;o.x=0;o.y=-101;hod(0,0,1);toggleRecPause();await ceka(100);hod(0,-1,60);return {a,b:recPaused,g:duz(v)}")
        assert r['a'] and not r['b'] and len(r['nudi']) == 1 and r['max'] < 20 and 145 < r['g'] < 175, r
        # 3: bez GPS-a u trenutku pritiska nema pitanja, ali se linija ni tada ne upiše; ni dok korisnik tamo stoji
        r = await sc('x', KRAK + "toggleRecPause();await ceka(100);hod(0,0,60);hod(0,-1,60);return {g:duz(v),u:_recUpis.stanje}", 'false')
        assert not r['nudi'] and 90 < r['g'] < 105 and r['max'] < 20, r
        # 4: obična pauza, 100 m dalje: „Nastavi odavde" se više ne nudi; 25 m dalje i dalje da
        r = await sc('Vrati se', "hod(0,-1,100);toggleRecPause();hod(1,0,100);toggleRecPause();await ceka(50);return {}")
        assert r['nudi'][0][1] == [r['nudi'][0][1][0]] and 'Vrati se' in r['nudi'][0][1][0], r
        r = await sc('Nastavi odavde', "hod(0,-1,100);toggleRecPause();hod(1,0,25);toggleRecPause();await ceka(50);hod(0,-1,50);return {g:duz(v),n:v.pts.filter(q=>q.gap).length}")
        assert r['n'] == 1 and 160 < r['g'] < 190, r
        # 5: sišao sa vlake pa tek onda ⊕ L — krak nosi stvarni hod, ne ravnu liniju do silaska
        r = await sc('x', "hod(0,-1,100);hod(0,1,50);hod(1,0,40);hod(0,1,30);const a=vlake.length;noviKrakStrana('L');const k=vlake[actI];hod(1,0,20);return {n:vlake.length-a,k:duz(k),g:duz(v),ime:k.nm===v.nm+'.1'}")
        assert r['n'] == 1 and r['ime'] and 78 < r['k'] < 105 and r['max'] < 20 and 90 < r['g'] < 105, r
        # 6: daleko od svih linija ⊕ ne pravi krak; uz drugu liniju iste vlake krak pripada njoj
        r = await sc('x', "hod(0,-1,100);o.x=300;hod(0,0,40);const a=vlake.length;noviKrakStrana('L');return {n:vlake.length-a,akt:vlake[actI]===v}")
        assert r['n'] == 0 and r['akt'] and 'Predaleko' in r['toast'][-1], r
        r = await sc('x', "hod(0,-1,50);noviKrakStrana('L');const k=vlake[actI];hod(1,0,120);hod(-1,0,120);hod(0,1,45);noviKrakStrana('D');return {ime:vlake[actI].nm===v.nm+'.2',k:duz(k)}")
        assert r['ime'] and r['max'] < 125 and 110 < r['k'] < 130, r
        # 7 (v6.7.0, uzrok ravnih linija sa terena): „NE SNIMA", pa ⊕ koji se odbije jer je predaleko — stanje mora ostati
        for poslije in ("noviKrakStrana('L');", "", "noviKrakStrana('L');noviKrakStrana('D');"):
            r = await sc('x', KRAK + "hod(.4,.9,120);toggleRecPause(true);hod(.4,.9,10);const a=_vlOdlazakKorak.s?.van;" + poslije + "hod(.4,.9,80);return {a,g:duz(v),k:duz(k),n:vlake.filter(x=>x.nm.startsWith(v.nm)).length}")
            assert r['a'] is True and r['n'] == 2 and r['max'] < 20 and 90 < r['g'] < 105 and 'Predaleko' in ' '.join(r['toast']) + ('Predaleko' if not poslije else ''), (poslije, r)
        assert not err, err
        await b.close(); print('nastavak-ravna OK')
asyncio.run(main())
