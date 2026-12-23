'use strict';
// Provjera cijelog JS koda parserom (ne regexom):
//   1) mrtvo    — funkcije i globalne varijable do kojih ne vodi nijedan put (HTML, vrh skripte, Java, sw.js)
//   2) slobodno — imena koja se koriste, a nigdje nisu deklarisana (ostatak poslije brisanja, kucanje)
//   3) elementi — getElementById nad ID-jem koji ne postoji ni u HTML-u ni u JS-u
// node tests/perf/provjera-koda.cjs            ispis
// node tests/perf/provjera-koda.cjs --mapa     cjeline glavnog fajla sa brojevima redova
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
let acorn;
try { acorn = require('internal/deps/acorn/acorn/dist/acorn'); }          // acorn koji node nosi u sebi
catch (e) {
  if (process.env.PK_DIJETE) { console.log('PRESKOČENO: ovaj node ne nosi acorn'); process.exit(0); }
  const r = cp.spawnSync(process.execPath, ['--expose-internals', '--no-warnings', __filename, ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, PK_DIJETE: '1' } });
  process.exit(r.status ?? 1);
}
const R = path.resolve(__dirname, '../..'), J = path.join(R, 'static/js'), ID = /[A-Za-z_$][\w$]*/g;
const fajlovi = [...fs.readdirSync(path.join(J, 'app')).map(f => 'app/' + f), ...fs.readdirSync(J)].filter(f => f.endsWith('.js'));
const izvor = Object.fromEntries(fajlovi.map(f => [f, fs.readFileSync(path.join(J, f), 'utf8')])), html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const stablo = Object.fromEntries(fajlovi.map(f => [f, acorn.parse(izvor[f], { ecmaVersion: 'latest', locations: true })]));
const red = (f, p) => izvor[f].slice(0, p).split('\n').length;

if (process.argv.includes('--mapa')) {
  const L = izvor['app/glavni.js'].split('\n');
  L.forEach((l, i) => { const m = l.match(/^\/\/ ?[═─=]{2,} ?(.{3,80}?) ?[═─=]*$/); if (m && /\p{L}{3}/u.test(m[1])) console.log(String(i + 1).padStart(6) + '  ' + m[1]); });
  process.exit(0);
}

// ── 1) mrtvo ──
const dekl = [], ref = [];
const mirno = d => !d.init || /^(Literal|ArrowFunctionExpression|FunctionExpression|ArrayExpression|ObjectExpression|Identifier|UnaryExpression|TemplateLiteral)$/.test(d.init.type);
const rijeci = (s, f, p) => { for (const m of s.matchAll(ID)) ref.push([m[0], f, p]); };
function tokeni(s, f) { for (const t of acorn.tokenizer(s, { ecmaVersion: 'latest' })) { if (t.type.label === 'name') ref.push([t.value, f, t.start]); else if (/^(string|template)$/.test(t.type.label)) rijeci(s.slice(t.start, t.end), f, t.start); } }
for (const f of fajlovi) {
  for (const n of stablo[f].body) {
    if (n.type === 'FunctionDeclaration') dekl.push({ ime: n.id.name, f, s: n.start, e: n.end, cv: true });
    if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.type === 'Identifier') dekl.push({ ime: d.id.name, f, s: d.start, e: d.end, cv: mirno(d) });
  }
  tokeni(izvor[f], f);
}
rijeci(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, ''), 'index.html', 0);
tokeni(fs.readFileSync(path.join(R, 'sw.js'), 'utf8'), 'sw.js');
(function java(d) { if (fs.existsSync(d)) for (const x of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, x.name); if (x.isDirectory()) { if (x.name !== 'assets') java(p); } else if (p.endsWith('.java')) rijeci(fs.readFileSync(p, 'utf8'), 'java', 0); } })(path.join(R, 'android/app/src'));
const poF = {}, poImenu = new Map();
dekl.forEach(d => { (poF[d.f] ??= []).push(d); poImenu.set(d.ime, [...(poImenu.get(d.ime) || []), d]); });
Object.values(poF).forEach(a => a.sort((x, y) => x.s - y.s));
const vlasnik = (f, p) => { const a = poF[f]; if (!a) return null; let lo = 0, hi = a.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m].s <= p) { r = a[m]; lo = m + 1; } else hi = m - 1; } return r && p < r.e ? r : null; };
const izlaz = new Map(), red_ = [];
for (const [n, f, p] of ref) { if (!poImenu.has(n)) continue; const v = vlasnik(f, p); if (v && v.cv) { if (!izlaz.has(v)) izlaz.set(v, []); izlaz.get(v).push(n); } else if (!(v && v.ime === n && p === v.s)) red_.push(n); }
const ziv = new Set();
while (red_.length) for (const d of poImenu.get(red_.pop())) if (!ziv.has(d)) { ziv.add(d); for (const m of izlaz.get(d) || []) if (m !== d.ime) red_.push(m); }
const mrtvo = dekl.filter(d => !ziv.has(d)).map(d => d.f + ':' + red(d.f, d.s) + ' ' + d.ime);

