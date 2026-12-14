// v5.2.0: iskačuća poruka sa crvenim X, slanje slike iz prozora opisa, grupe po danima.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
const css = fs.readFileSync(path.join(__dirname, '../../static/css/field-design.css'), 'utf8');
function fn(name) {
  const i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };

t('popup poruke ima crveni X sa aria-label Zatvori i ne briše poruku', () => {
  const f = fn('_porukaPopup');
  assert(/por-pop-x" aria-label="Zatvori poruku"/.test(f));
  assert(!/_primljeniObrisi/.test(f), 'X ne smije brisati');
  assert(/#por-pop-box \.por-pop-x\{[^}]*#f87171/.test(css) && /day\] #por-pop-box \.por-pop-x\{[^}]*#b91c1c/.test(css));
});
t('obavijest za poruku koristi popup, fajlovi toast', () => {
  const f = fn('_primljeniObavijesti');
  assert(/poruke\.forEach\(_porukaPopup\)/.test(f) && /showToast/.test(f));
});
t('prozor opisa slike ima Sačuvaj i pošalji kolegi → _fotoPosalji poslije opisa', () => {
  const f = fn('_fotoOpisPitaj');
  assert(/fop-pos/.test(f) && /posalji: true/.test(f));
  assert(f.indexOf('_fotoOpisPostavi(ts, r.opis)') < f.indexOf('_fotoPosalji(ts)'));
});
t('grupisanje po danima', () => {
  const sandbox = new Function(fn('_primDanOznaka') + '; return _primDanOznaka;')();
  const sad = Date.now();
  assert.strictEqual(sandbox(sad - 1000, sad), 'Danas');
  assert.strictEqual(sandbox(sad - 86400000 * 1.2, sad) === 'Jučer' || sandbox(sad - 86400000 * 1.2, sad) === 'Ove sedmice', true);
  assert.strictEqual(sandbox(sad - 86400000 * 30, sad), 'Ranije');
});
t('otvaranje panela na Porukama iz popupa', () => { assert(/primljeniOtvori\('m'\)/.test(fn('_porukaPopup')) && /tab === 'm' \|\| tab === 'f' \? tab/.test(fn('primljeniOtvori'))); });
console.log(n + ' testova');
