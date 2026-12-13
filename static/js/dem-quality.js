/* Obrada DEM-a. Interpolacija ne povećava rezoluciju izvornog modela. */
(function(root){
  'use strict';
  const valid=v=>Number.isFinite(v)&&v>-12000&&v<10000;
  function blend(values,weights){
    let sum=0,total=0;
    for(let i=0;i<values.length;i++)if(weights[i]>1e-12){
      if(!valid(values[i]))return NaN;
      sum+=values[i]*weights[i];total+=weights[i];
    }
    return total?sum/total:NaN;
  }
  function bilinear(data,width,height,x,y){
    if(!width||!height||!Number.isFinite(x)||!Number.isFinite(y))return NaN;
    x=Math.max(0,Math.min(width-1,x));y=Math.max(0,Math.min(height-1,y));
    const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1),dx=x-x0,dy=y-y0;
    return blend([data[y0*width+x0],data[y0*width+x1],data[y1*width+x0],data[y1*width+x1]],[(1-dx)*(1-dy),dx*(1-dy),(1-dx)*dy,dx*dy]);
  }
  function tileSample(tiles,fx,fy){
    const x=fx*256-.5,y=fy*256-.5,x0=Math.floor(x),y0=Math.floor(y),dx=x-x0,dy=y-y0;
    const at=(px,py)=>{const tx=Math.floor(px/256),ty=Math.floor(py/256),tile=tiles.get(tx+':'+ty);return tile?tile[(py-ty*256)*256+px-tx*256]:NaN;};
    return blend([at(x0,y0),at(x0+1,y0),at(x0,y0+1),at(x0+1,y0+1)],[(1-dx)*(1-dy),dx*(1-dy),(1-dx)*dy,dx*dy]);
  }
  function gradient(elev,px,py,metres){
    if(!valid(elev[py*256+px])||!Number.isFinite(metres)||metres<=0)return {percent:NaN,bearing:NaN};
    // Hornov 3×3 kernel (v5.5.5), razmak do susjeda najmanje ~30 m; z14 je interpoliran DEM.
    const r=Math.max(1,Math.min(32,Math.round(30/metres)));
    const g=hornAt(elev,256,256,px,py,r,metres);
    if(!g)return {percent:NaN,bearing:NaN};
    return {percent:Math.hypot(g[0],g[1])*100,bearing:(Math.atan2(-g[0],g[1])*180/Math.PI+360)%360};
  }
  // Izglađivanje visina prosjekom u kutiji (2k+1)² piksela, samo valjane vrijednosti (integralna slika).
  // DEM (~30 m) mjeri vrh krošanja i ima šum od par metara po ćeliji; razlika na ~30 m to pretvara u lažnih
  // 40–50 %+ nagiba. Izvještaj odjela isto rješava kutijom ~150 m (department-report-worker SMOOTH_M=75).
  // Na rubu pločice kutija je skraćena (prosjek onoga što postoji).
  function smooth(elev,k){
    const W=256,N=W+1,S=new Float64Array(N*N),C=new Uint32Array(N*N),out=new Float32Array(W*W);
    for(let y=0;y<W;y++){let rs=0,rc=0;for(let x=0;x<W;x++){const v=elev[y*W+x];if(valid(v)){rs+=v;rc++;}const i=(y+1)*N+x+1;S[i]=S[i-N]+rs;C[i]=C[i-N]+rc;}}
    for(let y=0;y<W;y++){const y0=Math.max(0,y-k),y1=Math.min(W,y+k+1);for(let x=0;x<W;x++){
      if(!valid(elev[y*W+x])){out[y*W+x]=NaN;continue;}
      const x0=Math.max(0,x-k),x1=Math.min(W,x+k+1),a=y1*N+x1,b=y0*N+x1,c=y1*N+x0,d=y0*N+x0,n=C[a]-C[b]-C[c]+C[d];
      out[y*W+x]=n?(S[a]-S[b]-S[c]+S[d])/n:NaN;}}
    return out;
  }

  // Gaussovo izglađivanje (separabilno, poluprečnik 3σ), samo valjane vrijednosti; na rubu se kernel
  // renormalizuje na ono što postoji. σ je u PIKSELIMA. Za razliku od kutije nema oštrog praga, pa kratku
  // strminu ne "razmazuje" preko cijele kutije, a šum od jedne ćelije i dalje gasi.
  function gaussSmooth(elev,sigma,w,h){
    w=w||256;h=h||w;
    if(!(sigma>0.05))return elev;
    const R=Math.max(1,Math.ceil(sigma*3)),ker=new Float64Array(2*R+1);
    for(let i=-R;i<=R;i++)ker[i+R]=Math.exp(-i*i/(2*sigma*sigma));
    const tmp=new Float32Array(w*h),out=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const v=elev[y*w+x];if(!valid(v)){tmp[y*w+x]=NaN;continue;}
      let s=0,c=0;for(let i=-R;i<=R;i++){const xx=x+i;if(xx<0||xx>=w)continue;const u=elev[y*w+xx];if(valid(u)){s+=ker[i+R]*u;c+=ker[i+R];}}
      tmp[y*w+x]=c?s/c:NaN;}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!valid(elev[y*w+x])){out[y*w+x]=NaN;continue;}
      let s=0,c=0;for(let i=-R;i<=R;i++){const yy=y+i;if(yy<0||yy>=h)continue;const u=tmp[yy*w+x];if(valid(u)){s+=ker[i+R]*u;c+=ker[i+R];}}
      out[y*w+x]=c?s/c:NaN;}
    return out;
  }

  // Procjena šuma DEM-a iz samih podataka (m): visokofrekventni ostatak = visina minus prosjek četiri susjeda
  // na razmaku ~30 m (razmak čvorova izvornog DEM-a), robusno preko MAD-a (ne boje ga prave strmine).
  // Za nezavisan šum σ po čvoru ostatak ima std σ·√1,25, a bez šuma ostaje samo zakrivljenost terena.
  function noiseEstimate(elev,metres,w,h){
    w=w||256;h=h||w;
    const d=Math.max(1,Math.round(30/metres)),res=[];
    for(let y=d;y<h-d;y+=2)for(let x=d;x<w-d;x+=2){
      const c=elev[y*w+x],a=elev[y*w+x-d],b=elev[y*w+x+d],u=elev[(y-d)*w+x],v=elev[(y+d)*w+x];
      if(valid(c)&&valid(a)&&valid(b)&&valid(u)&&valid(v))res.push(c-(a+b+u+v)/4);
    }
    if(res.length<50)return 0;
    res.sort((p,q)=>p-q);const med=res[res.length>>1],dev=res.map(r=>Math.abs(r-med)).sort((p,q)=>p-q);
    return 1.4826*dev[dev.length>>1]/Math.sqrt(1.25);
  }

  // σ izglađivanja (m) prema procijenjenom šumu: što je DEM "grublji", to jače izglađivanje. Granice su
  // namjerno uske (12–32 m): ispod 12 m šum prolazi u nagib, iznad ~32 m se gube stvarne strmine
  // (izmjereno na sintetičkom DEM-u sa poznatom istinom, tests/perf/nagib-referenca.cjs).
  const SIGMA_MIN=12,SIGMA_MAX=32;
  function sigmaFromNoise(est){return Math.max(SIGMA_MIN,Math.min(SIGMA_MAX,11+8*(Number.isFinite(est)?est:0)));}
  // Horn 3×3 nad rasterom: [dz/dx istok, dz/dy jug] u m/m. Na rubu rastera susjedi se stežu (razmak se računa stvarni).
  function hornAt(e,w,h,x,y,r,metres){
    const xa=Math.max(0,x-r),xb=Math.min(w-1,x+r),ya=Math.max(0,y-r),yb=Math.min(h-1,y+r);
    if(xb===xa||yb===ya)return null;
    const g=(xx,yy)=>e[yy*w+xx];
    const rows=[ya,y,yb],cols=[xa,x,xb],wt=[1,2,1];
    let sx=0,sy=0;
    for(let i=0;i<3;i++){
      const a=g(xa,rows[i]),b=g(xb,rows[i]),c=g(cols[i],ya),d=g(cols[i],yb);
      if(!valid(a)||!valid(b)||!valid(c)||!valid(d))return null;
      sx+=wt[i]*(b-a);sy+=wt[i]*(d-c);
    }
    return [sx/(4*(xb-xa)*metres),sy/(4*(yb-ya)*metres)];
  }
  // Jedan izračun nagiba za SVE (karta Nagib/Ekspozicija, izvještaj odjela, mjerenje): Gaussovo izglađivanje
  // sa σ prema šumu + Hornov kernel na razmaku ~30 m. opts.sigmaM prisiljava σ (m), opts.stepM razmak kernela.
  function slopeField(elev,metres,opts){
    opts=opts||{};const w=opts.w||256,h=opts.h||w;
    const noise=noiseEstimate(elev,metres,w,h),sigmaM=opts.sigmaM!=null?opts.sigmaM:sigmaFromNoise(noise);
    const sm=gaussSmooth(elev,sigmaM/metres,w,h),r=Math.max(1,Math.min(32,Math.round((opts.stepM||30)/metres)));
    const percent=new Float32Array(w*h).fill(NaN),bearing=new Float32Array(w*h).fill(NaN);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!valid(elev[y*w+x]))continue;
      const g=hornAt(sm,w,h,x,y,r,metres);if(!g)continue;
      percent[y*w+x]=Math.hypot(g[0],g[1])*100;bearing[y*w+x]=(Math.atan2(-g[0],g[1])*180/Math.PI+360)%360;
    }
    return {percent,bearing,sigmaM,noise};
  }
  // Izglađivanje za nagib/ekspoziciju: Gauss čiji σ prati procijenjeni šum pločice (v5.5.5).
  function smoothAuto(elev,metres,w,h){w=w||256;h=h||w;const n=noiseEstimate(elev,metres,w,h);return gaussSmooth(elev,sigmaFromNoise(n)/metres,w,h);}
  function slopeGrid(elev,metres,opts){return slopeField(elev,metres,opts).percent;}
  const SMOOTH_M=75;
  function smoothFor(elev,metres){return smooth(elev,Math.max(1,Math.min(40,Math.round(SMOOTH_M/metres))));}
  root.DemQuality={valid,blend,bilinear,tileSample,gradient,smooth,gaussSmooth,noiseEstimate,sigmaFromNoise,hornAt,slopeField,slopeGrid,smoothFor,smoothAuto,SMOOTH_M};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.DemQuality;
})(typeof window!=='undefined'?window:globalThis);
