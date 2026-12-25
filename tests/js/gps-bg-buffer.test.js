// =====================================================================
// Testovi za NATIVE GPS BAFER — snimanje koje teče dok je app zatvorena.
// Pokretanje:  node tests/js/gps-bg-buffer.test.js
// ---------------------------------------------------------------------
// Zašto ovaj test postoji: GpsService (foreground servis) nastavi prikupljati
// GPS fiksove u fajl i kad OEM battery manager ubije CIJELI proces usred
// snimanja. Ali do v3.115.0 je jedini pozivalac drain-a bio `visibilitychange`
// — a ponovno otvaranje app-a poslije ubijenog procesa je HLADAN START:
// stranica se učita već vidljiva, pa taj event NIKAD ne opali. Sve što je
// servis snimio dok je app bio mrtav ostajalo je u fajlu i bilo TRAJNO
// obrisano pri sljedećem startRecording() (clearBuffer u GpsService).
//
// Ovi testovi čuvaju da _crashCheck povuče bafer i dopuni oporavljeni
// trag/vlaku, i da se bafer ne "prelije" u pogrešnu sesiju.
//
// Testira se STVARNI izvorni kod — funkcije se izvlače direktno iz index.html.
// =====================================================================
'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const HTML = require('./_izvor').izvor();

function extractFn(name) {
  const re = new RegExp('function ' + name + '\\(');
  const start = HTML.search(re);
  assert.ok(start >= 0, 'nije nađena funkcija ' + name + ' u index.html');
  let fstart = HTML.indexOf('function', start);
  if (HTML.slice(Math.max(0, fstart - 6), fstart) === 'async ') fstart -= 6;
  let i = HTML.indexOf('{', fstart), depth = 0;
  for (; i < HTML.length; i++) {
    if (HTML[i] === '{') depth++;
    else if (HTML[i] === '}') { depth--; if (depth === 0) return HTML.slice(fstart, i + 1); }
  }
  throw new Error('nezatvorena funkcija ' + name);
}

let pass = 0, fail = 0;
const _async = [];
function t(name, fn) {
  try {
    const r = fn();
    if (r && typeof r.then === 'function') { _async.push({ name, p: r }); return; }
    pass++; console.log('  ✔ ' + name);
  } catch (e) { fail++; console.log('  ✘ ' + name + '\n      ' + e.message); }
}

// ── _nativeBufUzmi: čita i (na Java strani) briše bafer ────────────────────
console.log('_nativeBufUzmi — jedno trajno čitanje:');

const SRC_UZMI = extractFn('_nativeBufUzmi');
function makeUzmi(bridge, failStorage = false) {
  const store = new Map();
  const localStorage = {
    getItem: k => store.get(k) || null,
    setItem: (k,v) => { if (failStorage) throw new Error('quota'); store.set(k,v); },
    removeItem: k => store.delete(k)
  };
  const adapted = !bridge?.readNativeBuffer ? bridge : {
    readNativeBuffer: () => {
      let raw = bridge.readNativeBuffer();
      try { raw = JSON.parse(raw).map(p => JSON.stringify(p)).join('\n'); } catch(e) {}
      return JSON.stringify({token:'batch',raw:raw || ''});
    },
    ackNativeBuffer: () => { if (bridge.ackNativeBuffer) bridge.ackNativeBuffer(); }
  };
  return new Function('AndroidGps','localStorage', SRC_UZMI + '\nreturn _nativeBufUzmi;')(adapted,localStorage);
}

t('bez native mosta (webapp) vraća prazno, ne baca', () => {
  assert.deepStrictEqual(makeUzmi(undefined)(), []);
  assert.deepStrictEqual(makeUzmi({})(), []);
});

t('tačke se vraćaju SORTIRANE po vremenu (fajl se piše redom pisanja, ne vremena)', () => {
  const raw = JSON.stringify([
    { la: 44.9, lo: 16.2, ac: 5, al: 300, sp: 1, t: 300 },
    { la: 44.9, lo: 16.2, ac: 5, al: 300, sp: 1, t: 100 },
    { la: 44.9, lo: 16.2, ac: 5, al: 300, sp: 1, t: 200 },
  ]);
  const pts = makeUzmi({ readNativeBuffer: () => raw })();
  assert.deepStrictEqual(pts.map(p => p.t), [100, 200, 300]);
});

