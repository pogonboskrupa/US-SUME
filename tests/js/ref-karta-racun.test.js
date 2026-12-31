// Poravnanje papirne karte (v7.2.5): poznata prava transformacija → račun je mora vratiti i pošteno reći grešku.
const assert = require('node:assert/strict'), R = require('../../static/js/ref-karta-racun.js');
const m = R.mPoPx(44.9), [X0, Y0] = R.uSvijet(44.9, 16.2), W = 2800, V = 2000, baza = { X: X0, Y: Y0, k: 3 };
const afina = [4, .3, X0, -.35, 4.1, Y0, 0, 0, 1], persp = [4, .3, X0, -.35, 4.1, Y0, 0, 0, 1];
{ const c = R.mul([4, .3, 0, -.35, 4.1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 3e-5, 5e-5, 1]); const T = [1, 0, X0, 0, 1, Y0, 0, 0, 1]; R.mul(T, c).forEach((v, i) => { persp[i] = v; }); }
const MJ = [[300, 250], [2400, 300], [2500, 1700], [350, 1600], [1400, 950], [1900, 700], [900, 1300]];
const tacke = (H, n, sum) => MJ.slice(0, n).map(([x, y], i) => { const q = R.primijeni(H, x, y), s = sum ? sum(i) : [0, 0]; return { x, y, X: q[0] + s[0] / m, Y: q[1] + s[1] / m }; });
const max = (H, P) => Math.max(...[[0, 0], [W, 0], [W, V], [0, V], [1400, 1000]].map(([x, y]) => { const a = R.primijeni(H, x, y), b = R.primijeni(P, x, y); return Math.hypot(a[0] - b[0], a[1] - b[1]) * m; }));
const r = (t) => R.izracunaj(t, baza, W, V, m);
let n = 0; const t = (ime, f) => { f(); n++; };
t('koordinate tamo i nazad', () => { const [la, lo] = R.izSvijeta(...R.uSvijet(44.87654, 16.12345)); assert(Math.abs(la - 44.87654) < 1e-9 && Math.abs(lo - 16.12345) < 1e-9); });
t('bez tačaka i jedna tačka: slika stoji i prati tačku', () => { assert.equal(r([]).tip, 'baza'); const p = tacke(afina, 1), u = r(p), q = R.primijeni(u.H, p[0].x, p[0].y); assert(Math.hypot(q[0] - p[0].X, q[1] - p[0].Y) < 1e-3); });
t('dvije i tri tačke: greška je nepoznata, ne nula', () => { assert.equal(r(tacke(afina, 2)).greska, null); const u = r(tacke(afina, 3)); assert.equal(u.greska, null); assert(max(u.H, afina) < .01); });
t('ravan sken: pet tačaka sa pomakom do 5 m', () => { const u = r(tacke(afina, 5, i => [[3, -2], [-4, 1], [2, 4], [-1, -3], [0, 2]][i])); assert.equal(u.tip, 'afina'); assert(u.greska > 1 && u.greska < 12, u.greska); assert(max(u.H, afina) < 12); assert.equal(u.najgora, null); });
t('ukoso slikan papir: od četiri tačke perspektiva, greška nepoznata dok nema pete', () => {
  assert(r(tacke(persp, 3)).tip === 'afina' && max(r(tacke(persp, 3)).H, persp) > 20, 'test mora imati stvarnu perspektivu');
  const u = r(tacke(persp, 4)); assert.equal(u.tip, 'persp'); assert.equal(u.greska, null); assert(max(u.H, persp) < .01);
  const v = r(tacke(persp, 7, i => [i % 2 ? 2 : -2, i % 3 ? 1 : -3])); assert.equal(v.tip, 'persp'); assert(v.greska > .5 && v.greska < 9, v.greska); });
t('jedna loša tačka se nađe', () => { for (let k = 0; k < 6; k++) { const u = r(tacke(afina, 6, i => i === k ? [45, -30] : [i % 2 ? 2 : -2, 1])); assert.equal(u.najgora?.i, k, JSON.stringify([k, u.tip, u.najgora, u.greska])); assert(u.najgora.m > 35 && u.najgora.m < 80); assert(u.greska > 12); } });
t('loša tačka sa pet tačaka ne prolazi kao tačno poravnanje', () => { for (let k = 0; k < 5; k++) { const u = r(tacke(afina, 5, i => i === k ? [45, -30] : [i % 2 ? 2 : -2, 1])); assert(u.greska > 12, JSON.stringify([k, u.tip, u.greska])); } });
t('tačke u liniji i izvrnute tačke ne prelome sliku', () => { const l = [[0, 0], [500, 500], [1000, 1000], [1500, 1500]].map(([x, y]) => { const q = R.primijeni(afina, x, y); return { x, y, X: q[0], Y: q[1] }; }); assert.equal(r(l).tip, 'slicna');
  const p = tacke(afina, 4); [p[0].X, p[1].X] = [p[1].X, p[0].X]; const u = r(p); assert(u.H.every(isFinite)); assert(u.greska === null || u.greska > 100); });
