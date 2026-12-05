'use strict';
// v5.2.9 — Explorer: kamera bez sukoba sa "Prati me", bez moveend na svaki korak, glađi kompas.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const ex = require('fs').readFileSync(__dirname + '/../../static/js/explorer-navigation.js', 'utf8');
assert(/!_explorerVodiKameru\(\)\) map\.panTo/.test(src), 'onP ne radi panTo dok Explorer vodi kameru');
assert(/function _pratiUkljuciZadano\(\) \{\s*if \(_explorerVodiKameru\(\)\) return;/.test(src), 'lokacija uključena u Exploreru ne pali Prati me');
assert(/function fabLokacija\(\)[\s\S]{0,400}_explorerVodiKameru\(\)\) \{ if \(!lastP\) startGPS\(\); return; \}/.test(src), 'Centriraj ne mijenja pogled u Exploreru');
assert(/_rawPanBy\(off\)/.test(ex) && /moveEndZakazi\(\)/.test(ex), 'kamera pomjera pločicu bez moveend na svaki korak');
assert(/baseAngle=\(!baseInit\|\|Math\.abs\(d\)>=8\)\?h\.value:norm\(baseAngle\+d\*\.3\)/.test(ex), 'kompas se uglađuje');
console.log('OK explorer kamera');
{
  const ex2 = require('fs').readFileSync(__dirname + '/../../static/js/explorer-navigation.js', 'utf8');
  assert(/TILTS_LITE=\[28,36,42\]/.test(ex2) && /\(lite\(\)\?3\.5:2\.5\)/.test(ex2), 'lagani profil: blaži nagib i manji svijet');
  assert(/keepBuffer=1/.test(ex2) && /function interval\(\)\{return isLite\(\)\?450:250;\}/.test(ex2), 'lagani profil: manji bafer pločica i rjeđa ažuriranja');
  assert(/isLite: \(\) => !!window\.DendroRender\?\.state\?\.lite/.test(src), 'Explorer prati app profil Brzina prikaza');
  console.log('OK explorer lite');
}
