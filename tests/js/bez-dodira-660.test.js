// v6.6.0: bez dodira po ekranu aplikacija i snimanje rade dalje (struktura izvora; Javu kompajlira samo CI)
const fs = require('fs'), path = require('path'), assert = require('assert'), D = path.join(__dirname, '../../');
const j = f => fs.readFileSync(D + 'android/app/src/main/java/ba/spd/uss/vlake/' + f, 'utf8'), g = j('GpsService.java'), m = j('MainActivity.java'), js = fs.readFileSync(D + 'static/js/app/glavni.js', 'utf8');
const min = +/CUVAJ_MS = (\d+) \* 60 \* 1000L/.exec(g)[1]; assert(min >= 30, 'najmanje 30 min zaštite bez dodira');
const cuvaj = g.slice(g.indexOf('"cuvaj".equals'), g.indexOf('"pusti".equals'));
assert(cuvaj.indexOf('if (snima) return') < cuvaj.indexOf('naprijed('), 'čuvanje ne smije dirati snimanje koje traje');
assert(/"pusti"\.equals\(action\)\) \{\s*if \(snima\) return/.test(g), 'povratak u aplikaciju ne smije ugasiti snimanje');
assert(/if \(!snima\) \{ zavrsi\(\); return; \}/.test(g), 'zatvorena aplikacija bez snimanja ne ostavlja servis (ranije bi pokrenuo GPS)');
assert(/FLAG_KEEP_SCREEN_ON/.test(m), 'ekran se ne gasi sam dok je aplikacija otvorena');
const p = m.slice(m.indexOf('protected void onPause')); assert(/cuvajAplikaciju\(true\)/.test(p.slice(0, 1200)));
assert(/cuvajAplikaciju\(false\)/.test(m.slice(m.indexOf('protected void onResume'), m.indexOf('protected void onPause'))));
assert(!/startForegroundService\(i\)/.test(m.slice(m.indexOf('void cuvajAplikaciju'), m.indexOf('void cuvajAplikaciju') + 900)), 'odbijen servis ne smije srušiti aplikaciju');
for (const f of [g, m]) assert.strictEqual((f.match(/\{/g) || []).length, (f.match(/\}/g) || []).length, 'zagrade');
assert(/svjeze && setTimeout\(\(\) => document\.getElementById\('dlg-ok'\)/.test(js), 'prekinuto snimanje se nastavlja bez dodira');
console.log('OK bez dodira 6.6.0');
