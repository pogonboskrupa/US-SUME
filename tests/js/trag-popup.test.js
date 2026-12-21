// v5.6.3: popup traga — glavna radnja Pošalji, pločice, sklopiv stil, bez toLocaleString.
const assert = require('assert');
const src = require('./_izvor').izvor();
function fn(name) {
  const i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };
const mk = (admin) => new Function('isAdmin', 'localStorage',
  ['_escHtml', '_jsAttr', '_tvBoja', '_tragFmtLen', '_tragPopupDatum', '_tragPopupTrajanje', '_tragPopupHtml'].map(fn).join('\n') +
  '\nfunction _tragIme(t){return t.name||"Trag";}\nreturn _tragPopupHtml;')(() => admin, { getItem: () => null });
const tr = (x) => Object.assign({ id: 'trag_1', name: 'Obilazak', date: Date.UTC(2026, 11, 14, 10, 53), color: '#38bdf8', pts: [[44.9, 16.1], [44.91, 16.11]] }, x);

t('glavna radnja Pošalji i Vodi me, sporedne Preimenuj/Podijeli/Sakrij/Obriši', () => {
  const h = mk(false)(tr(), 854);
  assert(/class="trp-posalji" onclick="_tragPopupPosalji\('trag_1'\)"/.test(h) && />Pošalji</.test(h.replace(/<svg[^>]*>.*?<\/svg>/g, '')));
  assert(/_tragRegVodi\(this\.dataset\.id\)/.test(h) && /_tragKmlMeni\('trag_1'\)/.test(h) && /_tragPopupObrisi\('trag_1'\)/.test(h) && /id="tvis-trag_1"/.test(h));
  assert(/854 m/.test(h));
});
t('Pošalji šalje kolegi, sa slikama kad ih ima', () => {
  assert(/_tragIzvozIzvrsi\(id, 'kolegi', true\)/.test(fn('_tragPopupPosalji')) && /closePopup/.test(fn('_tragPopupPosalji')));
});
t('admin: Pošalji korisniku', () => { assert(/Pošalji korisniku/.test(mk(true)(tr(), 1))); });
t('trajanje iz vremena tačaka, inače crtica', () => {
  assert(/>—</.test(mk(false)(tr(), 1)));
  const h = mk(false)(tr({ pts: [[1, 1, 0, 1000000], [1, 1, 0, 1000000 + 95 * 60000]] }), 1);
  assert(/1:35 h/.test(h), h);
});
t('slike u pločici, broj tačaka bez slika', () => {
  assert(/📷 4/.test(mk(false)(tr({ fotos: [1, 2, 3, 4] }), 1)));
  assert(/Tačke<\/small><b>2</.test(mk(false)(tr(), 1)));
});
t('ime se escape-uje, datum ručno (bez toLocaleString)', () => {
  const h = mk(false)(tr({ name: '<img src=x onerror=alert(1)>' }), 1);
  assert(!/<img src=x/.test(h) && /&lt;img/.test(h));
  assert(!/toLocaleString/.test(fn('_tragPopupHtml') + fn('_tragPopupDatum')));
  assert(/\d\d\.\d\d\.2026\. \d\d:\d\d/.test(h));
});
t('stil linije sklopiv, segmentirani izbor', () => {
  const h = mk(false)(tr({ dashStyle: 'dash' }), 1);
  assert(/<details class="trp-stil"/.test(h) && /aria-pressed="true"[^>]*>.*?Crtkana/.test(h));
  assert(/tvlake_trp_stil_otvoren/.test(fn('_tragPopupStilToggle')));
  assert(!/p\.update\(\)/.test(fn('_tragPopupStilToggle').replace(/\/\/.*$/gm, '')), 'bez update() u toggle (petlja)');
});
t('popup ima vlastitu klasu i autopan', () => { assert(/className: 'trp-popup', minWidth: 244, maxWidth: 300, autoPanPaddingTopLeft/.test(src)); });
console.log(n + ' testova');
