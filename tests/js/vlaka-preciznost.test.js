// =====================================================================
// Preciznost snimanja vlake pod krošnjama (v5.7.4).
// Pokretanje:  node tests/js/vlaka-preciznost.test.js
// ---------------------------------------------------------------------
// Terenska prijava: dok se korisnik kreće ili stoji u malom prostoru, linija
// vlake dobija nepravilne krugove; siđe sa vlake bez pauze pa ostane izlet.
// Testovi puštaju STVARNI _vlakaProcessGpsPoint (sa zadržavanjem), STVARNI
// _vlIzleti i _vlSimplifySesija nad simuliranim GPS-om sa šumom kakav daje
// gust sklop (korelisan pomak ±5–8 m, tačnost 8–12 m).
// =====================================================================
'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const HTML = require('./_izvor').izvor();

function extractFn(name) {
  let start = HTML.indexOf('async function ' + name + '(');
  if (start < 0) start = HTML.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('nije nađena funkcija ' + name);
  let i = HTML.indexOf('(', start), par = 0;
  for (; i < HTML.length; i++) {
    if (HTML[i] === '(') par++;
    else if (HTML[i] === ')') { par--; if (par === 0) { i++; break; } }
  }
  i = HTML.indexOf('{', i);
  let depth = 0;
  for (; i < HTML.length; i++) {
    if (HTML[i] === '{') depth++;
    else if (HTML[i] === '}') { depth--; if (depth === 0) return HTML.slice(start, i + 1); }
  }
  throw new Error('nezatvorena funkcija ' + name);
}
function konst(name) {
  const m = HTML.match(new RegExp('const ' + name + '\\s*=\\s*([^;,]+)[;,]'));
  if (!m) throw new Error('nema konstante ' + name);
  return m[1];
}

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); console.log('  ✔ ' + name); pass++; }
  catch (e) { fail++; console.log('  ✘ ' + name + '\n      ' + e.message); }
}

const LA0 = 44.9, LO0 = 16.1, MPD = 111320;
const kx = Math.cos(LA0 * Math.PI / 180) * MPD;
const uLL = (x, y) => ({ la: LA0 + y / MPD, lo: LO0 + x / kx });
const uXY = p => ({ x: (p.lo - LO0) * kx, y: (p.la - LA0) * MPD });

const DW_LINIJA = HTML.match(/const _VL_DW_MIN_N[^;]+;/);
if (!DW_LINIJA) throw new Error('nema _VL_DW_MIN_N — zadržavanje nije u kodu');

