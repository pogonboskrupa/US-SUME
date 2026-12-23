// Vodi me — traženje cilja po nazivu (v6.2.6), nad stvarnim modulom.
'use strict';
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '../../static/js/vodi-me.js'), 'utf8');
function env(o) { const c = Object.assign({ console, _projekti: [], _tacke: [], _aktivniProjektId: null, _projGranica: () => null, _projektVlakeRows: () => [] }, o); c.window = c; vm.createContext(c); vm.runInContext(src, c); return c.VodiMe; }
const uPoligonu = (r, p) => { let u = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][0] > p.la) !== (r[j][0] > p.la) && p.lo < (r[j][1] - r[i][1]) * (p.la - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) u = !u; return u; };
let n = 0; const t = (ime, f) => { f(); n++; console.log('  ✔ ' + ime); };
const kv = (la, lo) => [[la, lo], [la, lo + .01], [la + .01, lo + .01], [la + .01, lo]];

t('cilj potkovastog odjela je unutar odjela, ne u susjednom', () => {
  const V = env(), U = [[44.9, 16.1], [44.9, 16.13], [44.92, 16.13], [44.92, 16.12], [44.905, 16.12], [44.905, 16.11], [44.92, 16.11], [44.92, 16.1]];
  assert.ok(!uPoligonu(U, { la: 44.913, lo: 16.115 }), 'težište okvira je van odjela');
  assert.ok(uPoligonu(U, V.unutra(U)));
  assert.strictEqual(V.unutra([[1, 1], [2, 2]]), null);
});
t('tačan broj odjela ima prednost pred brojem koji samo počinje isto', () => {
  const V = env({ _projekti: [{ id: 'a', odjel: '105', gj: 'A' }, { id: 'b', odjel: '10', gj: 'B' }], _projGranica: p => p.id === 'a' ? kv(44.9, 16.1) : kv(45.2, 16.9) });
  assert.deepStrictEqual(Array.from(V.ciljevi('10', { la: 44.9, lo: 16.1 }), c => c.naziv), ['Odjel 10', 'Odjel 105']);
  assert.deepStrictEqual(Array.from(V.ciljevi('odjel 105', null), c => c.naziv), ['Odjel 105']);
});
t('bez upita: aktivni odjel, vozilo, pa najbliža tačka; dijakritika ne smeta pretrazi', () => {
  const V = env({ _aktivniProjektId: 'a', _projekti: [{ id: 'a', odjel: '7', gj: 'Đurđevac' }], _projGranica: () => kv(45, 17), _tacke: [{ la: 44, lo: 16, nm: 'Daleko' }, { la: 44.9, lo: 16.1, nm: 'Čardak' }, { la: 44.8, lo: 16, nm: 'Vozilo' }] });
  const ja = { la: 44.9, lo: 16.1 };
  assert.deepStrictEqual(Array.from(V.ciljevi('', ja), c => c.naziv), ['Odjel 7', 'Vozilo', 'Čardak', 'Daleko']);
  assert.strictEqual(V.ciljevi('cardak', ja)[0].naziv, 'Čardak');
  assert.strictEqual(V.ciljevi('djurdj', ja).length + V.ciljevi('durdevac', ja).length, 1);
});
t('odjel bez granice ide na sredinu svojih vlaka, a bez ičega se ne nudi', () => {
  const V = env({ _projekti: [{ id: 'a', odjel: '1' }, { id: 'b', odjel: '1' }], _projektVlakeRows: id => id === 'a' ? [{ pts: [{ la: 44, lo: 16 }, { la: 45, lo: 17 }] }] : [] });
  const c = V.ciljevi('1', null); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].la, 44.5);
});
t('udaljenost i strana svijeta', () => {
  const V = env(), a = { la: 44.9, lo: 16.1 };
  assert.ok(Math.abs(V.metri(a, { la: 44.909, lo: 16.1 }) - 1000) < 5);
  assert.strictEqual(V.strana(a, { la: 45, lo: 16.1 }), 'S'); assert.strictEqual(V.strana(a, { la: 44.8, lo: 16.1 }), 'J'); assert.strictEqual(V.strana(a, { la: 44.9, lo: 16.3 }), 'I');
});
console.log(n + ' prošlo');
