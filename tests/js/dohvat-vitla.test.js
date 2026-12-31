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
// v7.2.4: sajla po terenu
const ravno = () => 300, iza = [p(50, 250)];   // vlaka x=0, dohvat 60 m
blizu(D.poTerenu([vlaka], la0, 60, ravno)(iza[0].la, iza[0].lo), 50, .1);
const nagib = (la, lo) => .5 * (lo - 16) * kx; blizu(D.poTerenu([vlaka], la0, 60, nagib)(iza[0].la, iza[0].lo), 50 * Math.sqrt(1.25), .2);
// Primjer korisnika: vrtača 40 m široka i 40 m duboka odmah uz vlaku. Stablo iza nje nije u dohvatu od 60 m, stablo sa strane jeste.
const V = [{ la: p(22, 250).la, lo: p(22, 250).lo, w: 40, h: 40 }], h = D.saVrtacama(null, V), dno = p(22, 250), strana = p(50, 330);
assert.ok(D.poTerenu([vlaka], la0, 60, h)(iza[0].la, iza[0].lo) > 61); blizu(h(dno.la, dno.lo), -40, .5);
r = D.racun([iza[0], dno, strana, p(80, 250)], [vlaka], { R: 60, visina: h });
assert.deepEqual([r.u, r.van, r.teren], [2, 2, 1]); assert.deepEqual(r.st.map(t => t.ter), [true, false, false, false]);
assert.equal(D.racun([iza[0]], [vlaka], { R: 60 }).u, 1, 'bez kvačice sve je kao prije'); assert.equal(D.racun([iza[0]], [vlaka], { R: 60 }).teren, null);
// Kraj vlake pored vrtače: sajla sa bočne tačke smije zaobići vrtaču
const pored = p(30, 262), uska = D.saVrtacama(ravno, [{ la: p(20, 250).la, lo: p(20, 250).lo, w: 20, h: 40 }]);
assert.ok(D.poTerenu([vlaka], la0, 60, uska)(pored.la, pored.lo) < 45);
// Put se računa i po terenu; bez visina (NaN) vrijedi ravna udaljenost; Studio broji isto
r = D.racun([p(100, 250)], [vlaka], { R: 60, putevi: [[p(130, 0), p(130, 500)]], uzPut: true, visina: ravno }); assert.equal(r.u, 1);
assert.equal(D.racun([iza[0]], [vlaka], { R: 60, visina: () => NaN }).u, 1);
assert.deepEqual(D.hvata([iza[0], strana], vlaka, [], 60, h), { u: 1, novih: 1 });
// Mjesto do kojeg sajla ne stiže i put isječen na okolinu stabala
const okv = [p(-80, 100).la, p(0, 400).la, p(-80, 0).lo, p(80, 0).lo], q = D.senka([vlaka], 60, okv, h); assert.ok(q.n >= 3 && q.n < q.w * q.h / 4, q.n);
assert.equal(D.senka([vlaka], 60, okv, ravno).n, 0);
const dug = [Array.from({ length: 101 }, (_, i) => p(i * 100 - 5000, 250))], ise = D.izrezi(dug, okv); assert.ok(ise.length === 1 && ise[0].length <= 5);
{ const t0 = process.hrtime.bigint(), sume = Array.from({ length: 1600 }, (_, i) => p((i * 97) % 900, (i * 211) % 900)), val = (la, lo) => 300 + 8 * Math.sin(la * 9e3) + 8 * Math.cos(lo * 9e3); D.racun(sume, L, { R: 60, visina: val }); D.senka(L, 60, [p(0, 0).la, p(0, 900).la, p(0, 0).lo, p(900, 0).lo], val); console.log('račun + sjena ' + Math.round(Number(process.hrtime.bigint() - t0) / 1e6) + ' ms'); }
console.log('OK dohvat vitla');
