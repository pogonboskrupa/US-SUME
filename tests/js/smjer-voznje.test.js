// Smjer vožnje: čista logika (nagnuta ravan, put na višoj/nižoj ivici, greben, bez puta)
const assert = require('assert');
const { izracunaj } = require('../../static/js/smjer-voznje.js');
let n = 0; const t = (ime, f) => { f(); n++; console.log('ok', ime); };
const lat0 = 44.9, lng0 = 16.0, dLat = 0.004, dLng = 0.0057; // ~440 m x 450 m
const poly = { type: 'Polygon', coordinates: [[[lng0, lat0], [lng0 + dLng, lat0], [lng0 + dLng, lat0 + dLat], [lng0, lat0 + dLat], [lng0, lat0]]] };
const mpl = 110540, istok = lng => (lng - lng0) * 111320 * Math.cos(lat0 * Math.PI / 180);
// visina raste na istok 10%
const elevIstok = (la, lo) => istok(lo) * 0.10;
const putUz = lng => [[lat0 - 0.001, lng], [lat0 + dLat + 0.001, lng]];
t('put na višoj ivici → skoro sve uspon', () => {
  const r = izracunaj({ geometry: poly, roads: [putUz(lng0 + dLng + 0.0004)], elev: elevIstok });
  assert(!r.error, r.error); assert(r.uspon.percent > 95, 'uspon ' + r.uspon.percent);
});
t('put na nižoj ivici → skoro sve pad', () => {
  const r = izracunaj({ geometry: poly, roads: [putUz(lng0 - 0.0004)], elev: elevIstok });
  assert(r.pad.percent > 95, 'pad ' + r.pad.percent);
});
t('put po sredini grebena → oko 50/50', () => {
  const r = izracunaj({ geometry: poly, roads: [putUz(lng0 + dLng / 2)], elev: elevIstok });
  assert(Math.abs(r.uspon.percent - 50) < 8 && Math.abs(r.pad.percent - 50) < 8, r.uspon.percent + '/' + r.pad.percent);
  assert(Math.abs(r.uspon.percent + r.pad.percent + r.ravno.percent - 100) < 0.5);
});
t('ravan teren → sve pad (ravno se računa kao pad)', () => {
  const r = izracunaj({ geometry: poly, roads: [putUz(lng0 - 0.0004)], elev: () => 500 });
  assert(r.pad.percent > 99 && r.ravno.percent === 0 && r.uspon.percent === 0);
});
t('uspon tek iznad 5%: blag uspon (3%) je pad, strm (10%) je uspon', () => {
  const put = putUz(lng0 - 0.0004);
  const blag = izracunaj({ geometry: poly, roads: [put], elev: (la, lo) => 500 - 0.03 * 111320 * Math.abs(lo - (lng0 - 0.0004)) * Math.cos(la * Math.PI / 180) });
  const strm = izracunaj({ geometry: poly, roads: [put], elev: (la, lo) => 500 - 0.10 * 111320 * Math.abs(lo - (lng0 - 0.0004)) * Math.cos(la * Math.PI / 180) });
  assert(blag.uspon.percent < 5, 'blag ' + blag.uspon.percent);
  assert(strm.uspon.percent > 90, 'strm ' + strm.uspon.percent);
});
t('bez puta → greška', () => {
  assert(izracunaj({ geometry: poly, roads: [], elev: elevIstok }).error);
});
t('bez visina → greška ili bezVisine', () => {
  const r = izracunaj({ geometry: poly, roads: [putUz(lng0 - 0.0004)], elev: () => null });
  assert(r.error || r.bezVisinePercent > 99);
});
const { izrezi } = require('../../static/js/smjer-voznje.js');
t('izrezi: ostaju samo dijelovi puta uz odjel, rezultat je isti', () => {
  const put = putUz(lng0 - 0.0004), daleko = put.map(([a, o]) => [a, o + 1]);
  const b = izrezi([put, daleko, ...Array(80).fill(daleko)], poly);
  assert.strictEqual(b.length, 1);
  const opt = { geometry: poly, elev: elevIstok };
  assert(Math.abs(izracunaj({ ...opt, roads: b }).uspon.percent - izracunaj({ ...opt, roads: [put] }).uspon.percent) < 1e-9);
  const kroz = [[put[0][0], lng0 - 1], [put[0][0], lng0 - 0.001], [put[0][0], lng0 + 0.001], [put[0][0], lng0 + 1], [put[0][0] + 1, lng0 + 2]];
  assert.strictEqual(izrezi([kroz], poly)[0].length, 4);   // segment koji ulazi i izlazi ostaje cijeli
});
console.log(n + ' testova prošlo');