t('zapisi bez upotrebljivog vremena se odbacuju (pola reda pri ubijanju procesa)', () => {
  const raw = JSON.stringify([
    { la: 44.9, lo: 16.2, t: 100 },
    { la: 44.9, lo: 16.2 },          // bez t
    null,
    { la: 44.9, lo: 16.2, t: 'x' },  // t nije broj
  ]);
  assert.strictEqual(makeUzmi({ readNativeBuffer: () => raw })().length, 1);
});

t('korumpiran/prazan sadržaj ne ruši oporavak', () => {
  assert.deepStrictEqual(makeUzmi({ readNativeBuffer: () => '{nije json' })(), []);
  assert.deepStrictEqual(makeUzmi({ readNativeBuffer: () => '' })(), []);
  assert.deepStrictEqual(makeUzmi({ readNativeBuffer: () => '[]' })(), []);
  // v3.4.6: pad mosta NE ruši oporavak (ranije je bacao pa se isti dijalog vraćao pri svakom pokretanju)
  assert.deepStrictEqual(makeUzmi({ readNativeBuffer: () => { throw new Error('most pao'); } })(), []);
});

t('most se pita SAMO JEDNOM po pozivu (paket ostaje pending do ack-a)', () => {
  let n = 0;
  const fn = makeUzmi({ readNativeBuffer: () => { n++; return '[]'; } });
  fn();
  assert.strictEqual(n, 1);
});

// ── _crashCheck: hladan start poslije ubijenog procesa ─────────────────────
console.log('_crashCheck — dopuna oporavljenog snimanja iz native bafera:');

const SRC_CRASH = [
  extractFn('dst'),
  extractFn('_nativeBufUzmi'),
  extractFn('_nativeRijetko'),
  extractFn('_crashClearVlaka'),
  extractFn('_crashClearTrag'),
  extractFn('_crashCheck'),
  extractFn('_tragKrajIzSnimka'), 'function _nativeJournalSiroce() { return false; }',
  extractFn('_recoverVlakaSnapshot'),
  extractFn('_saveLocalVlake'),
  extractFn('_nativeBufPotvrdi'),
  extractFn('_uPauziIntervalu'),
  extractFn('_pauziUcitajSnimljene'),
  extractFn('_vlakaZaOporavak'),
  extractFn('_vlakaOporavakKandidati'),
  // Filtriranje je posao živog puta (vlaka-snimanje-615.py); ovdje je bitno ŠTA stigne do njega.
  'async function _vlakaDopuniOporavak(i, k) { k.forEach(p => vlake[i].pts.push({ la: p.la, lo: p.lo, al: p.al })); return k.length; }',
  'const _VL_NASTAVI_MS = 7200000, fmtL = String, calcL = () => 0; let recPaused = false; function _vlakaNastaviOporavak() { return false; } let _vlNeup = []; const _vlOdlazakKorak = {};',
].join('\n');

