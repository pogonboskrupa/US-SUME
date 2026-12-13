// v5.5.5: zajednički račun nagiba (Gauss σ po šumu + Horn) — granice greške na DEM-u sa poznatom istinom.
const Q=require('../../static/js/dem-quality.js'),assert=require('assert');
const M=6.76;let s=11;const rnd=()=>((s=s*16807%2147483647)/2147483647-.5)*2;
function dem(fn,noise){const n=Math.ceil(256*M/30)+3,nodes=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++)nodes.push(fn(i*30,j*30)+rnd()*noise*1.7);
  const e=new Float32Array(65536);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const fx=x*M/30,fy=y*M/30,i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,g=(a,b)=>nodes[(j+b)*n+i+a];e[y*256+x]=g(0,0)*(1-u)*(1-v)+g(1,0)*u*(1-v)+g(0,1)*(1-u)*v+g(1,1)*u*v;}return e;}
const mae=(p,t)=>{let a=0,c=0;for(let y=40;y<216;y++)for(let x=40;x<216;x++){const v=p[y*256+x];if(Number.isFinite(v)){a+=Math.abs(v-t);c++;}}return a/c;};
// ravna kosina 20 % sa šumom ±3 m: greška mala, bez lažnih strmina
const kos=dem((x,y)=>500+0.2*x,3),f=Q.slopeField(kos,M);
assert(mae(f.percent,20)<4,'MAE kosine '+mae(f.percent,20));
let lazno=0;for(let y=40;y<216;y++)for(let x=40;x<216;x++)if(f.percent[y*256+x]>30)lazno++;assert(lazno/176/176<0.01,'lažno strmo '+lazno);
// ekspozicija: kosina raste ka istoku → smjer nizbrdo = zapad (270°)
const b=f.bearing[128*256+128];assert(Math.abs(b-270)<10,'smjer '+b);
// šum raste → procjena i σ rastu
const nz=a=>Q.noiseEstimate(dem((x,y)=>500+0.2*x,a),M,256,256);
assert(nz(0)<nz(2)&&nz(2)<nz(5),'procjena šuma monotona');
assert(Q.sigmaFromNoise(0)>=12&&Q.sigmaFromNoise(100)<=32,'σ u granicama');
// valovit teren: zadržava više nagiba od starog prosjeka u kutiji 150 m
const val=dem((x,y)=>500+20*Math.sin(x/300*2*Math.PI),2),sred=a=>{let s=0,c=0;for(let y=40;y<216;y++)for(let x=40;x<216;x++){const v=a[y*256+x];if(Number.isFinite(v)){s+=v;c++;}}return s/c;};
const novo=sred(Q.slopeField(val,M).percent),staro=sred(Q.slopeGrid(Q.smoothFor(val,M),M,{sigmaM:0}));
assert(novo>staro+3,'valovit: novo '+novo+' staro '+staro);
// gaussSmooth: konstanta ostaje, NaN se preskače
const c=new Float32Array(65536).fill(7);c[1000]=NaN;const g=Q.gaussSmooth(c,2,256,256);assert(Math.abs(g[5000]-7)<1e-4&&Number.isNaN(g[1000])===true||Number.isFinite(g[1000]));
// Horn: ravan → 0, rub rastera ne baca
const ravno=new Float32Array(65536).fill(300);assert(Q.hornAt(ravno,256,256,0,0,4,M)[0]===0);
console.log('ok nagib tačnost',mae(f.percent,20).toFixed(2),novo.toFixed(1),staro.toFixed(1));
