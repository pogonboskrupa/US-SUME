'use strict';
// v5.0.7: osiroćen native GPS journal i ostaci uklonjenih sekcija u localStorage-u.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0, i = src.indexOf('{', m.index + m[0].length - 1); for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && !--d) break; } return src.slice(m.index, i + 1); };
let ok = 0; const t = (n, f) => { f(); ok++; };
const mkLS = o => { const st = { ...o }; return { st, get length() { return Object.keys(st).length; }, key: i => Object.keys(st)[i] ?? null, getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); }, removeItem: k => { delete st[k]; } }; };
const env = (ls, extra = {}) => {
  const dbg = [];
  const api = new Function('localStorage', 'recOn', '_tragOn', '_dozGpsOn', '_debugUpsert', 'AndroidGps', 'AndroidUpdate',
    'const _NATIVE_JOURNAL_SIROCE_MS = 6 * 3600 * 1000;\n' + fn('_nativeJournalStat') + fn('_nativeJournalSiroce') + fn('_ostaciUklonjenihFunkcija') +
    'return {_nativeJournalStat,_nativeJournalSiroce,_ostaciUklonjenihFunkcija};')(ls, extra.recOn || false, false, false, (...a) => dbg.push(a), 'AndroidGps' in extra ? extra.AndroidGps : {}, extra.AndroidUpdate);
  return { ...api, dbg };
};
const journal = (tMs, n) => JSON.stringify([{ token: 'a', raw: Array.from({ length: n }, (_, i) => JSON.stringify({ t: tMs + i * 1000, la: 44.9, lo: 16.1 })).join('\n') }]);
const SAT = 3600 * 1000;

t('stat: broji pakete, tačke i vremenski raspon', () => {
  const T = Date.now() - 10 * SAT, e = env(mkLS({ tvlake_native_journal: journal(T, 5) }));
  const s = e._nativeJournalStat();
  assert.equal(s.batches, 1); assert.equal(s.tacaka, 5); assert.equal(s.prvi, T); assert.equal(s.zadnji, T + 4000);
  assert.equal(env(mkLS({}))._nativeJournalStat(), null);
});
t('star journal bez snimka i bez snimanja se odbacuje i bilježi u Debug', () => {
  const ls = mkLS({ tvlake_native_journal: journal(Date.now() - 30 * SAT, 20), drugo: 'x' }), e = env(ls);
  assert.equal(e._nativeJournalSiroce(), true);
  assert.equal('tvlake_native_journal' in ls.st, false); assert.equal(ls.st.drugo, 'x');
  assert.equal(e.dbg.length, 1); assert(/20 tačaka/.test(e.dbg[0][2]));
});
t('svjež journal (< 6 h) se zadržava', () => {
  const ls = mkLS({ tvlake_native_journal: journal(Date.now() - 1 * SAT, 5) });
  assert.equal(env(ls)._nativeJournalSiroce(), false); assert('tvlake_native_journal' in ls.st);
});
t('dok snima, journal se ne dira ni ako je star', () => {
  const ls = mkLS({ tvlake_native_journal: journal(Date.now() - 30 * SAT, 5) });
  assert.equal(env(ls, { recOn: true })._nativeJournalSiroce(), false); assert('tvlake_native_journal' in ls.st);
});
t('oštećen journal (nije niz) bez vremena se odbacuje, ne baca', () => {
  const ls = mkLS({ tvlake_native_journal: '{pokvareno' });
  assert.equal(env(ls)._nativeJournalSiroce(), true); assert.equal('tvlake_native_journal' in ls.st, false);
});
t('ostaci Požara: samo u APK-u, samo prefiks tvlake_pozari_', () => {
  const o = { tvlake_pozari_arhiva: 'a', tvlake_pozari_god_cache: 'b', tvlake_tragovi: 'c', pozari_tudi: 'd' };
  const ls = mkLS(o); assert.equal(env(ls)._ostaciUklonjenihFunkcija(), 2);
  assert.deepEqual(Object.keys(ls.st).sort(), ['pozari_tudi', 'tvlake_tragovi']);
  const web = mkLS(o); assert.equal(env(web, { AndroidGps: undefined })._ostaciUklonjenihFunkcija(), 0); assert.equal(Object.keys(web.st).length, 4);
});
t('_crashCheck zove odbacivanje na putu bez snimaka; korak ostaci je u startupu', () => {
  assert(/if \(!snapV && !snapT && !snapD\) \{ _nativeJournalSiroce\(\); globalThis\._gpsServisUgasi\?\.\(\); return; \}/.test(src));
  assert(/korak\('ostaci',\s*\(\) => \{ _ostaciUklonjenihFunkcija\(\); \}\);/.test(src));
});
console.log('✔ ' + ok + ' testova');
