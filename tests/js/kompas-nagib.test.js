// v5.7.7: smjer telefona uz ispravku za nagib (_kompasSmjer) — telefon u ruci, ne položen.
'use strict';
const assert = require('node:assert');
const HTML = require('./_izvor').izvor();
function extractFn(name) {
  const start = HTML.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'nije nađena ' + name);
  let i = HTML.indexOf('{', start), d = 0;
  for (; i < HTML.length; i++) { if (HTML[i] === '{') d++; else if (HTML[i] === '}' && --d === 0) return HTML.slice(start, i + 1); }
  throw new Error('nezatvorena ' + name);
}
const { _kompasSmjer, _kompasNestabilanNagib } = new Function(extractFn('_kompasSmjer') + '\n' + extractFn('_kompasNestabilanNagib') + '\nreturn {_kompasSmjer,_kompasNestabilanNagib};')();
const R = Math.PI / 180;
let pali = 0, prosli = 0;
const t = (n, f) => { try { f(); prosli++; console.log('  ✔ ' + n); } catch (e) { pali++; console.log('  ✘ ' + n + '\n    ' + e.message); } };
const razl = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

// W3C rotacija R = Rz(a)·Rx(b)·Ry(g) i obrnuto izvlačenje Eulerovih uglova
const mm = (A, B) => A.map((_, i) => B[0].map((_, j) => A[i].reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
const Rz = a => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const Rx = a => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const Ry = a => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const euler = M => ({ alpha: ((Math.atan2(-M[0][1], M[1][1]) / R) + 360) % 360, beta: Math.asin(M[2][1]) / R, gamma: Math.atan2(-M[2][0], M[2][2]) / R });
const stvarno = M => { const vx = -M[0][2], vy = -M[1][2]; return ((Math.atan2(vx, vy) / R) + 360) % 360; }; // horizontalna projekcija -Z (sjever=0, istok=90)

t('telefon položen: isti rezultat kao 360 − alpha', () => {
  assert.strictEqual(Math.round(_kompasSmjer(30, 0, 0)), 330);
  assert.strictEqual(Math.round(_kompasSmjer(200, 5, -4)), 160);
});
t('uspravan telefon okrenut istoku daje ~90 bez obzira na alpha gimbal', () => {
  const M = mm(Rz(-90 * R), Rx(90 * R)); // kamera gleda prema istoku
  assert.ok(razl(stvarno(M), 90) < 1);
  const e = euler(mm(Rz(-90 * R), Rx(80 * R)));
  assert.ok(razl(_kompasSmjer(e.alpha, e.beta, e.gamma), 90) < 15, 'dobijeno ' + _kompasSmjer(e.alpha, e.beta, e.gamma));
});
t('nepotpuni/neispravni ulaz ne baca', () => {
  assert.strictEqual(_kompasSmjer(null, 1, 1), null);
  assert.strictEqual(Math.round(_kompasSmjer(90, undefined, undefined)), 270);
  assert.strictEqual(Math.round(_kompasSmjer(90, NaN, 0)), 270);
});
t('prelaz 0°/360° pri miješanju daje blizu sjevera, ne ~180', () => {
  for (const b of [30, 38, 46]) {
    const e = euler(mm(Rz(-1 * R), Rx(b * R)));
    const v = _kompasSmjer(e.alpha, e.beta, e.gamma);
    assert.ok(razl(v, 0) < 8, 'beta ' + b + ' → ' + v);
  }
});
t('nagnut telefon u ruci (beta 55–80°, drhtaj ±6°): novi račun stabilniji od starog', () => {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
  const gr = [];
  for (const b0 of [55, 65, 75]) {
    let sS = 0, sN = 0, sS2 = 0, sN2 = 0, n = 400;
    const H = 120;
    for (let i = 0; i < n; i++) {
      // drhtaj ruke oko sve tri ose UREĐAJA; istina = smjer u koji kamera stvarno gleda
      const M = mm(mm(Rz(-H * R), Rx(b0 * R)), mm(mm(Rx(6 * rnd() * R), Ry(10 * rnd() * R)), Rz(6 * rnd() * R)));
      const e = euler(M), ist = stvarno(M);
      const star = razl((360 - e.alpha) % 360, ist), nov = razl(_kompasSmjer(e.alpha, e.beta, e.gamma), ist);
      sS += star; sN += nov; sS2 = Math.max(sS2, star); sN2 = Math.max(sN2, nov);
    }
    gr.push(`beta ${b0}°: stari prosj ${(sS / n).toFixed(1)}° max ${sS2.toFixed(0)}° | novi prosj ${(sN / n).toFixed(1)}° max ${sN2.toFixed(0)}°`);
    assert.ok(sN / n < sS / n, gr[gr.length - 1]);
    assert.ok(sN / n < 10, gr[gr.length - 1]);
  }
  console.log('    ' + gr.join('\n    '));
});
t('zona nestabilnog nagiba', () => {
  assert.ok(_kompasNestabilanNagib(80) && _kompasNestabilanNagib(-70));
  assert.ok(!_kompasNestabilanNagib(10) && !_kompasNestabilanNagib(undefined));
});
t('Explorer: pri hodanju vodi smjer kretanja (histereza 1,0 / 0,5 m/s, kurs ≤ 4 s)', () => {
  const ex = require('node:fs').readFileSync(__dirname + '/../../static/js/explorer-navigation.js', 'utf8');
  assert.ok(/br>=1\)hoda=true/.test(ex) && /br<\.5\)\)hoda=false/.test(ex) && /now-course\.ts<4000/.test(ex), 'histereza hodanja');
  assert.ok(/if\(hoda\)return \{value:course\.value,source:'Smjer kretanja'\}/.test(ex), 'hodanje ima prednost nad kompasom');
  assert.ok(/speed:p\.speed/.test(ex) && /speed:distance\(previous,p\)/.test(ex), 'kurs nosi brzinu');
  assert.ok(/hoda=false;previous=null/.test(ex), 'reset pri zaustavljanju');
});
console.log(`\n${prosli} prošlo, ${pali} palo`);
process.exit(pali ? 1 : 0);
