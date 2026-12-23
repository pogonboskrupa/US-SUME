// v6.5.5: KML u drugom kodnom rasporedu i trag zapisan kao gx:Track
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const S = fs.readFileSync(path.join(__dirname, '../../static/js/local-layer-import.js'), 'utf8');
const fn = n => { const i = S.indexOf('function ' + n + '('); return S.slice(i, S.indexOf('\n}\n', i) + 2); };
const { t, g } = new Function(fn('_layerKmlTekst') + fn('_layerGxTrack') + 'return {t:_layerKmlTekst,g:_layerGxTrack}')();
const cp1250 = [...Buffer.from('<?xml version="1.0" encoding="windows-1250"?><kml><name>', 'latin1'), 0xE8, 0xE6, 0x9A, 0x9E, 0xF0, ...Buffer.from('</name></kml>')];
let r = t(Uint8Array.from(cp1250).buffer);
assert.ok(r.includes('<name>čćšžđ</name>') && r.includes('encoding="UTF-8"'), r);
r = t(new Uint8Array(Buffer.from('<?xml version="1.0"?><kml><name>Šuma ć</name></kml>')).buffer);
assert.ok(r.includes('Šuma ć'));
r = t(Uint8Array.from([255, 254, ...Buffer.from('<kml>č</kml>', 'utf16le')]).buffer);
assert.ok(r.includes('<kml>č</kml>'));
r = t(new Uint8Array(Buffer.from('<?xml version="1.0" encoding="nepoznato-9"?><kml>č</kml>')).buffer);
assert.ok(r.includes('<kml>č</kml>'));
r = g('<Placemark><gx:MultiTrack><gx:Track><when>x</when><gx:coord>16.1 44.9 300</gx:coord><gx:coord> 16.2 44.8 </gx:coord></gx:Track></gx:MultiTrack></Placemark>');
assert.strictEqual(r, '<Placemark><MultiGeometry><LineString><coordinates>16.1,44.9,300 16.2,44.8</coordinates></LineString></MultiGeometry></Placemark>');
assert.strictEqual(g('<LineString/>'), '<LineString/>');
console.log('OK uvoz KML-a: kodni raspored i gx:Track');
