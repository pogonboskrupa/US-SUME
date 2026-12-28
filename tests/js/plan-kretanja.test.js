// v6.9.0: redoslijed kretanja pri doznaci, nad terenom poznatog oblika.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { izracunaj } = require('../../static/js/plan-kretanja.js');
const R = 6371000, k = Math.PI / 180, KX = R * k * Math.cos(44.9 * k), KY = R * k, ll = (x, y) => [16 + x / KX, 44.9 + y / KY], xy = q => [(q[0] - 16) * KX, (q[1] - 44.9) * KY];
const kutija = [[0, 0], [700, 0], [700, 500], [0, 500], [0, 0]];
const plan = (vis, o = {}, g = kutija) => izracunaj({ granica: { type: 'Polygon', coordinates: [g.map(p => ll(...p))] }, sirina: 20, ljudi: 1, strmina: 75, visina: (lo, la) => vis(...xy([lo, la])), ...o });
const svi = r => r.prolazi.flat(), padina = (x, y) => 400 + .35 * y + 3 * Math.sin(x / 70);

test('kreće od najniže granice, ide naviše, naizmjence lijevo–desno i pokriva odjel', () => {
  const r = plan(padina), p = svi(r);
  assert.ok(r.pokriveno > .98, r.pokriveno); assert.ok(Math.abs(r.ukupnoM - 700 * 500 / 20) < 700 * 500 / 20 * .06, r.ukupnoM);
  assert.ok(xy(p[0].dij[0][0])[1] < 20); p.reduce((a, b) => { assert.ok(b.h >= a.h - 2); return b; });
  assert.ok(p.every(q => q.a === 'granica' && q.b === 'granica' && q.dij.length === 1));
  const s = p.map(q => Math.sign(q.dij[0].at(-1)[0] - q.dij[0][0][0])); assert.ok(s.every((v, i) => !i || v !== s[i - 1]), s.join());
  assert.ok(r.prelazM < r.ukupnoM * .06);
});
test('pojas prati izohipsu i na jaruzi, a razmak ostaje oko zadane širine', () => {
  const v = (x, y) => 400 + .25 * y + .25 * Math.abs(x - 350), r = plan(v); assert.ok(r.pokriveno > .97, r.pokriveno);
  // Raspon visina duž pojasa je daleko manji nego što bi bio na pravoj liniji preko jaruge (~87 m).
  const ras = svi(r).filter(p => p.m > 400).map(p => { const h = p.dij.flat().map(q => v(...xy(q))); return Math.max(...h) - Math.min(...h); }).sort((a, b) => a - b);
  assert.ok(ras[ras.length >> 1] < 25, ras[ras.length >> 1]);
});
test('blaga pa strma padina: broj pojaseva zavisi od širine, ne od visine', () => {
  const r = plan((x, y) => y < 250 ? 400 + .08 * y : 420 + .6 * (y - 250)); assert.ok(Math.abs(r.brPojaseva - 25) <= 2, r.brPojaseva);
});
test('prestrmo se preskače, a strane se rade svaka za sebe', () => {
  const v = (x, y) => 400 + .3 * y + (x > 320 && x < 380 ? (x - 320) * 1.4 : x >= 380 ? 84 : 0), r = plan(v, { strmina: 75 });
  assert.ok(r.strmo.length > 5); assert.ok(svi(r).some(p => p.a === 'strmina' || p.b === 'strmina'));
  assert.equal(plan(v, { strmina: 0 }).strmo.length, 0);
});
test('međa dijeli odjel: prvo cijela jedna strana, pa druga', () => {
  const p = svi(plan(padina, { medje: [[ll(350, -50), ll(350, 560)]] })), st = p.map(q => xy(q.dij[0][0])[0] + xy(q.dij[0].at(-1))[0] > 700);
  assert.equal(st.filter((v, i) => i && v !== st[i - 1]).length, 1); assert.ok(p.some(q => q.b === 'međa'));
});
test('put kroz odjel dijeli pojaseve sam, i kad se završava usred odjela; put uz granicu ne', () => {
  const x0 = q => q.dij.flat().map(a => xy(a)[0]), lijevo = p => p.map(q => x0(q).reduce((a, b) => a + b) / x0(q).length < 350);
  const r = plan(padina, { put: [[ll(350, -50), ll(350, 560)]] }), p = svi(r).filter(q => !q.silaz), s = lijevo(p);
  assert.equal(r.putKroz, 1); assert.ok(p.every(q => x0(q).every(x => x <= 351) || x0(q).every(x => x >= 349)));
  assert.equal(s.filter((v, i) => i && v !== s[i - 1]).length, 1, s.join());
  // Put završava na pola odjela: ispod kraja se prvo završi jedna strana.
  const dio = svi(plan(padina, { put: [[ll(350, -50), ll(350, 250)]] })).filter(q => !q.silaz && q.h < padina(350, 230)), t = lijevo(dio);
  assert.ok(dio.length > 10 && t.filter((v, i) => i && v !== t[i - 1]).length === 1, t.join());
  assert.equal(plan(padina, { put: [[ll(715, -20), ll(715, 520)]] }).putKroz, 0);
  assert.equal(plan(padina, { put: [[ll(-50, -30), ll(750, -30)]] }).putKroz, 0);
});
test('put zapisan kao niz kratkih komada (i naopako okrenutih) dijeli odjel isto kao jedan', () => {
  const komadi = Array.from({ length: 25 }, (_, i) => [ll(350, -50 + i * 25), ll(350, -25 + i * 25)]).map((l, i) => i % 2 ? l.slice().reverse() : l).sort((a, b) => a[0][1] % .0007 - b[0][1] % .0007);
  const r = plan(padina, { put: komadi }), p = svi(r).filter(q => !q.silaz);
  assert.equal(r.putKroz, 1); assert.ok(p.every(q => { const x = q.dij.flat().map(a => xy(a)[0]); return x.every(v => v <= 351) || x.every(v => v >= 349); }));
});
test('kratak usjek granice ne prekida pojas; ekipa ide naporedo istim smjerom', () => {
  const g = [[0, 0], [700, 0], [700, 500], [370, 500], [360, 300], [335, 300], [330, 500], [0, 500], [0, 0]];
  assert.ok(svi(plan(padina, {}, g)).some(p => p.dij.length === 2));
  const r = plan(padina, { ljudi: 3 }); assert.equal(r.prolazi[0].length, 3); assert.ok(r.prolazi.filter((x, i) => i && x.length === 2 && r.vodilje[i]).length >= r.prolazi.length - 3);
  for (const gr of r.prolazi) assert.equal(new Set(gr.map(p => Math.sign(p.dij[0].at(-1)[0] - p.dij[0][0][0]))).size, 1);
});
test('dvojica: viši se vraća po svom pojasu, prvi ide iznad njega; trojica: prvi poslije prvog pojasa ide na vrh', () => {
  const red = r => r.prolazi.map((g, i) => [r.vodilje[i] ? r.vodilje[i].tko : 0, ...g.map(p => p.tko)]);
  const d = plan(padina, { ljudi: 2 });
  assert.deepEqual(red(d).slice(0, 4), [[0, 1, 2], [2, 1], [1, 2], [2, 1]]);
  d.vodilje.forEach((v, i) => { if (!v) return; assert.equal(v.br, d.prolazi[i - 1].at(-1).br); assert.equal(v.tko, d.prolazi[i - 1].at(-1).tko); });
  assert.deepEqual(red(plan(padina, { ljudi: 3 })).slice(0, 5), [[0, 1, 2, 3], [3, 2, 1], [1, 3, 2], [2, 1, 3], [3, 2, 1]]);
  const j = plan(padina); assert.ok(j.vodilje.every(v => !v) && svi(j).every(p => p.tko === 1));
});
test('prvi pojas je na najnižoj koti', () => { const p = svi(plan(padina)); assert.equal(p[0].h, Math.min(...p.map(q => q.h))); });
test('s putem se ne ide uprazno: od puta niz bočnu granicu, pa od dna naviše', () => {
  const put = [[ll(-50, 540), ll(750, 540)]], r = plan(padina, { put }), [s, prvi] = svi(r);
  assert.equal(r.silaz, 'ima'); assert.ok(s.silaz && s.tko === 1 && s.br === 1 && !prvi.silaz);
  const a = xy(s.dij[0][0]), b = xy(s.dij[0].at(-1)); assert.ok(a[1] > 400 && b[1] < 100 && Math.abs(a[0] - b[0]) < 120, [a, b]);
  assert.ok(Math.min(a[0], 700 - a[0]) < 40 && s.m > 350, [a, s.m]);
  // Izohipsni pojasevi ne idu ponovo preko pojasa koji je doznačen na silasku.
  const kraj = prvi.dij.flatMap(d => [xy(d[0]), xy(d.at(-1))]); assert.ok(kraj.every(q => Math.hypot(q[0] - b[0], q[1] - b[1]) >= 8), kraj);
  assert.equal(r.brPojaseva, svi(r).length);
  const t = plan(padina, { put, ljudi: 3 }); assert.deepEqual(t.prolazi[0].map(p => [p.tko, !!p.silaz]), [[1, true], [2, true], [3, true]]); assert.equal(t.prolazi[1].length, 3);
  assert.equal(plan(padina).silaz, 'nema-puta');
  const dole = plan(padina, { put: [[ll(-50, -30), ll(750, -30)]] }); assert.equal(dole.silaz, 'duz-puta'); assert.ok(svi(dole).every(p => !p.silaz));
});
test('put uz granicu: prvi pojas ide uz put, drugi se vraća, dalje se okreće prema nagibu', () => {
  const koso = (x, y) => 600 - .18 * x - .13 * y, put = [[ll(720, -20), ll(720, 520)]], r = plan(koso, { put }), p = svi(r);
  assert.equal(r.silaz, 'duz-puta'); assert.ok(r.pokriveno > .95, r.pokriveno); assert.ok(p.every(q => !q.silaz));
  const kraj = (q, i) => xy(q.dij.flat().at(i));
  for (const [q, x] of [[p[0], 690], [p[1], 670]]) { const t = q.dij.flatMap(d => d.slice(1).flatMap((b, i) => { const A = xy(d[i]), B = xy(b); return Array.from({ length: 21 }, (_, k) => [A[0] + (B[0] - A[0]) * k / 20, A[1] + (B[1] - A[1]) * k / 20]); })).filter(v => v[1] > 25 && v[1] < 475); assert.ok(t.length > 1 && q.m > 420 && t.every(v => Math.abs(v[0] - x) < 8), [q.br, q.m, x]); }
  // Od nižeg kraja puta, pa nazad.
  assert.ok(koso(...kraj(p[0], 0)) < koso(...kraj(p[0], -1))); assert.ok(Math.abs(kraj(p[0], -1)[1] - kraj(p[1], 0)[1]) < 40);
  // Daleko od puta pojas je bliži izohipsi nego uz put: porast po metru hoda je manji.
  const porast = q => { let h = 0, m = 0; for (const d of q.dij) for (let i = 1; i < d.length; i++) { const a = xy(d[i - 1]), b = xy(d[i]); h += Math.abs(koso(...b) - koso(...a)); m += Math.hypot(b[0] - a[0], b[1] - a[1]); } return h / m; };
  assert.ok(porast(p[0]) > .12 && porast(p.at(-3)) < .11, [porast(p[0]), porast(p.at(-3))]);
});
test('druga strana i ravan teren rade, a bez visina se plan ne izmišlja', () => {
  assert.ok(plan(padina, { okreni: true }).prolazi[0][0].dij[0][0][0] !== plan(padina).prolazi[0][0].dij[0][0][0]);
  const r = plan(() => 300); assert.ok(r.ravno && r.pokriveno > .97);
  assert.throws(() => plan((x) => x > 600 ? NaN : 300), /Nema visina/);
});
test('novi fajlovi su u APP_SHELL i manifestu', () => {
  const c = f => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
  for (const f of ['static/js/plan-kretanja.js', 'static/js/doznaka-kretanje.js', 'static/css/doznaka-kretanje.css']) for (const g of ['sw.js', 'android/assets-manifest.json', 'index.html']) assert.ok(c(g).includes(f), g + ' ' + f);
});
