'use strict';
// Kad se odjednom upisuje više vlaka (pokretanje, uvoz, vlake s papira), cijeli spisak se zapisuje
// jednom po grupi, a ne iznova za svaku vlaku: uz 80 vlaka to je bilo ~4 s zastoja na sporom telefonu.
const vm = require('node:vm'), assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
function fn(name) {
  const m = new RegExp('(?:async )?function ' + name + '\\(').exec(src); assert(m, name);
  let d = 0; for (let i = src.indexOf('{', m.index); ; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(m.index, i + 1); }
}
const c = { lokalno: 0, kes: 0 }; let kes = [{ id: 'x', nm: 'tuđa' }];
const env = { sbUser: { id: 'u' }, sbProfile: { sumarija: 's' }, getOdjel: () => '1', isReadOnly: () => false, Date, console, recOn: false, actI: 0,
  vlake: Array.from({ length: 30 }, (_, i) => ({ nm: 'T' + i, br: i, kr: 0, projektId: 'P', pts: [{ la: 44, lo: 16 }, { la: 44.1, lo: 16 }] })),
  _saveLocalVlake: () => { c.lokalno++; return true; }, _updateVlakaSyncIcon() {}, _processOfflineQueue: async () => {},
  showToast() {}, _lsOslobodi: () => 0 };
const ls = {}; let puno = false;
env.localStorage = { getItem: k => ls[k] ?? null, setItem: (k, v) => { if (puno) throw Error('kvota'); ls[k] = v; if (k === 'tvlake_ol_queue') c.zapisReda = (c.zapisReda || 0) + 1; } };
const red = () => JSON.parse(ls.tvlake_ol_queue);
vm.createContext(env); vm.runInContext(require('node:fs').readFileSync('static/js/offline-layer.js', 'utf8').replace('const _OL', 'var _OL'), env);
Object.assign(env._OL, { load: () => JSON.parse(JSON.stringify(kes)), save: (k, d) => { c.kes++; kes = d; return true; } });
vm.runInContext(['_vlakaSyncPayload', 'sbFlushVlaka', '_sbFlushVlakaImpl', '_flushVise'].map(fn).join('\n'), env);
(async () => {
  env.vlake[3].sbId = 's3'; env.vlake[4]._deleted = true;
  const r = await env._flushVise(env.vlake.map((_, i) => i));
  assert.equal(c.zapisReda, 1, 'red za slanje se zapisuje jednom');
  assert.equal(new Set(red().map(o => o._qid)).size, 29, 'svaka vlaka je u redu za slanje, obrisana nije');
  assert.equal(kes.length, 30, 'keš ima sve vlake i zadržava ono što je već bilo');
  assert(!r.includes(false));
  assert.equal(c.lokalno, 1, 'cijeli spisak se zapisuje jednom'); assert.equal(c.kes, 1, 'keš se zapisuje jednom');
  await env.sbFlushVlaka(0); assert.equal(c.lokalno, 2, 'pojedinačna vlaka se i dalje zapiše odmah'); assert.equal(c.kes, 2); assert.equal(kes.length, 30);
  env.vlake[5].color = 'red'; await env._flushVise([5, 6]);
  assert.equal(red().length, 29, 'ista vlaka se zamijeni, ne dupla'); assert.equal(red().filter(o => o.payload.boja === 'red').length, 1);
  puno = true; assert((await env._flushVise([0, 1])).includes(false), 'pun red se prijavi');
  console.log('OK upis grupe vlaka: jedan zapis, ništa izostavljeno');
})().catch(e => { console.error(e); process.exit(1); });
