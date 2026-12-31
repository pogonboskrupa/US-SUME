// EDITOR izgleda (v6.1.0): normalizacija postavki, CSS po profilu, primjena i keš.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const ROOT = path.join(__dirname, '..', '..');
const SRC = fs.readFileSync(path.join(ROOT, 'static/js/ui-editor.js'), 'utf8');

function okolina(opts = {}) {
  const stilovi = [];
  const ls = new Map(Object.entries(opts.ls || {}));
  const head = { appendChild: el => { stilovi.push(el); el._uDom = true; } };
  const document = {
    head,
    getElementById: id => stilovi.find(e => e.id === id && e._uDom) || null,
    createElement: () => ({ id: '', textContent: '', remove() { this._uDom = false; } }),
    body: { appendChild() {} },
  };
  const ctx = {
    document, navigator: { onLine: true },
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)) },
    isSpdField: () => !!opts.teren, isAdmin: () => !!opts.admin,
    console,
  };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { ctx, U: ctx.UiEditor, stil: () => document.getElementById('ui-izgled-css'), ls };
}

let n = 0;
const t = (ime, fn) => { fn(); n++; console.log('ok -', ime); };

t('normalizuj odbacuje neispravne boje i ograničava brojeve', () => {
  const { U } = okolina();
  const p = U.normalizuj({ gornja: { bg: 'red;}body{display:none', alfa: 500, radius: -3, slova: '#ABCDEF' }, donja: { blur: 99, rubPx: 'x' } });
  assert.strictEqual(p.gornja.bg, '#2b3139');
  assert.strictEqual(p.gornja.alfa, 100);
  assert.strictEqual(p.gornja.radius, 0);
  assert.strictEqual(p.gornja.slova, '#abcdef');
  assert.strictEqual(p.donja.blur, 20);
  assert.strictEqual(p.donja.rubPx, 1.5);
  assert.ok(!('aktivna' in p.donja) && 'aktivna' in p.gornja);
});

t('CSS nosi boje, providnost, oblik i ne dira popup lokacije', () => {
  const { U } = okolina();
  const c = U.css({ gornja: { bg: '#102030', alfa: 40, radius: 999, slova: '#ffcc00' }, donja: { btnBg: '#ff0000', btnAlfa: 50, stanja: true } });
  assert.ok(c.includes('rgba(16,32,48,0.4)'), 'podloga gornje trake');
  assert.ok(c.includes('border-radius:999px'), 'kapsula');
  assert.ok(c.includes('color:#ffcc00'), 'slova');
  assert.ok(c.includes('rgba(255,0,0,0.5)'), 'dugme donje');
  assert.ok(c.includes(':not(#brec)'), 'boje stanja zadržane');
  assert.ok(!/ab-loc-popup|ab-izmjeri-menu/.test(c), 'popup se ne dira');
  assert.ok(c.startsWith('html:not([data-field-theme=day])'), 'zadano samo noćna tema');
  assert.ok(U.css({ dan: true, gornja: {} }).startsWith('html body'), 'dnevni mod kad je izabran');
  assert.ok(!/[{}]\s*[{}]/.test(c.replace(/\}\n/g, '}')), 'nema praznih/razbijenih blokova');
});

