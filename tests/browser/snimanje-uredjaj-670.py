"""Snimanje vlake kroz pravo sučelje (v6.7.0): dugmad i lažni GPS uređaj, ne unutrašnje funkcije.
s = GPS javlja brzinu hoda, t = povremeno trči 2,6–4 m/s (v7.1.1), W = pozicija bježi 20–65 m brzinom 3–6 m/s pa se vrati, o = prekid pa loša prva pozicija, j = ugašen ekran (native dnevnik), k = krakovi, z = pauze.
Prije: bijeg je crtao krive linije u 23 od 30 snimaka i gubio pola vlake (medijan dužine 54 %)."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('vlaka-snimanje-615.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('async def main')[0], g); U = g['U']
JS = r"""()=>{const MY=111139,MX=79080,DN=Date.now.bind(Date);let pom=0;Date.now=()=>DN()+pom;window.__pom=ms=>{pom+=ms};
 let cb=null;const G=navigator.geolocation;G.watchPosition=f=>{cb=f;return 7};G.clearWatch=()=>{cb=null};G.getCurrentPosition=()=>{};
 let J=[];window.AndroidGps={startRecording(){},stopRecording(){},updateNotification(){},setRecordingActive(){},radiUPozadini(){},readNativeBuffer(){return JSON.stringify({token:'t'+DN(),raw:J.map(x=>JSON.stringify(x)).join('\n')})},ackNativeBuffer(){J=[];return true}};
 _dlgActions=async()=>0;
 window.__e2e=async(seed,N)=>{let q=seed*6151+17;const u=()=>{q=(q*16807)%2147483647;return q/2147483647},n=()=>u()+u()+u()-1.5,mc=new MessageChannel(),ma=()=>new Promise(r=>{mc.port1.onmessage=r;mc.port2.postMessage(0)}),kl=id=>{const e=document.getElementById(id);if(e&&e.offsetParent!==null){e.click();return true}return false};
  if(recOn){stopRec();await ma()}J=[];pom+=600000;switchTab('karta');_vlSigFix.length=0;
  if(gpsOn)stopGPS();const n0=new Set(vlake);
  const log=[],put=[];let x=(seed%40)*400,y=Math.floor(seed/40)*3000+(N.length)*0,a=u()*6.28,ex=0,ey=0,off=[0,0],w=null,rupa=0,ekran=true,ac0=4+u()*5,zadnjaPoz=null,stuck=0,poslije=0,stani=0,trci=0,v=0,vt=2.6+u()*1.4;
  if(!kl('brec'))return {err:'nema dugmeta'};await new Promise(r=>setTimeout(r,90));if(!recOn)return {err:'ne snima '+__T.slice(-2).join('|')};
  const T=420+Math.floor(u()*300);let sl=0,snimano=[];
  for(let k=0;k<T;k++){pom+=1000;
   if(!_vlSig){if(stani>0)stani--;else if(u()<.004)stani=10+u()*40|0;if(N.includes('t')){if(trci>0)trci--;else if(k>40&&!stani&&u()<.012){trci=12+u()*25|0;log.push(k+':trci'+trci)}}v=stani?0:trci>0?vt:.9;if(!stani){a+=n()*.12;x+=v*Math.cos(a);y+=v*Math.sin(a)}}
   put.push([x,y]);ex=ex*.97+n()*ac0*.24;ey=ey*.97+n()*ac0*.24;
   if(/w/i.test(N)&&!w&&!_vlSig&&u()<.012){const b=u()*6.28,v=N.includes('W')?3+u()*3:1.5+u()*4,d=20+u()*45;w={b,v,d,h:3+u()*15,f:0,r:0};log.push(k+':bijeg'+Math.round(d)+'m/'+v.toFixed(1))}
   if(w){if(w.f===0){w.r+=w.v;if(w.r>=w.d)w.f=1}else if(w.f===1){if(--w.h<=0)w.f=2}else{w.r-=w.v;if(w.r<=0)w=null}}
   if(N.includes('o')&&!rupa&&!_vlSig&&u()<.006){rupa=15+u()*90|0;log.push(k+':rupa'+rupa);if(u()<.7){const b=u()*6.28,d=30+u()*70;off=[d*Math.cos(b),d*Math.sin(b)]}}
   if(N.includes('f')&&!stuck&&!_vlSig&&u()<.008){stuck=8+u()*25|0;log.push(k+':zaledi'+stuck)}
   if(N.includes('j')&&u()<.01){ekran=!ekran;log.push(k+':ekran'+(ekran?'+':'-'));Object.defineProperty(document,'hidden',{value:!ekran,configurable:true});if(ekran){await _drainNativeGpsBuffer()}}
   if(ekran&&N.includes('k')&&u()<.004&&kl(u()<.5?'ab-krak-l':'ab-krak-d'))log.push(k+':krak');
   if(ekran&&N.includes('k')&&u()<.004&&kl('ab-nazad'))log.push(k+':nazad');
   if(ekran&&N.includes('z')&&(u()<.004||(recPaused&&k%50===49))&&kl('ab-pauza'))log.push(k+':'+(recPaused?'pauza':'nastavi'));
   await ma();if(!recOn)break;snimano.push(!recPaused&&!_vlSig);
   if(ekran&&k%10===9){_gpsNadzor();while(_drainNativeGpsBuffer._busy)await new Promise(r=>setTimeout(r,2))}if(k%30===29)_crashSaveVlaka();
   if(rupa>0){rupa--;continue}if(!rupa&&(off[0]||off[1]))off=off.map(p=>Math.abs(p)<1?0:p*.86);
   if(N.includes('i')&&u()<.5)continue;
   let X=x+ex+off[0]+(w?w.r*Math.cos(w.b):0),Y=y+ey+off[1]+(w?w.r*Math.sin(w.b):0);
   if(stuck>0){stuck--;if(zadnjaPoz)[X,Y]=zadnjaPoz}zadnjaPoz=[X,Y];
   const ac=Math.max(3,ac0*(.7+u()*.6)),la=44.9+Y/MY,lo=16.13+X/MX,t=Date.now();sp=/[sS]/.test(N)?Math.max(0,v+n()*.5+(N.includes('S')&&w&&w.f!==1?w.v:0)):null;J.push({la,lo,ac,al:300,sp,t});
   if(ekran){const z=Date.now();_kret.dobar=N.includes('n')?0:z;_kret.zadAkt=stani||_vlSig?z-9000:z;if(!stani&&!_vlSig)_kret.akt++;if(cb)cb({timestamp:t,coords:{latitude:la,longitude:lo,accuracy:ac,altitude:300,speed:sp,heading:null}});if(u()<.05&&N.includes('f')&&cb)cb({timestamp:t,coords:{latitude:la,longitude:lo,accuracy:ac,altitude:300,speed:null,heading:null}})}}
  if(!ekran){Object.defineProperty(document,'hidden',{value:false,configurable:true});await _drainNativeGpsBuffer()}
  if(recOn){if(!recPaused)kl('ab-pauza');await ma();if(!kl('ab-kraj'))stopRec();if(recOn)stopRec()}await ma();document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none');
  const dl=(X,Y)=>{let b=1e9;for(let i=1;i<put.length;i++){const p=put[i-1],dx=put[i][0]-p[0],dy=put[i][1]-p[1],L=dx*dx+dy*dy,f=L?Math.max(0,Math.min(1,((X-p[0])*dx+(Y-p[1])*dy)/L)):0;const d=Math.hypot(p[0]+f*dx-X,p[1]+f*dy-Y);if(d<b)b=d}return b};
  const nove=vlake.filter(z=>!n0.has(z)),los=[];let uk=0;for(const z of nove){const P=z.pts.map(p=>[(p.lo-16.13)*MX,(p.la-44.9)*MY]);for(let i=1;i<P.length;i++){const L=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);uk+=L;let m=0;for(let s=0;s<=L;s+=3){const f=s/L||0;m=Math.max(m,dl(P[i-1][0]+f*(P[i][0]-P[i-1][0]),P[i-1][1]+f*(P[i][1]-P[i-1][1])))}if(m>22)los.push([z.nm,i,Math.round(L)+'m','odst'+Math.round(m),z.pts[i].gap?'gap':''])}}
  let ist=0;for(let i=1;i<snimano.length;i++)if(snimano[i])ist+=Math.hypot(put[i][0]-put[i-1][0],put[i][1]-put[i-1][1]);
  for(const z of nove){map.removeLayer(z.poly);if(z.labelMk)map.removeLayer(z.labelMk);vlake.splice(vlake.indexOf(z),1)}actI=null;localStorage.removeItem(_CRASH_VLAKA_KEY);
  return {los,log:log.join(' '),ac:Math.round(ac0),od:Math.round(100*uk/Math.max(1,ist))}}}"""
async def niz(p, nacin, losih, od, do, sjeme=range(1, 17)):
    b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['LS'])
    await page.set_viewport_size({'width': 390, 'height': 800}); await page.evaluate(g['PRIPREMA']); await page.evaluate(JS)
    r = [await page.evaluate(f"__e2e({s},'{nacin}')") for s in sjeme]
    assert not any(x.get('err') for x in r), r
    lose = [(i + 1, x['los'][:3], x['log'][:200]) for i, x in enumerate(r) if x['los']]; duz = sorted(x['od'] for x in r)
    assert len(lose) <= losih and od <= duz[8] <= do, (nacin, duz, lose)
    if nacin == 'f': assert duz[0] >= 88, duz
    if nacin == 'x': assert duz[0] >= 95 and duz[-1] <= 108, duz
    assert not err, err
    await b.close()
async def main():
    async with async_playwright() as p:
        await asyncio.gather(niz(p, 'x', 0, 98, 105), niz(p, 'W', 1, 95, 106), niz(p, 'o', 1, 92, 106))
        await asyncio.gather(niz(p, 'jkz', 0, 94, 108), niz(p, 'f', 0, 97, 105, range(203, 219)))   # f = zaleđena pozicija dok se hoda (prije: do 11 % vlake)
        print('snimanje-uredjaj-670 OK')
if __name__ != 'x': asyncio.run(main())
