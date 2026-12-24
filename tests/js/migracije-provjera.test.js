'use strict';
// Debug → "Provjera migracija": provjere moraju biti BEZ nuspojava i tačne prema SQL fajlovima.
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const src = require('./_izvor').izvor();
const fn = n => { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0, i = src.indexOf('{', m.index + m[0].length - 1); for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && !--d) break; } return src.slice(m.index, i + 1); };
const cst = (n, otv, zatv) => { const a = src.indexOf('const ' + n + ' = ' + otv); assert(a >= 0, n); return src.slice(a, src.indexOf(zatv, a) + zatv.length); };
let ok = 0; const t = (n, f) => { const r = f(); ok++; return r; };
const MIG = path.join(__dirname, '../../supabase/migrations');

const sandbox = sb => new Function('sb', 'sbUser', '_withTimeout', cst('_MIGR_PROVJERE', '[', '\n];') + '\n' + cst('_MIGR_NEPROVJERIVE', '[', '\n];') + '\n' + cst('_MIGR_NEMA', '{', '};') + '\n' + fn('_migrProbaj') + fn('_migrSazetak') + 'return {_MIGR_PROVJERE,_MIGR_NEPROVJERIVE,_migrProbaj,_migrSazetak};')(sb, { id: 'u1' }, p => p);

const e0 = sandbox({});
const P = e0._MIGR_PROVJERE;

t('svaka provjera upućuje na migraciju koja postoji', () => {
  for (const p of P) assert(fs.existsSync(path.join(MIG, p.mig + '.sql')), p.mig);
  for (const [m] of e0._MIGR_NEPROVJERIVE) assert(fs.existsSync(path.join(MIG, m + '.sql')), m);
});

// Potpis funkcije iz SQL-a: ime argumenta → tip.
const potpis = (mig, f) => {
  const s = fs.readFileSync(path.join(MIG, mig + '.sql'), 'utf8');
  const m = new RegExp('function\\s+public\\.' + f + '\\s*\\(([^)]*)\\)', 'i').exec(s);
  assert(m, f + ' u ' + mig);
  const o = {};
  m[1].split(',').map(x => x.trim()).filter(Boolean).forEach(x => { const [ime, ...tip] = x.replace(/\s+default\s+.*/i, '').split(/\s+/); o[ime] = tip.join(' ').toLowerCase(); });
  return o;
};
// Funkcije sa samo tekstualnim argumentima: provjereno čitanjem SQL-a da odbiju prazan/nepoznat ulaz
// PRIJE bilo kakvog upisa (promijeni_svoje_ime: 'Ime mora imati 2–40 znakova';
// posalji_izvjestaj_snimanja: prazan naziv → 'Neispravan naziv'; posalji_podatke_svima: 'Nepoznata vrsta podatka' poslije provjere admina).
const SAMO_TEKST = ['promijeni_svoje_ime', 'posalji_podatke_svima', 'posalji_izvjestaj_snimanja'];

t('rpc-tip: imena argumenata su tačna, a bar jedan netekstualni argument je neispravan (nema izvršenja)', () => {
  for (const p of P.filter(x => x.tip === 'rpc-tip')) {
    const sig = potpis(p.mig, p.fn);
    assert.deepEqual(Object.keys(p.args).sort(), Object.keys(sig).sort(), p.fn + ': imena argumenata');
    if (SAMO_TEKST.includes(p.fn)) { assert(Object.values(sig).every(x => x === 'text'), p.fn); continue; }
    const neispravan = Object.keys(p.args).filter(k => sig[k] !== 'text' && p.args[k] === 'x');
    assert(neispravan.length >= 1, p.fn + ': nijedan netekstualni argument nije neispravan — poziv bi se IZVRŠIO');
  }
});

t('rpc (stvarni poziv): samo funkcije za čitanje', () => {
  for (const p of P.filter(x => x.tip === 'rpc')) {
    assert(/_lista$|^kontakti_moji$|dijeljenje$/.test(p.fn), p.fn + ' nije dozvoljena za stvarni poziv');
    const s = fs.readFileSync(path.join(MIG, p.mig + '.sql'), 'utf8');
    const i = s.search(new RegExp('function\\s+public\\.' + p.fn + '\\s*\\(', 'i'));
    const tijelo = s.slice(i, s.indexOf('$$;', s.indexOf('$$', i + 10) + 2));
    assert(!/\b(insert\s+into|update\s+public|delete\s+from)\b/i.test(tijelo), p.fn + ' mijenja podatke');
  }
});

