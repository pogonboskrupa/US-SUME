'use strict';
// 3D teren odjela / poligona: visine iz DEM-a (`npVisinaNa`: lokalni Copernicus 30 m, inače Terrarium) → mreža trouglova
// → vlastiti WebGL (bez biblioteke — radi offline i lagano na slabijem telefonu). Boja po visini ili nagibu, sjenčenje,
// Z-faktor (vertikalno uvećanje), izvan poligona zatamnjeno. Čiste funkcije rade i u Node-u (tests/js/teren3d.test.js).
(function (root) {
  const RAD = Math.PI / 180;
  const MAX_VERT = 64000; // Uint16 indeksi
  const FP_OKO = 1.7; // visina oka u pogledu sa tačke (m)
  const MAX_VERT32 = 250000; // uz OES_element_index_uint (računar)

  // ── Čista matematika ───────────────────────────────────────────────────────────────────────────────────────────
  function bbox(ring, margina = 0.15, minM = 500) {
    let a = 90, b = -90, c = 180, d = -180;
    for (const [la, lo] of ring) { a = Math.min(a, la); b = Math.max(b, la); c = Math.min(c, lo); d = Math.max(d, lo); }
    const lat0 = (a + b) / 2, mx = 111320 * Math.cos(lat0 * RAD), my = 111132;
    let h = (b - a) * my, w = (d - c) * mx;
    const dh = Math.max(h * margina, (minM - h) / 2, 0), dw = Math.max(w * margina, (minM - w) / 2, 0);
    return { s: a - dh / my, n: b + dh / my, w: c - dw / mx, e: d + dw / mx, lat0, mx, my };
  }
  // Dimenzije mreže: najduža strana ≤ maxN ćelija, ukupno ≤ maxVert tjemena, ćelija ≥ 10 m.
  function dimMreze(bb, maxN = 150, maxVert = MAX_VERT) {
    const W = (bb.e - bb.w) * bb.mx, H = (bb.n - bb.s) * bb.my;
    const cel = Math.max(W, H) / maxN, korak = Math.max(10, cel);
    let nx = Math.max(2, Math.round(W / korak) + 1), ny = Math.max(2, Math.round(H / korak) + 1);
    while (nx * ny > maxVert) { nx = Math.max(2, Math.floor(nx * 0.9)); ny = Math.max(2, Math.floor(ny * 0.9)); }
    return { nx, ny, W, H, dx: W / (nx - 1), dy: H / (ny - 1) };
  }
  function uPoligonu(la, lo, ring) {
    let u = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i], [yj, xj] = ring[j];
      if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) u = !u;
    }
    return u;
  }
  // Rupe (NaN) se pune minimumom; false ako nema nijedne visine.
  // Sa širinom mreže (w) rupe se popunjavaju iz susjeda (širenje od poznatih visina), da neučitana pločica ne
  // ostavi ravnu ploču na najnižoj visini; bez w pada na minimum. Vraća false ako nema nijedne visine.
  function popuniRupe(h, w) {
    let mn = Infinity;
    for (const v of h) if (Number.isFinite(v) && v < mn) mn = v;
    if (mn === Infinity) return false;
    if (w > 1) {
      const H = h.length / w;
      for (let kor = 0; kor < w + H; kor++) {
        const nov = []; let rupa = 0;
        for (let i = 0; i < h.length; i++) {
          if (Number.isFinite(h[i])) continue;
          rupa++;
          const x = i % w, y = (i - x) / w; let z = 0, n = 0;
          for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
            if (a < 0 || b < 0 || a >= w || b >= H) continue;
            const v = h[b * w + a]; if (Number.isFinite(v)) { z += v; n++; }
          }
          if (n) nov.push([i, z / n]);
        }
        if (!rupa) return true;
        if (!nov.length) break;
        for (const [i, v] of nov) h[i] = v;
      }
    }
    for (let i = 0; i < h.length; i++) if (!Number.isFinite(h[i])) h[i] = mn;
    return true;
  }
  // Nagib u % po tjemenu (centralne razlike, stvarne visine, bez Z-faktora)
  function nagibi(h, nx, ny, dx, dy) {
    const out = new Float32Array(nx * ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const x0 = Math.max(0, x - 1), x1 = Math.min(nx - 1, x + 1), y0 = Math.max(0, y - 1), y1 = Math.min(ny - 1, y + 1);
      const gx = (h[y * nx + x1] - h[y * nx + x0]) / ((x1 - x0) * dx), gy = (h[y1 * nx + x] - h[y0 * nx + x]) / ((y1 - y0) * dy);
      out[y * nx + x] = Math.hypot(gx, gy) * 100;
    }
    return out;
  }
  // Nagib iz SIROVIH visina istim računom kao sloj Nagib na karti i izvještaj odjela (v5.5.6):
  // Gauss čiji σ prati šum + Hornov kernel (DemQuality.slopeField). Mreža nema kvadratne ćelije pa se uzima
  // srednji razmak. Bez DemQuality (Node testovi) pada na staru razliku po osi. `info` nosi σ i procjenu šuma.
  function nagibiZajednicki(h, nx, ny, dx, dy, info) {
    const DQ = root.DemQuality;
    if (!DQ || !DQ.slopeField) return nagibi(h, nx, ny, dx, dy);
    const f = DQ.slopeField(h, (dx + dy) / 2, { w: nx, h: ny });
    if (info) { info.sigmaM = f.sigmaM; info.noise = f.noise; }
    for (let i = 0; i < f.percent.length; i++) if (!Number.isFinite(f.percent[i])) f.percent[i] = 0;
    return f.percent;
  }
  // Normale (jedinične) za mrežu u metrima uz Z-faktor
  function normale(h, nx, ny, dx, dy, z) {
    const n = new Float32Array(nx * ny * 3);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const x0 = Math.max(0, x - 1), x1 = Math.min(nx - 1, x + 1), y0 = Math.max(0, y - 1), y1 = Math.min(ny - 1, y + 1);
      const gx = z * (h[y * nx + x1] - h[y * nx + x0]) / ((x1 - x0) * dx), gy = z * (h[y1 * nx + x] - h[y0 * nx + x]) / ((y1 - y0) * dy);
      const l = Math.hypot(gx, gy, 1), i = (y * nx + x) * 3;
      n[i] = -gx / l; n[i + 1] = 1 / l; n[i + 2] = gy / l; // y gore; z raste prema JUGU (red mreže 0 = sjever)
    }
    return n;
  }
  const hex = s => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
  const RAMPA = [[0, '#2f7d3a'], [0.3, '#7fb24a'], [0.55, '#d9c75a'], [0.78, '#a07a4f'], [1, '#f4f4f0']].map(([t, c]) => [t, hex(c)]);
  function bojaVisine(t) {
    t = Math.min(1, Math.max(0, t));
    for (let i = 1; i < RAMPA.length; i++) if (t <= RAMPA[i][0]) {
      const [t0, a] = RAMPA[i - 1], [t1, b] = RAMPA[i], k = (t - t0) / (t1 - t0);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
    return RAMPA[RAMPA.length - 1][1];
  }
  // Iste klase i boje kao karta nagiba / profil mjerenja
  const KLASE = [[10, '#22c55e'], [20, '#84cc16'], [30, '#facc15'], [40, '#f97316'], [50, '#dc2626'], [Infinity, '#7e22ce']].map(([m, c]) => [m, hex(c)]);
  const bojaNagiba = p => (KLASE.find(k => p < k[0]) || KLASE[KLASE.length - 1])[1];

  // Osnovna boja tjemena (bez zatamnjenja — ono ide u shader preko udjela unutra)
  // Prirodni, nezasićeni tonovi (nema zelene rampe/klasa): ravno = sivkasto-maslinasto, strmo = stijena; blaga varijacija po visini
  function bojaRealno(t, nagib) {
    const k = Math.min(1, Math.max(0, (nagib - 15) / 45)), v = 0.9 + 0.2 * t;
    return [(0.47 + 0.14 * k) * v, (0.49 + 0.07 * k) * v, (0.40 + 0.10 * k) * v];
  }
  function boje(h, nag, nx, ny, nacin) {
    let mn = Infinity, mx = -Infinity;
    for (const v of h) { if (v < mn) mn = v; if (v > mx) mx = v; }
    const c = new Float32Array(nx * ny * 3), sir = mx - mn || 1;
    for (let i = 0; i < nx * ny; i++) {
      const rgb = nacin === 'nagib' ? bojaNagiba(nag[i]) : nacin === 'karta' ? [0.55, 0.55, 0.55] : nacin === 'real' ? bojaRealno((h[i] - mn) / sir, nag[i]) : bojaVisine((h[i] - mn) / sir);
      c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2];
    }
    return { c, mn, mx };
  }
  // Udio tjemena unutar poligona (0–1, 5 uzoraka po ćeliji) — mekan rub ispune i zatamnjenja umjesto stepenica.
  function udioUnutra(bb, nx, ny, ring) {
    const out = new Float32Array(nx * ny);
    if (!ring) return out.fill(1);
    let a = 90, b = -90, c = 180, d = -180;
    for (const [la, lo] of ring) { a = Math.min(a, la); b = Math.max(b, la); c = Math.min(c, lo); d = Math.max(d, lo); }
    const dLa = (bb.n - bb.s) / (ny - 1), dLo = (bb.e - bb.w) / (nx - 1), o = 0.35;
    const OFF = [[0, 0], [o, o], [o, -o], [-o, o], [-o, -o]];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const la = bb.n - dLa * y, lo = bb.w + dLo * x;
      if (la < a - dLa || la > b + dLa || lo < c - dLo || lo > d + dLo) continue;
      let k = 0;
      for (const [oy, ox] of OFF) if (uPoligonu(la + oy * dLa, lo + ox * dLo, ring)) k++;
      out[y * nx + x] = k / OFF.length;
    }
    return out;
  }
  // Bilinearna visina mreže u svjetskim koordinatama (x istok, z jug, metri od centra)
  function visinaMreze(h, nx, ny, d, X, Z) {
    const fx = Math.min(nx - 1, Math.max(0, (X + d.W / 2) / d.dx)), fy = Math.min(ny - 1, Math.max(0, (Z + d.H / 2) / d.dy));
    const x0 = Math.min(nx - 2, Math.floor(fx)), y0 = Math.min(ny - 2, Math.floor(fy)), tx = fx - x0, ty = fy - y0, i = y0 * nx + x0;
    return (h[i] * (1 - tx) + h[i + 1] * tx) * (1 - ty) + (h[i + nx] * (1 - tx) + h[i + nx + 1] * tx) * ty;
  }
  // Traka (obrub) širine w oko zatvorene linije pts [[X, Z]…] → niz [Xl, Zl, Xd, Zd] po tački, za TRIANGLE_STRIP
  function traka(pts, w) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      out.push([pts[i][0] - tz * w / 2, pts[i][1] + tx * w / 2, pts[i][0] + tz * w / 2, pts[i][1] - tx * w / 2]);
    }
    out.push(out[0]);
    return out;
  }
  // Interval izohipsi za raspon visina: ~8–20 linija
  const intervalIzohipsi = r => [2, 5, 10, 20, 25, 50, 100, 200].find(i => r / i <= 20) || 500;
  // Web-merkator piksel (256 px pločice) na zoomu z
  function merkator(la, lo, z) {
    const n = 256 * 2 ** z, r = la * RAD;
    return [(lo + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n];
  }
  // Zoom pločica za teksturu: najveći ≤ zMax pri kojem obuhvat stane u maxPx i ≤ maxPl pločica
  // maxPov = najveća površina u px (memorija GPU-a): dugačka uska trasa smije imati jednu stranu do maxPx
  function zoomTeksture(bb, zMin, zMax, maxPx = 2048, maxPl = 64, maxPov = maxPx * maxPx) {
    for (let z = Math.min(zMax, 19); z >= zMin; z--) {
      const a = merkator(bb.n, bb.w, z), b = merkator(bb.s, bb.e, z);
      const w = b[0] - a[0], h = b[1] - a[1], pl = (Math.floor(b[0] / 256) - Math.floor(a[0] / 256) + 1) * (Math.floor(b[1] / 256) - Math.floor(a[1] / 256) + 1);
      if (w <= maxPx && h <= maxPx && w * h <= maxPov && pl <= maxPl) return z;
    }
    return zMin;
  }
  function uvMreze(bb, nx, ny, tk) {
    const uv = new Float32Array(nx * ny * 2);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const [px, py] = merkator(bb.n - (bb.n - bb.s) * y / (ny - 1), bb.w + (bb.e - bb.w) * x / (nx - 1), tk.z), i = (y * nx + x) * 2;
      uv[i] = (px - tk.x0) / tk.w; uv[i + 1] = (py - tk.y0) / tk.h;
    }
    return uv;
  }
  // > 65 535 tjemena ⇒ Uint32 (traži OES_element_index_uint)
  function indeksi(nx, ny) {
    const idx = nx * ny > 65535 ? new Uint32Array((nx - 1) * (ny - 1) * 6) : new Uint16Array((nx - 1) * (ny - 1) * 6);
    let k = 0;
    for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const a = y * nx + x, b = a + 1, c = a + nx, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    return idx;
  }

  // ── 4×4 matrice (column-major) ─────────────────────────────────────────────────────────────────────────────────
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  function perspektiva(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    return o;
  }
  function lookAt(e, c, up) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const z = nrm(sub(e, c)), x = nrm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  }

  function inv4(m) {
    const a = m, o = new Float32Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5];
    const b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12];
    const b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null; det = 1 / det;
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det;
    o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det;
    o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det;
    o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det;
    o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
    return o;
  }
  // Smjer PREMA suncu u svijetu (x istok, y gore, z jug): azimut od sjevera u smjeru kazaljke, visina iznad horizonta
  function smjerSunca(az, alt) {
    const a = az * RAD, h = alt * RAD;
    return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
  }
  // Bačene sjene po tjemenu (1 = osvijetljeno, 0,3 = u sjeni): zrak od tjemena prema suncu po mreži; teren koji ga
  // presiječe (uz Z-faktor, kao na ekranu) baca sjenu. Zaglađeno 5×5 (meka polusjena, rub nije stepenast).
  function sjene(h, nx, ny, dx, dy, z, az, alt) {
    const out = new Float32Array(nx * ny).fill(1);
    if (alt >= 89) return out;
    let mx = -Infinity; for (const v of h) if (v > mx) mx = v;
    const korak = Math.min(dx, dy), gx = Math.sin(az * RAD) * korak / dx, gy = -Math.cos(az * RAD) * korak / dy, rast = Math.tan(Math.max(1, alt) * RAD) * korak;
    const sir = new Float32Array(nx * ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, h0 = h[i] * z; let v = 1;
      for (let k = 1; ; k++) {
        const fx = Math.round(x + gx * k), fy = Math.round(y + gy * k);
        if (fx < 0 || fy < 0 || fx >= nx || fy >= ny) break;
        const zr = h0 + rast * k; if (zr > mx * z) break;
        if (h[fy * nx + fx] * z > zr + 0.5) { v = 0.3; break; }
      }
      sir[i] = v;
    }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      let s = 0, n = 0;
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) { const X = x + ox, Y = y + oy; if (X >= 0 && Y >= 0 && X < nx && Y < ny) { s += sir[Y * nx + X]; n++; } } // 5×5: meka polusjena
      out[y * nx + x] = s / n;
    }
    return out;
  }
  // Profil po pravoj liniji između dvije tačke u svijetu: uzorci (≥ 2 po ćeliji mreže, ≤ 400) → dužina, visine, statistika
  function profilLinije(h, nx, ny, d, a, b) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.min(400, Math.ceil(L / (Math.min(d.dx, d.dy) / 2)) + 1));
    const pts = [];
    for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push({ s: L * t, h: visinaMreze(h, nx, ny, d, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) }); }
    let up = 0, dn = 0, mx = 0, mn = Infinity, vmx = -Infinity;
    for (let i = 1; i < n; i++) {
      const dh = pts[i].h - pts[i - 1].h, ds = pts[i].s - pts[i - 1].s; if (dh > 0) up += dh; else dn -= dh;
      // nagib zaglađen preko ~30 m da jedna ćelija DEM-a ne daje skok
      const j = Math.max(0, i - Math.max(1, Math.round(15 / (ds || 1)))), k = Math.min(n - 1, i + Math.max(0, Math.round(15 / (ds || 1)) - 1));
      const nag = Math.abs(pts[k].h - pts[j].h) / ((pts[k].s - pts[j].s) || 1) * 100; if (nag > mx) mx = nag;
    }
    for (const p of pts) { if (p.h < mn) mn = p.h; if (p.h > vmx) vmx = p.h; }
    return { pts, L, up, dn, maxNag: mx, srNag: L ? Math.abs(pts[n - 1].h - pts[0].h) / L * 100 : 0, mn, mx: vmx };
  }


  // ── v5.1.1: realizam, mjerenje, visine ────────────────────────────────────────────────────────────────────────
  // Ambijentalno zatamnjenje po tjemenu (1 = otvoreno, ~0,3 = duboka dolina): 8 pravaca, najveći ugao horizonta
  // do ~12 ćelija; jarci i uvale tamne, grebeni ostaju svijetli — bez toga teren izgleda „plastično”.
  function ambijentalno(h, nx, ny, dx, dy, z, radijus = 12) {
    const out = new Float32Array(nx * ny), smj = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, h0 = h[i] * z; let zbir = 0;
      for (const [sx, sy] of smj) {
        const kor = Math.hypot(sx * dx, sy * dy); let najv = 0;
        for (let k = 1; k <= radijus; k++) {
          const X = x + sx * k, Y = y + sy * k; if (X < 0 || Y < 0 || X >= nx || Y >= ny) break;
          const ug = (h[Y * nx + X] * z - h0) / (k * kor); if (ug > najv) najv = ug;
        }
        zbir += Math.atan(najv) / (Math.PI / 2);
      }
      out[i] = 1 - 0.75 * (zbir / smj.length);
    }
    return out;
  }
  // Zaglađivanje mreže visina (3×3 uteženo, `prolaza` puta): DEM 30 m na mreži od 10 m daje „fasetiran” reljef
  function glatkiReljef(h, nx, ny, prolaza) {
    let a = Float32Array.from(h);
    for (let p = 0; p < (prolaza | 0); p++) {
      const b = new Float32Array(a.length);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        let sum = 0, w = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
          const ww = ox === 0 && oy === 0 ? 4 : (ox === 0 || oy === 0 ? 2 : 1);
          sum += a[Y * nx + X] * ww; w += ww;
        }
        b[y * nx + x] = sum / w;
      }
      a = b;
    }
    return a;
  }
  // Gdje je horizont na ekranu (udio visine od vrha; < 0 = iznad ekrana): kamera je `pitch` iznad terena i gleda ga
  function horizontNebo(pitch, fov = 50) { return 0.5 - 0.5 * Math.tan(pitch) / Math.tan(fov * RAD / 2); }
  // Gdje je sunce na ekranu: yaw kamere, azimut/visina sunca, pitch, omjer strana → [x, y] udjela ili null ako nije u vidu
  function sunceNaEkranu(yaw, az, alt, pitch, asp, fov = 50) {
    const hv = Math.atan2(-Math.sin(yaw), -Math.cos(yaw)), hs = Math.atan2(Math.sin(az * RAD), -Math.cos(az * RAD));
    let da = hs - hv; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    if (Math.abs(da) > 80 * RAD) return null;
    const tf = Math.tan(fov * RAD / 2), x = 0.5 + 0.5 * Math.tan(da) / (tf * asp), y = 0.5 - 0.5 * Math.tan((alt + pitch / RAD) * RAD) / tf;
    return x < -0.2 || x > 1.2 || y < -0.2 || y > 1.2 ? null : [x, y];
  }
  // Mjerenje udaljenosti duž tačaka pts [[X, Z]…] (svijet, m): horizontalno i po terenu (uzorci ≤ pola ćelije), uspon/silazak
  function mjeriUdaljenost(h, nx, ny, d, pts) {
    let horiz = 0, teren = 0, up = 0, dn = 0;
    const kor = Math.min(d.dx, d.dy) / 2;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / kor));
      horiz += L;
      let pv = visinaMreze(h, nx, ny, d, a[0], a[1]);
      for (let k = 1; k <= n; k++) {
        const t = k / n, v = visinaMreze(h, nx, ny, d, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ds = L / n, dh = v - pv;
        teren += Math.hypot(ds, dh); if (dh > 0) up += dh; else dn -= dh; pv = v;
      }
    }
    const h0 = pts.length ? visinaMreze(h, nx, ny, d, pts[0][0], pts[0][1]) : 0, h1 = pts.length ? visinaMreze(h, nx, ny, d, pts[pts.length - 1][0], pts[pts.length - 1][1]) : 0;
    return { horiz, teren, up, dn, dh: h1 - h0, h0, h1, nag: horiz ? Math.abs(h1 - h0) / horiz * 100 : 0 };
  }
  // Površina poligona pts [[X, Z]…]: ravna (Gauss) i stvarna po terenu (zbir ćelija mreže × √(1+gx²+gy²)), obim, prosječan nagib
  function mjeriPovrsinu(h, nx, ny, d, pts) {
    const n = pts.length; if (n < 3) return { ravna: 0, teren: 0, obim: 0, obimTeren: 0, nag: 0 };
    let a2 = 0, obim = 0;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a2 += p[0] * q[1] - q[0] * p[1]; obim += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    const ravna = Math.abs(a2) / 2, obimTeren = mjeriUdaljenost(h, nx, ny, d, pts.concat([pts[0]])).teren;
    const unutra = (X, Z) => { let u = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > Z) !== (zj > Z) && X < (xj - xi) * (Z - zi) / (zj - zi) + xi) u = !u; } return u; };
    let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
    for (const [X, Z] of pts) { mnx = Math.min(mnx, X); mxx = Math.max(mxx, X); mnz = Math.min(mnz, Z); mxz = Math.max(mxz, Z); }
    const x0 = Math.max(1, Math.floor((mnx + d.W / 2) / d.dx)), x1 = Math.min(nx - 2, Math.ceil((mxx + d.W / 2) / d.dx));
    const y0 = Math.max(1, Math.floor((mnz + d.H / 2) / d.dy)), y1 = Math.min(ny - 2, Math.ceil((mxz + d.H / 2) / d.dy));
    let teren = 0, sNag = 0, br = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x * d.dx - d.W / 2, Z = y * d.dy - d.H / 2; if (!unutra(X, Z)) continue;
      const gx = (h[y * nx + x + 1] - h[y * nx + x - 1]) / (2 * d.dx), gy = (h[(y + 1) * nx + x] - h[(y - 1) * nx + x]) / (2 * d.dy), g = Math.hypot(gx, gy);
      teren += d.dx * d.dy * Math.sqrt(1 + g * g); sNag += g; br++;
    }
    // poligon manji od jedne ćelije: razmjera ravne površine
    if (!br) teren = ravna;
    return { ravna, teren: br ? teren : ravna, obim, obimTeren, nag: br ? sNag / br * 100 : 0 };
  }
  // Bilinearno iz niza piksela: get(px, py) → vrijednost ili NaN
  function bilinearno(fx, fy, get) {
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const a = get(x0, y0), b = get(x0 + 1, y0), c = get(x0, y0 + 1), e = get(x0 + 1, y0 + 1);
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
  }
  // Terrarium pločica: ime tačke → piksel (z, fx, fy u pikselima cijelog svijeta)
  const terPiksel = (z, la, lo) => { const n = 256 * 2 ** z, r = la * RAD; return [(lo + 180) / 360 * n - 0.5, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n - 0.5]; };


  // Visine za mrežu: 1) vlastiti DEM (GeoTIFF) ako je učitan i pokriva tačku, 2) lokalni Copernicus 30 m (bilinearno),
  // 3) Terrarium z14/z15 s BILINEARNIM uzorkovanjem (stari put je uzimao najbliži piksel ⇒ „terase”).
  // izvor: 'auto' (z14) | 'visoka' (z15, ~4 m piksel gdje podaci postoje) | 'vlastiti'
  let _terKes = new Map();
  async function terPlocica(z, tx, ty) {
    const k = z + '/' + tx + '/' + ty;
    if (_terKes.has(k)) { const r = await _terKes.get(k); if (r) return r; _terKes.delete(k); }
    // neuspjeh se NE kešira (ranije je null ostajao zauvijek pa dio terena ispadao ravan); do 3 pokušaja
    for (let p = 0; p < 3; p++) {
      const r = await (async () => {
        const get = root._getTerrariumTile, dek = root._terrariumDecodeTile;
        if (typeof get !== 'function' || typeof dek !== 'function') return null;
        const b = await get(z, tx, ty); if (!b) return null;
        const v = dek(b); if (b.close) b.close(); return v;
      })().catch(() => null);
      if (r) { _terKes.set(k, Promise.resolve(r)); if (_terKes.size > 120) _terKes.delete(_terKes.keys().next().value); return r; }
      if (p < 2) await new Promise(f => setTimeout(f, 400 * (p + 1)));
    }
    return null;
  }
  let _vlastitiDem = null;
  function vlastitiVisina(v, la, lo) {
    let x = lo, y = la;
    if (v.proj) { try { [x, y] = root.proj4('EPSG:4326', v.proj, [lo, la]); } catch (e) { return null; } }
    const fx = (x - v.ox) / v.rx - 0.5, fy = (y - v.oy) / v.ry - 0.5;
    if (fx < 0 || fy < 0 || fx + 1 >= v.W || fy + 1 >= v.H) return null;
    const g = (px, py) => { const q = v.data[py * v.W + px]; return q === v.nodata || !Number.isFinite(q) ? NaN : q; };
    const r = bilinearno(fx, fy, g); return Number.isFinite(r) ? r : null;
  }
  async function ucitajVlastitiDem(file) {
    const D = root.USFDeadtrees; if (!D || !D.ucitajLib) throw new Error('GeoTIFF biblioteka nije dostupna');
    const G = await D.ucitajLib();
    const img = await (await G.fromArrayBuffer(await file.arrayBuffer())).getImage(0);
    const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution(), gk = img.getGeoKeys ? img.getGeoKeys() : {};
    const epsg = gk.ProjectedCSTypeGeoKey || gk.GeographicTypeGeoKey || 4326;
    let proj = null;
    if (epsg !== 4326 && epsg !== 4258 && epsg !== 4269) {
      if (epsg === 31275) proj = 'MGI-ZONE5'; else if (epsg === 31276) proj = 'MGI-ZONE6'; else proj = D.projDef ? D.projDef(epsg) : null;
      if (!proj) throw new Error('koordinatni sistem EPSG:' + epsg + ' nije podržan (koristi WGS84, UTM ili MGI zonu 5/6)');
      if (typeof root.proj4 !== 'function') throw new Error('proj4 nije dostupan');
    }
    const nd = img.getGDALNoData ? img.getGDALNoData() : null;
    const data = (await img.readRasters({ samples: [0], interleave: false }))[0];
    _vlastitiDem = { data, W: img.getWidth(), H: img.getHeight(), ox, oy, rx, ry, proj, nodata: nd == null ? -32768 : nd, ime: file.name };
    return _vlastitiDem;
  }
  async function ucitajVisine2(bb, d, napredak, izvor) {
    const h = new Float32Array(d.nx * d.ny).fill(NaN), brojac = { vl: 0, loc: 0, ter: 0, uk: d.nx * d.ny };
    const dem = root.USFDem && root.USFDem.ucitaj ? await root.USFDem.ucitaj().catch(() => null) : null;
    const koordinata = (x, y) => [bb.n - (bb.n - bb.s) * y / (d.ny - 1), bb.w + (bb.e - bb.w) * x / (d.nx - 1)];
    const vl = izvor === 'vlastiti' ? _vlastitiDem : null;
    // što pokriva lokalni/vlastiti DEM ne traži pločice
    const trebaTer = [];
    for (let y = 0; y < d.ny; y++) for (let x = 0; x < d.nx; x++) {
      const [la, lo] = koordinata(x, y), i = y * d.nx + x; let v = null;
      if (vl) { v = vlastitiVisina(vl, la, lo); if (v != null) brojac.vl++; }
      if (v == null && dem) { v = root.USFDem.visina(dem, la, lo); if (v != null) brojac.loc++; }
      if (v == null) trebaTer.push(i); else h[i] = v;
    }
    if (napredak) napredak(0.2);
    if (trebaTer.length) {
      // z15 samo ako je pločica manje od ~80; inače z14
      let z = izvor === 'visoka' ? 15 : 14;
      const raspon = zz => { const a = terPiksel(zz, bb.n, bb.w), b = terPiksel(zz, bb.s, bb.e); return [Math.floor(a[0] / 256) - 0, Math.floor(b[0] / 256) + 1, Math.floor(a[1] / 256) - 0, Math.floor(b[1] / 256) + 1]; };
      let r = raspon(z); if (z === 15 && (r[1] - r[0] + 1) * (r[3] - r[2] + 1) > 80) { z = 14; r = raspon(z); }
      const lista = []; for (let ty = r[2]; ty <= r[3]; ty++) for (let tx = r[0]; tx <= r[1]; tx++) lista.push([tx, ty]);
      const pl = new Map(); let gotovo = 0;
      for (let i = 0; i < lista.length; i += 6) {
        await Promise.all(lista.slice(i, i + 6).map(async ([tx, ty]) => { pl.set(tx + '/' + ty, await terPlocica(z, tx, ty)); gotovo++; }));
        if (napredak) napredak(0.2 + 0.7 * gotovo / lista.length);
      }
      const piks = (px, py) => { const t = pl.get(Math.floor(px / 256) + '/' + Math.floor(py / 256)); if (!t) return NaN; return t[(py - Math.floor(py / 256) * 256) * 256 + (px - Math.floor(px / 256) * 256)]; };
      for (const i of trebaTer) {
        const x = i % d.nx, y = (i - x) / d.nx, [la, lo] = koordinata(x, y), [fx, fy] = terPiksel(z, la, lo);
        const v = bilinearno(fx, fy, piks); if (Number.isFinite(v)) { h[i] = v; brojac.ter++; }
      }
      brojac.z = z;
    }
    brojac.rupe = h.reduce((a, v) => a + (Number.isFinite(v) ? 0 : 1), 0);
    if (napredak) napredak(1);
    return { h, brojac };
  }

  // ── Učitavanje visina ──────────────────────────────────────────────────────────────────────────────────────────
  async function ucitajVisine(bb, d, napredak) {
    const h = new Float32Array(d.nx * d.ny), vis = root.npVisinaNa;
    if (typeof vis !== 'function') throw new Error('nema DEM-a');
    const red = 24;
    for (let y0 = 0; y0 < d.ny; y0 += red) {
      const pr = [];
      for (let y = y0; y < Math.min(d.ny, y0 + red); y++) for (let x = 0; x < d.nx; x++) {
        const la = bb.n - (bb.n - bb.s) * y / (d.ny - 1), lo = bb.w + (bb.e - bb.w) * x / (d.nx - 1);
        pr.push(Promise.resolve(vis(la, lo)).then(v => { h[y * d.nx + x] = Number.isFinite(v) ? v : NaN; }, () => { h[y * d.nx + x] = NaN; }));
      }
      await Promise.all(pr);
      if (napredak) napredak((y0 + red) / d.ny);
    }
    return h;
  }

  // Tekstura iz sloja pločica (offline .sqlitedb/MBTiles ili podloga s karte): pločice daje sam sloj (USFSlika.plocica —
  // isti put kao ekran: nativni most, sql.js, keš). Zaprljan canvas (server bez CORS-a) ⇒ null.
  async function teksturaIzSloja(l, bb, napredak, opc = {}) {
    const pl = root.USFSlika && root.USFSlika.plocica; if (!pl || !l) return null;
    const o = l.options || {}, zMin = o.minNativeZoom != null ? o.minNativeZoom : (o.minZoom || 0), zMax = o.maxNativeZoom != null ? o.maxNativeZoom : (o.maxZoom != null ? Math.min(o.maxZoom, 19) : 18);
    const z = zoomTeksture(bb, zMin, zMax, opc.maxPx || 2048, opc.maxPl || 64, opc.maxPov);
    const [ax, ay] = merkator(bb.n, bb.w, z), [bx, by] = merkator(bb.s, bb.e, z);
    const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.ceil(bx - ax)); cv.height = Math.max(2, Math.ceil(by - ay));
    const g = cv.getContext('2d'); g.fillStyle = '#8a8f7a'; g.fillRect(0, 0, cv.width, cv.height);
    const zad = [];
    for (let ty = Math.floor(ay / 256); ty <= Math.floor(by / 256); ty++) for (let tx = Math.floor(ax / 256); tx <= Math.floor(bx / 256); tx++) zad.push([tx, ty]);
    let ok = 0, gotovo = 0;
    await Promise.all(zad.map(async ([tx, ty]) => {
      const e = await pl(l, tx, ty, z);
      if (e && !(e.tagName === 'IMG' && !e.naturalWidth)) { try { g.drawImage(e, tx * 256 - ax, ty * 256 - ay, 256.6, 256.6); ok++; } catch (er) {} }
      if (napredak) napredak(++gotovo / zad.length);
    }));
    if (!ok) return null;
    try { g.getImageData(0, 0, 1, 1); } catch (e) { return { zaprljan: true }; }
    return { cv, z, x0: ax, y0: ay, w: bx - ax, h: by - ay, ok, uk: zad.length };
  }

  // Dva prsta: odnos razmaka (zum), promjena ugla (okretanje, rad) i pomak središta (px) između dva trenutka.
  function dvaPrsta(a0, b0, a1, b1) {
    const r0 = Math.hypot(b0.x - a0.x, b0.y - a0.y) || 1, r1 = Math.hypot(b1.x - a1.x, b1.y - a1.y) || 1;
    let ugao = Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x);
    if (ugao > Math.PI) ugao -= 2 * Math.PI; else if (ugao < -Math.PI) ugao += 2 * Math.PI;
    return { k: r1 / r0, ugao, dx: (a1.x + b1.x - a0.x - b0.x) / 2, dy: (a1.y + b1.y - a0.y - b0.y) / 2 };
  }
  // Zum (k > 1 = bliže) i okret (rad) OKO tačke terena P: P ostaje na istom mjestu ekrana. t = cilj kamere.
  // Ranije se zumiralo prema sredini područja, pa je dio pod prstima bježao sa ekrana.
  function okoTacke(t, dist, yaw, P, k, ugao) {
    const x = (t[0] - P[0]) / k, y = (t[1] - P[1]) / k, z = (t[2] - P[2]) / k, c = Math.cos(ugao || 0), s = Math.sin(ugao || 0);
    return { t: [P[0] + x * c + z * s, P[1] + y, P[2] - x * s + z * c], dist: dist / k, yaw: yaw + (ugao || 0) };
  }
  // Strana svijeta kojoj je padina okrenuta (azimut nizbrdo, °) u svjetskoj tački; null na ravnom
  function stranaPadine(h, nx, ny, d, X, Z) {
    const k = Math.max(d.dx, d.dy) * 1.5, v = (x, z) => visinaMreze(h, nx, ny, d, x, z);
    const gI = (v(X + k, Z) - v(X - k, Z)) / (2 * k), gJ = (v(X, Z + k) - v(X, Z - k)) / (2 * k);
    if (Math.hypot(gI, gJ) < 0.02) return null;
    return (Math.atan2(-gI, gJ) / RAD + 360) % 360;
  }
  // Rub mreže u krug (sjever L→D, istok gore→dolje, jug D→L, zapad dolje→gore) — za bočne stranice bloka.
  function rubIndeksi(nx, ny) {
    const r = [];
    for (let x = 0; x < nx; x++) r.push(x);
    for (let y = 1; y < ny; y++) r.push(y * nx + nx - 1);
    for (let x = nx - 2; x >= 0; x--) r.push((ny - 1) * nx + x);
    for (let y = ny - 2; y >= 1; y--) r.push(y * nx);
    return r;
  }
  // Ugao (rad, od gore u smjeru kazaljke) pod kojim se sjever vidi na ekranu, iz matrice pogleda.
  function ugaoSjevera(m, t, duz) {
    const pr = (x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w]; };
    const a = pr(t[0], t[1], t[2]), b = pr(t[0], t[1], t[2] - duz);
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }

  // ── WebGL prikaz ───────────────────────────────────────────────────────────────────────────────────────────────
  const VS = 'attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aT;attribute float aI;attribute float aSh;attribute float aAO;uniform mat4 uM;uniform float uZ;'
    + 'varying vec3 vN;varying vec3 vC;varying vec2 vT;varying float vI;varying float vH;varying float vSh;varying float vAO;varying vec3 vW;'
    + 'void main(){vN=aN;vC=aC;vT=aT;vI=aI;vSh=aSh;vAO=aAO;vW=aP;vH=aP.y/uZ;gl_Position=uM*vec4(aP,1.0);}';
  function fs(der) {
    return (der ? '#extension GL_OES_standard_derivatives : enable\n' : '')
      + '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'
      + 'varying vec3 vN;varying vec3 vC;varying vec2 vT;varying float vI;varying float vH;varying float vSh;varying float vAO;varying vec3 vW;'
      + 'uniform vec3 uL;uniform float uS;uniform sampler2D uTex;uniform float uTx;uniform float uOut;uniform vec4 uFill;uniform vec4 uSolid;uniform float uIso;uniform float uH0;'
      + 'uniform vec3 uE;uniform float uFogK;uniform float uFogA;uniform vec3 uFogC;uniform float uSuma;uniform sampler2D uTex2;uniform float uT2;uniform vec4 uR2;'
      + 'float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'
      + 'float nz2(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}'
      + 'void main(){if(uSolid.a>0.0){gl_FragColor=uSolid;return;}'
      + 'float dist=length(vW-uE);vec3 tx=texture2D(uTex,vT).rgb;'
      // detalj (v5.5.7): fini snimak oko kamere preko grube teksture, meko stapanje na rubu prozora
      + 'if(uT2>0.5){vec2 q=(vW.xz-uR2.xy)/uR2.zw;if(q.x>0.0&&q.x<1.0&&q.y>0.0&&q.y<1.0){float f=smoothstep(0.0,0.05,min(min(q.x,1.0-q.x),min(q.y,1.0-q.y)));tx=mix(tx,texture2D(uTex2,q).rgb,f);}}'
      + 'vec3 b=mix(vC,tx,uTx);'
      // šuma: zeleni dio snimka dobija krošnjastu zrnatost (procjena iz boje, ne podatak o šumi); blizu kamere, dalje bliedi
      + 'if(uSuma>0.0&&uTx>0.5){float zel=tx.g-max(tx.r,tx.b);float sm=smoothstep(0.015,0.08,zel);float fd=1.0-smoothstep(250.0,1400.0,dist);'
      + 'float nz=nz2(vW.xz*0.16)*0.65+nz2(vW.xz*0.55)*0.35;b*=mix(1.0,0.62+0.75*nz,sm*fd*uSuma);}'
      + 'b*=mix(uOut,1.0,vI);b=mix(b,uFill.rgb,uFill.a*vI);'
      + 'float l=max(dot(normalize(vN),uL),0.0)*vSh;'
      + 'b*=mix(1.0,0.38*vAO+0.8*l*mix(1.0,vAO,0.5),uS);'
      + (der ? 'if(uIso>0.0){float f=(vH+uH0)/uIso;float w=max(fwidth(f),1e-4);float d=abs(fract(f+0.5)-0.5)/w;float ln=1.0-clamp(d-0.4,0.0,1.0);'
        + 'float mj=mod(floor(f+0.5),5.0)<0.5?0.75:0.4;b=mix(b,vec3(0.16,0.1,0.04),ln*mj);}' : '')
      // atmosfera: daleki dijelovi blijede prema boji horizonta
      + 'float fg=1.0-exp(-dist*dist*uFogK);b=mix(b,uFogC,clamp(fg,0.0,1.0)*uFogA);'
      + 'gl_FragColor=vec4(b,1.0);}';
  }

  // Linija konstantne širine u PIKSELIMA (ne metrima): svaki segment = 2 trougla čija se tjemena pomjeraju
  // okomito na segment u ekranskom prostoru (vertex shader), spojevi = okrugle tačke. Nema prelamanja trake
  // na oštrim krivinama i linija ne „debljа” kad se zumira. p3 [[x,y,z]…], boje [[r,g,b]…] (boja segmenta = kraj).
  function linijaGeom(p3, boje, zatvorena) {
    const pts = zatvorena && p3.length > 2 ? p3.concat([p3[0]]) : p3, nb = zatvorena && boje && p3.length > 2 ? boje.concat([boje[0]]) : boje;
    const n = pts.length, seg = Math.max(0, n - 1);
    const P = new Float32Array(seg * 18), O = new Float32Array(seg * 18), S = new Float32Array(seg * 12), C = new Float32Array(seg * 18);
    const boja = i => (nb && nb[Math.min(i, nb.length - 1)]) || [1, 1, 1];
    for (let k = 0; k < seg; k++) {
      const a = pts[k], b = pts[k + 1], c = boja(k + 1);
      // tjemena: (a,-1) (a,+1) (b,-1) | (a,+1) (b,+1) (b,-1); za b je „drugi” a pa se smjer okreće (S.y = -1)
      const v = [[a, b, -1, 1], [a, b, 1, 1], [b, a, 1, -1], [a, b, 1, 1], [b, a, -1, -1], [b, a, 1, -1]];
      v.forEach(([q, o, sx, sy], j) => {
        const i = k * 6 + j;
        P.set(q, i * 3); O.set(o, i * 3); S[i * 2] = sx; S[i * 2 + 1] = sy; C.set(c, i * 3);
      });
    }
    const TP = new Float32Array(n * 3), TC = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { TP.set(pts[i], i * 3); TC.set(boja(Math.max(1, i)), i * 3); }
    return { P, O, S, C, n: seg * 6, TP, TC, nt: n };
  }
  const VSL = 'attribute vec3 aP;attribute vec3 aO;attribute vec2 aS;attribute vec3 aC;uniform mat4 uM;uniform vec2 uVp;uniform float uW;uniform float uPt;varying vec3 vC;'
    + 'void main(){vC=aC;vec4 p=uM*vec4(aP,1.0);if(uPt>0.5){gl_Position=p;gl_PointSize=uW;return;}'
    + 'vec4 o=uM*vec4(aO,1.0);vec2 a=p.xy/max(abs(p.w),1e-5);vec2 b=o.xy/max(abs(o.w),1e-5);vec2 d=(b-a)*uVp;float l=length(d);'
    + 'd=l>1e-6?d/l:vec2(1.0,0.0);d*=aS.y;vec2 n=vec2(-d.y,d.x);p.xy+=n*aS.x*(uW*0.5)/uVp*p.w;gl_Position=p;}';
  const FSL = 'precision mediump float;varying vec3 vC;uniform vec4 uCol;uniform float uKol;uniform float uPtF;'
    + 'void main(){if(uPtF>0.5){vec2 q=gl_PointCoord-0.5;if(dot(q,q)>0.25)discard;}gl_FragColor=vec4(mix(vC,uCol.rgb,uKol),uCol.a);}';

  // Udio pune rezolucije dok se kamera pomjera: ispod ~28 okvira/s stepenik niže, iznad ~50 stepenik više
  function sljedecaKvaliteta(q, ms) { return ms > 36 ? Math.max(0.5, q - 0.25) : ms < 20 ? Math.min(1, q + 0.25) : q; }
  // Najbliži stepen dvojke (geometrijski), do granice uređaja — 1826 → 2048, 2424 → 2048, 3745 → 4096
  function stepenDva(n, maks) { return Math.min(maks || 4096, Math.pow(2, Math.max(0, Math.round(Math.log2(Math.max(1, n)))))); }
  // Koliko kamera mora biti daleko da kutija makete (W × V × H, dno na 0) stane u kadar; margina = dio kadra koji se koristi
  function udaljenostKadra(W, V, H, tgt, yaw, pitch, asp, fov = 50, margina = 0.92) {
    const cp = Math.cos(pitch), f = [-cp * Math.sin(yaw), -Math.sin(pitch), -cp * Math.cos(yaw)], d = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const g = [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], ty = Math.tan(fov * RAD / 2) * margina, tx = ty * asp;
    let maks = 0;
    for (const x of [-W / 2, W / 2]) for (const y of [0, V]) for (const z of [-H / 2, H / 2]) {
      const p = [x - tgt[0], y - tgt[1], z - tgt[2]], u = v => p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
      maks = Math.max(maks, Math.abs(u(d)) / tx - u(f), Math.abs(u(g)) / ty - u(f));
    }
    return maks;
  }
  function Prikaz(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: false }) || canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL nije dostupan');
    const der = !!gl.getExtension('OES_standard_derivatives'), u32 = !!gl.getExtension('OES_element_index_uint');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs(der))); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const A = {}, U = {};
    ['aP', 'aN', 'aC', 'aT', 'aI', 'aSh', 'aAO'].forEach(k => { A[k] = gl.getAttribLocation(pr, k); });
    ['uM', 'uZ', 'uL', 'uS', 'uTex', 'uTx', 'uOut', 'uFill', 'uSolid', 'uIso', 'uH0', 'uE', 'uFogK', 'uFogA', 'uFogC', 'uSuma', 'uTex2', 'uT2', 'uR2'].forEach(k => { U[k] = gl.getUniformLocation(pr, k); });
    const VEL = { aP: 3, aN: 3, aC: 3, aT: 2, aI: 1, aSh: 1, aAO: 1 }, DEF = { aSh: [1], aI: [1], aAO: [1] };
    // mreža = skup bafera po atributu (+ indeksi); nedostajući atribut = konstanta (disableVertexAttribArray)
    const mreza = () => ({ b: {}, n: 0, idx: null, nIdx: 0 });
    const puni = (m, k, data) => { if (!m.b[k]) m.b[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b[k]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); };
    const veži = (m, konst) => {
      for (const k of Object.keys(VEL)) {
        if (A[k] < 0) continue;
        if (m.b[k]) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b[k]); gl.enableVertexAttribArray(A[k]); gl.vertexAttribPointer(A[k], VEL[k], gl.FLOAT, false, 0, 0); }
        else { gl.disableVertexAttribArray(A[k]); const v = (konst && konst[k]) || DEF[k] || [0, 0, 0]; gl['vertexAttrib' + VEL[k] + 'f'](A[k], ...v.slice(0, VEL[k])); }
      }
    };
    const teren = mreza(), bok = mreza();
    let linije = [], linMesh = [], obrubL = [];
    // program za linije u ekranskim pikselima
    const prL = gl.createProgram();
    gl.attachShader(prL, sh(gl.VERTEX_SHADER, VSL)); gl.attachShader(prL, sh(gl.FRAGMENT_SHADER, FSL)); gl.linkProgram(prL);
    if (!gl.getProgramParameter(prL, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prL));
    const AL = {}, UL = {}, VELL = { aP: 3, aO: 3, aS: 2, aC: 3 };
    ['aP', 'aO', 'aS', 'aC'].forEach(k => { AL[k] = gl.getAttribLocation(prL, k); });
    ['uM', 'uVp', 'uW', 'uPt', 'uPtF', 'uCol', 'uKol'].forEach(k => { UL[k] = gl.getUniformLocation(prL, k); });
    const tackaMax = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) || [1, 64])[1] || 64;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
    const ugasi = locs => Object.values(locs).forEach(l => { if (l >= 0) gl.disableVertexAttribArray(l); });
    function linijaBaferi(g) {
      const m = { seg: {}, tac: {}, n: g.n, nt: g.nt };
      const pun = (o, k, d) => { o[k] = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o[k]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); };
      pun(m.seg, 'aP', g.P); pun(m.seg, 'aO', g.O); pun(m.seg, 'aS', g.S); pun(m.seg, 'aC', g.C);
      pun(m.tac, 'aP', g.TP); pun(m.tac, 'aC', g.TC);
      return m;
    }
    const brisiL = m => { if (!m) return; [m.seg, m.tac].forEach(o => Object.values(o).forEach(b => gl.deleteBuffer(b))); };
    const vežiL = o => { for (const k of Object.keys(VELL)) { const l = AL[k]; if (l < 0) continue;
      if (o[k]) { gl.bindBuffer(gl.ARRAY_BUFFER, o[k]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, VELL[k], gl.FLOAT, false, 0, 0); }
      else { gl.disableVertexAttribArray(l); if (k === 'aS') gl.vertexAttrib2f(l, 0, 0); else gl.vertexAttrib3f(l, 0, 0, 0); } } };
    // crta liniju širine w (uređajni px) bojom col (kol=1) ili bojama tjemena (kol=0)
    function crtajL(m, w, col, kol) {
      gl.uniform1f(UL.uW, w); gl.uniform4f(UL.uCol, col[0], col[1], col[2], col[3]); gl.uniform1f(UL.uKol, kol);
      gl.uniform1f(UL.uPt, 0); gl.uniform1f(UL.uPtF, 0); vežiL(m.seg); gl.drawArrays(gl.TRIANGLES, 0, m.n);
      gl.uniform1f(UL.uPt, 1); gl.uniform1f(UL.uPtF, 1); gl.uniform1f(UL.uW, Math.min(w * 0.9, tackaMax)); vežiL(m.tac); gl.drawArrays(gl.POINTS, 0, m.nt);
    }
    const tex = gl.createTexture();
    const bijela = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); };
    bijela();
    const st = { yaw: 0.6, pitch: 0.75, dist: 1, px: 0, pz: 0, sunAz: 315, sunAlt: 40, cilj: null, sjena: 1, z: 1.5, sjever: 0, tx: 0, iso: 0, out: 0.55, fill: [0.13, 0.77, 0.37, 0], obrub: [1, 0.85, 0.1, 1], obrubW: 1, magla: 60, suma: 1, fogC: [0.74, 0.84, 0.92] };
    let tgt = [0, 0, 0], skala = 1, imaTex = false;

    // druga (detaljna) tekstura: pravokutnik u svjetskim koordinatama r = [x0, z0, širina, visina] (m)
    const tex2 = gl.createTexture(); let det = null;
    // Karta gledana ukoso bez mipmapa treperi i zrni. WebGL1 ih pravi samo za stranice 2^n, pa se slika razvuče
    // na najbližu takvu (uv je 0–1, ne mijenja se). Anizotropno filtriranje drži natpise oštrim u daljini.
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function slikaUTeksturu(cv) {
      const w = stepenDva(cv.width, maxTex), hh = stepenDva(cv.height, maxTex); let izv = cv, mip = w === cv.width && hh === cv.height;
      if (!mip) {
        const o = document.createElement('canvas'); o.width = w; o.height = hh; const g = o.getContext('2d');
        if (g) { g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, w, hh); izv = o; mip = true; }
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, izv);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(jeLite() ? 2 : 8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));
      if (izv !== cv) izv.width = izv.height = 0;
    }
    function postaviDetalj(tk, r) {
      if (!tk) { det = null; return; }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex2);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      slikaUTeksturu(tk.cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0); det = { r, z: tk.z };
    }
    function postaviTeksturu(tk) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (!tk) { bijela(); imaTex = false; return; }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      slikaUTeksturu(tk.cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      imaTex = true;
    }
    // geometrija terena i boka; boje/uv/udio se mijenjaju odvojeno (bez preračuna normala)
    function gradi(h, nx, ny, d) {
      st.nx = nx; st.ny = ny; st.d = d; st.h = h;
      let mn = Infinity, mx = -Infinity;
      for (const v of h) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
      st.mn = mn; st.mx = mx;
      const p = new Float32Array(nx * ny * 3);
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const i = (y * nx + x) * 3;
        p[i] = x * d.dx - d.W / 2; p[i + 1] = (h[y * nx + x] - mn) * st.z; p[i + 2] = y * d.dy - d.H / 2;
      }
      puni(teren, 'aP', p); puni(teren, 'aN', normale(h, nx, ny, d.dx, d.dy, st.z));
      if (!teren.idx) teren.idx = gl.createBuffer();
      const ix = indeksi(nx, ny); teren.tip = ix instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, teren.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); teren.nIdx = (nx - 1) * (ny - 1) * 6;
      skala = Math.max(d.W, d.H);
      const rub = rubIndeksi(nx, ny), dno = -Math.max((mx - mn) * st.z * 0.12, skala * 0.025), sp = [], sn = [], sc = [];
      rub.concat([rub[0]]).forEach((i, k, a) => {
        const j = a[Math.min(k + 1, a.length - 1)], jj = a[Math.max(k - 1, 0)];
        let nxv = p[jj * 3 + 2] - p[j * 3 + 2], nzv = p[j * 3] - p[jj * 3]; const l = Math.hypot(nxv, nzv) || 1; nxv /= l; nzv /= l;
        const t = 0.5 + 0.5 * (p[i * 3 + 1] / ((mx - mn) * st.z || 1));
        sp.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], p[i * 3], dno, p[i * 3 + 2]); sn.push(-nxv, 0, -nzv, -nxv, 0, -nzv);
        sc.push(0.42 * t, 0.3 * t, 0.2 * t, 0.2, 0.14, 0.1);
      });
      puni(bok, 'aP', new Float32Array(sp)); puni(bok, 'aN', new Float32Array(sn)); puni(bok, 'aC', new Float32Array(sc)); bok.n = sp.length / 3;
      tgt = [0, ((mx - mn) * st.z) / 3, 0];
      if (!st.dist || st.dist === 1) { const asp = canvas.clientWidth / (canvas.clientHeight || 1); if (asp < 0.8) st.yaw = d.H >= d.W ? 0.35 : 0.5; st.dist = udaljenostKadra(d.W, (mx - mn) * st.z, d.H, tgt, st.yaw, st.pitch, asp); }
      if (st.ring) gradiObrub();
      gradiLinije();
    }
    const bojeTerena = c => puni(teren, 'aC', c);
    const udioTerena = u => puni(teren, 'aI', u);
    const uvTerena = uv => puni(teren, 'aT', uv);
    const aoTerena = a => { if (a) puni(teren, 'aAO', a); else if (teren.b.aAO) { gl.deleteBuffer(teren.b.aAO); delete teren.b.aAO; } };
    const sjeneTerena = a => { if (a) puni(teren, 'aSh', a); else if (teren.b.aSh) { gl.deleteBuffer(teren.b.aSh); delete teren.b.aSh; } };
    // tačke po terenu: zgusnute na pola koraka mreže i malo podignute (da ih trouglovi terena ne „pojedu”)
    function poTerenu(xz, zatvorena) {
      const { nx, ny, d, h, mn } = st, korak = Math.min(d.dx, d.dy) / 2, out = [], idx = [];
      const dig = Math.max(2, (st.mx - st.mn) * st.z * 0.01, skala * 0.0015);
      const n = xz.length, kraj = zatvorena ? n : n - 1;
      for (let i = 0; i < kraj; i++) {
        const q = xz[i], r = xz[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(r[0] - q[0], r[1] - q[1]) / korak));
        for (let j = 0; j < k; j++) { const x = q[0] + (r[0] - q[0]) * j / k, z = q[1] + (r[1] - q[1]) * j / k; out.push([x, (visinaMreze(h, nx, ny, d, x, z) - mn) * st.z + dig, z]); idx.push(i + (j ? 1 : 0)); }
      }
      if (!zatvorena && n) { const q = xz[n - 1]; out.push([q[0], (visinaMreze(h, nx, ny, d, q[0], q[1]) - mn) * st.z + dig, q[1]]); idx.push(n - 1); }
      return { p3: out, idx };
    }
    function gradiObrub() {
      obrubL.forEach(brisiL); obrubL = [];
      if (!st.ring || !st.h) return;
      // više poligona (npr. odabrani odsjeci): svaki ima svoj obrub
      for (const r of st.prstenovi || [st.ring]) {
        const pts = r.slice(0, -1).map(([la, lo]) => uSvijet(la, lo));
        if (pts.length >= 3) obrubL.push(linijaBaferi(linijaGeom(poTerenu(pts, true).p3, null, true)));
      }
    }
    // linije (npr. trasa puta) kao trake po terenu s bojom po tački; svjetski x/z iz lat/lon
    const uGeo = (X, Z) => { const bb = st.bb, d = st.d; return [bb.n - (Z + d.H / 2) / d.H * (bb.n - bb.s), bb.w + (X + d.W / 2) / d.W * (bb.e - bb.w)]; };
    const uSvijet = (la, lo) => { const bb = st.bb, d = st.d; return [(lo - bb.w) / (bb.e - bb.w) * d.W - d.W / 2, (bb.n - la) / (bb.n - bb.s) * d.H - d.H / 2]; };
    function postaviLinije(l) { linije = l || []; if (st.h) gradiLinije(); }
    function gradiLinije() {
      linMesh.forEach(m => brisiL(m.L)); linMesh = [];
      if (!st.h) return;
      const jedna = st.linBoja && st.linBoja !== 'nagib' ? hex(st.linBoja) : null;
      for (const lin of linije) {
        if (!lin.pts || lin.pts.length < 2) continue;
        const xz = lin.pts.map(([la, lo]) => uSvijet(la, lo)), { p3, idx } = poTerenu(xz, false);
        const boje = idx.map(i => (lin.boje && !lin.fiksna && jedna) || hex((lin.boje && lin.boje[i]) || lin.boja || '#f97316'));
        linMesh.push({ L: linijaBaferi(linijaGeom(p3, boje, false)), obris: lin.obris !== false, tanka: !!lin.tanka, sir: lin.sir || 0 });
      }
    }
    // ekranske koordinate (CSS px) tačke lat/lon na terenu, null iza kamere
    function naEkran(la, lo, iznad) {
      if (!st.m || !st.h) return null;
      const [X, Z] = uSvijet(la, lo), Y = (visinaMreze(st.h, st.nx, st.ny, st.d, X, Z) - st.mn) * st.z + (iznad || 0), m = st.m;
      const w = m[3] * X + m[7] * Y + m[11] * Z + m[15]; if (w <= 0) return null;
      const x = (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w, y = (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w;
      return [(x + 1) / 2 * canvas.clientWidth, (1 - y) / 2 * canvas.clientHeight];
    }
    // tačka terena pod ekranskom tačkom (CSS px) → [X, Z] u svijetu ili null: zrak iz kamere, koračanje + bisekcija
    const visY = (X, Z) => (visinaMreze(st.h, st.nx, st.ny, st.d, X, Z) - st.mn) * st.z;
    // Kamera iz trenutnog stanja (ne iz zadnje nacrtane slike: više pomaka stigne u jednom okviru)
    function kamera(asp) {
      let t = st.cilj || [tgt[0] + (st.px || 0), tgt[1] + (st.py || 0), tgt[2] + (st.pz || 0)]; const cp = Math.cos(st.pitch);
      let e = [t[0] + st.dist * cp * Math.sin(st.yaw), t[1] + st.dist * Math.sin(st.pitch), t[2] + st.dist * cp * Math.cos(st.yaw)];
      // pogled sa tačke (v5.5.6): oko 1,7 m iznad terena, cilj 100 m ispred u smjeru yaw/pitch; blizu ravan mora biti blizu oka
      if (st.fp) {
        const Y = visY(st.fp.X, st.fp.Z) + FP_OKO * Math.max(1, st.z), L = 100;
        e = [st.fp.X, Y, st.fp.Z]; t = [e[0] - L * cp * Math.sin(st.yaw), e[1] - L * Math.sin(st.pitch), e[2] - L * cp * Math.cos(st.yaw)];
      }
      return { e, t, m: mul(perspektiva(50 * RAD, asp, st.fp ? 0.4 : Math.min(skala * 0.02, st.dist * 0.08), skala * 12), lookAt(e, t, [0, 1, 0])) };
    }
    function zrak(cx, cy) {
      const inv = inv4(kamera(canvas.clientWidth / (canvas.clientHeight || 1)).m); if (!inv) return null;
      const nx = cx / canvas.clientWidth * 2 - 1, ny = 1 - cy / canvas.clientHeight * 2;
      const un = z => { const v = [nx, ny, z, 1], o = [0, 0, 0, 0]; for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[r] += inv[k * 4 + r] * v[k]; return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; };
      const a = un(-1), b = un(1); return { a, D: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] };
    }
    function naTeren(cx, cy) {
      if (!st.m || !st.h) return null;
      const inv = zrak(cx, cy); if (!inv) return null;
      const { a, D } = inv, vis = visY;
      const W2 = st.d.W / 2, H2 = st.d.H / 2, Ymax = (st.mx - st.mn) * st.z + 1;
      // presjek zraka s kutijom makete
      let t0 = 0, t1 = 1;
      for (const [o, dd, lo, hi] of [[a[0], D[0], -W2, W2], [a[1], D[1], -1, Ymax], [a[2], D[2], -H2, H2]]) {
        if (Math.abs(dd) < 1e-12) { if (o < lo || o > hi) return null; continue; }
        let u = (lo - o) / dd, v = (hi - o) / dd; if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null;
      }
      const at = t => [a[0] + D[0] * t, a[1] + D[1] * t, a[2] + D[2] * t], ispod = t => { const p = at(t); return p[1] <= vis(p[0], p[2]); };
      if (ispod(t0)) { const p = at(t0); return [p[0], p[2]]; }
      const N = 400; let pre = t0;
      for (let i = 1; i <= N; i++) {
        const t = t0 + (t1 - t0) * i / N;
        if (ispod(t)) { let lo = pre, hi = t; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (ispod(m)) hi = m; else lo = m; } const p = at(hi); return [p[0], p[2]]; }
        pre = t;
      }
      return null;
    }
    // svjetska tačka [X, Y, Z] (Y = visina na terenu) iz lat/lon
    // q < 1 = brži, grublji okvir dok se kamera pomjera na sporom uređaju; mirna slika je uvijek puna
    function crtaj(q) {
      if (gl.isContextLost()) return;
      const dpr = Math.min(root.devicePixelRatio || 1, jeLite() ? 1.5 : 2) * (typeof q === 'number' ? q : 1), w = Math.max(1, Math.round(canvas.clientWidth * dpr)), hh = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
      gl.viewport(0, 0, w, hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      const { e, t, m } = kamera(w / hh);
      gl.uniformMatrix4fv(U.uM, false, m); gl.uniform3f(U.uL, ...smjerSunca(st.sunAz, st.sunAlt)); gl.uniform1f(U.uZ, st.z || 1); gl.uniform1f(U.uH0, st.mn || 0);
      gl.uniform3f(U.uE, e[0], e[1], e[2]); gl.uniform1f(U.uFogK, 1 / (skala * skala * 10)); gl.uniform1f(U.uFogA, Math.max(0, st.magla || 0) / 100 * 0.9);
      gl.uniform3f(U.uFogC, st.fogC[0], st.fogC[1], st.fogC[2]); gl.uniform1f(U.uSuma, st.suma ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uTex, 0);
      gl.uniform1i(U.uTex2, 1); gl.uniform1f(U.uT2, det && imaTex ? 1 : 0);
      if (det) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex2); gl.activeTexture(gl.TEXTURE0); gl.uniform4f(U.uR2, det.r[0], det.r[1], det.r[2], det.r[3]); }
      const sol = c => gl.uniform4f(U.uSolid, c[0], c[1], c[2], c[3]);
      // teren
      sol([0, 0, 0, 0]); gl.uniform1f(U.uS, st.sjena); gl.uniform1f(U.uTx, imaTex && st.tx ? 1 : 0); gl.uniform1f(U.uOut, st.out);
      gl.uniform4f(U.uFill, st.fill[0], st.fill[1], st.fill[2], st.fill[3]); gl.uniform1f(U.uIso, st.iso || 0);
      veži(teren, { aT: [0, 0], aI: [1], aC: [0.6, 0.6, 0.6] }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, teren.idx); gl.drawElements(gl.TRIANGLES, teren.nIdx, teren.tip || gl.UNSIGNED_SHORT, 0);
      // bok bez teksture, ispune i izohipsi
      gl.uniform1f(U.uTx, 0); gl.uniform1f(U.uOut, 1); gl.uniform4f(U.uFill, 0, 0, 0, 0); gl.uniform1f(U.uIso, 0);
      if (bok.n) { veži(bok, { aT: [0, 0], aI: [1] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, bok.n); }
      // linije u ekranskim pikselima (obrub poligona, trase): drugi program, bez upisa dubine
      ugasi(A);
      if ((obrubL.length && st.obrub[3] > 0 && st.obrubW > 0) || linMesh.length) {
        gl.useProgram(prL); gl.uniformMatrix4fv(UL.uM, false, m); gl.uniform2f(UL.uVp, w / 2, hh / 2);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
        if (st.obrub[3] > 0 && st.obrubW > 0) obrubL.forEach(o => crtajL(o, (1 + st.obrubW * 1.6) * dpr, st.obrub, 1));
        const ob = st.linObris || 'oba', jezgro = 3 * (st.linW || 1) * dpr;
        for (const lm of linMesh) {
          const j = lm.sir ? lm.sir * dpr : lm.tanka ? 2 * dpr : jezgro;
          if (lm.obris && !lm.tanka) {
            if (ob === 'oba' || ob === 'tamni') crtajL(lm.L, j + (ob === 'oba' ? 5 : 3) * dpr, [0.04, 0.07, 0.11, 0.9], 1);
            if (ob === 'oba' || ob === 'bijeli') crtajL(lm.L, j + 2.5 * dpr, [1, 1, 1, 1], 1);
          }
          crtajL(lm.L, j, [1, 1, 1, 1], 0);
        }
        gl.depthMask(true); gl.disable(gl.BLEND); gl.depthFunc(gl.LESS);
        ugasi(AL); gl.useProgram(pr);
      }
      st.m = m;
      st.sjever = ugaoSjevera(m, t, skala * 0.2);
      if (st.poCrtanju) st.poCrtanju();
    }
    let raf = 0, zadnjiOkvir = 0, prosjek = 16, q = 1, zadnjeQ = 1, mirT = 0;
    const uskoro = cb => {
      if (raf) return;
      raf = requestAnimationFrame(t => {
        raf = 0; const dt = t - zadnjiOkvir; zadnjiOkvir = t;
        if (dt < 250) { prosjek += (dt - prosjek) * 0.2; q = sljedecaKvaliteta(q, prosjek); if (q !== zadnjeQ) { prosjek = 24; zadnjeQ = q; } } // samo uzastopni okviri mjere brzinu
        crtaj(q); if (cb) cb();
        clearTimeout(mirT); if (q < 1) mirT = setTimeout(() => { if (!raf && canvas.isConnected) { crtaj(1); if (cb) cb(); } }, 180);
      });
    };
    return { st, der, u32, maxTex, naTeren, zrak, visY, uGeo, uSvijet, sjeneTerena, aoTerena, tgt: () => tgt, gradi, gradiObrub, gradiLinije, postaviLinije, naEkran, bojeTerena, udioTerena, uvTerena, postaviTeksturu, postaviDetalj, crtaj, uskoro, kadar: (yaw, pitch) => udaljenostKadra(st.d.W, (st.mx - st.mn) * st.z, st.d.H, tgt, yaw, pitch, canvas.clientWidth / (canvas.clientHeight || 1)), gl, skala: () => skala };
  }

  // ── Panel ──────────────────────────────────────────────────────────────────────────────────────────────────────

  // Nebo: gradijent s horizontom na pravom mjestu (zavisi od nagiba kamere) + sjaj sunca kad je u vidu

  function neboCss(hy, sun) {
    const g = hy <= 0 ? 'linear-gradient(180deg, #8db4d0 0%, #4d6a78 45%, #0f1a21 100%)'
      : `linear-gradient(180deg, #2a5f9e 0%, #5c97cc ${(hy * 0.55).toFixed(1)}%, #bcd8ea ${Math.min(hy, 100).toFixed(1)}%, #7f9ca8 ${Math.min(100, hy + 0.1).toFixed(1)}%, #14222a 100%)`;
    return (sun ? `radial-gradient(circle at ${(sun[0] * 100).toFixed(1)}% ${(sun[1] * 100).toFixed(1)}%, rgba(255,248,220,.95) 0, rgba(255,236,170,.6) 2.4%, rgba(255,226,150,.2) 13%, rgba(255,226,150,0) 32%), ` : '') + g;
  }
  function nacrtajNebo(g, w, hh, hy, sun) {
    const gr = g.createLinearGradient(0, 0, 0, hh);
    if (hy <= 0) { gr.addColorStop(0, '#8db4d0'); gr.addColorStop(0.45, '#4d6a78'); gr.addColorStop(1, '#0f1a21'); }
    else { const k = Math.min(hy, 100) / 100; gr.addColorStop(0, '#2a5f9e'); gr.addColorStop(k * 0.55, '#5c97cc'); gr.addColorStop(k, '#bcd8ea'); gr.addColorStop(Math.min(1, k + 0.001), '#7f9ca8'); gr.addColorStop(1, '#14222a'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    if (sun) { const rg = g.createRadialGradient(sun[0] * w, sun[1] * hh, 0, sun[0] * w, sun[1] * hh, w * 0.3); rg.addColorStop(0, 'rgba(255,248,220,.95)'); rg.addColorStop(0.08, 'rgba(255,236,170,.6)'); rg.addColorStop(0.4, 'rgba(255,226,150,.2)'); rg.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, hh); }
  }
  const KLJUC = 'tvlake_teren3d';
  const zadano = () => ({ nacin: 'karta', podloga: '', obrubBoja: '#facc15', obrubW: 1, obrubOp: 100, ispunaBoja: '#22c55e', ispunaOp: 0, izvan: 45, iso: 'auto', z: 2, sjena: true, linW: 1, linObris: 'oba', linBoja: 'nagib', sunAz: 315, sunAlt: 40, sjene: true, brzina: 1, nacinIzbor: false, magla: 60, ao: true, suma: true, glad: 1, demIzvor: 'auto', tackeVid: true });
  const citaj = () => { try { return Object.assign(zadano(), JSON.parse(localStorage.getItem(KLJUC) || '{}')); } catch (e) { return zadano(); } };
  const pisi = o => { try { localStorage.setItem(KLJUC, JSON.stringify(o)); } catch (e) {} };
  const BOJE = ['#facc15', '#ef4444', '#f97316', '#22c55e', '#38bdf8', '#a855f7', '#ffffff', '#111827'];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rgba = (hx, op) => [...hex(hx), op / 100];

  // Izvori podloge: offline karte koje pokrivaju obuhvat + slojevi pločica trenutno na karti
  function izvoriPodloge(bb) {
    const out = [], vidjeni = new Set();
    try {
      for (const r of (typeof _sqlLayers !== 'undefined' ? _sqlLayers : [])) {
        if (!r.layer) continue;
        let pok = true;
        try {
          const q = String(r.meta && r.meta.bounds || '').split(',').map(Number); // west,south,east,north
          if (q.length === 4 && q.every(Number.isFinite)) pok = !(q[2] < bb.w || q[0] > bb.e || q[3] < bb.s || q[1] > bb.n);
        } catch (e) {}
        out.push({ k: 'sql:' + (r.id || r.name), ime: '🗂 ' + String(r.name).replace(/\.(sqlitedb|mbtiles)$/i, ''), l: r.layer, pok }); vidjeni.add(r.layer);
      }
    } catch (e) {}
    try {
      const sl = root.USFSlika && root.USFSlika.slojeviPodloge ? root.USFSlika.slojeviPodloge() : [];
      sl.forEach((l, i) => { if (!vidjeni.has(l)) out.push({ k: 'map:' + i, ime: '🌍 ' + ((root.USFSlika.imeSloja && root.USFSlika.imeSloja(l)) || 'Podloga s karte ' + (i + 1)), l, pok: true }); });
    } catch (e) {}
    // satelitski snimak (online): Esri šalje CORS zaglavlja ⇒ canvas ostaje čist; samo za pregled (Esri uvjeti)
    try { if (root.L && L.tileLayer) out.push({ k: 'esri', ime: '🛰 Satelitski snimak (Esri, online)', l: esriSloj(), pok: true, online: true }); } catch (e) {}
    // offline karta iznad obuhvata ima prednost (radi bez mreže), pa satelit, pa ostale podloge s karte
    const mreza = typeof navigator === 'undefined' || navigator.onLine !== false;
    const red = x => x.pok ? (x.k.startsWith('sql:') ? 0 : x.online ? (mreza ? 1 : 4) : 2) : 3; // bez mreže Esri nema šta dati — prvo podloge s karte (keširane)
    return out.sort((a, b) => red(a) - red(b));
  }
  let _esri = null;
  const ESRI_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const esriSloj = () => _esri || (_esri = L.tileLayer(ESRI_URL, { maxNativeZoom: 18, maxZoom: 19, minZoom: 1, crossOrigin: 'anonymous' }));

  // Računar = html.desk ili fini pokazivač (miš/touchpad) na širokom ekranu — raspored i kontrole mišem
  function jeRacunar() {
    try {
      const h = document.documentElement;
      return h.classList.contains('desk') || !!(root.matchMedia && root.matchMedia('(pointer: fine)').matches && root.innerWidth >= 900);
    } catch (e) { return false; }
  }
  const jeLite = () => { try { return document.documentElement.classList.contains('render-lite'); } catch (e) { return false; } };
  // Pomak cilja kamere za povlačenje ekrana (dx, dy px): desno = scena ide desno, dolje = scena prilazi
  function pomakCilja(yaw, dist, visinaPx, dx, dy) {
    const k = dist / Math.max(1, visinaPx) * 1.1, s = Math.sin(yaw), c = Math.cos(yaw);
    return [-(c * dx) * k - s * dy * k, (s * dx) * k - c * dy * k];
  }

  // tačka p (px) preklapa neku iz liste: oznaka ~40 px široka, visina h iznad tačke
  function preklapa(lista, p, h) {
    for (const q of lista) if (Math.abs(q[0] - p[0]) < 42 && Math.abs(q[1] - p[1]) < h) return true;
    return false;
  }

  let _otvoren = null;
  // opc: { bezPoligona (ring je samo obuhvat), linije: [{pts:[[la,lo]…], boja, boje:[hex po tački], sirina}], tacke: [{la, lo, oz, boja, opis}], legenda: html }
  async function otvori(ring, naziv, opc = {})  {
    if (_otvoren) zatvori();
    if (!Array.isArray(ring) || ring.length < 3) { showToast('⚠ Nema poligona za 3D'); return; }
    const zatv = r => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1])) ? r.concat([r[0]]) : r;
    const dodatni = (opc.dodatni || []).filter(r => Array.isArray(r) && r.length >= 3).map(zatv);
    const desk = jeRacunar(), bb = bbox([].concat(ring, ...dodatni)), S = citaj(), ring0 = ring;
    if (!S.nacinIzbor) S.nacin = 'karta'; // nikad ručno biran način ⇒ zadano je stvarna podloga (ako je ima)
    if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) ring = ring.concat([ring[0]]);
    const el = document.createElement('div');
    el.id = 't3d'; if (desk) el.classList.add('t3-desk');
    document.body.classList.add('t3-otvoren');
    const swatch = (grupa) => BOJE.map(b => `<button class="t3-sw" data-g="${grupa}" data-b="${b}" style="--b:${b}" aria-label="${b}"></button>`).join('') + `<input type="color" data-g="${grupa}" class="t3-boja">`;
    el.innerHTML = `<div class="t3-hdr"><b>🏔 3D teren</b><span class="t3-naz"></span><button class="t3-x" aria-label="Zatvori">✕</button></div>
      <div class="t3-scena"><canvas class="t3-cv"></canvas>
        <div class="t3-alati" role="toolbar" aria-label="Alati za 3D pogled">
          <button class="t3-skrij" id="t3-skrij" aria-label="Sakrij dugmad" title="Sakrij dugmad" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
          <button class="t3-kompas" id="t3-kompas" aria-label="Okreni prema sjeveru" title="Sjever gore"><span><b>S</b></span><small>Sjever</small></button>
          <button class="t3-gore" id="t3-gore" aria-label="Pogled odozgo" title="Pogled odozgo; drugi dodir vraća kosi pogled"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v9m0 0-4-4m4 4 4-4M3 16l9-3 9 3-9 5z"/></svg><small>Odozgo</small></button>
          <button class="t3-reset" id="t3-reset" aria-label="Početni pogled" title="Početni pogled"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><small>Cijelo</small></button>
          <button class="t3-profb t3-gpsb" id="t3-gpsb" aria-label="Moja pozicija" title="Centriraj na moju poziciju"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg><small>Ja</small></button>
          <button class="t3-profb" id="t3-profb" aria-label="Profil terena" title="Profil terena: dodirni dvije tačke"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M3 16l5-7 4 4 4-8 5 9"/></svg><small>Profil</small></button>
          <button class="t3-profb t3-mjb" id="t3-mjb" aria-label="Mjerenje" title="Mjerenje udaljenosti i površine na terenu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 15 12-12 6 6L9 21zM7 11l2.5 2.5M11 7l2.5 2.5"/></svg><small>Mjeri</small></button>
          <button class="t3-profb t3-fpb" id="t3-fpb" aria-label="Pogled sa tačke" title="Pogled sa tačke (visina oka 1,7 m): dodir postavlja tačku, povlačenje okreće pogled"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg><small>Sa tla</small></button>
        </div>
        <div class="t3-tacka" id="t3-tacka" hidden></div><div class="t3-nisan" id="t3-nisan" hidden></div>
        <div class="t3-profil" id="t3-profil" hidden></div>
        <div class="t3-profil t3-mjer" id="t3-mjer" hidden></div>
        <div class="t3-tkk" id="t3-tkk" hidden></div>
        <div class="t3-info" id="t3-info">Učitavam visine… 0 %</div>
        <div class="t3-leg" id="t3-leg" hidden></div></div>
      <div class="t3-ctl" hidden>
        <div class="t3-brzo"><div class="t3-nacin" role="group" aria-label="Boja terena"><button data-n="karta">Karta</button><button data-n="real">Realno</button><button data-n="nagib">Nagib</button><button data-n="visina">Visina</button></div><button type="button" class="t3-skupi" aria-label="Postavke prikaza" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button></div>
        <div class="t3-tabs" role="tablist"><button data-t="prikaz" class="on">Podloga</button><button data-t="teren">Teren i sunce</button><button data-t="poligon">Poligon</button><button data-t="trasa" hidden>Linije</button></div>
        <div class="t3-tab" data-t="prikaz">
          <div class="t3-sm" id="t3-real-nap" hidden>Realno: podloga bez obojenja — bez zelene ispune i zatamnjenja izvan poligona, tanak obrub; sjene, magla i šuma ostaju.</div>
          <div class="t3-red t3-pod" hidden><select id="t3-podloga" aria-label="Podloga"></select><span id="t3-pstat" class="t3-sm"></span></div>
          <div class="t3-red t3-opc"><label><input type="checkbox" id="t3-suma"> 🌲 Šuma (zrnatost)</label><label id="t3-tkl" hidden><input type="checkbox" id="t3-tkcb"> 📍 Tačke i foto (<span id="t3-tkn">0</span>)</label></div>
          <div class="t3-lab">Prelet</div>
          <div class="t3-red" id="t3-prelet"><button id="t3-pl">▶ Prelet</button><select id="t3-plb" aria-label="Brzina preleta"><option value="0.6">sporo</option><option value="1">normalno</option><option value="1.8">brzo</option></select><button id="t3-rec" hidden>⏺ Snimi video</button></div>
        </div>
        <div class="t3-tab" data-t="poligon" hidden>
          <div class="t3-lab">Obrub</div><div class="t3-red">${swatch('obrub')}</div>
          <label class="t3-z">Debljina <b id="t3-owv"></b><input type="range" id="t3-ow" min="0" max="6" step="0.5"></label>
          <label class="t3-z">Neprovidnost obruba <b id="t3-oov"></b><input type="range" id="t3-oo" min="0" max="100" step="5"></label>
          <div class="t3-lab">Ispuna</div><div class="t3-red">${swatch('ispuna')}</div>
          <label class="t3-z">Neprovidnost ispune <b id="t3-iov"></b><input type="range" id="t3-io" min="0" max="80" step="5"></label>
          <label class="t3-z">Zatamni izvan poligona <b id="t3-zav"></b><input type="range" id="t3-za" min="0" max="80" step="5"></label>
        </div>
        <div class="t3-tab" data-t="trasa" hidden>
          <label class="t3-z">Debljina trase <b id="t3-lwv"></b><input type="range" id="t3-lw" min="0.5" max="3" step="0.25"></label>
          <div class="t3-lab">Obris (outline)</div>
          <div class="t3-red" id="t3-grupe" hidden></div>
          <div class="t3-red" id="t3-lobris"><button data-o="oba">⬛⬜ Tamni + bijeli</button><button data-o="bijeli">⬜ Bijeli</button><button data-o="tamni">⬛ Tamni</button><button data-o="bez">Bez</button></div>
          <div class="t3-lab">Boja trase</div>
          <div class="t3-red" id="t3-lboja"><button data-lb="nagib">🎚 Po nagibu</button><button class="t3-sw" data-lb="#f97316" style="--b:#f97316"></button><button class="t3-sw" data-lb="#facc15" style="--b:#facc15"></button><button class="t3-sw" data-lb="#ef4444" style="--b:#ef4444"></button><button class="t3-sw" data-lb="#38bdf8" style="--b:#38bdf8"></button><button class="t3-sw" data-lb="#ffffff" style="--b:#ffffff"></button></div>
        </div>
        <div class="t3-tab" data-t="teren" hidden>
          <label class="t3-z">Vertikalno uvećanje <b id="t3-zv"></b><input type="range" id="t3-zr" min="1" max="4" step="0.5"></label>
          <div class="t3-lab">Sunce</div>
          <div class="t3-red" id="t3-sunp"><button data-sun="100,18">🌅 Jutro</button><button data-sun="180,55">☀ Podne</button><button data-sun="255,22">🌇 Popodne</button><button data-sun="315,40">Zadano</button></div>
          <label class="t3-z">Smjer sunca <b id="t3-saz-v"></b><input type="range" id="t3-saz" min="0" max="355" step="5"></label>
          <label class="t3-z">Visina sunca <b id="t3-salt-v"></b><input type="range" id="t3-salt" min="3" max="85" step="1"></label>
          <div class="t3-red"><label><input type="checkbox" id="t3-bsjene"> Bačene sjene (jarci, sjeverne strane)</label></div>
          <div class="t3-red"><label><input type="checkbox" id="t3-sjena"> Sjenčenje</label>
            <label>Izohipse <select id="t3-iso"><option value="0">bez</option><option value="auto">auto</option><option value="5">5 m</option><option value="10">10 m</option><option value="20">20 m</option><option value="50">50 m</option></select></label></div>
          <label class="t3-z">Zaglađivanje reljefa <b id="t3-gv"></b><input type="range" id="t3-gl" min="0" max="3" step="1"></label>
          <label class="t3-z">Atmosfera (magla) <b id="t3-mv"></b><input type="range" id="t3-mg" min="0" max="100" step="5"></label>
          <div class="t3-red"><label><input type="checkbox" id="t3-ao"> Ambijentalno zatamnjenje (jarci, doline)</label></div>
          <div class="t3-lab">Izvor visina (DEM)</div>
          <div class="t3-red"><select id="t3-dem" aria-label="Izvor visina"><option value="auto">Automatski (Copernicus 30 m / Terrarium z14)</option><option value="visoka">Visoka rezolucija (Terrarium z15)</option></select><button id="t3-demf-b" hidden>📂</button><input type="file" id="t3-demf" accept=".tif,.tiff,image/tiff" hidden></div>
          <div class="t3-sm" id="t3-demstat"></div>
          <div class="t3-red"><button id="t3-png">📤 Sačuvaj sliku</button><button id="t3-stp">🖨 Štampaj / PDF</button><span id="t3-visina" class="t3-sm"></span></div>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('.t3-naz').textContent = naziv || '';
    const cv = el.querySelector('.t3-cv');
    let pr;
    try { pr = Prikaz(cv); } catch (e) { el.remove(); document.body.classList.remove('t3-otvoren'); showToast('⚠ 3D: ' + e.message); return; }
    // računar bez štedljivog načina: gušća mreža; uz 32-bitne indekse do MAX_VERT32 tjemena (izvor je i dalje DEM 10–30 m)
    const gust = desk && !jeLite(), d = dimMreze(bb, gust ? (pr.u32 ? 400 : 250) : 150, gust && pr.u32 ? MAX_VERT32 : MAX_VERT);
    // izgubljen WebGL kontekst (telefon oslobodi GPU u pozadini): spriječi crn ekran — pri vraćanju sve iznova, ista kamera
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (_otvoren && _otvoren.el === el) { try { prelet(false); } catch (er) {} info('Grafika je oslobođena — obnavljam…'); } });
    cv.addEventListener('webglcontextrestored', () => {
      if (!_otvoren || _otvoren.el !== el) return;
      const k = pr.st, kamera = { yaw: k.yaw, pitch: k.pitch, dist: k.dist, px: k.px, pz: k.pz };
      zatvori(); otvori(ring0, naziv, Object.assign({}, opc, { kamera }));
    });
    pr.st.bb = bb; pr.st.ring = opc.bezPoligona ? null : ring; pr.st.prstenovi = [ring].concat(dodatni);
    if (opc.bezPoligona) el.querySelector('[data-t="poligon"]').hidden = true;
    _otvoren = { el, pr };
    el.querySelector('.t3-x').onclick = () => zatvori();
    const info = t => { const i = el.querySelector('#t3-info'); if (i) i.textContent = t; };
    let h, hSir, nag, demInfo = null; const nagInfo = {};
    // visine: bilinearno (lokalni Copernicus → Terrarium z14/z15 → vlastiti GeoTIFF); bez tih globala (Node/test) stari put
    const ucitajH = async () => {
      const nov = root.USFDem || typeof root._getTerrariumTile === 'function';
      const izv = S.demIzvor === 'vlastiti' && !_vlastitiDem ? 'auto' : S.demIzvor;
      const prog = p => info('Učitavam visine… ' + Math.round(Math.min(1, p) * 100) + ' %');
      if (nov) return await ucitajVisine2(bb, d, prog, izv);
      return { h: await ucitajVisine(bb, d, prog), brojac: {} };
    };
    try { const r = await ucitajH(); hSir = r.h; demInfo = r.brojac; }
    catch (e) { if (_otvoren) { showToast('⚠ 3D: ' + e.message); zatvori(); } return; }
    if (!_otvoren || _otvoren.el !== el) return;
    if (!popuniRupe(hSir, d.nx)) { showToast('⚠ Nema visinskih podataka za ovo područje (treba internet)'); zatvori(); return; }
    if (demInfo && demInfo.rupe > 0) showToast('⚠ ' + Math.round(100 * demInfo.rupe / hSir.length) + ' % visina nije učitano (veza) — dio terena je procjena. Otvori ponovo kad ima signala.');
    h = S.glad > 0 ? glatkiReljef(hSir, d.nx, d.ny, S.glad) : hSir;
    nag = nagibiZajednicki(hSir, d.nx, d.ny, d.dx, d.dy, nagInfo);
    pr.st.z = S.z; pr.st.sjena = S.sjena ? 1 : 0;
    pr.gradi(h, d.nx, d.ny, d);
    pr.udioTerena(opc.bezPoligona ? new Float32Array(d.nx * d.ny).fill(1) : [ring].concat(dodatni).map(r => udioUnutra(bb, d.nx, d.ny, r)).reduce((a, u) => { for (let i = 0; i < a.length; i++) if (u[i] > a[i]) a[i] = u[i]; return a; }));
    pr.st.linW = S.linW; pr.st.linObris = S.linObris; pr.st.linBoja = S.linBoja;
    // grupe linija (npr. ⛏ usjek/nasip) se pale/gase u tabu linija; profil je dodatna linija
    // snimljeni tragovi i trag koji se snima (USFTragovi) kao linije po terenu, uz prekidač grupe
    try {
      const trg = !opc.bezTragova && root.USFTragovi && root.USFTragovi.linije ? root.USFTragovi.linije(bb) : [];
      if (trg.length) { opc.linije = (opc.linije || []).concat(trg); opc.grupe = (opc.grupe || []).concat([{ k: 'tragovi', naziv: '🥾 Tragovi', on: true }]); }
    } catch (e) {}
    const grupeOff = new Set((opc.grupe || []).filter(g => g.on === false).map(g => g.k));
    let profLin = null;
    let mjLin = null;
    const vidLinije = () => (opc.linije || []).filter(l => !l.grupa || !grupeOff.has(l.grupa)).concat(profLin ? [profLin] : [], mjLin ? [mjLin] : []);
    if (opc.linije) {
      pr.postaviLinije(vidLinije());
      if ((opc.grupe || []).length) {
        const gr = el.querySelector('#t3-grupe'); gr.hidden = false;
        gr.innerHTML = opc.grupe.map(g => `<button data-gr="${esc(g.k)}">${esc(g.naziv)}</button>`).join('');
        const osvjeziGr = () => gr.querySelectorAll('[data-gr]').forEach(b => b.classList.toggle('on', !grupeOff.has(b.dataset.gr)));
        gr.querySelectorAll('[data-gr]').forEach(b => b.onclick = () => { const k = b.dataset.gr; if (grupeOff.has(k)) grupeOff.delete(k); else grupeOff.add(k); osvjeziGr(); pr.postaviLinije(vidLinije()); pr.uskoro(); });
        osvjeziGr();
      }
      const tb = el.querySelector('.t3-tabs [data-t="trasa"]'); tb.hidden = false;
      if (opc.linijeNaslov) tb.textContent = opc.linijeNaslov;
      // boje imaju značenje (npr. status sjekačke linije) — izbor jedne boje se ne nudi
      if (opc.bojeFiksne) { const lb = el.querySelector('#t3-lboja'); lb.hidden = true; lb.previousElementSibling.hidden = true; }
      const primLin = () => {
        el.querySelector('#t3-lwv').textContent = String(S.linW).replace('.', ',') + '×';
        el.querySelectorAll('#t3-lobris [data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === S.linObris));
        el.querySelectorAll('#t3-lboja [data-lb]').forEach(b => b.classList.toggle('on', b.dataset.lb === S.linBoja));
        pr.st.linW = S.linW; pr.st.linObris = S.linObris; pr.st.linBoja = S.linBoja; pr.gradiLinije(); pr.uskoro();
        const lg2 = el.querySelector('.t3-leg2'); if (lg2) lg2.hidden = S.linBoja !== 'nagib';
      };
      el.querySelector('#t3-lw').value = S.linW;
      el.querySelector('#t3-lw').oninput = e => { S.linW = +e.target.value; pisi(S); primLin(); };
      el.querySelectorAll('#t3-lobris [data-o]').forEach(b => b.onclick = () => { S.linObris = b.dataset.o; pisi(S); primLin(); });
      el.querySelectorAll('#t3-lboja [data-lb]').forEach(b => b.onclick = () => { S.linBoja = b.dataset.lb; pisi(S); primLin(); });
      setTimeout(primLin, 0);
    }
    // oznake tačaka (A, B, M1…) kao HTML iznad terena — prate kameru
    const scena = el.querySelector('.t3-scena'), napraviOznaku = t => {
      const o = document.createElement('div'); o.className = 't3-pin'; o.style.setProperty('--c', t.boja || '#f97316');
      o.innerHTML = '<b></b>' + (t.opis ? '<small></small>' : ''); o.querySelector('b').textContent = t.oz || '';
      if (t.opis) o.querySelector('small').textContent = t.opis;
      scena.appendChild(o); return { t, o };
    }, oznake = (opc.tacke || []).map(napraviOznaku);
    // terenske tačke i fotografije (USFTacke) unutar obuhvata → pinovi: ikona vrste u boji vrste, značka s brojem fotografija
    const tkLista = (() => {
      try {
        return ((root.USFTacke && root.USFTacke.citaj && root.USFTacke.citaj()) || []).filter(t => Number.isFinite(t.la) && Number.isFinite(t.lo) && t.vis !== false
          && t.la >= bb.s && t.la <= bb.n && t.lo >= bb.w && t.lo <= bb.e);
      } catch (e) { return []; }
    })();
    const tkKat = k => { try { return (root.USFTacke.KATEGORIJE.find(x => x.k === k) || { ik: '📌', boja: '#e2e8f0', t: 'Ostalo' }); } catch (e) { return { ik: '📌', boja: '#e2e8f0', t: 'Ostalo' }; } };
    const tkPins = tkLista.map(t => {
      const kt = tkKat(t.kat), o = document.createElement('div'); o.className = 't3-pin t3-pin-tk'; o.style.setProperty('--c', kt.boja); o.hidden = true;
      const nf = (t.foto || []).length;
      o.innerHTML = '<button type="button" class="t3-tk" aria-label="Tačka"><span></span>' + (nf ? '<i></i>' : '') + '</button>';
      o.querySelector('span').textContent = kt.ik; if (nf) o.querySelector('i').textContent = '📷' + nf;
      o.querySelector('button').onclick = ev => { ev.stopPropagation(); tkKartica(t, kt); };
      scena.appendChild(o); return { t, o };
    });
    const tkEl = el.querySelector('#t3-tkk');
    function tkZatvori() { tkEl.hidden = true; tkEl.innerHTML = ''; }
    async function tkKartica(t, kt) {
      const dat = t.datum ? new Date(t.datum).toLocaleString('bs-BA') : '';
      tkEl.innerHTML = `<div class="t3-pf-hdr"><b>${esc(kt.ik)} ${esc(t.naziv || kt.t)}</b><button class="t3-pf-x" aria-label="Zatvori">✕</button></div>
        <div class="t3-tk-m"><span style="--c:${esc(kt.boja)}">${esc(kt.t)}</span>${dat ? '<small>' + esc(dat) + '</small>' : ''}${t.al > 0 ? '<small>' + Math.round(t.al) + ' m n.v.</small>' : ''}</div>
        ${t.opis ? '<p class="t3-tk-o">' + esc(t.opis) + '</p>' : ''}<div class="t3-tk-f"></div>`;
      tkEl.hidden = false; tkEl.querySelector('.t3-pf-x').onclick = tkZatvori;
      const kont = tkEl.querySelector('.t3-tk-f');
      for (const id of (t.foto || []).slice(0, 12)) {
        const im = document.createElement('img'); im.alt = 'Fotografija'; kont.appendChild(im);
        try {
          const u = await root.USFTacke.fotoUrl(id, false); if (u) im.src = u;
          im.onclick = async () => {
            const pu = await root.USFTacke.fotoUrl(id, true) || u; if (!pu) return;
            const lb = document.createElement('div'); lb.className = 't3-lb'; lb.innerHTML = '<img alt="Fotografija"><button aria-label="Zatvori">✕</button>'; lb.querySelector('img').src = pu;
            lb.onclick = () => lb.remove(); el.appendChild(lb);
          };
        } catch (e) {}
      }
      crtajUskoro();
    }
    if (tkLista.length) { el.querySelector('#t3-tkl').hidden = false; el.querySelector('#t3-tkn').textContent = String(tkLista.length); }
    // moja pozicija uživo (USFGps): plava tačka sa konusom smjera (kompas), osvježava se svake sekunde
    const jaEl = document.createElement('div'); jaEl.className = 't3-ja'; jaEl.hidden = true; jaEl.innerHTML = '<i></i><b></b>'; scena.appendChild(jaEl);
    let ja = null;
    const jaUbbox = q => q && q.la >= bb.s && q.la <= bb.n && q.lo >= bb.w && q.lo <= bb.e;
    const osvjeziJa = () => {
      if (!ja || pr.st.fp || !jaUbbox(ja)) { jaEl.hidden = true; return; }
      const p = pr.naEkran(ja.la, ja.lo, 0);
      if (!p || p[0] < -20 || p[1] < -10 || p[0] > cv.clientWidth + 20 || p[1] > cv.clientHeight + 40) { jaEl.hidden = true; return; }
      jaEl.hidden = false; jaEl.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
      // konus smjera: azimut telefona u odnosu na pogled kamere (yaw = 0 ⇒ sjever gore)
      const kurs = Number.isFinite(ja.kurs) ? ja.kurs * RAD + pr.st.yaw : null;
      jaEl.classList.toggle('bez-smjera', kurs == null); if (kurs != null) jaEl.firstChild.style.transform = `rotate(${kurs}rad)`;
    };
    const jaTick = () => {
      let n = null; try { n = root.USFGps && root.USFGps.polozaj ? root.USFGps.polozaj() : null; } catch (e) {}
      const isto = (!n && !ja) || (n && ja && n.la === ja.la && n.lo === ja.lo && n.kurs === ja.kurs);
      ja = n; if (!isto) { osvjeziJa(); if (pr.st.fp && fp.slijedi) fpPostavi(n); }
    };
    // oznake koje bi se preklopile s već prikazanom (redom iz opc.tacke) se sakriju — npr. L1…L19 gusto uz rub
    // dodir na teren: visina, nagib i strana padine u toj tački
    const nisan = el.querySelector('#t3-nisan'), otEl = el.querySelector('#t3-tacka'); let ocitanje = null;
    const ocitajZatvori = () => { ocitanje = null; nisan.hidden = true; otEl.hidden = true; };
    function ocitaj(px, py) {
      const c = pr.naTeren(px, py); if (!c) { ocitajZatvori(); return; }
      const [la, lo] = pr.uGeo(c[0], c[1]), az = stranaPadine(h, d.nx, d.ny, d, c[0], c[1]), n = visinaMreze(nag, d.nx, d.ny, d, c[0], c[1]);
      ocitanje = { la, lo };
      const red = [['Visina', Math.round(visinaMreze(hSir, d.nx, d.ny, d, c[0], c[1])) + ' m'], ['Nagib', Math.round(n) + ' %'], ['Strana', az === null ? 'ravno' : ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'][Math.round(az / 45) % 8]]];
      if (ja) { const [X, Z] = pr.uSvijet(ja.la, ja.lo), m = Math.hypot(X - c[0], Z - c[1]); red.push(['Od tebe', m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km']); }
      otEl.innerHTML = red.map(x => `<span><small>${x[0]}</small><b>${x[1]}</b></span>`).join('') + '<button type="button" aria-label="Zatvori podatke tačke">✕</button>';
      otEl.querySelector('button').onclick = ocitajZatvori; otEl.hidden = false; crtajUskoro();
    }
    const osvjeziOznake = () => {
      const zauzeto = [];
      oznake.forEach(({ t, o }) => {
        const p = pr.naEkran(t.la, t.lo, 0);
        const ok = p && p[0] > -20 && p[1] > -10 && p[0] < cv.clientWidth + 20 && p[1] < cv.clientHeight + 40 && !preklapa(zauzeto, p, t.opis ? 30 : 22);
        o.hidden = !ok; if (!ok) return;
        zauzeto.push(p); o.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
      });
      if (ocitanje) { const p = pr.naEkran(ocitanje.la, ocitanje.lo, 0); nisan.hidden = !p; if (p) nisan.style.transform = `translate(${p[0]}px, ${p[1]}px)`; }
      // terenske tačke / fotografije: iza oznaka trase, preklopljene se sakriju
      osvjeziJa();
      tkPins.forEach(({ t, o }) => {
        const p = S.tackeVid ? pr.naEkran(t.la, t.lo, 0) : null;
        const ok = p && p[0] > -20 && p[1] > -10 && p[0] < cv.clientWidth + 20 && p[1] < cv.clientHeight + 40 && !preklapa(zauzeto, p, 30);
        o.hidden = !ok; if (!ok) return;
        zauzeto.push(p); o.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
      });
    };
    if (opc.legenda) { const lg = document.createElement('div'); lg.className = 't3-leg2'; lg.innerHTML = opc.legenda; scena.appendChild(lg); }
    const kompas = el.querySelector('#t3-kompas');
    const osvjeziKompas = () => { kompas.firstElementChild.style.transform = 'rotate(' + (pr.st.sjever * 180 / Math.PI) + 'deg)'; };
    // nebo: horizont na pravom mjestu i sjaj sunca; CSS pozadina scene se mijenja samo kad se vrijednost zaista promijeni
    const neboStanje = () => { const st = pr.st; return { hy: horizontNebo(st.pitch) * 100, sun: sunceNaEkranu(st.yaw, st.sunAz, st.sunAlt, st.pitch, cv.clientWidth / (cv.clientHeight || 1)) }; };
    let neboKljuc = '';
    const osvjeziNebo = () => {
      const n = neboStanje(), k = n.hy.toFixed(1) + '|' + (n.sun ? n.sun[0].toFixed(2) + ',' + n.sun[1].toFixed(2) : '');
      if (k === neboKljuc) return; neboKljuc = k; scena.style.background = neboCss(n.hy, n.sun);
    };
    pr.st.poCrtanju = () => { osvjeziKompas(); osvjeziNebo(); osvjeziOznake(); };
    const crtajUskoro = () => pr.uskoro(osvjeziKompas);
    const izvori = izvoriPodloge(bb);
    let tekstura = null, tkKljuc = '';

    // ── primjena stanja ──
    function legenda() {
      const lg = el.querySelector('#t3-leg');
      if (S.nacin === 'nagib') { lg.hidden = false; lg.innerHTML = [['0–10', '#22c55e'], ['10–20', '#84cc16'], ['20–30', '#facc15'], ['30–40', '#f97316'], ['40–50', '#dc2626'], ['>50', '#7e22ce']].map(([t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join('') + '<small>nagib % · izglađeno ~' + Math.round(nagInfo.sigmaM || 0) + ' m (kratke strmine se ne vide)</small>'; }
      else if (S.nacin === 'visina') { lg.hidden = false; lg.innerHTML = `<span class="t3-ramp"></span><small>${Math.round(pr.st.mn)} – ${Math.round(pr.st.mx)} m</small>`; }
      else lg.hidden = true;
    }
    function primijeniBoje() {
      const stvarna = S.nacin === 'karta' || S.nacin === 'real';
      const { c } = boje(h, nag, d.nx, d.ny, S.nacin === 'karta' && !tekstura ? 'visina' : S.nacin);
      pr.bojeTerena(c); pr.st.tx = stvarna && tekstura ? 1 : 0;
      primijeniPoligon();
      el.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', b.dataset.n === S.nacin));
      el.querySelector('.t3-pod').hidden = !stvarna; el.querySelector('#t3-real-nap').hidden = S.nacin !== 'real';
      legenda();
    }
    async function ucitajPodlogu() {
      const iz = izvori.find(x => x.k === S.podloga) || izvori.find(x => x.pok) || izvori[0];
      const stat = el.querySelector('#t3-pstat');
      if (!iz) { stat.textContent = 'Nema offline karte ni podloge — učitaj kartu u tabu Karte'; tekstura = null; pr.postaviTeksturu(null); primijeniBoje(); crtajUskoro(); return; }
      el.querySelector('#t3-podloga').value = iz.k;
      if (tkKljuc === iz.k && tekstura) { primijeniBoje(); crtajUskoro(); return; }
      stat.textContent = 'Učitavam podlogu…';
      const lite = jeLite();
      const tk = await teksturaIzSloja(iz.l, bb, p => { stat.textContent = 'Učitavam podlogu… ' + Math.round(p * 100) + ' %'; },
        { maxPx: Math.min(pr.maxTex || 2048, 4096), maxPl: lite ? 120 : 220, maxPov: lite ? 2048 * 2048 : 4096 * 2048 });
      if (!_otvoren || _otvoren.el !== el) return;
      if (!tk || tk.zaprljan) {
        tekstura = null; tkKljuc = ''; pr.postaviTeksturu(null);
        stat.textContent = tk && tk.zaprljan ? '⚠ Ova podloga ne dozvoljava 3D (server bez CORS-a) — izaberi offline kartu'
          : iz.online ? '⚠ Satelitski snimak nije stigao — treba internet' : '⚠ Karta nema pločica za ovo područje';
      } else {
        tekstura = tk; tkKljuc = iz.k; tkIz = iz; detReset(); pr.postaviTeksturu(tk); pr.uvTerena(uvMreze(bb, d.nx, d.ny, tk));
        stat.textContent = (tk.ok < tk.uk ? `${tk.ok}/${tk.uk} pločica (z${tk.z})` : `z${tk.z} · ${tk.cv.width}×${tk.cv.height} px`) + (iz.online ? ' · Esri, samo pregled' : '');
      }
      primijeniBoje(); crtajUskoro(); detZakazi();
    }
    // ── detalj oko kamere (v5.5.7): kad je gruba tekstura rjeđa od ~1,6 m/px, oko cilja kamere se učita finiji snimak
    // (viši zum pločica) u drugu teksturu i stapa preko osnovne. Ponovo se računa kad kamera ode iz prozora ili se jako zumira.
    let tkIz = null, detTok = 0, detT = 0, detProz = null, detRadi = false;
    const DET_MPP = 1.6;
    function detReset() { detTok++; detProz = null; pr.postaviDetalj(null); }
    function detCilj() {
      const st = pr.st;
      if (st.fp) return { X: st.fp.X, Z: st.fp.Z, strana: 1500 };
      const b = pr.tgt(), t = st.cilj || [b[0] + (st.px || 0), 0, b[2] + (st.pz || 0)];
      return { X: t[0], Z: t[2], strana: Math.min(3000, Math.max(400, st.dist * 1.4)) };
    }
    async function detalj() {
      if (!tekstura || !tkIz || !(S.nacin === 'karta' || S.nacin === 'real') || detRadi) return;
      const mpp = d.W / tekstura.cv.width;
      if (mpp <= DET_MPP) { if (detProz) detReset(); return; }
      const c = detCilj(), half = Math.min(c.strana, d.W, d.H) / 2, X = Math.max(-d.W / 2 + half, Math.min(d.W / 2 - half, c.X)), Z = Math.max(-d.H / 2 + half, Math.min(d.H / 2 - half, c.Z));
      if (half * 2 >= Math.min(d.W, d.H) * 0.9) { if (detProz) detReset(); return; }
      const p = detProz;
      if (p && Math.hypot(X - p.X, Z - p.Z) < p.half * 0.5 && c.strana / 2 > p.half * 0.35 && c.strana / 2 < p.half * 2.5) return; // postojeći prozor još vrijedi
      detRadi = true; const tok = ++detTok;
      try {
        const [laN, loW] = pr.uGeo(X - half, Z - half), [laS, loE] = pr.uGeo(X + half, Z + half), bb2 = { n: laN, s: laS, w: loW, e: loE };
        const lite = jeLite();
        const tk = await teksturaIzSloja(tkIz.l, bb2, null, { maxPx: Math.min(pr.maxTex || 2048, lite ? 2048 : 4096), maxPl: lite ? 40 : 64, maxPov: lite ? 2048 * 2048 : 4096 * 2048 });
        if (!_otvoren || _otvoren.el !== el || tok !== detTok) return;
        if (!tk || tk.zaprljan || tk.z <= tekstura.z || tk.ok < tk.uk * 0.6) return;
        pr.postaviDetalj(tk, [X - half, Z - half, 2 * half, 2 * half]);
        detProz = { X, Z, half, z: tk.z };
        const stat = el.querySelector('#t3-pstat'); if (stat) stat.textContent = stat.textContent.replace(/ · detalj z\d+/, '') + ' · detalj z' + tk.z;
        crtajUskoro();
      } catch (e) {} finally { detRadi = false; }
    }
    function detZakazi() { clearTimeout(detT); detT = setTimeout(() => { if (_otvoren && _otvoren.el === el) detalj(); }, 700); }
    _otvoren.detProvjera = setInterval(detZakazi, 1200);
    function primijeniPoligon() {
      const real = S.nacin === 'real'; // „Realno”: bez obojene ispune i zatamnjenja izvan poligona, tanak obrub
      pr.st.obrub = rgba(S.obrubBoja, S.obrubW > 0 ? (real ? Math.min(S.obrubOp, 75) : S.obrubOp) : 0); pr.st.obrubW = real ? Math.min(S.obrubW, 0.5) : S.obrubW;
      pr.st.fill = rgba(S.ispunaBoja, real ? 0 : S.ispunaOp); pr.st.out = real ? 1 : 1 - S.izvan / 100;
      el.querySelector('#t3-owv').textContent = S.obrubW ? String(S.obrubW).replace('.', ',') + '×' : 'bez';
      el.querySelector('#t3-oov').textContent = S.obrubOp + ' %'; el.querySelector('#t3-iov').textContent = S.ispunaOp + ' %'; el.querySelector('#t3-zav').textContent = S.izvan + ' %';
      el.querySelectorAll('.t3-sw[data-g]').forEach(b => b.classList.toggle('on', b.dataset.b === (b.dataset.g === 'obrub' ? S.obrubBoja : S.ispunaBoja)));
      el.querySelector('.t3-boja[data-g="obrub"]').value = S.obrubBoja; el.querySelector('.t3-boja[data-g="ispuna"]').value = S.ispunaBoja;
    }
    function primijeniTeren() {
      pr.st.sjena = S.sjena ? 1 : 0;
      pr.st.iso = !pr.der ? 0 : S.iso === 'auto' ? intervalIzohipsi(pr.st.mx - pr.st.mn) : +S.iso;
      pr.st.magla = S.magla; pr.st.suma = S.suma ? 1 : 0;
      el.querySelector('#t3-gv').textContent = S.glad ? S.glad + '×' : 'bez'; el.querySelector('#t3-mv').textContent = S.magla + ' %';
      el.querySelector('#t3-zv').textContent = String(S.z).replace('.', ',') + '×';
      el.querySelector('#t3-visina').textContent = Math.round(pr.st.mn) + '–' + Math.round(pr.st.mx) + ' m n.v.' + (pr.st.iso ? ' · izohipse ' + pr.st.iso + ' m' : '');
    }
    const sacuvaj = () => pisi(S);
    function primijeniReljef() {
      h = S.glad > 0 ? glatkiReljef(hSir, d.nx, d.ny, S.glad) : hSir; nag = nagibiZajednicki(hSir, d.nx, d.ny, d.dx, d.dy, nagInfo);
      pr.gradi(h, d.nx, d.ny, d); primijeniBoje(); primijeniTeren(); racunajSjene(); crtajUskoro();
    }
    function demStatus() {
      const b = demInfo || {}, dijelovi = [];
      if (b.vl) dijelovi.push('vlastiti DEM ' + b.vl + ' tač.'); if (b.loc) dijelovi.push('Copernicus 30 m ' + b.loc); if (b.ter) dijelovi.push('Terrarium z' + (b.z || 14) + ' ' + b.ter);
      el.querySelector('#t3-demstat').textContent = dijelovi.length ? 'Izvor: ' + dijelovi.join(' · ') + ' (od ' + (b.uk || '?') + ' tačaka mreže)' : '';
      el.querySelector('#t3-dem').value = S.demIzvor === 'vlastiti' && !_vlastitiDem ? 'auto' : S.demIzvor;
    }
    let reloadT = 0;
    async function ponovoVisine() {
      const id = ++reloadT; info('Učitavam visine…'); el.querySelector('#t3-info').classList.remove('blijedi');
      try { const r = await ucitajH(); if (id !== reloadT || !_otvoren || _otvoren.el !== el) return; hSir = r.h; demInfo = r.brojac; if (!popuniRupe(hSir, d.nx)) { showToast('⚠ Nema visina iz tog izvora'); return; } }
      catch (e) { showToast('⚠ ' + e.message); return; }
      primijeniReljef(); demStatus(); info('Visine učitane'); setTimeout(() => { const i = el.querySelector('#t3-info'); if (i) i.classList.add('blijedi'); }, 2500);
    }
    // sunce: smjer svjetla u shaderu odmah, bačene sjene (CPU, po tjemenu) odgođeno dok se klizač vuče
    let sjT = 0;
    const racunajSjene = () => { clearTimeout(sjT); sjT = setTimeout(() => { if (!_otvoren || _otvoren.el !== el) return; pr.sjeneTerena(S.sjena && S.sjene ? sjene(h, d.nx, d.ny, d.dx, d.dy, S.z, S.sunAz, S.sunAlt) : null); pr.aoTerena(S.sjena && S.ao ? ambijentalno(h, d.nx, d.ny, d.dx, d.dy, S.z) : null); crtajUskoro(); }, 90); };
    const SMJER = ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'];
    function primijeniSunce() {
      pr.st.sunAz = S.sunAz; pr.st.sunAlt = S.sunAlt;
      el.querySelector('#t3-saz').value = S.sunAz; el.querySelector('#t3-salt').value = S.sunAlt; el.querySelector('#t3-bsjene').checked = !!S.sjene;
      el.querySelector('#t3-saz-v').textContent = S.sunAz + '° ' + SMJER[Math.round(S.sunAz / 45) % 8];
      el.querySelector('#t3-salt-v').textContent = S.sunAlt + '°';
      el.querySelectorAll('#t3-sunp [data-sun]').forEach(b => b.classList.toggle('on', b.dataset.sun === S.sunAz + ',' + S.sunAlt));
    }

    // ── kontrole ──
    const sel = el.querySelector('#t3-podloga');
    sel.innerHTML = izvori.length ? izvori.map(x => `<option value="${esc(x.k)}">${esc(x.ime)}${x.pok ? '' : ' (van obuhvata)'}</option>`).join('') : '<option value="">— nema karata —</option>';
    el.querySelector('#t3-ow').value = S.obrubW; el.querySelector('#t3-oo').value = S.obrubOp; el.querySelector('#t3-io').value = S.ispunaOp; el.querySelector('#t3-za').value = S.izvan;
    el.querySelector('#t3-zr').value = S.z; el.querySelector('#t3-sjena').checked = S.sjena; el.querySelector('#t3-iso').value = S.iso;
    el.querySelector('#t3-gl').value = S.glad; el.querySelector('#t3-mg').value = S.magla; el.querySelector('#t3-ao').checked = !!S.ao;
    el.querySelector('#t3-suma').checked = !!S.suma; el.querySelector('#t3-tkcb').checked = !!S.tackeVid;
    if (!pr.der) { const o = el.querySelector('#t3-iso'); o.disabled = true; o.title = 'Uređaj ne podržava izohipse u 3D'; }
    // telefon: vidi se samo brzi red (Karta / Realno / Nagib / Visina); postavke se otvaraju dugmetom, da teren ima ekran
    const ctl = el.querySelector('.t3-ctl'), skupi = el.querySelector('.t3-skupi');
    const panel = otv => { ctl.classList.toggle('skupljeno', !otv); skupi.classList.toggle('on', otv); skupi.setAttribute('aria-expanded', String(otv)); requestAnimationFrame(() => pr.uskoro(osvjeziKompas)); };
    if (!desk) ctl.classList.add('skupljeno');
    skupi.onclick = () => panel(ctl.classList.contains('skupljeno'));
    el.querySelectorAll('.t3-tabs button').forEach(b => b.onclick = () => {
      const t = b.dataset.t;
      el.querySelectorAll('.t3-tabs button').forEach(x => x.classList.toggle('on', x === b));
      el.querySelectorAll('.t3-tab').forEach(x => { x.hidden = x.dataset.t !== t; });
      requestAnimationFrame(() => pr.uskoro(osvjeziKompas));
    });
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { S.nacin = b.dataset.n; S.nacinIzbor = true; sacuvaj(); if (S.nacin === 'karta' || S.nacin === 'real') ucitajPodlogu(); else { primijeniBoje(); crtajUskoro(); } });
    sel.onchange = () => { S.podloga = sel.value; sacuvaj(); ucitajPodlogu(); };
    el.querySelectorAll('.t3-sw[data-g]').forEach(b => b.onclick = () => { S[b.dataset.g === 'obrub' ? 'obrubBoja' : 'ispunaBoja'] = b.dataset.b; if (b.dataset.g === 'ispuna' && !S.ispunaOp) { S.ispunaOp = 30; el.querySelector('#t3-io').value = 30; } sacuvaj(); primijeniPoligon(); crtajUskoro(); });
    el.querySelectorAll('.t3-boja').forEach(i => i.oninput = () => { S[i.dataset.g === 'obrub' ? 'obrubBoja' : 'ispunaBoja'] = i.value; if (i.dataset.g === 'ispuna' && !S.ispunaOp) { S.ispunaOp = 30; el.querySelector('#t3-io').value = 30; } sacuvaj(); primijeniPoligon(); crtajUskoro(); });
    const klizac = (id, k, gradiObrub) => { el.querySelector(id).oninput = e => { S[k] = +e.target.value; sacuvaj(); primijeniPoligon(); if (gradiObrub) pr.gradiObrub(); crtajUskoro(); }; };
    klizac('#t3-ow', 'obrubW', true); klizac('#t3-oo', 'obrubOp'); klizac('#t3-io', 'ispunaOp'); klizac('#t3-za', 'izvan');
    el.querySelector('#t3-zr').oninput = e => { S.z = +e.target.value; pr.st.z = S.z; sacuvaj(); pr.gradi(h, d.nx, d.ny, d); primijeniTeren(); racunajSjene(); crtajUskoro(); };
    el.querySelector('#t3-sjena').onchange = e => { S.sjena = e.target.checked; sacuvaj(); primijeniTeren(); racunajSjene(); crtajUskoro(); };
    el.querySelector('#t3-saz').oninput = e => { S.sunAz = +e.target.value; sacuvaj(); primijeniSunce(); racunajSjene(); crtajUskoro(); };
    el.querySelector('#t3-salt').oninput = e => { S.sunAlt = +e.target.value; sacuvaj(); primijeniSunce(); racunajSjene(); crtajUskoro(); };
    el.querySelector('#t3-bsjene').onchange = e => { S.sjene = e.target.checked; sacuvaj(); racunajSjene(); };
    el.querySelectorAll('#t3-sunp [data-sun]').forEach(b => b.onclick = () => { const [a, v] = b.dataset.sun.split(',').map(Number); S.sunAz = a; S.sunAlt = v; sacuvaj(); primijeniSunce(); racunajSjene(); crtajUskoro(); });
    el.querySelector('#t3-gl').oninput = e => { S.glad = +e.target.value; sacuvaj(); primijeniReljef(); };
    el.querySelector('#t3-mg').oninput = e => { S.magla = +e.target.value; sacuvaj(); primijeniTeren(); crtajUskoro(); };
    el.querySelector('#t3-ao').onchange = e => { S.ao = e.target.checked; sacuvaj(); racunajSjene(); };
    el.querySelector('#t3-suma').onchange = e => { S.suma = e.target.checked; sacuvaj(); primijeniTeren(); crtajUskoro(); };
    el.querySelector('#t3-tkcb').onchange = e => { S.tackeVid = e.target.checked; sacuvaj(); if (!S.tackeVid) tkZatvori(); crtajUskoro(); };
    const demSel = el.querySelector('#t3-dem'), demFile = el.querySelector('#t3-demf');
    demSel.onchange = () => { if (demSel.value === 'vlastiti' && !_vlastitiDem) { demFile.click(); demSel.value = S.demIzvor === 'vlastiti' ? 'auto' : S.demIzvor; return; } S.demIzvor = demSel.value; sacuvaj(); ponovoVisine(); };
    el.querySelector('#t3-demf-b').onclick = () => demFile.click();
    demFile.onchange = async () => {
      const f = demFile.files && demFile.files[0]; demFile.value = ''; if (!f) return;
      el.querySelector('#t3-demstat').textContent = 'Čitam ' + f.name + '…';
      try { await ucitajVlastitiDem(f); S.demIzvor = 'vlastiti'; sacuvaj(); await ponovoVisine(); if (!demInfo || !demInfo.vl) el.querySelector('#t3-demstat').textContent = '⚠ ' + f.name + ' ne pokriva ovo područje'; }
      catch (e) { el.querySelector('#t3-demstat').textContent = '⚠ ' + e.message; }
    };
    el.querySelector('#t3-iso').onchange = e => { S.iso = e.target.value; sacuvaj(); primijeniTeren(); crtajUskoro(); };
    el.querySelector('#t3-png').onclick = () => {
      pr.crtaj();
      // nebo (CSS gradijent) nije u canvasu — slika dobija istu pozadinu
      const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
      const g = o.getContext('2d'), nb = neboStanje();
      nacrtajNebo(g, o.width, o.height, nb.hy, nb.sun); g.drawImage(cv, 0, 0);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `600 ${Math.round(o.width / 30)}px system-ui, sans-serif`; g.fillText((naziv || '3D teren'), o.width * 0.03, o.height * 0.05);
      o.toBlob(b => { if (!b) { showToast('⚠ Slika nije napravljena'); return; } const ime = ('3D_' + (naziv || 'teren')).replace(/[^\w\-čćžšđČĆŽŠĐ]+/g, '_').slice(0, 60) + '.png'; if (typeof _izvozFajl === 'function') _izvozFajl(ime, b, 'image/png', '3D teren'); }, 'image/png');
    };

    // ── štampa 3D pogleda (A4/A3) ── list se slaže u canvas (naslov, legenda, sjever, napomena), pa ide kroz AndroidPrint / window.print()
    el.querySelector('#t3-stp').onclick = () => {
      if (!root.Teren3DStampa) { showToast('⚠ Štampa nije dostupna'); return; }
      pr.crtaj();
      const nb = neboStanje(), o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
      const g = o.getContext('2d'); nacrtajNebo(g, o.width, o.height, nb.hy, nb.sun); g.drawImage(cv, 0, 0);
      let leg = null;
      if (S.nacin === 'nagib') leg = { vrsta: 'nagib', stavke: [['0–10 %', '#22c55e'], ['10–20 %', '#84cc16'], ['20–30 %', '#facc15'], ['30–40 %', '#f97316'], ['40–50 %', '#dc2626'], ['>50 %', '#7e22ce']] };
      else if (S.nacin === 'visina') leg = { vrsta: 'visina', mn: Math.round(pr.st.mn), mx: Math.round(pr.st.mx) };
      root.Teren3DStampa.otvori({ slika: o, naziv: naziv || '3D teren', sjever: pr.st.sjever || 0, leg, z: S.z,
        visina: Math.round(pr.st.mn) + '–' + Math.round(pr.st.mx) + ' m n.v.' + (pr.st.iso ? ' · izohipse ' + pr.st.iso + ' m' : '') });
    };

    info(desk ? 'Lijevi klik: okreni i nagni · desni klik / Shift: pomjeri · točkić ili dvoklik: priđi mjestu pod mišem · tastatura: ← → ↑ ↓, W A S D, + −, R, N, Esc'
      : '1 prst okreće · 2 prsta zumiraju tamo gdje ih staviš · dvostruki dodir: priđi · dodir: visina i nagib');
    setTimeout(() => { const i = el.querySelector('#t3-info'); if (i) i.classList.add('blijedi'); }, 5000);
    // računar: sve sekcije jedna ispod druge u desnom stupcu (mjesta ima), bez tabova
    if (desk) {
      el.querySelector('.t3-tabs').hidden = true;
      el.querySelectorAll('.t3-tab').forEach(tab => {
        const b = el.querySelector(`.t3-tabs [data-t="${tab.dataset.t}"]`);
        tab.hidden = !!(b && b.hidden);
        const n = document.createElement('div'); n.className = 't3-sek-nas'; n.textContent = b ? b.textContent : ''; tab.prepend(n);
      });
    }
    el.querySelector('.t3-ctl').hidden = false;
    primijeniPoligon(); primijeniTeren(); primijeniBoje(); primijeniSunce(); racunajSjene();
    if (S.nacin === 'karta' || S.nacin === 'real') ucitajPodlogu();
    pr.crtaj(); osvjeziKompas(); demStatus();

    // ── dodir / miš ──
    const POC = { yaw: pr.st.yaw, pitch: pr.st.pitch, dist: pr.st.dist, px: 0, py: 0, pz: 0 };
    // meki prelaz kamere (dugmad Sjever / Odozgo / Cijelo / Ja); dodir ga odmah prekida
    let kamRaf = 0;
    const kamStani = () => { if (kamRaf) { cancelAnimationFrame(kamRaf); kamRaf = 0; } };
    pr.mirno = () => !kamRaf;
    function kamDo(c) {
      kamStani();
      const st = pr.st, od = {}, t0 = performance.now(), ms = jeLite() ? 1 : 380, du = {};
      for (const k in c) { od[k] = st[k] || 0; du[k] = c[k] - od[k]; if (k === 'yaw') { du[k] %= 2 * Math.PI; if (du[k] > Math.PI) du[k] -= 2 * Math.PI; if (du[k] < -Math.PI) du[k] += 2 * Math.PI; } }
      const kor = t => {
        if (!_otvoren || _otvoren.el !== el) return;
        const f = Math.min(1, Math.max(0, (t - t0) / ms)), g = 1 - Math.pow(1 - f, 3);
        for (const k in c) st[k] = od[k] + du[k] * g;
        crtajUskoro(); if (f < 1) kamRaf = requestAnimationFrame(kor); else { kamRaf = 0; ogranici(); }
      };
      kamRaf = requestAnimationFrame(kor);
    }
    // dugmad desno se sakriju/vrate jednom tipkom; izbor se pamti
    const alati = el.querySelector('.t3-alati'), skrij = el.querySelector('#t3-skrij');
    const alatiPostavi = s => {
      const t = s ? 'Prikaži dugmad' : 'Sakrij dugmad';
      alati.classList.toggle('skriveno', s); skrij.setAttribute('aria-pressed', String(s)); skrij.setAttribute('aria-label', t); skrij.title = t;
    };
    try { alatiPostavi(localStorage.getItem('tvlake_t3_alati') === '0'); } catch (e) {}
    skrij.onclick = () => { const s = !alati.classList.contains('skriveno'); alatiPostavi(s); try { localStorage.setItem('tvlake_t3_alati', s ? '0' : '1'); } catch (e) {} };
    const goreBtn = el.querySelector('#t3-gore');
    const pocetni = () => { goreBtn.classList.remove('on'); kamDo({ yaw: POC.yaw, pitch: POC.pitch, dist: pr.kadar(POC.yaw, POC.pitch), px: 0, py: 0, pz: 0 }); };
    goreBtn.onclick = () => {
      if (pr.st.fp) fpIskljuci();
      if (pr.st.pitch > 1.4) { goreBtn.classList.remove('on'); kamDo({ pitch: POC.pitch }); return; }
      goreBtn.classList.add('on'); kamDo({ yaw: 0, pitch: 1.5, dist: Math.min(pr.st.dist, pr.kadar(0, 1.5)) });
    };
    // kamera se pamti po području (zaokružen obuhvat), pa povratak otvara isti pogled (v5.5.6)
    const kamKljuc = [bb.s, bb.n, bb.w, bb.e].map(v => v.toFixed(4)).join('|');
    const kamCitaj = () => { try { return (JSON.parse(localStorage.getItem('tvlake_t3_kamere') || '{}'))[kamKljuc] || null; } catch (e) { return null; } };
    let kamT = 0;
    const kamSnimi = () => {
      clearTimeout(kamT);
      kamT = setTimeout(() => {
        if (pr.st.fp || !_otvoren || _otvoren.el !== el) return;
        try {
          const sve = JSON.parse(localStorage.getItem('tvlake_t3_kamere') || '{}'), { yaw, pitch, dist, px, py, pz } = pr.st;
          delete sve[kamKljuc]; sve[kamKljuc] = { yaw, pitch, dist, px, py: py || 0, pz };
          const kl = Object.keys(sve); while (kl.length > 12) delete sve[kl.shift()]; // najstariji ispadaju
          localStorage.setItem('tvlake_t3_kamere', JSON.stringify(sve));
        } catch (e) {}
      }, 700);
    };
    const kam0 = opc.kamera || kamCitaj();
    if (kam0 && [kam0.yaw, kam0.pitch, kam0.dist, kam0.px, kam0.pz].every(Number.isFinite)) { Object.assign(pr.st, kam0); crtajUskoro(); }
    // pogled sa tačke: oči 1,7 m iznad terena; dodir postavlja tačku, povlačenje okreće pogled, kompas/GPS daju početni smjer
    const fp = { staro: null, slijedi: false };
    function fpPostavi(q) {
      if (!q || !jaUbbox(q)) return false;
      const [X, Z] = pr.uSvijet(q.la, q.lo); pr.st.fp = { X, Z }; return true;
    }
    function fpUkljuci() {
      if (pr.st.fp) return;
      kamStani(); ocitajZatvori();
      fp.staro = { yaw: pr.st.yaw, pitch: pr.st.pitch, dist: pr.st.dist, px: pr.st.px, py: pr.st.py, pz: pr.st.pz };
      if (pl) prelet(false);
      if (ja && jaUbbox(ja) && fpPostavi(ja)) {
        fp.slijedi = true;
        if (Number.isFinite(ja.kurs)) pr.st.yaw = -ja.kurs * RAD;
        info('Pogled sa tvoje pozicije · povuci za okretanje · dodir postavlja tačku');
      } else {
        // bez GPS-a: tačka je sredina onoga što se trenutno gleda
        const c = pr.naTeren(cv.clientWidth / 2, cv.clientHeight / 2); pr.st.fp = { X: c ? c[0] : 0, Z: c ? c[1] : 0 }; fp.slijedi = false;
        info('Pogled sa tačke · dodirni teren da premjestiš tačku · povuci za okretanje');
      }
      pr.st.pitch = 0.03; fpBtn.classList.add('on'); osvjeziJa(); crtajUskoro();
    }
    function fpIskljuci() {
      if (!pr.st.fp) return;
      pr.st.fp = null; fp.slijedi = false; if (fp.staro) Object.assign(pr.st, fp.staro); fp.staro = null;
      fpBtn.classList.remove('on'); info(''); osvjeziJa(); crtajUskoro();
    }
    const fpBtn = el.querySelector('#t3-fpb'), gpsBtn = el.querySelector('#t3-gpsb');
    fpBtn.onclick = () => { if (pr.st.fp) fpIskljuci(); else fpUkljuci(); };
    gpsBtn.onclick = () => {
      if (!ja) { showToast('⚠ GPS nema položaj — uključi „Moja lokacija”'); return; }
      if (!jaUbbox(ja)) { showToast('ℹ Tvoja pozicija je izvan ovog područja'); return; }
      if (pr.st.fp) { fp.slijedi = true; fpPostavi(ja); crtajUskoro(); return; }
      const [X, Z] = pr.uSvijet(ja.la, ja.lo); kamDo({ px: X - pr.tgt()[0], py: pr.visY(X, Z) - pr.tgt()[1], pz: Z - pr.tgt()[2], dist: Math.min(pr.st.dist, pr.skala() * 0.9) });
    };
    const jaTimer = setInterval(jaTick, 1000); _otvoren.jaTimer = jaTimer; jaTick();
    const ogranici = () => {
      if (pr.st.fp) { pr.st.pitch = Math.min(1.3, Math.max(-0.9, pr.st.pitch)); return; }
      kamSnimi(); if (pr.st.pitch < 1.4) goreBtn.classList.remove('on');
      pr.st.pitch = Math.min(1.52, Math.max(0.06, pr.st.pitch));
      pr.st.dist = Math.min(pr.skala() * 4, Math.max(najblize(), pr.st.dist));
      const lim = pr.skala() * 0.6; pr.st.px = Math.max(-lim, Math.min(lim, pr.st.px)); pr.st.pz = Math.max(-lim, Math.min(lim, pr.st.pz));
      // oko ne smije ući u brdo (pomjeranje preko grebena izbliza)
      const st = pr.st, t = cilj(), cp = Math.cos(st.pitch), X = t[0] + st.dist * cp * Math.sin(st.yaw), Z = t[2] + st.dist * cp * Math.cos(st.yaw);
      if (Math.abs(X) < st.d.W / 2 && Math.abs(Z) < st.d.H / 2) st.py = (st.py || 0) + Math.max(0, pr.visY(X, Z) + Math.min(15, st.dist * 0.15) - t[1] - st.dist * Math.sin(st.pitch));
    };
    // ── hvatanje terena: tačka pod prstom/mišem ostaje pod njim ──
    // Najbliži pogled ne zavisi od veličine područja (ranije 5 % — na velikom odjelu nije se moglo prići).
    const najblize = () => Math.min(60, pr.skala() * 0.05);
    const cilj = () => { const b = pr.tgt(), st = pr.st; return [b[0] + (st.px || 0), b[1] + (st.py || 0), b[2] + (st.pz || 0)]; };
    const ciljPostavi = t => { const b = pr.tgt(); pr.st.px = t[0] - b[0]; pr.st.py = t[1] - b[1]; pr.st.pz = t[2] - b[2]; };
    // Cilj kamere klizne po pogledu do terena u sredini ekrana: slika ista, a okret i zum idu oko onog što se gleda.
    function ciljNaTlo() {
      if (pr.st.fp || pr.st.cilj) return;
      const q = pr.naTeren(cv.clientWidth / 2, cv.clientHeight / 2); if (!q) return;
      const st = pr.st, t = cilj(), cp = Math.cos(st.pitch), v = [cp * Math.sin(st.yaw), Math.sin(st.pitch), cp * Math.cos(st.yaw)], n = [q[0], pr.visY(q[0], q[1]), q[1]];
      const pom = (n[0] - t[0]) * v[0] + (n[1] - t[1]) * v[1] + (n[2] - t[2]) * v[2];
      if (st.dist - pom < najblize() * 0.5) return;
      ciljPostavi([t[0] + v[0] * pom, t[1] + v[1] * pom, t[2] + v[2] * pom]); st.dist -= pom;
    }
    const uhvati = (x, y) => { const q = pr.naTeren(x, y); return q ? [q[0], pr.visY(q[0], q[1]), q[1]] : cilj(); };
    const zumOko = (P, k, ugao) => { const st = pr.st, d = Math.min(pr.skala() * 4, Math.max(najblize(), st.dist / k)); const o = okoTacke(cilj(), st.dist, st.yaw, P, st.dist / d, ugao); ciljPostavi(o.t); st.dist = d; st.yaw = o.yaw; };
    // Pomakni kameru tako da P bude tačno na (x, y); prema horizontu je pomak ograničen
    function stavi(P, x, y, dx, dy) {
      const z = pr.zrak(x, y), st = pr.st;
      if (z) {
        const { a, D } = z, L = Math.hypot(D[0], D[1], D[2]), u = (P[1] - a[1]) / D[1];
        if (D[1] < -0.06 * L && u > 0) { const X = P[0] - a[0] - D[0] * u, Z = P[2] - a[2] - D[2] * u, f = Math.min(1, st.dist * 0.6 / (Math.hypot(X, Z) || 1)); st.px += X * f; st.pz += Z * f; return; }
      }
      pomjeri(dx, dy);
    }
    const zumMeko = (x, y, k) => { ciljNaTlo(); const st = pr.st, P = uhvati(x, y), d = Math.max(najblize(), st.dist / k), o = okoTacke(cilj(), st.dist, st.yaw, P, st.dist / d), b = pr.tgt(); kamDo({ px: o.t[0] - b[0], py: o.t[1] - b[1], pz: o.t[2] - b[2], dist: d }); };
    const pomjeri = (dx, dy) => { const [x, z] = pomakCilja(pr.st.yaw, pr.st.dist, cv.clientHeight, dx, dy); pr.st.px += x; pr.st.pz += z; };
    const tacke = new Map();
    let zadnjiDodir = null, drzi = null;   // drzi = tačka terena koju prsti/miš drže
    const uCv = q => { const r = cv.getBoundingClientRect(); return [q.x - r.left, q.y - r.top]; };
    const sredina = () => { const a = [...tacke.values()].slice(0, 2).map(uCv); return a.length < 2 ? a[0] : [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; };
    const drziPocni = () => { drzi = null; if (tacke.size && !pr.st.fp) { ciljNaTlo(); drzi = uhvati(...sredina()); } };
    cv.style.touchAction = 'none';
    cv.oncontextmenu = e => e.preventDefault();
    let dole = null; // početak dodira — kratak dodir bez pomaka = „tap” (profil)
    // Vrijeme dodira prsta, ne obrade: na zauzetom telefonu se drugi dodir obradi kasno pa dvostruki ne bi važio.
    const kad = e => e.timeStamp || performance.now();
    cv.onpointerdown = e => {
      if (pl) prelet(false); kamStani(); el.querySelector('#t3-info').classList.add('blijedi');
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      if (!tacke.size) dole = { x: e.clientX, y: e.clientY, t: kad(e) }; else dole = null;
      // miš: desno/srednje dugme ili Shift = pomjeranje (pan)
      tacke.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || e.shiftKey) });
      if (e.pointerType === 'mouse') cv.classList.add('vuce');
      drziPocni();
      // dvostruki dodir/klik: priđi tom mjestu (cijelo područje vraća dugme ⟲ ili R)
      if (tacke.size === 1 && !prof.on && !mj.on && !pr.st.fp) {
        const z = zadnjiDodir; zadnjiDodir = null;   // postavlja ga samo kratak dodir bez povlačenja (pointerup)
        if (z && !e.button && kad(e) - z.t < 350 && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 30) { ocitajZatvori(); dole = null; zumMeko(...uCv({ x: e.clientX, y: e.clientY }), 2.2); }
      } else zadnjiDodir = null;
    };
    cv.onpointermove = e => {
      const t = tacke.get(e.pointerId); if (!t) return;
      if (tacke.size === 1 && t.pan) { if (drzi) stavi(drzi, ...uCv({ x: e.clientX, y: e.clientY }), e.clientX - t.x, e.clientY - t.y); }
      else if (tacke.size === 1) { pr.st.yaw -= (e.clientX - t.x) * 0.008; pr.st.pitch += (e.clientY - t.y) * 0.006 * (pr.st.fp ? -1 : 1); }
      else {
        const [ia, ib] = [...tacke.keys()], a0 = { ...tacke.get(ia) }, b0 = { ...tacke.get(ib) };
        const nova = { x: e.clientX, y: e.clientY }, g = dvaPrsta(a0, b0, e.pointerId === ia ? nova : a0, e.pointerId === ib ? nova : b0);
        t.x = e.clientX; t.y = e.clientY;
        if (pr.st.fp || !drzi) pr.st.yaw += g.ugao; else { zumOko(drzi, g.k, g.ugao); stavi(drzi, ...sredina(), g.dx, g.dy); }
      }
      t.x = e.clientX; t.y = e.clientY;
      ogranici(); crtajUskoro();
    };
    cv.onpointerup = cv.onpointercancel = e => {
      tacke.delete(e.pointerId); if (!tacke.size) cv.classList.remove('vuce');
      drziPocni();
      if (e.type === 'pointerup' && dole && !tacke.size && (prof.on || mj.on) && kad(e) - dole.t < 600 && Math.hypot(e.clientX - dole.x, e.clientY - dole.y) < 8) {
        const r = cv.getBoundingClientRect(); if (mj.on) mjTacka(e.clientX - r.left, e.clientY - r.top); else profilTacka(e.clientX - r.left, e.clientY - r.top);
      }
      if (e.type === 'pointerup' && pr.st.fp && dole && !tacke.size && kad(e) - dole.t < 400 && Math.hypot(e.clientX - dole.x, e.clientY - dole.y) < 8) {
        const r = cv.getBoundingClientRect(), c = pr.naTeren(e.clientX - r.left, e.clientY - r.top);
        if (c) { pr.st.fp = { X: c[0], Z: c[1] }; fp.slijedi = false; crtajUskoro(); }
      }
      if (e.type === 'pointerup' && dole && !tacke.size && !prof.on && !mj.on && !pr.st.fp && kad(e) - dole.t < 350 && Math.hypot(e.clientX - dole.x, e.clientY - dole.y) < 8) {
        if (!e.button) zadnjiDodir = { t: kad(e), x: e.clientX, y: e.clientY };
        const r = cv.getBoundingClientRect(); ocitaj(e.clientX - r.left, e.clientY - r.top);
      }
      if (!tacke.size) dole = null;
    };
    // kotačić/touchpad: zum proporcionalan pomaku (touchpad šalje sitne korake, ctrl+kotačić = pinch)
    cv.onwheel = e => {
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      if (pr.st.fp) return;
      kamStani(); ciljNaTlo(); zumOko(uhvati(...uCv({ x: e.clientX, y: e.clientY })), Math.exp(-Math.max(-0.5, Math.min(0.5, dy * (e.ctrlKey ? 0.01 : 0.0015)))), 0); ogranici(); crtajUskoro();
    };
    // tastatura (računar): strelice okreću/naginju, WASD pomjera, +/− zum, R početni, N sjever, Esc zatvara
    const tipke = e => {
      if (!_otvoren || _otvoren.el !== el) return;
      const tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'SELECT' || tg.tagName === 'TEXTAREA')) return;
      const k = e.key, st = pr.st, kor = cv.clientHeight * 0.08;
      let ok = true;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (pl) prelet(false); else if (pr.st.fp) fpIskljuci(); else if (prof.on) profilIskljuci(); else if (mj.on) mjIskljuci(); else zatvori(); return; }
      else if (k === 'ArrowLeft') st.yaw += 0.12; else if (k === 'ArrowRight') st.yaw -= 0.12;
      else if (k === 'ArrowUp') st.pitch += 0.08; else if (k === 'ArrowDown') st.pitch -= 0.08;
      else if (st.fp && (k === 'w' || k === 'W' || k === 's' || k === 'S' || k === 'a' || k === 'A' || k === 'd' || k === 'D')) {
        const s2 = (k === 'w' || k === 'W' ? 1 : k === 's' || k === 'S' ? -1 : 0) * 15, b2 = (k === 'a' || k === 'A' ? -1 : k === 'd' || k === 'D' ? 1 : 0) * 15;
        st.fp = { X: st.fp.X - Math.sin(st.yaw) * s2 + Math.cos(st.yaw) * b2, Z: st.fp.Z - Math.cos(st.yaw) * s2 - Math.sin(st.yaw) * b2 }; fp.slijedi = false;
      }
      else if (st.fp && (k === '+' || k === '=' || k === '-' || k === '_')) { ok = false; }
      else if (k === '+' || k === '=' || k === '-' || k === '_') { ciljNaTlo(); zumOko(cilj(), k === '+' || k === '=' ? 1.18 : 0.85, 0); }
      else if (k === 'w' || k === 'W') pomjeri(0, kor); else if (k === 's' || k === 'S') pomjeri(0, -kor);
      else if (k === 'a' || k === 'A') pomjeri(kor, 0); else if (k === 'd' || k === 'D') pomjeri(-kor, 0);
      else if (k === 'r' || k === 'R' || k === '0') { if (st.fp) fpIskljuci(); else pocetni(); }
      else if (k === 'n' || k === 'N') st.yaw = 0;
      else ok = false;
      if (ok) { e.preventDefault(); ogranici(); crtajUskoro(); }
    };
    document.addEventListener('keydown', tipke, true);
    _otvoren.tipke = tipke; _otvoren.stop = () => prelet(false);

    // ── profil: dvije tačke dodirom na terenu → linija po terenu + grafikon ispod ──
    const prof = { on: false, a: null, b: null, ozn: [] };
    const profBtn = el.querySelector('#t3-profb'), profEl = el.querySelector('#t3-profil');
    const PROF_BOJA = '#f472b6';
    function profilOcisti() {
      prof.a = prof.b = null; profLin = null;
      prof.ozn.forEach(x => { x.o.remove(); const i = oznake.indexOf(x); if (i >= 0) oznake.splice(i, 1); }); prof.ozn = [];
      profEl.hidden = true; pr.postaviLinije(vidLinije()); crtajUskoro();
    }
    function profilIskljuci() { prof.on = false; profBtn.classList.remove('on'); profilOcisti(); info(''); }
    profBtn.onclick = () => {
      if (prof.on) { profilIskljuci(); return; }
      if (pl) prelet(false);
      if (mj.on) mjIskljuci();
      prof.on = true; profBtn.classList.add('on'); profilOcisti();
      const i = el.querySelector('#t3-info'); i.classList.remove('blijedi'); info('📈 Profil: dodirni početnu tačku na terenu');
    };
    function profilTacka(x, y) {
      const w = pr.naTeren(x, y); if (!w) { info('📈 Dodir nije na terenu — pokušaj ponovo'); return; }
      if (prof.b) profilOcisti();
      const [la, lo] = pr.uGeo(w[0], w[1]), vis = Math.round(visinaMreze(h, d.nx, d.ny, d, w[0], w[1]));
      const oz = napraviOznaku({ la, lo, oz: prof.a ? 'P2' : 'P1', boja: PROF_BOJA, opis: vis + ' m' }); oznake.unshift(oz); prof.ozn.push(oz);
      if (!prof.a) { prof.a = { w, la, lo }; info('📈 Dodirni krajnju tačku'); crtajUskoro(); return; }
      prof.b = { w, la, lo };
      profLin = { pts: [[prof.a.la, prof.a.lo], [la, lo]], boja: PROF_BOJA, fiksna: true };
      pr.postaviLinije(vidLinije()); info('📈 Dodir na teren = novi profil');
      profilPrikazi(profilLinije(h, d.nx, d.ny, d, prof.a.w, w)); crtajUskoro();
    }
    const fm = (v, dec = 0) => Number(v).toLocaleString('bs-BA', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    function profilPrikazi(P) {
      const W = 600, H = 120, pad = 4, raspon = Math.max(5, P.mx - P.mn), x = s => pad + (W - 2 * pad) * s / (P.L || 1), y = v => H - pad - (H - 2 * pad) * (v - P.mn) / raspon;
      const lin = P.pts.map((p, i) => (i ? 'L' : 'M') + x(p.s).toFixed(1) + ' ' + y(p.h).toFixed(1)).join(' ');
      const duz = P.L >= 1000 ? fm(P.L / 1000, 2) + ' km' : fm(P.L) + ' m';
      profEl.innerHTML = `<div class="t3-pf-hdr"><b>📈 Profil · ${duz}</b><button class="t3-pf-x" aria-label="Zatvori profil">✕</button></div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="t3-pf-svg"><path d="${lin} L${x(P.L)} ${H} L${x(0)} ${H} Z" fill="rgba(244,114,182,.22)"/><path d="${lin}" fill="none" stroke="${PROF_BOJA}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
        <div class="t3-pf-st"><span>▲ ${fm(P.up)} m</span><span>▼ ${fm(P.dn)} m</span><span>${fm(P.mn)}–${fm(P.mx)} m n.v.</span><span>maks. nagib ${fm(P.maxNag)} %</span><span>prosj. ${fm(P.srNag, 1)} %</span></div>`;
      profEl.hidden = false;
      profEl.querySelector('.t3-pf-x').onclick = () => profilOcisti();
    }

    // ── mjerenje: tačke dodirom na terenu → udaljenost (po terenu i horizontalno) ili površina (ravna i stvarna) ──
    const mj = { on: false, nacin: 'dist', pts: [], ozn: [] };
    const mjBtn = el.querySelector('#t3-mjb'), mjEl = el.querySelector('#t3-mjer'), MJ_BOJA = '#fbbf24';
    const mjSvijet = () => mj.pts.map(q => q.w);
    function mjOcisti() {
      mj.pts = []; mjLin = null;
      mj.ozn.forEach(x => { x.o.remove(); const i = oznake.indexOf(x); if (i >= 0) oznake.splice(i, 1); }); mj.ozn = [];
      pr.postaviLinije(vidLinije());
    }
    function mjIskljuci() { mj.on = false; mjBtn.classList.remove('on'); mjOcisti(); mjEl.hidden = true; mjEl.innerHTML = ''; info(''); crtajUskoro(); }
    function mjPlati() {
      const w = mjSvijet(), pov = mj.nacin === 'pov';
      mjLin = w.length > 1 ? { pts: mj.pts.map(q => [q.la, q.lo]).concat(pov && w.length > 2 ? [[mj.pts[0].la, mj.pts[0].lo]] : []), boja: MJ_BOJA, fiksna: true } : null;
      pr.postaviLinije(vidLinije());
      let glavno = '—', pod = '';
      if (!pov) {
        if (w.length >= 2) {
          const r = mjeriUdaljenost(h, d.nx, d.ny, d, w), f = v => v >= 1000 ? fm(v / 1000, 2) + ' km' : fm(v) + ' m';
          glavno = f(r.teren) + ' <small>po terenu</small>';
          pod = `<span>horizontalno ${f(r.horiz)}</span><span>▲ ${fm(r.up)} m</span><span>▼ ${fm(r.dn)} m</span><span>Δ ${r.dh >= 0 ? '+' : ''}${fm(r.dh)} m</span><span>nagib ${fm(r.nag, 1)} %</span>`;
        } else pod = '<span>dodirni prvu i sljedeće tačke na terenu</span>';
      } else {
        if (w.length >= 3) {
          const r = mjeriPovrsinu(h, d.nx, d.ny, d, w), ha = m2 => m2 >= 1000 ? fm(m2 / 1e4, 2) + ' ha' : fm(m2) + ' m²';
          glavno = ha(r.teren) + ' <small>po terenu</small>';
          pod = `<span>ravna ${ha(r.ravna)}${r.ravna ? ' (' + (r.teren / r.ravna >= 1 ? '+' : '') + fm((r.teren / r.ravna - 1) * 100, 1) + ' %)' : ''}</span><span>obim ${fm(r.obimTeren)} m</span><span>prosj. nagib ${fm(r.nag, 1)} %</span>`;
        } else pod = '<span>treba najmanje 3 tačke</span>';
      }
      el.querySelectorAll('#t3-mjer [data-mn]').forEach(b => b.classList.toggle('on', b.dataset.mn === mj.nacin));
      el.querySelector('#t3-mj-v').innerHTML = glavno; el.querySelector('#t3-mj-p').innerHTML = pod;
      crtajUskoro();
    }
    function mjPrikaziPanel() {
      mjEl.innerHTML = `<div class="t3-pf-hdr"><b>📏 Mjerenje · ${mj.pts.length} ${mj.pts.length === 1 ? 'tačka' : 'tačaka'}</b><button class="t3-pf-x" aria-label="Zatvori mjerenje">✕</button></div>
        <div class="t3-red t3-mj-n"><button data-mn="dist">📏 Udaljenost</button><button data-mn="pov">◻ Površina</button></div>
        <div class="t3-mj-v" id="t3-mj-v">—</div><div class="t3-pf-st" id="t3-mj-p"></div>
        <div class="t3-red"><button data-mj="undo">↶ Poništi tačku</button><button data-mj="clear">🗑 Očisti</button></div>`;
      mjEl.hidden = false;
      mjEl.querySelector('.t3-pf-x').onclick = mjIskljuci;
      mjEl.querySelectorAll('[data-mn]').forEach(b => b.onclick = () => { mj.nacin = b.dataset.mn; mjPrikaziPanel(); mjPlati(); });
      mjEl.querySelector('[data-mj="undo"]').onclick = () => { const q = mj.pts.pop(), z = mj.ozn.pop(); if (z) { z.o.remove(); const i = oznake.indexOf(z); if (i >= 0) oznake.splice(i, 1); } mjPrikaziPanel(); mjPlati(); };
      mjEl.querySelector('[data-mj="clear"]').onclick = () => { mjOcisti(); mjPrikaziPanel(); mjPlati(); };
    }
    mjBtn.onclick = () => {
      if (mj.on) { mjIskljuci(); return; }
      if (pl) prelet(false); if (prof.on) profilIskljuci();
      mj.on = true; mjBtn.classList.add('on'); mjOcisti(); mjPrikaziPanel(); mjPlati();
      el.querySelector('#t3-info').classList.remove('blijedi'); info('📏 Mjerenje: dodiruj tačke na terenu');
    };
    function mjTacka(x, y) {
      const w = pr.naTeren(x, y); if (!w) { info('📏 Dodir nije na terenu — pokušaj ponovo'); return; }
      const [la, lo] = pr.uGeo(w[0], w[1]);
      mj.pts.push({ w, la, lo });
      const oz = napraviOznaku({ la, lo, oz: String(mj.pts.length), boja: MJ_BOJA, opis: Math.round(visinaMreze(h, d.nx, d.ny, d, w[0], w[1])) + ' m' }); oznake.unshift(oz); mj.ozn.push(oz);
      mjPrikaziPanel(); mjPlati();
    }

    // ── prelet: kamera ide iza tačke koja putuje duž trase / linije / granice ──
    let pl = null;
    const plBtn = el.querySelector('#t3-pl'), recBtn = el.querySelector('#t3-rec'), plBrz = el.querySelector('#t3-plb');
    plBrz.value = String(S.brzina || 1); plBrz.onchange = () => { S.brzina = +plBrz.value; sacuvaj(); };
    // putanja preleta: zadana, inače najduža linija (bez grupa i tankih), inače granica poligona
    function putanjaPreleta() {
      if (opc.prelet && opc.prelet.length > 1) return opc.prelet;
      let best = null, bl = 0;
      for (const l of opc.linije || []) {
        if (l.grupa || l.tanka || !l.pts || l.pts.length < 2) continue;
        let s2 = 0; for (let i = 1; i < l.pts.length; i++) s2 += Math.hypot((l.pts[i][0] - l.pts[i - 1][0]) * bb.my, (l.pts[i][1] - l.pts[i - 1][1]) * bb.mx);
        if (s2 > bl) { bl = s2; best = l.pts; }
      }
      return best || (opc.bezPoligona ? null : ring0);
    }
    const plPut = putanjaPreleta();
    if (!plPut) el.querySelector('#t3-prelet').previousElementSibling.hidden = el.querySelector('#t3-prelet').hidden = true;
    // video samo u pregledniku (web/PWA): u APK-u nema smislenog spremanja .webm, a WebView MediaRecorder nije pouzdan
    const jeApk = typeof root.AndroidDownload !== 'undefined' || typeof root.AndroidShare !== 'undefined';
    const imaVideo = !jeApk && typeof root.MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
    recBtn.hidden = !imaVideo || !plPut;
    function prelet(start, snimaj) {
      if (start && pr.st.fp) fpIskljuci();
      if (!start) {
        if (!pl) return;
        cancelAnimationFrame(pl.raf);
        const t = pr.st.cilj, b = pr.tgt(); if (t) { pr.st.px = t[0] - b[0]; pr.st.py = t[1] - b[1]; pr.st.pz = t[2] - b[2]; } pr.st.cilj = null;
        const rec = pl.rec; pl = null;
        plBtn.textContent = '▶ Prelet'; recBtn.textContent = '⏺ Snimi video'; plBtn.classList.remove('on'); recBtn.classList.remove('on');
        if (rec) rec.stop();
        crtajUskoro(); return;
      }
      if (pl) prelet(false);
      if (prof.on) profilIskljuci(); if (mj.on) mjIskljuci();
      // putanja u svijetu, zgusnuta na ~pola ćelije, kumulativna dužina
      const xz = plPut.map(([la, lo]) => pr.uSvijet(la, lo)), P = [], S2 = [0];
      for (let i = 0; i < xz.length - 1; i++) {
        const a = xz[i], b = xz[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (Math.min(d.dx, d.dy) / 2)));
        for (let j = 0; j < k; j++) P.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
      }
      P.push(xz[xz.length - 1]);
      for (let i = 1; i < P.length; i++) S2.push(S2[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const L = S2[S2.length - 1]; if (!(L > 1)) return;
      const tacka = s => { s = Math.max(0, Math.min(L, s)); let lo = 0, hi = S2.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S2[m] <= s) lo = m; else hi = m; } const k = (s - S2[lo]) / ((S2[hi] - S2[lo]) || 1); return [P[lo][0] + (P[hi][0] - P[lo][0]) * k, P[lo][1] + (P[hi][1] - P[lo][1]) * k]; };
      const yv = (X, Z) => (visinaMreze(h, d.nx, d.ny, d, X, Z) - pr.st.mn) * pr.st.z;
      const T = Math.min(75, Math.max(12, 8 + L / 120)) / (S.brzina || 1) * 1000, uzmi = Math.max(30, pr.skala() * 0.03);
      pr.st.dist = Math.max(300, pr.skala() * 0.38); pr.st.pitch = 0.58; // ptičja perspektiva: dovoljno visoko da se vidi okolina trase
      pl = { t0: performance.now(), raf: 0, rec: null };
      plBtn.textContent = '■ Zaustavi'; plBtn.classList.add('on');
      let yaw = null;
      if (snimaj) pl.rec = snimanje();
      const korak = now => {
        if (!pl) return;
        const f = Math.min(1, (now - pl.t0) / T), sPos = L * (f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f)) * 0.98 + L * 0.01; // blagi start i kraj
        const a = tacka(sPos), b = tacka(sPos + uzmi), vx = b[0] - a[0], vz = b[1] - a[1];
        const cilj = Math.atan2(-vx, -vz);
        if (yaw === null) yaw = cilj; else { let df = cilj - yaw; while (df > Math.PI) df -= 2 * Math.PI; while (df < -Math.PI) df += 2 * Math.PI; yaw += df * 0.06; }
        pr.st.yaw = yaw; pr.st.cilj = [a[0], yv(a[0], a[1]), a[1]];
        pr.crtaj(); osvjeziKompas();
        if (pl.rec) pl.rec.okvir();
        if (f >= 1) { prelet(false); return; }
        pl.raf = requestAnimationFrame(korak);
      };
      pl.raf = requestAnimationFrame(korak);
    }
    plBtn.onclick = () => prelet(!pl);
    recBtn.onclick = () => { if (pl && pl.rec) { prelet(false); return; } prelet(true, true); if (pl && pl.rec) { recBtn.textContent = '■ Završi snimak'; recBtn.classList.add('on'); } };
    // snimanje: svaki okvir preleta se kopira na 2D canvas (nebo + teren + oznake + naslov) → captureStream → MediaRecorder (.webm)
    function snimanje() {
      try {
        const sk = Math.min(1, 1920 / cv.width), o = document.createElement('canvas');
        o.width = Math.round(cv.width * sk) & ~1; o.height = Math.round(cv.height * sk) & ~1;
        const g = o.getContext('2d'), str = o.captureStream(30);
        const tip = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
        const mr = new MediaRecorder(str, tip ? { mimeType: tip, videoBitsPerSecond: 8e6 } : {}), dijelovi = [];
        mr.ondataavailable = e => { if (e.data && e.data.size) dijelovi.push(e.data); };
        mr.onstop = () => {
          str.getTracks().forEach(t => t.stop());
          if (!dijelovi.length) { showToast('⚠ Video nije snimljen'); return; }
          const blob = new Blob(dijelovi, { type: 'video/webm' }), ime = ('3D_prelet_' + (naziv || 'teren')).replace(/[^\w\-čćžšđČĆŽŠĐ]+/g, '_').slice(0, 60) + '.webm';
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ime; document.body.appendChild(a); a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
          showToast('🎬 Video sačuvan: ' + ime + ' (' + fm(blob.size / 1048576, 1) + ' MB)');
        };
        mr.start(500);
        const dpr = cv.width / (cv.clientWidth || 1);
        return {
          stop: () => { try { mr.stop(); } catch (e) {} },
          okvir: () => {
            const nb = neboStanje(); nacrtajNebo(g, o.width, o.height, nb.hy, nb.sun); g.drawImage(cv, 0, 0, o.width, o.height);
            // oznake (HTML) se ne vide u canvasu — nacrtaj ih kao pilule
            g.font = `800 ${Math.round(13 * dpr * sk)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            oznake.forEach(({ t, o: e }) => {
              if (e.hidden) return; const p = pr.naEkran(t.la, t.lo, 0); if (!p) return;
              const X = p[0] * dpr * sk, Y = p[1] * dpr * sk - 22 * dpr * sk, tw = g.measureText(t.oz || '').width + 14 * dpr * sk, th = 20 * dpr * sk;
              g.fillStyle = '#fff'; g.fillRect(X - 1, Y + th / 2, 2, 22 * dpr * sk - th / 2);
              g.beginPath(); g.roundRect ? g.roundRect(X - tw / 2, Y - th / 2, tw, th, th / 2) : g.rect(X - tw / 2, Y - th / 2, tw, th);
              g.fillStyle = t.boja || '#f97316'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
              g.fillStyle = '#0b1220'; g.fillText(t.oz || '', X, Y + 1);
            });
            g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,255,255,.88)';
            g.font = `600 ${Math.round(o.width / 40)}px system-ui, sans-serif`; g.fillText(naziv || '3D teren', o.width * 0.025, o.height * 0.06);
          }
        };
      } catch (e) { showToast('⚠ Snimanje videa nije dostupno: ' + e.message); return null; }
    }

    kompas.onclick = () => { if (pr.st.fp) { pr.st.yaw = 0; crtajUskoro(); } else kamDo({ yaw: 0 }); };
    el.querySelector('#t3-reset').onclick = () => { if (pr.st.fp) { fpIskljuci(); return; } ocitajZatvori(); pocetni(); };
    _otvoren.onres = () => pr.uskoro(osvjeziKompas);
    root.addEventListener('resize', _otvoren.onres);
  }
  function zatvori() {
    if (!_otvoren) return;
    root.removeEventListener('resize', _otvoren.onres);
    if (_otvoren.tipke) document.removeEventListener('keydown', _otvoren.tipke, true);
    if (_otvoren.jaTimer) clearInterval(_otvoren.jaTimer);
    if (_otvoren.detProvjera) clearInterval(_otvoren.detProvjera);
    if (_otvoren.stop) try { _otvoren.stop(); } catch (e) {}
    try { const e = _otvoren.pr && _otvoren.pr.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) {}
    _otvoren.el.remove(); _otvoren = null;
    document.body.classList.remove('t3-otvoren');
    try { if (typeof _updFabVisibility === 'function') _updFabVisibility(); if (typeof _recBarSync === 'function') _recBarSync(); } catch (e) {}
  }

  // Prsten (lat, lng) iz Leaflet sloja / GeoJSON-a; najveći prsten kod MultiPolygon-a
  function prstenIz(gj) {
    const g = gj && (gj.geometry || gj); if (!g) return null;
    const lista = g.type === 'MultiPolygon' ? g.coordinates.map(p => p[0]) : g.type === 'Polygon' ? [g.coordinates[0]] : [];
    if (!lista.length) return null;
    const pov = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(a); };
    lista.sort((a, b) => pov(b) - pov(a));
    return lista[0].map(([lo, la]) => [la, lo]);
  }

  // ── Štampa 3D pogleda: list A4/A3 sa naslovom, datumom, legendom, sjeverom i napomenom ──
  // Perspektiva nema jedinstveno mjerilo, pa list to izričito piše umjesto da lažno tvrdi razmjeru.
  const T3_LIST = { A4L: [297, 210, 'A4 ↔'], A4P: [210, 297, 'A4 ↕'], A3L: [420, 297, 'A3 ↔'], A3P: [297, 420, 'A3 ↕'] };
  const T3_PX_MM = 6;
  const t3Datum = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + '. ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
  // Slaže cijeli list u canvas (px = 6 po mm). Čista funkcija nad 2D kontekstom, pa je testabilna.
  function t3SloziList(g, fmt, p) {
    const [wm, hm] = T3_LIST[fmt] || T3_LIST.A4L, k = T3_PX_MM, W = wm * k, H = hm * k, M = 8 * k;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const hdr = 14 * k, ftr = 20 * k, bx = M, by = M + hdr, bw = W - 2 * M, bh = H - 2 * M - hdr - ftr;
    g.fillStyle = '#0f172a'; g.textBaseline = 'alphabetic';
    g.font = `700 ${Math.round(7 * k)}px system-ui, sans-serif`; g.textAlign = 'left';
    g.fillText(String(p.naziv).slice(0, 70), M, M + 8 * k);
    g.font = `400 ${Math.round(3.4 * k)}px system-ui, sans-serif`; g.fillStyle = '#475569';
    g.fillText('3D prikaz terena', M, M + 13 * k);
    g.textAlign = 'right'; g.fillText(p.datum, W - M, M + 8 * k);
    g.fillText(p.visina || '', W - M, M + 13 * k); g.textAlign = 'left';
    g.fillStyle = '#e2e8f0'; g.fillRect(bx, by, bw, bh);
    const si = p.slika, sw = si.width || 1, sh = si.height || 1, sc = Math.min(bw / sw, bh / sh), dw = sw * sc, dh = sh * sc;
    const dx = bx + (bw - dw) / 2, dy = by + (bh - dh) / 2;
    g.drawImage(si, dx, dy, dw, dh);
    g.strokeStyle = '#334155'; g.lineWidth = 0.4 * k; g.strokeRect(dx, dy, dw, dh);
    // sjever: strelica u uglu slike, zarotirana kao kompas na ekranu
    const r = 7 * k, cx = dx + dw - r - 3 * k, cy = dy + r + 3 * k;
    g.save(); g.translate(cx, cy); g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.rotate(p.sjever || 0); g.fillStyle = '#dc2626'; g.beginPath(); g.moveTo(0, -r * .8); g.lineTo(r * .36, r * .15); g.lineTo(-r * .36, r * .15); g.closePath(); g.fill();
    g.fillStyle = '#0f172a'; g.font = `700 ${Math.round(3.6 * k)}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText('N', 0, -r * .9 - 0.5 * k); g.restore(); g.textAlign = 'left';
    // podnožje: legenda lijevo, napomena desno
    const fy = H - M - ftr + 4 * k; g.font = `500 ${Math.round(3.2 * k)}px system-ui, sans-serif`;
    let lx = M;
    if (p.leg && p.leg.vrsta === 'nagib') {
      g.fillStyle = '#0f172a'; g.fillText('Nagib:', lx, fy + 3 * k); lx += 16 * k;
      p.leg.stavke.forEach(([t, c]) => { g.fillStyle = c; g.fillRect(lx, fy, 4 * k, 4 * k); g.fillStyle = '#0f172a'; g.fillText(t, lx + 5.5 * k, fy + 3.2 * k); lx += 5.5 * k + g.measureText(t).width + 4 * k; });
    } else if (p.leg && p.leg.vrsta === 'visina') {
      const gr = g.createLinearGradient(lx, 0, lx + 40 * k, 0);
      [['#2f7d3a', 0], ['#7fb24a', .3], ['#d9c75a', .55], ['#a07a4f', .78], ['#f4f4f0', 1]].forEach(([c, o]) => gr.addColorStop(o, c));
      g.fillStyle = '#0f172a'; g.fillText('Visina:', lx, fy + 3 * k); lx += 17 * k;
      g.fillStyle = gr; g.fillRect(lx, fy, 40 * k, 4 * k); g.strokeStyle = '#64748b'; g.lineWidth = 0.3 * k; g.strokeRect(lx, fy, 40 * k, 4 * k);
      g.fillStyle = '#0f172a'; g.fillText(p.leg.mn + ' – ' + p.leg.mx + ' m', lx + 43 * k, fy + 3.2 * k);
    }
    g.fillStyle = '#475569'; g.font = `400 ${Math.round(2.9 * k)}px system-ui, sans-serif`; g.textAlign = 'right';
    g.fillText('Perspektivni prikaz — nije u razmjeri' + (p.z && p.z !== 1 ? ' · vertikalno uvećanje ' + String(p.z).replace('.', ',') + '×' : ''), W - M, fy + 3 * k);
    g.fillText('Dendro Map · ŠPD Unsko-sanske šume', W - M, fy + 8 * k); g.textAlign = 'left';
    return { W, H };
  }
  const Teren3DStampa = {
    LISTOVI: T3_LIST, sloziList: t3SloziList,
    otvori(p) {
      const stari = document.getElementById('t3-stp-ov'); if (stari) stari.remove();
      const por = p.slika.width >= p.slika.height; let fmt = por ? 'A4L' : 'A4P';
      const ov = document.createElement('div'); ov.id = 't3-stp-ov';
      ov.innerHTML = `<div class="t3s-bar"><b>🖨 Štampa 3D pogleda</b><span class="t3s-chips" id="t3s-f">${Object.keys(T3_LIST).map(f => `<button data-f="${f}">${T3_LIST[f][2]}</button>`).join('')}</span></div>
        <div class="t3s-pregled"><img id="t3s-img" alt="Pregled lista za štampu"></div>
        <div class="t3s-akc"><button id="t3s-zat">Zatvori</button><button id="t3s-png">📤 Sačuvaj sliku</button><button id="t3s-st" class="gl">🖨 Štampaj / PDF</button></div>`;
      document.body.appendChild(ov);
      const zatvori = () => { ov.remove(); document.body.classList.remove('t3-stp-on'); const c = document.getElementById('t3-stp-css'); if (c) c.remove(); };
      let cnv = null;
      const crtaj = () => {
        cnv = document.createElement('canvas'); const [wm, hm] = T3_LIST[fmt]; cnv.width = wm * T3_PX_MM; cnv.height = hm * T3_PX_MM;
        t3SloziList(cnv.getContext('2d'), fmt, Object.assign({ datum: t3Datum() }, p));
        const im = ov.querySelector('#t3s-img'); im.src = cnv.toDataURL('image/jpeg', 0.92);
        im.style.aspectRatio = wm + ' / ' + hm; im.dataset.w = wm; im.dataset.h = hm;
        ov.querySelectorAll('#t3s-f button').forEach(b => b.classList.toggle('on', b.dataset.f === fmt));
      };
      ov.querySelector('#t3s-f').onclick = e => { const b = e.target.closest('button[data-f]'); if (b) { fmt = b.dataset.f; crtaj(); } };
      ov.querySelector('#t3s-zat').onclick = zatvori;
      ov.querySelector('#t3s-png').onclick = () => {
        if (!cnv) return;
        cnv.toBlob(b => { if (!b) { showToast('⚠ Slika nije napravljena'); return; }
          const ime = ('3D_list_' + p.naziv).replace(/[^\w\-čćžšđČĆŽŠĐ]+/g, '_').slice(0, 60) + '_' + fmt + '.png';
          if (typeof _izvozFajl === 'function') _izvozFajl(ime, b, 'image/png', '3D teren'); }, 'image/png');
      };
      ov.querySelector('#t3s-st').onclick = () => {
        const [wm, hm] = T3_LIST[fmt];
        let c = document.getElementById('t3-stp-css'); if (!c) { c = document.createElement('style'); c.id = 't3-stp-css'; document.head.appendChild(c); }
        // list je već nacrtan sa marginama unutar slike, pa je @page bez margine; visina -0,5 mm da ne pređe na drugu stranicu
        c.textContent = `@page { size: ${wm}mm ${hm}mm; margin: 0; } @media print { #t3-stp-ov #t3s-img { width:${wm}mm !important; height:${hm - 0.5}mm !important; aspect-ratio:auto !important; } }`;
        document.body.classList.add('t3-stp-on');
        const ime = String(p.naziv).replace(/[\\/:*?"<>|]+/g, '-');
        try {
          if (root.AndroidPrint && typeof root.AndroidPrint.print === 'function') root.AndroidPrint.print(ime, fmt);
          else root.print();
        } catch (e) { showToast('⚠ Štampanje nije uspjelo: ' + (e && e.message || e)); }
      };
      root.addEventListener('afterprint', () => document.body.classList.remove('t3-stp-on'), { once: true });
      crtaj();
    }
  };
  root.Teren3DStampa = Teren3DStampa;

  root.USFTeren3D = { terPlocica, t3SloziList, otvori, zatvori, prstenIz, bbox, dimMreze, uPoligonu, popuniRupe, nagibi, nagibiZajednicki, normale, bojaVisine, bojaNagiba, boje, indeksi,
    mul, perspektiva, lookAt, linijaGeom, _prikaz: () => _otvoren && _otvoren.pr, dvaPrsta, okoTacke, pomakCilja, inv4, smjerSunca, sjene, profilLinije, ESRI_URL, jeRacunar, preklapa, rubIndeksi, ugaoSjevera, udioUnutra, visinaMreze, traka, intervalIzohipsi, merkator, zoomTeksture, uvMreze, fs, ambijentalno, bojaRealno, glatkiReljef, horizontNebo, sunceNaEkranu, mjeriUdaljenost, mjeriPovrsinu, stranaPadine, udaljenostKadra, stepenDva, sljedecaKvaliteta, bilinearno, terPiksel };
})(typeof window !== 'undefined' ? window : globalThis);
