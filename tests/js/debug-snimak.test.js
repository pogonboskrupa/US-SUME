'use strict';
// Debug: zapis grešaka (mjesto u kodu, brojanje) i analiza snimka vlake (zašto rupa / zašto nije upisano).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { _t } = require('../../static/js/debug-snimak.js'), Z = require('../../static/js/debug-zapis.js')._t;
const T0 = Date.UTC(2026, 11, 22, 8), nal = o => o.nalazi.map(n => n[0] + ':' + n[1]);
// hod prema sjeveru 1 m/s, fiks svake sekunde
const F = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => { const x = Object.assign({ t: T0 + i * 1000, m: i, ac: 5, k: i % 3 ? 'malo' : 'ok', b: 0, kas: .2 }, f(i)); return x.nema ? null : [x.t, 44.9 + x.m / 111320, 16, x.ac, 1, 200, x.k, x.b, x.kas]; }).filter(Boolean);
const M = (n, x) => Object.assign({ id: 1, tip: 'vlaka', nm: 'T4', poc: T0, kraj: T0 + n * 1000, zad: T0 + n * 1000, dog: [] }, x);
{ const o = _t.analiza(M(300), F(300)); assert.deepEqual(nal(o), ['ok:Snimanje je teklo uredno.']); assert.equal(o.ac, 5); assert.ok(Math.abs(o.m - 297) < 3, o.m); }
{ // GPS stao 90 s dok je ekran ugašen
  const o = _t.analiza(M(300, { dog: [[T0 + 95e3, 'pozadina'], [T0 + 200e3, 'ekran']] }), F(300, i => ({ nema: i > 100 && i < 190 })));
  assert.equal(o.nalazi.length, 1); assert.match(nal(o)[0], /^kvar:GPS je stajao 1× dok je aplikacija bila u pozadini.*1 min 30 s.*preskočeno 90 m.*baterij/); }
{ // ista rupa sa upaljenim ekranom nije baterija; ista rupa u pauzi nije ništa
  const f = F(300, i => ({ nema: i > 100 && i < 190 }));
  assert.match(nal(_t.analiza(M(300), f))[0], /^paznja:GPS se nije javljao 1× sa upaljenim ekranom/);
  assert.deepEqual(nal(_t.analiza(M(300, { dog: [[T0 + 100e3, 'pauza'], [T0 + 190e3, 'nastavak']] }), f)), ['ok:Snimanje je teklo uredno.']); }
{ // hod bez upisa: 60 m slabog signala, sa razlogom i mjestom
  const o = _t.analiza(M(300), F(300, i => i >= 50 && i <= 110 ? { ac: 40, k: 'gps' } : {}));
  assert.equal(o.bez.length, 1); assert.match(nal(o)[0], /Hod bez upisa: 60 m ukupno.*slaba tačnost/); }
{ // stajanje i kratak odbijen niz se ne prijavljuju
  assert.deepEqual(nal(_t.analiza(M(300), F(300, i => i >= 50 && i < 60 ? { ac: 40, k: 'gps' } : i > 200 ? { m: 200, k: 'stoji' } : {}))), ['ok:Snimanje je teklo uredno.']); }
{ // ugašena aplikacija; snimanje koje još teče to nije
  assert.match(nal(_t.analiza(M(300, { kraj: null }), F(300)))[0], /^kvar:Aplikacija je ugašena usred snimanja/);
  assert.equal(nal(_t.analiza(M(300, { kraj: null }), F(300), true)).length, 1); assert.match(nal(_t.analiza(M(300, { kraj: null }), F(300), true))[0], /^ok/); }
assert.match(nal(_t.analiza(M(300), []))[0], /nijednu GPS poziciju/);
// v7.0.8: na pauzi se pozicije ne bilježe — to nije kvar telefona
assert.match(nal(_t.analiza(M(300, { dog: [[T0 + 1e3, 'pauza'], [T0 + 1100, 'daleko', '38 m']] }), []))[0], /^paznja:.*cijelo vrijeme bilo na pauzi.*38 m/);
assert.match(nal(_t.analiza(M(6), []))[0], /^paznja:Zaustavljeno poslije 6 s/);
assert.match(nal(_t.analiza(M(300), F(300, () => ({ ac: 22 }))))[0], /Slab signal.*±22 m/);
assert.match(_t.opis(M(300, { vlake: [{ nm: 'T4', m: 297, tac: 100 }] }), _t.analiza(M(300), F(300))).join('|'), /T4 297 m, 100 tač\..*upisano 100 \(33%\)/);
// proba snimanja
globalThis.localStorage = { setItem() {}, removeItem() {}, getItem: () => null };
const niz = (n, k = 1000) => Array.from({ length: n }, (_, i) => T0 + i * k), P = x => Object.assign({ t: T0, ziv: niz(60).map(t => [t, 6]), skriveno: 60000 }, x), st = r => r.map(x => x[0]).join();
assert.equal(st(_t.probaOcijeni(P(), niz(90), T0 + 90e3)), 'ok,ok,ok');
assert.equal(st(_t.probaOcijeni(P(), niz(20), T0 + 90e3)), 'ok,kvar,ok');                 // servis stao
assert.equal(st(_t.probaOcijeni(P({ ziv: [], gr: 1 }), [], T0 + 90e3)), 'kvar,kvar,kvar,ok');
assert.equal(st(_t.probaOcijeni(P({ skriveno: 2000 }), niz(90), T0 + 90e3)), 'ok,ok,paznja,ok');
assert.equal(st(_t.probaOcijeni(P(), null, T0 + 90e3)), 'ok,info,ok');
// mjesto greške: prvi red našeg koda, biblioteke se preskaču
assert.equal(Z.mjesto('TypeError: x\n    at e (https://appassets.androidplatform.net/assets/static/libs/leaflet.min.js:1:200)\n    at _vlUmetniSpoj (https://a.b/static/js/app/glavni.js:18077:12)'), 'glavni.js:18077 _vlUmetniSpoj');
assert.equal(Z.mjesto('at https://a.b/index.html:55:3'), 'index.html:55'); assert.equal(Z.mjesto(''), '');
// svaki izlaz iz obrade fiksa kaže razlog
const g = require('./_izvor').izvor();
for (const [ime, od] of [['_vlakaProcessGpsPoint', 2], ['_vlakaUpisiFiks', 1]]) { const a = g.indexOf('function ' + ime + '('), f = g.slice(a, g.indexOf('\n}\n', a)).split('\n').slice(od); f.forEach((r, i) => { if (/\breturn;/.test(r)) assert.match((f[i - 1] || '') + (f[i - 2] || '') + r, /_vlIshod = '/, r.trim()); }); }
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
assert.ok(html.indexOf('debug-zapis.js') < html.indexOf('leaflet.min.js'), 'hvatač grešaka ide prvi'); assert.ok(html.indexOf('debug-snimak.js') > html.indexOf('app/glavni.js'));
console.log('OK debug snimak');
