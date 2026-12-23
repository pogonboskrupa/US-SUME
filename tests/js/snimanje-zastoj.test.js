// v6.1.2: tokom snimanja vlake puni upis (keš + red za slanje) ide najviše jednom u 30 s,
// a zum karte ne sastavlja skrivenu listu projekta.
'use strict';
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const a = src.indexOf('function ' + n + '('); assert.ok(a >= 0, n); let d = 0;
  for (let i = src.indexOf('{', a); i < src.length; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(a, i + 1); } };
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

function hod(recOn, sekundi) {
  let sad = 0, tajmeri = new Map(), id = 0; const upisi = [];
  const api = new Function('setTimeout', 'clearTimeout', 'Date', 'vlake', 'recOn', 'actI', 'sbFlushVlaka',
    'const _vlakaSaveTimers={};' + fn('scheduleVlakaSave') + 'return scheduleVlakaSave;')(
    (f, ms) => { tajmeri.set(++id, { f, u: sad + ms }); return id; }, k => tajmeri.delete(k), { now: () => sad },
    [{}, {}], recOn, 0, i => upisi.push([i, sad]));
  for (; sad <= sekundi * 1000; sad += 500) {
    for (const [k, x] of [...tajmeri]) if (x.u <= sad) { tajmeri.delete(k); x.f(); }
    if (sad % 3000 === 0) api(0);   // tačka svake 3 s — tempo hoda
  }
  return upisi;
}
t('snimanje 5 minuta: ~10 upisa, ne ~100', () => {
  const n = hod(true, 300).length;
  assert.ok(n >= 8 && n <= 11, 'upisa: ' + n);
});
t('bez snimanja ostaje kratko čekanje', () => { assert.ok(hod(false, 300).length > 80); });
t('skrivena lista projekta se ne crta na zum', () => {
  assert.match(fn('_projektVlakeRender'), /_activeTab!=='projekat'&&el\.offsetParent===null\)return/);
  assert.match(fn('_vlakaStilApply'), /_projektVlakeRender\(\)/);
});
t('krug tačnosti i živi trag imaju svoj canvas', () => {
  assert.match(fn('onP'), /renderer:_zivaRenderer\('overlayPane'\)/);
  assert.equal(src.match(/_tragLiveStil\(\), renderer: _zivaRenderer\('tragMsrLines'\)/g).length, 2);
});
console.log(ok + ' testova prošlo');
