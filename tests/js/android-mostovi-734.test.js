// v7.3.4: sve što stranica zove kod telefona mora postojati u Mostovi.java i kod prozora; sat telefona i gašenje servisa.
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../..'), J = path.join(R, 'android/app/src/main/java/ba/spd/uss/vlake');
const cit = f => fs.readFileSync(f, 'utf8'), MOST = cit(path.join(J, 'Mostovi.java')), MAIN = cit(path.join(J, 'MainActivity.java'));
const MAN = cit(path.join(R, 'android/app/src/main/AndroidManifest.xml')), SRC = require('./_izvor').izvor();
let n = 0; const t = (ime, f) => { f(); n++; console.log('ok - ' + ime); };
function fn(ime) {
  const a = SRC.indexOf('function ' + ime + '('); assert.ok(a > 0, ime);
  let d = 0, i = SRC.indexOf('{', SRC.indexOf(')', a));
  for (; i < SRC.length; i++) { if (SRC[i] === '{') d++; else if (SRC[i] === '}' && !--d) break; }
  return SRC.slice(a, i + 1);
}
t('svaki poziv AndroidX.metoda iz stranice postoji u mostu', () => {
  const svi = [SRC, ...fs.readdirSync(path.join(R, 'static/js')).filter(f => f.endsWith('.js')).map(f => cit(path.join(R, 'static/js', f)))].join('\n');
  for (const [most, klasa] of [['AndroidGps', 'Gps'], ['AndroidShare', 'Share'], ['AndroidUpdate', 'Update'], ['AndroidDevice', 'Device'], ['AndroidPrint', 'Print'], ['AndroidDownload', 'Download']]) {
    const a = MOST.indexOf('static final class ' + klasa + ' '), tijelo = MOST.slice(a, MOST.indexOf('\n    }', a));
    const zove = new Set([...svi.matchAll(new RegExp('\\b' + most + '(?:\\?\\.|\\.)(\\w+)', 'g'))].map(m => m[1]).filter(m => m !== 'call'));
    assert.ok(zove.size, most);
    for (const m of zove) assert.match(tijelo, new RegExp('@JavascriptInterface public \\w+ ' + m + '\\('), most + '.' + m);
  }
});
t('prozor se ne pravi ponovo zbog tamnog moda, slova i jezika; receiver je vezan za aplikaciju', () => {
  const k = MAN.match(/android:configChanges="([^"]+)"/)[1].split('|');
  for (const x of ['uiMode', 'fontScale', 'density', 'locale', 'layoutDirection', 'orientation', 'screenSize']) assert.ok(k.includes(x), x);
  assert.doesNotMatch(MAIN.slice(MAIN.indexOf('private void registerRecActionReceiver')).slice(0, 1600), /\n\s+registerReceiver\(/);
  assert.match(MAIN, /if \(!reusedWebView\) \{\s*webView\.addJavascriptInterface/);
});
t('sat telefona kasni 6 min: početak snimanja i pauza se mjere njime, redoslijed satelitom', () => {
  const uP = fn('_uPauziIntervalu'), T = 1e12, kas = -360000;   // telefon pokazuje 6 min manje
  const k = new Function('dst', uP + fn('_vlakaOporavakKandidati') + 'return _vlakaOporavakKandidati')(() => 0);
  const p = i => ({ t: T + i * 1000, s: T + i * 1000 + kas, la: 44, lo: 16, ac: 5 });
  const pts = Array.from({ length: 20 }, (_, i) => p(i)), snap = T + 4500 + kas, pauza = [{ start: T + 10000 + kas, end: T + 14000 + kas }];
  assert.deepStrictEqual(k(pts, snap, pauza, null).map(x => (x.t - T) / 1000), [5, 6, 7, 8, 9, 14, 15, 16, 17, 18, 19]);
  assert.strictEqual(k(pts.map(({ s, ...x }) => x), T + 4500, [], null).length, 15, 'stari zapis bez vremena telefona radi kao prije');
});
t('GPS servis se gasi kad se prekinuto snimanje odbaci, a nikad dok nešto snima', () => {
  const zovi = snima => { let z = 0; new Function('_anyRecOn', 'AndroidGps', fn('_gpsServisUgasi') + '_gpsServisUgasi()')(() => snima, { stopRecording() { z++; } }); return z; };
  assert.strictEqual(zovi(false), 1); assert.strictEqual(zovi(true), 0);
  assert.strictEqual((fn('_crashCheck').match(/_gpsServisUgasi/g) || []).length, 4);
});
console.log(n + ' testova prošlo');
