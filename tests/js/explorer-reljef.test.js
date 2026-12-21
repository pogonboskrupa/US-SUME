const fs = require('fs'), path = require('path'), assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
const m = src.match(/function _hillshadeTile[\s\S]*?\n}\n/);
assert(m, '_hillshadeTile nije nađena');
const f = new Function(m[0] + '; return _hillshadeTile;')();
const ravno = new Float32Array(65536).fill(500);
const istok = new Float32Array(65536); // raste prema istoku
const jug = new Float32Array(65536);   // raste prema jugu
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { istok[y*256+x] = x * 3; jug[y*256+x] = y * 3; }
const a = (r) => { let tam = 0, svj = 0; for (let i = 3; i < r.data.length; i += 4) { if (r.data[i-3] === 255 && r.data[i] > 0) svj++; else if (r.data[i] > 0) tam++; } return { tam, svj }; };
const r0 = f(ravno, 10, false); assert.strictEqual(a(r0).tam + a(r0).svj, 0, 'ravan teren ne smije biti sjenčen');
assert.strictEqual(r0.n, 256);
const zapad = istok.map((v, i) => 765 - v);
const r1 = f(istok, 10, false); assert(a(r1).svj > 60000, 'padina okrenuta ka svjetlu (NW) mora biti svijetla');
const r2 = f(zapad, 10, false); assert(a(r2).tam > 60000, 'padina okrenuta od svjetla mora biti tamna');
const r3 = f(jug, 10, false); assert(a(r3).tam + a(r3).svj > 0);
assert.strictEqual(f(ravno, 10, true).n, 128, 'lite računa na pola rezolucije');
assert(f(new Float32Array(65536).fill(NaN), 10, false).data.every(v => v === 0), 'NaN → providno');
assert(/_exReljefOn[\s\S]{0,80}explorer-chrome|explorer-chrome[\s\S]{0,200}DemSjena/.test(src), 'sloj samo dok je Explorer aktivan');
assert(/html\.render-lite #explorer-you span:after/.test(fs.readFileSync(path.join(__dirname,'../../static/css/field-design.css'),'utf8')), 'puls se gasi na lite');
console.log('explorer-reljef OK');
// v5.4.7 — dubina: udolina tamna, greben svijetao, vertikalno uvećanje pojačava
const udol = new Float32Array(65536), greb = new Float32Array(65536);
for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = Math.abs(x - 128); udol[y*256+x] = Math.min(dx, 40) * 2; greb[y*256+x] = (40 - Math.min(dx, 40)) * 2; }
const at = (r, x, y) => { const i = (y*r.n + x)*4; return r.data[i] === 255 ? r.data[i+3] : -r.data[i+3]; };
assert(at(f(udol, 10, false, 2), 128, 100) < 0, 'dno udoline mora biti tamno (ambijentalna okluzija)');
assert(at(f(greb, 10, false, 2), 128, 100) > 0, 'vrh grebena mora biti svijetao');
const ja = (r) => { let s = 0; for (let i = 3; i < r.data.length; i += 4) s += r.data[i]; return s; };
const blag = istok.map(v => v / 6);
assert(ja(f(blag, 10, false, 4)) > ja(f(blag, 10, false, 1)), '4× mora dati jači kontrast od 1×');
assert(/_EX_VERT_IZBOR = \[1, 1\.5, 2, 3, 4\]/.test(src) && /id="ex-vert"/.test(src), 'picker 1×–4×');
console.log('explorer-dubina OK');
