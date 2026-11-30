'use strict';
// Globalni doznaka kanal: filter po odjelima korisnika (bez otvorenog), obnova kad se spisak promijeni.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0, i = src.indexOf('{', m.index + m[0].length - 1); for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && !--d) break; } return src.slice(m.index, i + 1); };
let ok = 0; const t = (n, f) => { f(); ok++; };
const U = i => '00000000-0000-4000-8000-00000000000' + i;

function okolina() {
  const log = { kanali: [], uklonjeni: [] };
  const sb = {
    channel: ime => { const k = { ime, cfg: null, on(tip, cfg, cb) { k.cfg = cfg; k.cb = cb; return k; }, subscribe() { return k; } }; log.kanali.push(k); return k; },
    removeChannel: k => log.uklonjeni.push(k),
  };
  const st = { odjeli: [], otvoren: null, kanal: null };
  const g = new Function('sb', 'sbUser', 'st', 'showToast', '_notifBump', '_notifKolegaName',
    'let _dozGlobalAktivan = true, _dozGlobalSig = null, _dozGlobalTimer = null, _rtDozGlobalChannel = null;' +
    'const _dozOdjeliF = () => st.odjeli; const _dozSelIdF = () => st.otvoren;' +
    fn('_dozGlobalSub').replace(/_dozOdjeli/g, 'st.odjeli').replace(/_dozSelId/g, 'st.otvoren') +
    'return { sub: _dozGlobalSub, kanal: () => _rtDozGlobalChannel, aktivan: v => { _dozGlobalAktivan = v; } };')(sb, { id: 'ja' }, st, () => {}, () => {}, () => 'K');
  return { log, st, g };
}

t('filter in(...) sadrži odjele korisnika, bez otvorenog', () => {
  const { log, st, g } = okolina();
  st.odjeli = [{ id: U(1) }, { id: U(2) }, { id: U(3) }]; st.otvoren = U(2);
  g.sub(true);
  assert.equal(log.kanali.length, 1);
  assert.equal(log.kanali[0].cfg.filter, 'project_id=in.(' + U(1) + ',' + U(3) + ')');
  assert.equal(log.kanali[0].cfg.table, 'doz_area_markings');
});

t('isti spisak ne pravi novi kanal; promjena spiska obnavlja pretplatu i skida stari', () => {
  const { log, st, g } = okolina();
  st.odjeli = [{ id: U(1) }]; g.sub(true); g.sub(true);
  assert.equal(log.kanali.length, 1);
  st.odjeli = [{ id: U(1) }, { id: U(2) }]; g.sub(true);
  assert.equal(log.kanali.length, 2); assert.equal(log.uklonjeni.length, 1);
  assert(log.kanali[1].cfg.filter.includes(U(2)));
});

t('otvaranje odjela ga izuzima iz globalnog kanala, zatvaranje vraća', () => {
  const { log, st, g } = okolina();
  st.odjeli = [{ id: U(1) }, { id: U(2) }]; g.sub(true);
  st.otvoren = U(1); g.sub(true);
  assert.equal(log.kanali[1].cfg.filter, 'project_id=in.(' + U(2) + ')');
  st.otvoren = null; g.sub(true);
  assert(log.kanali[2].cfg.filter.includes(U(1)) && log.kanali[2].cfg.filter.includes(U(2)));
});

t('nema odjela (ili je jedini otvoren) → nikakav kanal; privremeni id se ne šalje u filter', () => {
  const { log, st, g } = okolina();
  st.odjeli = []; g.sub(true);
  st.odjeli = [{ id: U(1) }]; st.otvoren = U(1); g.sub(true);
  st.odjeli = [{ id: 'tmp_123' }]; st.otvoren = null; g.sub(true);
  assert.equal(log.kanali.length, 0); assert.equal(g.kanal(), null);
});

t('preko 100 odjela: bez filtera (staro ponašanje), ne puca', () => {
  const { log, st, g } = okolina();
  st.odjeli = Array.from({ length: 101 }, (_, i) => ({ id: '00000000-0000-4000-8000-' + String(100000000000 + i) }));
  g.sub(true);
  assert.equal(log.kanali.length, 1); assert.equal(log.kanali[0].cfg.filter, undefined);
});

t('neaktivan realtime ne pravi kanal', () => {
  const { log, st, g } = okolina();
  g.aktivan(false); st.odjeli = [{ id: U(1) }]; g.sub(true);
  assert.equal(log.kanali.length, 0);
});

t('kod: pozivi su na pravim mjestima, a stari neograničeni kanal više ne postoji', () => {
  assert(/_dozGlobalAktivan = true;\s*_dozGlobalSub\(true\)/.test(src), 'sbStartRealtime');
  assert(/function _dozSubProject\(projectId\) \{\s*try \{ _dozLiveSub\(projectId\); \} catch \(e\) \{\}\s*try \{ _dozGlobalSub\(\); \}/.test(src), '_dozSubProject');
  assert(/_dozGlobalAktivan = false; _dozGlobalSig = null;/.test(src), 'čišćenje');
  assert.equal((src.match(/sb\.channel\('doznaka-rt-global-'/g) || []).length, 1);
});
console.log(ok + ' prošlo, 0 palo');
