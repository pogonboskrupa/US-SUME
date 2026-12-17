// v5.7.8: Upravljanje projektima — pogledi liste (_pmGrupisi) i izbor šumarije.
'use strict';
const assert = require('node:assert');
const HTML = require('./_izvor').izvor();
function extractFn(name) {
  const start = HTML.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'nije nađena ' + name);
  let i = HTML.indexOf('{', start), d = 0;
  for (; i < HTML.length; i++) { if (HTML[i] === '{') d++; else if (HTML[i] === '}' && --d === 0) return HTML.slice(start, i + 1); }
  throw new Error('nezatvorena ' + name);
}
const src = 'const _PM_MJESECI = ' + HTML.match(/const _PM_MJESECI = (\[[^\]]*\]);/)[1] + ';\n' + extractFn('_pmGrupisi') + '\n' + extractFn('_pmZadnjiRad') + '\nreturn {_pmGrupisi,_pmZadnjiRad};';
const { _pmGrupisi, _pmZadnjiRad } = new Function(src)();
let pali = 0, prosli = 0;
const t = (n, f) => { try { f(); prosli++; console.log('  ✔ ' + n); } catch (e) { pali++; console.log('  ✘ ' + n + '\n    ' + e.message); } };
const NOW = Date.parse('2026-12-17T12:00:00Z'), D = 86400000;
const it = (id, sum, gj, datum, owner, dana, km) => ({ r: { id, gj, datum }, owner, sumarija: sum, zadnja: dana == null ? null : NOW - dana * D, len: (km || 1) * 1000 });
const items = [
  it('a', 'Cazin', 'GJ1', '2026-12-10', 'Ana', 0.2, 2),
  it('b', 'Cazin', 'GJ2', '2026-11-03', 'Boris', 5, 3),
  it('c', 'Krupa', 'GJ1', '2026-11-20', 'Ana', 40, 1),
  it('d', 'Krupa', '', '2025-01-02', 'Ceca', null, 4),
];
const ids = g => g.map(x => x.stavke.map(s => s.r.id).join(''));

t('Po kreiranju: mjesečna zaglavlja, najnovije prvo', () => {
  const g = _pmGrupisi(items, 'kreiranje', { now: NOW });
  assert.deepStrictEqual(g.map(x => x.naslov), ['Decembar 2026', 'Novembar 2026', 'Januar 2025']);
  assert.deepStrictEqual(ids(g), ['a', 'cb', 'd']);
});
t('Po radu: Danas / Ove sedmice / Ranije / Bez rada', () => {
  const g = _pmGrupisi(items, 'rad', { now: NOW });
  assert.deepStrictEqual(g.map(x => x.naslov), ['Danas', 'Ove sedmice', 'Ranije', 'Bez rada']);
  assert.deepStrictEqual(ids(g), ['a', 'b', 'c', 'd']);
});
t('Po radu: prazne grupe se ne prikazuju', () => {
  const g = _pmGrupisi([items[0]], 'rad', { now: NOW });
  assert.strictEqual(g.length, 1);
});
t('Po projektantu unutar šumarije (admin): šumarija pa projektant, sa zbirom km', () => {
  const g = _pmGrupisi(items, 'projektant', { now: NOW, skupSum: true });
  assert.deepStrictEqual(g.map(x => (x.sum ? '#' : '') + x.naslov), ['#Cazin', 'Ana', 'Boris', '#Krupa', 'Ana', 'Ceca']);
  assert.ok(/1 projekat · 2\.0 km/.test(g[1].podnaslov), g[1].podnaslov);
});
t('Po projektantu bez šumarije (jedna šumarija): samo projektanti', () => {
  const g = _pmGrupisi(items.filter(x => x.sumarija === 'Cazin'), 'projektant', { now: NOW });
  assert.deepStrictEqual(g.map(x => x.naslov), ['Ana', 'Boris']);
});
t('Po GJ: šumarija → GJ, "Bez GJ" za prazan', () => {
  const g = _pmGrupisi(items, 'gj', { now: NOW, skupSum: true });
  assert.deepStrictEqual(g.map(x => x.naslov), ['Cazin', 'GJ GJ1', 'GJ GJ2', 'Krupa', 'GJ GJ1', 'Bez GJ']);
});
t('Po GJ bez skupSum nema zaglavlja šumarije', () => {
  const g = _pmGrupisi(items, 'gj', { now: NOW });
  assert.ok(!g.some(x => x.sum));
});
t('Nijedna stavka se ne gubi ni ne duplira u svim pogledima', () => {
  for (const v of ['gj', 'kreiranje', 'rad', 'projektant']) {
    const g = _pmGrupisi(items, v, { now: NOW, skupSum: true });
    assert.strictEqual(g.reduce((n, x) => n + x.stavke.length, 0), 4, v);
  }
});
t('Datum bez oblika YYYY-MM ide u "Bez datuma"', () => {
  const g = _pmGrupisi([it('x', 'S', '', 'nepoznato', 'A', 1)], 'kreiranje', { now: NOW });
  assert.strictEqual(g[0].naslov, 'Bez datuma');
});
t('_pmZadnjiRad: nevažeće vrijeme daje prazno', () => {
  assert.strictEqual(_pmZadnjiRad(null), '');
  assert.strictEqual(_pmZadnjiRad(NaN), '');
  assert.strictEqual(_pmZadnjiRad(Date.now()), 'danas');
});
console.log(prosli + ' prošlo, ' + pali + ' palo');
process.exit(pali ? 1 : 0);
