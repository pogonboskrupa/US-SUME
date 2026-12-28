/* Plan kretanja kroz odjel pri doznaci (v6.9.0): kuda i kojim redom.
   Pojasevi idu od najniže granice prema gore, po izohipsama, od granice do granice.

   Izohipse same po sebi nisu dovoljne: gdje je teren blaži razmaknu se na 60 m, a gdje je
   strm na 8 m, pa pojas ne bi imao stalnu širinu. Zato se traži polje φ čiji je porast svuda
   ~1 m po metru i okrenut uz padinu (∇φ ≈ smjer uspona, najmanji kvadrati nad mrežom).
   Njegove linije idu kao izohipse, ali su razmaknute tačno za širinu pojasa. Uz donju granicu
   se smjer povija prema njoj, jer se prvi pojas vodi uz granicu.

   Čist račun, bez Leafleta i turfa: isti fajl radi u Workeru i u Node testovima. */
(function (root) {
'use strict';
const R = 6371000, RAD = Math.PI / 180, KAZNA_STARTA = .35;
const hyp = Math.hypot;

function uPoligonu(polys, x, y) {
  for (const p of polys) {
    let u = false;
    for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) u = !u;
    }
    if (u) return true;
  }
  return false;
}
// Mjesto presjeka duži p→q sa a→b kao udio na p→q (null kad se ne sijeku).
function presjek(p, q, a, b) {
  const rx = q[0] - p[0], ry = q[1] - p[1], sx = b[0] - a[0], sy = b[1] - a[1], d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-12) return null;
  const t = ((a[0] - p[0]) * sy - (a[1] - p[1]) * sx) / d, u = ((a[0] - p[0]) * ry - (a[1] - p[1]) * rx) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
const duzina = l => { let s = 0; for (let i = 1; i < l.length; i++) s += hyp(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
function uprosti(l, eps) {
  if (l.length < 3) return l.slice();
  const cuvaj = new Uint8Array(l.length), red = [[0, l.length - 1]]; cuvaj[0] = cuvaj[l.length - 1] = 1;
  while (red.length) {
    const [a, b] = red.pop(), A = l[a], B = l[b], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy; let m = -1, md = eps;
    for (let i = a + 1; i < b; i++) {
      const t = L2 ? Math.max(0, Math.min(1, ((l[i][0] - A[0]) * dx + (l[i][1] - A[1]) * dy) / L2)) : 0;
      const d = hyp(l[i][0] - A[0] - t * dx, l[i][1] - A[1] - t * dy); if (d > md) { md = d; m = i; }
    }
    if (m > 0) { cuvaj[m] = 1; red.push([a, m], [m, b]); }
  }
  return l.filter((_, i) => cuvaj[i]);
}
function zagladi(a, w, h, s) {
  const r = Math.max(1, Math.ceil(s * 2.5)), k = []; let z = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); z += v; }
  const b = new Float64Array(a.length), o = new Float64Array(a.length), C = (v, m) => v < 0 ? 0 : v > m ? m : v;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += a[y * w + C(x + i, w - 1)] * k[i + r]; b[y * w + x] = v / z; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -r; i <= r; i++) v += b[C(y + i, h - 1) * w + x] * k[i + r]; o[y * w + x] = v / z; }
  return o;
}
// φ iz željenog smjera (nx, ny): konjugovani gradijenti nad ivicama mreže unutar domena.
function polje(dom, nx, ny, W, H, c, poc, fiks) {
  const N = W * H, bb = new Float64Array(N), dg = new Float64Array(N), x = poc || new Float64Array(N);
  const E = [];
  for (let i = 0; i < N; i++) {
    if (!dom[i]) continue;
    if ((i + 1) % W && dom[i + 1]) E.push(i, i + 1, 0);
    if (i + W < N && dom[i + W]) E.push(i, i + W, 1);
  }
  for (let e = 0; e < E.length; e += 3) {
    const i = E[e], j = E[e + 1], d = c * (E[e + 2] ? (ny[i] + ny[j]) : (nx[i] + nx[j])) / 2;
    bb[j] += d; bb[i] -= d; dg[i]++; dg[j]++;
  }
  const A = (v, o) => { o.fill(0); for (let e = 0; e < E.length; e += 3) { const i = E[e], j = E[e + 1], d = v[j] - v[i]; o[j] += d; o[i] -= d; } };
  const Ax = new Float64Array(N), r = new Float64Array(N), p = new Float64Array(N), Ap = new Float64Array(N);
  // Zadane vrijednosti (uz put) se ne mijenjaju.
  if (fiks) for (let i = 0; i < N; i++) if (fiks[i] === fiks[i]) x[i] = fiks[i];
  A(x, Ax); let rz = 0, r0 = 0;
  const slob = i => dg[i] && !(fiks && fiks[i] === fiks[i]);
  for (let i = 0; i < N; i++) if (slob(i)) { r[i] = bb[i] - Ax[i]; p[i] = r[i] / dg[i]; rz += r[i] * p[i]; r0 += bb[i] * bb[i] / dg[i]; }
  for (let k = 0; k < 900 && rz > 1e-9 * (r0 || 1); k++) {
    A(p, Ap); let pAp = 0; for (let i = 0; i < N; i++) pAp += p[i] * Ap[i]; if (!(pAp > 0)) break;
    const al = rz / pAp; let nz = 0;
    for (let i = 0; i < N; i++) if (slob(i)) { x[i] += al * p[i]; r[i] -= al * Ap[i]; nz += r[i] * r[i] / dg[i]; }
    const be = nz / rz; rz = nz; for (let i = 0; i < N; i++) if (slob(i)) p[i] = r[i] / dg[i] + be * p[i];
  }
  return x;
}
// Linije nivoa kroz mrežu, spojene u neprekidne nizove.
function nivoi(f, dom, W, H, tacka, v) {
  const veze = new Map(), pt = new Map(), dodaj = (a, b) => { for (const [k, o] of [[a, b], [b, a]]) { const n = veze.get(k); n ? n.push(o) : veze.set(k, [o]); } };
  const rub = (i, j, x1, y1, x2, y2) => {
    const k = i < j ? i + '_' + j : j + '_' + i;
    if (!pt.has(k)) { const t = (v - f[i]) / (f[j] - f[i]); pt.set(k, tacka(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)); }
    return k;
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = y * W + x, b = a + 1, d = a + W, c = d + 1;
    if (!(dom[a] && dom[b] && dom[c] && dom[d])) continue;
    const s = [];
    if ((f[a] > v) !== (f[b] > v)) s.push(rub(a, b, x, y, x + 1, y));
    if ((f[b] > v) !== (f[c] > v)) s.push(rub(b, c, x + 1, y, x + 1, y + 1));
    if ((f[d] > v) !== (f[c] > v)) s.push(rub(d, c, x, y + 1, x + 1, y + 1));
    if ((f[a] > v) !== (f[d] > v)) s.push(rub(a, d, x, y, x, y + 1));
    if (s.length === 2) dodaj(s[0], s[1]);
    else if (s.length === 4) { const m = (f[a] + f[b] + f[c] + f[d]) / 4 > v; if (m === (f[a] > v)) { dodaj(s[0], s[1]); dodaj(s[2], s[3]); } else { dodaj(s[0], s[3]); dodaj(s[1], s[2]); } }
  }
  const bio = new Set(), out = [];
  const hod = k => { const l = [k]; bio.add(k); for (;;) { const n = veze.get(l[l.length - 1]).find(q => !bio.has(q)); if (n === undefined) break; bio.add(n); l.push(n); } return l; };
  for (const [k, n] of veze) if (n.length === 1 && !bio.has(k)) out.push(hod(k).map(q => pt.get(q)));
  for (const k of veze.keys()) if (!bio.has(k)) { const l = hod(k).map(q => pt.get(q)); if (l.length > 3) { l.push(l[0].slice()); out.push(l); } }
  return out;
}