t('inverz', () => { const i = R.inverz(persp), q = R.primijeni(persp, 1234, 567), b = R.primijeni(i, q[0], q[1]); assert(Math.hypot(b[0] - 1234, b[1] - 567) < 1e-3); });
t('uglovi granice: četiri ugla četvorougla sa gustim tačkama', () => { const g = [], c = [[44.9, 16.2], [44.9, 16.21], [44.906, 16.211], [44.907, 16.2]]; c.forEach((a, i) => { const b = c[(i + 1) % 4]; for (let k = 0; k < 20; k++) g.push([a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20]); }); g.push(g[0]); const u = R.uglovi(g, m); assert.equal(u.length, 4, u.length); });
const GR = [[44.900, 16.200], [44.9030, 16.2060], [44.9010, 16.2130], [44.8950, 16.2120], [44.8930, 16.2050], [44.8960, 16.1995]];
t('ocrtan odjel dobije veličinu i zaokret granice', () => { for (const [st, sum] of [[0, 0], [7, 12], [-25, 12], [90, 8], [178, 8]]) {
  const r = st * Math.PI / 180, k = 4.2, B = { k: k * Math.cos(r), b: k * Math.sin(r), X: X0 - 900, Y: Y0 + 400 }, inv = R.inverz([B.k, -B.b, B.X, B.b, B.k, B.Y, 0, 0, 1]);
  const px = GR.map((p, i) => { const q = R.primijeni(inv, ...R.uSvijet(...p)); return [q[0] + (i % 2 ? sum : -sum), q[1] + (i % 3 ? sum : -sum)]; }), u = R.poObliku(px, GR);
  assert(Math.abs(Math.hypot(u.baza.k, u.baza.b) / k - 1) < .03, JSON.stringify([st, u])); const d = Math.atan2(u.baza.b, u.baza.k) - r; assert(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) < .04, JSON.stringify([st, u])); assert(u.odstupa < .03);
  const c = R.izracunaj([], u.baza, 1, 1, m).H, q = R.primijeni(c, ...px[2]), z = R.uSvijet(...GR[2]); assert(Math.hypot(q[0] - z[0], q[1] - z[1]) * m < 25); } });
t('tuđi oblik se prepozna', () => { const u = R.poObliku([[0, 0], [2000, 0], [2000, 160], [0, 160]], GR); assert(u.odstupa > .1, u.odstupa); assert.equal(R.poObliku([[0, 0], [1, 1]], GR), null); assert.equal(R.poObliku([[0, 0], [1, 1], [2, 2]], GR), null); });
t('dva prsta: širenje uvećava oko prstiju, malo uvijanje se ne računa', () => { const o = { X: 10, Y: 20, k: 2 }; let b = R.pomjeri(o, [[10, 20]], [[15, 18]]); assert.deepEqual([b.X, b.Y, b.k, b.b], [15, 18, 2, 0]);
  b = R.pomjeri(o, [[10, 20], [110, 20]], [[-40, 20], [160, 24]]); assert(Math.abs(b.k - 4) < .01 && b.b === 0); const s = Math.PI / 4; b = R.pomjeri(o, [[10, 20], [110, 20]], [[10, 20], [10 + 100 * Math.cos(s), 20 + 100 * Math.sin(s)]]); assert(Math.abs(Math.atan2(b.b, b.k) - (s - .087)) < 1e-6); });
t('jedna tačka drži zaokrenut papir', () => { const u = R.izracunaj([{ x: 100, y: 50, X: 7, Y: 9 }], { X: 0, Y: 0, k: 2, b: 1 }, 9, 9, 1), q = R.primijeni(u.H, 100, 50); assert(Math.abs(q[0] - 7) < 1e-9 && Math.abs(q[1] - 9) < 1e-9); });
t('isijecanje malo izvan linije, bez obzira na smjer', () => { for (const k of [[[0, 0], [10, 0], [10, 10], [0, 10]], [[0, 10], [10, 10], [10, 0], [0, 0]]]) { const p = R.prosiri(k, 1); assert(p.every(([x, y]) => (Math.abs(x + 1) < 1e-9 || Math.abs(x - 11) < 1e-9) && (Math.abs(y + 1) < 1e-9 || Math.abs(y - 11) < 1e-9)), JSON.stringify(p)); } });
console.log('ref-karta-racun: ' + n + ' OK');