function makeCrash({ snapV = null, snapT = null, buf = [], potvrdi = true, pauze = null, vlake = [] }) {
  const store = {
    'tvlake_crash_pauze': pauze ? JSON.stringify(pauze) : null,
    'tvlake_crash_vlaka_v2': snapV ? JSON.stringify(snapV) : null,
    'tvlake_crash_trag_v2':  snapT ? JSON.stringify(snapT) : null,
  };
  const stanje = { vlake, dodane: [], toasts: [], drainPozvan: 0, bg: [] };

  const sandbox = {
    _CRASH_VLAKA_KEY: 'tvlake_crash_vlaka_v2',
    _CRASH_TRAG_KEY:  'tvlake_crash_trag_v2',
    _PAUZE_KEY: 'tvlake_crash_pauze',
    _pauziResetuj: w => { w.length = 0; }, _tragPauseWin: [],
    gpsOn: true, startGPS: () => {}, _bgRecStart: l => stanje.bg.push(l), _crashTragTekst: () => '{}',
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      removeItem: k => { store[k] = null; },
      setItem: (k, v) => { store[k] = v; },
    },
    AndroidGps: { readNativeBuffer: () => { stanje.drainPozvan++; return JSON.stringify({token:'test-batch',raw:buf.map(p=>JSON.stringify(p)).join('\n')}); }, ackNativeBuffer:()=>true },
    _dlgConfirm: async () => potvrdi,
    showToast: (m) => stanje.toasts.push(m),
    // vlaka grana
    vlake: stanje.vlake,
    window: {
      addV: (color) => { stanje.vlake.push({ color, nm: '', br: '', pts: [], poly: { addLatLng(){} } }); },
      selI: () => {},
    },
    LOCAL_VLAKE_KEY: 'tvlake_local_vlake',
    sbFlushVlaka: async () => {},
    getVlakaWeight: () => 3, getVlakaDashArray: () => null, _vlakeRenderer: {},
    _escHtml: s => s, attachPolyClick: () => {},
    dst: (la1, lo1, la2, lo2) => Math.hypot((la1 - la2) * 111000, (lo1 - lo2) * 78000),
    // trag grana
    map: { removeLayer(){} },
    L: { polyline: () => ({ addTo(){return this;}, bindTooltip(){return this;}, addLatLng(){}, setLatLngs(){} }) },
    _tragLiveClear: () => {},
    _tragLiveMeta: null,
    _tragLiveStil: () => ({}),
    _zivaRenderer: () => null,
    _tragRetraceReset: () => {},
    _lineStyle: { tragW: 3 },
    _updFabVisibility: () => {},
    _updTragStats: () => {},
    _terenUpdTragUI: undefined,
    _crashStartTimer: () => {},
    document: { getElementById: () => null },
    // _crashCheck REBIND-uje _tragPts/_tragOn (to su parametri sandbox funkcije),
    // pa se unutrašnje stanje ne može posmatrati izvana. Zato mock bilježi u
    // DIJELJENI niz: predmet ovog testa je da li bufferovani fiksovi UOPŠTE
    // stignu do _addTragPoint i sa kojim vrijednostima. Filtriranje po tačnosti
    // i speed-gate su posao pravog _addTragPoint (živi put ih već pokriva).
    _addTragPoint: (la, lo, ac, al, sp, ts) => { stanje.dodane.push({ la, lo, ac, al, sp, ts }); },
    _tragPts: [], _tragLine: null, _tragOn: false, _tragPaused: false,
    _tragBuf: [], _tragLastT: 0, _tragLastMoveT: 0,
    Date, Math, JSON,
  };
  // `window.addV/selI` se u kodu destrukturira iz window
  sandbox.addV = sandbox.window.addV;
  sandbox.selI = sandbox.window.selI;

  const keys = Object.keys(sandbox);
  const api = new Function(...keys,
    SRC_CRASH + '\nreturn { _crashCheck, vidi: () => ({ tragOn: _tragOn, tragLastT: _tragLastT }) };'
  )(...keys.map(k => sandbox[k]));
  return { fn: api._crashCheck, vidi: api.vidi, sandbox, stanje };
}

t('TRAG: fiksovi snimljeni dok je app bila mrtva stižu u snimanje', async () => {
  const t0 = 1_000_000;
  const { fn, vidi, stanje } = makeCrash({
    snapT: { ts: t0, pts: [[44.900, 16.200, 300, t0 - 2000], [44.901, 16.201, 300, t0]] },
    buf: [
      { la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 },
      { la: 44.903, lo: 16.203, ac: 6, al: 300, sp: 1, t: t0 + 4000 },
      { la: 44.904, lo: 16.204, ac: 6, al: 300, sp: 1, t: t0 + 6000 },
    ],
  });
  await fn();
  assert.strictEqual(stanje.dodane.length, 3, 'dobijeno: ' + stanje.dodane.length);
  assert.strictEqual(vidi().tragOn, true, 'snimanje se mora nastaviti');
});

