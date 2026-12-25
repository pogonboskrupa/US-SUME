// v6.2.0: skica mreže, izmjena podataka odjela (lokalno + red za slanje), lager u spisku.
'use strict';
const assert = require('node:assert/strict'), vm = require('node:vm');
const src = require('./_izvor').izvor();
function fn(n) { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0; for (let i = src.indexOf('{', src.indexOf(')', m.index)); i < src.length; i++) { if (src[i] === '{') d++; if (src[i] === '}' && --d === 0) return src.slice(m.index, i + 1); } }
const store = new Map(), QUEUE = 'q';
const e = { console, sbUser: { id: 'A' }, _aktivniProjektId: null, _pdProjektId: null, _projekti: [], _deletedProjektIds: new Set(), notes: [], showToast: m => e.notes.push(m), _genUUID: () => 'u' + Math.random(), _updSyncBadge() {},
  localStorage: { getItem: k => store.get(k) ?? null, setItem(k, v) { if (e.puno) throw Error('Quota'); store.set(k, v); } },
  _OL: { QUEUE, PROJEKTI: 'p', loadQueue: () => JSON.parse(store.get(QUEUE) || '[]'), save: (k, v) => store.set(k, JSON.stringify(v)) } };
vm.createContext(e);
vm.runInContext(['_escHtml', '_projSkicaSvg', '_projUrediSacuvaj', '_projektiVratiNeposlane', '_projPid', '_projGranica', '_odjelBroj', '_odjelGranica'].map(fn).join('\n') + ';var _odjelGrKes={};var graniceOdjeli=[],kmlLs=[];', e);
const red = () => JSON.parse(store.get(QUEUE) || '[]'), P = o => ({ id: 'P', korisnik_id: 'A', odjel: '105', gj: 'Una', povrsina: 42.5, datum: '2026-10-01', ...o });

// skica
const v = (nm, dx) => ({ nm, displayColor: '#4ade80', pts: Array.from({ length: 900 }, (_, i) => ({ la: 44.9 + i * 1e-5, lo: 16 + dx })) });
const svg = e._projSkicaSvg([v('T1', 0), v('<b>', .01), v('T1.1', .005)], [[44.89, 15.99], [44.92, 15.99], [44.92, 16.02]], 360, 150, true);
assert.equal((svg.match(/<path/g) || []).length, 4);
assert(!svg.includes('<b>') && !/NaN|Infinity/.test(svg) && svg.length < 8000, 'naziv je escape-ovan, linija prorijeđena');
for (const [, x, y] of svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) assert(x >= 0 && x <= 360 && y >= 0 && y <= 150, 'skica ostaje u okviru');
assert.equal(e._projSkicaSvg([], null, 360, 150, true), '', 'bez podataka nema skice');
assert(!/NaN|Infinity/.test(e._projSkicaSvg([{ nm: 'T1', pts: [{ la: 44, lo: 16 }, { la: 44, lo: 16 }] }], null, 62, 62)));

// izmjena odjela: projekat koji je na serveru
e._projekti = [P()];
assert.match(e._projUrediSacuvaj('P', { ...P(), odjel: '' }), /broj odjela/);
assert.match(e._projUrediSacuvaj('P', { ...P(), povrsina: 'abc' }), /hektara/);
assert.equal(red().length, 0);
assert.equal(e._projUrediSacuvaj('P', P()), ''); assert.equal(red().length, 0, 'bez promjene nema stavke');
assert.equal(e._projUrediSacuvaj('P', { ...P(), povrsina: '44,2' }), '');
e._projUrediSacuvaj('P', { ...P(), povrsina: '45' });
assert.equal(red().length, 1, 'zadnja izmjena zamjenjuje raniju'); assert.equal(red()[0].payload.povrsina, 45); assert.equal(red()[0]._uid, 'A');
assert.equal(e._projektiVratiNeposlane([P()])[0].povrsina, 45, 'starija verzija sa servera ne gazi neposlanu izmjenu');
e.puno = true; assert.match(e._projUrediSacuvaj('P', { ...P(), povrsina: '50' }), /nije sačuvana/); assert.equal(e._projekti[0].povrsina, 45); e.puno = false;

// projekat koji još nije poslan: mijenja se sam upis
e._projekti = [P({ _pendingSync: true })]; store.set(QUEUE, JSON.stringify([{ type: 'insert_projekt', payload: { _tempId: 'P', id: 'P', odjel: '105' } }]));
e._projUrediSacuvaj('P', { ...P(), odjel: '106' });
assert.equal(red().length, 1); assert.equal(red()[0].payload.odjel, '106');
store.set(QUEUE, JSON.stringify([{ type: 'insert_projekt', _pokusano: true, payload: { _tempId: 'P', id: 'P' } }]));
e._projUrediSacuvaj('P', { ...P(), odjel: '107' });
assert.deepEqual(red().map(o => o.type), ['insert_projekt', 'update_projekt'], 'upis u letu: izmjena ide i zasebno');

// granica: tačan naziv i GJ
e._getGJGroups = () => ({ Una: {} }); e._odjeliForGj = () => [{ name: '105', ring: [1, 2, 3] }, { name: '10', ring: [4, 5, 6] }];
assert.deepEqual(e._projGranica({ id: 'x', odjel: '10', gj: 'Una' }), [4, 5, 6]);
assert.equal(e._projGranica({ id: 'x', odjel: '10', gj: 'Druga' }), null);
assert.equal(e._projGranica({ id: 'x', odjel: '1', gj: 'Una' }), null);

const proc = src.slice(src.indexOf("op.type === 'update_projekt') {"), src.indexOf("op.type === 'insert_projekt') {\n        const"));
assert(/eq\('korisnik_id', syncOwner\)\.select\('id'\)/.test(proc) && /NO_CONFIRMATION/.test(proc), 'bez potvrde sa servera stavka ostaje u redu');
assert(/kr:v\.kr,lager:v\.lager/.test(require('node:fs').readFileSync(__dirname + '/../../static/js/server-panel.js', 'utf8')), 'lager vlastitih vlaka ide u spisak');
console.log('OK projekat: radni ekran');
