"""v7.0.8 (teren 28.12.): kolega je 20 min pokušavao nastaviti T3 stojeći 38 m od njenog kraja.
Nastavi sada nudi stvarni hod od kraja vlake; ravna linija se i dalje ne crta. Pozicije idu kroz onP, kao na telefonu."""
import asyncio, os
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('miruje-nastavi-649.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('\nasync def main')[0], g)
U = g['U']; SNIMI = os.environ.get('SNIMI')
# T3 = 100 m na sjever; gps(x,y) jedna pozicija, hod(...tačke) 1 m/s
JS = r"""()=>{const D=Date.now.bind(Date);let pom=0;Date.now=()=>D()+pom;const ceka=ms=>new Promise(r=>setTimeout(r,ms));
 window.__h=async(izbor,ac,f)=>{pom+=3600e3;if(recOn)stopRec();document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none');vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;_OL.saveQueue?_OL.saveQueue([]):localStorage.setItem(_OL.QUEUE,'[]');actI=null;_vlHod=[];_vlSigFix.length=0;__T.length=0;
  _applyVlakeRows([{nm:'T3',br:3,kr:0,projekt_id:'p1',korisnik_id:sbUser.id,pts:Array.from({length:21},(_,i)=>({la:44.9+i*5/111320,lo:16.13,ac:6}))}]);
  const nudi=[],D0=_dlgActions;_dlgActions=async(n,op)=>{const t=op.map(x=>x.label.replace(/<br>.*/,''));nudi.push([n,t]);return t.findIndex(x=>x.includes(izbor))};
  let p=[0,0];const gps=(x,y,a)=>{pom+=1000;p=[x,y];__senzor(true);onP({timestamp:Date.now(),coords:{latitude:44.9+y/111320,longitude:16.13+x/78850,accuracy:a||ac,altitude:300,speed:1,heading:null}})};
  const hod=(...T)=>{for(const q of T){const o=p,L=Math.hypot(q[0]-o[0],q[1]-o[1]);for(let s=1;s<=Math.ceil(L);s++)gps(o[0]+(q[0]-o[0])*Math.min(1,s/L),o[1]+(q[1]-o[1])*Math.min(1,s/L))}};
  const v=vlake[0];try{const r=await f({v,gps,hod,ceka,txt:()=>document.getElementById('rec-pause-txt').innerText});
   const P=v.pts.map(q=>[(q.lo-16.13)*78850,(q.la-44.9)*111320]);
   return {...r,nudi,duz:Math.round(calcL(v.pts)),max:Math.round(Math.max(...P.slice(1).map((q,i)=>Math.hypot(q[0]-P[i][0],q[1]-P[i][1])))),gap:v.pts.filter(q=>q.gap).length,P:P.slice(21).map(q=>q.map(Math.round)),n:vlake.length,toast:__T.slice(-3)}}
  finally{_dlgActions=D0;if(recOn)stopRec();document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none')}}}"""

async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['g']['LS'])
        await page.set_viewport_size({'width': 360, 'height': 740})
        await page.evaluate(g['g']['PRIPREMA']); await page.evaluate(g['JS']); await page.evaluate(JS)
        h = lambda izbor, js, ac=5: page.evaluate(f"()=>__h('{izbor}',{ac},async({{v,gps,hod,ceka,txt}})=>{{{js}}})")
        POC = "gps(0,60);hod([0,100],[20,110],[20,140]);_vlNastaviNa(v);await ceka(400);"
        # 1: sa kraja vlake otišao dalje oko ugla, pa tek onda Nastavi: dodat je stvarni hod i snima se dalje
        r = await h('sa hodom', POC + "const a=[recOn,recPaused,vlake[actI]===v];hod([20,180]);return {a}")
        assert r['a'] == [True, False, True] and 'sa hodom od 5' in r['nudi'][0][1][0] and 'Kraj T3' in r['nudi'][0][0], r
        assert 183 <= r['duz'] <= 196 and r['max'] <= 12 and not r['gap'] and r['n'] == 1 and any(abs(x - 20) < 4 and abs(y - 110) < 5 for x, y in r['P']), r
        # 2: „Vrati se": ništa nije upisano, a na ekranu stalno piše da ne snima i koliko je do kraja
        r = await h('Vrati se', POC + "hod([20,141]);return {t:txt(),p:recPaused}")
        assert r['p'] and r['duz'] == 100 and 'NE SNIMA' in r['t'] and 'do kraja T3' in r['t'] and ' m ' in r['t'], r
        # 3: došao s druge strane (nije prošao pored kraja), dobar GPS: hoda nema, nastavka odavde nema, ravne linije nema
        r = await h('x', "gps(80,140);hod([38,100]);_vlNastaviNa(v);await ceka(400);const t=txt();toggleRecPause();await ceka(100);hod([38,130]);return {t,p:recPaused}")
        assert r['p'] and r['duz'] == 100 and '38 m' in r['t'] and not any('Nastavi' in x for x in r['nudi'][0][1]), r
        # 4: isto to uz ±18 m: 38 m može biti sama greška GPS-a, nastavak se nudi i spoj je označen
        r = await h('Nastavi odavde', "gps(80,140);hod([38,100]);_vlNastaviNa(v);await ceka(400);hod([38,150]);return {p:recPaused}", 18)
        assert not r['p'] and r['gap'] == 1 and 35 <= r['max'] <= 50 and 165 <= r['duz'] <= 200, r
        # 5: 60 m ni uz slab GPS
        r = await h('x', "gps(90,140);hod([60,100]);_vlNastaviNa(v);await ceka(400);return {p:recPaused}", 18)
        assert r['p'] and r['duz'] == 100 and not r['nudi'], r
        # 6: pauza usred snimanja, hod dalje, Nastavi
        r = await h('sa hodom', "gps(0,60);hod([0,100]);_vlNastaviNa(v);await ceka(200);hod([0,120]);toggleRecPause();hod([30,130],[30,150]);toggleRecPause();await ceka(100);hod([30,170]);return {p:recPaused}")
        assert not r['p'] and 180 <= r['duz'] <= 197 and r['max'] <= 14, r
        # 7: vožnja i prekid GPS-a brišu hod (od toga bi nastala linija kojom se nije hodalo)
        r = await page.evaluate("()=>{recOn=false;_vlHod=[];const o=[],t=Date.now();for(let i=0;i<9;i++)_vlHodDodaj(44.9+i*1e-5,16,5,0,1,t+i*1000);o.push(_vlHod.length);_vlHodDodaj(44.9+5e-3,16,5,0,1,t+60000);o.push(_vlHod.length);_vlHodDodaj(44.9+5e-3,16,5,0,9,t+62000);o.push(_vlHod.length);for(let i=0;i<4000;i++)_vlHodDodaj(44.9+5e-3,16,5,0,0,t+63000+i*333);o.push(_vlHod.length<=901);return o}")
        assert r == [9, 1, 1, True], r
        # izgled: poruka staje na uzak ekran
        for w, tema in ((320, 'day'), (360, 'night')):
            await page.set_viewport_size({'width': w, 'height': 740}); await page.evaluate(f"document.documentElement.dataset.fieldTheme='{tema}'")
            r = await h('Vrati se', POC + "map.setView([44.901,16.1301],18,{animate:false});await ceka(300);const e=document.getElementById('rec-pause-row'),q=e.getBoundingClientRect();window.__stop=stopRec;return {h:q.height,ok:e.scrollWidth<=e.clientWidth+1&&q.right<=innerWidth}")
            assert r['ok'] and 0 < r['h'] <= 40, (w, r)
        assert not err, err
        await b.close(); print('nastavak-hod-708 OK')
asyncio.run(main())