t('TRAG: fiksovi nose STVARNI historijski timestamp (inače speed-gate odbije sve)', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapT: { ts: t0, pts: [[44.900, 16.200, 300, t0]] },
    buf: [{ la: 44.902, lo: 16.202, ac: 6, al: 301, sp: 1.5, t: t0 + 2000 }],
  });
  await fn();
  assert.strictEqual(stanje.dodane.length, 1);
  const d = stanje.dodane[0];
  assert.strictEqual(d.ts, t0 + 2000, 'mora proslijediti vrijeme iz bafera, ne Date.now()');
  assert.strictEqual(d.ac, 6);
  assert.strictEqual(d.al, 301);
  assert.strictEqual(d.sp, 1.5);
});

t('TRAG: fiksovi stariji od zadnje snimljene tačke se NE dupliraju', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapT: { ts: t0, pts: [[44.900, 16.200, 300, t0]] },
    buf: [
      { la: 44.899, lo: 16.199, ac: 6, al: 300, sp: 1, t: t0 - 5000 },  // stariji — preskoči
      { la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 },
    ],
  });
  await fn();
  assert.strictEqual(stanje.dodane.length, 1, 'samo noviji smije proći');
  assert.strictEqual(stanje.dodane[0].ts, t0 + 2000);
});

t('VLAKA: dopunjena fiksovima novijim od zadnjeg auto-save-a', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapV: { ts: t0, nm: 'T1', color: '#f97316', pts: [[44.900, 16.200, 300], [44.901, 16.201, 300]] },
    buf: [
      { la: 44.8995, lo: 16.1995, ac: 6, al: 300, sp: 1, t: t0 - 9000 }, // prije snimka — preskoči
      { la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 },
      { la: 44.903, lo: 16.203, ac: 6, al: 300, sp: 1, t: t0 + 4000 },
    ],
  });
  await fn();
  assert.strictEqual(stanje.vlake.length, 1);
  assert.strictEqual(stanje.vlake[0].pts.length, 4, 'dobijeno: ' + stanje.vlake[0].pts.length);
  assert.ok(stanje.toasts.some(m => /iz pozadinskog snimanja/.test(m)),
    'korisnik mora vidjeti da je dio tačaka došao iz pozadine: ' + JSON.stringify(stanje.toasts));
});

t('VLAKA: fiks sa katastrofalnom tačnošću (ac>50) se odbacuje pri dopuni', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapV: { ts: t0, nm: 'T1', pts: [[44.900, 16.200, 300]] },
    buf: [{ la: 44.95, lo: 16.25, ac: 500, al: 300, sp: 1, t: t0 + 2000 }],
  });
  await fn();
  assert.strictEqual(stanje.vlake[0].pts.length, 1, 'ac=500 ne smije ući u vlaku');
});

t('VLAKA: bez ijedne tačke iz bafera poruka NE spominje pozadinsko snimanje', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapV: { ts: t0, nm: 'T1', pts: [[44.900, 16.200, 300]] },
    buf: [],
  });
  await fn();
  assert.ok(stanje.toasts.some(m => /Oporavljena vlaka/.test(m)));
  assert.ok(!stanje.toasts.some(m => /iz pozadinskog snimanja/.test(m)));
});

t('bafer se povuče (i odbaci) i kad korisnik ODBIJE oporavak — ne curi u sljedeće snimanje', async () => {
  const t0 = 1_000_000;
  const { fn, stanje, sandbox } = makeCrash({
    snapT: { ts: t0, pts: [[44.900, 16.200, 300, t0]] },
    buf: [{ la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 }],
    potvrdi: false,
  });
  await fn();
  assert.strictEqual(stanje.drainPozvan, 1, 'bafer mora biti pročitan (dakle i obrisan)');
  assert.strictEqual(sandbox._tragPts.length, 0, 'ništa se ne smije oporaviti');
});

t('nema nedovršenog snimanja → bafer se NE dira (nema šta da mu se doda)', async () => {
  const { fn, stanje } = makeCrash({ buf: [{ la: 44.9, lo: 16.2, ac: 5, al: 300, sp: 1, t: 1 }] });
  await fn();
  assert.strictEqual(stanje.drainPozvan, 0);
});

