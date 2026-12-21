// =====================================================================
// Nagib vlake iz terena (DEM) + GPS (v5.7.5).
// Pokretanje:  node tests/js/vlaka-nagib-dem.test.js
// ---------------------------------------------------------------------
// Ranije: nagib iz GPS visine na segmentima od 3–5 m — vertikalni šum od par
// metara je davao lažnih 30–60 %. Testovi puštaju STVARNE funkcije iz
// glavni.js nad poznatom kosinom (15 %) i GPS visinom sa šumom.
// =====================================================================
'use strict';
const assert = require('node:assert');
const HTML = require('./_izvor').izvor();

function extractFn(name) {
  let start = HTML.indexOf('function ' + name + '(');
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
  throw new Error('nezatvorena ' + name);
}
let pass = 0, fail = 0;
function t(n, f) { try { f(); console.log('  ✔ ' + n); pass++; } catch (e) { fail++; console.log('  ✘ ' + n + '\n      ' + e.message); } }

const BASE = ['dst', '_segGrade', '_smoothedGrades', '_vlNagibStat'];
const NOVE = ['_vlPreuzorkuj', '_vlVisinskiProfil', '_vlNagibiSegmenti', '_vlDemKljuc', '_vlProfilZa', '_vlKvalitet'];

// Stari put (bez profila) — za poređenje.
const STARO = new Function(BASE.map(extractFn).join('\n') + '\nreturn { stat: _vlNagibStat };')();
// Novi put; DEM se "preuzima" sinhrono iz zadane funkcije terena.
function novo(teren) {
  return new Function('teren', 'var _vlDemTacke = new Map(), _vlDemVerzija = 0;\n' +
    'function _vlDemZatrazi(uz) { uz.forEach(u => _vlDemTacke.set(_vlDemKljuc(u.la, u.lo), teren ? teren(u.la, u.lo) : null)); _vlDemVerzija++; }\n' +
    BASE.concat(NOVE).map(extractFn).join('\n') +
    '\nreturn { stat(p, l) { _vlNagibStat(p, l); return _vlNagibStat(p, l); }, prof: _vlProfilZa, seg: _smoothedGrades, kv: _vlKvalitet };')(teren);
}

const LA0 = 44.9, LO0 = 16.1, M = 1 / 111320;
// Kosina 15 % prema sjeveru: visina = 500 + 0,15·(metri sjeverno).
const kosina = (la) => 500 + 0.15 * (la - LA0) / M;
function rnd(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; }
function vlaka(korak, n, sumAl, seed, bezAl) {
  const r = rnd(seed), pts = [];
  for (let i = 0; i <= n; i++) {
    const la = LA0 + i * korak * M;
    pts.push({ la, lo: LO0, al: bezAl ? 0 : kosina(la) + 45 + sumAl * 2 * r() });
  }
  return pts;
}

console.log('Nagib iz DEM-a i GPS-a:');

t('KLJUČNO: kosina 15 %, GPS visina ±2 m na 4 m — staro ≥ 40 %, novo (DEM) 15 ± 3 %', () => {
  const pts = vlaka(4, 75, 2, 11);
  const st0 = STARO.stat(pts, 20), st1 = novo(kosina).stat(pts, 20);
  assert.ok(st0.max >= 40, 'staro max ' + st0.max + ' — test ne bi pokazao problem');
  assert.ok(Math.abs(st1.max - 15) <= 3, 'novo max ' + st1.max);
  assert.ok(Math.abs(st1.avg - 15) <= 2, 'novo avg ' + st1.avg);
  assert.strictEqual(st1.prekoM, 0, 'lažno preko 20 %: ' + st1.prekoM + ' m');
  assert.ok(st1.izvor === 'dem' || st1.izvor === 'dem+gps', 'izvor ' + st1.izvor);
});

