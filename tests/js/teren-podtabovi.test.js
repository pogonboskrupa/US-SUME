'use strict';
// v7.1.6: računica podtaba „U blizini" i granice odjela, nad stvarnim modulom.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const e = { console }; e.window = e; vm.createContext(e); vm.runInContext(fs.readFileSync('static/js/teren-podtabovi.js', 'utf8'), e);
const T = e.TerenP, ja = { la: 44.88, lo: 16.15 }, KM = 111320, kx = Math.cos(44.88 * Math.PI / 180) * KM;
const m = (x, y) => ({ la: ja.la + y / KM, lo: ja.lo + x / kx }), par = (x, y) => { const p = m(x, y); return [p.la, p.lo]; };
let ok = 0; const t = (n, f) => { f(); ok++; console.log('  ✔ ' + n); };
const blizu = (a, b, d) => assert.ok(Math.abs(a - b) <= d, a + ' ≠ ' + b);
t('najbliže mjesto je na liniji, ne na tački', () => { const g = T.najblize(ja, [m(-100, 30), m(100, 30)]); blizu(g.d, 30, .1); blizu(g.b, 0, .5); });
t('smjer: istok 90°, jugozapad 225°', () => { blizu(T.najblize(ja, [m(50, 0)]).b, 90, .5); blizu(T.najblize(ja, [m(-50, -50)]).b, 225, .5); });
t('loša tačka u nizu ne smeta; prazan niz nema rezultata', () => { blizu(T.najblize(ja, [m(-100, 30), { la: NaN, lo: 1 }, m(100, 30)]).d, 30, .1); assert.equal(T.najblize(ja, []), null); });
const kv = [par(-50, -100), par(200, -100), par(200, 100), par(-50, 100)];
t('granica: stranica koja zatvara prsten se računa', () => { const g = T.granica(ja, [kv]); blizu(g.d, 50, .1); blizu(g.b, 270, .5); });
t('odjel iz više dijelova: najbliži dio', () => blizu(T.granica(ja, [[par(500, 0), par(600, 0), par(600, 100)], kv]).d, 50, .1));
t('unutar i površina', () => { assert.equal(T.unutar(ja.la, ja.lo, [kv]), true); assert.equal(T.unutar(...par(300, 0), [kv]), false); blizu(T.hektari([kv]), 5, .02); });
t('nagib 18 % koji raste na sjever pada prema jugu; bez visina nema broja', () => {
  const n = T.nagib(ja, la => (la - ja.la) * KM * .18); blizu(n.n, 18, .1); blizu(n.pad, 180, .5);
  assert.equal(T.nagib(ja, () => undefined), null);
});
console.log(ok + ' prošlo');
