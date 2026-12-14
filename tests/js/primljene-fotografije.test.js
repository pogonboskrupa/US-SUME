// v5.6.7: tab Fotografije u Pošti — izvor, predikat, preimenovanje.
const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor(), html = require('fs').readFileSync(__dirname + '/../../index.html', 'utf8');
function fn(name) {
  const i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
const jeFoto = new Function(fn('_primJeFoto') + '\nreturn _primJeFoto;')();
assert(jeFoto({ foto: {} }) && jeFoto({ naziv: 'Foto 5' }) && !jeFoto({ naziv: 'Trag 1' }) && !jeFoto(null));
const gal = new Function('_escHtml', '_jsAttr', '_dozStarost', fn('_primGalerijaHtml') + '\nreturn _primGalerijaHtml;')(x => x, x => x, () => 'sada');
const h = gal([{ id: 'a', odIme: 'Ana Anić', t: 1, vidjeno: false, foto: { thumb: 'data:x' } }, { id: 'b', odIme: '', t: 1, vidjeno: true }], 2);
assert(/prm-gal-c nova/.test(h) && /_primFotoOtvori\('a'\)/.test(h) && /prm-gal-ph/.test(h) && /Ana ·/.test(h));
assert(/Još nema primljenih fotografija/.test(gal([], 1)));
assert(/tabB\('f', '📷', 'Fotografije'/.test(src) && /red = \['p', 'f', 'm', 's', 'k'\]/.test(src));
assert(/Pošta<span id="mdrop-primljeni-cnt"/.test(html) && !/Primljeni podaci i poruke/.test(html + src.replace(/\/\/.*$/gm, '')));
console.log('ok primljene-fotografije');