t('samo veličina dugmadi na karti ne mijenja njihov izgled, a važi u obje teme', () => {
  const { U } = okolina(), k = U.css({ karta: { velicina: 80 } });
  assert.ok(/zoom:0\.800/.test(k) && !/background|border/.test(k), k);
  assert.ok(/(^|\n|\})html #map-ctrl-bar/.test(k), k);
  assert.ok(/zoom:0\.600/.test(U.css({ karta: { velicina: 5 } })), 'najmanje 60 %');
});
t('CSS ide samo za podešene dijelove (Meni i karta ne farbaju trake)', () => {
  const { U } = okolina();
  assert.strictEqual(U.css({ dan: true }), '');
  const m = U.css({ meni: { naglasak: '#b08d57', kolone: 2, stanja: true } });
  assert.ok(m.includes('#menu-dropdown') && m.includes('repeat(2,'), 'meni');
  assert.ok(m.includes(':not(#mdrop-server)'), 'red Server zadržava boje');
  assert.ok(U.css({ meni: { stanja: false } }).includes('.mdrop-item:not(#menu-azuriraj)'), 'Ažuriraj je zlatan u svakom izgledu');
  assert.strictEqual(U.normalizuj({ meni: { izgled: 'x}{' } }).meni.izgled, 'plocice', 'nepoznat raspored → pločice');
  assert.ok(!/#tab-bar|#action-bar|#map-ctrl-bar/.test(m), 'meni ne dira trake');
  const k = U.css({ karta: { slova: '#d8c07a' } });
  assert.ok(k.includes('#map-ctrl-bar') && !/#tab-bar|#action-bar|#menu-dropdown/.test(k), 'karta');
  const p = U.normalizuj({ meni: { kolone: 9, bg: 'url(x)' } });
  assert.strictEqual(p.meni.kolone, 4);
  assert.strictEqual(p.meni.bg, '#2b3139');
  assert.ok(!('gornja' in p) && !('karta' in p));
});

t('profil korisnika: terenski, admin, projektant', () => {
  assert.strictEqual(okolina({ teren: true }).U.profilKorisnika(), 'teren');
  assert.strictEqual(okolina({ admin: true }).U.profilKorisnika(), 'admin');
  assert.strictEqual(okolina().U.profilKorisnika(), 'projektant');
});

t('primijeni: postavke iz keša za profil, bez postavki nema stila', () => {
  const kes = JSON.stringify({ teren: { gornja: { slova: '#00ff00' } } });
  const a = okolina({ teren: true, ls: { tvlake_ui_izgled_v1: kes } });
  a.U.primijeni();
  assert.ok(a.stil() && a.stil().textContent.includes('#00ff00'));
  const b = okolina({ ls: { tvlake_ui_izgled_v1: kes } }); // projektant nema postavke
  b.U.primijeni();
  assert.strictEqual(b.stil(), null);
});

t('pokvaren keš ne ruši modul', () => {
  const a = okolina({ ls: { tvlake_ui_izgled_v1: '{nije json' } });
  a.U.primijeni();
  assert.strictEqual(a.stil(), null);
});

t('registracija: index, sw.js, manifest, meni za sve, migracija u provjeri', () => {
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('<script src="static/js/ui-editor.js"></script>'));
  assert.ok(/id="menu-editor-item"/.test(idx) && !/id="menu-editor-item"[^>]*display:none/.test(idx), 'EDITOR vide svi');
  assert.ok(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').includes("'./static/js/ui-editor.js'"));
  assert.ok(fs.readFileSync(path.join(ROOT, 'android/assets-manifest.json'), 'utf8').includes('"static/js/ui-editor.js"'));
  const g = fs.readFileSync(path.join(ROOT, 'static/js/app/glavni.js'), 'utf8');
  assert.ok(g.includes("mig: '20261216_ui_izgled'"));
  assert.ok(g.includes("korak('uiIzgled'"));
});

t('donja traka: pilula i kvadrati ikona se mijenjaju, Lokacija zadržava obris stanja', () => {
  const { U } = okolina();
  const c = U.css({ donja: { ikonaBg: '#112233', stanja: true } });
  assert.ok(/#ab-loc\{background:rgba/.test(c), 'podloga i na Lokaciji');
  assert.ok(c.includes('.ab-ico{background:#112233'), 'kvadrat ikone');
  assert.ok(!/#ab-loc \.ab-ico\{/.test(c), 'stanje: kvadrat Lokacije ostaje');
  assert.ok(/#ab-loc \.ab-ico/.test(U.css({ donja: { stanja: false } })), 'bez stanja se mijenja i on');
});

t('popup Lokacije/Izmjeri ne zavisi od backdrop-filtera', () => {
  const css = fs.readFileSync(path.join(ROOT, 'static/css/field-design.css'), 'utf8');
  assert.ok(css.includes('#ab-izmjeri-menu{position:absolute;bottom:calc(100% + 5px)'));
});

t('v6.4.5: oznaka otvorenog taba i novi rasporedi Menija', () => {
  const { U } = okolina();
  assert.ok(U.css({ gornja: { aktivniStil: 'crta', linija: '#ffe14d' } }).includes('inset 0 -4px 0 #ffe14d'));
  assert.ok(U.css({ gornja: { aktivniStil: 'obris', linija: '#ffe14d' } }).includes('border:3px solid #ffe14d'));
  assert.strictEqual(U.normalizuj({ gornja: { aktivniStil: '}x{' } }).gornja.aktivniStil, 'ispuna');
  assert.ok(U.css({ meni: { izgled: 'zbijene' } }).includes('repeat(4,'));
  const cijeli = {}; ['gornja', 'donja', 'karta', 'meni'].forEach(k => { cijeli[k] = {}; });
  assert.ok(JSON.stringify(U.normalizuj(cijeli)).length < 8000, 'staje u ograničenje servera');
});

t('v7.2.0: stavke Menija — samo poznate, u obje teme, ne diraju izgled; pretraga ih nalazi', () => {
  const { U } = okolina();
  const p = U.normalizuj({ meni: { skrij: ['granice', 'x"]{}', 's_proj', 'granice'] } });
  assert.strictEqual(p.meni.skrij.join(), 'granice,s_proj');
  assert.strictEqual(U.normalizuj({ meni: { skrij: 'granice' } }).meni.skrij.length, 0);
  const c = U.css({ meni: { skrij: ['granice', 's_proj'] } });
  assert.strictEqual(c.split('\n').length, 2, 'samo skrivanje, bez boja');
  assert.ok(c.split('\n').every(x => x.startsWith('html body #menu-dropdown:not([data-trazi])') && x.endsWith('{display:none!important}')));
  // Svaka stavka mora pogoditi tačno jedno dugme u Meniju
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), klikovi = [...idx.matchAll(/class="mdrop-item[^>]*onclick="([^"]*)"/g)].map(m => m[1]);
  const kljucevi = [...SRC.slice(SRC.indexOf('const STAVKE'), SRC.indexOf('const SEK_BOJE')).matchAll(/(\w+): \['[^']+', (?:'([^']+)'|"([^"]+)")\]/g)].filter(m => !m[1].startsWith('s_'));
  assert.ok(kljucevi.length >= 18);
  kljucevi.forEach(m => { const q = m[2] || m[3]; assert.strictEqual(klikovi.filter(k => k.includes(q)).length, 1, q); });
});

t('v7.2.4: šabloni Menija — slova čitka na pločici (i za stariji APK), nova polja prolaze provjeru', () => {
  const l = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0);
  const od = (a, b) => (Math.max(l(a), l(b)) + .05) / (Math.min(l(a), l(b)) + .05), dio = SRC.slice(SRC.indexOf('const MENI_SABLONI'), SRC.indexOf('const STAVKE'));
  const sab = [...dio.matchAll(/mstil\('([^']+)'.*?btnBg: '(#\w+)'.*?slova: '(#\w+)'/g)]; assert.strictEqual(sab.length, 12);
  sab.forEach(m => assert.ok(od(m[2], m[3]) >= 7, m[1]));
  const { U } = okolina(), p = U.normalizuj({ meni: { okoSl: '}x{', ikonaSl: '#111111', bojePl: 1, zagTraka: 'da' } }).meni;
  assert.deepStrictEqual([p.okoSl, p.ikonaSl, p.bojePl, p.zagTraka], ['', '#111111', true, true]);
});

t('objava samo za admina: oznaka bez broja, nikad "latest"', () => {
  const y = fs.readFileSync(path.join(ROOT, '.github/workflows/codex-webview.yml'), 'utf8');
  const kanal = fs.readFileSync(path.join(ROOT, 'android/objava-kanal.txt'), 'utf8').trim();
  assert.ok(['svi', 'admin'].includes(kanal), kanal);
  const adm = y.slice(y.indexOf('- name: Objavi APK samo za admina'), y.indexOf('- name: Analiza brzine'));
  const tag = /tag_name: (\S+)/.exec(adm)[1];
  assert.ok(!/\d/.test(tag), 'UpdateBridge čita brojeve iz oznake — broj bi ponudio verziju svima');
  assert.ok(/prerelease: true/.test(adm) && /make_latest: "false"/.test(adm));
  assert.strictEqual((y.match(/steps\.kanal\.outputs\.kanal == '(svi|admin)'/g) || []).length, 2);
});

console.log(n + ' testova prošlo');
