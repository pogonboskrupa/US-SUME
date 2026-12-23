// v6.1.3: puna memorija, keš doznake, native GPS servis.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = require('./_izvor').izvor(), ROOT = path.join(__dirname, '../..');
const fnIz = (s, n) => { const a = s.indexOf('function ' + n + '('); assert.ok(a >= 0, n); let d = 0;
  for (let i = s.indexOf('{', a); i < s.length; i++) { if (s[i] === '{') d++; if (s[i] === '}' && --d === 0) return s.slice(a, i + 1); } };
const fn = n => fnIz(src, n);
let ok = 0; const t = (n, f) => { f(); ok++; console.log('ok -', n); };

function mem(kapa) {
  const m = new Map();
  return { m, get length() { return m.size; }, key: i => [...m.keys()][i], getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => m.delete(k),
    setItem(k, v) { let n = String(v).length; for (const [a, b] of m) if (a !== k) n += b.length; if (n > kapa) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } m.set(k, String(v)); } };
}
const ol = fs.readFileSync(path.join(ROOT, 'static/js/offline-layer.js'), 'utf8');
const upisi = ls => new Function('localStorage', fnIz(ol, '_lsOslobodi') + fnIz(ol, '_lsUpisi') + 'return _lsUpisi;')(ls);

t('puna memorija: oslobode se sličice karata, terenski podaci ostaju, upis uspije', () => {
  const ls = mem(1000);
  ls.setItem('tvlake_tragovi', 'T'.repeat(500)); ls.setItem('lm_thumb_a', 'x'.repeat(300)); ls.setItem('tvlake_wayback_releases', 'w'.repeat(150));
  upisi(ls)('tvlake_crash_vlaka', 'S'.repeat(400));
  assert.equal(ls.getItem('tvlake_crash_vlaka').length, 400);
  assert.equal(ls.getItem('tvlake_tragovi').length, 500);
  assert.equal(ls.getItem('lm_thumb_a'), null);
});
t('kad se nema šta osloboditi, greška se i dalje prijavi', () => {
  const ls = mem(100); ls.setItem('tvlake_tragovi', 'T'.repeat(90));
  assert.throws(() => upisi(ls)('x', 'y'.repeat(50)), /quota/);
});
t('Završi ne tvrdi da je vlaka sačuvana kad upis nije uspio', () => {
  assert.match(fn('stopRec'), /ok === false[\s\S]{0,200}NIJE sačuvana/);
});
t('keš doznake: tačke prežive sažimanje, zapis je bar 2,5 puta manji', () => {
  const { a, b } = new Function(fn('_dozTackeSazmi') + fn('_dozTackeRazvij') + 'return {a:_dozTackeSazmi,b:_dozTackeRazvij};')();
  const T = Array.from({ length: 200 }, (_, i) => ({ user_id: i % 2 ? '11111111-1111-4111-8111-111111111111' : '22222222-2222-4222-8222-222222222222',
    latitude: 44.9 + i / 1e5, longitude: 16.1, altitude: i % 3 ? 500 : null, speed: 1.2, recorded_at: new Date(1790000000000 + i * 4000).toISOString() }));
  const z = a(T);
  assert.deepEqual(b(JSON.parse(JSON.stringify(z))), T);
  assert.ok(JSON.stringify(z).length * 2.5 < JSON.stringify(T).length);
  assert.deepEqual(b(null), []); assert.deepEqual(b(a([])), []);
});
t('snimanje pojasa ne prepisuje keš i samo se prorjeđuje na sporom telefonu', () => {
  assert.match(fn('_dozLiveRacunMozda'), /_dozRacunMs \* 40/);
  assert.match(fn('_dozOsvjeziTragove'), /if \(!uzivo\) \{ try \{ _dozCacheLayers/);
});
t('native servis: GPS upis nije na glavnoj niti, odbijen foreground ne ruši aplikaciju', () => {
  const J = n => fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/ba/spd/uss/vlake', n), 'utf8');
  const g = J('GpsService.java'), b = J('NativeGpsBuffer.java'), m = J('MainActivity.java');
  assert.match(g, /requestLocationUpdates\([\s\S]{0,120}gpsNit\.getLooper\(\)/);
  assert.match(g, /private boolean naprijed[\s\S]{0,200}catch \(RuntimeException/);
  assert.equal((g.match(/[^d] showForegroundNotification\(/g) || []).length, 1, 'jedini poziv je kroz naprijed()');
  assert.match(b, /zadnjiSync >= SYNC_MS/);
  assert.match(m, /pokreniGpsServis[\s\S]{0,200}ACCESS_FINE_LOCATION/);
});
console.log(ok + ' testova prošlo');
