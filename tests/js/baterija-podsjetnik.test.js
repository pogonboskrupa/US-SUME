// v5.7.9: podsjetnik na optimizaciju baterije pri snimanju traga i vlake.
'use strict';
const assert = require('node:assert');
const HTML = require('./_izvor').izvor();
function extractFn(name) {
  const start = HTML.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'nije nađena ' + name);
  let i = HTML.indexOf('{', start), d = 0;
  for (; i < HTML.length; i++) { if (HTML[i] === '{') d++; else if (HTML[i] === '}' && --d === 0) { const pre = HTML.slice(Math.max(0, start - 6), start); return (pre === 'async ' ? 'async ' : '') + HTML.slice(start, i + 1); } }
  throw new Error('nezatvorena ' + name);
}
function okolina(exempt, izbor, ls) {
  const poziv = { dlg: 0, req: 0, dev: 0 };
  const sandbox = {
    AndroidGps: { hasBatteryOptExemption: () => exempt, requestBatteryOptExemption: () => { poziv.req++; } },
    localStorage: { getItem: k => ls[k] || null, setItem: (k, v) => { ls[k] = v; } },
    _dlg: async () => { poziv.dlg++; return izbor; },
    showDeviceSettings: async () => { poziv.dev++; },
  };
  const src = "const _BATT_HINT_NE_KEY='tvlake_batt_hint_ne';let _battHintSesija=false;" + extractFn('_battHintTekst') + '\nasync ' + extractFn('_checkBatteryOptHint').replace(/^async /, '') + '\nreturn _checkBatteryOptHint;';
  const f = new Function(...Object.keys(sandbox), src)(...Object.values(sandbox));
  return { f, poziv };
}
let pali = 0, prosli = 0;
const t = async (n, fn) => { try { await fn(); prosli++; console.log('  ✔ ' + n); } catch (e) { pali++; console.log('  ✘ ' + n + '\n    ' + e.message); } };
(async () => {
  await t('izuzeće uključeno: nema dijaloga', async () => { const o = okolina(true, 0, {}); await o.f(); assert.strictEqual(o.poziv.dlg, 0); });
  await t('vlaka (bez labele) i trag dobijaju dijalog, doznaka ne', async () => {
    let o = okolina(false, 0, {}); await o.f(); assert.strictEqual(o.poziv.dlg, 1);
    o = okolina(false, 0, {}); await o.f('trag'); assert.strictEqual(o.poziv.dlg, 1);
    o = okolina(false, 0, {}); await o.f('pojas doznake'); assert.strictEqual(o.poziv.dlg, 0);
  });
  await t('jednom po sesiji, ne pri svakoj vlaci', async () => { const o = okolina(false, -1, {}); await o.f(); await o.f(); assert.strictEqual(o.poziv.dlg, 1); });
  await t('izbor 0 otvara postavke baterije, 1 ostale postavke', async () => {
    let o = okolina(false, 0, {}); await o.f(); assert.strictEqual(o.poziv.req, 1);
    o = okolina(false, 1, {}); await o.f(); assert.strictEqual(o.poziv.dev, 1);
  });
  await t('"Ne podsjećaj više" se pamti; stari ključ ne gasi podsjetnik', async () => {
    const ls = {}; let o = okolina(false, 2, ls); await o.f(); assert.strictEqual(ls.tvlake_batt_hint_ne, '1');
    o = okolina(false, 0, ls); await o.f(); assert.strictEqual(o.poziv.dlg, 0);
    o = okolina(false, 0, { tvlake_batt_hint_shown: '1' }); await o.f(); assert.strictEqual(o.poziv.dlg, 1);
  });
  await t('upute navode korake i Xiaomi/Samsung', async () => {
    const o = okolina(false, 0, {}); const tekst = new Function(extractFn('_battHintTekst') + '\nreturn _battHintTekst();')();
    assert.ok(/Xiaomi/.test(tekst) && /Samsung/.test(tekst) && /Autostart/.test(tekst));
  });
  console.log(prosli + ' prošlo, ' + pali + ' palo');
  process.exit(pali ? 1 : 0);
})();