t('native ack se NE šalje ako lokalni journal nije upisan', () => {
  let ack = 0;
  const fn = makeUzmi({readNativeBuffer:()=>JSON.stringify([{la:44,lo:16,t:1}]),ackNativeBuffer:()=>ack++}, true);
  assert.doesNotThrow(fn); assert.equal(ack,0);   // v3.4.6: ne baca, a native fajl ostaje nepotvrđen
});
t('oporavak čuva al i projekt i stvarno piše lokalni keš', async () => {
  const {fn,stanje,sandbox} = makeCrash({snapV:{nm:'T1',ts:1,projektId:'p1',pts:[[44,16,600],[44.01,16.01,610]]}});
  await fn();
  assert.equal(stanje.vlake[0].pts[0].al,600);
  assert.equal(stanje.vlake[0].projektId,'p1');
  const saved = JSON.parse(sandbox.localStorage.getItem('tvlake_local_vlake'));
  assert.equal(saved[0].pts[1].al,610);
  assert.equal(sandbox.localStorage.getItem('tvlake_crash_vlaka_v2'),null);
});
// ── v3.0.1: pauza, rani snimak, spajanje u postojeću vlaku ─────────────────
t('PAUZA: oporavak ne dopunjava tačke snimljene tokom zabilježene pauze (trag i vlaka)', async () => {
  const t0 = 1_000_000;
  const { fn, stanje } = makeCrash({
    snapT: { ts: t0, pts: [[44.900, 16.200, 300, t0]] },
    snapV: { ts: t0, nm: 'T9', pts: [[44.900, 16.200, 300], [44.901, 16.201, 300]] },
    pauze: { trag: [{ start: t0 + 1000, end: null }], vlaka: [{ start: t0 + 3000, end: null }] },
    buf: [
      { la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 },  // trag: u pauzi; vlaka: prije pauze
      { la: 44.903, lo: 16.203, ac: 6, al: 300, sp: 1, t: t0 + 4000 },  // oba u pauzi
    ],
  });
  await fn();
  assert.strictEqual(stanje.dodane.length, 0, 'trag: ništa iz pauze');
  assert.strictEqual(stanje.vlake[0].pts.length, 3, 'vlaka: samo tačka prije pauze');
});
t('RANI SNIMAK: trag bez ijedne tačke se oporavi iz bafera (granica = vrijeme snimka, ne "sada")', async () => {
  const t0 = Date.now() - 3600000;
  const { fn, stanje } = makeCrash({
    snapT: { ts: t0, pts: [] },
    buf: [{ la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 }],
  });
  await fn();
  assert.strictEqual(stanje.dodane.length, 1);
});
t('RANI SNIMAK: vlaka bez tačaka i bez bafera ne ostavlja praznu vlaku', async () => {
  const { fn, stanje, sandbox } = makeCrash({ snapV: { ts: 1_000_000, nm: 'T5', pts: [] } });
  await fn();
  assert.strictEqual(stanje.vlake.length, 0);
  assert.strictEqual(sandbox.localStorage.getItem('tvlake_crash_vlaka_v2'), null);
});
t('DUPLIKAT: oporavak ide u vlaku koja je već u listi, ne pravi "ime ↩ vrijeme" kopiju', async () => {
  const t0 = 1_000_000;
  const postojeca = { nm: 'T1', br: 1, kr: 0, projektId: null, sbId: 's1',
    pts: [{ la: 44.900, lo: 16.200, al: 300 }, { la: 44.901, lo: 16.201, al: 300 }], poly: { setLatLngs() {} } };
  const { fn, stanje } = makeCrash({ vlake: [postojeca],
    snapV: { ts: t0, nm: 'T1', sbId: 's1', pts: [[44.900, 16.200, 300], [44.901, 16.201, 300]] },
    buf: [{ la: 44.902, lo: 16.202, ac: 6, al: 300, sp: 1, t: t0 + 2000 }] });
  await fn();
  assert.strictEqual(stanje.vlake.length, 1);
  assert.strictEqual(stanje.vlake[0].pts.length, 3);
});
t('DUPLIKAT: lokalno noviji rep vlake se ne udvostručuje fiksovima iz bafera', async () => {
  const t0 = 1_000_000;
  const p = (la, lo) => ({ la, lo, al: 300 });
  const postojeca = { nm: 'T1', br: 1, kr: 0, projektId: null,
    pts: [p(44.900, 16.200), p(44.901, 16.201), p(44.902, 16.202)], poly: { setLatLngs() {} } };
  const { fn, stanje } = makeCrash({ vlake: [postojeca],
    snapV: { ts: t0, nm: 'T1', pts: [[44.900, 16.200, 300], [44.901, 16.201, 300]] },
    buf: [{ la: 44.90201, lo: 16.20201, ac: 6, al: 300, sp: 1, t: t0 + 2000 },   // = lokalni rep
          { la: 44.903, lo: 16.203, ac: 6, al: 300, sp: 1, t: t0 + 4000 }] });
  await fn();
  assert.deepStrictEqual(stanje.vlake[0].pts.map(q => q.la), [44.900, 44.901, 44.902, 44.903]);
});

