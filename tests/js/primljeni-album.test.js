// v5.6.5: album primljenih fotografija — samo fotografije, redoslijed liste, indeks, nedostajući sadržaj.
const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
function fn(name, pre) {
  let i = src.indexOf((pre || '') + 'function ' + name + '('); assert(i >= 0, name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
const lista = [
  { id: 'a', naziv: 'Foto 1', foto: {} }, { id: 'k', naziv: 'trag.kml' }, { id: 'b', naziv: 'x', foto: {} }, { id: 'c', naziv: 'Foto 3' },
];
const poz = [], toasts = [];
const kod = '_fotoAlbumPrikazani=0;let _fotoAlbum={stavke:[],i:0};let _fotoAlbumPrikazani2;' + fn('_primJeFoto') + '\n' + fn('_primFotoAlbum') + '\n' + fn('_primFotoOtvori', 'async ') + '\nreturn {_primJeFoto,_primFotoAlbum,_primFotoOtvori,set a(v){_fotoAlbum=v}};';
const m = new Function('_primljeniUcitaj', '_kmlcGet', '_primFotoIzKml', 'showToast', '_primljeniSpremi', '_primljeniBadge', '_fotoPrikaziSrc', '_fotoAlbumUI', 'var _fotoAlbumPrikazani=0;const _primljeniIzmijeni=()=>true;' + kod.replace('_fotoAlbumPrikazani=0;', ''))(
  () => lista, async id => (id === 'primljeno:b' ? null : '<kml>'), () => ({ slika: 's', opis: 'o' }), t => toasts.push(t), () => true, () => {}, (...a) => poz.push(a), () => {});
const al = m._primFotoAlbum('b');
assert.strictEqual(al.stavke.length, 3); assert.strictEqual(al.i, 1);
(async () => {
  await m._primFotoOtvori('a');
  assert.strictEqual(poz.length, 1); assert.strictEqual(poz[0][4].stavke.length, 3); assert.strictEqual(poz[0][4].i, 0);
  await m._primFotoOtvori('b', al);
  assert.strictEqual(poz.length, 1); assert.strictEqual(toasts.length, 1);
  console.log('ok primljeni-album');
})();
