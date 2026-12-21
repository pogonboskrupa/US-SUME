// v5.6.1: odlazni red — sam se ponavlja samo kad zahtjev sigurno nije otišao; nepotvrđeno samo ručno.
const assert = require('assert');
const src = require('./_izvor').izvor();
const a = src.indexOf('// ── Odlazni red (v5.6.1) ──'), b = src.indexOf('// ── Grupne radnje u Fajlovima');
assert(a > 0 && b > a);
function mk(o = {}) {
  const ls = { d: {}, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = String(v); } };
  const idb = new Map(), log = { rpc: [], poslano: [], toasts: [] };
  const env = {
    localStorage: ls, sbUser: { id: 'u1' }, sbProfile: { ime: 'A' },
    navigator: { onLine: o.onLine !== false },
    sb: { rpc: async (fn, p) => { log.rpc.push(p); if (o.rpc) return o.rpc(p, log.rpc.length); return { data: 'srv-' + log.rpc.length, error: null }; } },
    _kmlcSave: async (k, v) => { idb.set(k, v); return true; }, _kmlcGet: async k => idb.get(k), _kmlcDelete: async k => { idb.delete(k); },
    showToast: m => log.toasts.push(m), _withTimeout: p => p, _netKvalitet: () => o.kvalitet || 'dobra', _mrezaProbaj: () => true, _mrezaSila: () => {},
    _isNetworkErr: e => !e.code, _poslaniDodaj: (...x) => log.poslano.push(x), _dlgConfirm: async () => true, _sesijaPinom: async () => true,
    _primljeniRender: () => {}, document: { getElementById: () => null, activeElement: null }, window: { addEventListener() {} }
  };
  const api = new Function(...Object.keys(env), src.slice(a, b) + ';return {_odlKlasa,_odlDodaj,_odlUcitaj,_odlSpremi,_odlPokusaj,_odlBezVeze,_ODL_MAX};')(...Object.values(env));
  return { api, log, ls, idb, env };
}
const kom = { id: 'k1', ime: 'Ana' };
(async () => {
  let n = 0; const t = async (m, f) => { await f(); n++; console.log('ok', m); };
  await t('klasifikacija grešaka', () => {
    const { api } = mk();
    assert.strictEqual(api._odlKlasa(new TypeError('Failed to fetch (nema veze — radi se lokalno)')), 'nije');
    assert.strictEqual(api._odlKlasa(new Error('timeout 25000ms')), 'nepoznato');
    assert.strictEqual(api._odlKlasa(new TypeError('Failed to fetch')), 'nepoznato', 'prekid usred zahtjeva nije siguran');
    assert.strictEqual(api._odlKlasa({ code: 'P0001', message: 'Previše slanja' }), 'server');
    assert.strictEqual(mk({ onLine: false }).api._odlKlasa(new Error('x')), 'nije');
  });
  await t('čeka signal → sam se pošalje i upiše u Poslano sa ID-jem', async () => {
    const { api, log, idb } = mk();
    await api._odlDodaj('kml', '✉ Hej', '<kml/>', kom, { tekst: 'Hej', lok: null }, 'ceka', 'nema veze');
    assert.strictEqual(api._odlUcitaj().length, 1); assert.strictEqual(idb.size, 1);
    await api._odlPokusaj();
    assert.strictEqual(log.rpc.length, 1); assert.strictEqual(log.rpc[0].p_to, 'k1');
    assert.strictEqual(api._odlUcitaj().length, 0); assert.strictEqual(idb.size, 0);
    assert.deepStrictEqual(log.poslano[0][3].ids, ['k1']); assert.deepStrictEqual(log.poslano[0][3].srv, ['srv-1']); assert.strictEqual(log.poslano[0][3].tekst, 'Hej');
  });
  await t('bez veze se automatski ne pokušava', async () => {
    const { api, log } = mk({ kvalitet: 'nema' });
    await api._odlDodaj('kml', '✉ X', '<kml/>', kom, null, 'ceka', '');
    await api._odlPokusaj(); assert.strictEqual(log.rpc.length, 0);
  });
  await t('nepotvrđeno se NE ponavlja samo, ručno da', async () => {
    const { api, log } = mk();
    await api._odlDodaj('kml', '✉ X', '<kml/>', kom, null, 'nepoznato', 'nema odgovora');
    await api._odlPokusaj(); assert.strictEqual(log.rpc.length, 0, 'bez duplikata');
    await api._odlPokusaj(api._odlUcitaj()[0].oid); assert.strictEqual(log.rpc.length, 1); assert.strictEqual(api._odlUcitaj().length, 0);
  });
  await t('istek roka → nepoznato; vrata transporta → ostaje čeka i staje', async () => {
    const r1 = mk({ rpc: () => { throw new Error('timeout 25000ms'); } });
    await r1.api._odlDodaj('kml', '✉ X', '<kml/>', kom, null, 'ceka', '');
    await r1.api._odlPokusaj(); assert.strictEqual(r1.api._odlUcitaj()[0].status, 'nepoznato');
    const r2 = mk({ rpc: () => { throw new TypeError('Failed to fetch (nema veze — radi se lokalno)'); } });
    await r2.api._odlDodaj('kml', '✉ A', '<kml/>', kom, null, 'ceka', ''); await r2.api._odlDodaj('kml', '✉ B', '<kml/>', kom, null, 'ceka', '');
    await r2.api._odlPokusaj(); assert.strictEqual(r2.log.rpc.length, 1, 'staje na prvom padu veze');
    assert(r2.api._odlUcitaj().every(x => x.status === 'ceka'));
    const r3 = mk({ rpc: () => ({ data: null, error: { code: 'P0001', message: 'Previše slanja' } }) });
    await r3.api._odlDodaj('kml', '✉ A', '<kml/>', kom, null, 'ceka', '');
    await r3.api._odlPokusaj(); const x = r3.api._odlUcitaj()[0];
    assert.strictEqual(x.status, 'greska'); assert(/Previše/.test(x.razlog));
  });
  await t('ograničenje reda i "šalje" poslije pada aplikacije postaje nepotvrđeno', async () => {
    const { api, log } = mk();
    for (let i = 0; i < api._ODL_MAX; i++) await api._odlDodaj('kml', '✉ ' + i, '<kml/>', kom, null, 'nepoznato', '');
    assert.strictEqual(await api._odlDodaj('kml', '✉ višak', '<kml/>', kom, null, 'ceka', ''), false);
    assert(log.toasts.some(m => /pun/.test(m)));
    const l = api._odlUcitaj(); l[0].status = 'salje'; api._odlSpremi(l);
    assert.strictEqual(api._odlUcitaj()[0].status, 'nepoznato');
  });
  await t('podaciPosalji: bez veze odmah u red, neuspjeh se razvrstava', () => {
    const i = src.indexOf('async function podaciPosalji'), f = src.slice(i, src.indexOf('// Admin šalje BILO KOM'));
    assert(/if \(odl && _odlBezVeze\(\)\) return odlSacuvaj\(/.test(f));
    assert(/const kl = odl \? _odlKlasa\(e\) : 'server'/.test(f) && /odlSacuvaj\(nepozn, 'nepoznato'/.test(f));
    assert(/return ok\.length > 0 \|\| sacuvano/.test(f));
    assert(f.indexOf('_odlBezVeze()') < f.indexOf('_mrezaSila(30000)'), 'odluka o redu prije otvaranja vrata');
  });
  await t('grupne radnje i zauzeće u kodu', () => {
    assert(/async function _primObrisiVise\(ids, pitanje\)/.test(src) && /delK\(i2\)/.test(src.slice(src.indexOf('async function _primObrisiVise'))));
    assert(/_PRIM_STARO_MS = 30 \* 86400000/.test(src) && /prm-odabir-bar/.test(src) && /aria-label="Zatvori odabir"/.test(src));
    assert(/prm-zauzece/.test(src) && /navigator\.storage\.estimate/.test(src));
  });
  console.log(n + ' testova');
})().catch(e => { console.error(e); process.exit(1); });
