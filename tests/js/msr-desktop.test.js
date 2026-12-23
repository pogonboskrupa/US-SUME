'use strict';
// v5.2.2 — Izmjeri na desktopu: hintovi za miš, gumica do kursora, tipke, popis pozicija.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const html = require('fs').readFileSync(__dirname + '/../../index.html', 'utf8');

const a = src.indexOf('// ── Desktop (miš + tastatura)');
const b = src.indexOf('function msrAddCenter()');
assert(a > 0 && b > a, 'blok postoji');

function okolina(fine) {
  const listeners = {}, docL = {}, layers = new Set();
  const els = {};
  const mkEl = id => (els[id] = els[id] || { id, style: {}, textContent: '', innerHTML: '' });
  ['msr-poz', 'msr-poz-list', 'msr-poz-n'].forEach(mkEl);
  const L = {
    polyline: (ll, o) => ({ ll, o, setLatLngs(x) { this.ll = x; }, addTo(m) { layers.add(this); return this; } }),
    tooltip: () => ({ setLatLng(l) { this.l = l; return this; }, setContent(c) { this.c = c; return this; }, addTo() { layers.add(this); return this; } })
  };
  const map = {
    on: (e, f) => { listeners[e] = f; }, off: (e) => { delete listeners[e]; },
    hasLayer: l => layers.has(l), removeLayer: l => layers.delete(l),
    panTo(x) { this.pan = x; }
  };
  const ctx = {
    L, map, window: { matchMedia: q => ({ matches: fine }) }, matchMedia: q => ({ matches: fine }),
    document: { addEventListener: (e, f) => { docL[e] = f; }, removeEventListener: (e) => { delete docL[e]; }, getElementById: id => els[id] || null },
    requestAnimationFrame: f => { f(); return 1; }, cancelAnimationFrame() {},
    _msrOn: true, _msrMode: 'dist', _msrColor: '#fbbf24',
    _msrPts: [{ lat: 44, lng: 16, elev: null }],
    _msrHaversine: (a1, o1, a2, o2) => Math.hypot(a2 - a1, o2 - o1) * 111000,
    _msrFmt: d => Math.round(d) + ' m', fmtHa: h => h.toFixed(2) + ' ha',
    _msrPoligonPovrsina: () => 5000, _tackaKoordTxt: (la, lo) => ({ txt: 'Y ' + la + ' X ' + lo }),
    _escHtml: x => x, showToast() {},
    stops: 0, undos: 0
  };
  ctx.msrStop = () => { ctx.stops++; ctx._msrOn = false; };
  ctx.msrUndo = () => { ctx.undos++; };
  const keys = Object.keys(ctx);
  const f = new Function(...keys, src.slice(a, b) + ';return {_msrHintTxt,_msrDesktopUkljuci,_msrDesktopIskljuci,_msrKey,_msrGumUkloni};');
  const api = f(...keys.map(k => ctx[k]));
  return { api, ctx, listeners, docL, layers, els };
}

// 1) hint: miš kaže "Klikni", dodir "Tapni"
assert(/Klikni/.test(okolina(true).api._msrHintTxt('dist')));
assert(/Tapni/.test(okolina(false).api._msrHintTxt('dist')));

// 2) gumica: mousemove crta liniju + tooltip sa segmentom i ukupno; mouseout čisti
{
  const t = okolina(true);
  t.api._msrDesktopUkljuci();
  assert(t.listeners.mousemove && t.docL.keydown, 'slušaoci uključeni');
  t.listeners.mousemove({ latlng: { lat: 44.001, lng: 16 } });
  assert.equal(t.layers.size, 2, 'linija + tooltip');
  const tip = [...t.layers].find(x => x.c);
  assert(/\+111 m · ukupno 111 m/.test(tip.c), tip.c);
  t.listeners.mouseout();
  assert.equal(t.layers.size, 0);
  t.api._msrDesktopIskljuci();
  assert(!t.listeners.mousemove && !t.docL.keydown, 'slušaoci skinuti');
}
// dodir: nema gumice
{ const t = okolina(false); t.api._msrDesktopUkljuci(); assert(!t.listeners.mousemove && t.docL.keydown); }

