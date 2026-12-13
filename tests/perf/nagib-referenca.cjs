// Korak 0 — mjerenje tačnosti nagiba na sintetičkom DEM-u sa POZNATOM istinom.
// Pokretanje: node tests/perf/nagib-referenca.cjs [--sweep]
// Nije dio CI-ja (mjeri, ne tvrdi). Služi da se izmjena algoritma vidi kao broj, prije/poslije.
// Model izvora: DEM ~30 m (čvorovi razmaka 30 m + šum), bilinearno razvučen na z14 piksel (~6,8 m), kao Terrarium.
'use strict';
const path = require('path');
const DQ = require(path.join(__dirname, '../../static/js/dem-quality.js'));

const W = 256, M = 6.76;            // piksel z14 na ~45 N
const NODE = 30;                    // razmak čvorova izvornog DEM-a
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ── površi: h(x,y) u metrima; x,y u metrima od centra ──
const SURF = {
  'ravan 10%': (x, y) => 0.10 * x,
  'ravan 20%': (x, y) => 0.20 * x,
  'ravan 30%': (x, y) => 0.30 * x,
  'ravan 40%': (x, y) => 0.40 * x,
  'valovit (λ300 m, 20 m)': (x, y) => 20 * Math.sin(x / 48) + 12 * Math.cos(y / 60) + 0.12 * x,
  'stepenica 15%→40% (60 m)': (x, y) => { const s = 60; const x0 = -30; return 0.15 * x + 0.25 * Math.max(0, Math.min(s, x - x0)); },
  'greben/jarak (λ150 m, 8 m)': (x, y) => 8 * Math.sin(x / 24) + 0.10 * y,
};
function truthSlope(f, x, y) { const e = 0.5, dx = (f(x + e, y) - f(x - e, y)) / (2 * e), dy = (f(x, y + e) - f(x, y - e)) / (2 * e); return Math.hypot(dx, dy) * 100; }

function buildDem(f, noiseSigma, seed, corr) {
  const R = rng(seed), span = W * M, n = Math.ceil(span / NODE) + 3, half = span / 2;
  const nz = new Float64Array(n * n); for (let i = 0; i < nz.length; i++) nz[i] = gauss(R) * noiseSigma;
  let nn = nz; if (corr) { nn = new Float64Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const w = dx || dy ? 1 : 2; s += w * nz[yy * n + xx]; c += w; } nn[y * n + x] = s / c * Math.sqrt(c / 2.5); } }
  const node = (i, j) => f(-half + i * NODE - NODE, -half + j * NODE - NODE) + nn[j * n + i];
  const elev = new Float32Array(W * W), truth = new Float32Array(W * W);
  for (let py = 0; py < W; py++) for (let px = 0; px < W; px++) {
    const x = -half + (px + 0.5) * M, y = -half + (py + 0.5) * M, fx = (x + half) / NODE + 1, fy = (y + half) / NODE + 1, i = Math.floor(fx), j = Math.floor(fy), ax = fx - i, ay = fy - j;
    elev[py * W + px] = (1 - ax) * (1 - ay) * node(i, j) + ax * (1 - ay) * node(i + 1, j) + (1 - ax) * ay * node(i, j + 1) + ax * ay * node(i + 1, j + 1);
    truth[py * W + px] = truthSlope(f, x, y);
  }
  return { elev, truth };
}

// ── ZAMRZNUTE stare metode (kopije koda prije izmjene), da prije/poslije bude uporedivo ──
const OLD = {
  gradient(elev, px, py, metres) {
    const r = Math.max(1, Math.min(32, Math.round(30 / metres)));
    const x0 = Math.max(0, px - r), x1 = Math.min(255, px + r), y0 = Math.max(0, py - r), y1 = Math.min(255, py + r);
    const dx = (elev[py * 256 + x1] - elev[py * 256 + x0]) / ((x1 - x0) * metres), dy = (elev[y1 * 256 + px] - elev[y0 * 256 + px]) / ((y1 - y0) * metres);
    return Math.hypot(dx, dy) * 100;
  },
  smooth(elev, k) {
    const N = W + 1, S = new Float64Array(N * N), C = new Uint32Array(N * N), out = new Float32Array(W * W);
    for (let y = 0; y < W; y++) { let rs = 0, rc = 0; for (let x = 0; x < W; x++) { const v = elev[y * W + x]; if (Number.isFinite(v)) { rs += v; rc++; } const i = (y + 1) * N + x + 1; S[i] = S[i - N] + rs; C[i] = C[i - N] + rc; } }
    for (let y = 0; y < W; y++) { const y0 = Math.max(0, y - k), y1 = Math.min(W, y + k + 1); for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - k), x1 = Math.min(W, x + k + 1), a = y1 * N + x1, b = y0 * N + x1, c = y1 * N + x0, d = y0 * N + x0, n = C[a] - C[b] - C[c] + C[d]; out[y * W + x] = n ? (S[a] - S[b] - S[c] + S[d]) / n : NaN; } }
    return out;
  },
  horn(e, px, py, r, metres) {
    const g = (dx, dy) => e[(py + dy * r) * W + px + dx * r], step = r * metres;
    const dzdx = ((g(1, -1) + 2 * g(1, 0) + g(1, 1)) - (g(-1, -1) + 2 * g(-1, 0) + g(-1, 1))) / (8 * step), dzdy = ((g(-1, 1) + 2 * g(0, 1) + g(1, 1)) - (g(-1, -1) + 2 * g(0, -1) + g(1, -1))) / (8 * step);
    return Math.hypot(dzdx, dzdy) * 100;
  },
};
const MARGIN = 40;
function run(fn, elev) { const out = new Float32Array(W * W).fill(NaN); for (let y = MARGIN; y < W - MARGIN; y++) for (let x = MARGIN; x < W - MARGIN; x++) out[y * W + x] = fn(elev, x, y); return out; }

