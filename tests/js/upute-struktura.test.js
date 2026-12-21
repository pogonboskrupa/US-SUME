'use strict';
// Upute (v5.8.0): O aplikaciji + Projektant + Terenski profil + Simboli, svaki profil sa slikovitim shemama.
const assert=require('node:assert/strict'),fs=require('fs');
const html=fs.readFileSync(__dirname+'/../../index.html','utf8');
const src=require('./_izvor').izvor();
const tabs=[...html.matchAll(/<button class="help-tab[^"]*"([^>]*)>([^<]+)<\/button>/g)].map(m=>m[2]);
assert.deepEqual(tabs,['O aplikaciji','Projektant','Terenski profil','Simboli']);
const pane=(id)=>{const i=html.indexOf('<div id="help-pane-'+id+'"');assert(i>0,id);const n=html.indexOf('<div id="help-pane-',i+10);return html.slice(i,n<0?undefined:n);};
for(const id of ['gen','projektant','teren']){
  const p=pane(id);
  assert((p.match(/<svg viewBox[^>]*role="img"/g)||[]).length>=3,id+' ima bar 3 sheme');
  assert((p.match(/<figure class="help-figure">/g)||[]).length===(p.match(/<figcaption>/g)||[]).length,id+' svaka slika ima opis');
}
// svaka shema ima aria-label i nije jedini nosilac informacije (tekst ispod)
for(const m of html.matchAll(/<svg viewBox="[^"]+" role="img" aria-label="([^"]*)"/g)) assert(m[1].length>15,'aria-label opisan');
assert(/helpIdi\('projektant'\)/.test(html)&&/helpIdi\('teren'\)/.test(html),'prečice na profile');
assert(/function helpIdi\(/.test(src));
// gen govori o aplikaciji, projektantske i terenske teme nisu pomiješane
assert(!/Snimi trag/.test(pane('projektant')),'projektantski dio ne objašnjava terenske tragove');
assert(/Moja lokacija/.test(pane('teren'))&&!/Raspored ekipe/.test(pane('teren')),'terenski dio nema doznaku');
assert(/Isključi optimizaciju baterije/.test(pane('gen')),'baterija opisana');
console.log('OK upute struktura');
