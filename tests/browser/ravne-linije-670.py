"""Ravne linije kojima se nije hodalo (v6.7.0): nasumičan hod uz loš početak, skokove GPS-a, prekide, ugašen ekran, pauze i krakove.
Prije: loš početak 30 od 40, skokovi 23 od 40 snimaka sa ravnom linijom. Snimanje vlake počinje tek uz smiren signal."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
g = {'__file__': str(Path(__file__).with_name('miruje-nastavi-649.py')), '__name__': 'x'}
exec(Path(g['__file__']).read_text(encoding='utf8').split('\nasync def main')[0], g); U = g['U']
JS = r"""()=>{const MY=111139,MX=79080;
 // krivudav stvaran hod; GPS: AR šum + (po načinu) loš početak, skokovi, rupe, ugašen ekran, pauze, krakovi
 window.__nas=async(seed,N)=>{let q=seed*7919+13;const u=()=>{q=(q*16807)%2147483647;return q/2147483647},n=()=>u()+u()+u()-1.5,ceka=ms=>new Promise(r=>setTimeout(r,ms));
  const D0=_dlgActions;_dlgActions=async()=>0;const v=__nova();if(N.includes('p')||N.includes('G'))_vlSig={od:Date.now(),t0:0};
  let t=Date.now()-5400e3,x=0,y=0,a=u()*6.28,ex=0,ey=0,put=[],bg=false,sk=null,rupa=0,ac0=4+u()*(N.includes('g')?14:6),log=[],poc=N.includes('p')?[(u()-.5)*160,(u()-.5)*160]:[0,0],pz=0,krak=0;
  const fix=()=>{const ac=Math.max(3,ac0*(.7+u()*.6));ex=ex*.97+n()*ac*.24;ey=ey*.97+n()*ac*.24;let X=x+ex+poc[0],Y=y+ey+poc[1];poc=poc.map(p=>p*(N.includes('n')?.985:.8));
   if(sk){X+=sk.x;Y+=sk.y;if(--sk.n<=0)sk=null}
   if(rupa>0){rupa--;return}
   const la=44.9+Y/MY,lo=16.13+X/MX;if(!N.includes('b')||!bg)__senzor(!stoji);lastP={la,lo,ac};_lastGpsFixTime=Date.now();if(!_vlSig)_vlSigDodaj(la,lo,ac,t);if(bg&&recPaused)return;_vlakaProcessGpsPoint(la,lo,ac,300,null,t,bg)};
  let stoji=N.includes('q')?9999:0;const T=500+Math.floor(u()*500);
  for(let k=0;k<T&&recOn;k++){t+=1000;if(stoji>5000&&!_vlSig)stoji=0;if(stoji>0)stoji--;else if(u()<.004)stoji=20+u()*60|0;
   if(!stoji){a+=n()*.12;x+=.9*Math.cos(a);y+=.9*Math.sin(a)}put.push([x,y]);
   if(N.includes('s')&&!sk&&u()<.012){const d=15+u()*70,b=u()*6.28;sk={x:d*Math.cos(b),y:d*Math.sin(b),n:1+u()*u()*40|0};log.push(k+':skok'+Math.round(d)+'m/'+sk.n+'s')}
   if(N.includes('r')&&!rupa&&u()<.004){rupa=8+u()*70|0;log.push(k+':rupa'+rupa)}
   if(N.includes('b')&&u()<.01){bg=!bg;log.push(k+':ekran'+(bg?'-':'+'))}
   if(N.includes('k')&&!bg&&!recPaused&&u()<.004&&vlake[actI].pts.length>4&&krak<4){krak++;log.push(k+':krak');noviKrakStrana(u()<.5?'L':'D')}
   if(N.includes('z')&&!bg&&u()<.004){log.push(k+':pauza');await toggleRecPause();await ceka(1)}
   if(k%60===59&&recPaused&&!bg){log.push(k+':nastavi');await toggleRecPause();await ceka(1)}
   fix()}
  if(recOn)stopRec();_dlgActions=D0;
  const dl=(X,Y)=>{let b=1e9;for(let i=1;i<put.length;i++){const p=put[i-1],dx=put[i][0]-p[0],dy=put[i][1]-p[1],L=dx*dx+dy*dy,w=L?Math.max(0,Math.min(1,((X-p[0])*dx+(Y-p[1])*dy)/L)):0;const d=Math.hypot(p[0]+w*dx-X,p[1]+w*dy-Y);if(d<b)b=d}return b};
  let los=[];for(const z of vlake.filter(z=>z.nm===v.nm||z.nm.startsWith(v.nm+'.'))){const P=z.pts.map(p=>[(p.lo-16.13)*MX,(p.la-44.9)*MY]);for(let i=1;i<P.length;i++){const L=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);let m=0;for(let s=0;s<=L;s+=3){const f=s/L||0;m=Math.max(m,dl(P[i-1][0]+f*(P[i][0]-P[i-1][0]),P[i-1][1]+f*(P[i][1]-P[i-1][1])))}if(m>Math.max(20,2.2*ac0))los.push([z.nm.slice(v.nm.length)||'V',i,Math.round(L),Math.round(m),z.pts[i].gap?'gap':'',Math.round((z.pts[i].t||0)-(t/1000-T))])}}
  return {los,log:log.slice(0,40).join(' '),ac:Math.round(ac0),T}}}"""
async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['g']['LS'])
        await page.set_viewport_size({'width': 360, 'height': 740})
        await page.evaluate(g['g']['PRIPREMA']); await page.evaluate(g['JS']); await page.evaluate(JS)
        # p = loš početak, s = skokovi, r = prekidi, b = ugašen ekran, z = pauze, k = krakovi
        for nacin, naj in (('p', 0), ('s', 1), ('rbzk', 0), ('psrbzk', 4)):
            lose = []
            for s in range(1, 26):
                r = await page.evaluate(f"__nas({s},'{nacin}')")
                if r['los']: lose.append((s, r['los'][:3]))
            assert len(lose) <= naj, (nacin, lose)
        # Snimi uz nesmiren GPS: čeka i to piše; miran GPS kreće odmah; „Počni ipak" tek poslije 20 s
        NOVA = "const nv=(nm)=>{if(recOn)stopRec();vlake.push({nm,br:+nm.slice(1),kr:0,color:'#f97316',pts:[],projektId:'p1',sbId:null,wpts:[],extraLabels:[],poly:L.polyline([],{pane:'vlakeLines',renderer:_vlakeRenderer}).addTo(map)});actI=vlake.length-1;return vlake[actI]};"
        r = await page.evaluate("()=>{" + NOVA + """switchTab('karta');_kret.dobar=0;_vlSigFix.length=0;const v=nv('T907');togRec();const T=Date.now(),e=()=>document.getElementById('vl-sig'),f=(ac,i,d=0)=>_vlakaProcessGpsPoint(44.9+d/111139,16.1,ac,300,0,T+i*1000);
          for(let i=0;i<8;i++)f(30,i,i*9);const q=e().getBoundingClientRect(),o=[recOn,!!_vlSig,v.pts.length,e().lastChild.hidden,document.getElementById('rec-banner').classList.contains('ceka-gps'),q.left>=50&&q.right<=innerWidth-46&&q.height<=70];
          _vlSig.od-=21000;f(18,9);o.push(!e().lastChild.hidden);for(let i=10;i<19;i++)f(6,i);o.push(!!_vlSig,v.pts.length,!!e());stopRec();
          _vlSigFix.length=0;for(let i=0;i<8;i++)_vlSigDodaj(44.9,16.1,6,Date.now()-8000+i*1000);nv('T908');togRec();o.push(!!_vlSig);
          stopRec();_vlSigFix.length=0;nv('T909');togRec();_vlSig.od-=21000;_vlakaProcessGpsPoint(44.9,16.1,14,300,0,Date.now());e().lastChild.click();o.push(!!_vlSig,recOn);stopRec();o.push(!!e());return o}""")
        assert r == [True, True, 0, True, True, True, True, False, 1, False, False, False, True, False], r
        # v7.0.6: uz ±5 m snimanje kreće odmah (dvije pozicije koje se slažu), a ne poslije 8 fikseva
        r = await page.evaluate("()=>{" + NOVA + """_kret.dobar=0;const o=[],poc=(nm,niz)=>{_vlSigFix.length=0;const v=nv(nm);togRec();const T=Date.now();let k=-1;niz.forEach(([ac,d],i)=>{_vlakaProcessGpsPoint(44.9+d/111139,16.1,ac,300,0,T+i*1000);if(k<0&&!_vlSig)k=i+1});stopRec();return k};
          o.push(poc('T921',[[5,0],[5,0]]),poc('T922',[[14,30],[9,12],[5.4,1],[4.8,0]]),poc('T923',[[5,0],[5,40],[5,41]]),poc('T924',[[7,0],[7,0],[7,0],[7,0]]));return o}""")
        assert r == [2, 4, 3, -1], r
        assert not err, err
        await b.close(); print('ravne-linije-670 OK')
asyncio.run(main())
