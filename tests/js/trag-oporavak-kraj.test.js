'use strict';
// Oporavak traga poslije ubijenog procesa usred povratka: kraj traga je tamo gdje je korisnik stajao.
const assert = require('node:assert/strict');
const src = require('./_izvor').izvor();
const fn = n => { const m = new RegExp('(?:async )?function ' + n + '\\(').exec(src); assert(m, n); let d = 0, i = src.indexOf('{', m.index + m[0].length - 1); for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && !--d) break; } return src.slice(m.index, i + 1); };
let ok = 0; const t = (n, f) => { f(); ok++; };
const M = 111320, LA = 44.9, kx = Math.cos(LA * Math.PI / 180) * M;
const P = (x, y, t) => [LA + y / M, 16.1 + x / kx, 300, t || 1000, 4];

const env = st => new Function('st', '_tragLiveMeta',
  'let _tragPts = st.pts, _tragRetrace = st.retrace, _tragKand = st.kand;' +
  fn('dst') + fn('_tragKrajSnimka') + fn('_tragKrajIzSnimka') + fn('_crashTragTekst') +
  'return { _tragKrajSnimka, _tragKrajIzSnimka, _crashTragTekst };')(st, null);

t('povratak u toku: snimak nosi tačku NA liniji gdje korisnik stoji (ne okret)', () => {
  const pts = [P(0, 0), P(10, 0), P(20, 0), P(30, 0)];       // okret na 30 m
  const e = env({ pts, retrace: { zadnja: P(12, 0, 5000) }, kand: null });
  const snap = JSON.parse(e._crashTragTekst());
  assert.equal(snap.pts.length, 4);
  assert.deepEqual(snap.kraj, P(12, 0, 5000));
});

t('bez povratka: kraj je zadnji neupisani fiks, a ispod 1,5 m ga nema', () => {
  const pts = [P(0, 0), P(10, 0)];
  assert.deepEqual(env({ pts, retrace: null, kand: P(13, 0, 7000) })._tragKrajSnimka(), P(13, 0, 7000));
  assert.equal(env({ pts, retrace: null, kand: P(10.8, 0) })._tragKrajSnimka(), null);
  assert.equal(env({ pts, retrace: null, kand: null })._tragKrajSnimka(), null);
});

t('snimanje stanja ne mijenja ništa (samo čita)', () => {
  const st = { pts: [P(0, 0), P(10, 0)], retrace: { zadnja: P(5, 0), sidro: P(5, 0), br: 2 }, kand: null };
  const prije = JSON.stringify(st);
  const e = env(st); e._crashTragTekst(); e._crashTragTekst();
  assert.equal(JSON.stringify(st), prije);
});

t('oporavak: kraj se dodaje samo kad je ispravan i razumno blizu', () => {
  const e = env({ pts: [], retrace: null, kand: null });
  const pts = [P(0, 0), P(30, 0)];
  assert.deepEqual(e._tragKrajIzSnimka({ kraj: P(12, 0, 5000) }, pts), P(12, 0, 5000));
  assert.equal(e._tragKrajIzSnimka({ kraj: P(30.5, 0) }, pts), null);    // šum
  assert.equal(e._tragKrajIzSnimka({ kraj: P(500, 0) }, pts), null);     // nevjerovatno daleko
  assert.equal(e._tragKrajIzSnimka({ kraj: [NaN, 1] }, pts), null);
  assert.equal(e._tragKrajIzSnimka({ kraj: 'x' }, pts), null);
  assert.equal(e._tragKrajIzSnimka({}, pts), null);                       // stari snimak bez polja
  assert.equal(e._tragKrajIzSnimka(null, pts), null);
  assert.equal(e._tragKrajIzSnimka({ kraj: P(12, 0) }, []), null);
});

t('kod: oporavak dodaje kraj PRIJE postavljanja baze povratka', () => {
  const i = src.indexOf('_tragPts = snapT.pts;');
  const dodaj = src.indexOf('_tragKrajIzSnimka(snapT, _tragPts)', i);
  const baza = src.indexOf('_tragRetraceReset(_tragPts.length - 1)', i);
  assert(i > 0 && dodaj > i && baza > dodaj, 'redoslijed');
});
console.log(ok + ' prošlo, 0 palo');
