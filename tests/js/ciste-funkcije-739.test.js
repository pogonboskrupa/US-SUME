'use strict';
// Male računske funkcije koje do v7.3.9 nijedan test nije izvršavao.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const R = f => path.join(__dirname, '../../static/js', f);
const T3 = require(R('teren3d.js')), t3 = T3.pomakCilja ? T3 : globalThis.USFTeren3D;
{ const [x, z] = t3.pomakCilja(0, 1000, 1000, 100, 0); assert.ok(Math.abs(x + 110) < 1e-9 && Math.abs(z) < 1e-9, 'povlačenje desno pomjera cilj lijevo'); }
{ const [x, z] = t3.pomakCilja(Math.PI / 2, 1000, 1000, 100, 0); assert.ok(Math.abs(x) < 1e-9 && Math.abs(z - 110) < 1e-9, 'okrenuta kamera pomjera po svom smjeru'); }
// Visina iz pločica: tačna na ravnoj kosini i preko granice dvije pločice
const P = require(R('plan-kretanja.js')), PK = P.visinaIzPlocica ? P : globalThis.PlanKretanja, z = 14, X = 8920, Y = 5900;
const pl = [0, 1].map(d => ({ x: X + d, y: Y, elev: Float32Array.from({ length: 65536 }, (_, i) => 400 + (i % 256) + d * 256) })), v = PK.visinaIzPlocica(z, pl), sv = 256 * 2 ** z;
const lon = px => px / sv * 360 - 180, lat = py => Math.atan(Math.sinh(Math.PI * (1 - 2 * py / sv))) * 180 / Math.PI;
for (const px of [10.5, 100.5, 255.9, 256.4, 300.25]) { const h = v(lon(X * 256 + px + .5), lat(Y * 256 + 50.5)); assert.ok(Math.abs(h - 400 - px) < .02, px + ' → ' + h); }
assert.ok(Number.isNaN(v(lon((X + 3) * 256), lat(Y * 256 + 50))), 'bez pločice nema visine');
// SQL dokument kroz telefon: greška čitanja se kaže, a ne vrati prazno
{ let url = ''; const ctx = { self: {}, globalThis: null, console, Map, Uint8Array, Math, Error, XMLHttpRequest: class { open(m, u) { url = u; } send() { this.status = url.includes('/read/0/') ? 200 : 500; this.response = new ArrayBuffer(65536); } } };
  ctx.globalThis = ctx; ctx.module = { exports: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(R('sql-document.js'), 'utf8'), ctx);
  const S = Object.keys(ctx.module.exports).length ? ctx.module.exports : Object.values(ctx).find(x => x && typeof x.httpSource === 'function') || ctx.self.SqlDocument; const src = S.httpSource(1 << 22, 'http://x'), heap = new Uint8Array(1 << 20);
  const citaj = src.read || Object.values(src).find(f => typeof f === 'function'); citaj(heap, 0, 16, 0); assert.ok(url.startsWith('http://x/read/0/')); assert.throws(() => citaj(heap, 0, 16, 3 << 20), /nije dostupan/); }
console.log('OK čiste funkcije');
