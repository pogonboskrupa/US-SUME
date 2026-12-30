'use strict';
const assert = require('node:assert/strict'), D = require('../../static/js/dohvat-vitla.js');
const la0 = 44.9, kx = 111195 * Math.cos(la0 * Math.PI / 180), p = (x, y) => ({ la: la0 + y / 111195, lo: 16 + x / kx });
const vlaka = [p(0, 0), p(0, 500)], blizu = (a, b, e = .3) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
// Udaljenost: do dionice, do kraja, daleko, bez linija; poređenje sa grubom silom
const u = D.udaljenost([vlaka], la0);
blizu(u(p(35, 250).la, p(35, 250).lo), 35); blizu(u(p(30, 540).la, p(30, 540).lo), 50); blizu(u(p(700, 100).la, p(700, 100).lo), 700, 2);
assert.equal(D.udaljenost([], la0)(44.9, 16), Infinity);
const L = []; for (let i = 0; i < 25; i++) { let x = (i * 137) % 900, y = (i * 311) % 900; const l = []; for (let k = 0; k < 30; k++) { l.push(p(x, y)); x += 14 * Math.cos(i + k / 9); y += 14 * Math.sin(i + k / 9); } L.push(l); }
const f = D.udaljenost(L, la0), T = Array.from({ length: 400 }, (_, i) => p((i * 97) % 1300 - 200, (i * 211) % 1300 - 200));
for (const t of T) {
  let n = Infinity; const X = t.lo * kx, Y = t.la * 111195;
  for (const l of L) for (let i = 1; i < l.length; i++) { const ax = l[i - 1].lo * kx, ay = l[i - 1].la * 111195, dx = l[i].lo * kx - ax, dy = l[i].la * 111195 - ay, q = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy))); n = Math.min(n, Math.hypot(X - ax - q * dx, Y - ay - q * dy)); }
  blizu(f(t.la, t.lo), n, .001);
}
// Dohvat, grupe po veličini, kamionski put
const st = [...Array.from({ length: 10 }, (_, i) => p(20, 40 * i)), ...Array.from({ length: 8 }, (_, i) => p(100, 30 * i)), ...Array.from({ length: 12 }, (_, i) => p(-200, 30 * i)), p(400, 400)];
const put = [[p(130, -50), p(130, 400)]];
let r = D.racun(st, [vlaka], { R: 40, putevi: put, uzPut: false });
assert.deepEqual([r.n, r.u, r.van, r.uzPut], [31, 10, 21, 8]); assert.deepEqual(r.grupe.map(g => [g.br, g.n, g.put]), [[1, 12, 0], [2, 8, 8]]); blizu(r.grupe[0].naj, 200, 1);
r = D.racun(st, [vlaka], { R: 40, putevi: put, uzPut: true }); assert.deepEqual([r.u, r.van, r.grupe.length], [18, 13, 1]);
r = D.racun(st, [], { R: 40 }); assert.deepEqual([r.u, r.van, r.imaVlaka], [0, 31, false]);
// Nova vlaka: koliko hvata i koliko samo ona
assert.deepEqual(D.hvata(st, [p(60, 0), p(60, 300)], [vlaka], 41), { u: 16, novih: 8 });
assert.deepEqual([1, 2, 5, 11, 12, 21, 22, 112].map(D.stabala), ['1 stablo', '2 stabla', '5 stabala', '11 stabala', '12 stabala', '21 stablo', '22 stabla', '112 stabala']);
console.log('OK dohvat vitla');
