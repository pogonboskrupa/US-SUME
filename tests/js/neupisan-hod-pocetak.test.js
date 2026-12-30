'use strict';
// Ponuđeni hod koji postaje zasebna vlaka ne počinje pozicijom upisanom dok je GPS bio odlutao.
const assert = require('node:assert/strict'), H = require('./_izvor').izvor();
const i = H.indexOf('function _vlNeupPocetak('), f = H.slice(i, H.indexOf('\n}', i) + 2);
const fn = new Function('const _VL_NASTAVAK_MAX_M=30,dst=(a,b,c,d)=>Math.hypot(a-c,b-d);' + f + ';return _vlNeupPocetak')();
const p = (la, lo) => ({ la, lo }), hod = Array.from({ length: 20 }, (_, k) => p(k * 5, 0));
assert.equal(fn([p(-48, 0), ...hod]).length, 20, 'samac 48 m ispred');
assert.equal(fn([p(-60, 0), p(-56, 0), ...hod]).length, 20, 'dvije tačke dok je GPS odlutao');
assert.equal(fn([p(-20, 0), ...hod]).length, 21, 'razmak do 30 m ostaje');
assert.equal(fn([...hod, p(200, 0), p(205, 0)]).length, 22, 'prekid usred hoda se ne dira');
assert.equal(fn([p(0, 0), p(50, 0)]).length, 2);
console.log('OK početak neupisanog hoda');
