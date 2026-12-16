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
assert(/Pošta<\/span><span id="mdrop-primljeni-cnt"/.test(html) && !/Primljeni podaci i poruke/.test(html + src.replace(/\/\/.*$/gm, '')));

// v5.6.9: podtabovi Primljene / Poslane
const jeP = new Function(fn('_poslanaJeFoto') + '\nreturn _poslanaJeFoto;')();
assert(jeP({ thumb: 'data:image/jpeg;x' }) && jeP({ ts: 5 }) && jeP({ naziv: 'Foto 1.1.' }) && !jeP({ naziv: 'Trag 1' }) && !jeP(null));
const pos = new Function('_escHtml', '_dozStarost', '_poslStatusTxt', '_poslanaFotoNadji', '_locFotos', fn('_primPoslaneFotoHtml') + '\nreturn _primPoslaneFotoHtml;')(x => x, () => 'sada', z => z.prim ? '✓✓ primljeno' : '', z => z.naziv === 'Foto nadjena' ? 5 : 0, [{ ts: 5, thumb: 'data:image/png;nadjena' }]);
assert(/Još nisi poslao/.test(pos([], 1)));
const hp = pos([{ t: 1, ts: 7, thumb: 'data:image/png;a', imena: ['Ana Anić'], prim: ['1'] }, { t: 1, naziv: 'Foto stara', kome: 'Eso' }], 2);
assert(/_poslanaFotoOtvori\(1\)/.test(hp) && /→ Ana ·/.test(hp) && /✓✓ primljeno/.test(hp) && /prm-gal-ph/.test(hp) && /→ Eso/.test(hp));
const dodaj = new Function('_poslaniUcitaj', '_poslaniSnimi', fn('_poslaniDodaj') + '\nreturn _poslaniDodaj;');
let sn; dodaj(() => [], a => { sn = a; })('kml', 'Foto x', 'Ana', { ts: 9, thumb: 'data:image/jpeg;b', opis: 'Panj' });
assert(sn[0].ts === 9 && sn[0].thumb === 'data:image/jpeg;b' && sn[0].opis === 'Panj');
dodaj(() => [], a => { sn = a; })('kml', 'Foto x', 'Ana', { ts: 9, thumb: 'http://x', opis: '' });
assert(!sn[0].thumb);
dodaj(() => [], a => { sn = a; })('kml', 'Foto x', 'Ana', { ts: 9, thumb: 'data:image/jpeg;' + 'a'.repeat(7000) });
assert(!sn[0].thumb);
assert(/_primFotoPod === 's' \? _primPoslaneFotoHtml/.test(src) && /meta: \{ ts: f\.ts, thumb: f\.thumb/.test(src));
// v5.7.0: stari zapis bez ts se nalazi po vremenu iz naziva; rezerva = sličica
const nadji = new Function('_locFotos', fn('_poslanaFotoNadji') + '\nreturn _poslanaFotoNadji;');
const t0 = new Date(2026, 11, 14, 10, 32, 20).getTime();
const lf = [{ ts: t0, odjel: '12' }, { ts: t0 + 3600000, odjel: '' }];
assert(nadji(lf)({ naziv: 'Foto 14.12.26, 10:32 · odjel 12' }) === t0);
assert(nadji(lf)({ naziv: 'Foto 14.12.26, 10:32 · odjel 99' }) === 0);
assert(nadji(lf)({ naziv: 'Foto 14.12.2026. 10:32' }) === t0);
assert(nadji(lf)({ naziv: 'Foto 14.12.26, 11:50' }) === 0 && nadji(lf)({ ts: t0, naziv: 'x' }) === t0 && nadji(lf)({ naziv: 'Trag' }) === 0);
assert(/ts: opts\.meta\.ts, thumb: opts\.meta\.thumb, opis: opts\.meta\.opis/.test(src));
assert(/_fotoPrikaziSrc\(z\.thumb, null, null, z\.opis\)/.test(src));
assert(/nadjena/.test(pos([{ t: 3, naziv: 'Foto nadjena', kome: 'X' }], 4)));
const lf2 = [{ ts: t0, odjel: '' }];
assert(nadji(lf2)({ naziv: 'Foto 14. 12. 26. 10:32' }) === t0 && nadji(lf2)({ naziv: 'Foto 12/14/26, 10:32 AM' }) === t0);
console.log('ok primljene-fotografije');