t('tabela/kolona: ime tabele i kolone postoji u SQL-u migracije', () => {
  for (const p of P.filter(x => x.tip === 'tabela' || x.tip === 'kolona')) {
    const s = fs.readFileSync(path.join(MIG, p.mig + '.sql'), 'utf8');
    if (p.tip === 'tabela') assert(new RegExp('create table (if not exists )?public\\.' + p.t, 'i').test(s), p.t);
    else assert(new RegExp('add column (if not exists )?' + p.k, 'i').test(s), p.k);
  }
});

const sbLaz = odg => ({
  from: () => ({ select: () => ({ limit: async () => odg }) }),
  rpc: async () => odg,
});

(async () => {
  const probaj = async odg => sandbox(sbLaz(odg))._migrProbaj({ tip: 'tabela', t: 'x' });
  assert.equal((await probaj({ error: null })).st, 'ok'); ok++;
  assert.equal((await probaj({ error: { code: 'PGRST205', message: 'nema tabele' } })).st, 'fali'); ok++;
  assert.equal((await probaj({ error: { code: '42P01' } })).st, 'fali'); ok++;
  assert.equal((await probaj({ error: { code: '42501', message: 'permission denied' } })).st, 'ok'); ok++;   // postoji, RLS odbio
  assert.equal((await probaj({ error: { message: 'TypeError: Failed to fetch' } })).st, 'nepoznato'); ok++;  // mreža ≠ fali
  const rpc = async odg => sandbox(sbLaz(odg))._migrProbaj({ tip: 'rpc-tip', fn: 'f', args: {} });
  assert.equal((await rpc({ error: { code: 'PGRST202', message: 'Could not find the function' } })).st, 'fali'); ok++;
  assert.equal((await rpc({ error: { code: '22P02', message: 'invalid input syntax for type uuid' } })).st, 'ok'); ok++;
  const baca = sandbox({ from: () => ({ select: () => ({ limit: () => { throw new Error('timeout 12000ms'); } }) }) });
  assert.equal((await baca._migrProbaj({ tip: 'tabela', t: 'x' })).st, 'nepoznato'); ok++;
  // args kao funkcija (korisnikov id)
  let primljeno; const e = sandbox({ rpc: async (f, a) => { primljeno = a; return { error: null }; } });
  await e._migrProbaj({ tip: 'rpc', fn: 'f', args: () => ({ p_user: 'u1' }) }); assert.deepEqual(primljeno, { p_user: 'u1' }); ok++;

  // sažetak: migracija "fali" ako i jedna njena provjera fali
  const sz = e._migrSazetak([{ p: { mig: 'a', opis: 'x' }, st: 'ok' }, { p: { mig: 'a', opis: 'y' }, st: 'fali' }, { p: { mig: 'b', opis: 'z' }, st: 'nepoznato' }]);
  assert.deepEqual(sz.map(m => [m.mig, m.fali.length, m.nepoznato]), [['a', 1, 0], ['b', 0, 1]]); ok++;

  // Prikaz kartice (lažni DOM): nije-admin ništa, admin vidi šta fali i dugme.
  const render = (admin, rez, radi) => {
    const el = { innerHTML: '' };
    new Function('document', 'sbProfile', '_escHtml', '_migrRez', '_migrRadi', 'showToast', cst('_MIGR_NEPROVJERIVE', '[', '\n];') + fn('_migrSazetak') + fn('_migrRender') + 'return _migrRender();')(
      { getElementById: () => el }, { is_admin: admin }, x => String(x), rez, radi, () => {});
    return el.innerHTML;
  };
  assert.equal(render(false, null, false), ''); ok++;
  const rez = { at: Date.now(), rez: [{ p: { mig: '20261124_radno_mjesto', opis: 'spisak radnih mjesta' }, st: 'fali' }, { p: { mig: '20261123_pripadnost_sumarija', opis: 'x' }, st: 'ok' }] };
  const h = render(true, rez, false);
  assert(/Nedostaje 1/.test(h) && /20261124_radno_mjesto\.sql/.test(h) && !/20261123_pripadnost_sumarija\.sql<\/b>/.test(h) && /Provjeri migracije/.test(h) && /Kopiraj spisak/.test(h)); ok++;
  assert(/Sve provjerive migracije su pokrenute/.test(render(true, { at: 1, rez: [{ p: { mig: 'a', opis: 'x' }, st: 'ok' }] }, false))); ok++;
  assert(/Još nije provjereno/.test(render(true, null, false))); ok++;
  console.log(ok + ' prošlo, 0 palo');
})().catch(e => { console.error(e); process.exit(1); });
