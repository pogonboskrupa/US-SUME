// Poređenje metoda nagiba na STVARNIM Terrarium pločicama (bez istine — mjeri se razlika između metoda i procjena šuma).
// Pločice: node tests/perf/nagib-stvarni-dem.cjs <dir sa x-y.f32 (256×256 float32, metri)> ; z14.
'use strict';
const fs = require('fs'), path = require('path');
const DQ = require('../../static/js/dem-quality.js');
const dir = process.argv[2]; if (!dir) { console.log('treba direktorij sa .f32 pločicama'); process.exit(1); }
const W = 256;
const lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (256 * 2 ** z)))) * 180 / Math.PI;
function oldSmooth(elev, k) { const N = W + 1, S = new Float64Array(N * N), C = new Uint32Array(N * N), out = new Float32Array(W * W); for (let y = 0; y < W; y++) { let rs = 0, rc = 0; for (let x = 0; x < W; x++) { const v = elev[y * W + x]; if (Number.isFinite(v)) { rs += v; rc++; } const i = (y + 1) * N + x + 1; S[i] = S[i - N] + rs; C[i] = C[i - N] + rc; } } for (let y = 0; y < W; y++) { const y0 = Math.max(0, y - k), y1 = Math.min(W, y + k + 1); for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - k), x1 = Math.min(W, x + k + 1), a = y1 * N + x1, b = y0 * N + x1, c = y1 * N + x0, d = y0 * N + x0, n = C[a] - C[b] - C[c] + C[d]; out[y * W + x] = n ? (S[a] - S[b] - S[c] + S[d]) / n : NaN; } } return out; }
function horn(e, x, y, r, m) { const g = (a, b) => e[(y + b * r) * W + x + a * r], s = r * m; return Math.hypot(((g(1, -1) + 2 * g(1, 0) + g(1, 1)) - (g(-1, -1) + 2 * g(-1, 0) + g(-1, 1))) / (8 * s), ((g(-1, 1) + 2 * g(0, 1) + g(1, 1)) - (g(-1, -1) + 2 * g(0, -1) + g(1, -1))) / (8 * s)) * 100; }
const rows = [];
for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.f32'))) {
  const [tx, ty] = f.replace('.f32', '').split('-').map(Number);
  const raw = new Float32Array(fs.readFileSync(path.join(dir, f)).buffer.slice(0));
  if (raw.every(v => v < -1000)) continue;
  const m = Math.cos(lat((ty + 0.5) * 256, 14) * Math.PI / 180) * 156543.03392 / 2 ** 14, r = Math.max(1, Math.round(30 / m));
  const smOld = oldSmooth(raw, Math.max(1, Math.round(75 / m))), fld = DQ.slopeField(raw, m);
  const sgm = DQ.slopeField(raw, m, { sigmaM: 15 }).percent;
  const cls = (a, lim) => { let n = 0, c = 0; for (let y = 40; y < W - 40; y++) for (let x = 40; x < W - 40; x++) { const v = a(x, y); if (Number.isFinite(v)) { c++; if (v >= lim) n++; } } return n / c * 100; };
  const oldA = (x, y) => horn(smOld, x, y, r, m), rawA = (x, y) => horn(raw, x, y, r, m), nw = (x, y) => fld.percent[y * W + x];
  const mean = a => { let s = 0, c = 0; for (let y = 40; y < W - 40; y++) for (let x = 40; x < W - 40; x++) { const v = a(x, y); if (Number.isFinite(v)) { s += v; c++; } } return s / c; };
  rows.push({ f, m: m.toFixed(2), šum: fld.noise.toFixed(2), sigma: fld.sigmaM.toFixed(0), 'srednji%: staro/sirovo/novo': [mean(oldA), mean(rawA), mean(nw)].map(v => v.toFixed(1)).join(' / '), '≥30%: staro/sirovo/novo': [cls(oldA, 30), cls(rawA, 30), cls(nw, 30)].map(v => v.toFixed(1)).join(' / '), '≥45%: staro/sirovo/novo': [cls(oldA, 45), cls(rawA, 45), cls(nw, 45)].map(v => v.toFixed(1)).join(' / ') });
}
console.table(rows);
