// Vlake unutar granice odjela: dužina se siječe na granici, pokrivenost i m/ha protiv ručnog računa.
const assert = require('assert');
const { mreza } = require('../../static/js/izvjestaj-odjela.js');
const LA = 44.9, LO = 16.1, my = 1 / 110540, mx = 1 / (111320 * Math.cos((LA + 200 * my) * Math.PI / 180));
const t = (x, y) => ({ la: LA + y * my, lo: LO + x * mx }), kv = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => { const p = t(x, y); return [p.lo, p.la]; });
const blizu = (a, b, d, s) => assert(Math.abs(a - b) <= d, s + ': ' + a + ' ≠ ' + b);
let n = 0; const ok = (ime, f) => { f(); n++; console.log('✓ ' + ime); };
const geometry = { type: 'Polygon', coordinates: [kv(0, 0, 500, 400)] };   // 20 ha
ok('dužina samo unutar granice, m/ha i pokrivenost', () => {
  const r = mreza({ geometry, pojas: 40, vlake: [{ nm: 'T1', pts: [t(-300, 200), t(800, 200)] }, { nm: 'T1.1', kr: 1, pts: [t(250, 200), t(250, 390)] }, { nm: 'T9', pts: [t(900, 0), t(900, 400)] }] });
  assert.deepStrictEqual(r.vlake.map(o => o.v.nm), ['T1', 'T1.1']);
  blizu(r.duzina, 690, 6, 'dužina'); blizu(r.ha, 20, .3, 'ha'); blizu(r.mHa, 34.5, 1, 'm/ha');
  // pojas vlake 500×80, pojas kraka 80×150 do gornje ivice
  blizu(r.pokriveno, (40000 + 12000) / 200000 * 100, 1.5, 'pokrivenost'); assert.strictEqual(r.glavnih, 1); assert.strictEqual(r.krakova, 1);
});
ok('vlaka uz granicu pokriva, a ne broji se u dužinu', () => {
  const r = mreza({ geometry, pojas: 40, vlake: [{ nm: 'T1', pts: [t(0, -20), t(500, -20)] }] });
  assert.strictEqual(r.vlake.length, 0); blizu(r.pokriveno, 5, 1.2, 'pokrivenost');
});
ok('rupa i više dijelova', () => {
  const g = { type: 'MultiPolygon', coordinates: [[kv(0, 0, 500, 400), kv(200, 100, 300, 300)], [kv(600, 0, 700, 400)]] };
  const r = mreza({ geometry: g, pojas: 40, vlake: [{ nm: 'T1', pts: [t(0, 200), t(700, 200)] }] });
  blizu(r.ha, 22, .4, 'ha'); blizu(r.duzina, 500, 8, 'dužina');
});
ok('bez vlaka', () => { const r = mreza({ geometry, vlake: [], pojas: 40 }); assert.strictEqual(r.duzina, 0); assert.strictEqual(r.pokriveno, 0); });
console.log(n + ' prošlo, 0 palo');