function env() {
  const v = { nm: 'T1', pts: [], poly: { setLatLngs() {}, addLatLng() {} } };
  const vlake = [v];
  const imena = ['_rtLa', '_rtLo', '_vlVrhSumnjiv', '_vlRetraceSkiniSiljak', '_vlRetraceSirina', '_vlRetraceTest', '_vlSigDodaj', '_vlOtReset', '_vlOtMoguce','_vlOtRazmak','_vlOtOd','_vlOtDoseg','_vlOtCijena','_vlOtVrijedi', '_vlOtociNiz', '_vlOtSlozi', '_vlOtKorak', '_vlakaUpisiFiks', '_vlOkukaDodaj', '_vlOkukaZavrsi', '_vlUgaoSkretanja', '_vlRetraceObreziVrh',
    '_vlRetraceZastita', '_recUpisJavi', '_recUpisPostavi', '_vlAccPrag', '_vlNastavakMax','_vlNajblizaURodu','_vlNeupSpremi','_vlNeupUzmi','_vlOdlazakKorak','_vlakaProcessGpsPoint', 'dst', '_vlDwR', '_vlDwTeziste', '_vlDwKvalifikuje', '_vlDwellKorak', '_vlDwZavrsi'];
  const src =
    'const GPS_SLAB_ACC = 35, GPS_SLAB_CEKA_MS = 12000, MPDEG = 111320, GPS_MAX_ACC = ' + konst('GPS_MAX_ACC') +
    ', GPS_MAX_SPEED = ' + konst('GPS_MAX_SPEED') + ', GPS_MIN_DIST = ' + konst('GPS_MIN_DIST') +
    ', GPS_GAP_WARN_MS = ' + konst('GPS_GAP_WARN_MS') + ', _VL_RETRACE_MIN_W = 6, _VL_RETRACE_MAX_W = 9, _VL_NASTAVAK_MAX_M = 30;\n' +
    DW_LINIJA[0] + '\n' +
    'let recOn = true, recPaused = false, actI = 0, _lastFixRaw = null, _vlSig = null, _vlSigFix = [], _vlOt = null, _kret = { dobar: 0, zadAkt: 0, akt: 0 }, _VL_OT_KAZNA = 90, _vlNeup = [], _VL_NEUP_MIN = 25, calcL = p => p.slice(1).reduce((s, q, i) => s + dst(p[i].la, p[i].lo, q.la, q.lo), 0), ' +
    '_lastRecTime = 0, _lastPtAcceptedAt = 0, _parentReturnIdx = null, _parentReturnTrimToIdx = -1, ' +
    '_vlRetrace = null, _vlSesijaPocetak = {}, _vlDw = null, _recNastavakGap = false, aktivirano = 0;\n' +
    'const _forestMode = true; function _gpsDistMul() { return 0.5; }\n' +
    'function addPt(i, la, lo, al, gap) { const w = vlake[i]; if (w.pts.length) { const l = w.pts[w.pts.length-1]; if (dst(l.la,l.lo,la,lo) < 0.1) return; } w.pts.push({ la, lo, al, ...(gap ? { gap: true } : {}) }); }\n' +
    imena.map(extractFn).join('\n') +
    '\nreturn { run(la, lo, ac, tt) { _vlakaProcessGpsPoint(la, lo, ac, 300, null, tt); if (_vlDw && _vlDw.aktivan) aktivirano++; }, kraj: _vlDwZavrsi, aktivno: () => aktivirano };';
  const api = new Function('vlake', 'showToast', 'scheduleVlakaSave', 'updBan', 'updateVlakaLabel', 'sbFlushVlaka',
    '_vlakaSaveTimers', '_markGpsGapOnMap', '_parentOf', src)(
    vlake, () => {}, () => {}, () => {}, () => {}, () => {}, {}, () => {}, () => -1);
  let tt = 1e12;
  const pusti = (put, ac) => { for (const q of put) { tt += 1000; const p = uLL(q.x, q.y); api.run(p.la, p.lo, ac || 10, tt); } };
  return { v, api, pusti };
}

function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; }
// Korelisan šum (AR(1)) — pod krošnjama fiks luta polako, ne skače nasumično.
function sumGen(r, amp) { let x = 0, y = 0; return () => { x = 0.85 * x + r() * amp; y = 0.85 * y + r() * amp; return { x, y }; }; }
function hod(x0, y0, x1, y1, korak, n0, sum) {
  const out = [], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / korak));
  for (let k = 1; k <= n; k++) { const f = k / n, e = sum(); out.push({ x: x0 + (x1 - x0) * f + e.x, y: y0 + (y1 - y0) * f + e.y }); }
  return out;
}
function stoj(x, y, sekundi, sum, krug) {
  const out = [];
  for (let k = 0; k < sekundi; k++) { const e = sum(), a = k * 0.6; out.push({ x: x + e.x + (krug ? krug * Math.cos(a) : 0), y: y + e.y + (krug ? krug * Math.sin(a) : 0) }); }
  return out;
}
function duz(pts) { let L = 0; for (let i = 1; i < pts.length; i++) { const a = uXY(pts[i - 1]), b = uXY(pts[i]); L += Math.hypot(b.x - a.x, b.y - a.y); } return L; }

console.log('Zadržavanje u malom prostoru (uživo):');

t('KLJUČNO: 60 s vrtnje u krugu Ø 8 m usred trase → jedna tačka, nema krugova', () => {
  let losih = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const r = rnd(seed * 37), s = sumGen(r, 3);
    const e = env();
    e.pusti([{ x: 0, y: 0 }].concat(hod(0, 0, 40, 0, 1, 0, s)));
    e.pusti(stoj(40, 0, 60, s, 4));
    e.pusti(hod(40, 0, 80, 0, 1, 0, s));
    e.api.kraj();
    const uKrugu = e.v.pts.filter(p => { const q = uXY(p); return Math.hypot(q.x - 40, q.y) < 7; }).length;
    if (uKrugu > 3 || duz(e.v.pts) > 100) losih++;
  }
  assert.ok(losih <= 2, losih + '/20 šumova ostavilo krugove (tačke u krugu ili dužina > 100 m za 80 m trase)');
});

