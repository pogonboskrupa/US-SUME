const assert = require('assert');
require('../../static/js/teren3d.js');
const T = globalThis.USFTeren3D;
const ring = [[43.0, 16.0], [43.0, 16.01], [43.01, 16.01], [43.01, 16.0], [43.0, 16.0]];
const bb = T.bbox(ring), d = T.dimMreze(bb);
assert(bb.n > 43.01 && bb.s < 43.0 && d.nx * d.ny <= 64000 && d.nx >= 2);
assert(T.uPoligonu(43.005, 16.005, ring) && !T.uPoligonu(43.02, 16.005, ring));
const h = new Float32Array([NaN, 5, 7, 9]); assert(T.popuniRupe(h) && h[0] === 5);
assert(!T.popuniRupe(new Float32Array([NaN, NaN])));
{ // rupa se puni iz susjeda, ne minimumom (v5.5.8)
  const g = new Float32Array([100, 110, 120, NaN, NaN, NaN, 300, 310, 320]); assert(T.popuniRupe(g, 3));
  assert(g[3] > 150 && g[4] > 150 && g[5] > 150, 'rupe nisu ravna ploca na minimumu: ' + [g[3], g[4], g[5]]); }
// nagib: padina 10 m na 30 m ⇒ ~33 %
const nag = T.nagibi(new Float32Array([0, 10, 0, 10]), 2, 2, 30, 30); assert(Math.abs(nag[0] - 33.3) < 1);
const n = T.normale(new Float32Array([0, 0, 0, 0]), 2, 2, 10, 10, 2); assert(Math.abs(n[1] - 1) < 1e-6);
assert(T.indeksi(3, 3).length === 24 && Math.max(...T.indeksi(3, 3)) === 8);
assert.deepStrictEqual(T.bojaNagiba(5).length, 3); assert(T.bojaVisine(0)[1] > 0.4);
const gj = { geometry: { type: 'Polygon', coordinates: [[[16, 43], [16.01, 43], [16.01, 43.01], [16, 43]]] } };
assert.strictEqual(T.prstenIz(gj)[0][0], 43);
const m = T.mul(T.perspektiva(1, 1, 1, 100), T.lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0])); assert(m.length === 16 && m.every(Number.isFinite));
console.log('teren3d ok');
// dva prsta: zakretanje za 90° bez pomaka, raširenje 2×, pomak središta
{ const g = T.dvaPrsta({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 10 }); if (Math.abs(g.ugao - Math.PI / 2) > 1e-9) throw new Error('ugao'); }
{ const g = T.dvaPrsta({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: -5, y: 0 }, { x: 15, y: 0 }); if (Math.abs(g.k - 2) > 1e-9 || g.dx !== 0) throw new Error('zum'); }
{ // zum i okret oko tačke: iz kamere se P vidi pod istim uglom, udaljenost se dijeli sa k
  const oko = (t, d, y, p) => [t[0] + d * Math.cos(p) * Math.sin(y), t[1] + d * Math.sin(p), t[2] + d * Math.cos(p) * Math.cos(y)];
  const P = [400, 60, -250], t = [10, 5, 20], v = (e, y) => { const x = P[0] - e[0], z = P[2] - e[2]; return [x * Math.cos(y) - z * Math.sin(y), P[1] - e[1], x * Math.sin(y) + z * Math.cos(y)]; };
  const o = T.okoTacke(t, 900, .4, P, 3, .5), a = v(oko(t, 900, .4, .7), .4), b = v(oko(o.t, o.dist, o.yaw, .7), o.yaw);
  if (o.dist !== 300 || a.some((x, i) => Math.abs(x / 3 - b[i]) > 1e-6)) throw new Error('tačka bježi: ' + a + ' / ' + b); }
{ const g = T.dvaPrsta({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 7 }, { x: 10, y: 7 }); if (g.dy !== 7 || Math.abs(g.ugao) > 1e-9) throw new Error('nagib'); }
{ const r = T.rubIndeksi(3, 3); if (r.length !== 8 || new Set(r).size !== 8 || r.includes(4)) throw new Error('rub'); }
// sjever: pogled s juga (yaw 0) ⇒ sjever gore (ugao ≈ 0)
{ const m = T.mul(T.perspektiva(1, 1, 1, 1000), T.lookAt([0, 50, 100], [0, 0, 0], [0, 1, 0])); if (Math.abs(T.ugaoSjevera(m, [0, 0, 0], 10)) > 1e-6) throw new Error('sjever'); }
console.log('teren3d gestovi ok');
// v4.9.5: udio unutra, traka obruba, izohipse, merkator/uv teksture
{
  const bb2 = T.bbox(ring), d2 = T.dimMreze(bb2, 20), u = T.udioUnutra(bb2, d2.nx, d2.ny, ring);
  const sred = u[Math.floor(d2.ny / 2) * d2.nx + Math.floor(d2.nx / 2)];
  if (sred !== 1 || u[0] !== 0 || !u.some(v => v > 0 && v < 1)) throw new Error('udio');
  const hh = new Float32Array(4).fill(0); hh[3] = 10;
  if (Math.abs(T.visinaMreze(hh, 2, 2, { W: 10, H: 10, dx: 10, dy: 10 }, 0, 0) - 2.5) > 1e-9) throw new Error('bilinear');
  const tr = T.traka([[0, 0], [10, 0], [10, 10], [0, 10]], 2);
  if (tr.length !== 5 || tr[4] !== tr[0]) throw new Error('traka');
  if (T.intervalIzohipsi(150) !== 10 || T.intervalIzohipsi(30) !== 2) throw new Error('iso');
  const [mx0, my0] = T.merkator(0, 0, 0); if (Math.abs(mx0 - 128) > 1e-9 || Math.abs(my0 - 128) > 1e-9) throw new Error('merkator');
  const z = T.zoomTeksture(bb2, 8, 18); if (z < 12 || z > 18) throw new Error('zoom ' + z);
  const a = T.merkator(bb2.n, bb2.w, z), b = T.merkator(bb2.s, bb2.e, z);
  const uv = T.uvMreze(bb2, d2.nx, d2.ny, { z, x0: a[0], y0: a[1], w: b[0] - a[0], h: b[1] - a[1] });
  if (Math.abs(uv[0]) > 1e-9 || Math.abs(uv[uv.length - 1] - 1) > 1e-6) throw new Error('uv');
  if (!T.fs(true).includes('fwidth') || T.fs(false).includes('fwidth')) throw new Error('shader');
}
console.log('teren3d v4.9.5 ok');
// v5.5.0: integracija u US-SUME (adapteri, ulazi, resursi)
{
  const fs = require('fs'), R = p => fs.readFileSync(__dirname + '/../../' + p, 'utf8');
  const { izvor } = require('./_izvor');
  const H = izvor(), A = R('static/js/teren3d-adapter.js'), J = R('static/js/teren3d.js');
  assert(/static\/js\/teren3d\.js/.test(R('sw.js')) && /teren3d-adapter\.js/.test(R('sw.js')) && /teren3d\.css/.test(R('sw.js')), 'sw.js APP_SHELL');
  const M = R('android/assets-manifest.json');
  ['static/js/teren3d.js', 'static/js/teren3d-adapter.js', 'static/css/teren3d.css'].forEach(f => assert(M.includes(f), 'manifest ' + f));
  assert(/teren3d\.js[\s\S]*teren3d-adapter\.js/.test(H) && H.includes('static/css/teren3d.css'), 'index.html učitava skripte i CSS');
  assert(H.includes('onclick="Teren3D.izvjestaj()"') && H.includes('Teren3D.vlake()') && H.includes('Teren3D.izbor'), 'ulazne tačke');
  // teren3d.js traži samo globale koje adapter ili aplikacija daju
  assert(!/USFDeadtrees\.|npVisinaNa\(/.test(J.replace(/root\.USFDeadtrees|root\.npVisinaNa/g, '')), 'nema tvrde zavisnosti od druge aplikacije');
  assert(/USFSlika = \{ plocica/.test(A) && /USFTacke = \{/.test(A) && /_izvozFajl/.test(A));
  assert(/max="4"/.test(J) && !/max="5" step="0.5"/.test(J), 'vertikalno uvećanje do 4×');
  assert(/tvlake_teren3d/.test(J) && !/usf_t3d/.test(J), 'localStorage ključevi sa tvlake_ prefiksom');
  // adapter radi bez DOM-a: izvoz bez tačaka ne baca, ringovi iz GeoJSON-a
  global.window = global; delete require.cache[require.resolve('../../static/js/teren3d-adapter.js')];
  require('../../static/js/teren3d-adapter.js');
  const r = global.Teren3D.prstenoviIzGeometrije({ type: 'Polygon', coordinates: [[[16, 43], [16.01, 43], [16.01, 43.01], [16, 43]]] });
  assert.deepStrictEqual(r[0][0], [43, 16]);
  assert.strictEqual(global.Teren3D.prstenoviIzGeometrije(null).length, 0);
  assert.strictEqual(global.USFTacke.citaj().length, 0);
}
console.log('teren3d integracija ok');
