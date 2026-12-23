'use strict';
// SHP/GPKG u MGI (Bessel) bez TOWGS84 mora pasti na isto mjesto kao Y/X koordinate aplikacije.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const proj4=require('../../static/libs/proj4.js'),html=require('./_izvor').izvor();
const APP=html.match(/proj4\.defs\('EPSG:31276', '([^']+)'/)[1];
const e={proj4,console,map:{on(){}},document:{addEventListener(){},getElementById:()=>null},localStorage:{getItem:()=>null}};vm.createContext(e);const src=fs.readFileSync('static/js/local-layer-import.js','utf8');
const fn=n=>{const a=src.indexOf('function '+n+'(');return a<0?'':src.slice(a,src.indexOf('\n}',a)+2);};
vm.runInContext(['_wktDatumBiH','_layerCrs','_layerTransformGeometry'].map(fn).join('\n'),e);
const tem=fs.readFileSync('static/js/app/tematska-karta.js','utf8'),i=tem.indexOf('function _temResolveTr');
vm.runInContext(tem.slice(i,tem.indexOf('\n}',i)+2),e);
const gcs=(d,s='SPHEROID["Bessel_1841",6377397.155,299.1528128]')=>`GEOGCS["GCS",DATUM["${d}",${s}],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]`;
const pcs=(g,cm=18,fe=6500000)=>`PROJCS["X",${g},PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",${fe}],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",${cm}],PARAMETER["Scale_Factor",0.9999],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`;
const P=[16.1,44.9],m=(a,b)=>Math.hypot((a[0]-b[0])*111320*Math.cos(b[1]*Math.PI/180),(a[1]-b[1])*111320);
const uvoz=(prj,xy)=>{const g={type:'Point',coordinates:[...xy]};e._layerTransformGeometry(g,e._layerCrs(prj,'auto',xy));return g.coordinates;};
test('ESRI PRJ za MGI zonu 6: položaj isti kao Y/X aplikacije, za svaki naziv datuma',()=>{
  const xy=proj4('EPSG:4326',APP,P);
  for(const d of ['D_MGI','D_MGI_1901','D_Hermannskogel','D_Bessel_1841','Militar_Geographische_Institute'])
    assert.ok(m(uvoz(pcs(gcs(d)),xy),P)<0.5,d+': '+m(uvoz(pcs(gcs(d)),xy),P).toFixed(1)+' m');
});
test('AUTHORITY unutar SPHEROID-a i zona 5',()=>{
  const xy=proj4('EPSG:4326',APP.replace('lon_0=18','lon_0=15').replace('6500000','5500000'),P);
  assert.ok(m(uvoz(pcs(gcs('MGI','SPHEROID["Bessel 1841",6377397.155,299.1528128,AUTHORITY["EPSG","7004"]]'),15,5500000),xy),P)<0.5);
});
test('MGI u stepenima (bez projekcije) se također prebacuje na WGS84',()=>{
  const ll=proj4('EPSG:4326','+proj=longlat +ellps=bessel +towgs84=682,-203,480,0,0,0,0 +no_defs',P);
  assert.ok(m(uvoz(gcs('D_MGI'),ll),P)<0.5);
});
test('postojeći TOWGS84 i WGS84/UTM ostaju netaknuti',()=>{
  const sa=pcs(gcs('MGI','SPHEROID["Bessel 1841",6377397.155,299.15],TOWGS84[577,90,463,5,1,5,2]'));assert.equal(e._wktDatumBiH(sa),sa);
  const utm=pcs(gcs('D_WGS_1984','SPHEROID["WGS_1984",6378137.0,298.257223563]'));assert.equal(e._wktDatumBiH(utm),utm);
});
test('GeoPackage sa MGI definicijom bez TOWGS84 pada na isto mjesto',()=>{
  const xy=proj4('EPSG:4326',APP,P),[la,lo]=e._temResolveTr(100000,{100000:pcs(gcs('D_MGI'))})(xy);
  assert.ok(m([lo,la],P)<0.5);
});