t('zadržavanje se pri izlasku upisuje kao JEDNA tačka blizu stvarnog mjesta', () => {
  const r = rnd(5), s = sumGen(r, 2);
  const e = env();
  e.pusti([{ x: 0, y: 0 }].concat(hod(0, 0, 30, 0, 1, 0, s)));
  e.pusti(stoj(30, 0, 45, s, 0));
  e.pusti(hod(30, 0, 60, 0, 1, 0, s));
  assert.ok(e.api.aktivno() > 0, 'zadržavanje se nije prepoznalo');
  const blizu = e.v.pts.map(uXY).filter(q => Math.hypot(q.x - 30, q.y) < 9);
  assert.ok(blizu.length >= 1 && blizu.length <= 3, 'tačaka oko mjesta stajanja: ' + blizu.length);
});

t('normalan hod 1 m/s kroz 200 m (šum ±8 m) ne pokreće zadržavanje i ne gubi trasu', () => {
  let akt = 0, krivo = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const r = rnd(seed * 91), s = sumGen(r, 4);
    const e = env();
    e.pusti([{ x: 0, y: 0 }].concat(hod(0, 0, 200, 0, 1, 0, s)));
    akt += e.api.aktivno();
    const kr = uXY(e.v.pts[e.v.pts.length - 1]);
    if (kr.x < 185) krivo++;
  }
  assert.ok(akt === 0, 'zadržavanje se aktiviralo u hodu ' + akt + ' puta');
  assert.strictEqual(krivo, 0, 'trasa nije stigla do kraja');
});

t('spor hod 0,5 m/s kroz šiblje ne pokreće zadržavanje (20 šumova)', () => {
  let akt = 0, kratko = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const r = rnd(seed * 77), s = sumGen(r, 2);
    const e = env();
    e.pusti([{ x: 0, y: 0 }].concat(hod(0, 0, 60, 0, 0.5, 0, s)));
    e.api.kraj();
    if (e.api.aktivno()) akt++;
    if (uXY(e.v.pts[e.v.pts.length - 1]).x < 52) kratko++;
  }
  assert.ok(akt <= 1, 'spor hod proglašen stajanjem u ' + akt + '/20');
  assert.ok(kratko <= 1, 'kraj trase odsječen u ' + kratko + '/20');
});

console.log('Izlet bez pauze (pri Završi):');
const izleti = new Function('dst', extractFn('_vlIzleti') + '\nreturn _vlIzleti;')(
  new Function(extractFn('dst') + '\nreturn dst;')());

t('izlet 30 m u stranu i nazad usred vlake se pronalazi', () => {
  const pts = [];
  for (let x = 0; x <= 50; x += 4) pts.push(uLL(x, 0));
  const A = pts.length - 1;
  for (let y = 5; y <= 30; y += 5) pts.push(uLL(50 + (y % 2), y));
  pts.push(uLL(51, 2));
  for (let x = 54; x <= 100; x += 4) pts.push(uLL(x, 0));
  const z = izleti(pts, 0);
  assert.strictEqual(z.length, 1, 'izleta: ' + z.length);
  assert.ok(z[0].i === A || z[0].i === A - 1, 'izlet ne počinje na mjestu silaska: ' + z[0].i + ' (A=' + A + ')');
  assert.ok(z[0].m >= 55 && z[0].m <= 70, 'dužina izleta ' + z[0].m);
});

t('prava trasa, krivina i serpentina sa krakovima 12 m razmaka NISU izlet', () => {
  const ravna = []; for (let x = 0; x <= 200; x += 4) ravna.push(uLL(x, 0));
  assert.strictEqual(izleti(ravna, 0).length, 0, 'ravna');
  const serp = [];
  for (let x = 0; x <= 60; x += 4) serp.push(uLL(x, 0));
  for (let y = 4; y <= 12; y += 4) serp.push(uLL(62, y));
  for (let x = 58; x >= 0; x -= 4) serp.push(uLL(x, 12));
  for (let y = 16; y <= 24; y += 4) serp.push(uLL(-2, y));
  for (let x = 2; x <= 60; x += 4) serp.push(uLL(x, 24));
  assert.strictEqual(izleti(serp, 0).length, 0, 'serpentina proglašena izletom');
});

