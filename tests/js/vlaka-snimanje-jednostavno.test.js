// v5.4.6 — jednostavnije snimanje vlake (docs/VLAKE_SNIMANJE_POJEDNOSTAVLJENJE.md)
'use strict';
const assert = require('node:assert');
const SRC = require('./_izvor').izvor();
let ok = 0;
function t(n, f) { try { f(); console.log('OK', n); ok++; } catch (e) { console.log('PAO', n, '\n', e.message); process.exitCode = 1; } }
function fn(name) {
  let st = SRC.indexOf('async function ' + name + '('); if (st < 0) st = SRC.indexOf('function ' + name + '(');
  if (st < 0) throw new Error('nema ' + name);
  let i = SRC.indexOf('{', SRC.indexOf(')', st)), d = 0;
  for (; i < SRC.length; i++) { if (SRC[i] === '{') d++; else if (SRC[i] === '}' && --d === 0) return SRC.slice(st, i + 1); }
}
t('1: natpis u baneru više ne zaustavlja snimanje direktno', () => {
  assert.ok(!/id="rec-nm-btn" onclick="stopRec\(\)/.test(SRC));
  assert.ok(/id="rec-nm-btn" onclick="_recPromijeniVlaku\(\)"/.test(SRC));
  assert.ok(fn('_recPromijeniVlaku').includes('_dlgConfirm'));
});
t('1: _nastaviOdTacke čuva odsječene tačke i nudi vraćanje', () => {
  const b = fn('_nastaviOdTacke');
  assert.ok(b.includes('_nastaviUndo') && b.includes('_undoSnack'));
});
t('1: vraćanje vraća tačke, ali samo dok nije snimljeno dalje', () => {
  const v = { pts: [1, 2, 3], poly: { setLatLngs() {} } };
  const toasts = [];
  const mk = () => new Function('vlake', 'scheduleVlakaSave', 'showToast', '_updBl2',
    'let _nastaviUndo=null;' + fn('_nastaviVrati') + 'return {set u(x){_nastaviUndo=x}, go:_nastaviVrati};');
  const env = mk()([v], () => {}, m => toasts.push(m), () => {});
  v.pts = v.pts.slice(0, 2).map(x => ({ la: x, lo: x }));
  env.u = { v, odsjeceno: [{ la: 9, lo: 9 }], ptIdx: 1 };
  env.go();
  assert.strictEqual(v.pts.length, 3);
  v.pts = [{ la: 1, lo: 1 }, { la: 2, lo: 2 }, { la: 5, lo: 5 }];
  env.u = { v, odsjeceno: [{ la: 9, lo: 9 }], ptIdx: 1 };
  env.go();
  assert.strictEqual(v.pts.length, 3, 'nije vraćeno jer je snimljeno dalje');
  assert.ok(toasts.some(m => /ne može vratiti/.test(m)));
});
t('2: stopRec i start snimanja više ne otvaraju lager dijalog', () => {
  assert.ok(!/_showLagerDlg\(actI\);\s*\n\s*_updFabVisibility/.test(fn('stopRec')));
  assert.ok(!/_showLagerDlg\(li, true\)/.test(SRC));
  assert.ok(/id="rec-lager"/.test(SRC) && fn('_updBanner').includes('_updLagerChip()'));
});
t('2: čip lagera — samo za matičnu/na putu, tekst prati stanje', () => {
  const els = { 'rec-lager': { style: {}, classList: { toggle(c, on) { this.on = on; } } } };
  const vl = [{ kr: 0, lager: '' }, { kr: 1, lager: '' }, { kr: 1, naPutu: true, lager: 'L7' }];
  const env = new Function('document', 'recOn', 'actI', 'vlake', fn('_lagerPotreban') + fn('_updLagerChip') + 'return _updLagerChip;');
  const run = i => { env({ getElementById: id => els[id] }, true, i, vl)(); return els['rec-lager']; };
  let e = run(0); assert.strictEqual(e.textContent, '＋ Lager'); assert.strictEqual(e.style.display, '');
  e = run(1); assert.strictEqual(e.style.display, 'none');
  e = run(2); assert.strictEqual(e.textContent, 'Lager L7');
});
t('3: jedan dodir pokreće sljedeću vlaku uz aktivan projekat, inače izbornik', () => {
  const mk = (proj, ro, spd) => {
    const calls = [];
    const f = new Function('recOn', '_aktivniProjektId', 'isReadOnly', 'isSpdField', 'stopRec', 'switchTab', 'dodiISnimi', '_openVlakaPicker',
      fn('_brzoSnimanjeMoguce') + fn('togSnimVlaku') + 'return togSnimVlaku;')(false, proj, () => ro, () => spd, () => calls.push('stop'), () => {}, () => calls.push('nova'), () => calls.push('izbor'));
    f(); return calls[0];
  };
  assert.strictEqual(mk('p', false, false), 'nova');
  assert.strictEqual(mk(null, false, false), 'izbor');
  assert.strictEqual(mk('p', true, false), 'izbor');
  assert.ok(/oncontextmenu="togSnimVlakuIzbor\(event\)"/.test(SRC));
});
t('3: prazna vlaka (<2 tačke) se odbacuje pri zaustavljanju', () => {
  const b = fn('stopRec');
  assert.ok(b.includes('_dropEmptyVlaka(actI)') && b.includes('Prazna vlaka'));
});
t('4: sažetak ima glavnu radnju "Snimi T{n}", lager red i sklopljenu listu', () => {
  assert.ok(fn('_stodaljShow').includes('_stodaljSljedeca'));
  assert.ok(fn('_stodaljShow').includes('_stodaljLager'));
  assert.ok(/<details class="sdl-ostalo">/.test(SRC));
});
t('5: red u izborniku nastavlja odmah; L/D krak su dugmad u redu', () => {
  assert.ok(!fn('_pickVlaka').includes('_showKrakIzbor'));
  assert.ok(fn('_pickVlaka').includes('togRec()'));
  assert.ok(fn('_appendVlakaRows').includes('_pickVlakaKrak'));
});
console.log(ok + ' prošlo');
