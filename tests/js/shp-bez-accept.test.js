'use strict';
const assert=require('node:assert/strict');
const html=require('./_izvor').izvor();
const m=html.match(/<input id="layer-file-shp"[^>]*>/);
assert.ok(m,'SHP input postoji');
assert.ok(!/accept=/.test(m[0]),'SHP input ne smije imati accept: Android WebView ga pretvara u MIME filter, a .shp/.prj nemaju MIME pa su u izborniku zasivljeni');
assert.ok(/multiple/.test(m[0]));
console.log('ok');
