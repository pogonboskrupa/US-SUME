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
t('projekti se ne nude (izričit zahtjev): ni bez upita ni po broju', () => {
  const V = env({ _aktivniProjektId: 'a', _projekti: [{ id: 'a', odjel: '105', gj: 'A' }], _projGranica: () => kv(44.9, 16.1), _tacke: [{ la: 44.9, lo: 16.1, nm: 'Rampa' }] });
  assert.deepStrictEqual(Array.from(V.ciljevi('', null), c => c.naziv), ['Rampa']);
  assert.strictEqual(V.ciljevi('105', null).length, 0);
});
t('bez upita: vozilo, pa najbliža tačka; dijakritika ne smeta pretrazi', () => {
  const V = env({ _tacke: [{ la: 44, lo: 16, nm: 'Daleko' }, { la: 44.9, lo: 16.1, nm: 'Čardak' }, { la: 44.8, lo: 16, nm: 'Vozilo' }] });
  const ja = { la: 44.9, lo: 16.1 };
  assert.deepStrictEqual(Array.from(V.ciljevi('', ja), c => c.naziv), ['Vozilo', 'Čardak', 'Daleko']);
  assert.strictEqual(V.ciljevi('cardak', ja)[0].naziv, 'Čardak');
});
const proj4 = require('../../static/libs/proj4.js');
const TW = '+ellps=bessel +towgs84=682,-203,480,0,0,0,0 +units=m +no_defs';
proj4.defs('EPSG:31276', '+proj=tmerc +lat_0=0 +lon_0=18 +k=0.9999 +x_0=6500000 +y_0=0 ' + TW);
proj4.defs('EPSG:31275', '+proj=tmerc +lat_0=0 +lon_0=15 +k=0.9999 +x_0=5500000 +y_0=0 ' + TW);
t('koordinate: svaki sistem vraća isto mjesto, u svakom zapisu broja', () => {
  const V = env({ proj4 }), P = { la: 44.8812, lo: 16.1503 }, blizu = c => { assert.ok(!c.greska, c.greska); assert.ok(V.metri(P, c) < 1.5, JSON.stringify(c)); };
  for (const [sis, epsg] of [['z5', 'EPSG:31275'], ['z6', 'EPSG:31276']]) {
    const [y, x] = proj4('EPSG:4326', epsg, [P.lo, P.la]).map(Math.round), g = (n, z) => String(n).replace(/\B(?=(\d{3})+$)/g, z);
    for (const f of [String, n => g(n, ' '), n => g(n, '.'), n => g(n, ','), n => n + ',4', n => g(n, '.') + ',4', n => g(n, '\u00a0')]) blizu(V.koordinate(f(y), f(x), sis));
    blizu(V.koordinate(x, y, sis));   // zamijenjen redoslijed
  }
  blizu(V.koordinate('44,8812', '16,1503', 'wgs')); blizu(V.koordinate('16.1503', '44.8812', 'wgs'));
  blizu(V.koordinate('44°52\'52,3"', '16°9\'1,1"', 'wgs'));
});
t('koordinate: pogrešan sistem ili broj se kaže, ne vodi na krivo mjesto', () => {
  const V = env({ proj4 }), g = (a, b, s) => V.koordinate(a, b, s).greska || '';
  assert.match(g('5590828', '4970500', 'z6'), /zone 5.*MGI zona 6/); assert.match(g('6354000', '4970500', 'z5'), /zone 6/);
  assert.match(g('6354000', '4970500', 'wgs'), /WGS 84/); assert.match(g('44,88', '16,15', 'z6'), /stepeni/);
  assert.match(g('635400', '4970500', 'z6'), /7 cifara/); assert.match(g('', '4970500', 'z6'), /Upiši/); assert.match(g('48,2', '16,3', 'wgs'), /izvan/);
  assert.match(g('44°75\'', '16°9\'', 'wgs'), /Upiši/);
});
t('udaljenost i strana svijeta', () => {
  const V = env(), a = { la: 44.9, lo: 16.1 };
  assert.ok(Math.abs(V.metri(a, { la: 44.909, lo: 16.1 }) - 1000) < 5);
  assert.strictEqual(V.strana(a, { la: 45, lo: 16.1 }), 'S'); assert.strictEqual(V.strana(a, { la: 44.8, lo: 16.1 }), 'J'); assert.strictEqual(V.strana(a, { la: 44.9, lo: 16.3 }), 'I');
});
console.log(n + ' prošlo');
