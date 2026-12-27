"""Snimanje traga kroz pravo sučelje i lažni GPS uređaj (v6.8.7).
x = miran GPS, W = pozicija bježi 20-65 m pa se vrati, s = skok od 1-6 s, p = loš početak, g = slab signal (±9-14 m),
v = vožnja usred hoda, j = ugašen ekran, t = duga stajanja.
Prije: svaki skok i bijeg je ostavljao krak tamo i nazad (12 od 12 tragova, dužina do 207 %), slab signal +24 %.
Više: python3 trag-snimanje-687.py <od> <do> <načini odvojeni zarezom>"""
import asyncio, sys
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('vlaka-snimanje-615.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('async def main')[0], g); U = g['U']
JS = r"""()=>{const MY=111139,MX=79080,DN=Date.now.bind(Date);let pom=0;Date.now=()=>DN()+pom;
 let cb=null;const G=navigator.geolocation;G.watchPosition=f=>{cb=f;return 7};G.clearWatch=()=>{cb=null};G.getCurrentPosition=()=>{};
 let J=[];window.AndroidGps={startRecording(){},stopRecording(){},updateNotification(){},setRecordingActive(){},radiUPozadini(){},hasBatteryOptExemption(){return true},readNativeBuffer(){return JSON.stringify({token:'t'+DN()+Math.random(),raw:J.map(x=>JSON.stringify(x)).join('\n')})},ackNativeBuffer(){J=[];return true}};
 _dlgActions=async()=>0;
 // N: W bijeg, o prekid pa loša poz., s jedan-dva fiksa skok, j ugašen ekran, z pauze, b bez senzora, p loš početak, v vožnja u sredini, t stajanja, B bijeg dok stoji
 window.__trag=async(seed,N)=>{let q=seed*6151+17;const u=()=>{q=(q*16807)%2147483647;return q/2147483647},n=()=>u()+u()+u()-1.5,mc=new MessageChannel(),ma=()=>new Promise(r=>{mc.port1.onmessage=r;mc.port2.postMessage(0)}),W=ms=>new Promise(r=>setTimeout(r,ms));
  if(_tragOn)fabSnimTrag();J=[];pom+=600000;switchTab('karta');if(gpsOn)stopGPS();
  const log=[],put=[]; let x=0,y=0,a=u()*6.28,ex=0,ey=0,off=N.includes('p')?[(u()-.5)*160,(u()-.5)*160]:[0,0],w=null,rupa=0,ekran=true,ac0=(N.includes('g')?9:4)+u()*5,stani=0,v=.9,sk=0,skd=null;
  startGPS();const fiks=(X,Y,hod,sp)=>{const ac=Math.max(3,ac0*(.7+u()*.6)),la=44.9+Y/MY,lo=16.13+X/MX,t=Date.now();if(_tragOn)J.push({la,lo,ac,al:300,sp,t});
   if(ekran){if(!N.includes('b')){_kret.dobar=t;_kret.zadAkt=hod?t:t-9000;if(hod)_kret.akt++}else _kret.dobar=0;if(cb)cb({timestamp:t,coords:{latitude:la,longitude:lo,accuracy:ac,altitude:300,speed:sp,heading:null}})}};
  fabSnimTrag();for(let i=0;i<40&&!_tragOn;i++){pom+=1000;fiks(x+off[0],y+off[1],false,0);off=off.map(p=>p*.86);await W(30)}
  for(let i=0;i<30&&!_tragOn;i++){pom+=1000;fiks(x,y,false,0);await W(400)}
  if(!_tragOn)return{err:'ne snima'};
  const T=500+Math.floor(u()*400);
  for(let k=0;k<T;k++){pom+=1000;
   if(stani>0)stani--;else if(u()<(N.includes('t')?.012:.004))stani=10+u()*(N.includes('t')?200:40)|0;
   const voz=N.includes('v')&&k>200&&k<320;v=voz?Math.min(9,v+.8):Math.max(.9,v-1.2);const hod=voz||!stani;if(hod){a+=n()*(voz?.05:.12);x+=v*Math.cos(a);y+=v*Math.sin(a)}
   put.push([x,y]);ex=ex*.97+n()*ac0*.24;ey=ey*.97+n()*ac0*.24;
   if(N.includes('W')&&!w&&u()<.01){const b=u()*6.28,d=20+u()*45;w={b,v:3+u()*3,d,h:3+u()*15,f:0,r:0};log.push(k+':bijeg'+Math.round(d)+(stani?'S':''))}
   if(w){if(!w.f){w.r+=w.v;if(w.r>=w.d)w.f=1}else if(w.f===1){if(--w.h<=0)w.f=2}else{w.r-=w.v;if(w.r<=0)w=null}}
   if(N.includes('s')&&!sk&&u()<.015){sk=1+(u()*6|0);const b=u()*6.28,d=15+u()*70;skd=[d*Math.cos(b),d*Math.sin(b)];log.push(k+':skok'+Math.round(d)+'/'+sk)}
   if(N.includes('o')&&!rupa&&u()<.006){rupa=15+u()*90|0;log.push(k+':rupa'+rupa);if(u()<.7){const b=u()*6.28,d=30+u()*70;off=[d*Math.cos(b),d*Math.sin(b)]}}
   if(N.includes('j')&&u()<.01){ekran=!ekran;log.push(k+':ekran'+(ekran?'+':'-'));Object.defineProperty(document,'hidden',{value:!ekran,configurable:true});if(ekran){await _drainNativeGpsBuffer()}}
   if(N.includes('z')&&ekran&&(_tragPaused?k%40===39:u()<.004)){togTragPause();log.push(k+(_tragPaused?':pauza':':nastavi'))}
   if(k%4===0)await ma();if(ekran&&k%10===9){_gpsNadzor();while(_drainNativeGpsBuffer._busy)await W(2)}
   let sX=0,sY=0;if(sk>0){[sX,sY]=skd;sk--}
   if(rupa>0){rupa--;continue}off=off.map(p=>Math.abs(p)<1?0:p*.86);
   fiks(x+ex+off[0]+sX+(w?w.r*Math.cos(w.b):0),y+ey+off[1]+sY+(w?w.r*Math.sin(w.b):0),hod,N.includes('n')?null:Math.max(0,(hod?v:0)+n()*.15))}
  if(!ekran){Object.defineProperty(document,'hidden',{value:false,configurable:true});await _drainNativeGpsBuffer();while(_drainNativeGpsBuffer._busy)await W(2)}
  const br=_tragRegistry.length;fabSnimTrag();await ma();const t=_tragRegistry.length>br?_tragRegistry[_tragRegistry.length-1]:null;document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none');
  if(!t)return{err:'nije sačuvan',log:log.join(' ')};
  const dl=(X,Y)=>{let b=1e9;for(let i=1;i<put.length;i++){const p=put[i-1],dx=put[i][0]-p[0],dy=put[i][1]-p[1],L=dx*dx+dy*dy,f=L?Math.max(0,Math.min(1,((X-p[0])*dx+(Y-p[1])*dy)/L)):0;b=Math.min(b,Math.hypot(p[0]+f*dx-X,p[1]+f*dy-Y))}return b};
  const P=t.pts.map(p=>[(p[1]-16.13)*MX,(p[0]-44.9)*MY]),los=[];let uk=0;for(let i=1;i<P.length;i++){const L=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);uk+=L;let m=0;for(let s=0;s<=L;s+=3){const f=s/L||0;m=Math.max(m,dl(P[i-1][0]+f*(P[i][0]-P[i-1][0]),P[i-1][1]+f*(P[i][1]-P[i-1][1])))}if(m>22+(N.includes('g')?8:0))los.push([i,Math.round(L)+'m','odst'+Math.round(m)])}
  let ist=0;for(let i=1;i<put.length;i++)ist+=Math.hypot(put[i][0]-put[i-1][0],put[i][1]-put[i-1][1]);
  let ima=0;for(const p of put){let b=1e9;for(let i=1;i<P.length&&b>20;i++){const A=P[i-1],dx=P[i][0]-A[0],dy=P[i][1]-A[1],L=dx*dx+dy*dy,f=L?Math.max(0,Math.min(1,((p[0]-A[0])*dx+(p[1]-A[1])*dy)/L)):0;b=Math.min(b,Math.hypot(A[0]+f*dx-p[0],A[1]+f*dy-p[1]))}if(b<=20)ima++}
  const r={los,log:log.join(' '),od:Math.round(100*uk/ist),pokr:Math.round(100*ima/put.length),n:P.length};
  if(t.line)map.removeLayer(t.line);_tragRegistry.splice(_tragRegistry.indexOf(t),1);return r}}"""
async def niz(p, nacin, losih, od, do, naj, sjeme):
    b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['LS'])
    await page.set_viewport_size({'width': 390, 'height': 800}); await page.evaluate(g['PRIPREMA']); await page.evaluate(JS)
    r = [await page.evaluate(f"__trag({s},'{nacin}')") for s in sjeme]; await b.close()
    assert not any(x.get('err') for x in r) and not err, (nacin, r, err)
    lose = [(s, x['los'][:3], x['log'][:160]) for s, x in zip(sjeme, r) if x['los']]; duz = sorted(x['od'] for x in r)
    print(nacin, 'dužina % min/sr/maks', duz[0], duz[len(duz) // 2], duz[-1], 'pokriveno', min(x['pokr'] for x in r), 'krivih', len(lose), lose[:3])
    assert len(sys.argv) > 2 or (len(lose) <= losih and od <= duz[len(duz) // 2] <= do and duz[-1] <= naj and min(x['pokr'] for x in r) >= 80), nacin
async def main():
    async with async_playwright() as p:
        if len(sys.argv) > 2: return await asyncio.gather(*[niz(p, n, 0, 0, 0, 0, range(int(sys.argv[1]), int(sys.argv[2]))) for n in sys.argv[3].split(',')])
        await asyncio.gather(niz(p, 'xt', 0, 97, 109, 114, range(1, 7)), niz(p, 's', 0, 97, 110, 118, range(1, 9)), niz(p, 'Wj', 1, 95, 110, 120, range(1, 9)))
        await asyncio.gather(niz(p, 'p', 2, 98, 110, 118, range(1, 9)), niz(p, 'g', 0, 95, 110, 118, range(1, 7)), niz(p, 'v', 0, 97, 107, 112, range(1, 7)))
        print('trag-snimanje-687 OK')
asyncio.run(main())
