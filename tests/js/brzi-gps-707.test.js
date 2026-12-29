// v7.0.7: telefon koji daje 3 pozicije u sekundi. Pamtilo se zadnjih 8 fikseva (2,5 s), a „miran signal" traži 6 s,
// pa uz ±7 m snimanje vlake nikad nije krenulo samo; odbrana od skokova je umjesto 5 s gledala 2,5 s.
const assert = require('assert'); const src = require('./_izvor').izvor();
const a = src.indexOf('function _vlSigDodaj('), z = src.indexOf('function _vlSigPocni(');
const novi = () => new Function('dst', '_kret', 'var _vlSigFix=[];' + src.slice(a, z) + ';return{d:_vlSigDodaj,m:_vlSigMiran,b:()=>_vlSigFix}')((p, q, r, s) => Math.hypot(p - r, q - s) * 111139, { dobar: 0, zadAkt: 0 });
for (const dt of [1000, 500, 350, 200]) {
  const f = novi(); let k = -1;
  for (let t = 0; t < 60000; t += dt) { f.d(44.9 + t * .0009 / 111139, 16, 7, t + 1e6); if (k < 0 && f.m(12)) k = t; }
  assert(k >= 6000 && k <= 8000, 'svakih ' + dt + ' ms: ' + k);
  const b = f.b(); assert(b[b.length - 1].t - b[0].t >= 5000 && b[b.length - 1].t - b[0].t <= 8000, 'raspon ' + dt);
  if (dt === 1000) assert.strictEqual(b.length, 8);
}
console.log('brzi-gps-707 OK');
