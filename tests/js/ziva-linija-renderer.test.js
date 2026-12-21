'use strict';
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
let ok = 0;
const t = (n, f) => { f(); ok++; console.log('OK ' + n); };
t('pregled segmenta vlake ima zaseban renderer', () => {
  const i = src.indexOf('_recPrevLine = L.polyline(');
  assert.ok(i > 0);
  assert.match(src.slice(i, i + 300), /renderer: _zivaRenderer\('vlakeLines'\)/);
  assert.doesNotMatch(src.slice(i, i + 300), /renderer: _vlakeRenderer/);
});
t('živi segment traga ima zaseban renderer', () => {
  const i = src.indexOf('_tragLiveSeg = L.polyline(segLatLngs');
  assert.ok(i > 0);
  assert.match(src.slice(i, i + 300), /renderer: _zivaRenderer\('tragMsrLines'\)/);
});
t('zaseban canvas ne hvata dodire', () => {
  const i = src.indexOf('function _zivaRenderer');
  assert.match(src.slice(i, i + 400), /pointerEvents = 'none'/);
});
console.log(ok + '/3');
