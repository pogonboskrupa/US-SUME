// v5.5.9: primljena fotografija — sličica u redu, opis tek pri otvaranju slike, kartica pri prijemu, nacrt opisa.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
const css = fs.readFileSync(path.join(__dirname, '../../static/css/field-design.css'), 'utf8');
function fn(name) {
  let i = src.indexOf('async function ' + name + '('); if (i < 0) i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };
const mk = (...imena) => new Function('_escXml', '_fotoOpisNormalizuj', '_porukaXmlTekst', '_FOTO_OPIS_MAX', imena.map(fn).join('\n') + '\nreturn {' + imena.join(',') + '};');

const _escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const norm = t => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, 500);
const unx = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const { _primFotoIzKml } = mk('_primFotoIzKml')(_escXml, norm, unx, 500);

t('iz KML-a fotografije izvlači sliku, opis, vrijeme, odjel i položaj', () => {
  const kml = '<kml><Document><Placemark><description><![CDATA[<img src="data:image/jpeg;base64,AAAA+/=="  width="320"/><p><b>Visok panj</b></p>]]></description>'
    + '<ExtendedData><Data name="Opis"><value>Visok panj, Sanitar &amp; bukva</value></Data><Data name="Vrijeme"><value>14.12.2026 10:32</value></Data><Data name="Odjel"><value>105</value></Data></ExtendedData>'
    + '<Point><coordinates>16.1,44.9,0</coordinates></Point></Placemark></Document></kml>';
  const f = _primFotoIzKml(kml);
  assert.strictEqual(f.slika, 'data:image/jpeg;base64,AAAA+/==');
  assert.strictEqual(f.opis, 'Visok panj, Sanitar & bukva');
  assert.strictEqual(f.vrijeme, '14.12.2026 10:32'); assert.strictEqual(f.odjel, '105');
  assert.strictEqual(f.la, 44.9); assert.strictEqual(f.lo, 16.1);
});
t('KML bez slike nije fotografija; bez opisa je opis prazan', () => {
  assert.strictEqual(_primFotoIzKml('<kml/>'), null);
  assert.strictEqual(_primFotoIzKml('<img src="data:image/png;base64,QQ=="/>').opis, '');
});
t('"Visok panj" je brzi izbor', () => assert(/_FOTO_OPIS_BRZI = \[[^\]]*'Visok panj'/.test(src)));
t('red u listi: sličica + Otvori, a opis se NE ispisuje u redu', () => {
  const f = fn('_primRedHtml');
  assert(/prm-th/.test(f) && /_primFotoOtvori/.test(f) && /x\.foto/.test(f));
  assert(!/\.opis/.test(f), 'opis se vidi tek kad se slika otvori');
});
t('snimanje stavke pravi sličicu samo za fotografiju', () => {
  const f = fn('_primljeniSnimiLokalno');
  assert(/_primFotoIzKml\(sadrzaj\)/.test(f) && /stavka\.foto = \{ thumb/.test(f));
});
t('otvaranje slike šalje opis u poseban red i čita ga iz sačuvanog KML-a', () => {
  const f = fn('_primFotoOtvori');
  assert(/_kmlcGet\('primljeno:' \+ id\)/.test(f) && /_fotoPrikaziSrc\(f\.slika, [^,]+, null, f\.opis(, [^\n]*)?\);/.test(f));
  assert(/_fotoFullOpis\(opis\)/.test(fn('_fotoPrikaziSrc')) && /_fotoFullOpis\(f\.opis\)/.test(fn('openFotoFullscreen')));
  assert(/_fotoFullOpis\(''\)/.test(fn('closeFotoFullscreen')));
});
t('kartica pri prijemu: sličica, Otvori, X; bez opisa; ne pojavljuje se uz otvoren panel', () => {
  const k = fn('_fotoPopup');
  assert(/prm-th-pop/.test(k) && /_primFotoOtvori\(x\.id\)/.test(k) && /por-pop-x" aria-label="Zatvori obavijest"/.test(k));
  assert(!/opis/i.test(k), 'opis se ne ispisuje na kartici');
  const o = fn('_primljeniObavijesti');
  assert(/fotke\.forEach\(_fotoPopup\)/.test(o) && /!document\.getElementById\('primljeni-panel'\)/.test(o));
});
t('modal opisa: sličica, nacrt za istu sliku, pregled "kolega će vidjeti"', () => {
  const f = fn('_fotoOpisPitaj');
  assert(/fop-th/.test(f) && /_fotoOpisNacrt\(ts\)/.test(f) && /Kolega će uz sliku vidjeti/.test(f));
  assert(/_fotoOpisNacrtSpremi\(ts, ''\)/.test(f), 'sačuvan/poslan opis briše nacrt');
  const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  const m = new Function('_fotoOpisNormalizuj', '_FOTO_OPIS_NACRT_KEY', 'localStorage', fn('_fotoOpisNacrt') + fn('_fotoOpisNacrtSpremi') + 'return {_fotoOpisNacrt,_fotoOpisNacrtSpremi};')(norm, 'k', global.localStorage);
  m._fotoOpisNacrtSpremi(5, 'Visok panj'); assert.strictEqual(m._fotoOpisNacrt(5), 'Visok panj'); assert.strictEqual(m._fotoOpisNacrt(6), '');
  m._fotoOpisNacrtSpremi(5, ''); assert.strictEqual(m._fotoOpisNacrt(5), '');
});
t('popup fotografije na karti: opis je naslov iznad slike', () => {
  const i = src.indexOf('foto-opis foto-opis-naslov'), j = src.indexOf('openFotoFullscreen(${fkey}', i);
  assert(i > 0 && j > i, 'opis ide prije slike');
  assert(/\.foto-opis\.foto-opis-naslov/.test(css));
});
console.log(n + ' testova');
