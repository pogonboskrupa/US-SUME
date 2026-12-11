'use strict';
const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
function fn(n) { const a = src.indexOf('function ' + n + '('); assert(a >= 0, n); let i = src.indexOf('{', a), d = 0; for (let j = i; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(a, j + 1); } }
const store = {};
const L = { point: (x, y) => ({ x, y }), marker: () => ({ addTo() { return {}; } }), divIcon: () => ({}) };
// jedan piksel = 0.0001 stepen
const map = { latLngToContainerPoint: q => ({ x: q.lng * 1e4, y: -q.lat * 1e4 }), containerPointToLatLng: p => ({ lat: -p.y / 1e4, lng: p.x / 1e4 }), hasLayer: () => true, removeLayer() {} };
const poly = { getLatLngs: () => [{ lat: 0, lng: 0 }, { lat: 0, lng: 0.01 }] };
const kmlLs = [{ grp: { eachLayer: f => f(poly) } }];
const code = ['_msrVeziOn', '_msrVeziSet', '_msrVeziSkupi', '_msrVeziNadji'].map(fn).join('\n') + '\nconst _MSR_VEZI_KEY="k",_MSR_VEZI_PX=22;return {_msrVeziNadji,_msrVeziOn,_msrVeziSet};';
const o = new Function('localStorage', 'document', 'map', 'L', 'kmlLs', code)({ getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, { getElementById: () => null }, map, L, kmlLs);
let q = o._msrVeziNadji({ lat: 0.0001, lng: 0.0002 });
assert(q && q.vrsta === 'tjeme' && q.lng === 0 && q.lat === 0, 'tjeme u dosegu ima prednost');
q = o._msrVeziNadji({ lat: 0.0001, lng: 0.005 });
assert(q && q.vrsta === 'linija' && Math.abs(q.lat) < 1e-9 && Math.abs(q.lng - 0.005) < 1e-9, 'lijepi se na liniju');
assert.strictEqual(o._msrVeziNadji({ lat: 0.01, lng: 0.005 }), null, 'daleko: bez vezivanja');
assert.strictEqual(o._msrVeziOn(), false); o._msrVeziSet(true); assert.strictEqual(o._msrVeziOn(), true);
assert(/function _msrAddPoint[\s\S]{0,120}_msrVeziOn\(\)/.test(src), '_msrAddPoint koristi Veži');
console.log('msr-vezi ok');
