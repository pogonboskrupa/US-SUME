// =====================================================================
// Dio 3 — dijeljeni crash tajmer i bačen rad u GPS vrućem putu (v1.6.2).
// Pokretanje:  node tests/js/vruci-put.test.js
// ---------------------------------------------------------------------
// 1) _crashSaveTimer je JEDAN interval koji čuva I vlaku I trag. Oba stopa
//    (stopRec, fabSnimTrag) su ga gasila BEZUSLOVNO, pa je snimanje koje je
//    ostalo aktivno gubilo 30-sekundnu crash-zaštitu — tiho, do kraja dana.
// 2) (uklonjeno u v6.4.6 — updOvl je punio element koji se nikad ne prikaže)
// 3) rndList() se u istom otkucaju crtao i kad tab Vlake nije otvoren.
//
// Testira se STVARNI kod izvučen iz index.html.
// =====================================================================
'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const HTML = require('./_izvor').izvor();
const BEZ_KOM = HTML.split('\n').map(r => r.replace(/^\s*\/\/.*$/, '')).join('\n');

function extractFn(name, src) {
  const h = src || HTML;
  let start = h.indexOf('async function ' + name + '(');
  if (start < 0) start = h.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('nije nađena funkcija ' + name);
  let i = h.indexOf('(', start), par = 0;
  for (; i < h.length; i++) {
    if (h[i] === '(') par++;
    else if (h[i] === ')') { par--; if (par === 0) { i++; break; } }
  }
  i = h.indexOf('{', i);
  let depth = 0;
  for (; i < h.length; i++) {
    if (h[i] === '{') depth++;
    else if (h[i] === '}') { depth--; if (depth === 0) return h.slice(start, i + 1); }
  }
  throw new Error('nezatvorena funkcija ' + name);
}

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); console.log('  ✔ ' + name); pass++; }
  catch (e) { fail++; console.log('  ✘ ' + name + '\n      ' + e.message); }
}

console.log('Dijeljeni crash tajmer — ne smije stati dok drugo snima:');

function crashApi(recOn, tragOn) {
  const stanje = { stopljen: false };
  const src = extractFn('_crashStopIfIdle');
  const api = new Function('recOn', '_tragOn', '_crashStopTimer',
    src + '\nreturn { _crashStopIfIdle };')(recOn, tragOn, () => { stanje.stopljen = true; });
  api._crashStopIfIdle();
  return stanje.stopljen;
}

t('KLJUČNO: vlaka stala, trag i dalje snima → tajmer OSTAJE', () => {
  assert.strictEqual(crashApi(false, true), false,
    'gašenje tajmera ostavlja trag bez auto-save-a; poslije ubijenog procesa ' +
    '_crashCheck "oporavi" snimak od trenutka kad je vlaka stala');
});

t('trag stao, vlaka i dalje snima → tajmer OSTAJE', () => {
  assert.strictEqual(crashApi(true, false), false);
});

t('oba stala → tajmer se gasi (inače kuca do kraja sesije)', () => {
  assert.strictEqual(crashApi(false, false), true);
});

t('oba još snimaju → tajmer ostaje', () => {
  assert.strictEqual(crashApi(true, true), false);
});

t('stopRec gasi tajmer kroz _crashStopIfIdle, ne bezuslovno', () => {
  const src = extractFn('stopRec');
  assert.ok(/_crashStopIfIdle\(\)/.test(src), 'stopRec mora zvati _crashStopIfIdle');
  assert.ok(!/^\s*_crashStopTimer\(\);/m.test(src),
    'bezuslovan _crashStopTimer() u stopRec gasi i trag koji još snima');
});

t('trag stop gasi tajmer kroz _crashStopIfIdle, ne bezuslovno', () => {
  const src = extractFn('fabSnimTrag');
  assert.ok(/_crashStopIfIdle\(\)/.test(src), 'fabSnimTrag mora zvati _crashStopIfIdle');
  assert.ok(!/_crashStopTimer\(\)/.test(src),
    'bezuslovan _crashStopTimer() u fabSnimTrag gasi i vlaku koja još snima');
});

