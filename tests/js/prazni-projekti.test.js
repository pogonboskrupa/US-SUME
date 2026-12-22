// Prazni projekti: neposlana vlaka se javi PRIJE brisanja, bez potvrde se brisanje ne traži, rok na kartici.
const assert = require('assert'); const { izvor } = require('./_izvor'); const H = izvor();
const i = H.indexOf('const _PRAZAN_DANA'), kod = H.slice(i, H.indexOf('async function sbInitData()', i));
function env(o = {}) {
  const poz = [], store = {}, del = new Set(), t = [];
  const sb = { rpc: async (n, a) => { poz.push([n, a]); return (o.rpc || {})[n] || { data: n === 'projekt_rad' ? 0 : [] }; } };
  const f = new Function('sb', 'sbUser', 'isReadOnly', 'isSpdField', 'vlake', 'kolegeVlakeMap', 'localStorage', '_deletedProjektIds', 'sbLoadProjekti', 'showToast', kod + 'return{_prazniProjekti,_projBriseSe}')(
    sb, { id: 'A' }, () => !!o.ro, () => false, o.vlake || [], o.kol || {}, { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, del, async () => { poz.push(['load']); }, m => t.push(m));
  return { ...f, poz, del, t };
}
(async () => {
  const v = (id, sbId) => ({ projektId: id, sbId });
  let e = env({ vlake: [v('P'), v('P'), v('Q', 7)], rpc: { obrisi_prazne_projekte: { data: [{ id: 'X', odjel: '12' }] } } });
  await e._prazniProjekti();
  assert.deepStrictEqual(e.poz.map(x => x[0]), ['projekt_rad', 'obrisi_prazne_projekte', 'load']);
  assert.deepStrictEqual(e.poz[0][1].p_ids, ['P'], 'samo neposlane');
  assert.ok(e.del.has('X') && /odjel 12/.test(e.t[0]));
  await e._prazniProjekti(); assert.strictEqual(e.poz.filter(x => x[0] === 'obrisi_prazne_projekte').length, 1, 'najviše jednom u 6 h');
  e = env({ vlake: [v('P')], rpc: { projekt_rad: { error: { code: 'PGRST202' } } } });
  await e._prazniProjekti(); assert.strictEqual(e.poz.length, 1, 'bez potvrde rada nema brisanja');
  e = env({ ro: true }); await e._prazniProjekti(); assert.strictEqual(e.poz.length, 0);
  const prije = d => new Date(Date.now() - d * 864e5).toISOString();
  e = env({ vlake: [v('Q', 1)] });
  assert.strictEqual(e._projBriseSe({ id: 'P', created_at: prije(30), zadnji_rad: prije(11) }), 3);
  assert.strictEqual(e._projBriseSe({ id: 'Q', zadnji_rad: prije(11) }), null, 'projekat sa vlakom nema rok');
  assert.strictEqual(e._projBriseSe({ id: 'P' }), null, 'bez migracije nema roka');
  console.log('prazni-projekti: OK');
})().catch(e => { console.error(e); process.exit(1); });
