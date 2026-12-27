"""Cijeli radni dan snimanja vlaka (v6.7.1): 5 sati, puno pauza, silazak s vlake da se nađe rješenje (sa pauzom i bez nje),
odmor, krakovi, ekran uglavnom ugašen ili otvorena druga aplikacija (tada radi samo native dnevnik), GPS koji povremeno odluta ili utihne.
Traži se: nijedna linija daleko od stvarnog hoda, sav hod uz snimanje sačuvan (upisan ili ponuđen na kraju) i da se ništa ne uspori.
Više dana: python3 radni-dan-671.py <od> <do> [sati]"""
import asyncio,sys,json,re
from pathlib import Path
from playwright.async_api import async_playwright
DANI=list(range(int(sys.argv[1]),int(sys.argv[2]))) if len(sys.argv)>2 else [2,13,16,40]   # 40: „NE SNIMA“ pa bijeg GPS-a (prije 6.8.7 ravna linija 530 m)
SATI=float(sys.argv[3]) if len(sys.argv)>3 else 5
src=Path(__file__).with_name('snimanje-uredjaj-670.py');n={'__file__':str(src),'__name__':'x'}
exec(src.read_text(encoding='utf8').split('async def niz')[0],n);g,U=n['g'],n['U']
JS=r"""()=>{const MY=111139,MX=79080,DN=Date.now.bind(Date);let pom=0;Date.now=()=>DN()+pom;
 let cb=null;const G=navigator.geolocation;G.watchPosition=f=>{cb=f;return 7};G.clearWatch=()=>{cb=null};G.getCurrentPosition=()=>{};
 let J=[];window.AndroidGps={startRecording(){},stopRecording(){},updateNotification(){},setRecordingActive(){},radiUPozadini(){},hasBatteryOptExemption(){return true},readNativeBuffer(){return JSON.stringify({token:'t'+DN()+Math.random(),raw:J.map(x=>JSON.stringify(x)).join('\n')})},ackNativeBuffer(){J=[];return true}};
 window.__dan=async(seed,SATI)=>{let q=seed*6151+17;const u=()=>{q=(q*16807)%2147483647;return q/2147483647},n=()=>u()+u()+u()-1.5,mc=new MessageChannel(),ma=()=>new Promise(r=>{mc.port1.onmessage=r;mc.port2.postMessage(0)}),W=ms=>new Promise(r=>setTimeout(r,ms));
  const vid=id=>{const e=document.getElementById(id);return !!(e&&e.offsetParent)},kl=id=>{if(!vid(id))return false;document.getElementById(id).click();return true};
  let odg=null;_dlgActions=async(t,o)=>{odg=t;return o.findIndex(x=>/Vrati/.test(x.label))};
  let x=0,y=0,a=u()*6.28,ex=0,ey=0,t0=Date.now(),ekran=true,w=null,rupa=0,ac0=5+u()*4,off=[0,0];const D=[],br={},vr=[],log=[];let sek=0;const B=k=>br[k]=(br[k]||0)+1;
  const put=[];let seg=null;
  const drain=async()=>{await _drainNativeGpsBuffer();while(_drainNativeGpsBuffer._busy)await W(3)};
  const zaslon=async on=>{if(on===ekran)return;ekran=on;Object.defineProperty(document,'hidden',{value:!on,configurable:true});if(on)await drain()};
  const korak=async(hoda)=>{pom+=1000;sek++;const snima=recOn&&!recPaused&&!_vlSig;if(snima){if(!seg){seg=[];put.push(seg)}seg.push([x,y])}else seg=null;
   ex=ex*.97+n()*ac0*.24;ey=ey*.97+n()*ac0*.24;
   if(!w&&u()<1/900){const b=u()*6.28,d=20+u()*40;w={b,v:3+u()*3,d,h:3+u()*15,f:0,r:0};B('bijeg GPS-a')}
   if(w){if(!w.f){w.r+=w.v;if(w.r>=w.d)w.f=1}else if(w.f===1){if(--w.h<=0)w.f=2}else{w.r-=w.v;if(w.r<=0)w=null}}
   if(!rupa&&u()<1/1500){rupa=10+u()*50|0;B('prekid signala')}if(rupa>0){rupa--;return}
   const X=x+ex+(w?w.r*Math.cos(w.b):0),Y=y+ey+(w?w.r*Math.sin(w.b):0),ac=Math.max(3,ac0*(.7+u()*.7)),t=Date.now(),la=44.9+Y/MY,lo=16.13+X/MX;if(recOn)J.push({la,lo,ac,al:300,sp:null,t});
   if(ekran){_kret.dobar=t;_kret.zadAkt=hoda?t:Math.min(_kret.zadAkt,t);if(hoda)_kret.akt++;const p0=performance.now();if(cb)cb({timestamp:t,coords:{latitude:la,longitude:lo,accuracy:ac,altitude:300,speed:null,heading:null}});vr.push(performance.now()-p0)}
   if(sek%30===0)_crashSaveVlaka();if(sek%10===0&&ekran)_gpsNadzor();if(sek%4===0)await ma()};
  const hodaj=async(m,sirina=.12)=>{for(let i=0;i<m/.8;i++){a+=n()*sirina;x+=.8*Math.cos(a);y+=.8*Math.sin(a);await korak(true)}};
  const idi=async(X,Y,do_=3)=>{let g=0;while(Math.hypot(X-x,Y-y)>do_&&g++<2000){const b=Math.atan2(Y-y,X-x)+n()*.3;x+=.8*Math.cos(b);y+=.8*Math.sin(b);await korak(true)}};
  const stoj=async s=>{for(let i=0;i<s;i++)await korak(false)};
  switchTab('karta');
  while(sek<SATI*3600){
   if(!recOn){await zaslon(true);await hodaj(60+u()*150);if(!kl('brec')){log.push('nema Snimi');break}await W(60);let g=0;while(_vlSig&&g++<120)await korak(false);B('vlaka')}
   await zaslon(u()<.4);await hodaj(50+u()*200);
   const r=u();
   if(r<.34){B('pauza: izviđanje');await zaslon(true);const k=[x,y];kl('ab-pauza');await zaslon(u()<.5);const sa=a;await hodaj(20+u()*150,.5);await stoj(60+u()*500|0);await hodaj(u()*80,.5);
     if(u()<.35){await zaslon(true);kl('ab-pauza');await ma();if(!recPaused){B('Nastavi blizu');}else B('Nastavi daleko→vrati se')}
     if(recPaused){await idi(k[0],k[1],4);await zaslon(true);kl('ab-pauza');await ma();if(recPaused){await idi(k[0],k[1],1.5);await stoj(8);kl('ab-pauza');await ma();if(recPaused){B('NIJE nastavljeno');toggleRecPause(true)}}}a=sa}
   else if(r<.48){B('odmor sa pauzom');await zaslon(true);kl('ab-pauza');await zaslon(false);await stoj(300+u()*1200|0);await zaslon(true);kl('ab-pauza');await ma();if(recPaused){B('NIJE nastavljeno');toggleRecPause(true)}}
   else if(r<.58){B('odmor BEZ pauze');await zaslon(u()<.4);await stoj(200+u()*900|0)}
   else if(r<.68){B('silazak BEZ pauze');const k=[x,y],sa=a;a+=1.3+u();await hodaj(15+u()*50,.2);await stoj(30+u()*120|0);await idi(k[0],k[1],3);a=sa}
   else if(r<.85){B('krak');await zaslon(true);if(kl(u()<.5?'ab-krak-l':'ab-krak-d')){a+=(u()<.5?1:-1)*(.8+u()*.6);const k=[x,y];await hodaj(40+u()*130);await zaslon(true);if(kl('ab-nazad')){await ma();await idi(k[0],k[1],4);kl('ab-pauza');await ma();if(recPaused){await idi(k[0],k[1],1.5);kl('ab-pauza');await ma();if(recPaused){B('NIJE nastavljeno');toggleRecPause(true)}}}}}
   else if(r<.93){B('završena');await zaslon(true);kl('ab-pauza');await ma();if(!kl('ab-kraj'))stopRec();await W(20);{_stodaljIzletiRender();while(_vlNeup.length){br['kao krak']=(br['kao krak']||0)+1;_vlNeupKrak(0)}}document.querySelectorAll('.rs-bg,.rs-sheet').forEach(e=>e.style.display='none')}
   if(D.length<sek/3600)D.push([Math.round(sek/60),vr.splice(0).sort((a,b)=>a-b)])}
  const nud=[];const kraj=()=>{_stodaljIzletiRender();while(_vlNeup.length){nud.push(Math.round(calcL(_vlNeup[0].pts)));_vlNeupKrak(0)}};
  await zaslon(true);if(recOn){stopRec()}kraj();
  const P=put.filter(s=>s.length>1).map(s=>s.filter((_,i)=>i%3===0||i===s.length-1)),M=new Map();P.forEach(s=>{for(let i=1;i<s.length;i++){const k=Math.floor(s[i][0]/60)+','+Math.floor(s[i][1]/60);(M.get(k)||M.set(k,[]).get(k)).push([s[i-1],s[i]])}});
  const dl=(X,Y)=>{let b=1e9;const cx=Math.floor(X/60),cy=Math.floor(Y/60);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const[p,r]of M.get((cx+i)+','+(cy+j))||[]){const dx=r[0]-p[0],dy=r[1]-p[1],L=dx*dx+dy*dy,f=L?Math.max(0,Math.min(1,((X-p[0])*dx+(Y-p[1])*dy)/L)):0;b=Math.min(b,Math.hypot(p[0]+f*dx-X,p[1]+f*dy-Y))}return b};
  const los=[];let uk=0;for(const z of vlake){const Q=z.pts.map(p=>[(p.lo-16.13)*MX,(p.la-44.9)*MY]);for(let i=1;i<Q.length;i++){const L=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);uk+=L;let m=0;for(let s=0;s<=L;s+=4){const f=s/L||0;m=Math.max(m,dl(Q[i-1][0]+f*(Q[i][0]-Q[i-1][0]),Q[i-1][1]+f*(Q[i][1]-Q[i-1][1])))}if(m>32)los.push([z.nm,i,Math.round(L)+'m','odst'+Math.min(999,Math.round(m)),z.pts[i].gap?'gap':''])}}
  let ist=0;for(const s of put)for(let i=1;i<s.length;i++)ist+=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]);
  // pokrivenost: koliko stvarno snimanog puta ima vlaku do 20 m
  const V=new Map();for(const z of vlake)for(let i=1;i<z.pts.length;i++){const A=[(z.pts[i-1].lo-16.13)*MX,(z.pts[i-1].la-44.9)*MY],C=[(z.pts[i].lo-16.13)*MX,(z.pts[i].la-44.9)*MY],L=Math.hypot(C[0]-A[0],C[1]-A[1]);for(let s=0;s<=L;s+=5){const f=s/L||0,X=A[0]+f*(C[0]-A[0]),Y=A[1]+f*(C[1]-A[1]),k=Math.floor(X/20)+','+Math.floor(Y/20);(V.get(k)||V.set(k,[]).get(k)).push([X,Y])}}
  let ima=0,sve=0;const rupe=[];for(const s of put){let r0=null;for(const [X,Y] of s){sve++;let ok=false;const cx=Math.floor(X/20),cy=Math.floor(Y/20);for(let i=-1;i<2&&!ok;i++)for(let j=-1;j<2&&!ok;j++)for(const p of V.get((cx+i)+','+(cy+j))||[])if(Math.hypot(p[0]-X,p[1]-Y)<20){ok=true;break}if(ok)ima++}}
  const med=D.map(([m,v])=>m+'min:'+(v[v.length>>1]||0).toFixed(2)+'/'+(v[Math.floor(v.length*.99)]||0).toFixed(1)+'ms');
  let ls=0;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ls+=k.length+localStorage.getItem(k).length}
  return {los,br,vlaka:vlake.length,uk:Math.round(uk),ist:Math.round(ist),pokr:Math.round(100*ima/sve),sati:(sek/3600).toFixed(1),med,mem:Math.round((performance.memory?.usedJSHeapSize||0)/1e6),ls:Math.round(ls/1000),log:[...log,'ponudjeno '+nud.join(',')]}}}"""
