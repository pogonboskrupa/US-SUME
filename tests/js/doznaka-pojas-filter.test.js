'use strict';
// Snimanje pojasa doznake (v5.4.3): skok GPS-a, prekid poslije pauze, razmak u pojasu.
const vm=require('node:vm'),assert=require('node:assert/strict');
const src=require('./_izvor').izvor();
function fn(name){const start=src.search(new RegExp('(?:async )?function '+name+'\\('));assert.ok(start>=0,name);let d=0;
 for(let i=src.indexOf('{',start);i<src.length;i++){if(src[i]==='{')d++;if(src[i]==='}'&&--d===0)return src.slice(start,i+1);}}
const M=111320;
function gps(){const durable=[],segs=[];
 const e={_dozGpsOn:true,_dozGpsProjId:'p',_dozGpsUserId:'u',sbUser:{id:'u'},_dozGpsSessionId:'s',_dozGpsPaused:false,
  _dozGpsPts:[],_dozGpsFullPts:[],_dozGpsLen:0,_dozGpsMaxSpd:0,_dozGpsSpdSum:0,_dozGpsSpdCnt:0,_dozGpsElevData:[],_dozGpsBuffered:0,
  _dozSelId:null,_DOZ_GPS_MIN_DIST:3,_dozGpsTrackLayer:{},dst:(a,b,c,d)=>Math.hypot(a-c,b-d)*M,
  _dozUpdGpsStats(){},_dozCheckBandCross(){},_dozGpsDodajSegment:(g,a,b)=>segs.push([a,b]),_dozSaveLivePts(){},
  _dozBufferTrackPoint:async p=>{durable.push(p);return true;}};
 vm.createContext(e);vm.runInContext(fn('_dozProcessGpsPoint'),e);return {e,durable,segs};}
const lat=m=>44+m/M;
const tests=[];const t=(n,f)=>tests.push([n,f]);
t('skok GPS-a (40 m u 2 s) se odbacuje i ne ulazi u dužinu',async()=>{const h=gps(),P=h.e._dozProcessGpsPoint;
 await P(lat(0),16,0,5,null,1000);await P(lat(5),16,0,5,null,6000);await P(lat(45),16,0,5,null,8000);
 assert.equal(h.durable.length,2);assert.ok(Math.abs(h.e._dozGpsLen-5)<0.01);assert.equal(P._odbaceno,1);
 await P(lat(9),16,0,5,null,11000);assert.equal(h.durable.length,3);assert.ok(Math.abs(h.e._dozGpsLen-9)<0.01);});
t('potvrđen prelazak (dva fiksa na novom mjestu) je prekid: bez dužine i bez linije',async()=>{const h=gps(),P=h.e._dozProcessGpsPoint;
 await P(lat(0),16,0,5,null,1000);await P(lat(5),16,0,5,null,6000);
 await P(lat(305),16,0,5,null,16000);await P(lat(308),16,0,5,null,18000);
 assert.equal(h.durable.length,3);assert.ok(Math.abs(h.e._dozGpsLen-5)<0.01);assert.equal(h.segs.length,1);});
t('prva tačka poslije pauze ne spaja liniju preko neobiđenog terena',async()=>{const h=gps(),P=h.e._dozProcessGpsPoint;
 await P(lat(0),16,0,5,null,1000);await P(lat(5),16,0,5,null,6000);
 P._prekid=true;await P(lat(50),16,0,5,null,200000);await P(lat(55),16,0,5,null,205000);
 assert.equal(h.durable.length,4);assert.ok(Math.abs(h.e._dozGpsLen-10)<0.01);assert.equal(h.segs.length,2);});
t('brzina za boju se računa iz pomaka kad GPS ne javlja speed',async()=>{const h=gps(),P=h.e._dozProcessGpsPoint;
 await P(lat(0),16,0,5,null,1000);await P(lat(10),16,0,5,null,6000);
 assert.ok(Math.abs(h.e._dozGpsFullPts[1].spd-2)<0.01);});
t('pojas: susjedne tačke dalje od 60 m prave novi segment',()=>{
 const pts=[0,5,10,90,95].map((m,i)=>({user_id:'u',latitude:lat(m),longitude:16,recorded_at:new Date(1000+i*5000).toISOString()}));
 const e={_dozSelId:'p',_dozUTMemo:{k:null},dst:(a,b,c,d)=>Math.hypot(a-c,b-d)*M,_dozTackaMs:p=>Date.parse(p.recorded_at),
  _dozTragoviPoKorisniku:()=>({u:pts}),_dozTragoviPotpis:()=>'x',turf:{lineString:c=>({c})}};
 vm.createContext(e);vm.runInContext(fn('_dozBuildUserTracks'),e);
 const l=e._dozBuildUserTracks();assert.equal(l.length,2);assert.equal(l[0].line.c.length,3);});
(async()=>{let bad=0;for(const[n,f]of tests){try{await f();console.log('OK '+n);}catch(err){bad++;console.error('FAIL '+n,err);}}
 console.log(`${tests.length-bad}/${tests.length}`);if(bad)process.exitCode=1;})();
