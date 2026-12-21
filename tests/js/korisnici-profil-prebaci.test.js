'use strict';
// v5.4.0 — Korisnici: projektant ↔ terenski profil, terenski direktno u šumariju.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
function fn(name) {
  const i = src.indexOf('async function ' + name + '('), j = i >= 0 ? i : src.indexOf('function ' + name + '(');
  assert(j >= 0, name);
  let d = 0, k = src.indexOf('{', j);
  for (let p = k; p < src.length; p++) { if (src[p] === '{') d++; else if (src[p] === '}' && --d === 0) return src.slice(j, p + 1); }
}
const calls = [];
const env = new Function('calls', `
  const sbProfile={is_admin:true},showToast=()=>{},adminLoadUsers=()=>{},_escHtml=s=>String(s),_SUMARIJE=['ŠPD US ŠUME','ŠUMARIJA CAZIN','ŠUMARIJA KLJUČ'];
  let _adminUsers=[{id:'p1',sumarija:'ŠUMARIJA CAZIN',je_vodeci:true},{id:'t1',sumarija:'ŠPD US ŠUME',pripadnost:'ŠUMARIJA KLJUČ'}];
  const sb={rpc:async(n,a)=>{calls.push([n,a]);return {error:null};}};
  let potvrde=0;const _dlgConfirm=async()=>{potvrde++;return true;};
  ${fn('_jeTerenski')}\n${fn('_pripSumarije')}\n${fn('_admProfilHtml')}\n${fn('adminProfilPrebaci')}
  return {_admProfilHtml,adminProfilPrebaci,get potvrde(){return potvrde;}};`)(calls);
(async () => {
  const hp = env._admProfilHtml({ sumarija: 'ŠUMARIJA CAZIN' }, 'p1', 'A');
  assert(/Prebaci u terenski profil/.test(hp) && !/admin-prof-sel/.test(hp), 'projektant: dugme za terenski profil');
  const ht = env._admProfilHtml({ sumarija: 'ŠPD US ŠUME', pripadnost: 'ŠUMARIJA KLJUČ' }, 't1', 'B');
  assert(/admin-prof-sel-t1/.test(ht) && /Prebaci u šumariju/.test(ht), 'terenski: izbor šumarije');
  assert(!/value="ŠPD US ŠUME"/.test(ht) && /value="ŠUMARIJA KLJUČ" selected/.test(ht), 'terenski: bez ŠPD u izboru, pripadnost označena');
  await env.adminProfilPrebaci('p1', 'A', 'ŠPD US ŠUME');
  assert.deepEqual(calls.map(c => c[0]), ['admin_set_vodeci', 'admin_set_sumarija'], 'vodeći se skida prije prelaska u terenski');
  assert.equal(calls[0][1].p_vodeci, false);
  calls.length = 0;
  await env.adminProfilPrebaci('t1', 'B', 'ŠUMARIJA CAZIN');
  assert.deepEqual(calls, [['admin_set_sumarija', { p_user_id: 't1', p_sumarija: 'ŠUMARIJA CAZIN' }]], 'terenski direktno u šumariju');
  console.log('OK korisnici profil');
})().catch(e => { console.error(e); process.exit(1); });
