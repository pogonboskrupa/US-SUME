'use strict';
// Koje funkcije aplikacije nijedan test nikad nije izvršio. Podatke skupljaju:
//   browser: COV_DIR=<dir>/py PYTHONPATH=tests/perf/pokrivenost tests/browser/run-ci.sh
//   node:    NODE_V8_COVERAGE=<dir>/n node tests/js/<test>.js
// pa: node tests/perf/pokrivenost.cjs <dir>. Poredi se po imenu: isto ime u dva modula broji se kao jedno.
const fs = require('fs'), path = require('path'), acorn = require(process.env.ACORN || '/opt/node-tools/node_modules/acorn');
const dir = process.argv[2], ok = new Set();
const json = f => { try { return JSON.parse(fs.readFileSync(f)); } catch (e) { return null; } };
for (const f of fs.readdirSync(path.join(dir, 'py'))) (json(path.join(dir, 'py', f)) || []).forEach(n => ok.add(n.split('.').pop().replace(/^(get|set) /, '')));
for (const f of fs.readdirSync(path.join(dir, 'n'))) for (const r of json(path.join(dir, 'n', f))?.result || []) if (!r.url.startsWith('node:')) for (const x of r.functions) if (x.functionName && x.ranges[0].count) ok.add(x.functionName.replace(/^(get|set) /, ''));
const files = [...fs.readdirSync('static/js/app').map(f => 'static/js/app/' + f), ...fs.readdirSync('static/js').filter(f => f.endsWith('.js')).map(f => 'static/js/' + f)].filter(f => f.endsWith('.js'));
let uk = 0, izv = 0; const nema = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8'), L = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') L.push(i + 1);
  const red = p => { let a = 0, b = L.length; while (b - a > 1) { const m = (a + b) >> 1; L[m] <= p ? a = m : b = m; } return a + 1; };
  const fn = [], FN = /Function/;
  (function idi(n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(idi); return; }
    const d = (ime, t) => ime && t && FN.test(t.type) && fn.push([ime, red(t.start), red(t.end) - red(t.start) + 1]);
    if (n.type === 'FunctionDeclaration') d(n.id?.name, n);
    if (n.type === 'VariableDeclarator') d(n.id.name, n.init);
    if (n.type === 'Property') d(n.key.name || n.key.value, n.value);
    for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') idi(n[k]);
  })(acorn.parse(src, { ecmaVersion: 2023 }));
  const fali = fn.filter(x => !ok.has(x[0])); uk += fn.length; izv += fn.length - fali.length;
  if (fali.length) nema.push([f, fn.length, fali]);
}
console.log(`Funkcija ${uk}, izvršeno u testovima ${izv} (${Math.round(izv / uk * 100)} %)`);
for (const [f, n, l] of nema.sort((a, b) => b[2].length - a[2].length)) { console.log(`\n${f}: ${n - l.length}/${n}`); for (const [i, r, d] of l) console.log(`  ${r}  ${i} (${d})`); }