t('bez DEM-a (teren nije preuzet): GPS u prozoru 30 m — bitno bolje od starog', () => {
  const pts = vlaka(4, 75, 2, 23);
  const st0 = STARO.stat(pts, 20), st1 = novo(null).stat(pts, 20);
  assert.strictEqual(st1.izvor, 'gps');
  assert.ok(st1.max <= 25, 'novo max ' + st1.max);
  assert.ok(st1.max < st0.max - 15, 'novo ' + st1.max + ' vs staro ' + st0.max);
  assert.ok(Math.abs(st1.avg - 15) <= 3, 'avg ' + st1.avg);
});

t('nekonzistentan GPS (±6 m) se ne miješa u DEM', () => {
  const inst = novo(kosina), pts = vlaka(4, 75, 6, 5);
  inst.prof(pts);
  assert.strictEqual(inst.prof(pts).izvor, 'dem');
});

t('konzistentan GPS (usjek 4 m na 120 m, šum ±0,5 m) se dodaje DEM-u', () => {
  const r = rnd(3), pts = [];
  for (let i = 0; i <= 75; i++) {
    const m = i * 4, la = LA0 + m * M, usjek = (m > 100 && m < 220) ? -4 * Math.sin((m - 100) / 120 * Math.PI) : 0;
    pts.push({ la, lo: LO0, al: kosina(la) + 45 + usjek + r() });
  }
  const inst = novo(kosina);
  inst.prof(pts);
  assert.strictEqual(inst.prof(pts).izvor, 'dem+gps');
});

t('nacrtana vlaka bez GPS visine dobija nagib iz DEM-a (ranije prazno)', () => {
  const pts = vlaka(25, 12, 0, 1, true);
  assert.strictEqual(STARO.stat(pts, 20), null);
  const st = novo(kosina).stat(pts, 20);
  assert.ok(st && Math.abs(st.max - 15) <= 3, 'nagib ' + (st && st.max));
});

t('ravna vlaka bez GPS visine i bez DEM-a → null (nije mjereno ≠ ravno)', () => {
  assert.strictEqual(novo(null).stat(vlaka(5, 20, 0, 1, true), 20), null);
});

t('strmina 30 % na 100 m usred blage (5 %) — prepoznata, max ~30', () => {
  let h = 500;
  const teren = [];
  const pts = [];
  for (let i = 0; i <= 150; i++) {
    const m = i * 2, nag = (m >= 100 && m < 200) ? 30 : 5;
    pts.push({ la: LA0 + m * M, lo: LO0, al: 0 });
    teren.push(h); h += 2 * nag / 100;
  }
  const tf = la => { const m = (la - LA0) / M, i = Math.max(0, Math.min(150, m / 2)), i0 = Math.floor(i); return teren[i0] + (teren[Math.min(150, i0 + 1)] - teren[i0]) * (i - i0); };
  const st = novo(tf).stat(pts, 20);
  assert.ok(Math.abs(st.max - 30) <= 3, 'max ' + st.max);
  assert.ok(st.prekoM >= 80 && st.prekoM <= 115, 'preko ' + st.prekoM);
});

t('nagibi po segmentu: dužina = broj segmenata, kratki segment = -1', () => {
  const pts = vlaka(4, 20, 0, 1);
  pts.splice(5, 0, { la: pts[4].la + 0.3 * M, lo: LO0, al: pts[4].al });
  const g = novo(kosina).seg(pts);
  assert.strictEqual(g.length, pts.length - 1);
  assert.strictEqual(g[4], -1);
});

console.log('Kvalitet GPS-a:');
t('vlaka bez tačnosti po tački → null; sa tačnošću → medijan i ocjena', () => {
  const inst = novo(null);
  const pts = vlaka(4, 20, 0, 1);
  assert.strictEqual(inst.kv(pts), null);
  pts.forEach((p, i) => { p.ac = i < 15 ? 6 : 18; });
  const k = inst.kv(pts);
  assert.strictEqual(k.med, 6);
  assert.ok(k.udioSlab >= 20 && k.udioSlab <= 30, 'udio ' + k.udioSlab);
  assert.strictEqual(k.dobar, false);
  pts.forEach(p => { p.ac = 7; });
  assert.strictEqual(inst.kv(pts).dobar, true);
});

console.log(`\n${pass} prošlo, ${fail} palo`);
process.exit(fail ? 1 : 0);
