"""Tačnost mjerenja vlaka (v6.7.0), stvarni kod snimanja nad trasama poznate dužine.
Prije: uz ±14 m vlaka duža do 29 %, a u okuci 20 m uz ±8 m znao se izgubiti ostatak vlake."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
P = Path(__file__).with_name('vlaka-snimanje-615.py'); g = {'__file__': str(P), '__name__': 'x'}
exec(P.read_text(encoding='utf8').split('async def main')[0], g); U = g['U']
JS = r"""()=>{
 const f=44.9*Math.PI/180,e2=.00669437999,w=Math.sqrt(1-e2*Math.sin(f)**2),MY=6378137*(1-e2)/w**3*Math.PI/180,MX=6378137/w*Math.cos(f)*Math.PI/180;
 const okuka=D=>s=>{const R=D/2,L=60,Q=L+Math.PI*R,k=Math.floor(s/Q),u=s%Q;let x,y;if(u<L){x=u;y=0}else{const a=(u-L)/R;x=L+R*Math.sin(a);y=R-R*Math.cos(a)}return [k%2?L-x:x,k*D+y]};
 const O={ravno:s=>[s*.6,s*.8],blaga:s=>[25*Math.sin(s/60),s*.93],ok20:okuka(20),ok30:okuka(30)};
 window.__mj=(ob,ac,seed)=>{const v=__nova();let r=seed*7919+1,ex=0,ey=0,t=Date.now()-3600e3,d=0,z=null;const rn=()=>{r=(r*16807)%2147483647;return r/2147483647-.5},n=()=>rn()+rn()+rn();
  for(let k=0;k<=444;k++){t+=1000;const p=O[ob](k*.9);if(z)d+=Math.hypot(p[0]-z[0],p[1]-z[1]);z=p;ex=ex*.97+n()*ac*.24;ey=ey*.97+n()*ac*.24;_vlakaProcessGpsPoint(44.9+(p[1]+ey)/MY,16.13+(p[0]+ex)/MX,ac,400,null,t)}
  stopRec();return 100*(calcL(v.pts)/d-1)};
 window.__dst=()=>[dst(44.9,16.13,44.9+1000/MY,16.13),dst(44.9,16.13,44.9,16.13+1000/MX)]}"""
async def main():
    async with async_playwright() as p:
        b, page, err = await U.pokreni(p, {'is_admin': False, 'sumarija': 'Krupa'}, g['LS'])
        await page.evaluate(g['PRIPREMA']); await page.evaluate(JS)
        r = await page.evaluate('__dst()'); assert all(abs(x - 1000) < .1 for x in r), r
        for ob, ac, sr, naj in (('ravno', 4, 2, 4), ('blaga', 8, 3, 6), ('blaga', 14, 5, 10), ('ravno', 14, 5, 11), ('ok30', 4, 2, 5), ('ok30', 8, 3, 8), ('ok20', 4, 2, 6)):
            x = [await page.evaluate(f"__mj('{ob}',{ac},{s})") for s in range(1, 13)]
            assert abs(sum(x) / 12) <= sr and max(map(abs, x)) <= naj, (ob, ac, x)
        x = sorted([await page.evaluate(f"__mj('ok20',8,{s})") for s in range(1, 13)]); assert x[2] > -13, x   # okuka se ne gubi
        # Krak: kolegin nastavak iste vlake, dvije vlake istog broja, krak snimljen obrnuto
        r = await page.evaluate("""()=>{const P=(a,b)=>({la:44.9+a*.001,lo:16+b*.001}),T=(nm,p,x)=>Object.assign({nm,kr:/\\./.test(nm)?1:0,pts:p.map(q=>P(...q))},x||{}),m=calcL([P(0,0),P(1,0)]);
          const t1=T('T1',[[0,0],[2,0]]),t1b=T('T1',[[2,0],[5,0]]),dal=T('T1',[[0,30],[4,30]]),k=T('T1.1',[[4,0],[4,2]]),o=T('T1.2',[[1,2],[1,0]]),q=T('T1.3',[[3,30],[3,32]]),sve=[dal,t1,t1b,k,o,q];
          return [k,o,q].map(v=>+(_vlDoLagera(v,sve).uz/m).toFixed(2))}""")
        assert r == [4, 1, 3], r
        assert not err, err
        await b.close(); print('mjerenje-vlaka-670 OK')
asyncio.run(main())
