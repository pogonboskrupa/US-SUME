"""Snimanje pod krošnjama i na mrtvoj mreži (v6.2.4), stvarni index.html.
Teren 22.12.: ravne linije od vrha kraka, rupa od ~100 m, krak odvojen od matične."""
import asyncio, importlib.util
from pathlib import Path
from playwright.async_api import async_playwright
g={'__file__':str(Path(__file__).with_name('vlaka-snimanje-615.py')),'__name__':'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('async def main')[0],g);U=g['U']
JS=r"""()=>{const kx=78850,XY=p=>[((p.lo??p[1])-16.13)*kx,((p.la??p[0])-44.9)*111320];
 const dl=(p,P)=>{let b=1e9;for(let i=1;i<P.length;i++){const[ax,ay]=P[i-1],dx=P[i][0]-ax,dy=P[i][1]-ay,L=dx*dx+dy*dy,u=L?Math.max(0,Math.min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/L)):0;b=Math.min(b,Math.hypot(ax+u*dx-p[0],ay+u*dy-p[1]))}return b};
 window.__krak=(seed,ac,poslije)=>{const v=__nova(),o={ac,seed};__walk([[0,0],[15,20],[40,30],[60,55],[90,60]],o);noviKrakStrana('D');const k=vlake[actI];o.seed=seed+1;
  __walk([[95,45],[120,25],[118,0],[140,-25]],o);o.seed=seed+2;__walk([[118,0],[120,25],[95,45],[90,60],[60,55],[40,30],[15,20]].concat(poslije||[]),o);stopRec();
  const sve=vlake.filter(x=>x.br===v.br&&x.projektId==='p1');return {duz:sve.map(x=>Math.round(calcL(x.pts))),spoj:sve.filter(x=>x.kr).map(x=>+dl(XY(x.pts[0]),vlake[_parentOf(x)].pts.map(XY)).toFixed(2))}};
 // hod 0,9 m/s po krivini; greška polako pliva
 window.__hod=(sek,ac0,ac1,o={})=>{let r=o.seed||7,ex=0,ey=0,s=0;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5},put=[];let t=o.t||Date.now()-3600e3;
  for(let k=0;k<sek;k++){t+=1000;s+=.9;const x=12*Math.sin(s/22),y=s*.85,ac=ac0+(ac1-ac0)*(rn()+.5);ex=ex*.96+rn()*ac*.25;ey=ey*.96+rn()*ac*.25;put.push([x,y]);
   const la=44.9+(y+ey)/111320,lo=16.13+(x+ex)/kx;o.trag?_addTragPoint(la,lo,ac,400,.9,t):_vlakaProcessGpsPoint(la,lo,ac,400,null,t)}
  const pts=(o.trag?_tragPts:vlake[actI].pts).map(XY),m=pts.length>1?put.map(p=>dl(p,pts)).sort((a,b)=>a-b):[1e3];return {n:pts.length,p95:+m[Math.floor(m.length*.95)].toFixed(1),t}};
 window.__trag=()=>{_tragOn=true;_tragPaused=false;_tragPts=[];_tragLastT=0;_tragLastMoveT=0;_tragBuf=[];_tragRetrace=null;_tragRetraceBaza=0;_tragAccReset();_gpsStabPending=false;_tragLine=L.polyline([]).addTo(map)}}"""
async def main():
    async with async_playwright() as p:
        b,page,err=await U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},g['LS'])
        await page.evaluate(g['PRIPREMA']);await page.evaluate(JS)
        ev=lambda js:page.evaluate("async()=>{"+js+"}")
        # 1: krak do vrha i nazad do vozila — povratak se ne upisuje (prije: 111 m → ~285 m)
        for ac in (5,12):
            for seed in (50,100,150):
                r=await ev(f"return __krak({seed},{ac})");assert len(r['duz'])==2 and 90<=r['duz'][1]<=120 and max(r['spoj'])<.5,(ac,seed,r)
                r=await ev(f"return __krak({seed},{ac},[[0,45],[-20,70],[-30,100]])")   # stvarno skretanje = nov krak
                assert len(r['duz'])==3 and 90<=r['duz'][1]<=120 and r['duz'][2]>60 and max(r['spoj'])<.5,(ac,seed,r)
        # 2: gusta šuma ±20–35 m: vlaka se snima (prije 0 tačaka) i to se vidi na traci i u kvalitetu
        r=await ev("__nova();_gpsStabPending=false;const o=__hod(240,20,34);o.kv=_vlKvalitet(vlake[actI].pts).dobar;stopRec();return o")
        assert r['n']>=8 and r['p95']<25 and r['kv'] is False,r
        # uz dobar signal slabi fiksevi i dalje ne ulaze
        r=await ev("const v=__nova();_gpsStabPending=false;const o=__hod(60,3,5);const n=v.pts.length;const t=o.t;_vlakaProcessGpsPoint(44.901,16.1303,30,400,null,t+1000);const r=[n,v.pts.length];stopRec();return r")
        assert r[0]==r[1] and r[0]>8,r
        # 3: trag u gustoj šumi: početak se ne gubi; sa čistine u šumu nema rupe od 60 s
        r=await ev("__trag();const o=__hod(200,20,34,{trag:1});const pr=(_tragPts[0][0]-44.9)*111320;_tragOn=false;return [o.p95,pr]")
        assert r[0]<25 and r[1]<20,r
        # 4: 2D fiks bez visine ne upisuje nulu
        r=await ev("const v=__nova();_altEma=null;const f=(y,al,k)=>onP({timestamp:Date.now()+k,coords:{latitude:44.9+y/111320,longitude:16.13,accuracy:4,altitude:al,speed:null,heading:null}});_gpsStabPending=false;for(let i=0;i<14;i++){_lastRecTime=0;_lastFixRaw=null;f(i*4,i%3===2?null:500,i)}const a=v.pts.map(p=>p.al);stopRec();return a")
        assert len(r)>=8 and min(r)>=499,r
        # 5: istek roka ne pokreće GPS ispočetka; trag ima nadzor i uzima tačke native servisa
        r=await ev("""let w=0,c=0;const g=navigator.geolocation,W=g.watchPosition,C=g.clearWatch;g.watchPosition=()=>{w++;return 5};g.clearWatch=()=>{c++};gpsOn=true;wid=1;recOn=false;__trag();
          onPE({code:3,message:'Timeout expired'});await new Promise(r=>setTimeout(r,3300));const o=[w,c,document.getElementById('gps-info').textContent];
          const t0=Date.now();window.AndroidGps={startRecording(){},stopRecording(){},updateNotification(){},ackNativeBuffer(){return true},readNativeBuffer(){return JSON.stringify({token:'a',raw:Array.from({length:20},(_,i)=>JSON.stringify({la:44.9+i*2/111320,lo:16.13,ac:8,al:0,sp:1,t:t0-20000+i*1000})).join('\\n')})}};
          _nativeSessionSince.trag=1;_nativeReplayLast.trag=0;_onPLastFixTs=t0-25000;_lastGpsFixTime=t0-25000;_gpsZivT=t0-25000;_gpsNadzor();await new Promise(r=>setTimeout(r,500));
          o.push(_tragPts.length,_tragPts.every(p=>p[2]!==0),Date.now()-_lastGpsFixTime<5000);_gpsZivT=t0-50000;_lastGpsRestartAt=0;_gpsNadzor();o.push(w);
          _lastGpsFixTime=Date.now()-120000;o.push(_gpsStaroTxt());_tragOn=false;delete window.AndroidGps;g.watchPosition=W;g.clearWatch=C;gpsOn=false;lastP=null;return o""")
        assert r[0]==0 and r[1]==0 and 'satelite' in r[2] and r[3]>=5 and r[4] and r[5] and r[6]==1 and r[7]=='2 min',r
        # 6: mreža postoji samo prividno i svaki zahtjev visi: snimanje, Završi i lokalni upis ne čekaju
        r=await ev("""_netOsLazeDo=Date.now()+1e6;const F=window.fetch;window.fetch=()=>new Promise(()=>{});let naj=0,z=performance.now();const iv=setInterval(()=>{const n=performance.now();naj=Math.max(naj,n-z);z=n},20);
          const v=__nova();_gpsStabPending=false;const t0=performance.now();for(let i=0;i<6;i++){__walk([[0,i*40+40]],{seed:i+3});await new Promise(r=>setTimeout(r,60))}const n=v.pts.length;stopRec();const ms=performance.now()-t0;await new Promise(r=>setTimeout(r,400));clearInterval(iv);window.fetch=F;
          const L=JSON.parse(localStorage.getItem(LOCAL_VLAKE_KEY)||'null'),l=(L.data||L);return [n,Math.round(ms),Math.round(naj),l.some(x=>x.nm===v.nm&&x.pts.length>1)]""")
        assert r[0]>40 and r[1]<3000 and r[2]<800 and r[3],r
        assert not err,err
        await b.close();print('suma-slab-signal OK')
asyncio.run(main())
