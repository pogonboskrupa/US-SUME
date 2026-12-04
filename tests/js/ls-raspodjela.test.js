'use strict';
// Debug → "Lokalna pohrana": raspodjela localStorage po ključevima (v5.0.6).
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0, i = src.indexOf('{', m.index + m[0].length - 1); for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && !--d) break; } return src.slice(m.index, i + 1); };
const mk = store => {
  const keys = Object.keys(store);
  const localStorage = { get length() { return keys.length; }, key: i => keys[i], getItem: k => store[k] };
  return new Function('localStorage', fn('_lsRaspodjela') + 'return _lsRaspodjela;')(localStorage);
};
let ok = 0; const t = (n, f) => { f(); ok++; };

t('sortira po veličini, ukupno je zbir, porodice grupišu prefiks', () => {
  const r = mk({ tvlake_doz_a: 'x'.repeat(5000), tvlake_doz_b: 'y'.repeat(3000), tvlake_tragovi: 'z'.repeat(1000), mali: 'q' })(10);
  assert.equal(r.broj, 4);
  assert.equal(r.redovi[0].k, 'tvlake_doz_a');
  assert(r.redovi[0].kb >= r.redovi[1].kb);
  assert.equal(r.porodice[0].k, 'tvlake_doz');
  assert(Math.abs(r.porodice[0].kb - (r.redovi[0].kb + r.redovi[1].kb)) < 0.2);
  const zbir = r.redovi.reduce((a, x) => a + x.kb, 0);
  assert(Math.abs(r.ukupnoKB - zbir) <= 1);
});
t('UTF-16: ključ+vrijednost se broje sa 2 bajta po znaku (isto kao _lsZauzetoKB)', () => {
  const r = mk({ k: 'a'.repeat(1023) })(5);   // 1024 znaka = 2048 B = 2 KB
  assert.equal(r.redovi[0].kb, 2);
});
t('kapa n i prazan localStorage', () => {
  const o = {}; for (let i = 0; i < 30; i++) o['k' + i] = 'v'.repeat(i);
  assert.equal(mk(o)(5).redovi.length, 5);
  assert.equal(mk({})(5).broj, 0);
});
t('pristup koji baca (privatni prozor) vraća null, ne ruši', () => {
  const f = new Function('localStorage', fn('_lsRaspodjela') + 'return _lsRaspodjela;')({ get length() { throw new Error('x'); } });
  assert.equal(f(5), null);
});
t('kartica je u Debug panelu i zove se iz iscrtavanja', () => {
  assert(/id="ls-card"/.test(src));
  assert(/try \{ _lsRender\(\); \} catch\(e\) \{\}/.test(src));
});
console.log('✔ ' + ok + ' testova');
