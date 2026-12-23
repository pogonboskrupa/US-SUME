/* Explorer: pravi 3D teren (v6.5.9). Umjesto naginjanja ravne Leaflet karte crta mrežu visina iz sačuvanog DEM-a,
 * sa kartom prevučenom preko brda. Leaflet za to vrijeme miruje. Isti interfejs kao camera() u explorer-navigation.js,
 * koja ostaje rezerva kad nema visina ili WebGL-a.
 * Koordinate: metri od početka sesije (x istok, z jug), visina h u metrima; konformno, pa su pločice karte tačno linearne. */
(function (root) {
'use strict';
const RAD = Math.PI / 180, R = 6378137, OBIM = 2 * Math.PI * R, FOV = 50 * RAD, TF = Math.tan(FOV / 2);
const merX = lo => R * lo * RAD, merY = la => R * Math.log(Math.tan(Math.PI / 4 + la * RAD / 2));

// Osa mreže: gusto oko korisnika, prema horizontu sve rjeđe
function osa(korak, gusto, faktor, kraj) {
  const a = [0]; let k = korak;
  while (a[a.length - 1] < kraj) { if (a[a.length - 1] >= gusto) k *= faktor; a.push(a[a.length - 1] + k); }
  return new Float32Array(a.slice(1).reverse().map(v => -v).concat(a));
}
function indeks(A, v) { let lo = 0, hi = A.length - 2; if (v <= A[0]) return 0; if (v >= A[hi + 1]) return hi; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (A[m] <= v) lo = m; else hi = m - 1; } return lo; }
// Visina na mreži, po istim trouglovima koje crta grafički procesor (linija inače tone u brdo)
function visinaNa(A, H, x, z) {
  const n = A.length, i = indeks(A, x), j = indeks(A, z), tx = Math.min(1, Math.max(0, (x - A[i]) / (A[i + 1] - A[i]))), tz = Math.min(1, Math.max(0, (z - A[j]) / (A[j + 1] - A[j])));
  const a = H[j * n + i], b = H[j * n + i + 1], c = H[(j + 1) * n + i], d = H[(j + 1) * n + i + 1];
  return tx + tz <= 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
}
function nagibi(A, H) {
  const n = A.length, G = new Float32Array(n * n * 2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(n - 1, j + 1), k = (j * n + i) * 2;
    G[k] = (H[j * n + b] - H[j * n + a]) / (A[b] - A[a]); G[k + 1] = (H[d * n + i] - H[c * n + i]) / (A[d] - A[c]);
  }
  return G;
}
// Koliko kamera mora biti visoko (ugao) da je brdo iza korisnika ne zakloni
function ugaoBezBrda(el, dist, visina, x, z, sx, sz) {
  const y0 = visina(x, z); let e = el;
  for (let k = 0; k < 2; k++) {
    const hd = dist * Math.cos(e); let naj = el;
    for (let i = 1; i <= 12; i++) { const t = hd * i / 12; naj = Math.max(naj, Math.atan2(visina(x - sx * t, z - sz * t) + 6 + t * .04 - y0, t)); }
    e = Math.max(el, Math.min(78 * RAD, naj));
  }
  return e;
}

const VS = 'attribute vec2 aXZ;attribute float aH;attribute vec2 aG;uniform mat4 uM;uniform vec2 uT;uniform float uZ;uniform float uH0;varying vec2 vX;varying vec3 vN;varying float vH;'
  + 'void main(){vX=aXZ+uT;vH=aH;vN=vec3(-aG.x*uZ,1.0,-aG.y*uZ);gl_Position=uM*vec4(vX.x,(aH-uH0)*uZ,vX.y,1.0);}';
const FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'
  + 'varying vec2 vX;varying vec3 vN;varying float vH;uniform sampler2D uA;uniform sampler2D uB;uniform sampler2D uC;uniform vec4 uLA;uniform vec4 uLB;uniform vec4 uLC;uniform vec3 uCA;uniform vec3 uCB;uniform vec3 uCC;'
  + 'uniform vec2 uE;uniform float uKraj;uniform vec3 uMagla;uniform vec2 uHr;'
  + 'vec3 sloj(vec3 c,sampler2D t,vec4 l,vec3 w){vec2 q=abs(vX-w.xy);float f=1.0-smoothstep(w.z*0.8,w.z*0.97,max(q.x,q.y));vec4 s=texture2D(t,vX*l.xy+l.zw);return f>0.0?c*(1.0-s.a*f)+s.rgb*f:c;}'
  + 'void main(){vec3 n=normalize(vN);float v=clamp((vH-uHr.x)/max(uHr.y-uHr.x,1.0),0.0,1.0);'
  + 'vec3 c=mix(vec3(0.33,0.47,0.27),vec3(0.62,0.60,0.44),v);c=mix(c,vec3(0.50,0.44,0.36),smoothstep(0.25,0.7,1.0-n.y));'
  + 'c=sloj(c,uA,uLA,uCA);c=sloj(c,uB,uLB,uCB);c=sloj(c,uC,uLC,uCC);'
  // svjetlo sa sjeverozapada; ravno tlo zadržava boju karte
  + 'float l=max(dot(n,vec3(-0.5,0.62,-0.605)),0.0)/0.62;c*=clamp(mix(0.96,l,0.7),0.36,1.12);'
  + 'float d=length(vX-uE)/uKraj;c=mix(c,uMagla,clamp(d*d*d*1.15,0.0,1.0));gl_FragColor=vec4(c,1.0);}';
// Linija stalne širine u pikselima; kraj iza kamere se odsijeca na prednju ravan
const VSL = 'attribute vec3 aP;attribute vec3 aO;attribute vec3 aS;attribute vec3 aC;uniform mat4 uM;uniform vec2 uV;uniform float uD;uniform float uB;uniform float uZ;uniform float uH0;varying vec3 vC;'
  + 'vec4 t(vec3 p){return uM*vec4(p.x,(p.y-uH0)*uZ+1.2,p.z,1.0);}'
  + 'void main(){vC=aC;vec4 p=t(aP);vec4 o=t(aO);float n=2.0;if(p.w<n){if(o.w<=n){gl_Position=vec4(0.0,0.0,2.0,1.0);return;}p=mix(p,o,(n-p.w)/(o.w-p.w));}else if(o.w<n){o=mix(o,p,(n-o.w)/(p.w-o.w));}'
  + 'vec2 d=(o.xy/o.w-p.xy/p.w)*uV;float l=length(d);d=l>0.0001?d/l*aS.y:vec2(1.0,0.0);float w=(aS.z+uD)*0.5;vec2 k=vec2(-d.y,d.x)*aS.x*w-d*aS.y*w*0.5;p.xy+=k/uV*p.w;p.z-=uB*(4.0+0.02*p.w)/p.w;gl_Position=p;}';
const FSL = 'precision mediump float;varying vec3 vC;uniform vec4 uC;void main(){gl_FragColor=vec4(mix(vC,uC.rgb,uC.a),1.0);}';

const boja = (() => { const kes = {}; let g = null; return s => { if (kes[s]) return kes[s]; if (!g) g = document.createElement('canvas').getContext('2d'); g.fillStyle = '#ff7800'; try { g.fillStyle = s; } catch (e) {} const m = /^#(..)(..)(..)$/.exec(g.fillStyle), r = m ? m.slice(1).map(x => parseInt(x, 16) / 255) : (g.fillStyle.match(/[\d.]+/g) || [255, 120, 0]).slice(0, 3).map(x => x / 255); return kes[s] = r; }; })();

function create(map, hooks) {
  const kon = map.getContainer(), lite = () => { try { return !!hooks.lite(); } catch (e) { return false; } };
  let gl = null, cv = null, omot = null, oznake = null, prg = null, prl = null, U = {}, UL = {}, AT = {}, AL = {};
  let O = null, k = 1, mr = null, nivoi = [], aktivan = false, spreman = false, pada = 0, sif = 0;
  let nagib = 48, kut = 0, rev = 0, velicina = null, raf = 0, prosli = 0, prosjek = 16, q = 1, mirno = 0, cam = null, od = null, doo = null, t0 = 0, tr = 0, M = null, H0 = 0, sat = 0, cilj = null, hendleri = [], prst = null;
  const uS = (la, lo) => [(merX(lo) - O.x) * k, (O.y - merY(la)) * k];
  const vis = (x, z) => visinaNa(mr.A, mr.H, x - mr.x, z - mr.z);
  const uvec = () => hooks.vert?.() || 1.5;

  // ── Visine ────────────────────────────────────────────────────────────────
  async function visine(x0, z0, A) {
    const T = root.USFTeren3D, n = A.length, NB = 1700, kraj = A[n - 1];
    const pix = (Z, x, z) => { const s = 256 * 2 ** Z / OBIM; return [((x + x0) / k + O.x + OBIM / 2) * s - .5, (OBIM / 2 - O.y + (z + z0) / k) * s - .5]; };
    const plocice = async (Z, r) => { const a = pix(Z, -r, -r), b = pix(Z, r, r), m = new Map(), l = []; for (let y = Math.floor(a[1] / 256); y <= Math.floor((b[1] + 1) / 256); y++) for (let x = Math.floor(a[0] / 256); x <= Math.floor((b[0] + 1) / 256); x++) l.push([x, y]); await Promise.all(l.map(async ([x, y]) => { const t = await T.terPlocica(Z, x, y); if (t) m.set(x * 65536 + y, t); })); return m; };
    const [dal, bl] = await Promise.all([plocice(12, kraj), plocice(13, NB)]);
    if (!dal.size && !bl.size) return null;
    const uzmi = (m, Z, x, z) => { const [fx, fy] = pix(Z, x, z), X = Math.floor(fx), Y = Math.floor(fy), tx = fx - X, ty = fy - Y; const g = (a, b) => { const t = m.get(Math.floor(a / 256) * 65536 + Math.floor(b / 256)); return t ? t[(b & 255) * 256 + (a & 255)] : NaN; }; return (g(X, Y) * (1 - tx) + g(X + 1, Y) * tx) * (1 - ty) + (g(X, Y + 1) * (1 - tx) + g(X + 1, Y + 1) * tx) * ty; };
    const H = new Float32Array(n * n); let rupe = 0, bliz = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = A[i], z = A[j], r = Math.max(Math.abs(x), Math.abs(z)); let h = r < NB ? uzmi(bl, 13, x, z) : NaN;
      if (!(r < 1300 && h === h)) { const d = uzmi(dal, 12, x, z); if (h !== h) h = d; else if (d === d) { const f = (r - 1300) / 400; h = h * (1 - f) + d * f; } }
      if (h !== h) { rupe++; if (r < 600) bliz++; } H[j * n + i] = h;
    }
    if (bliz || !T.popuniRupe(H, n)) return null;   // bez visina oko korisnika nema smisla
    return { H, rupe };
  }
  async function mreza(x, z) {
    const s = ++sif, A = mr?.A || (lite() ? osa(36, 860, 1.17, 5000) : osa(25, 1200, 1.12, 7000)), x0 = Math.round(x / 100) * 100, z0 = Math.round(z / 100) * 100;
    const r = await visine(x0, z0, A); if (!r || s !== sif || !gl) return false;
    const n = A.length, G = nagibi(A, r.H); let mn = Infinity, mx = -Infinity; for (const v of r.H) { if (v < mn) mn = v; if (v > mx) mx = v; }
    if (!mr) {
      const xz = new Float32Array(n * n * 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { xz[(j * n + i) * 2] = A[i]; xz[(j * n + i) * 2 + 1] = A[j]; }
      mr = { A, b: { aXZ: bafer(xz) }, n: (n - 1) * (n - 1) * 6 }; mr.ix = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mr.ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, root.USFTeren3D.indeksi(n, n), gl.STATIC_DRAW);
      H0 = visinaNa(A, r.H, x - x0, z - z0);
    }
    Object.assign(mr, { H: r.H, x: x0, z: z0, mn, mx, rupe: r.rupe, kad: Date.now() });
    mr.b.aH = bafer(r.H, mr.b.aH); mr.b.aG = bafer(G, mr.b.aG);
    lin.sig = null; crtajUskoro(); return true;
  }
  const bafer = (d, b) => { b = b || gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };

  // ── Karta preko brda: tri nivoa, svaki u kružnoj teksturi (nova pločica zamijeni staru, bez ponovnog slaganja slike) ──
  let podl = [], podSig = '', red = [], uRadu = 0, plKes = new Map(), platno = null, prazna = null;
  function podloge() {
    let l = []; try { l = root.USFSlika.slojeviPodloge().filter(x => !(typeof DemSjena !== 'undefined' && x instanceof DemSjena)); } catch (e) {}
    const s = l.map(x => root.L.stamp(x) + ':' + (x.options.opacity ?? 1)).join(); if (s === podSig) return;
    podSig = s; podl = l.slice(-3); plKes.clear(); nivoi.forEach(n => n.k.fill('')); if (cam) nivoi.forEach(n => nivoPomjeri(n, true));
  }
  function napraviNivoe() {
    nivoi = (lite() ? [[12, 4], [14, 4], [16, 4]] : [[13, 4], [15, 4], [17, 8]]).map(([z, n]) => {
      const t = gl.createTexture(), v = n * 256; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, v, v, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, lite() ? 2 : 6);
      const str = OBIM / 2 ** z; return { z, n, t, str, m: str * k, k: new Array(n * n).fill(''), x: null, y: null, c: [0, 0], mip: false, ok: 0 };
    });
  }
  function nivoPomjeri(n, sve) {
    const px = (cilj[0] / k + O.x + OBIM / 2) / n.str, py = (OBIM / 2 - O.y + cilj[1] / k) / n.str, x = Math.round(px - n.n / 2), y = Math.round(py - n.n / 2);
    if (!sve && x === n.x && y === n.y) return; n.x = x; n.y = y; n.c = [cilj[0], cilj[1]];
    red = red.filter(r => r.n !== n); const nov = [];
    for (let j = 0; j < n.n; j++) for (let i = 0; i < n.n; i++) {
      const tx = x + i, ty = y + j, s = (((ty % n.n) + n.n) % n.n) * n.n + ((tx % n.n) + n.n) % n.n, kl = tx + '/' + ty; if (n.k[s] === kl) continue;
      n.k[s] = kl; slot(n, s, prazna); nov.push({ n, tx, ty, s, kl, p: n.z * 1e4 + Math.hypot(tx + .5 - px, ty + .5 - py) });
    }
    red = red.concat(nov).sort((a, b) => a.p - b.p); radi();
  }
  function slot(n, s, izv) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, n.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, izv !== prazna); const a = s % n.n * 256, b = Math.floor(s / n.n) * 256; if (izv === prazna) gl.texSubImage2D(gl.TEXTURE_2D, 0, a, b, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, prazna); else gl.texSubImage2D(gl.TEXTURE_2D, 0, a, b, gl.RGBA, gl.UNSIGNED_BYTE, izv); n.mip = true; }
  function sirova(l, z, x, y) {
    const kl = root.L.stamp(l) + '/' + z + '/' + x + '/' + y; let p = plKes.get(kl);
    if (!p) { p = Promise.resolve(root.USFSlika.plocica(l, x, y, z)).catch(() => null); plKes.set(kl, p); if (plKes.size > 24) { const pr = plKes.keys().next().value, st = plKes.get(pr); plKes.delete(pr); setTimeout(() => st.then(e => { try { if (e?.close) e.close(); else if (e?._blobUrl) URL.revokeObjectURL(e._blobUrl); } catch (g) {} }), 8000); } }
    return p;
  }
  async function plocica(z, x, y) {
    const d = [];
    for (const l of podl) {
      const o = l.options, mx = o.maxNativeZoom ?? Math.min(o.maxZoom ?? 18, 19), mn = o.minNativeZoom ?? o.minZoom ?? 0; if (z < mn) continue;
      const r = Math.max(0, z - mx), e = await sirova(l, z - r, x >> r, y >> r); if (!e || (e.tagName === 'IMG' && !e.naturalWidth)) continue;
      d.push([e, r, o.opacity ?? 1]);
    }
    return d;
  }
  function radi() {
    const maks = lite() ? 3 : 6;
    while (uRadu < maks && red.length && gl) {
      const r = red.shift(), s = podSig; uRadu++;
      plocica(r.n.z, r.tx, r.ty).then(d => {
        if (!gl || !d.length || r.n.k[r.s] !== r.kl || s !== podSig) return;
        const g = platno.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, 256, 256);
        for (const [e, u, op] of d) { const w = e.naturalWidth || e.width || 256, v = w / 2 ** u, m = 2 ** u - 1; g.globalAlpha = op; g.drawImage(e, (r.tx & m) * v, (r.ty & m) * v, v, v, 0, 0, 256, 256); }
        g.globalAlpha = 1; slot(r.n, r.s, platno); r.n.ok++; crtajUskoro();
      }).catch(() => {}).finally(() => { uRadu--; radi(); });
    }
  }

  // ── Vlake, tragovi, granice ───────────────────────────────────────────────
  const lin = { sig: null, m: [null, null], bila: new Map(), kad: 0 };
  function skupiLinije() {
    const L = root.L, sad = new Map(), R0 = lite() ? 1500 : 2600, b = L.latLngBounds([geo(cilj[0] - R0, cilj[1] + R0), geo(cilj[0] + R0, cilj[1] - R0)]);
    map.eachLayer(l => {
      if (!(l instanceof L.Polyline) || l.options.stroke === false || l.options.opacity === 0 || !l._latlngs?.length || l._exNe) return;
      const p = map.getPane(l.options.pane || 'overlayPane'); if (p && p.style.display === 'none') return;
      try { if (!l._bounds?.isValid() || !b.intersects(l._bounds)) return; } catch (e) { return; }
      const f = l._latlngs, z = f[f.length - 1]; sad.set(l, f.length + '|' + (z?.lat ?? z?.length) + '|' + (z?.lng ?? '') + l.options.color + l.options.weight);
    });
    let razl = 0; const zive = []; sad.forEach((v, l) => { if (lin.bila.get(l) !== v) { razl++; zive.push(l); } }); lin.bila.forEach((v, l) => { if (!sad.has(l)) razl++; });
    const c = mr.x + ',' + mr.z + '|' + Math.round(cilj[0] / 400) + ',' + Math.round(cilj[1] / 400);
    if (lin.sig === c && razl <= 2 && zive.length === razl) { if (!razl) { if (lin.m[1]) { brisi(1); crtajUskoro(); } return; } geom(1, zive); return; }
    lin.sig = c; lin.bila = sad; brisi(1); geom(0, [...sad.keys()].sort((x, y) => (x instanceof L.Polygon) - (y instanceof L.Polygon)), R0);
  }
  function brisi(i) { const m = lin.m[i]; if (m) { gl.deleteBuffer(m.b); lin.m[i] = null; } }
  function geom(i, slojevi, R0 = 2600) {
    const V = [], dod = (a, b, w, c) => { for (const [p, o, s, e] of [[a, b, -1, 1], [a, b, 1, 1], [b, a, 1, -1], [a, b, -1, 1], [b, a, 1, -1], [b, a, -1, -1]]) V.push(p[0], p[1], p[2], o[0], o[1], o[2], s, e, w, c[0], c[1], c[2]); };
    for (const l of slojevi) {
      if (V.length > 12 * 6 * (lite() ? 9000 : 26000)) break;
      const w = Math.max(2, Math.min(7, l.options.weight || 3)), c = boja(l.options.color || '#3388ff'), zat = l instanceof root.L.Polygon;
      const idi = a => { if (Array.isArray(a[0])) { a.forEach(idi); return; }
        let pr = null; const prvi = a[0], jedan = (ll) => {
          const p = uS(ll.lat, ll.lng); if (!pr) { pr = p; return; } const d = Math.hypot(p[0] - pr[0], p[1] - pr[1]); if (d < 4 && ll !== a[a.length - 1]) return;
          const sr = Math.max(Math.abs(p[0] - cilj[0]), Math.abs(p[1] - cilj[1])), sp = Math.max(Math.abs(pr[0] - cilj[0]), Math.abs(pr[1] - cilj[1]));
          if (Math.min(sr, sp) < R0) { const n = Math.min(60, Math.max(1, Math.ceil(d / 14))); let u = [pr[0], vis(pr[0], pr[1]), pr[1]]; for (let j = 1; j <= n; j++) { const x = pr[0] + (p[0] - pr[0]) * j / n, z = pr[1] + (p[1] - pr[1]) * j / n, v = [x, vis(x, z), z]; dod(u, v, w, c); u = v; } }
          pr = p; };
        a.forEach(jedan); if (zat && prvi) jedan(prvi); };
      idi(l._latlngs);
    }
    brisi(i); if (V.length) lin.m[i] = { b: bafer(new Float32Array(V)), n: V.length / 12 }; crtajUskoro();
  }

  // ── Oznake (tačke, lageri, brojevi vlaka): kopije Leafletovih ikona, uspravno na terenu ──
  let ozn = new Map();
  function skupiOznake() {
    const kand = []; map.eachLayer(l => {
      if (!(l instanceof root.L.Marker) || !l._icon || l._icon.style.display === 'none' || l._icon.id === 'loc-svg' || l._icon.querySelector?.('#loc-svg') || hooks.preskoci?.(l)) return;
      const p = l._icon.parentElement; if (p && p.style.display === 'none') return; const [x, z] = uS(l._latlng.lat, l._latlng.lng), d = Math.hypot(x - cilj[0], z - cilj[1]); if (d < 1300) kand.push([d, l, x, z]);
    });
    kand.sort((a, b) => a[0] - b[0]); const nov = new Map();
    for (const [, l, x, z] of kand.slice(0, lite() ? 14 : 28)) {
      const h = l._icon.outerHTML.replace(/transform:[^;"]*;?/, '').replace(/z-index:[^;"]*;?/, ''); let o = ozn.get(l);
      if (!o || o.h !== h) { o?.e.remove(); const e = document.createElement('div'), i = l._icon.cloneNode(true); i.style.transform = ''; i.style.pointerEvents = 'none'; i.removeAttribute('id'); e.appendChild(i); oznake.appendChild(e); o = { e, h }; }
      o.x = x; o.z = z; nov.set(l, o);
    }
    ozn.forEach((o, l) => { if (!nov.has(l)) o.e.remove(); }); ozn = nov; zaklon = true; crtajUskoro();
  }
  let zaklon = true;
  function vidljivo(x, z) { const h = vis(x, z), e = cam.oko, hy = (h - H0) * uvec() + 4; for (let i = 1; i < 16; i++) { const t = i / 16, X = x + (e[0] - x) * t, Z = z + (e[2] - z) * t; if ((vis(X, Z) - H0) * uvec() > hy + (e[1] - hy) * t + 2) return false; } return true; }
  function postaviOznake() {
    for (const o of ozn.values()) {
      if (zaklon) o.v = vidljivo(o.x, o.z); const p = o.v && ekran(o.x, o.z), ok = p && p.x > -40 && p.x < velicina.x + 40 && p.y > 40 && p.y < velicina.y + 40;
      if (o.d !== !!ok) { o.d = !!ok; o.e.style.display = ok ? '' : 'none'; } if (ok) o.e.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) scale(' + Math.max(.55, Math.min(1, cam.dist * 1.15 / p.w)).toFixed(2) + ')';
    }
    zaklon = false;
  }

  // ── Kamera i crtanje ──────────────────────────────────────────────────────
  const geo = (x, z) => { const X = x / k + O.x, Y = O.y - z / k; return [(2 * Math.atan(Math.exp(Y / R)) - Math.PI / 2) / RAD, X / R / RAD]; };
  function ekran(x, z, h) {
    if (!M) return null; const y = ((h ?? vis(x, z)) - H0) * uvec(), w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (w <= 1) return null;
    return { x: ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w + 1) / 2 * velicina.x, y: (1 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w) / 2 * velicina.y, w };
  }
  function crtaj(kv) {
    if (!gl || gl.isContextLost() || !mr || !doo) return;
    const f = tr > 0 ? Math.min(1, (performance.now() - t0) / tr) : 1, L = (a, b) => a + (b - a) * f;
    cam = { x: L(od.x, doo.x), z: L(od.z, doo.z), a: L(od.a, doo.a), el: L(od.el, doo.el), dist: L(od.dist, doo.dist), y: doo.y };
    const T = root.USFTeren3D, dpr = Math.min(root.devicePixelRatio || 1, lite() ? 1 : 1.6) * kv, W = Math.max(1, Math.round(velicina.x * dpr)), V = Math.max(1, Math.round(velicina.y * dpr)), Z = uvec();
    if (cv.width !== W || cv.height !== V) { cv.width = W; cv.height = V; }
    const s = Math.sin(cam.a * RAD), c = -Math.cos(cam.a * RAD), y = (vis(cam.x, cam.z) - H0) * Z, hd = cam.dist * Math.cos(cam.el), e = [cam.x - s * hd, y + cam.dist * Math.sin(cam.el), cam.z - c * hd];
    const bl = Math.max(2, cam.dist * .04), P = T.perspektiva(FOV, W / V, bl, 16000), pom = 1 - 2 * cam.y / velicina.y; P[9] -= pom; M = T.mul(P, T.lookAt(e, [cam.x, y, cam.z], [0, 1, 0])); cam.oko = e;
    const hor = Math.round((1 - (Math.tan(cam.el) / TF + pom)) * 50); if (omot.__h !== hor) { omot.__h = hor; omot.style.setProperty('--hor', Math.max(0, hor) + '%'); }
    gl.viewport(0, 0, W, V); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(prg); gl.uniformMatrix4fv(U.uM, false, M); gl.uniform2f(U.uT, mr.x, mr.z); gl.uniform1f(U.uZ, Z); gl.uniform1f(U.uH0, H0); gl.uniform2f(U.uE, e[0], e[2]); gl.uniform1f(U.uKraj, mr.A[mr.A.length - 1] * .9); gl.uniform3f(U.uMagla, .78, .86, .92); gl.uniform2f(U.uHr, mr.mn, mr.mx);
    nivoi.forEach((n, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, n.t); if (n.mip) { gl.generateMipmap(gl.TEXTURE_2D); n.mip = false; }
      const j = 'ABC'[i], u = 1 / (n.m * n.n), fr = v => v - Math.floor(v); gl.uniform1i(U['u' + j], i); gl.uniform4f(U['uL' + j], u, u, fr((O.x + OBIM / 2) / n.str / n.n), fr((OBIM / 2 - O.y) / n.str / n.n)); gl.uniform3f(U['uC' + j], n.c[0], n.c[1], (n.n / 2 - .5) * n.m);
    });
    for (const [a, v] of [['aXZ', 2], ['aH', 1], ['aG', 2]]) { gl.bindBuffer(gl.ARRAY_BUFFER, mr.b[a]); gl.enableVertexAttribArray(AT[a]); gl.vertexAttribPointer(AT[a], v, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mr.ix); gl.drawElements(gl.TRIANGLES, mr.n, gl.UNSIGNED_SHORT, 0); Object.values(AT).forEach(a => gl.disableVertexAttribArray(a));
    if (lin.m[0] || lin.m[1]) {
      gl.useProgram(prl); gl.uniformMatrix4fv(UL.uM, false, M); gl.uniform2f(UL.uV, W / 2, V / 2); gl.uniform1f(UL.uZ, Z); gl.uniform1f(UL.uB, 2 * bl); gl.uniform1f(UL.uH0, H0); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.depthFunc(gl.LEQUAL);
      for (const obris of [1, 0]) { gl.uniform4f(UL.uC, .04, .07, .1, obris); gl.uniform1f(UL.uD, obris * 2.5);
        for (const m of lin.m) if (m) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b); [['aP', 0], ['aO', 3], ['aS', 6], ['aC', 9]].forEach(([a, o]) => { gl.enableVertexAttribArray(AL[a]); gl.vertexAttribPointer(AL[a], 3, gl.FLOAT, false, 48, o * 4); }); gl.uniform2f(UL.uV, W / 2 / dpr, V / 2 / dpr); gl.drawArrays(gl.TRIANGLES, 0, m.n); } }
      Object.values(AL).forEach(a => gl.disableVertexAttribArray(a)); gl.depthMask(true); gl.depthFunc(gl.LESS);
    }
    postaviOznake(); hooks.frame?.();
  }
  // Crta se samo kad se kamera pomjera ili je nešto novo stiglo; na mjestu nema rada
  let prljavo = false;
  function crtajUskoro() { prljavo = true; if (!raf && aktivan) raf = root.requestAnimationFrame(okvir); }
  function okvir(t) {
    raf = 0; if (!aktivan) return; const ide = tr > 0 && performance.now() - t0 < tr;
    if (lite() && t - prosli < 28) { raf = root.requestAnimationFrame(okvir); return; }   // slab uređaj: do 30 slika u sekundi
    const dt = t - prosli; prosli = t; if (ide && dt < 250) { prosjek += (dt - prosjek) * .15; const n = lite() ? Math.max(.6, prosjek > 48 ? q - .2 : prosjek < 36 ? Math.min(1, q + .1) : q) : root.USFTeren3D.sljedecaKvaliteta(q, prosjek); if (n !== q) { q = n; prosjek = lite() ? 40 : 26; } }
    prljavo = false; crtaj(ide ? q : 1);
    if (ide || prljavo) raf = root.requestAnimationFrame(okvir); else if (od !== doo) { od = doo; zaklon = true; postaviOznake(); }
  }
  function mjeri() { const r = kon.getBoundingClientRect(); velicina = root.L.point(kon.clientWidth || r.width, kon.clientHeight || r.height); rev++; }
  function otkucaj() { if (!aktivan || document.hidden || !cilj) return; podloge(); skupiLinije(); skupiOznake(); if (mr.rupe && Date.now() - mr.kad > 45000) { mr.kad = Date.now(); mreza(cilj[0], cilj[1]); } }

  // ── Dodir: jedan prst ili miš okreće pogled (zum je samo na +/−, kao i do sada) ──
  const dole = e => { prst = { x: e.clientX, id: e.pointerId }; try { omot.setPointerCapture(e.pointerId); } catch (g) {} };
  const mice = e => { if (!prst || prst.id !== e.pointerId) return; const d = e.clientX - prst.x; prst.x = e.clientX; if (d) hooks.turn?.(-d * .4); };
  const gore = () => { prst = null; };

  function napraviGL() {
    if (gl) return true;
    omot = document.createElement('div'); omot.className = 'ext'; cv = document.createElement('canvas'); oznake = document.createElement('div'); oznake.className = 'ext-oz'; omot.append(cv, oznake);
    gl = cv.getContext('webgl', { antialias: !lite(), alpha: true, premultipliedAlpha: false, powerPreference: 'low-power' }); if (!gl) { omot = null; return false; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, prog = (a, b) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, a)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, b)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'WebGL'); return p; };
    prg = prog(VS, FS); prl = prog(VSL, FSL); U = {}; UL = {}; AT = {}; AL = {};
    ['uM', 'uT', 'uZ', 'uH0', 'uA', 'uB', 'uC', 'uLA', 'uLB', 'uLC', 'uCA', 'uCB', 'uCC', 'uE', 'uKraj', 'uMagla', 'uHr'].forEach(n => { U[n] = gl.getUniformLocation(prg, n); }); ['uM', 'uV', 'uD', 'uB', 'uZ', 'uH0', 'uC'].forEach(n => { UL[n] = gl.getUniformLocation(prl, n); });
    ['aXZ', 'aH', 'aG'].forEach(n => { AT[n] = gl.getAttribLocation(prg, n); }); ['aP', 'aO', 'aS', 'aC'].forEach(n => { AL[n] = gl.getAttribLocation(prl, n); });
    platno = document.createElement('canvas'); platno.width = platno.height = 256; prazna = new Uint8Array(256 * 256 * 4);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!gl) return; const bio = aktivan; api.dispose(); pada = Date.now(); if (bio) hooks.pao?.(); });
    [['pointerdown', dole], ['pointermove', mice], ['pointerup', gore], ['pointercancel', gore]].forEach(([n, f]) => omot.addEventListener(n, f));
    ['click', 'dblclick', 'contextmenu', 'mousedown', 'touchstart', 'touchmove', 'wheel', 'pointerdown', 'pointermove'].forEach(n => omot.addEventListener(n, e => { e.stopPropagation(); if (e.cancelable && (n === 'wheel' || n === 'contextmenu')) e.preventDefault(); }, { passive: false }));
    return true;
  }
  let radnja = null;
  const api = {
    get active() { return aktivan; }, get ready() { return spreman; }, get busy() { return !!radnja; }, get pitchDeg() { return nagib; }, get changing() { return false; }, get angle() { return kut; }, get revision() { return rev; }, get size() { return velicina || map.getSize(); },
    get stanje() { return { q, prosjek, tacaka: mr ? mr.A.length ** 2 : 0, rupe: mr?.rupe, plocica: nivoi.map(n => n.ok), ceka: red.length + uRadu, linija: lin.m.map(m => m?.n || 0), oznaka: ozn.size, cam, H0 }; },
    setPitch(d) { nagib = d; rev++; },
    // true = visine su tu i može se prikazati; false = ostaje ravna karta u 3D nagibu
    prepare(pos) {
      if (spreman) return Promise.resolve(true); if (radnja) return radnja; if (Date.now() - pada < 60000 || !root.USFTeren3D?.terPlocica) return Promise.resolve(false);
      return radnja = (async () => {
        try {
          if (!napraviGL()) return false; O = { x: merX(pos.lo), y: merY(pos.la) }; k = Math.cos(pos.la * RAD); cilj = [0, 0]; mjeri();
          if (!await mreza(0, 0)) return false; napraviNivoe(); podSig = 'x'; podloge(); nivoi.forEach(n => nivoPomjeri(n, true));
          for (let i = 0; i < 24 && gl && (red.length + uRadu) && !(nivoi[0].ok + nivoi[1].ok >= 20); i++) await new Promise(r => setTimeout(r, 50));
          return spreman = !!gl;
        } catch (e) { console.warn('Explorer teren:', e); return false; } finally { radnja = null; if (!spreman) { pada = Date.now(); api.dispose(); } }
      })();
    },
    start() {
      if (aktivan || !spreman) return; aktivan = true; mjeri(); map.stop(); kon.appendChild(omot); kon.classList.add('ext-on'); od = doo = null;
      hendleri = ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom', 'boxZoom', 'keyboard'].map(n => ({ h: map[n], e: !!map[n]?.enabled() })); hendleri.forEach(x => x.h?.disable()); sat = root.setInterval(otkucaj, 1000);
    },
    update(pos, smjer, y, glide) {
      if (!aktivan) return; cilj = uS(pos.la, pos.lo); const a = ((smjer || 0) % 360 + 360) % 360, pa = od && cam ? cam.a : a; kut = a;
      const el0 = (90 - nagib * 1.24) * RAD, dist = Math.max(70, 156543.034 * k / 2 ** map.getZoom() * velicina.y / (2 * TF) * .82), A = pa + ((a - pa + 540) % 360 + 360) % 360 - 180;
      const dalj = Math.hypot(cilj[0] - mr.x, cilj[1] - mr.z), pr = !cam || !od || Math.hypot(cam.x - cilj[0], cam.z - cilj[1]) > 120, Z = uvec();
      const el = dalj < mr.A[mr.A.length - 1] * .6 ? ugaoBezBrda(el0, dist, (x, z) => vis(x, z) * Z, cilj[0], cilj[1], Math.sin(a * RAD), -Math.cos(a * RAD)) : el0;
      doo = { x: cilj[0], z: cilj[1], a: A, el, dist, y }; od = pr ? doo : { x: cam.x, z: cam.z, a: cam.a, el: cam.el, dist: cam.dist }; t0 = performance.now(); tr = pr ? 0 : Math.max(glide || 0, Math.abs(dist - cam.dist) > 1 || Math.abs(el - cam.el) > .02 ? 260 : 0);
      if (pr) otkucaj(); if (dalj > 420) mreza(cilj[0], cilj[1]).catch(() => {}); nivoi.forEach(n => nivoPomjeri(n)); crtajUskoro();
    },
    resize() { if (!aktivan) return; mjeri(); crtajUskoro(); },
    refresh() { if (aktivan) { rev++; crtajUskoro(); } },
    screenPoint(ll) { const [x, z] = uS(ll[0] ?? ll.lat, ll[1] ?? ll.lng), p = aktivan ? ekran(x, z) : null; return p ? root.L.point(p.x, p.y) : null; },
    stop() {
      if (!aktivan) return; aktivan = false; root.clearInterval(sat); if (raf) root.cancelAnimationFrame(raf); raf = 0; prst = null; kon.classList.remove('ext-on'); omot.remove(); hendleri.forEach(x => { if (x.e) x.h?.enable(); }); hendleri = [];
      const c = geo(cilj[0], cilj[1]); map.invalidateSize({ animate: false, pan: false }); map.setView(c, map.getZoom(), { animate: false }); od = doo = cam = null;
    },
    // Memorija grafičkog procesora se vraća odmah pri kraju navigacije
    dispose() {
      api.stop(); spreman = false; sif++; red = []; plKes.clear(); ozn.forEach(o => o.e.remove()); ozn.clear(); lin.m = [null, null]; lin.bila = new Map(); lin.sig = null; const g = gl; gl = null; mr = null; nivoi = []; M = null; cam = od = doo = null;
      try { g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) {} if (cv) cv.width = cv.height = 1; cv = omot = oznake = null;
    }
  };
  return api;
}
root.ExplorerTeren = { create, osa, visinaNa, nagibi, ugaoBezBrda };
})(typeof window !== 'undefined' ? window : globalThis);