async def dan(p,s):
    b,page,err=await U.pokreni(p,{'is_admin':False,'sumarija':'Krupa'},g['LS'])
    await page.set_viewport_size({'width':390,'height':800});await page.evaluate(g['PRIPREMA']);await page.evaluate(JS)
    r=await page.evaluate(f"__dan({s},{SATI})");await b.close();return s,r,err
async def main():
    pad=[]
    async with async_playwright() as p:
        for i in range(0,len(DANI),3):
            for s,r,err in await asyncio.gather(*[dan(p,s) for s in DANI[i:i+3]]):
                spor=[float(x) for x in re.findall(r'/([0-9.]+)ms',r['med'][-1])]
                ok=not r['los'] and r['pokr']>=97 and .85<r['uk']/r['ist']<1.2 and not err and r['ls']<400 and spor[0]<150
                print(s,'ok' if ok else 'LOSE',r['sati']+'h','vlaka',r['vlaka'],'snimljeno',r['uk'],'hod',r['ist'],'sačuvano',str(r['pokr'])+'%',r['ls'],'K',r['los'][:4],json.dumps(r['br'],ensure_ascii=False),r['med'][-1:],r['log'],err[:2])
                if not ok:pad.append((s,r['los'][:4],r['pokr'],r['uk'],r['ist'],r['med'][-1:],err[:2]))
    assert not pad,pad
    print('radni-dan-671 OK')
asyncio.run(main())
