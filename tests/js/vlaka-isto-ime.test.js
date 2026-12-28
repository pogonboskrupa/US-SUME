'use strict';
// 23.12.2026: poslije nestanka lokalnih vlaka brojanje kreće od T1, a slanje je pregazilo jučerašnju T1 na serveru.
const vm = require('node:vm'), assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const a = src.search(new RegExp('(?:async )?function ' + n + '\\(')); assert(a >= 0, n); let d = 0; for (let i = src.indexOf('{', src.indexOf(')', a)); ; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(a, i + 1); } };
const trasa = (x, n = 20) => Array.from({ length: n }, (_, i) => ({ la: 44.9 + i * 1e-4, lo: 16 + x, al: 200 }));
function setup(db) {
  const toasts = [], e = { console, sbUser: { id: 'S' }, vlake: [], showToast: m => toasts.push(m), localStorage: { setItem() {}, getItem: () => null }, _OL: { QUEUE: 'q', loadQueue: () => [] }, _saveLocalVlake: () => true, _updateVlakaSyncIcon() {}, db, prije: null };
  e.sb = { from() { const c = { m: 'select', f: [] }; const q = { select: () => q, eq: (k, v) => { c.f.push(r => (r[k] ?? null) === v); return q; }, is: (k, v) => { c.f.push(r => (r[k] ?? null) === v); return q; }, maybeSingle: () => { c.s = 1; return q; }, insert: p => { c.m = 'insert'; c.p = p; return q; }, update: p => { c.m = 'update'; c.p = p; return q; },
    then(ok) { if (e.prije) e.prije(c); let rows = db.filter(r => c.f.every(f => f(r)));
      const isti = (r, p) => db.some(x => x !== r && x.nm === (p.nm ?? r.nm) && x.projekt_id === (p.projekt_id ?? r.projekt_id) && x.korisnik_id === (p.korisnik_id ?? r.korisnik_id));
      if (c.m === 'insert') { if (isti(null, c.p)) return ok({ data: null, error: { code: '23505' } }); rows = [{ ...c.p, id: 'n' + db.length, rev: 1 }]; db.push(rows[0]); }
      if (c.m === 'update') { if (rows.some(r => isti(r, c.p))) return ok({ data: null, error: { code: '23505' } }); rows.forEach(r => Object.assign(r, c.p, { rev: (r.rev || 0) + 1 })); }
      return ok({ data: c.s ? (rows[0] ? { ...rows[0] } : null) : rows, error: null }); } }; return q; } };
  e.calcL = p => p.length;
  vm.createContext(e); vm.runInContext(['_jsonKanon', '_vlakaIstiSadrzaj', '_vlakaIstaTrasa', '_vlakaMjestoNaServeru', '_vlakaKonflikt', '_syncVlakaOperation'].map(fn).join('\n'), e);
  return { e, toasts };
}
const red = (nm, pts, x) => ({ id: 'stara-' + nm, rev: 1, korisnik_id: 'S', projekt_id: 'P', nm, br: 1, kr: 0, pts, updated_at: '2026-12-22T10:00:00Z', ...x });
const nova = (nm, pts) => ({ payload: { korisnik_id: 'S', projekt_id: 'P', nm, br: 1, kr: 0, pts, updated_at: '2026-12-23T10:00:00Z' } });
const testovi = [];
const t = (n, f) => testovi.push([n, f]);
t('druga vlaka istog imena se ne prepisuje: stara ostaje pod imenom sa datumom', async () => {
  const stara = trasa(0), db = [red('T1', stara)], h = setup(db);
  assert.equal(await h.e._syncVlakaOperation(nova('T1', trasa(.01))), null);
  assert.equal(db.length, 2); assert.deepEqual(db[0].pts, stara); assert.equal(db[0].nm, 'T1 (22-12)'); assert(!db[0].nm.includes('.'));
  assert.equal(db[1].nm, 'T1'); assert.deepEqual(db[1].pts, trasa(.01)); assert(/sačuvana je kao/.test(h.toasts[0]));
});
t('ime sa datumom već zauzeto: uzima sljedeće', async () => {
  const db = [red('T1', trasa(0)), red('T1 (22-12)', trasa(.02))], h = setup(db);
  assert.equal(await h.e._syncVlakaOperation(nova('T1', trasa(.01))), null);
  assert.deepEqual(db.map(r => r.nm), ['T1 (22-12 b)', 'T1 (22-12)', 'T1']);
});
t('ista vlaka bez ID-ja (izgubljen odgovor, produžena) se i dalje samo osvježi', async () => {
  const db = [red('T1', trasa(0))], h = setup(db);
  assert.equal(await h.e._syncVlakaOperation(nova('T1', trasa(0, 40))), null);
  assert.equal(db.length, 1); assert.equal(db[0].pts.length, 40); assert.equal(db[0].nm, 'T1');
});
t('utrka: red istog imena nastane između provjere i upisa', async () => {
  const db = [], h = setup(db); h.e.prije = c => { if (c.m === 'insert' && !db.length) db.push(red('T1', trasa(0))); };
  assert.equal(await h.e._syncVlakaOperation(nova('T1', trasa(.01))), null);
  assert.deepEqual(db.map(r => r.nm), ['T1 (22-12)', 'T1']); assert.deepEqual(db[0].pts, trasa(0));
});
t('učitavanje: neposlana T1 druge trase ne preuzima ID ni sadržaj sa servera', () => {
  const f = fn('_applyVlakeRows'), e = { sbUser: { id: 'S' }, _OL: { loadQueue: () => [{ type: 'upsert_vlaka', payload: { nm: 'T1', projekt_id: 'P', pts: trasa(.01) } }] }, _vlakaUToku: () => false,
    rndList() {}, updateVlakaLabel() {}, _syncIbr() {}, _updFabVisibility() {}, _updVlakeMapVisibility() {}, vlake: [{ nm: 'T1', projektId: 'P', pts: trasa(.01), sbId: null, poly: { setLatLngs() {}, setStyle() {} } }] };
  vm.createContext(e); vm.runInContext(fn('_vlakaIstaTrasa') + f, e);
  e._applyVlakeRows([red('T1', trasa(0))]);
  assert.equal(e.vlake.length, 1); assert.equal(e.vlake[0].sbId, null); assert.deepEqual(e.vlake[0].pts, trasa(.01));
  e.vlake[0].pts = trasa(0, 30); e._OL.loadQueue = () => []; e._applyVlakeRows([red('T1', trasa(0, 35), { updated_at: '2026-12-24' })]);
  assert.equal(e.vlake[0].sbId, 'stara-T1');
});
const uredjena = x => ({ payload: { id: 'stara-T1', korisnik_id: 'S', projekt_id: 'P', nm: 'T1', br: 1, kr: 0, pts: trasa(0, 30), updated_at: '2026-12-23' }, knownRev: 1, ...x });
t('sukob kaže razlog; „Pošalji moju” prepisuje noviju verziju', async () => {
  const db = [red('T1', trasa(0, 25), { rev: 5 })], h = setup(db);
  const err = await h.e._syncVlakaOperation(uredjena());
  assert.equal(err.code, 'LOCAL_CONFLICT'); assert(/novija verzija/.test(err.message), err.message); assert.equal(db[0].pts.length, 25);
  assert.equal(await h.e._syncVlakaOperation(uredjena({ _mojom: true })), null);
  assert.equal(db.length, 1); assert.equal(db[0].pts.length, 30);
});
t('obrisana na serveru: razlog, a „Pošalji moju” je upisuje ponovo i telefon dobija novi ID', async () => {
  const db = [], h = setup(db); h.e.vlake.push({ nm: 'T1', sbId: 'stara-T1', projektId: 'P' });
  assert(/više nema/.test((await h.e._syncVlakaOperation(uredjena())).message)); assert.equal(db.length, 0);
  assert.equal(await h.e._syncVlakaOperation(uredjena({ _mojom: true })), null);
  assert.equal(db.length, 1); assert.equal(h.e.vlake[0].sbId, db[0].id); assert.equal(db[0].id === undefined, false);
});
(async () => { let p = 0; for (const [n, f] of testovi) try { await f(); console.log('OK ' + n); } catch (x) { p++; console.error('PAO ' + n, x); } if (p) process.exitCode = 1; })();