// Udaljenost tačke od izlomljene linije.
function doLinije(p, l) { let n = Infinity; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b[0] - a[0], dy = b[1] - a[1], k = dx * dx + dy * dy, t = k ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / k)) : 0; n = Math.min(n, hyp(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)); } return n; }
const zgusni = (l, korak) => { const o = [l[0]]; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / korak)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
// U KML-u je jedan put često niz kratkih komada, i to u oba smjera: komadi čiji se krajevi dodiruju se spajaju, najravnijim nastavkom.
function spoji(linije) {
  const ost = linije.slice(), out = [], smjer = (a, b) => { const d = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  while (ost.length) {
    let l = ost.shift();
    for (let strana = 0; strana < 2; strana++, l = l.slice().reverse()) for (;;) {
      const k = l[l.length - 1], u = smjer(l[l.length - 2], k); let naj = null;
      ost.forEach((m, i) => { for (const n of [m, m.slice().reverse()]) { if (hyp(n[0][0] - k[0], n[0][1] - k[1]) > 15) continue; const v = smjer(n[0], n[1]), s = u[0] * v[0] + u[1] * v[1]; if (!naj || s > naj.s) naj = { s, i, n }; } });
      if (!naj) break; ost.splice(naj.i, 1); l = l.concat(naj.n.slice(1));
    }
    out.push(l);
  }
  return out;
}
// Put koji ide kroz odjel dijeli ga kao međa (put uz granicu ne): vraća njegove dijelove od ruba do ruba.
function krozOdjel(polys, l) {
  const g = zgusni(l, 5), D = g.map(q => uPoligonu(polys, q[0], q[1]) ? Math.min(...polys.flatMap(p => p.map(r => doLinije(q, r)))) : -1), out = [];
  for (let i = 0, j; i < g.length; i = j) {
    j = i + 1; if (D[i] < 0) continue; while (j < g.length && D[j] >= 0) j++;
    let a = i, b = j - 1; while (a < b && D[a] <= 40) a++; while (b > a && D[b] <= 40) b--;
    if ((b - a) * 4 < 100) continue;
    for (let k = 0; k < 14 && a && D[a] > 3; k++) a--;
    for (let k = 0; k < 14 && b < g.length - 1 && D[b] > 3; k++) b++;
    out.push(g.slice(a, b + 1));
  }
  return out;
}
// Ide se od puta, ne uprazno: od puta niz bočnu granicu do početka prvog donjeg pojasa.
function silazak(polys, putevi, s) {
  let prsten = null, na = 0, blizu = Infinity;
  for (const p of polys) { const r = zgusni(p[0], 5).slice(0, -1); r.forEach((q, i) => { const d = hyp(q[0] - s[0], q[1] - s[1]); if (d < blizu) { blizu = d; prsten = r; na = i; } }); }
  if (!prsten) return null;
  const dp = prsten.map(q => Math.min(...putevi.map(l => doLinije(q, l)))), prag = Math.max(25, Math.min(...dp) + 20);
  if (Math.min(...dp) > 1500) return null;
  let naj = null;
  for (const smj of [1, -1]) { const l = [prsten[na]]; let m = 0; for (let k = 1; k <= prsten.length && dp[(na + smj * (k - 1) + prsten.length * 2) % prsten.length] > prag; k++) { const q = prsten[(na + smj * k + prsten.length * 2) % prsten.length]; m += hyp(q[0] - l[l.length - 1][0], q[1] - l[l.length - 1][1]); l.push(q); } if (!naj || m < naj.m) naj = { m, l: l.reverse() }; }
  return naj;
}
// Pojas uz granicu, pomaknut prema unutra za zadani razmak.
function uzGranicu(polys, l, odmak) {
  const o = [];
  l.forEach((q, i) => { const a = l[Math.max(0, i - 3)], b = l[Math.min(l.length - 1, i + 3)], dx = b[0] - a[0], dy = b[1] - a[1], n = hyp(dx, dy); if (!n) return; for (const z of [1, -1]) { const t = [q[0] - z * dy / n * odmak, q[1] + z * dx / n * odmak]; if (uPoligonu(polys, t[0], t[1]) && doLinije(t, l) > odmak * .7) { o.push(t); break; } } });
  return o.length > 1 ? o : null;
}

function izracunaj(u) {
  const sirina = Number(u.sirina) || 20, ljudi = Math.max(1, Math.min(12, Math.round(Number(u.ljudi) || 1))), strmina = Number(u.strmina) || 0;
  if (sirina < 5 || sirina > 100) throw Error('Širina pojasa mora biti od 5 do 100 m.');
  const g = u.granica && u.granica.type === 'Feature' ? u.granica.geometry : u.granica;
  if (!g || !['Polygon', 'MultiPolygon'].includes(g.type)) throw Error('Odjel nema granicu.');
  const polysLL = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  let lo1 = Infinity, lo2 = -Infinity, la1 = Infinity, la2 = -Infinity;
  for (const p of polysLL) for (const q of p[0]) { lo1 = Math.min(lo1, q[0]); lo2 = Math.max(lo2, q[0]); la1 = Math.min(la1, q[1]); la2 = Math.max(la2, q[1]); }
  const cos = Math.cos((la1 + la2) / 2 * RAD), kx = R * RAD * cos, ky = R * RAD;
  const uM = q => [(q[0] - lo1) * kx, (q[1] - la1) * ky], uLL = q => [q[0] / kx + lo1, q[1] / ky + la1];
  const polys = polysLL.map(p => p.map(r => r.map(uM))), SX = (lo2 - lo1) * kx, SY = (la2 - la1) * ky;
  if (!(SX > 5) || !(SY > 5)) throw Error('Granica odjela nije ispravna.');
  if (Math.max(SX, SY) > 12000) throw Error('Područje je preveliko za jedan plan. Izaberi manji odjel.');
  const c = Math.max(5, Math.min(10, sirina / 2), Math.sqrt(SX * SY / 45000)), RUB = 3;
  const W = Math.ceil(SX / c) + 1 + 2 * RUB, H = Math.ceil(SY / c) + 1 + 2 * RUB, N = W * H;
  const tacka = (x, y) => [(x - RUB) * c, (y - RUB) * c];

  // ── Visine ──
  const h0 = new Float64Array(N), unut = new Uint8Array(N); let fali = 0, uk = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, p = tacka(x, y), ll = uLL(p); unut[i] = uPoligonu(polys, p[0], p[1]) ? 1 : 0;
    h0[i] = u.visina(ll[0], ll[1]); if (unut[i]) { uk++; if (!Number.isFinite(h0[i])) fali++; }
  }
  if (!uk) throw Error('Granica odjela je premala za plan.');
  if (fali) throw Error('Nema visina terena za cijeli odjel.');
  let zadnja = 0; for (let i = 0; i < N; i++) { if (Number.isFinite(h0[i])) zadnja = h0[i]; else h0[i] = zadnja; }
  const h = zagladi(h0, W, H, 25 / c);
  const dom = unut.slice(); for (let k = 0; k < 2; k++) { const p = dom.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!p[i] && (p[i - 1] || p[i + 1] || p[i - W] || p[i + W])) dom[i] = 1; } }

  // ── Smjer uspona ──
  const vx = new Float64Array(N), vy = new Float64Array(N), sig = new Float64Array(N), nagib = new Float64Array(N); let sr = 0, mn = Infinity, mx = -Infinity;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, xa = Math.max(0, x - 1), xb = Math.min(W - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(H - 1, y + 1);
    const gx = (h[y * W + xb] - h[y * W + xa]) / ((xb - xa) * c), gy = (h[yb * W + x] - h[ya * W + x]) / ((yb - ya) * c), s = hyp(gx, gy);
    nagib[i] = s; sig[i] = s * s / (s * s + .0025); if (s > 0) { vx[i] = gx / s * sig[i]; vy[i] = gy / s * sig[i]; }
    if (unut[i]) { sr += s; mn = Math.min(mn, h[i]); mx = Math.max(mx, h[i]); }
  }
  sr /= uk; const ravno = mx - mn < 4 || sr < .02;
  const sx = zagladi(vx, W, H, 40 / c), sy = zagladi(vy, W, H, 40 / c), nx = new Float64Array(N), ny = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    let a = ravno ? (SX >= SY ? 0 : 1) : vx[i] + sx[i] * (1 - sig[i]), b = ravno ? (SX >= SY ? 1 : 0) : vy[i] + sy[i] * (1 - sig[i]); const l = hyp(a, b);
    if (l > 1e-6) { nx[i] = a / l; ny[i] = b / l; }
  }
  const uMrezi = (x, y) => Math.max(0, Math.min(H - 1, Math.round(y / c) + RUB)) * W + Math.max(0, Math.min(W - 1, Math.round(x / c) + RUB));
  // Donja granica: dijelovi ruba iznad kojih se teren penje. Uz njih pojas ide uz granicu.
  const donja = [];
  for (const p of polys) {
    const r = p[0], gust = []; for (let i = 1; i < r.length; i++) { const d = hyp(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]), n = Math.max(1, Math.round(d / c)); for (let k = 0; k < n; k++) gust.push([r[i - 1][0] + (r[i][0] - r[i - 1][0]) * k / n, r[i - 1][1] + (r[i][1] - r[i - 1][1]) * k / n]); }
    const M = gust.length, k = Math.max(1, Math.round(45 / c)); if (M < 8) continue;
    let pov = 0; for (let i = 0; i < M; i++) { const a = gust[i], b = gust[(i + 1) % M]; pov += a[0] * b[1] - b[0] * a[1]; }
    for (let i = 0; i < M; i++) {
      const a = gust[(i - k + M * 9) % M], b = gust[(i + k) % M], dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy); if (l < c) continue;
      const ux = (pov > 0 ? -dy : dy) / l, uy = (pov > 0 ? dx : -dx) / l, j = uMrezi(gust[i][0], gust[i][1]);
      if (ux * nx[j] + uy * ny[j] > .62) donja.push({ x: gust[i][0], y: gust[i][1], ux, uy, i: j });
    }
  }
  const dosegG = 2.5 * sirina, bx = nx.slice(), by = ny.slice();
  // Put uz granicu odjela je polazna linija: prvi pojas ide uz put, drugi se vraća uz njega.
  // Ne važi kad je put na gornjoj strani (teren od njega pada), tada se do donjeg kraja silazi.
  const putevi = spoji((u.put || []).map(l => l.map(uM)).filter(l => l.length > 1)), cesta = [];
  if (putevi.length) for (const p of polys) {
    const r = zgusni(p[0], c); let pov = 0; for (let i = 0; i < r.length - 1; i++) pov += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
    const M = r.length - 1, k = Math.max(1, Math.round(30 / c)), uz = r.slice(0, M).map(q => Math.min(...putevi.map(l => doLinije(q, l))) < 40);
    for (let i = 0; i < M; i++) {
      if (!uz[i]) continue; const a = r[(i - k + M * 9) % M], b = r[(i + k) % M], dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy); if (l < c) continue;
      const ux = (pov > 0 ? -dy : dy) / l, uy = (pov > 0 ? dx : -dx) / l, j = uMrezi(r[i][0], r[i][1]);
      if (ux * nx[j] + uy * ny[j] > -.3) cesta.push({ x: r[i][0], y: r[i][1], ux, uy, i: j });
    }
  }
  if (cesta.length * c < 4 * sirina) cesta.length = 0;
  if (donja.length) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!dom[i]) continue; const p = tacka(x, y); let a = 0, b = 0, t = 0, md = Infinity;
    for (const q of donja) { const d = hyp(p[0] - q.x, p[1] - q.y); if (d < md) md = d; if (d < 3 * dosegG) { const w = Math.exp(-d / (.6 * sirina)) + 1e-12; a += q.ux * w; b += q.uy * w; t += w; } }
    if (md > 3 * dosegG || !t) continue;
    const l = hyp(a, b) || 1, w = Math.exp(-((md / dosegG) ** 2)); a = nx[i] * (1 - w) + a / l * w; b = ny[i] * (1 - w) + b / l * w;
    const m = hyp(a, b); if (m > 1e-6) { bx[i] = a / m; by[i] = b / m; }
  }
  // Od puta se prema nagibu prelazi postepeno, a dalje od njega pojas smije ići koso najviše 10 %.
  if (cesta.length) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!dom[i]) continue; const p = tacka(x, y); let a = 0, b = 0, t = 0, md = Infinity;
    for (const q of cesta) { const d = hyp(p[0] - q.x, p[1] - q.y); if (d < md) md = d; const w = Math.exp(-d / sirina) + 1e-12; a += q.ux * w; b += q.uy * w; t += w; }
    if (md > 12 * sirina) continue;
    const l = hyp(a, b) || 1, w = Math.exp(-((md / (5 * sirina)) ** 2)); a = bx[i] * (1 - w) + a / l * w; b = by[i] * (1 - w) + b / l * w;
    let m = hyp(a, b); if (m < 1e-6) continue; a /= m; b /= m;
    const slobodno = Math.max(0, Math.min(1, (3 * sirina - md) / (2 * sirina))), najvise = Math.asin(Math.min(1, .1 / Math.max(nagib[i], 1e-6)));
    const kut = Math.atan2(nx[i] * b - ny[i] * a, nx[i] * a + ny[i] * b), dozv = najvise + (Math.PI - najvise) * slobodno;
    if (Math.abs(kut) > dozv && (nx[i] || ny[i])) { const q = Math.atan2(ny[i], nx[i]) + Math.sign(kut) * dozv; a = Math.cos(q); b = Math.sin(q); }
    bx[i] = a; by[i] = b;
  }
  // Uz sam put linija nivoa je udaljenost od puta, pa su prva dva pojasa (tamo i nazad) paralelna s njim.
  let fiks = null;
  if (cesta.length) { fiks = new Float64Array(N).fill(NaN); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!unut[i]) continue; const p = tacka(x, y); let d = Infinity; for (const q of cesta) d = Math.min(d, hyp(p[0] - q.x, p[1] - q.y)); if (d < 2 * sirina) fiks[i] = d; } }
  // Sam smjer izohipsi se u jarugama i na kosama ne može spojiti u polje jednakog razmaka;
  // nekoliko koraka vraća porast na 1 (širina pojasa ostaje) uz najmanje skretanje od izohipse.
  let f = polje(dom, bx, by, W, H, c, null, fiks), px = bx, py = by;
  for (let k = 0; k < 4; k++) {
    const qx = new Float64Array(N), qy = new Float64Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!dom[i]) continue; const L = x && dom[i - 1] ? i - 1 : i, D = x < W - 1 && dom[i + 1] ? i + 1 : i, G = y && dom[i - W] ? i - W : i, B = y < H - 1 && dom[i + W] ? i + W : i;
      let a = D > L ? (f[D] - f[L]) / ((D - L) * c) : 0, b = B > G ? (f[B] - f[G]) / ((B - G) / W * c) : 0; const l = hyp(a, b);
      if (l < .15) { qx[i] = px[i]; qy[i] = py[i]; continue; }
      const vuci = cesta.length ? .8 : .25; a = a / l + bx[i] * vuci; b = b / l + by[i] * vuci; const m = hyp(a, b) || 1; qx[i] = a / m; qy[i] = b / m;
    }
    f = polje(dom, qx, qy, W, H, c, f, fiks); px = qx; py = qy;
  }

  // ── Linije pojaseva ──
  const rubovi = []; for (const p of polys) for (const r of p) for (let i = 1; i < r.length; i++) rubovi.push([r[i - 1], r[i], 'granica']);
  const krozPut = putevi.flatMap(l => krozOdjel(polys, l));
  const medje = (u.medje || []).filter(l => l && l.length > 1).map(l => l.map(uM)).concat(krozPut), medjeR = []; for (const l of medje) for (let i = 1; i < l.length; i++) medjeR.push([l[i - 1], l[i], 'međa']);
  const sjece = (a, b, R2) => { for (const s of R2) if (presjek(a, b, s[0], s[1]) !== null) return true; return false; };
  let fmin = Infinity, fmax = -Infinity; for (let i = 0; i < N; i++) if (unut[i]) { fmin = Math.min(fmin, f[i]); fmax = Math.max(fmax, f[i]); }
  const dv = donja.map(q => f[q.i]).sort((a, b) => a - b), nula = dv.length > 5 ? dv[Math.floor(dv.length * .3)] : fmin;
  let prvi = cesta.length ? sirina / 2 : nula + sirina / 2; while (prvi - sirina > fmin + sirina * .15) prvi -= sirina;
  const minD = Math.max(20, sirina * 1.2), strmo = [], pojasevi = [];
  const izreziNiz = l => {   // [{l, a, b}] — dijelovi unutar odjela, sa razlogom kraja
    const out = [], zat = l.length > 3 && hyp(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) < 1e-6; let tek = null, uz = '';
    const zavrsi = z => { if (tek && tek.l.length > 1) { tek.b = z; out.push(tek); } tek = null; };
    if (uPoligonu(polys, l[0][0], l[0][1])) tek = { l: [l[0]], a: 'teren', b: '' };
    for (let i = 1; i < l.length; i++) {
      const A = l[i - 1], B = l[i], rez = [], x1 = Math.min(A[0], B[0]), x2 = Math.max(A[0], B[0]), y1 = Math.min(A[1], B[1]), y2 = Math.max(A[1], B[1]);
      for (const L of [rubovi, medjeR]) for (const s of L) { if (Math.max(s[0][0], s[1][0]) < x1 || Math.min(s[0][0], s[1][0]) > x2 || Math.max(s[0][1], s[1][1]) < y1 || Math.min(s[0][1], s[1][1]) > y2) continue; const t = presjek(A, B, s[0], s[1]); if (t !== null) rez.push([t, s[2]]); }
      rez.sort((a, b) => a[0] - b[0]); let t0 = 0;
      for (let k = 0; k <= rez.length; k++) {
        const t1 = k < rez.length ? rez[k][0] : 1, m = (t0 + t1) / 2, P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
        if (t1 - t0 > 1e-9) { const pm = P(m); if (uPoligonu(polys, pm[0], pm[1])) { if (!tek) tek = { l: [P(t0)], a: uz || 'granica', b: '' }; tek.l.push(P(t1)); } else if (tek) zavrsi('granica'); }
        if (k < rez.length) { uz = rez[k][1]; if (tek && tek.l.length > 1) zavrsi(uz); }
        t0 = t1;
      }
    }
    zavrsi('teren');
    if (zat && out.length > 1 && out[0].a === 'teren' && out[out.length - 1].b === 'teren') { const z = out.pop(), p = out[0]; out[0] = { l: z.l.concat(p.l.slice(1)), a: z.a, b: p.b }; }
    else if (zat && out.length === 1 && out[0].a === 'teren' && out[0].b === 'teren') out[0].krug = true;
    return out;
  };
  const nagibNa = p => nagib[uMrezi(p[0], p[1])] * 100;
  const bezStrmine = d => {
    if (!strmina || !d.l.some(p => nagibNa(p) > strmina)) return [d];
    const gust = [d.l[0]]; for (let i = 1; i < d.l.length; i++) { const A = d.l[i - 1], B = d.l[i], n = Math.max(1, Math.ceil(hyp(B[0] - A[0], B[1] - A[1]) / 5)); for (let k = 1; k <= n; k++) gust.push([A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n]); }
    const st = gust.map(p => nagibNa(p) > strmina), out = []; let i = 0, od = 0, a = d.a;
    while (i < gust.length) {
      if (!st[i]) { i++; continue; } let j = i; while (j + 1 < gust.length && st[j + 1]) j++;
      if (duzina(gust.slice(i, j + 1)) > 30) { if (i - od > 1) out.push({ l: gust.slice(od, i + 1), a, b: 'strmina' }); strmo.push(gust.slice(i, j + 1)); od = j; a = 'strmina'; }
      i = j + 1;
    }
    if (gust.length - od > 1) out.push({ l: gust.slice(od), a, b: d.b, krug: d.krug && !od }); return out;
  };
  const smjer = (l, kraj) => { const n = l.length, a = kraj ? l[Math.max(0, n - 4)] : l[Math.min(n - 1, 3)], b = kraj ? l[n - 1] : l[0], d = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  const JAZ = Math.max(60, 3 * sirina);
  for (let v = prvi, nivo = 0; v < fmax; v += sirina, nivo++) {
    if (nivo > 1500) throw Error('Previše pojaseva. Povećaj širinu.');
    let dij = nivoi(f, dom, W, H, tacka, v).flatMap(izreziNiz).flatMap(bezStrmine).map(d => ({ ...d, l: uprosti(d.l, 1.2) })).filter(d => duzina(d.l) >= 6).map(d => ({ dij: [d], krug: d.krug }));
    // Kratak prekid (usjek granice, jaruga, uska strmina) ne prekida pojas: pređe se i nastavi.
    for (;;) {
      let naj = null;
      for (let i = 0; i < dij.length; i++) for (let j = i + 1; j < dij.length; j++) {
        if (dij[i].krug || dij[j].krug) continue;
        for (const [ki, kj] of [[1, 0], [0, 1], [1, 1], [0, 0]]) {
          const A = dij[i].dij, B = dij[j].dij, da = ki ? A[A.length - 1] : A[0], db = kj ? B[B.length - 1] : B[0], a = ki ? da.l[da.l.length - 1] : da.l[0], b = kj ? db.l[db.l.length - 1] : db.l[0];
          const d = hyp(b[0] - a[0], b[1] - a[1]), ra = ki ? da.b : da.a, rb = kj ? db.b : db.a; if (d > JAZ || (naj && d >= naj.d) || ra === 'međa' && rb === 'međa') continue;
          if (d > 1) { const s = smjer(da.l, ki), t = smjer(db.l, kj), w = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; if (s[0] * w[0] + s[1] * w[1] < .2 || t[0] * w[0] + t[1] * w[1] > -.2) continue; }
          if (medjeR.length && sjece(a, b, medjeR)) continue;
          naj = { d, i, j, ki, kj };
        }
      }
      if (!naj) break;
      const ok = P => P.slice().reverse().map(d => ({ l: d.l.slice().reverse(), a: d.b, b: d.a })), A = naj.ki ? dij[naj.i].dij : ok(dij[naj.i].dij), B = naj.kj ? ok(dij[naj.j].dij) : dij[naj.j].dij;
      dij[naj.i] = { dij: A.concat(B) }; dij.splice(naj.j, 1);
    }
    for (const p of dij) { const m = p.dij.reduce((s, d) => s + duzina(d.l), 0); if (m >= minD) pojasevi.push({ nivo, dij: p.dij, m, krug: !!p.krug }); }
  }
  if (!pojasevi.length) throw Error('Odjel je premalen za ovu širinu pojasa.');

  // ── Red obilaska ──
  const uzorci = pojasevi.map(p => { const o = []; for (const d of p.dij) for (let i = 1; i < d.l.length; i++) { const A = d.l[i - 1], B = d.l[i], n = Math.max(1, Math.ceil(hyp(B[0] - A[0], B[1] - A[1]) / sirina)); for (let k = 0; k < n; k++) o.push([A[0] + (B[0] - A[0]) * (k + .5) / n, A[1] + (B[1] - A[1]) * (k + .5) / n]); } return o; });
  const poNivou = new Map(); pojasevi.forEach((p, i) => { const l = poNivou.get(p.nivo); l ? l.push(i) : poNivou.set(p.nivo, [i]); });
  const ispod = pojasevi.map(() => []), iznad = pojasevi.map(() => []);
  pojasevi.forEach((p, i) => { for (const j of poNivou.get(p.nivo + 1) || []) { let n = 0; for (const a of uzorci[i]) { for (const b of uzorci[j]) if (hyp(a[0] - b[0], a[1] - b[1]) < 1.6 * sirina && !(medjeR.length && sjece(a, b, medjeR))) { n++; break; } if (n > 1) break; } if (n) { iznad[i].push(j); ispod[j].push(i); } } });
  // Međa (put, potok, greben) dijeli odjel na dijelove: prvo se završi jedan, pa se prelazi u drugi.
  const dio = new Int32Array(pojasevi.length).fill(-1); let brD = 0;
  if (medjeR.length) for (let i = 0; i < pojasevi.length; i++) if (dio[i] < 0) { const st = [i]; dio[i] = brD; while (st.length) { const k = st.pop(); for (const j of iznad[k].concat(ispod[k])) if (dio[j] < 0) { dio[j] = brD; st.push(j); } } brD++; }
  // Put se zna završiti usred odjela, pa dijelovi ostanu spojeni oko njegovog kraja: zato se gleda i strana puta.
  if (medje.length) {
    const strana = (l, q) => { let n = Infinity, z = 0; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = doLinije(q, [a, b]); if (d < n) { n = d; z = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0 ? 1 : 0; } } return z; };
    const kljuc = new Map();
    pojasevi.forEach((p, i) => { const k = dio[i] + ':' + medje.map(l => uzorci[i].filter(q => strana(l, q)).length * 2 > uzorci[i].length ? 1 : 0).join(''); if (!kljuc.has(k)) kljuc.set(k, kljuc.size); dio[i] = kljuc.get(k); });
  }
  const poc = (i, o) => { const P = pojasevi[i].dij, d = o ? P[P.length - 1] : P[0]; return o ? d.l[d.l.length - 1] : d.l[0]; };
  const raz = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
  const red = (startI, startO) => {
    const gotov = new Uint8Array(pojasevi.length), out = []; let gdje = null, prelaz = 0, ost = pojasevi.length;
    while (ost) {
      let naj = null;
      if (!out.length) naj = { i: startI, o: startO, d: 0 };
      else for (let i = 0; i < pojasevi.length; i++) {
        if (gotov[i] || ispod[i].some(j => !gotov[j])) continue;
        // Pojas iznad upravo završenog se nastavlja prije odlaska drugamo; među dalekima niži ima prednost.
        const krugD = pojasevi[i].krug ? Math.min(...pojasevi[i].dij[0].l.map(q => raz(gdje, q))) : Infinity;
        for (const o of [0, 1]) { const d = Math.min(raz(gdje, poc(i, o)), krugD), cij = d + pojasevi[i].nivo * sirina * KAZNA_STARTA + (dio[i] === out.dio ? 0 : 1e5); if (!naj || cij < naj.c) naj = { i, o, d, c: cij }; }
      }
      const grupa = [naj]; out.dio = dio[naj.i]; gotov[naj.i] = 1; ost--; prelaz += naj.d;
      // Ko je u prošlom prolazu bio najviše, vraća se po svom pojasu (mjera za razmak), pa je novih pojaseva jedan manje.
      const vrh = out.length ? out[out.length - 1].at(-1) : null;
      if (ljudi > 1 && vrh && iznad[vrh.i].includes(naj.i)) grupa.vodilja = vrh.i;
      // Ekipa ide naporedo: jedan iznad drugog, istim smjerom, dok ima pojasa odmah iznad.
      while (grupa.length < ljudi - (grupa.vodilja === undefined ? 0 : 1)) {
        const z = grupa[grupa.length - 1], kand = iznad[z.i].filter(j => !gotov[j] && ispod[j].every(q => gotov[q])).sort((a, b) => pojasevi[b].m - pojasevi[a].m)[0];
        if (kand === undefined) break;
        const o = raz(poc(kand, 0), poc(z.i, z.o)) + raz(poc(kand, 1), poc(z.i, 1 - z.o)) <= raz(poc(kand, 1), poc(z.i, z.o)) + raz(poc(kand, 0), poc(z.i, 1 - z.o)) ? 0 : 1;
        grupa.push({ i: kand, o }); gotov[kand] = 1; ost--;
      }
      out.push(grupa); const z = grupa[grupa.length - 1]; gdje = pojasevi[z.i].krug ? (pojasevi[z.i].uz = out.length > 1 && gdje ? pojasevi[z.i].dij[0].l.reduce((a, b) => raz(gdje, b) < raz(gdje, a) ? b : a) : poc(z.i, z.o)) : poc(z.i, 1 - z.o);
    }
    return { out, prelaz };
  };
  const vis = pojasevi.map((p, i) => uzorci[i].reduce((s, q) => s + h[uMrezi(q[0], q[1])], 0) / uzorci[i].length);
  const slob = pojasevi.map((_, i) => i).filter(i => !ispod[i].length), duzi = slob.filter(i => pojasevi[i].m >= 3 * sirina);
  let start = (duzi.length ? duzi : slob).reduce((a, b) => vis[b] < vis[a] ? b : a);
  if (cesta.length) {   // kreće se pojasom koji najduže ide uz put
    const uzPut = i => uzorci[i].filter(q => cesta.some(z => hyp(q[0] - z.x, q[1] - z.y) < 1.3 * sirina)).length;
    const n = pojasevi.map((_, i) => uzPut(i)), naj = n.indexOf(Math.max(...n)); if (n[naj] > 1) start = naj;
  }
  const od = u.od ? uM(u.od) : null, A0 = red(start, 0), A1 = red(start, 1);
  let prvo = A0.prelaz <= A1.prelaz ? 0 : 1;
  if (od && Math.min(raz(od, poc(start, 0)), raz(od, poc(start, 1))) < 2500) prvo = raz(od, poc(start, 0)) <= raz(od, poc(start, 1)) ? 0 : 1;
  const sil = putevi.length && !cesta.length ? [0, 1].map(o => silazak(polys, putevi, poc(start, o))) : [null, null];
  // S putem odlučuje kraći silazak; „Strana” i dalje okreće.
  if (sil[0] && sil[1]) prvo = sil[0].m <= sil[1].m ? 0 : 1;
  // Uz put se kreće od nižeg kraja.
  if (cesta.length) prvo = h[uMrezi(...poc(start, 0))] <= h[uMrezi(...poc(start, 1))] ? 0 : 1;
  if (u.okreni) prvo = 1 - prvo;
  const R0 = prvo ? A1 : A0;

  // ── Zapis ──
  const LL = l => l.map(q => { const a = uLL(q); return [+a[0].toFixed(6), +a[1].toFixed(6)]; }), prolazi = []; let br = 0, ukupno = 0;
  // Ko je već na donjem kraju (put je odmah tu), ne treba silazak.
  let trake = [], stanje = cesta.length ? 'duz-puta' : putevi.length ? 'uz-put' : 'nema-puta';
  const S = sil[prvo];
  if (S && S.m >= 3 * sirina) { for (let k = 0; k < ljudi; k++) { const t = uzGranicu(polys, S.l, sirina * (k + .5)); if (t) trake.push({ tko: k + 1, l: uprosti(t, 1.2) }); } if (trake.length) stanje = 'ima'; }
  const sirinaTraka = trake.length * sirina, rez = l => {
    if (!trake.length) return l;
    const g = zgusni(l, 3); let a = 0, b = g.length - 1; while (a < b && doLinije(g[a], S.l) < sirinaTraka) a++; while (b > a && doLinije(g[b], S.l) < sirinaTraka) b--;
    return b - a < 2 ? l : uprosti(g.slice(a, b + 1), 1.2);
  };
  // Red u ekipi, od najnižeg: prvi počinje dole; kad neko prati svoj pojas, on je prvi, pa onaj koji je pratio prošli put.
  let red2 = Array.from({ length: ljudi }, (_, k) => k + 1); const vodilje = [], brPoj = new Map();
  if (trake.length) {
    prolazi.push(trake.map(t => { const m = duzina(t.l); ukupno += m; const o = zgusni(t.l, sirina); return { br: ++br, tko: t.tko, m: Math.round(m), h: Math.round(o.reduce((s, q) => s + h[uMrezi(q[0], q[1])], 0) / o.length), krug: false, silaz: true, a: 'put', b: 'granica', dij: [LL(t.l)] }; }));
    vodilje.push(null);
  }
  for (const gr of R0.out) {
    const prati = gr.vodilja !== undefined, v = prati ? red2[0] : 0, mjesta = red2.slice(0, gr.length + (prati ? 1 : 0)), gore = mjesta[mjesta.length - 1];
    vodilje.push(prati ? { br: brPoj.get(gr.vodilja), tko: v } : null);
    prolazi.push(gr.map(({ i, o }, k) => {
    const p = pojasevi[i]; let P = o ? p.dij.slice().reverse().map(d => ({ l: d.l.slice().reverse(), a: d.b, b: d.a })) : p.dij;
    if (p.krug && p.uz) { const l = P[0].l.slice(0, -1), k = l.indexOf(p.uz); if (k > 0) P = [{ ...P[0], l: l.slice(k).concat(l.slice(0, k), [l[k]]) }]; }
    P = P.map(d => ({ ...d, l: rez(d.l) })); const duz = P.reduce((s, d) => s + duzina(d.l), 0); ukupno += duz; brPoj.set(i, ++br); return { br, tko: mjesta[k + (prati ? 1 : 0)], m: Math.round(duz), h: Math.round(vis[i]), krug: p.krug, a: P[0].a, b: P[P.length - 1].b, dij: P.map(d => LL(d.l)) };
  }));
    const ost = mjesta.filter(x => x !== gore && x !== v).reverse();
    red2 = [gore, ...(v && v !== gore ? [v] : []), ...ost, ...red2.filter(x => !mjesta.includes(x))];
  }
  // Koliko odjela pojasevi stvarno obuhvate (kontrola računa, prikazuje se kad je manje od 90 %).
  let pokr = 0; const kut = new Map(), KK = sirina; uzorci.forEach((o, i) => { for (const d of pojasevi[i].dij) for (let k = 1; k < d.l.length; k++) { const a = d.l[k - 1], b = d.l[k], n = Math.max(1, Math.ceil(raz(a, b) / 5)); for (let t = 0; t <= n; t++) { const q = [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n], key = Math.floor(q[0] / KK) + ':' + Math.floor(q[1] / KK); const l = kut.get(key); l ? l.push(q) : kut.set(key, [q]); } } });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!unut[y * W + x]) continue; const p = tacka(x, y), X = Math.floor(p[0] / KK), Y = Math.floor(p[1] / KK); let ok = false; for (let a = -1; a < 2 && !ok; a++) for (let b = -1; b < 2 && !ok; b++) for (const q of kut.get((X + a) + ':' + (Y + b)) || []) if (raz(p, q) <= sirina * .62) { ok = true; break; } if (ok) pokr++; }
  return { sirina, ljudi, prolazi, vodilje, brPojaseva: br, silaz: stanje, putKroz: krozPut.length, ukupnoM: Math.round(ukupno), prelazM: Math.round(R0.prelaz), pokriveno: pokr / uk, ravno, visMin: Math.round(mn), visMax: Math.round(mx), strmo: strmo.map(l => LL(uprosti(l, 2))) };
}
// Visina iz Terrarium pločica (dekodirane, 256×256) — bilinearno.
function visinaIzPlocica(z, plocice) {
  const M = new Map(plocice.map(p => [p.x + ':' + p.y, p.elev])), svijet = 256 * 2 ** z;
  const px = (x, y) => { const X = Math.floor(x / 256), Y = Math.floor(y / 256), e = M.get(X + ':' + Y), v = e ? e[(y - Y * 256) * 256 + x - X * 256] : NaN; return v > -1000 && v < 9000 ? v : NaN; };
  return (lo, la) => { const x = (lo + 180) / 360 * svijet - .5, y = (1 - Math.asinh(Math.tan(la * RAD)) / Math.PI) / 2 * svijet - .5, X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y; return px(X, Y) * (1 - a) * (1 - b) + px(X + 1, Y) * a * (1 - b) + px(X, Y + 1) * (1 - a) * b + px(X + 1, Y + 1) * a * b; };
}
const API = { izracunaj, visinaIzPlocica };
if (typeof module !== 'undefined' && module.exports) { module.exports = API; return; }
root.PlanKretanja = API;
if (typeof root.document === 'undefined' && typeof root.importScripts === 'function') root.onmessage = e => {
  try { const { z, plocice, ...u } = e.data; root.postMessage({ ok: true, r: izracunaj({ ...u, visina: visinaIzPlocica(z, plocice) }) }); }
  catch (err) { root.postMessage({ ok: false, e: err.message }); }
};
})(typeof self !== 'undefined' ? self : globalThis);
