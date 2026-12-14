// v5.6.4: album slika — granice, brisanje, jedna slika bez strelica.
const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
function fn(name) {
  let i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
const el = () => ({ hidden: false, disabled: false, textContent: '' });
const dom = { 'foto-fullscreen-prev': el(), 'foto-fullscreen-next': el(), 'foto-fullscreen-brojac': el() };
let zatvoreno = 0;
const mk = new Function('document', 'closeFotoFullscreen', 'let _fotoAlbum={stavke:[],i:0};' + ['_fotoAlbumPostavi', '_fotoAlbumUI', '_fotoAlbumIdi', '_fotoAlbumPoslijeBrisanja'].map(fn).join('\n') + '\nreturn {_fotoAlbumPostavi,_fotoAlbumIdi,_fotoAlbumPoslijeBrisanja,get a(){return _fotoAlbum}};');
const m = mk({ getElementById: id => dom[id] }, () => zatvoreno++);
const otv = []; const st = n => Array.from({ length: n }, (_, j) => ({ otvori: () => otv.push(j) }));
m._fotoAlbumPostavi(st(3), 1);
assert.strictEqual(dom['foto-fullscreen-brojac'].textContent, '2 / 3');
assert.strictEqual(m._fotoAlbumIdi(1), true); assert.deepStrictEqual(otv, [2]);
assert.strictEqual(m._fotoAlbumIdi(1), false); assert(dom['foto-fullscreen-next'].disabled);
m._fotoAlbumIdi(-1); m._fotoAlbumIdi(-1); assert.strictEqual(m._fotoAlbumIdi(-1), false); assert(dom['foto-fullscreen-prev'].disabled);
m._fotoAlbumPostavi(st(3), 1); otv.length = 0; m._fotoAlbumPoslijeBrisanja();
assert.strictEqual(m.a.stavke.length, 2); assert.deepStrictEqual(otv, [2]);
m._fotoAlbumPostavi(st(1), 0); assert(dom['foto-fullscreen-next'].hidden && dom['foto-fullscreen-brojac'].hidden);
m._fotoAlbumPoslijeBrisanja(); assert.strictEqual(zatvoreno, 1);
console.log('ok foto-album');
