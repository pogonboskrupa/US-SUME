// Pregled kao (admin): uloga-funkcije prate simulaciju, ali samo za pravog admina.
const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
function fn(ime) { const i = src.indexOf('function ' + ime + '('); assert(i >= 0, ime); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } }
function sandbox(profil, pregled) {
  const code = 'var sbProfile=P;var _pregledKao=V;' + ['_stvarnoAdmin', '_pregledAktivan', 'isSpd', 'isAdmin', 'isSpdField', 'isReadOnly'].map(fn).join('\n') +
    ';return {isSpd,isAdmin,isSpdField,isReadOnly,_pregledAktivan};';
  return new Function('P', 'V', code)(profil, pregled);
}
const adm = { is_admin: true, sumarija: 'ŠPD US ŠUME' };
let r = sandbox(adm, '');
assert(r.isAdmin() && r.isSpd() && r.isReadOnly() && !r.isSpdField());
r = sandbox(adm, 'projektant');
assert(!r.isAdmin() && !r.isSpd() && !r.isReadOnly() && !r.isSpdField(), 'projektant: može uređivati');
r = sandbox(adm, 'teren');
assert(!r.isAdmin() && r.isSpd() && r.isSpdField() && r.isReadOnly(), 'teren');
r = sandbox({ is_admin: false, sumarija: 'Cazin' }, 'teren');
assert(!r.isSpd() && !r._pregledAktivan(), 'običan korisnik ne može simulirati');
assert(/id="menu-pregled-item"/.test(require('fs').readFileSync(__dirname + '/../../index.html', 'utf8')));
console.log('pregled-kao OK');
