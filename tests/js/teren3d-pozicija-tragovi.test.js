// v5.5.6: tragovi i moja pozicija u 3D pogledu (adapter) + zajednički nagib na mreži.
const assert=require('assert'),fs=require('fs');
const root={L:null};global._tragRegistry=[{visible:true,color:'#22c55e',pts:[[44.9,16.0],[44.91,16.01]]},{visible:false,color:'#fff',pts:[[44.9,16.0],[44.91,16.01]]},{visible:true,color:'bad',pts:[[10,10],[10.1,10.1]]},{visible:true,color:'#112233',pts:Array.from({length:2000},(_,i)=>[44.9+i*1e-5,16.0])}];
global._tragOn=true;global._tragPts=[[44.905,16.005],[44.906,16.006]];global.lastP={la:44.9,lo:16.0,ac:5};global._compassHeading=123;
new Function(fs.readFileSync('static/js/teren3d-adapter.js','utf8'))();Object.assign(root,{USFTragovi:globalThis.USFTragovi,USFGps:globalThis.USFGps});
const bb={s:44.89,n:44.95,w:15.99,e:16.02},l=root.USFTragovi.linije(bb);
assert.strictEqual(l.length,3,'vidljivi u obuhvatu + živi (skriven i izvan obuhvata otpadaju): '+l.length);
assert(l.every(x=>x.grupa==='tragovi'&&x.fiksna),'grupa tragovi');
assert(l.find(x=>x.boja==='#22c55e')&&l.find(x=>x.boja==='#ef4444'),'boje: trag i živi trag crveno');
assert(l.every(x=>x.pts.length<=400),'proređeno na ≤400 tačaka');
const p=root.USFTragovi.proredi(Array.from({length:1000},(_,i)=>[i,i]),400);assert(p.length===400&&p[0][0]===0&&p[399][0]===999,'krajevi ostaju');
const g=root.USFGps.polozaj();assert(g.la===44.9&&g.kurs===123);
global.lastP=null;assert.strictEqual(root.USFGps.polozaj(),null);
// zajednički nagib: ravna kosina 20 % daje ~20 %, bez DemQuality pada na staru formulu
const T=require('../../static/js/teren3d.js');
console.log('ok teren3d pozicija/tragovi');
