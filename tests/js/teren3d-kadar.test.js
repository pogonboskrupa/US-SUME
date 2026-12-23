// 3D teren v6.2.2: kadar, stepen dvojke za mipmape, prilagodljiva rezolucija, strana padine — nad stvarnim modulom.
const assert=require('assert');global.window=undefined;require('../../static/js/teren3d.js');
const T=globalThis.USFTeren3D;
// kutija stane u kadar, i to bez viška praznog prostora: bar jedan ugao je na rubu margine
const ekran=(W,V,H,tgt,yaw,pitch,asp,dist)=>{const cp=Math.cos(pitch),e=[tgt[0]+dist*cp*Math.sin(yaw),tgt[1]+dist*Math.sin(pitch),tgt[2]+dist*cp*Math.cos(yaw)];
 const m=T.mul(T.perspektiva(50*Math.PI/180,asp,1,1e6),T.lookAt(e,tgt,[0,1,0]));let mx=0;
 for(const x of [-W/2,W/2])for(const y of [0,V])for(const z of [-H/2,H/2]){const w=m[3]*x+m[7]*y+m[11]*z+m[15];assert(w>0);mx=Math.max(mx,Math.abs((m[0]*x+m[4]*y+m[8]*z+m[12])/w),Math.abs((m[1]*x+m[5]*y+m[9]*z+m[13])/w));}return mx;};
for(const [W,V,H] of [[1000,300,2000],[2500,200,900],[400,600,400]])for(const asp of [.5,1,2])for(const [y,p] of [[.35,.75],[0,1.5],[2.1,.3]]){
 const t=[0,V/3,0],d=T.udaljenostKadra(W,V,H,t,y,p,asp),r=ekran(W,V,H,t,y,p,asp,d);assert(Math.abs(r-.92)<.005,JSON.stringify([W,V,H,asp,y,p,r]));}
assert.deepStrictEqual([1826,3745,2424,256,9000].map(n=>T.stepenDva(n,4096)),[2048,4096,2048,256,4096]);assert.strictEqual(T.stepenDva(3745,2048),2048);
// spor uređaj silazi do pola rezolucije i ne niže; brz ostaje na punoj
let q=1;for(let i=0;i<9;i++)q=T.sljedecaKvaliteta(q,60);assert.strictEqual(q,.5);for(let i=0;i<9;i++)q=T.sljedecaKvaliteta(q,16);assert.strictEqual(q,1);assert.strictEqual(T.sljedecaKvaliteta(.75,28),.75);
// padina okrenuta istoku/jugu/sjeverozapadu; y mreže raste prema jugu
const nx=21,ny=21,d={dx:10,dy:10,W:200,H:200},m=f=>{const h=new Float32Array(nx*ny);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)h[y*nx+x]=f(x*10,y*10);return h;};
const s=f=>T.stranaPadine(m(f),nx,ny,d,0,0);
assert(Math.abs(s(x=>500-x*.3)-90)<1);assert(Math.abs(s((x,y)=>500-y*.3)-180)<1);assert(Math.abs(s((x,y)=>500+x*.3+y*.3)-315)<1);assert.strictEqual(s(()=>500),null);
// lagani prikaz mora čitati klasu koju render-health.js stvarno postavlja
const fs=require('fs'),src=fs.readFileSync(__dirname+'/../../static/js/teren3d.js','utf8'),rh=fs.readFileSync(__dirname+'/../../static/js/render-health.js','utf8');
assert(rh.includes("toggle('render-lite'")&&src.includes("classList.contains('render-lite')")&&!src.includes('_LITE'));
console.log('teren3d kadar ok');