const METHODE = {
  'sirovo, razlika po osi (stara karta bez glađ.)': e => run((el, x, y) => OLD.gradient(el, x, y, M), e),
  'karta: kutija 75 m + razlika po osi (staro)': e => { const s = OLD.smooth(e, Math.max(1, Math.round(75 / M))); return run((el, x, y) => OLD.gradient(el, x, y, M), s); },
  'izvještaj: kutija 75 m + Horn (staro)': e => { const s = OLD.smooth(e, Math.max(1, Math.round(75 / M))), r = Math.max(1, Math.round(30 / M)); return run((el, x, y) => OLD.horn(el, x, y, r, M), s); },
};
// nove metode (ako postoje u dem-quality.js) — uključuju se same
if (DQ.slopeGrid) {
  METHODE['NOVO: DemQuality.slopeGrid (zadano)'] = e => { const o = DQ.slopeGrid(e, M); const out = new Float32Array(W * W).fill(NaN); for (let y = MARGIN; y < W - MARGIN; y++) for (let x = MARGIN; x < W - MARGIN; x++) out[y * W + x] = o[y * W + x]; return out; };
}
// sweep kandidata (Gauss σ × Horn razmak) — samo uz --sweep
const SWEEP = process.argv.includes('--sweep');
if (SWEEP && DQ.gaussSmooth) {
  const SGARG = (process.argv.find(a => a.startsWith('--sg=')) || '').slice(5);
  for (const sg of SGARG ? SGARG.split(',').map(Number) : [0, 10, 15, 20, 30, 45, 60]) for (const hr of SGARG ? [30] : [15, 30, 45]) {
    METHODE[`sweep: Gauss σ=${sg} m + Horn ${hr} m`] = e => { const s = sg ? DQ.gaussSmooth(e, sg / M) : e, r = Math.max(1, Math.round(hr / M)); return run((el, x, y) => OLD.horn(el, x, y, r, M), s); };
  }
}

function stat(est, truth) {
  const d = []; let lazno = 0, n = 0;
  for (let i = 0; i < est.length; i++) if (Number.isFinite(est[i])) { d.push(est[i] - truth[i]); n++; if (est[i] > truth[i] + 10) lazno++; }
  const ab = d.map(Math.abs).sort((a, b) => a - b), mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  return { bias: mean(d), mae: mean(ab), rmse: Math.sqrt(mean(d.map(v => v * v))), p90: ab[Math.floor(ab.length * 0.9)], lazno: lazno / n * 100 };
}

const SCEN = [];
const SUM = (process.argv.find(a => a.startsWith('--sum=')) || '').slice(6);
const NIVOI = SUM ? SUM.split(',').map(Number).map(v => [v, false]) : [[0, false], [2, false], [4, false], [3, true]];
for (const [ime, f] of Object.entries(SURF)) for (const [sg, corr] of NIVOI) SCEN.push({ ime, f, sg, corr });
const agg = {}; const rows = [];
for (const sc of SCEN) {
  const { elev, truth } = buildDem(sc.f, sc.sg, 1234 + sc.sg, sc.corr);
  for (const [mn, fn] of Object.entries(METHODE)) { const s = stat(fn(elev), truth); rows.push({ ...sc, mn, ...s }); const a = agg[mn] || (agg[mn] = { mae: 0, rmse: 0, bias: 0, p90: 0, lazno: 0, n: 0, mae2: 0, n2: 0 }); a.mae += s.mae; a.rmse += s.rmse; a.bias += s.bias; a.p90 += s.p90; a.lazno += s.lazno; a.n++; if (sc.sg > 0) { a.mae2 += s.mae; a.n2++; } }
}
const f1 = v => (v >= 0 ? '+' : '') + v.toFixed(1).padStart(5);
if (!process.argv.includes('--kratko')) {
  for (const sc of [...new Set(SCEN.map(s => s.ime))]) {
    console.log('\n' + sc);
    for (const sg of NIVOI) {
      console.log(`  šum ${sg[1] ? '3 m korel.' : String(sg[0]).padStart(2) + ' m       '}`);
      for (const r of rows.filter(r => r.ime === sc && r.sg === sg[0] && r.corr === sg[1])) console.log(`     ${r.mn.padEnd(52)} pristrasnost ${f1(r.bias)}  MAE ${r.mae.toFixed(1).padStart(5)}  p90 ${r.p90.toFixed(1).padStart(5)}  lažno strmo(>+10) ${r.lazno.toFixed(1).padStart(5)} %`);
    }
  }
}
console.log('\n=== ZBIRNO (prosjek preko svih površi i nivoa šuma) ===');
const lines = Object.entries(agg).map(([mn, a]) => ({ mn, bias: a.bias / a.n, mae: a.mae / a.n, rmse: a.rmse / a.n, p90: a.p90 / a.n, lazno: a.lazno / a.n, maeSum: a.n2 ? a.mae2 / a.n2 : NaN })).sort((a, b) => a.rmse - b.rmse);
for (const l of lines) console.log(`${l.mn.padEnd(52)} pristrasnost ${f1(l.bias)}  MAE ${l.mae.toFixed(1).padStart(5)}  MAE(sa šumom) ${l.maeSum.toFixed(1).padStart(5)}  RMSE ${l.rmse.toFixed(1).padStart(5)}  p90 ${l.p90.toFixed(1).padStart(5)}  lažno ${l.lazno.toFixed(1).padStart(5)} %`);
