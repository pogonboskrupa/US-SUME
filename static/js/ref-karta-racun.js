/* Referentna karta (v7.2.5): račun poravnanja papira na kartu. Čist račun, bez DOM-a i karte.
   Tačka: x,y = piksel slike; X,Y = mjesto na karti u Mercator pikselima zuma 20. H je 3×3 (piksel → karta).
   Greška se računa iz odstupanja i broja PREKOBROJNIH tačaka: tri tačke uvijek legnu tačno, pa greška tada
   nije nula nego nepoznata. */
(function (root) {
  'use strict';
  const Z = 20, R = 256 * 2 ** Z;
  const uSvijet = (la, lo) => { const s = Math.sin(la * Math.PI / 180); return [R * (lo / 360 + .5), R * (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI))]; };
  const izSvijeta = (X, Y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * Y / R))) * 180 / Math.PI, (X / R - .5) * 360];
  const mPoPx = la => 40075016.686 * Math.cos(la * Math.PI / 180) / R;   // metara po Mercator pikselu

  function rijesi(A, b) {
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-9) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  // Najmanji kvadrati nad redovima [koeficijenti…, vrijednost]
  function kvadrati(redovi, n) {
    const A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
    for (const r of redovi) for (let i = 0; i < n; i++) { b[i] += r[i] * r[n]; for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; }
    return rijesi(A, b);
  }
  const mul = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
  const primijeni = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w, w]; };
  function inverz(H) {
    const [a, b, c, d, e, f, g, h, i] = H, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
    if (!D || !isFinite(D)) return null;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D);
  }
  // Pomak u težište i jedinični raspon: bez toga se u velikim koordinatama izgubi preciznost.
  function norma(t, x, y) {
    const n = t.length, cx = t.reduce((s, p) => s + p[x], 0) / n, cy = t.reduce((s, p) => s + p[y], 0) / n;
    const k = Math.sqrt(t.reduce((s, p) => s + (p[x] - cx) ** 2 + (p[y] - cy) ** 2, 0) / n / 2) || 1;
    return { cx, cy, k };
  }
  function uklopi(t, tip) {
    if (t.length < { slicna: 2, afina: 3, persp: 4 }[tip]) return null;
    const a = norma(t, 'x', 'y'), b = norma(t, 'X', 'Y');
    const T = t.map(p => [(p.x - a.cx) / a.k, (p.y - a.cy) / a.k, (p.X - b.cx) / b.k, (p.Y - b.cy) / b.k]);
    let N;
    if (tip === 'slicna') {
      const r = kvadrati(T.flatMap(([x, y, X, Y]) => [[x, -y, 1, 0, X], [y, x, 0, 1, Y]]), 4);
      N = r && [r[0], -r[1], r[2], r[1], r[0], r[3], 0, 0, 1];
    } else if (tip === 'afina') {
      const u = kvadrati(T.map(([x, y, X]) => [x, y, 1, X]), 3), v = u && kvadrati(T.map(([x, y, , Y]) => [x, y, 1, Y]), 3);
      N = v && [...u, ...v, 0, 0, 1];
    } else {
      const r = kvadrati(T.flatMap(([x, y, X, Y]) => [[x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]]), 8);
      N = r && [...r, 1];
    }
    if (!N || N.some(v => !isFinite(v))) return null;
    return mul([b.k, 0, b.cx, 0, b.k, b.cy, 0, 0, 1], mul(N, [1 / a.k, 0, -a.cx / a.k, 0, 1 / a.k, -a.cy / a.k, 0, 0, 1]));
  }
  // Slika se ne smije prevrnuti, sabiti u crtu ni „prelomiti” preko horizonta.
  function zdrava(H, w, h) {
    if (!H) return false;
    let min = Infinity, max = 0;
    for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]]) {
      const q = primijeni(H, x, y); if (!(q[2] > 0)) return false;
      const e = 1, u = primijeni(H, x + e, y), v = primijeni(H, x, y + e), ax = u[0] - q[0], ay = u[1] - q[1], bx = v[0] - q[0], by = v[1] - q[1];
      if (ax * by - ay * bx <= 0) return false;
      for (const d of [Math.hypot(ax, ay), Math.hypot(bx, by)]) { min = Math.min(min, d); max = Math.max(max, d); }
    }
    return max / min < 3;
  }
  const odst = (H, p) => { const q = primijeni(H, p.x, p.y); return Math.hypot(q[0] - p.X, q[1] - p.Y); };
  const PAR = { slicna: 4, afina: 6, persp: 8 };
  function sigma(H, t, tip) { const v = 2 * t.length - PAR[tip]; return v > 0 ? Math.sqrt(2 * t.reduce((s, p) => s + odst(H, p) ** 2, 0) / v) : null; }

  // Koja tačka, kad se izostavi, najviše smiri ostale; m = koliko je sama daleko od njih
  function bezJedne(t, tip, m) {
    let naj = null;
    t.forEach((p, i) => {
      const o = t.filter((_, j) => j !== i), H = uklopi(o, tip), si = H && sigma(H, o, tip);
      if (H && si != null && (!naj || si < naj.si)) naj = { i, si, m: odst(H, p) * m };
    });
    return naj;
  }

  /* t: tačke; baza {X,Y,k}: gdje slika stoji dok tačaka nema (gornji lijevi ugao i razmjera).
     → { H, tip, greska (m ili null), najgora: {i, m} | null } */
  function izracunaj(t, baza, w, h, m) {
    const n = t.length, B = [baza.k, 0, baza.X, 0, baza.k, baza.Y, 0, 0, 1];
    if (!n) return { H: B, tip: 'baza', greska: null, najgora: null };
    if (n === 1) return { H: [baza.k, 0, t[0].X - baza.k * t[0].x, 0, baza.k, t[0].Y - baza.k * t[0].y, 0, 0, 1], tip: 'pomak', greska: null, najgora: null };
    const probaj = tip => { const H = uklopi(t, tip); return H && (tip === 'slicna' || zdrava(H, w, h)) ? H : null; };
    let tip = 'slicna', H = uklopi(t, 'slicna');
    if (!H) return { H: B, tip: 'baza', greska: null, najgora: null };
    let s = sigma(H, t, 'slicna'); if (n < 3) s = null;
    const A = n >= 3 && probaj('afina');
    if (A) {
      H = A; tip = 'afina'; s = sigma(A, t, 'afina');
      const P = n >= 4 && probaj('persp');
      /* Perspektiva i „jedna tačka je loša” imaju isto slobodnih brojeva, pa pobjeđuje ono što bolje objašnjava
         ostale tačke. Bez tog poređenja perspektiva proguta lošu tačku i javi da je karta tačna. */
      if (P) { const sp = sigma(P, t, 'persp'); if (n === 4 ? s * m > 8 : sp < s * .7 && !(bezJedne(t, 'afina', m)?.si < sp)) { H = P; tip = 'persp'; s = sp; } }
    }
    let najgora = null;
    if (s != null && n >= { slicna: 4, afina: 5, persp: 6 }[tip]) {
      const naj = bezJedne(t, tip, m);
      if (naj && naj.si < s * .6 && naj.m > 10) najgora = { i: naj.i, m: naj.m };
    }
    return { H, tip, greska: s == null ? null : s * m, najgora };
  }

  // Uglovi granice: tačke gdje linija stvarno skreće (za hvatanje pri poravnanju)
  function uglovi(prsten, m, prag) {
    const P = prsten.map(p => uSvijet(p[0], p[1])); if (P.length > 2 && Math.hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < .01) P.pop();
    const n = P.length, d = (prag || 25) / m, out = [];
    if (n < 3) return [];
    const hod = (i, k) => { let s = 0, a = P[i], j = i; for (let c = 0; c < n; c++) { j = (j + k + n) % n; const b = P[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s + l >= d) { const f = (d - s) / l; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } s += l; a = b; } return a; };
    P.forEach((p, i) => { const a = hod(i, -1), b = hod(i, 1), u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]); let s = Math.abs(v - u); if (s > Math.PI) s = 2 * Math.PI - s; if (s > .5) out.push({ X: p[0], Y: p[1], s }); });
    return out.filter(a => !out.some(b => b !== a && (b.s > a.s || b.s === a.s && out.indexOf(b) < out.indexOf(a)) && Math.hypot(a.X - b.X, a.Y - b.Y) < d));
  }
  const api = { Z, uSvijet, izSvijeta, mPoPx, primijeni, inverz, mul, uklopi, izracunaj, uglovi };
  root.RefKartaRacun = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