t('_crashStopIfIdle se zove TEK poslije spuštanja zastavice (čita živo stanje)', () => {
  const src = extractFn('stopRec');
  const iFlag = src.indexOf('recOn = false');
  const iStop = src.indexOf('_crashStopIfIdle()');
  assert.ok(iFlag > -1 && iStop > iFlag,
    'poziv prije `recOn = false` bi uvijek vidio recOn:true i nikad ne bi ugasio tajmer');
});

console.log('\nrndList — ne crta se dok tab Vlake nije otvoren:');

t('KLJUČNO: otkucaj crta listu SAMO na tabu Vlake', () => {
  const src = extractFn('_scheduleOvlRnd');
  assert.ok(/_activeTab === 'vlake'/.test(src) && /rndList\(\)/.test(src),
    'rndList u vrućem putu mora biti uslovljen aktivnim tabom');
});

t('ponašanje otkucaja: van taba ništa, na tabu lista', () => {
  const src = extractFn('_scheduleOvlRnd');
  function pusti(tab) {
    const zvano = [];
    let tajmer = 0;
    const api = new Function('_ovlRndTimer', 'setTimeout', 'rndList', '_activeTab',
      src + '\nreturn { _scheduleOvlRnd };')(
        tajmer, fn => { fn(); return 1; },
        () => zvano.push('rndList'), tab);
    api._scheduleOvlRnd();
    return zvano;
  }
  assert.deepStrictEqual(pusti('karta'), [],
    'tokom snimanja je korisnik na Karti — lista se ne smije crtati');
  assert.deepStrictEqual(pusti('vlake'), ['rndList']);
});

t('rndList ne baca kad #vl još ne postoji (switchTab je zove pri pokretanju)', () => {
  const src = extractFn('rndList');
  const iGuard = src.indexOf('if (!el) return;');
  const iUpis = src.indexOf("el.innerHTML=''");
  assert.ok(iGuard > -1 && iGuard < iUpis,
    'bez ove provjere bi ulazak u tab prije nego je markup isparsiran oborio ' +
    'cijelo pokretanje — dokumentovana zamka v3.102.2');
});

t('switchTab osvježava listu pri ulasku u tab Vlake', () => {
  const i = HTML.indexOf("} else if (tab==='vlake') {");
  assert.ok(i > -1, 'nije nađena grana taba Vlake u switchTab');
  const grana = HTML.slice(i, HTML.indexOf("} else if (tab==='projekat')", i));
  assert.ok(/rndList\(\);/.test(grana),
    'bez ovoga bi lista pri povratku pokazivala stanje od prije snimanja');
});

console.log('\nMrtav kod — uklonjeni preteče koje ništa ne zove:');

['fabSnimVlaku', 'mojaLokacija', 'togSnimTrag', 'nacrtajVlaku', 'toggleOvl'].forEach(f => {
  t(f + ' je uklonjen (žive zamjene: fabSnimTrag/fabLokacija/_projQuickRec)', () => {
    assert.strictEqual((HTML.match(new RegExp('\\b' + f + '\\b', 'g')) || []).length, 0,
      f + ' se i dalje pojavljuje u fajlu');
  });
});

t('žive zamjene su i dalje ožičene na dugmad', () => {
  ['fabSnimTrag()', 'fabLokacija()'].forEach(f => {
    assert.ok(HTML.includes('onclick="' + f + '"') || HTML.includes('onclick="if(_pratiKlik())' + f + '"'),
      f + ' više nije ožičen ni na jedno dugme — uklonjeno je previše');
  });
});

console.log('\n' + pass + ' prošlo, ' + fail + ' palo');
process.exit(fail ? 1 : 0);
