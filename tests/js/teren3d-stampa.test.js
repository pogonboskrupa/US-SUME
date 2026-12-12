const assert = require('assert');
require('../../static/js/teren3d.js');
const T = globalThis.USFTeren3D, S = globalThis.Teren3DStampa;
assert(S && typeof S.otvori === 'function' && typeof T.t3SloziList === 'function');
assert.deepStrictEqual(Object.keys(S.LISTOVI), ['A4L', 'A4P', 'A3L', 'A3P']);
// lažni 2D kontekst koji bilježi pozive
function ctx() {
  const c = { teksti: [], slike: [], pravougaonici: [], font: '', fillStyle: '', strokeStyle: '', lineWidth: 1 };
  ['save', 'restore', 'translate', 'rotate', 'beginPath', 'arc', 'fill', 'moveTo', 'lineTo', 'closePath', 'stroke'].forEach(n => c[n] = () => {});
  c.fillRect = (x, y, w, h) => c.pravougaonici.push([x, y, w, h, c.fillStyle]);
  c.strokeRect = () => {};
  c.fillText = t => c.teksti.push(String(t));
  c.measureText = t => ({ width: String(t).length * 10 });
  c.drawImage = (im, x, y, w, h) => c.slike.push([x, y, w, h]);
  c.createLinearGradient = () => ({ addColorStop() {} });
  return c;
}
const base = { naziv: 'Odjel 12', datum: '01.01.2026. 10:00', visina: '300–900 m n.v.', sjever: 0.3, z: 2, slika: { width: 1000, height: 2000 } };
// A4 uspravno: list 210×297 mm, slika centrirana unutar polja i ne izlazi van papira
for (const f of ['A4L', 'A4P', 'A3L', 'A3P']) {
  const g = ctx(), r = S.sloziList(g, f, Object.assign({ leg: null }, base)), [wm, hm] = S.LISTOVI[f];
  assert.strictEqual(r.W, wm * 6); assert.strictEqual(r.H, hm * 6);
  const [x, y, w, h] = g.slike[0];
  assert(x >= 0 && y >= 0 && x + w <= r.W && y + h <= r.H, f + ' slika van lista');
  assert(Math.abs(w / h - 0.5) < 1e-6, 'omjer slike mora ostati');
  assert(g.teksti.includes('Odjel 12') && g.teksti.some(t => /nije u razmjeri/.test(t) && /2×/.test(t)));
}
// legenda nagiba: svih 6 razreda; legenda visine: raspon
let g = ctx(); S.sloziList(g, 'A4L', Object.assign({ leg: { vrsta: 'nagib', stavke: [['0–10 %', '#22c55e'], ['>50 %', '#7e22ce']] } }, base));
assert(g.teksti.includes('Nagib:') && g.teksti.includes('>50 %'));
g = ctx(); S.sloziList(g, 'A3P', Object.assign({ leg: { vrsta: 'visina', mn: 300, mx: 900 } }, base));
assert(g.teksti.includes('300 – 900 m'));
// bez uvećanja (z=1) napomena ne spominje uvećanje
g = ctx(); S.sloziList(g, 'A4L', Object.assign({ leg: null }, base, { z: 1 })); assert(!g.teksti.some(t => /uvećanje/.test(t)));
console.log('teren3d-stampa ok');
