// v5.6.2: status isporuke poslanog (migracija 20261215_poslano_status.sql), ograničenje redova, pristupačnost panela.
const assert = require('assert'), fs = require('fs');
const src = require('./_izvor').izvor();
const a = src.indexOf('function _poslaniKljuc'), b = src.indexOf('async function _poslaniObrisiSpisak');
function mk(o = {}) {
  const ls = { d: {}, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = String(v); } };
  const log = { rpc: [] };
  const env = { sbUser: { id: 'u1' }, localStorage: ls, Date,
    sb: { rpc: async (fn, p) => { log.rpc.push([fn, p]); return o.rpc ? o.rpc(p) : { data: [], error: null }; } },
    _withTimeout: p => p, _odlBezVeze: () => false, _mrezaProbaj: () => true, _odlOsvjeziUI: () => {} };
  const api = new Function(...Object.keys(env), src.slice(a, b) + ';return {_poslaniDodaj,_poslaniUcitaj,_poslStatusOsvjezi,_poslStatusTxt};')(...Object.values(env));
  return { api, log };
}
(async () => {
  let n = 0; const t = async (m, f) => { await f(); n++; console.log('ok', m); };
  await t('ono što više ne čeka na serveru je primljeno; čekajuće nije', async () => {
    const { api, log } = mk({ rpc: p => ({ data: ['s2'], error: null }) });
    api._poslaniDodaj('kml', '✉ A', 'Ana, Edo', { ids: ['k1', 'k2'], imena: ['Ana', 'Edo'], srv: ['s1', 's2'] });
    assert.strictEqual(await api._poslStatusOsvjezi(true), true);
    assert.deepStrictEqual(log.rpc[0], ['poslano_status', { p_ids: ['s1', 's2'] }]);
    const x = api._poslaniUcitaj()[0];
    assert.deepStrictEqual(x.prim, ['s1']); assert.strictEqual(api._poslStatusTxt(x), '✓✓ primljeno 1/2');
    await api._poslStatusOsvjezi(true);
    assert.deepStrictEqual(log.rpc[1][1].p_ids, ['s2'], 'primljeno se više ne pita');
  });
  await t('format odgovora sa objektima i throttling', async () => {
    const { api, log } = mk({ rpc: () => ({ data: [{ poslano_status: 's1' }], error: null }) });
    api._poslaniDodaj('kml', '✉ A', 'Ana', { ids: ['k1'], srv: ['s1'] });
    await api._poslStatusOsvjezi(true); await api._poslStatusOsvjezi();
    assert.strictEqual(log.rpc.length, 1, 'najviše jednom u minuti bez sile');
    assert.strictEqual(api._poslStatusTxt(api._poslaniUcitaj()[0]), '');
  });
  await t('bez migracije (PGRST202) tiho prestaje pitati', async () => {
    const { api, log } = mk({ rpc: () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } }) });
    api._poslaniDodaj('kml', '✉ A', 'Ana', { ids: ['k1'], srv: ['s1'] });
    assert.strictEqual(await api._poslStatusOsvjezi(true), false);
    await api._poslStatusOsvjezi(true); assert.strictEqual(log.rpc.length, 1);
  });
  await t('stariji od 7 dana i zapisi bez srv se ne pitaju', async () => {
    const { api, log } = mk();
    api._poslaniDodaj('trag', 'T', 'Ana');
    assert.strictEqual(await api._poslStatusOsvjezi(true), false); assert.strictEqual(log.rpc.length, 0);
  });
  await t('razgovor nosi primljeno po primaocu', () => {
    const i = src.indexOf('function _primRazgovori('), fn = src.slice(src.indexOf('function _porukaJe('), src.indexOf('\n', src.indexOf('function _porukaJe(')));
    let d = 0, k = src.indexOf('{', i); for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; }
    const razg = new Function(fn + src.slice(i, k + 1) + ';return _primRazgovori;')();
    const r = razg([], [{ t: 1, vrsta: 'kml', naziv: '✉ Hej', kome: 'A, B', ids: ['k1', 'k2'], srv: ['s1', 's2'], prim: ['s2'] }], [], []);
    const po = Object.fromEntries(r.map(x => [x.id, x.poruke[0].prim]));
    assert.deepStrictEqual(po, { k1: false, k2: true });
  });
  await t('migracija: security definer, samo moji redovi, bez sadržaja, najviše 200', () => {
    const sql = fs.readFileSync(__dirname + '/../../supabase/migrations/20261215_poslano_status.sql', 'utf8');
    assert(/security definer/.test(sql) && /p\.from_id = auth\.uid\(\)/.test(sql) && /public\.je_odobren\(\)/.test(sql));
    assert(/returns setof uuid/.test(sql) && !/sadrzaj/.test(sql.replace(/--.*$/gm, '')) && /p_ids\[1:200\]/.test(sql));
    assert(/grant execute on function public\.poslano_status\(uuid\[\]\) to authenticated/.test(sql));
    assert(/tests\/sql\/poslano-status\.sql/.test(fs.readFileSync(__dirname + '/../../.github/workflows/codex-webview.yml', 'utf8')));
  });
  await t('provjera migracije u Debugu', () => { assert(/mig: '20261215_poslano_status'[^}]*fn: 'poslano_status'/.test(src)); });
  await t('ograničenje redova, pristupačnost', () => {
    assert(/var _primPrikazN = 60/.test(src) && /Prikaži još \(/.test(src));
    assert(/role="tabpanel" aria-labelledby="prm-tab-/.test(src) && /aria-controls="prm-panel"/.test(src) && /ArrowRight/.test(src));
    assert(/aria-label="Zatvori primljene podatke">✕</.test(src) && /id="prm-live" class="prm-sr" aria-live="polite"/.test(src));
  });
  console.log(n + ' testova');
})().catch(e => { console.error(e); process.exit(1); });
