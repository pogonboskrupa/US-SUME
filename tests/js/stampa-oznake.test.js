// Raspored oznaka na štampanom listu: ništa se ne preklapa, broj stoji uz svoju liniju, gužva se prijavi.
'use strict';
const assert = require('assert/strict'), S = require('../../static/js/stampa-oznake.js');
const sir = (t, v) => t.length * v * .58;
const uglovi = o => { const c = Math.cos(o.ugao || 0), s = Math.sin(o.ugao || 0); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [o.x + a * o.w / 2 * c - b * o.h / 2 * s, o.y + a * o.w / 2 * s + b * o.h / 2 * c]); };
const sijeku = (a, b) => { const A = uglovi(a), B = uglovi(b); for (const P of [A, B]) for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], n = [p[1] - q[1], q[0] - p[0]], f = K => K.map(k => k[0] * n[0] + k[1] * n[1]), u = f(A), v = f(B); if (Math.max(...u) <= Math.min(...v) + 1e-6 || Math.max(...v) <= Math.min(...u) + 1e-6) return false; } return true; };
const sve = r => [...r.oznake, ...r.lageri.flatMap(l => [{ x: l.x, y: l.y, w: 18, h: 9 }, ...(l.tekst ? [l.tekst] : [])])];
const L = [], G = [];
for (let k = 0; k < 20; k++) {
  const x = 80 + (k % 5) * 110, y = 120 + Math.floor(k / 5) * 120;
  L.push({ naziv: 'T' + (k + 1), krak: false, pts: [[x, y], [x + 40, y + 20], [x + 90, y + 15]] }, { naziv: 'T' + (k + 1) + '.1', krak: true, pts: [[x + 40, y + 20], [x + 55, y + 60]] }, { naziv: 'T' + (k + 1) + '.2', krak: true, pts: [[x + 60, y + 18], [x + 80, y - 30]] });
  G.push({ x, y, naziv: 'L' + (k + 1) });
}
let r = S.rasporedi(L, G, { w: 733, h: 1077 }, sir), o = sve(r);
assert.deepEqual(r.bezMjesta, []); assert.equal(r.oznake.length, 60); assert.equal(r.lageri.length, 20);
for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) assert(!sijeku(o[i], o[j]), 'preklop ' + (o[i].naziv || 'lager') + ' / ' + (o[j].naziv || 'lager'));
for (const x of r.oznake) {
  const l = L.find(l => l.naziv === x.naziv), d = Math.min(...l.pts.slice(1).map((b, i) => { const a = l.pts[i], t = Math.max(0, Math.min(1, ((x.x - a[0]) * (b[0] - a[0]) + (x.y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2))); return Math.hypot(x.x - a[0] - t * (b[0] - a[0]), x.y - a[1] - t * (b[1] - a[1])); }));
  assert(d < 32, x.naziv + ' je predaleko od svoje linije: ' + d); assert(Math.abs(x.ugao) <= Math.PI / 2 + 1e-9, 'naopako ' + x.naziv);
}
// Dva lagera na istom placu dijele simbol; lager van lista se ne crta
r = S.rasporedi([], [{ x: 100, y: 100, naziv: 'L1' }, { x: 103, y: 102, naziv: 'L20' }, { x: -50, y: 10, naziv: 'L9' }], { w: 500, h: 500 }, sir);
assert.equal(r.lageri.length, 1); assert.equal(r.lageri[0].naziv, 'L1 · L20');
// Broj koji je korisnik sam postavio ostaje na svom mjestu i pod svojim uglom
r = S.rasporedi([{ naziv: 'T1', krak: false, pts: [[50, 50], [300, 50]], rucno: [{ x: 200, y: 200, ugao: 0 }] }], [], { w: 500, h: 500 }, sir);
assert.equal(r.oznake.length, 1); assert(Math.abs(r.oznake[0].x - 200) < 1 && Math.abs(r.oznake[0].y - 191) < 1);
// Šta ne može stati mora biti prijavljeno, ne nacrtano preko drugog
r = S.rasporedi(Array.from({ length: 40 }, (_, i) => ({ naziv: 'T9.' + i, krak: true, pts: [[100 + i * .3, 100], [112 + i * .3, 104]] })), [], { w: 500, h: 500 }, sir); o = sve(r);
assert(r.bezMjesta.length > 0 && r.bezMjesta.length + r.oznake.length === 40); for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) assert(!sijeku(o[i], o[j]));
console.log('OK: raspored oznaka u štampi');