// 3) tipke
{
  const t = okolina(true); t.api._msrDesktopUkljuci();
  const ev = (key, extra = {}) => Object.assign({ key, target: { tagName: 'DIV' }, preventDefault() {} }, extra);
  t.docL.keydown(ev('Backspace')); assert.equal(t.ctx.undos, 1);
  t.docL.keydown(ev('z', { ctrlKey: true })); assert.equal(t.ctx.undos, 2);
  t.docL.keydown(ev('Backspace', { target: { tagName: 'INPUT' } })); assert.equal(t.ctx.undos, 2, 'ne dira kucanje u polju');
  t.docL.keydown(ev('Enter')); assert.equal(t.ctx.stops, 1);
}

// 5) markup i povezanost
assert(/_msrDesktopIskljuci\(\);/.test(src.slice(src.indexOf('function msrStop'))));
console.log('OK msr desktop');

// v5.2.4: izmjera mišem — bez nišana i markera, dvoklik ne zumira i ne ostavlja duplu tačku
{
  const css = require('fs').readFileSync(__dirname + '/../../static/css/field-design.css', 'utf8');
  assert(/body\.msr-mis #map-center-dot/.test(css) && /body\.msr-mis #btn-msr-add/.test(css));
  const st = src.slice(src.indexOf('function msrStart()'), src.indexOf('function _msrSyncRegistry'));
  assert(/_msrMis = _msrDesktop\(\)/.test(st) && /doubleClickZoom\.disable/.test(st) && /classList\.toggle\('msr-mis'/.test(st));
  assert(/!_msrDrawOn && !\(_msrMis && _msrOn\)/.test(src), 'markeri se ne crtaju dok se mjeri mišem');
  const dbl = src.slice(src.indexOf('function _msrMapDblClick'), src.indexOf('function msrToggle'));
  assert(/_msrPts\.pop\(\)/.test(dbl), 'dvoklik skida duplu tačku');
  console.log('OK msr mis');
}
{
  const k = src.slice(src.indexOf("map.on('click', e => {"), src.indexOf("map.on('click', e => {") + 700);
  assert(/_msrOn && _activeTab === 'mjtrg'/.test(k), 'klik na kartu uz otvoren panel mjerenja ne gasi mjerenje');
  console.log('OK msr klik uz panel');
}
{
  const css = require('fs').readFileSync(__dirname + '/../../static/css/field-design.css', 'utf8');
  assert(!/msr-poz|_msrPozRender/.test(css + src + html), 'popis pozicija/koordinata je uklonjen');
  assert(!/msr-obim/.test(html + src + css), 'obim površine je uklonjen');
  assert(/_TACKA_BRZI = \['Loš šumski red', 'Bespravna sječa', 'Napad potkornjaka'/.test(src), 'brzi nazivi tačke');
  assert(/#mjtrg-panel #mjtrg-sec-msr\{padding:8px 9px 9px!important/.test(css), 'kompaktan panel');
  assert(/id="msr-keys"/.test(html) && /data-mode="dist"/.test(html));
  assert(/pts\.length >= 3 && _msrMode === 'area'/.test(src), 'poligon se crta samo u modu površine');
  assert(!/'Obim', _msrFmt|'Tačaka', n/.test(src) && !/_msrVodi|msrAddGps/.test(src + html), 'mjerenje bez obima, broja tačaka, Vodi me i Moje lokacije (v6.6.0)');
  console.log('OK msr panel v5.2.5');
}
{
  const html2 = html, css = require('fs').readFileSync(__dirname + '/../../static/css/field-design.css', 'utf8');
  assert(/id="abp-more"/.test(html2) && /_locMoreToggle\(\)/.test(html2), '≡ dugme u zaglavlju modala lokacije');
  assert(/#ab-loc-popup:not\(\.gps-off\) #ab-loc-mjerenja\{display:none\}/.test(css), 'Izmjeri nije u modalu dok je lokacija uključena');
  assert(/#ab-loc-popup\.abp-open \.abp-donji\{position:absolute/.test(css), 'otvoren red opcija ne povećava visinu modala');
  console.log('OK modal lokacije v5.2.7');
}
{
  assert(/id="explorer-switch"[^>]*_locExplorerChip\(\)/.test(html) || /_locExplorerChip\(\)[^>]*id="explorer-switch"/.test(html), 'Explorer čip u redu opcija');
  assert(/function _locExplorerChip\(\)[\s\S]{0,300}explorerMeni/.test(src), 'čip zove isti tok kao Meni → Explorer mode');
  console.log('OK explorer čip');
}
