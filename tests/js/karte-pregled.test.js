// v7.2.2: "Karte na jednom mjestu" — četiri taba, prave sličice umjesto crteža, izbor ne zatvara prozor.
const fs = require('fs'), assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor(), sheet = src.slice(src.indexOf('<div id="layer-sheet"'), src.indexOf('<div id="layer-import-modal"'));
const tabs = sheet.slice(sheet.indexOf('id="ls-tabs"'), sheet.indexOf('id="ls-pane-offline"'));
assert(!/style="/.test(tabs));
assert.deepStrictEqual([...tabs.matchAll(/role="tab"[^>]*>([^<]+)</g)].map(m => m[1]), ['Podloga', 'Offline', 'Teren', 'Granice']);
assert.strictEqual((sheet.match(/class="ks-sl"[^>]*><canvas>/g) || []).length, 9, '4 podloge + 5 slojeva terena');
assert(!/static\/img\/map-previews/.test(sheet));
const zatvori = src.match(/function closeLayerSheet\(\)[\s\S]*?\n}\n/)[0], stil = { style: { display: 'block' } };
const f = new Function('document', zatvori + 'return closeLayerSheet;')({ getElementById: () => stil });
f.ostani = true; f(); assert.strictEqual(stil.style.display, 'block');
f.ostani = false; f(); assert.strictEqual(stil.style.display, 'none');
for (const x of ['static/js/karte-sekcija.js', 'static/css/karte-sekcija.css']) { assert(fs.readFileSync('sw.js', 'utf8').includes(x)); assert(fs.readFileSync('android/assets-manifest.json', 'utf8').includes(x)); }
console.log('karte-pregled OK');
