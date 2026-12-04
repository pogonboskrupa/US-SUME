'use strict';
// v5.2.3 — karta koja je rasla iz veličine 0 ne smije izgubiti centar (invalidateSize pan:false).
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const a = src.indexOf('(function _fixMapSize()');
assert(a > 0);
const blok = src.slice(a, src.indexOf('})();', a));
assert(/bilaPrazna/.test(blok) && /map\.setView\(c, z, \{ animate: false \}\)/.test(blok), 'heal vraća centar i zum');
assert(blok.indexOf('const c = map.getCenter()') < blok.indexOf('map.invalidateSize({ pan: false })'), 'centar se čita PRIJE invalidateSize');
console.log('OK karta prazna heal');