t('izlet preko spoja kraka ili prije sesije se ne nudi', () => {
  const pts = [];
  for (let x = 0; x <= 40; x += 4) pts.push(uLL(x, 0));
  const A = pts.length - 1;
  for (let y = 5; y <= 25; y += 5) pts.push(uLL(40, y));
  pts.push(uLL(41, 2));
  for (let x = 44; x <= 80; x += 4) pts.push(uLL(x, 0));
  assert.strictEqual(izleti(pts, 0, new Set([A + 2])).length, 0, 'izlet preko spoja kraka ponuđen');
  assert.strictEqual(izleti(pts, A + 3).length, 0, 'izlet prije sesije ponuđen');
});

console.log('Završno čišćenje (_vlSimplifySesija):');
t('mirovanje upisano prije prepoznavanja se pri Završi sažme; spoj kraka ostaje', () => {
  const turfSrc = fs.readFileSync(path.join(__dirname, '../../static/libs/turf.min.js'), 'utf8');
  const g = {};
  new Function('self', 'window', 'globalThis', turfSrc)(g, g, g);
  const turf = g.turf || globalThis.turf;
  const r = rnd(9);
  const pts = [];
  for (let x = 0; x <= 40; x += 3) pts.push(uLL(x, 0));
  for (let k = 0; k < 10; k++) pts.push(uLL(40 + 4 * Math.cos(k), 4 * Math.sin(k) + r()));
  for (let x = 43; x <= 80; x += 3) pts.push(uLL(x, 0));
  const ji = 5;
  const mat = { nm: 'T1', projektId: 'p', pts, poly: { setLatLngs() {} } };
  const krak = { nm: 'T1.1', projektId: 'p', pts: [{ ...pts[ji] }, uLL(15, 20)], junctionOnParent: ji };
  const f = new Function('vlake', 'turf', 'MPDEG', '_forestMode',
    ['dst', '_findJunctionIdx', '_parentOf', '_vlakaSimplifyTolM', '_simplifyRecordedPts', '_vlIzgladi', '_vlStajanja', '_vlBezLomova', '_vlSimplifySesija', '_zbijPetljeProlaz', '_zbijPetlje'].map(extractFn).join('\n') +
    '\nreturn _vlSimplifySesija;')([mat, krak], turf, 111320, true);
  const prijeL = duz(pts);
  assert.ok(f(0, 0), 'ništa nije uklonjeno');
  const uKrugu = mat.pts.filter(p => { const q = uXY(p); return Math.hypot(q.x - 40, q.y) < 6; }).length;
  assert.ok(uKrugu <= 2, 'krug ostao: ' + uKrugu + ' tačaka');
  assert.ok(duz(mat.pts) < prijeL - 15, 'dužina ' + duz(mat.pts).toFixed(1) + ' (prije ' + prijeL.toFixed(1) + ')');
  const j = mat.pts[krak.junctionOnParent];
  assert.ok(j.la === pts[ji].la && j.lo === pts[ji].lo, 'spoj kraka pomjeren');
});

console.log('Nastavak poslije pauze:');
t('prag nastavka: max(15 m, 2 × tačnost)', () => {
  const f = new Function(extractFn('_recNastavakPrag') + '\nreturn _recNastavakPrag;')();
  assert.strictEqual(f(5), 15);
  assert.strictEqual(f(12), 24);
  assert.strictEqual(f(undefined), 15);
});
t('strana kraka po položaju u odnosu na smjer vlake', () => {
  const f = new Function(extractFn('_vlStranaOdLinije') + '\nreturn _vlStranaOdLinije;')();
  const linija = [uLL(0, 0), uLL(50, 0), uLL(100, 0)];   // vlaka ide na istok
  const sj = uLL(50, 20), ju = uLL(50, -20);
  assert.strictEqual(f(linija, sj.la, sj.lo), 'L', 'sjeverno od vlake koja ide istok je lijevo');
  assert.strictEqual(f(linija, ju.la, ju.lo), 'D');
});

console.log(`\n${pass} prošlo, ${fail} palo`);
process.exit(fail ? 1 : 0);