t('neuspješan trajni upis zadržava crash snapshot', async () => {
  const {fn,sandbox,stanje} = makeCrash({snapV:{nm:'T1',ts:1,pts:[[44,16,600]]}});
  const original = sandbox.localStorage.setItem;
  sandbox.localStorage.setItem = (k,v) => { if(k==='tvlake_local_vlake') throw new Error('quota'); original(k,v); };
  await fn(); await fn();
  assert.ok(sandbox.localStorage.getItem('tvlake_crash_vlaka_v2'));
  assert.equal(stanje.vlake.length,1,'ponovni pokušaj ne pravi novu vlaku');
});

(async () => {
  for (const a of _async) {
    try { await a.p; pass++; console.log('  ✔ ' + a.name); }
    catch (e) { fail++; console.log('  ✘ ' + a.name + '\n      ' + e.message); }
  }
  console.log('\n' + pass + ' prošlo, ' + fail + ' palo');
  process.exit(fail ? 1 : 0);
})();

// ── v3.4.6: ponavljajući dijalog "nedovršeno snimanje sa 0 tačaka" ──────────
t('oštećen journal (bez raw / loš JSON) ne baca i ne ponavlja dijalog', () => {
  const mkLS = v => ({ getItem: k => k === 'tvlake_native_journal' ? v : null, setItem() {}, removeItem() {} });
  const f1 = new Function('AndroidGps', 'localStorage', SRC_UZMI + '\nreturn _nativeBufUzmi;')(undefined, mkLS('[{"token":"a"}]'));
  assert.deepStrictEqual(f1(), []);
  const f2 = new Function('AndroidGps', 'localStorage', SRC_UZMI + '\nreturn _nativeBufUzmi;')(undefined, mkLS('{{{'));
  assert.deepStrictEqual(f2(), []);
});
t('snimak sa 0 tačaka i bez native tačaka se tiho čisti, bez dijaloga', async () => {
  const {fn,sandbox} = makeCrash({snapV:{nm:'T1',ts:1,pts:[]}});
  let dijalog = 0; sandbox._dlgConfirm = async () => { dijalog++; return true; };
  await fn();
  assert.equal(dijalog, 0, 'nema dijaloga za prazan snimak');
  assert.equal(sandbox.localStorage.getItem('tvlake_crash_vlaka_v2'), null, 'snimak je očišćen');
});
t('_nativeRijetko: 56 000 fiksova u mjestu → nekoliko tačaka; kretanje i zadnji fiks se čuvaju', () => {
  const fn = new Function(extractFn('_nativeRijetko') + '\nreturn _nativeRijetko;')();
  const stoji = Array.from({ length: 56000 }, (_, i) => ({ t: i, la: 44 + (i % 3) * 1e-7, lo: 16 + (i % 2) * 1e-7 }));
  const r = fn(stoji, 1.5);
  assert(r.length <= 3, 'šum u mjestu se sažima, ostalo ' + r.length);
  assert.strictEqual(r[r.length - 1].t, 55999, 'zadnji fiks ostaje');
  const hoda = Array.from({ length: 100 }, (_, i) => ({ t: i, la: 44 + i * 1e-4, lo: 16 }));   // ~11 m razmaka
  assert.strictEqual(fn(hoda, 1.5).length, 100, 'hodanje se ne rijedi');
});
