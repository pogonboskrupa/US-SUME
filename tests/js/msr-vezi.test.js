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
const code = ['_msrVeziOn', '_msrVeziSet', '_msrVeziZatvori', '_msrVeziSkupi', '_msrVeziNadji', '_msrVeziNadji1','_msrVeziPut'].map(fn).join('\n') + '\nconst _MSR_VEZI_KEY="k",_MSR_VEZI_PX=22;return {_msrVeziPut,_msrVeziNadji,_msrVeziOn,_msrVeziSet};';
const o = new Function('localStorage', 'document', 'map', 'L', 'kmlLs', code)({ getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, { getElementById: () => null }, map, L, kmlLs);
let q = o._msrVeziNadji({ lat: 0.0001, lng: 0.0002 });
assert(q && q.vrsta === 'tjeme' && q.lng === 0 && q.lat === 0, 'tjeme u dosegu ima prednost');
q = o._msrVeziNadji({ lat: 0.0001, lng: 0.005 });
assert(q && q.vrsta === 'linija' && Math.abs(q.lat) < 1e-9 && Math.abs(q.lng - 0.005) < 1e-9, 'lijepi se na liniju');
assert.strictEqual(o._msrVeziNadji({ lat: 0.01, lng: 0.005 }), null, 'daleko: bez vezivanja');
assert.strictEqual(o._msrVeziOn(), false); o._msrVeziSet(true); assert.strictEqual(o._msrVeziOn(), true);
assert(/function _msrAddPoint[\s\S]{0,120}_msrVeziOn\(\)/.test(src), '_msrAddPoint koristi Veži');

const P = (lat, lng) => ({ lat, lng });
const linija = [P(0,0), P(0,1), P(0,2), P(0,3), P(0,4)];
const ll = a => o._msrVeziPut(linija, ...a).map(m => m.lng);
assert.deepStrictEqual(ll([0, 3]), [1, 2], 'naprijed uz otvorenu liniju');
assert.deepStrictEqual(ll([3, 0]), [2, 1], 'unazad uz otvorenu liniju');
assert.deepStrictEqual(ll([0.5, 2.5]), [1, 2], 'sa segmenta na segment');
assert.deepStrictEqual(ll([2, 2]), [], 'ista tačka');
assert.deepStrictEqual(ll([1.2, 1.8]), [], 'isti segment');
const prsten = [P(0,0), P(0,1), P(1,1), P(1,0), P(0,0)]; // m=4
const pp = (a, b) => o._msrVeziPut(prsten, a, b).map(m => m.lat + ',' + m.lng);
assert.strictEqual(pp(0, 1).length, 0, 'susjedna tjemena');
// 0.5 -> 3.5: naprijed 1,2,3 (3 tjemena), nazad 0 (1 tjeme): bira kraći (preko početka prstena)
assert.deepStrictEqual(pp(0.5, 3.5), ['0,0'], 'zatvoren prsten: kraći smjer');
assert.deepStrictEqual(pp(3.5, 0.5), ['0,0'], 'zatvoren prsten: kraći smjer obrnuto');
const src2 = src.slice(src.indexOf('async function _msrAddPoint'), src.indexOf('async function _msrAddPoint') + 1500);
assert(/_msrVeziPut\(q\.niz/.test(src2), '_msrAddPoint slijedi liniju');
assert(/e\.key === 'Delete'/.test(src), 'Delete tipka poništava tačku');
assert(/msr-vezi-prsten[^;]*prati/.test(src) && /vezi-prati/.test(src), 'tirkiz kad prati liniju');
assert(/function msrUndo[\s\S]{0,200}\.vg/.test(src), 'undo uklanja cijelu grupu pratećih tačaka');
console.log('msr-vezi ok');
