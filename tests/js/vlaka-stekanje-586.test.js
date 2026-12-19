const assert=require('assert');const src=require('./_izvor').izvor();
assert(/Date\.now\(\) - \(_sbFlushVlakaImpl\._lu \|\| 0\) < 30000/.test(src),'puni lokalni upis je ograničen tokom snimanja');
assert(/_polyVratiSve\(\);\s*\n\s*_saveLocalVlake\(\);/.test(src),'stopRec upisuje odmah');
const f=src.slice(src.indexOf('const _duzKes'),src.indexOf('function updBan()'));
const dst=(a,b,c,d)=>Math.hypot(c-a,d-b);
const calcL=p=>{let s=0;for(let i=1;i<p.length;i++)s+=dst(p[i-1].la,p[i-1].lo,p[i].la,p[i].lo);return s;};
const fn=new Function('dst',f+';return _vlDuzinaBrzo;')(dst);
const v={pts:[]};for(let i=0;i<50;i++){v.pts.push({la:i,lo:i%3});assert(Math.abs(fn(v)-calcL(v.pts))<1e-9);}
v.pts.pop();assert(Math.abs(fn(v)-calcL(v.pts))<1e-9,'pop');
v.pts.pop();v.pts.push({la:99,lo:9});assert(Math.abs(fn(v)-calcL(v.pts))<1e-9,'zamjena zadnje');
v.pts.splice(0,5);assert(Math.abs(fn(v)-calcL(v.pts))<1e-9,'skraćen početak');
console.log('ok');
