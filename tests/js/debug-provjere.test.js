'use strict';
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { _t } = require('../../static/js/debug-provjere.js');
const src = require('./_izvor').izvor(), html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const dst = (a, b, c, d) => Math.hypot((a - c) * 111320, (b - d) * 79000);
const V = (nm, pts, x) => Object.assign({ nm, projektId: 1, pts }, x), T = (la, lo, x) => Object.assign({ la, lo }, x);
{
  const vl = [
    V('T1', [T(44.9, 16), T(44.901, 16)]),
    V('T1.1', [T(44.9, 16), T(44.9001, 16)], { junctionOnParent: 9 }),   // indeks van matične
    V('T1.2', [T(44.9, 16), T(44.9001, 16)], { junctionOnParent: 1 }),
    V('T7.1', [T(44.9, 16), T(44.9001, 16)]),                            // nema T7
    V('T1', [T(44.9, 16), T(44.9001, 16)]),                              // dupli broj
    V('T2', [T(44.9, 16), T(NaN, 16)]),
    V('T3', [T(44.9, 16, { ac: 5 }), T(44.905, 16, { ac: 5 })]),         // skok 550 m
    V('T4', [T(44.9, 16, { ac: 5 }), T(44.905, 16, { ac: 5, gap: 1 })]), // označen prekid nije skok
    V('T5', [T(44.9, 16), T(44.905, 16)])                                // crtana rukom: dug segment je normalan
  ];
  const rod = v => vl.findIndex(x => x.nm === v.nm.split('.').slice(0, -1).join('.'));
  const g = _t.vlakeGreske(vl, rod, dst);
  assert.deepEqual(g, { koord: ['T2'], sirocad: ['T7.1'], spoj: [1], skok: ['T3'], dupli: ['T1'] });
}
assert.deepEqual(_t.osteceni(['a', 'b', 'c'], k => ({ a: '{"x":1}', b: '{"x":' }[k])), ['b']);
assert.equal(_t.satRazlika([]), null);
assert.equal(_t.satRazlika([{ sad: 300000, ts: 0 }, { sad: 301000, ts: 299000 }]), 2);      // jedna kasna isporuka nije pogrešan sat
assert.equal(_t.satRazlika([{ sad: 0, ts: 90000 }, { sad: 1000, ts: 92000 }]), -90);
// riješeni alati su uklonjeni i ništa ne radi u pozadini za njih
for (const n of ['_klikDijagInstall', '_appLifecycleDebug', '_netDebugRender', '_adminDebugMapStuckNow', '_adminDebugKlikNow']) assert(!src.includes(n), n);
assert(html.includes('id="provjere-card"') && html.includes('static/js/debug-provjere.js'));
// jednokratno čišćenje briše samo riješene zapise
{
  const i = html.indexOf("  if (localStorage.getItem('tvlake_debug_ocisceno_v623')"), blok = html.slice(i, html.indexOf('} catch(e) {}', i));
  const m = { tvlake_admin_debug_v1: JSON.stringify({ 'app-lifecycle': {}, 'map-startup': {}, 'klik-blokada-x': {}, 'local-quota': {}, 'net-provjera': {} }) };
  const L = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; }, removeItem: k => { delete m[k]; } };
  new Function('localStorage', blok)(L);
  assert.deepEqual(Object.keys(JSON.parse(m.tvlake_admin_debug_v1)), ['local-quota', 'net-provjera']);
}
console.log('OK debug provjere');