// ── 2) slobodno ──
const glob = new Set(), upotreba = [];
function uzorak(p, o) { if (!p) return; ({ Identifier: () => o.add(p.name), ObjectPattern: () => p.properties.forEach(q => uzorak(q.value || q.argument, o)), ArrayPattern: () => p.elements.forEach(q => uzorak(q, o)), AssignmentPattern: () => uzorak(p.left, o), RestElement: () => uzorak(p.argument, o) })[p.type]?.(); }
const djeca = (x, f) => { for (const k in x) { const v = x[k]; if (Array.isArray(v)) v.forEach(q => q && q.type && f(q, k)); else if (v && typeof v === 'object' && v.type) f(v, k); } };
function podigni(n, o) { (function w(x) { if (x !== n && /Function/.test(x.type)) { if (x.type === 'FunctionDeclaration') o.add(x.id.name); return; } if (x.type === 'ClassDeclaration') o.add(x.id.name); if (x.type === 'VariableDeclarator') uzorak(x.id, o); if (x.type === 'CatchClause') uzorak(x.param, o); djeca(x, w); })(n); }
const inl = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m, i) => ['index.html#' + i, acorn.parse(m[1], { ecmaVersion: 'latest', locations: true })]);
const svi = [...Object.entries(stablo).filter(([f]) => !/worker/.test(f)), ...inl];
for (const [f, a] of svi) {
  podigni(a, glob);
  (function w(x, op, r, k) {
    if (/Function/.test(x.type)) { const o = new Set(['arguments']); if (x.id) o.add(x.id.name); x.params.forEach(p => uzorak(p, o)); podigni({ type: 'X', b: x.body }, o); op = [...op, o]; }
    if (x.type === 'Identifier') {
      if ((r.type === 'MemberExpression' && k === 'property' && !r.computed) || (r.type === 'Property' && k === 'key' && !r.computed && !r.shorthand) || /^(MethodDefinition|PropertyDefinition|LabeledStatement|BreakStatement|ContinueStatement)$/.test(r.type)) return;
      if (!op.some(o => o.has(x.name))) upotreba.push([x.name, f, x.loc.start.line, r.type === 'UnaryExpression' && r.operator === 'typeof']);
      return;
    }
    djeca(x, (q, kk) => w(q, op, x, kk));
  })(a, [], {}, '');
}
// Moduli svoja imena stavljaju na window: window.X = …, root.X = …, Object.assign(window, { X, Y: … })
const naProzoru = o => o && o.type === 'Identifier' && /^(window|root|globalThis|self|global|w|g|r)$/.test(o.name);
for (const [, a] of svi) (function w(x) {
  if (x.type === 'AssignmentExpression' && x.left.type === 'MemberExpression' && !x.left.computed && naProzoru(x.left.object)) glob.add(x.left.property.name);
  if (x.type === 'CallExpression' && x.callee.type === 'MemberExpression' && x.callee.property.name === 'assign' && naProzoru(x.arguments[0])) x.arguments.slice(1).forEach(q => (q.properties || []).forEach(z => z.key && glob.add(z.key.name)));
  djeca(x, w);
})(a);
const PREGLEDNIK = new Set([...Object.getOwnPropertyNames(globalThis), ...('window document navigator location history localStorage sessionStorage caches indexedDB screen alert confirm requestAnimationFrame cancelAnimationFrame ' +
  'requestIdleCallback cancelIdleCallback getComputedStyle matchMedia Image Audio FileReader Notification DOMParser XMLSerializer Element HTMLElement HTMLAnchorElement HTMLCanvasElement Node NodeFilter ResizeObserver MutationObserver ' +
  'IntersectionObserver PerformanceObserver OffscreenCanvas createImageBitmap ImageData CSS Option innerWidth innerHeight devicePixelRatio addEventListener removeEventListener dispatchEvent self top parent undefined XMLHttpRequest MediaRecorder ' +
  'DeviceOrientationEvent Worker Path2D KeyboardEvent MouseEvent CustomEvent Event FormData visualViewport IDBKeyRange importScripts module require L proj4 turf supabase shapefile shp jsQR qrcode initSqlJs').split(' ')]);
const slob = {};
for (const [n, f, l, tip] of upotreba) if (!glob.has(n) && !PREGLEDNIK.has(n) && !/^Android[A-Z]/.test(n) && !tip) (slob[n] ??= []).push(f + ':' + l);
// ime koje se svuda prvo provjeri kroz typeof ("typeof X !== 'undefined' && X") nije greška samo ako negdje i postoji
const slobodno = Object.entries(slob).map(([n, m]) => n + ' ' + m.slice(0, 3).join(' '));

// ── 3) elementi ──
const bezKom = s => s.replace(/(^|\s)\/\/[^\n]*/g, '$1'), js = bezKom(Object.values(izvor).join('\n'));
const postoji = new Set([...(html + js).matchAll(/id=\\?["']([\w-]+)/g), ...js.matchAll(/\.id\s*=\s*['"]([\w-]+)/g), ...js.matchAll(/['"]?\bid['"]?\s*[:,=]\s*['"]([\w-]+)/g)].map(m => m[1]));
const elementi = [...new Set([...js.matchAll(/getElementById\(\s*['"]([\w-]+)['"]\s*\)/g)].map(m => m[1]).filter(i => !postoji.has(i) && !new RegExp('id=\\\\?["\']' + i.replace(/\d+$|[\w]+$/, '') + '(\\$|[\'"]\\s*\\+)').test(js)))];

const p = (n, a) => { console.log(n + ': ' + a.length); a.forEach(x => console.log('  ' + x)); };
p('Mrtvo', mrtvo); p('Nedeklarisano', slobodno); p('Element ne postoji', elementi);
process.exitCode = mrtvo.length + slobodno.length + elementi.length ? 1 : 0;
