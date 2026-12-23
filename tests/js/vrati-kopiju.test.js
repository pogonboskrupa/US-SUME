'use strict';
// Rezervna kopija (_exportFieldRecovery) se mogla napraviti, ali ničim vratiti. Ovdje: vraćanje samo dodaje
// ono što nedostaje, odbija tuđu/oštećenu kopiju i pri punoj memoriji ostavlja sve kako je bilo.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
function okruzenje(pocetno = {}, kvota) {
  const data = new Map(Object.entries(pocetno)), poruke = [], stanje = { reload: 0, uvoz: 0, pitanje: '' };
  const c = {
    sbUser: { id: 'A' }, recOn: false, _tragOn: false, _dozGpsOn: false, LOCAL_VLAKE_KEY: 'vlake', _TRAG_REG_KEY: 'trag', _MSR_REG_KEY: 'msr',
    _TACKE_KEY: 'tacke', _FOTO_KEY: 'foto', _GUIDE_ROUTES_KEY: 'rute', _OL: { QUEUE: 'red', PROJEKTI: 'proj' },
    _dlgConfirm: async t => { stanje.pitanje = t; return true; }, FieldStore: { importOwner: async () => { stanje.uvoz++; } },
    showToast: t => poruke.push(t), location: { reload: () => stanje.reload++ },
    localStorage: { getItem: k => data.get(k) ?? null, removeItem: k => data.delete(k),
      setItem(k, v) { if (kvota && k === kvota && v.length > 200) throw Error('quota'); data.set(k, v); } }
  };
  vm.createContext(c); vm.runInContext(fs.readFileSync(__dirname + '/../../static/js/field-tools.js', 'utf8'), c);
  return { c, data, poruke, stanje, vrati: o => c.vratiKopiju({ text: async () => typeof o === 'string' ? o : JSON.stringify(o) }) };
}
const pts = [{ la: 44.9, lo: 16 }, { la: 44.91, lo: 16.01 }], J = JSON.stringify;
const kopija = values => ({ version: 1, uid: 'A', values });
(async () => {
  // 1) novi telefon: sve se vraća
  let h = okruzenje();
  await h.vrati(kopija({ vlake: J([{ nm: 'T1', projekt_id: 'P', pts }]), trag: J([{ id: 't1', pts: [[44.9, 16]] }]), tacke: J([{ la: 1, lo: 2, ts: 5, nm: 'Vozilo' }]),
    proj: J({ ts: 1, data: [{ id: 'P', odjel: '105' }] }), red: J([{ _qid: 'q1', type: 'upsert_vlaka' }]), fieldStore: { points: [{}], sessions: [], pending: [] } }));
  assert.equal(JSON.parse(h.data.get('vlake')).length, 1); assert.equal(JSON.parse(h.data.get('proj')).data[0].odjel, '105');
  assert.equal(JSON.parse(h.data.get('tacke'))[0].nm, 'Vozilo'); assert.equal(h.stanje.uvoz, 1); assert.equal(h.stanje.reload, 1);
  assert.match(h.stanje.pitanje, /vlaka: 1/); assert.match(h.stanje.pitanje, /tragova: 1/);
  // 2) noviji zapis na telefonu ostaje; ista vlaka poslije slanja ima ID, u kopiji ga nema
  h = okruzenje({ vlake: J([{ id: 's9', nm: 'T1', projekt_id: 'P', pts: [...pts, { la: 45, lo: 16 }] }]) });
  await h.vrati(kopija({ vlake: J([{ id: null, nm: 'T1', projekt_id: 'P', pts }, { nm: 'T2', projekt_id: 'P', pts }]) }));
  const v = JSON.parse(h.data.get('vlake')); assert.deepEqual(v.map(x => x.nm), ['T1', 'T2']); assert.equal(v[0].pts.length, 3);
  // 3) ništa novo → bez pitanja i bez ponovnog otvaranja
  h = okruzenje({ trag: J([{ id: 't1' }]) }); await h.vrati(kopija({ trag: J([{ id: 't1' }]) }));
  assert.equal(h.stanje.reload, 0); assert.match(h.poruke.at(-1), /već na telefonu/);
  // 4) tuđa, oštećena, neispravna geometrija, snimanje u toku
  h = okruzenje(); await h.vrati({ ...kopija({ trag: J([{ id: 1 }]) }), uid: 'B' }); assert.match(h.poruke.at(-1), /drugom korisniku/); assert.equal(h.data.size, 0);
  await h.vrati('{pola'); assert.match(h.poruke.at(-1), /oštećen/); await h.vrati({ a: 1 }); assert.match(h.poruke.at(-1), /nije rezervna kopija/);
  await h.vrati(kopija({ vlake: J([{ nm: 'T1', pts: [{ la: null, lo: 1 }] }]) })); assert.equal(h.data.has('vlake'), false);
  h.c.recOn = true; await h.vrati(kopija({ trag: J([{ id: 1 }]) })); assert.match(h.poruke.at(-1), /završi snimanje/); assert.equal(h.data.size, 0);
  // 5) puna memorija usred upisa: sve ostaje kao prije
  h = okruzenje({ vlake: '[]', trag: J([{ id: 'star' }]) }, 'trag');
  await h.vrati(kopija({ vlake: J([{ nm: 'T1', projekt_id: 'P', pts }]), trag: J([{ id: 'n', x: 'y'.repeat(300) }]) }));
  assert.deepEqual(Object.fromEntries(h.data), { vlake: '[]', trag: J([{ id: 'star' }]) }); assert.match(h.poruke.at(-1), /ništa nije promijenjeno/); assert.equal(h.stanje.reload, 0);
  // 6) dugme postoji i čita baš format koji aplikacija pravi
  const g = require('./_izvor').izvor(); assert.match(g, /onclick="vratiKopijuIzaberi\(\)"/); assert.match(g, /JSON\.stringify\(\{ version:1, uid:sbUser\?\.id, values \}/);
  console.log('vrati-kopiju: ok');
})().catch(e => { console.error(e); process.exitCode = 1; });
