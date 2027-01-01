// v6.1.4: bafer vlaka u komadima, oštećena lista tragova, native dijeljenje/čuvanje.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = require('./_izvor').izvor(), ROOT = path.join(__dirname, '../..');
const turf = require('../../static/libs/turf.min.js');
const fn = n => { const a = src.indexOf('function ' + n + '('); assert.ok(a >= 0, n); let d = 0;
  for (let i = src.indexOf('{', a); i < src.length; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(a, i + 1); } };
let ok = 0; const pend = []; const t = (n, f) => pend.push([n, f]);

const vlaka = (k, n = 200) => ({ nm: 'T' + k, pts: Array.from({ length: n }, (_, i) => ({ la: 44.9 + (k / 4 | 0) * .0012 + i * 2.6e-5, lo: 16.1 + (k % 4) * .0009 + Math.sin(i / 9 + k) * 5e-5 })) });
function okolina(vlake) {
  const st = { txt: '', poziva: 0 }, L = { geoJSON: g => ({ g, addTo() { return this; }, bindTooltip() {} }) };
  const T = { ...turf, intersect: (a, b) => { st.poziva++; return turf.intersect(a, b); } };
  const api = new Function('turf', 'L', 'map', 'vlake', 'document', '_escHtml', 'performance', 'setTimeout',
    'let bufRadius=40,bufLayers=[],deadLayers=[],_aktivniProjektId=null,kolegeVlakeMap={},sbUser=null,_vpBufferId=null;var _bufKes=new Map(),_bufPresjekKes=new Map(),_bufPosao=0;' +
    'const _bufGetColor=()=>"#fff",_bufGetOpacity=()=>.2,_vpBufferLabel=()=>{};' +
    ['_bufPotpis', '_kesUpisi', 'buildBufPoly', 'geoJsonToLeaflet', 'drawBuffers', 'clearBuffers'].map(fn).join('\n') +
    'return {drawBuffers,clearBuffers,buildBufPoly,sve:()=>({b:bufLayers.length,d:deadLayers.length})};')(
    T, L, { removeLayer() {} }, vlake, { getElementById: () => ({ style: {}, set textContent(x) { st.txt = x; } }) }, x => x, performance, setTimeout);
  const gotovo = async () => { for (let i = 0; i < 400 && !/Nema|⚠/.test(st.txt); i++) await new Promise(r => setTimeout(r, 10)); };
  return { api, st, gotovo };
}
t('preklapanja su ista kao račun svih parova bez prečica', async () => {
  const V = Array.from({ length: 12 }, (_, k) => vlaka(k)), o = okolina(V);
  o.api.drawBuffers(); await o.gotovo();
  const sirovo = V.map(v => turf.buffer(turf.lineString(v.pts.map(p => [p.lo, p.la])), 40, { units: 'meters', steps: 8 }));
  let n = 0; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const x = turf.intersect(sirovo[i], sirovo[j]); if (x && turf.area(x) > 5) n++; }
  assert.ok(n > 0 && Math.abs(o.api.sve().d - n) <= 1, o.api.sve().d + ' naspram ' + n);
  const a = turf.area(o.api.buildBufPoly(V[0])), b = turf.area(sirovo[0]);
  assert.ok(Math.abs(a - b) / b < .01, 'površina bafera odstupa ' + (a - b) / b);
});
t('ponovno crtanje ne računa ponovo; izmjena jedne vlake samo njene parove', async () => {
  const V = Array.from({ length: 12 }, (_, k) => vlaka(k)), o = okolina(V);
  o.api.drawBuffers(); await o.gotovo(); const prvo = o.st.poziva;
  o.st.txt = ''; o.api.drawBuffers(); await o.gotovo(); assert.equal(o.st.poziva, prvo);
  V[0].pts.push({ la: V[0].pts.at(-1).la + 3e-5, lo: V[0].pts.at(-1).lo });
  o.st.txt = ''; o.api.drawBuffers(); await o.gotovo(); assert.ok(o.st.poziva - prvo <= 11);
});
t('brisanje usred računa ne ostavlja zone na karti', async () => {
  const o = okolina(Array.from({ length: 16 }, (_, k) => vlaka(k, 400)));
  o.api.drawBuffers(); o.api.clearBuffers(); await new Promise(r => setTimeout(r, 200));
  assert.deepEqual(o.api.sve(), { b: 0, d: 0 });
});
const _SPASI = (() => { const o = fs.readFileSync(path.join(ROOT, 'static/js/offline-layer.js'), 'utf8'), a = o.indexOf('function _nizSpasi('); return o.slice(a, o.indexOf('\n}\n', a) + 3); })();
function tragovi(raw) {
  const m = new Map([['K', raw]]), poruke = [], nacrtano = [];
  const r = new Function('localStorage', 'showToast', '_tragRegAddLayer', '_tragRegSave', 'setTimeout', 'console',
    'const _TRAG_REG_KEY="K",_lsUpisi=(k,v)=>localStorage.setItem(k,v);let _tragRegistry=[];' + _SPASI + fn('_tragSacuvajOstecen') + fn('_tragRegLoad') + '_tragRegLoad();return _tragRegistry;')(
    { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }, x => poruke.push(x),
    t => { if (t.name === 'los') throw new Error('x'); nacrtano.push(t.name); }, () => true, () => 0, { warn() {} });
  return { r, m, poruke, nacrtano };
}
t('oštećena lista tragova: original se čuva, korisnik obaviješten', () => {
  const x = tragovi('[{"name":"a","pts":[[1,2'); assert.deepEqual(x.r, []);
  assert.deepEqual(tragovi('[{"name":"ci}o","pts":[[1,2]]},{"name":"a","pts":[[1,2').r.map(t => t.name), ['ci}o']);
  assert.equal(x.m.get('tvlake_tragovi_ostecen'), '[{"name":"a","pts":[[1,2'); assert.equal(x.poruke.length, 1);
});
t('jedan neispravan trag ne sakrije ostale; koordinate na 7 decimala', () => {
  const x = tragovi(JSON.stringify([{ name: 'los', pts: [] }, { name: 'dobar', pts: [[44.912345678912, 16.1, 412.3999938, 5, 6]] }, null, { name: 'bez' }]));
  assert.deepEqual(x.nacrtano, ['dobar']); assert.equal(x.r.length, 2);
  assert.deepEqual(x.r[1].pts[0], [44.9123457, 16.1, 412.4, 5, 6]); assert.ok(x.m.has('tvlake_tragovi_ostecen'));
});
t('izbor vlake: ako se spisak promijeni prije početka, snima se prava vlaka ili nijedna', () => {
  for (const [ukloni, ocek] of [[0, 1], [2, null]]) {
    const vl = [{ nm: 'A' }, { nm: 'B' }, { nm: 'C' }], izabrano = [], red = [];
    new Function('vlake', 'setTimeout', '_vlNastaviNa', 'showToast', '_closeVlakaPicker', fn('_pickVlaka') + '_pickVlaka(2);')(
      vl, f => red.push(f), v => izabrano.push(v.nm), () => {}, () => {});
    vl.splice(ukloni, 1); red[0]();
    assert.deepEqual(izabrano, ocek ? ['C'] : []);
  }
});
t('native: dijeljenje ne ruši aplikaciju, "Sačuvano" samo kad fajl postoji', () => {
  const M = fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ba/spd/uss/vlake/MainActivity.java'), 'utf8');
  assert.equal((M.match(/startActivity\(chooser\)/g) || []).length, 1);
  assert.match(M, /otvoriDijeljenje[\s\S]{0,160}try \{ startActivity\(chooser\); \}\s*catch \(RuntimeException/);
  assert.match(M, /if \(uri == null\) throw new IOException/);
});
(async () => { let pali = 0; for (const [n, f] of pend) { try { await f(); ok++; console.log('ok -', n); } catch (e) { pali++; console.log('PAO -', n, e.message); } } console.log(ok + ' testova prošlo'); process.exit(pali ? 1 : 0); })();
