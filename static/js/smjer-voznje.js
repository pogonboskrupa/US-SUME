/* Smjer vožnje: koliko površine odjela traktor izvlači UZ stranu (uzbrdo ka putu), a koliko NIZ stranu.
   Čista logika (bez DOM-a i karte): prima poligon, linije kamionskog puta i funkciju visine. */
(function(root){
 'use strict';
 const KLASE=['','uspon','pad','ravno'];
 const M_LAT=110540;
 function ravnine(geometry){
  const polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
  const rings=[];for(const p of polys)for(const r of p)rings.push(r);return rings;
 }
 // Linije puta se sijeku na tačke svakih ~10 m, i to samo unutar okvira odjela uvećanog za `margina` m.
 function zgusni(roads,lat0,lng0,kx,box,margina,maxTacaka){
  let ukupno=0;for(const l of roads)for(let i=1;i<l.length;i++)ukupno+=Math.hypot((l[i][1]-l[i-1][1])*kx,(l[i][0]-l[i-1][0])*M_LAT);
  const korak=Math.max(10,ukupno/maxTacaka),out=[];
  const unutra=(x,y)=>x>=box.x0-margina&&x<=box.x1+margina&&y>=box.y0-margina&&y<=box.y1+margina;
  for(const l of roads){
   for(let i=0;i<l.length;i++){
    const a=l[i],ax=(a[1]-lng0)*kx,ay=(a[0]-lat0)*M_LAT;
    if(i===0){if(unutra(ax,ay))out.push({x:ax,y:ay,lat:a[0],lng:a[1]});continue;}
    const p=l[i-1],px=(p[1]-lng0)*kx,py=(p[0]-lat0)*M_LAT,d=Math.hypot(ax-px,ay-py),n=Math.max(1,Math.ceil(d/korak));
    for(let k=1;k<=n;k++){const t=k/n,x=px+(ax-px)*t,y=py+(ay-py)*t;if(unutra(x,y))out.push({x,y,lat:p[0]+(a[0]-p[0])*t,lng:p[1]+(a[1]-p[1])*t});}
   }
  }
  return out;
 }
 // Samo dijelovi puteva u okolini odjela: fajl puteva pokriva cijelu šumariju, a ostatak ne utiče na
 // rezultat, samo prorjeđuje tačke puta i usporava crtanje karte.
 function izrezi(roads,geometry,margina=1500){
  let a=90,b=-90,c=180,d=-180;for(const r of ravnine(geometry))for(const p of r){a=Math.min(a,p[1]);b=Math.max(b,p[1]);c=Math.min(c,p[0]);d=Math.max(d,p[0]);}
  const dy=margina/M_LAT,dx=margina/(111320*Math.cos((a+b)/2*Math.PI/180));a-=dy;b+=dy;c-=dx;d+=dx;
  const out=[];
  for(const l of roads||[]){let dio=null;
   for(let i=1;i<l.length;i++){const p=l[i-1],q=l[i];
    if(Math.max(p[0],q[0])<a||Math.min(p[0],q[0])>b||Math.max(p[1],q[1])<c||Math.min(p[1],q[1])>d){dio=null;continue;}
    if(!dio)out.push(dio=[p]);dio.push(q);}}
  return out;
 }
 function izracunaj(opt){
  const {geometry,roads,elev}=opt,maxCells=opt.maxCells||20000,padDoPct=opt.padDoPct??5,daleko=opt.daleko||500,margina=opt.margina||1500;
  const rings=ravnine(geometry);if(!rings.length)return {error:'Odjel nema poligon.'};
  let minLat=90,maxLat=-90,minLng=180,maxLng=-180;
  for(const r of rings)for(const p of r){if(p[1]<minLat)minLat=p[1];if(p[1]>maxLat)maxLat=p[1];if(p[0]<minLng)minLng=p[0];if(p[0]>maxLng)maxLng=p[0];}
  const lat0=(minLat+maxLat)/2,kx=111320*Math.cos(lat0*Math.PI/180),lng0=minLng,latB=minLat;
  const W=(maxLng-minLng)*kx,H=(maxLat-minLat)*M_LAT;
  if(!(W>0&&H>0))return {error:'Poligon je premali.'};
  const s=Math.max(15,Math.sqrt(W*H/maxCells)),cols=Math.max(1,Math.ceil(W/s)),rows=Math.max(1,Math.ceil(H/s));
  const lin=(roads||[]).filter(l=>l&&l.length>1);
  if(!lin.length)return {error:'Nema linija kamionskog puta. Izaberi fajl ili nacrtaj put.'};
  const box={x0:0,y0:0,x1:W,y1:H};
  const pts=zgusni(lin,latB,lng0,kx,box,margina,40000);
  // visine tačaka puta; tačke bez visine se ne koriste
  const rp=[];for(const p of pts){const h=elev(p.lat,p.lng);if(h!=null&&Number.isFinite(h)){p.h=h;rp.push(p);}}
  if(!rp.length)return {error:'Kamionski put je van područja sa DEM podacima ili je predaleko od odjela.',bezPuta:true};
  const B=100,bk=new Map(),kljuc=(i,j)=>i*100003+j;
  for(const p of rp){const i=Math.floor(p.x/B),j=Math.floor(p.y/B),k=kljuc(i,j);let a=bk.get(k);if(!a)bk.set(k,a=[]);a.push(p);}
  const rmax=Math.ceil(margina/B)+1;
  function najblizi(x,y){
   const bi=Math.floor(x/B),bj=Math.floor(y/B);let best=null,bd=Infinity;
   for(let r=0;r<=rmax;r++){
    // Samo rub kvadrata r (unutrašnjost je pregledana u ranijim koracima): put na 1–1,5 km od
    // odjela je inače tražio hiljade praznih polja po ćeliji i blokirao ekran.
    for(let i=bi-r;i<=bi+r;i++)for(let j=bj-r,st=i===bi-r||i===bi+r?1:Math.max(1,2*r);j<=bj+r;j+=st){
     const a=bk.get(kljuc(i,j));if(!a)continue;
     for(const p of a){const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;best=p;}}
    }
    if(best&&bd<=r*B)break;
   }
   return best?{p:best,d:bd}:null;
  }
  // Rubovi prstenova u lokalnim metrima (za skeniranje po redovima, even-odd pravilo)
  const rub=[];for(const r of rings)for(let i=1;i<r.length;i++){
   const ax=(r[i-1][0]-lng0)*kx,ay=(r[i-1][1]-latB)*M_LAT,bx=(r[i][0]-lng0)*kx,by=(r[i][1]-latB)*M_LAT;
   if(ay!==by)rub.push(ay<by?[ax,ay,bx,by]:[bx,by,ax,ay]);
  }
  const cls=new Uint8Array(cols*rows),br={uspon:0,pad:0,ravno:0};
  const zbir={uspon:0,pad:0,ravno:0};let bezVisine=0,ukupnoCelija=0,dSum=0,dN=0,dalekoN=0,bezPuta=0;
  for(let j=0;j<rows;j++){
   const y=(j+.5)*s,xs=[];
   for(const e of rub)if(y>=e[1]&&y<e[3])xs.push(e[0]+(y-e[1])*(e[2]-e[0])/(e[3]-e[1]));
   xs.sort((a,b)=>a-b);
   for(let q=0;q+1<xs.length;q+=2){
    const i0=Math.max(0,Math.ceil(xs[q]/s-.5)),i1=Math.min(cols-1,Math.floor(xs[q+1]/s-.5));
    for(let i=i0;i<=i1;i++){
     ukupnoCelija++;
     const x=(i+.5)*s,lat=latB+y/M_LAT,lng=lng0+x/kx,h=elev(lat,lng);
     if(h==null||!Number.isFinite(h)){bezVisine++;continue;}
     const n=najblizi(x,y);
     if(!n){bezPuta++;continue;}
     const d=Math.max(n.d,s/2),dz=n.p.h-h,g=dz/d;
     dSum+=n.d;dN++;if(n.d>daleko)dalekoN++;
     const k=g*100>padDoPct?'uspon':'pad';
     br[k]++;zbir[k]+=Math.abs(g)*100;
     cls[j*cols+i]=k==='uspon'?1:k==='pad'?2:3;
    }
   }
  }
  if(!dN)return {error:'Nijedan dio odjela nema DEM visine uz kamionski put.',bezVisine};
  const ha=n=>n*s*s/10000,pct=n=>n/dN*100;
  const klasa=k=>({n:br[k],percent:pct(br[k]),ha:ha(br[k]),prosjekNagib:br[k]?zbir[k]/br[k]:0});
  return {
   ok:true,s,cols,rows,uspon:klasa('uspon'),pad:klasa('pad'),ravno:klasa('ravno'),
   ukupnoHa:ha(dN),prosjekUdaljenost:dSum/dN,dalekoPercent:dalekoN/dN*100,daleko,
   bezVisinePercent:ukupnoCelija?(bezVisine+bezPuta)/ukupnoCelija*100:0,
   grid:{cols,rows,s,minLat:latB,maxLat:latB+rows*s/M_LAT,minLng:lng0,maxLng:lng0+cols*s/kx,cls},
   tacakaPuta:rp.length
  };
 }
 const api={izracunaj,izrezi,KLASE};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.SmjerVoznje=api;
})(typeof window!=='undefined'?window:globalThis);
