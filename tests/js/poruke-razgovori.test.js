// v5.6.0: razgovori po kolegi u kartici Poruke, nepročitano po razgovoru, nacrt po kolegi, Foto filter.
const assert = require('assert');
const src = require('./_izvor').izvor();
function fn(name) {
  let i = src.indexOf('function ' + name + '('); assert(i >= 0, name);
  let d = 0;
  for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
}
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };
const razg = new Function(fn('_porukaJe') + fn('_primRazgovori') + ';return _primRazgovori;')();

t('primljeno i poslano se spajaju po kolegi, od najstarije', () => {
  const sve = [
    { id: 'm1', vrsta: 'kml', naziv: '✉ Stižem', poruka: 'Stižem za 10 min', od: 'k1', odIme: 'Ana Anić', t: 100, vidjeno: false },
    { id: 'm2', vrsta: 'kml', naziv: '✉ Gdje?', poruka: 'Gdje si?', od: 'k2', odIme: 'Edin Edić', t: 50, vidjeno: true },
    { id: 'f1', vrsta: 'trag', naziv: 'Trag', od: 'k1', odIme: 'Ana Anić', t: 300, vidjeno: false }];
  const posl = [{ t: 200, vrsta: 'kml', naziv: '✉ Čekam', kome: 'Ana Anić', ids: ['k1'], imena: ['Ana Anić'], tekst: 'Čekam kod rampe, pun tekst' },
    { t: 400, vrsta: 'trag', naziv: 'Trag jutro', kome: 'Ana Anić', ids: ['k1'] }];
  const r = razg(sve, posl, []);
  assert.deepStrictEqual(r.map(x => x.id), ['k1', 'k2'], 'zadnja poruka određuje redoslijed');
  assert.deepStrictEqual(r[0].poruke.map(p => p.smjer + ':' + p.tekst), ['in:Stižem za 10 min', 'out:Čekam kod rampe, pun tekst']);
  assert.strictEqual(r[0].nepr, 1); assert.strictEqual(r[1].nepr, 0);
  assert(!r[0].poruke.some(p => /Trag/.test(p.tekst)), 'fajlovi nisu poruke');
});
t('stari zapis poslanog bez ID-ja se veže po imenu, šifra i "svima" ne', () => {
  const posl = [{ t: 5, vrsta: 'kml', naziv: '✉ Stari tekst', kome: 'Ana Anić, Nepoznat Neko' },
    { t: 6, vrsta: 'kml', naziv: '✉ Šifrom', kome: '🔑 šifra ABCD2345' }, { t: 7, vrsta: 'kml', naziv: '✉ Svima', kome: '📣 svi korisnici (12)' }];
  const r = razg([], posl, [{ id: 'k1', ime: 'Ana Anić' }]);
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].id, 'k1'); assert.strictEqual(r[0].poruke[0].tekst, 'Stari tekst');
});
t('poruka bez pošiljaoca je razgovor bez odgovora', () => {
  const r = razg([{ id: 'x', vrsta: 'kml', naziv: '✉ A', poruka: 'A', od: null, odIme: 'Admin', t: 1 }], [], []);
  assert.strictEqual(r[0].id, 'ime:admin'); assert.strictEqual(r[0].mozeOdg, false);
});
t('ime razgovora iz kolega kad ga zapis nema', () => {
  const r = razg([], [{ t: 1, vrsta: 'kml', naziv: '✉ X', kome: '', ids: ['k9'] }], [{ id: 'k9', ime: 'Zoran Z' }]);
  assert.strictEqual(r[0].ime, 'Zoran Z');
});
t('_poslaniDodaj čuva ids/imena/tekst/lok/srv', () => {
  const ls = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
  const a = src.indexOf('function _poslaniKljuc'), b = src.indexOf('async function _poslaniObrisiSpisak');
  const api = new Function('sbUser', 'localStorage', 'Date', src.slice(a, b) + ';return {_poslaniDodaj,_poslaniUcitaj};')({ id: 'u' }, ls, Date);
  api._poslaniDodaj('kml', '✉ Hej', 'Ana', { ids: ['k1'], imena: ['Ana'], tekst: 'Hej ti', lok: [44.9, 16.1], srv: ['uuid-1'] });
  api._poslaniDodaj('trag', 'T', 'Ana');
  const [b2, a2] = api._poslaniUcitaj();
  assert.deepStrictEqual([a2.ids, a2.imena, a2.tekst, a2.lok, a2.srv], [['k1'], ['Ana'], 'Hej ti', [44.9, 16.1], ['uuid-1']]);
  assert(!('ids' in b2), 'bez meta nema dodatnih polja');
});
t('podaciPosalji pamti ID-jeve primalaca i serverske ID-jeve', () => {
  const f = fn('podaciPosalji');
  assert(/okIds\.push\(kolege\[idx\]\.id\)/.test(f) && /srvIds\.push/.test(f) && /ids: okIds, imena: ok, srv: srvIds/.test(f));
});
t('poruke postaju viđene tek u otvorenom razgovoru, fajlovi zadržavaju NOVO do zatvaranja', () => {
  const r = fn('_primljeniRender');
  assert(/tab === 'm' && _primRazg/.test(r) && /_primNovoSesija\.add/.test(r));
  assert(!/tab === 'm' \? _porukaJe\(x\)/.test(r), 'otvaranje kartice Poruke više ne označava sve viđenim');
  assert(/_primNovoSesija\.clear\(\)/.test(fn('_primljeniZatvori')));
});
t('nacrt po kolegi (modal i razgovor dijele ključ)', () => {
  assert(/_PORUKA_NACRT \+ ':' \+ komeId/.test(fn('porukaNova')));
  assert(/_PORUKA_NACRT \+ ':' \+ r\.id/.test(fn('_primRazgPisiHtml')) && /_PORUKA_NACRT \+ ':' \+ id/.test(fn('_primRazgPoveziPisanje')));
});
t('Foto filter i KML bez fotografija', () => {
  const ok = new Function('_primNovoSesija', fn('_primJeNovo') + fn('_primJeFoto') + fn('_primVrstaOk') + ';return _primVrstaOk;')(new Set(['s1']));
  const foto = { vrsta: 'kml', naziv: 'Foto 1', vidjeno: true }, kml = { vrsta: 'kml', naziv: 'Granice', vidjeno: true };
  assert(ok(foto, 'foto') && !ok(kml, 'foto') && ok(kml, 'kml') && !ok(foto, 'kml'));
  assert(ok({ id: 's1', vidjeno: true }, 'novo') && !ok({ id: 's2', vidjeno: true }, 'novo') && ok({ id: 's3', vidjeno: false }, 'novo'));
});
t('Odgovori na kartici poruke otvara razgovor, Kolege ✉ isto', () => {
  assert(/primljeniOtvori\('m', x\.od\)/.test(fn('_porukaPopup')));
  assert(/_primRazgovorOtvori\(/.test(fn('_primljeniRender')));
});
console.log(n + ' testova');
