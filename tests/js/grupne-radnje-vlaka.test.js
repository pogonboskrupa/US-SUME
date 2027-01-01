'use strict';
// Premještanje i brisanje više vlaka: jedan zapis po grupi, i sve ili ništa kad upis ne uspije.
const vm = require('node:vm'), fs = require('node:fs'), assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
function fn(name) {
  const m = new RegExp('(?:async )?function ' + name + '\\(').exec(src); assert(m, name);
  let d = 0; for (let i = src.indexOf('{', m.index); ; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(m.index, i + 1); }
}
function setup(n = 20) {
  const ls = {}, c = {};
  const env = { sbUser: { id: 'u' }, sbProfile: { sumarija: 's' }, getOdjel: () => '1', isReadOnly: () => false, Date, console, recOn: false, actI: 0, _serverSaljem: false,
    showToast() {}, _escHtml: String, _updSyncBadge() {}, _updateVlakaSyncIcon() {}, updateVlakaLabel() {}, rndList() {}, updProjStats() {}, _processOfflineQueue: async () => {},
    localStorage: { getItem: k => ls[k] ?? null, setItem(k, v) { if (env.puno && k === env.puno) throw Error('kvota'); ls[k] = v; c[k] = (c[k] || 0) + 1; }, removeItem: k => delete ls[k] } };
  env.vlake = Array.from({ length: n }, (_, i) => ({ nm: 'T' + (i + 1), br: i + 1, kr: 0, projektId: 'P', sbId: i % 2 ? 's' + i : null, rev: i % 2 ? 1 : null, pts: [{ la: 44, lo: 16 + i }, { la: 44.1, lo: 16 }] }));
  env._saveLocalVlake = () => { c.lokalno = (c.lokalno || 0) + 1; return !env.lokalnoPada; };
  vm.createContext(env); vm.runInContext(fs.readFileSync('static/js/offline-layer.js', 'utf8').replace('const _OL', 'var _OL'), env);
  vm.runInContext(['_vlakaSyncPayload', 'sbFlushVlaka', '_sbFlushVlakaImpl', '_flushVise', '_impNormalName', 'renameVlaka', '_vlPreimenujVise', 'sbDeleteVlaka', '_sbDeleteVise', '_redUkloni'].map(fn).join('\n'), env);
  const red = () => JSON.parse(ls.tvlake_ol_queue || '[]');
  return { env, c, red, cist: () => Object.keys(c).forEach(k => delete c[k]) };
}
(async () => {
  let h = setup(); const { env } = h; await env._flushVise(env.vlake.map((_, i) => i)); h.cist();
  assert.equal(await env._vlPreimenujVise(env.vlake.map(v => ({ v, nm: v.nm })), 'Q'), true);
  assert(env.vlake.every(v => v.projektId === 'Q')); assert.equal(h.red().length, 20); assert(h.red().every(o => o.payload.projekt_id === 'Q'), 'ništa ne ostaje u starom projektu');
  assert(h.c.tvlake_ol_queue <= 2 && h.c.tvlake_ol_vlake <= 2 && h.c.lokalno <= 3, JSON.stringify(h.c));
  assert.equal(env._OL.load(env._OL.VLAKE).length, 20, 'keš bez duplih');
  // zamjena naziva unutar grupe: T1 → T2, T2 → T1
  const [a, b] = env.vlake; assert.equal(await env._vlPreimenujVise([{ v: a, nm: 'T2' }, { v: b, nm: 'T1' }]), true);
  assert.deepEqual([a.nm, a.br, b.nm, b.br], ['T2', 2, 'T1', 1]); assert.equal(h.red().length, 20);
  assert.equal(h.red().find(o => o.payload.nm === 'T2').payload.pts[0].lo, 16, 'trasa ide uz svoju vlaku');
  assert.equal(h.red().find(o => o.payload.id === 's1').payload.nm, 'T1');
  // zauzet naziv i dupli u grupi: ništa se ne mijenja
  assert.equal(await env._vlPreimenujVise([{ v: a, nm: 'T50' }, { v: b, nm: 'T3' }]), false); assert.equal(a.nm, 'T2');
  assert.equal(await env._vlPreimenujVise([{ v: a, nm: 'T60' }, { v: b, nm: 't60' }]), false); assert.equal(a.nm, 'T2');
  // upis ne uspije: sve se vraća
  env.puno = 'tvlake_ol_queue'; assert.equal(await env._vlPreimenujVise(env.vlake.map(v => ({ v, nm: v.nm })), 'R'), false); assert(env.vlake.every(v => v.projektId === 'Q')); env.puno = null;
  env.lokalnoPada = true; assert.equal(await env.renameVlaka(0, 'T77'), false); assert.equal(a.nm, 'T2'); env.lokalnoPada = false;
  assert.equal(await env.renameVlaka(0, 'T77'), true); assert.equal(a.nm, 'T77'); assert.equal(h.red().length, 20);
  // brisanje
  h.red(); const q = h.red(); q.find(o => o.payload.nm === 'T77')._pokusano = true; env.localStorage.setItem('tvlake_ol_queue', JSON.stringify(q)); h.cist();
  const van = env.vlake.slice(0, 10); await env._sbDeleteVise(van);
  const r = h.red(), br = r.filter(o => o.type === 'delete_vlaka');
  assert.equal(r.filter(o => o.type === 'upsert_vlaka').length, 10, 'neposlana obrisana vlaka više ne može otići');
  assert.equal(br.length, 6, 'pet sa servera i jedna čiji je odgovor možda izgubljen'); assert(br.some(o => o.payload.id === null && o.payload.nm === 'T77'));
  assert(van.every(v => v._deleted)); assert.equal(env._OL.load(env._OL.VLAKE).length, 10);
  assert(h.c.tvlake_ol_queue <= 2 && h.c.tvlake_ol_vlake <= 1, JSON.stringify(h.c));
  console.log('OK grupne radnje: jedan zapis, sve ili ništa');
})().catch(e => { console.error(e); process.exit(1); });
