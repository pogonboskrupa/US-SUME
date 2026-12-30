"""v7.1.4: vlaka je vijugava, bez naglih skretanja, i ne luta od mjesta stajanja (zahtjev i crtež projektanta, 30.12.).
Vijugava trasa od 400 m, pet stajanja, GPS koji polako luta: ugašen ekran (bez senzora) i upaljen telefon u ruci (sen).
Prije: uz ±6 m do 4 oštra loma po vlaci, a uz ±13 m i duga stajanja u 6 od 12 vlaka propao je ostatak (NE SNIMA)."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
P = Path(__file__).with_name('vlaka-snimanje-615.py'); g = {'__file__': str(P), '__name__': 'x'}
exec(P.read_text(encoding='utf8').split('async def main')[0], g); U = g['U']
JS=r"""()=>{
 const f=44.9*Math.PI/180,e2=.00669437999,w=Math.sqrt(1-e2*Math.sin(f)**2),MY=6378137*(1-e2)/w**3*Math.PI/180,MX=6378137/w*Math.cos(f)*Math.PI/180;
 const put=[];{let x=0,y=0;for(let s=0;s<=400;s++){put.push([x,y]);const a=.9*Math.sin(s/38)+.5*Math.sin(s/90+1);x+=Math.sin(a);y+=Math.cos(a)}}
 window.__v=(ac,seed,staj,kr,sen)=>{const DN=Date.now;let sat=DN()-7200e3;if(sen)Date.now=()=>sat;const v=__nova();if(sen){_kret.on=true;Object.assign(_kret,{zad:0,n:0,s:0,s2:0,dobar:0,akt:0,zadAkt:sat});}
  let bx=0,by=0,sm=0;const mrd=(h,u)=>{if(!sen)return;const A=h?1.5:u<sen?.9:.15;for(let k=0;k<10;k++){sat+=100;_kretDogadjaj({accelerationIncludingGravity:{x:0,y:0,z:9.81+A*(k%2?1:-1)*(1+.1*k)}})}};const stoje=[];let r=seed*7919+1,ex=0,ey=0,t=DN()-7200e3;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5},n=()=>rn()+rn()+rn();
  let s=0,cek=0;const st=staj?[60,130,200,270,340]:[],bio={};
  while(s<=399){t+=1000;let hod=1;if(cek>0){cek--;hod=0;if(sen){bx+=Math.cos(sm)*.35;by+=Math.sin(sm)*.35;const m=Math.hypot(bx,by);if(m>1.4*ac){bx*=1.4*ac/m;by*=1.4*ac/m}}}else{const k=st.find(q=>s>=q&&!bio[q]);if(k){bio[k]=1;cek=staj;sm=(rn()+.5)*6.28;stoje.push([put[k],t/1000,t/1000+staj+3]);hod=0}else{s+=.8;bx*=.9;by*=.9}}
   mrd(hod,rn()+.5);
   const i=Math.min(399,Math.floor(s)),u=s-i,a=put[i],b=put[i+1];ex=ex*.97+n()*ac*.24;ey=ey*.97+n()*ac*.24;
   _vlakaProcessGpsPoint(44.9+(a[1]+(b[1]-a[1])*u+ey+by)/MY,16.13+(a[0]+(b[0]-a[0])*u+ex+bx)/MX,ac,400,null,t)}
  for(let k=0;k<(kr||0);k++){t+=1000;ex=ex*.97+n()*ac*.24;ey=ey*.97+n()*ac*.24;const b=put[399];_vlakaProcessGpsPoint(44.9+(b[1]+ey)/MY,16.13+(b[0]+ex)/MX,ac,400,null,t)}
  const sir=v.pts.slice();if(sen)_kret.on=false;stopRec();Date.now=DN;const tokom=stoje.map(([p,a,b])=>Math.max(0,...sir.filter(q=>q.t>a&&q.t<=b).map(q=>Math.hypot((q.lo-16.13)*MX-p[0],(q.la-44.9)*MY-p[1]))));const q=v.pts.map(p=>[(p.lo-16.13)*MX,(p.la-44.9)*MY]);
  let ost=0,naj=0,max=0;for(let i=1;i<q.length-1;i++){const A=Math.atan2(q[i][1]-q[i-1][1],q[i][0]-q[i-1][0]),B=Math.atan2(q[i+1][1]-q[i][1],q[i+1][0]-q[i][0]);let d=Math.abs(A-B)*180/Math.PI;if(d>180)d=360-d;if(d>60)ost++;naj=Math.max(naj,d)}
  for(const p of q){let m=1e9;for(const z of put)m=Math.min(m,Math.hypot(p[0]-z[0],p[1]-z[1]));max=Math.max(max,m)}
  return {tokom:Math.max(0,...tokom),n:q.length,ost,naj:Math.round(naj),max,len:100*(calcL(v.pts)/400-1),q}};window.__put=put}"""
async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['LS'])
        await page.evaluate(g['PRIPREMA']); await page.evaluate(JS)
        for ac, staj in ((4, 120), (6, 0), (6, 120), (9, 30), (13, 120)):
            x = [await page.evaluate(f"(()=>{{const r=__v({ac},{s},{staj},{staj});delete r.q;return r}})()") for s in range(1, 13)]
            # Uz ±13 m, ugašen ekran i 10 min stajanja GPS u 1–2 vlake odluta preko 30 m od njenog kraja: tu se po pravilu
            # ne spaja ravnom linijom, a hod se na kraju ponudi kao krak.
            if ac == 13: x = sorted(x, key=lambda a: a['len'])[2:]
            assert sum(a['ost'] for a in x) <= 4 and sum(abs(a['len']) for a in x) / len(x) <= 5 and min(a['len'] for a in x) > -8, (ac, staj, x)
        for ac, sen in ((4, .25), (6, .01), (6, .5), (9, .25)):
            x = [await page.evaluate(f"(()=>{{const r=__v({ac},{s},60,0,{sen});delete r.q;return r}})()") for s in range(1, 13)]
            assert sum(a['ost'] for a in x) <= 4 and sum(a['max'] for a in x) / 12 <= 3.5 + .75 * ac and max(abs(a['len']) for a in x) <= 6, (ac, sen, x)
        # Spoj kraka ostaje na vlaci i kad se stajanje prije njega sažme
        r = await page.evaluate("""()=>{const v=__nova(),P=(x,y,t)=>({la:44.9+y/111320,lo:16.13+x/78850,ac:6,t});stopRec();vlake.push(v);const i=vlake.length-1;
          v.pts=[P(0,0,0),P(1,8,9),P(0,16,18),P(4,20,30),P(-3,18,42),P(2,21,60),P(0,30,72),P(3,40,84),P(8,48,96),P(9,58,108),P(8,68,120)];
          const k={nm:v.nm+'.1',br:v.br,kr:1,pts:[{...v.pts[7]},P(30,45,140)],projektId:'p1',junctionOnParent:7};vlake.push(k);const m=v.pts[7];
          _vlSimplifySesija(i,0);return [v.pts[k.junctionOnParent]===m,v.pts.some(p=>'_i' in p||'_zast' in p),v.pts.length,v.pts[0].la,v.pts.at(-1).t]}""")
        assert r[0] and not r[1] and r[2] < 11 and r[3] == 44.9 and r[4] == 120, r
        # Prva tačka pala dok je GPS odlutao: vlaka počinje od druge, bez prave linije na početku
        r = await page.evaluate("""()=>{const v=__nova(),t=Date.now()-600e3,F=(x,y,s)=>_vlakaProcessGpsPoint(44.9+y/111320,16.13+x/78850,5,400,null,t+s*1000);
          for(let s=0;s<3;s++)F(44,0,s);for(let s=28;s<90;s++)F(0,(s-28)*.8,s);stopRec();let m=0;for(let i=1;i<v.pts.length;i++)m=Math.max(m,Math.abs(v.pts[i].lo-v.pts[i-1].lo)*78850);return [m,calcL(v.pts)]}""")
        assert r[0] < 5 and 40 < r[1] < 56, r
        assert not err, err
        await b.close(); print('vijugava-vlaka-714 OK')
asyncio.run(main())
