'use strict';
// Mrtva ostrva: funkcije koje zovu samo jedna drugu. provjera-koda.cjs ih ne vidi jer svaka ima pozivaoca.
// Ulaz je sve van funkcija (i atributi u index.html); ime u stringu se računa kao poziv (onclick="…").
const fs = require('fs');
let acorn;
try { acorn = require('internal/deps/acorn/acorn/dist/acorn'); } catch (e) {
  if (process.env.PK_DIJETE) { console.log('PRESKOČENO: ovaj node ne nosi acorn'); process.exit(0); }
  const r = require('child_process').spawnSync(process.execPath, ['--expose-internals', '--no-warnings', __filename], { stdio: 'inherit', env: { ...process.env, PK_DIJETE: '1' } });
  process.exit(r.status);
}
process.chdir(require('path').join(__dirname, '../..'));
const files = ['static/js/app/glavni.js', 'static/js/app/tematska-karta.js', ...fs.readdirSync('static/js').filter(f => f.endsWith('.js')).map(f => 'static/js/' + f)];
const ime = t => new Set(t.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []), F = new Map(), ulaz = [ime(fs.readFileSync('index.html', 'utf8')), ime(fs.readFileSync('sw.js', 'utf8'))];
const java = []; (function d(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = p + '/' + e.name; e.isDirectory() ? d(q) : /\.java$/.test(q) && java.push(q); } })('android/app/src/main/java'); java.forEach(f => ulaz.push(ime(fs.readFileSync(f, 'utf8'))));
const bezKom = (s, p) => { let o = '', k = 0; acorn.parse(s, { ecmaVersion: 2023, onComment: (b, t, a, z) => { o += s.slice(k, a) + ' '.repeat(z - a); k = z; } }); return o + s.slice(k); };
for (const f of files) {
  const s = bezKom(fs.readFileSync(f, 'utf8')); let van = '', k = 0;
  for (const n of acorn.parse(s, { ecmaVersion: 2023 }).body) if (n.type === 'FunctionDeclaration') { van += s.slice(k, n.start); k = n.end; F.set(n.id.name, { t: ime(s.slice(n.body.start, n.end)), f, r: s.slice(0, n.start).split('\n').length }); }
  ulaz.push(ime(van + s.slice(k)));
}
const ziv = new Set(), q = []; const dodaj = S => { for (const n of S) if (F.has(n) && !ziv.has(n)) { ziv.add(n); q.push(n); } };
ulaz.forEach(dodaj); while (q.length) dodaj(F.get(q.pop()).t);
const mrtve = [...F].filter(([n]) => !ziv.has(n)); console.log('Mrtva ostrva: ' + mrtve.length); mrtve.forEach(([n, x]) => console.log('  ' + x.f + ':' + x.r + ' ' + n));
if (mrtve.length) process.exitCode = 1;
