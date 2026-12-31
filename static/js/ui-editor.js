// EDITOR izgleda (v6.1.0, proširen v6.1.1): admin podešava gornju traku (#tab-bar),
// donju (#action-bar), dugmad na karti i Meni — posebno za profil Administrator /
// Projektant / Terenski. Postavke idu u tabelu ui_izgled (migracija
// 20261216_ui_izgled.sql) i keširaju se lokalno, pa važe i offline.
// Svaki dio (gornja/donja/karta/meni) je NEOBAVEZAN: CSS se ubacuje samo za dio
// koji je admin stvarno podesio, ostalo zadržava zadani izgled aplikacije.
// v7.2.3: ostali korisnici isti editor koriste za SVOJ izgled (profil 'moj'). On ostaje na telefonu,
// vezan za nalog, i čuva samo dijelove koji se razlikuju od izgleda koji je postavio admin.
(function (g) {
  'use strict';
  const KES = 'tvlake_ui_izgled_v1';
  const PROFILI = { admin: 'Administrator', projektant: 'Projektant', teren: 'Terenski profil' };
  const CILJEVI = { gornja: 'Gornja traka', donja: 'Donja traka', karta: 'Dugmad na karti' };
  const PALETA = [
    ['#b08d57', 'Oker'], ['#d8c07a', 'Zlatna'], ['#8b929c', 'Siva'], ['#8a857c', 'Miš boja'], ['#3f4650', 'Antracit'],
    ['#2b3139', 'Antracit tamna'], ['#5f7f63', 'Zelena'], ['#9cc4dc', 'Nebo plava'], ['#e8e2d0', 'Krem'], ['#f1f5f9', 'Bijela'],
  ];
  const ZADANO = {
    gornja: { dizajn: 'staklo', bg: '#2b3139', alfa: 11, blur: 2, btnBg: '#f1f5f9', btnAlfa: 10, radius: 12, rub: '#e8e2d0', rubPx: 1.5, slova: '#d8c07a', aktivna: '#5f7f63', aktivniStil: 'ispuna', linija: '#d8c07a', obris: true, fs: 0, korBg: '#b08d57', korSlova: '#14181d' },
    donja: { ikonaBg: '#525b67', dizajn: 'staklo', bg: '#2b3139', alfa: 11, blur: 2, btnBg: '#f1f5f9', btnAlfa: 10, radius: 14, rub: '#e8e2d0', rubPx: 1.5, slova: '#e8e2d0', obris: true, fs: 0, stanja: true, raspored: 'stupac', obojeno: 'ne' },
    karta: { dizajn: 'staklo', blur: 2, btnBg: '#2b3139', btnAlfa: 30, radius: 12, rub: '#e8e2d0', rubPx: 1, slova: '#e8e2d0', obris: true, stil: 'zadano', velicina: 100 },
    meni: { bg: '#2b3139', alfa: 100, sekBg: '#323942', btnBg: '#3f4650', btnAlfa: 100, radius: 12, rub: '#5d6672', rubPx: 1, slova: '#e8e2d0', naglasak: '#d8c07a', ikonaBg: '#525b67', fs: 0, kolone: 0, stanja: false, izgled: 'plocice', bojeSek: false, okoSl: '', ikonaSl: '', bojePl: false, zagTraka: false, skrij: [] },
  };
  // Raspored stavki u Meniju (v6.2.2)
  const IZGLEDI = { plocice: 'Pločice', krugovi: 'Krugovi', kartice: 'Kartice', lista: 'Lista', velike: 'Velike', zbijene: 'Zbijene' };
  // Donja traka (v6.6.2): raspored dugmeta i gdje stoji njegova vlastita boja. Važi samo van
  // snimanja (.teren-traka) — boje strana i velika Pauza tokom snimanja se ne diraju.
  const RASPOREDI = { stupac: 'Ikona iznad', red: 'Ikona lijevo', krugovi: 'Krugovi', velike: 'Velike ikone', istaknuto: 'Snimanje veće', spojeno: 'Spojeno' };
  const OBOJENO = { ne: 'Bez', ikona: 'Ikona', dugme: 'Cijelo dugme', crta: 'Crta' };
  // [selektor, puna boja (bijelo slovo ≥ 4,5), svijetla za crtu]; Lokacija prati stanje GPS-a
  const DUGMAD = [['#brec', '#c2410c', '#fb923c'], ['#btragovi', '#1d4ed8', '#60a5fa'], ['#ab-izmjeri', '#0f766e', '#2dd4bf'], ['#ab-loc', '#b91c1c', '#f87171'], ['#ab-loc.gps-trazi', '#92400e', '#fbbf24'], ['#ab-loc.gps-ok', '#15803d', '#4ade80']];
  // Kako se u gornjoj traci vidi otvoreni tab (v6.4.5). Crta i obris uzimaju boju `linija`;
  // `aktivna` mora i dalje biti čitka kao ispuna jer je verzije do v6.4.4 tako crtaju.
  const AKTIVNI = { ispuna: 'Ispuna', crta: 'Crta ispod', obris: 'Obris' };
  const DIZAJNI = {
    staklo: { naziv: 'Staklo', v: { alfa: 11, blur: 2, btnAlfa: 10, rubPx: 1.5, obris: true } },
    puna: { naziv: 'Puna traka', v: { alfa: 100, blur: 0, btnAlfa: 0, rubPx: 0, obris: false } },
    obris: { naziv: 'Samo obris', v: { alfa: 0, blur: 0, btnAlfa: 0, rubPx: 2, obris: true } },
    kapsula: { naziv: 'Kapsula', v: { alfa: 40, blur: 8, btnAlfa: 14, rubPx: 1, radius: 999, obris: true } },
  };
  const OBLICI = [['Uglasto', 4], ['Zaobljeno', 12], ['Jako zaobljeno', 20], ['Kapsula', 999]];
  const BOJE = [['ikonaBg', 'Podloga ikone (donja)'], ['slova', 'Slova i ikone'], ['bg', 'Podloga trake'], ['btnBg', 'Podloga dugmeta'], ['rub', 'Obris'], ['aktivna', 'Otvoreni tab'], ['linija', 'Crta otvorenog taba'], ['korBg', 'Dugme Korisnici'], ['korSlova', 'Slova na Korisnici']];
  const BOJE_MENI = [['slova', 'Slova i ikone'], ['bg', 'Podloga Menija'], ['sekBg', 'Podloga sekcije'], ['btnBg', 'Pločica'], ['rub', 'Obris'], ['naglasak', 'Naslovi sekcija'], ['ikonaBg', 'Podloga ikone'], ['okoSl', 'Naslov i pretraga'], ['ikonaSl', 'Crtež ikone']];
  const HEX = /^#[0-9a-f]{6}$/i;

  // Šablon mijenja sve četiri cjeline odjednom iz nekoliko osnovnih boja.
  const sablon = (naziv, c) => {
    const traka = { dizajn: 'staklo', bg: c.bg, alfa: c.alfa, blur: 4, btnBg: c.dugme, btnAlfa: c.dugmeAlfa, radius: c.radius, rub: c.rub, rubPx: c.rubPx, slova: c.slova, obris: c.obris, fs: 0 };
    return {
      naziv, c,
      v: {
        gornja: Object.assign({}, traka, { aktivna: c.aktivna, aktivniStil: c.aktivniStil || 'ispuna', linija: c.linija || c.naglasak }),
        donja: Object.assign({}, traka, { ikonaBg: c.ikona, stanja: true }),
        karta: { dizajn: 'staklo', blur: 4, btnBg: c.bg, btnAlfa: Math.max(c.alfa, 70), radius: c.radius, rub: c.rub, rubPx: c.rubPx, slova: c.slova, obris: c.obris },
        meni: { bg: c.bg, alfa: 100, sekBg: c.sek, btnBg: c.dugme2, btnAlfa: 100, radius: Math.min(c.radius, 30), rub: c.rub, rubPx: 1, slova: c.slova, naglasak: c.naglasak, ikonaBg: c.ikona, fs: 0, kolone: 0, stanja: false },
      },
    };
  };
  const SABLONI = {
    zlatna: sablon('Antracit i zlatna', { bg: '#2b3139', alfa: 80, dugme: '#3f4650', dugmeAlfa: 80, dugme2: '#3f4650', sek: '#323942', ikona: '#525b67', rub: '#8a7a52', rubPx: 1, slova: '#e3cf94', naglasak: '#d8c07a', aktivna: '#6b5a2e', radius: 14, obris: true }),
    oker: sablon('Miš i oker', { bg: '#4a4742', alfa: 80, dugme: '#5b5750', dugmeAlfa: 80, dugme2: '#5b5750', sek: '#524e48', ikona: '#6d675e', rub: '#b08d57', rubPx: 1, slova: '#f1ead9', naglasak: '#d3b074', aktivna: '#8a6d3f', radius: 10, obris: true }),
    nebo: sablon('Nebo plava (svijetla)', { bg: '#e6eef3', alfa: 88, dugme: '#ffffff', dugmeAlfa: 85, dugme2: '#ffffff', sek: '#d5e4ee', ikona: '#c3dbe9', rub: '#6f93aa', rubPx: 1, slova: '#1f2f3a', naglasak: '#2f6583', aktivna: '#9cc4dc', radius: 999, obris: false }),
    suma: sablon('Šumska zelena', { bg: '#26342a', alfa: 80, dugme: '#34463a', dugmeAlfa: 80, dugme2: '#34463a', sek: '#2e3d32', ikona: '#4f6b52', rub: '#7f9a7f', rubPx: 1.5, slova: '#e8e2d0', naglasak: '#a9c4a0', aktivna: '#5f7f63', radius: 6, obris: true }),
    // v6.4.5
    ponoc: sablon('Ponoćna plava', { bg: '#0f1a33', alfa: 84, dugme: '#1d2c50', dugmeAlfa: 85, dugme2: '#1d2c50', sek: '#152242', ikona: '#33508f', rub: '#4a669f', rubPx: 1, slova: '#e6eeff', naglasak: '#9dbcff', aktivna: '#3557a8', radius: 16, obris: true, aktivniStil: 'crta' }),
    tirkiz: sablon('Tirkizna', { bg: '#08292f', alfa: 82, dugme: '#114852', dugmeAlfa: 85, dugme2: '#114852', sek: '#0c353d', ikona: '#0f766e', rub: '#2d8c92', rubPx: 1.5, slova: '#e2fbfa', naglasak: '#6fe3d6', aktivna: '#0f766e', radius: 999, obris: true }),
    bakar: sablon('Bakar', { bg: '#2c1d17', alfa: 84, dugme: '#47302a', dugmeAlfa: 85, dugme2: '#47302a', sek: '#38251e', ikona: '#8a4f34', rub: '#b9714c', rubPx: 1, slova: '#fbe9dd', naglasak: '#f0ab84', aktivna: '#94502f', radius: 12, obris: true }),
    bordo: sablon('Bordo', { bg: '#2c121c', alfa: 84, dugme: '#48202f', dugmeAlfa: 85, dugme2: '#48202f', sek: '#381824', ikona: '#84344f', rub: '#a35670', rubPx: 1, slova: '#fdeaf0', naglasak: '#f2a5bb', aktivna: '#8a2f4d', radius: 18, obris: true }),
    crno: sablon('Crna, jak kontrast', { bg: '#000000', alfa: 100, dugme: '#000000', dugmeAlfa: 100, dugme2: '#0d0d0d', sek: '#000000', ikona: '#2e2e2e', rub: '#ffffff', rubPx: 2, slova: '#ffffff', naglasak: '#ffe14d', aktivna: '#3d3d3d', radius: 8, obris: false, aktivniStil: 'obris' }),
    snijeg: sablon('Snijeg (svijetla)', { bg: '#ffffff', alfa: 94, dugme: '#f0f3f7', dugmeAlfa: 100, dugme2: '#f4f6f9', sek: '#ffffff', ikona: '#d4dee9', rub: '#b9c5d2', rubPx: 1, slova: '#17212e', naglasak: '#3d5470', aktivna: '#c4d8ee', radius: 14, obris: false, aktivniStil: 'crta', linija: '#2f6fb0' }),
    pijesak: sablon('Pijesak (svijetla)', { bg: '#f3ead9', alfa: 92, dugme: '#fffaf0', dugmeAlfa: 95, dugme2: '#fffaf0', sek: '#eaddc5', ikona: '#dcc79f', rub: '#b7995f', rubPx: 1, slova: '#3a2c14', naglasak: '#7a5517', aktivna: '#e3c98f', radius: 10, obris: false }),
    livada: sablon('Livada (svijetla)', { bg: '#e9f2e4', alfa: 92, dugme: '#ffffff', dugmeAlfa: 92, dugme2: '#ffffff', sek: '#dbe9d3', ikona: '#bfd9b1', rub: '#7da36b', rubPx: 1, slova: '#1d3316', naglasak: '#3f6b2c', aktivna: '#b5d6a3', radius: 22, obris: false }),
  };
  // Na šta šablon ide: cijeli izgled ili samo jedan njegov dio.
  const DIJELOVI = { sve: ['Sve', Object.keys(ZADANO)], trake: ['Sve osim Menija', ['gornja', 'donja', 'karta']], gornja: ['Gornja traka', ['gornja']], donja: ['Donja traka', ['donja']], karta: ['Dugmad na karti', ['karta']], meni: ['Meni', ['meni']] };

  // Šabloni za trake i dugmad (v6.4.5): idu na označene ciljeve, Meni ostaje kakav je.
  const tstil = (naziv, c) => ({ naziv, v: Object.assign({ dizajn: 'staklo', alfa: 80, blur: 4, btnAlfa: 85, rubPx: 1, obris: true, fs: 0, stanja: true, aktivniStil: 'ispuna' }, c) });
  const TRAKE_SABLONI = {
    led: tstil('Led', { alfa: 8, btnAlfa: 12, blur: 6, bg: '#dcecf5', btnBg: '#ffffff', rub: '#ffffff', rubPx: 1.5, slova: '#ffffff', aktivna: '#2f6583', ikonaBg: '#3f6f8a', radius: 14 }),
    dim: tstil('Dim', { alfa: 45, btnAlfa: 45, blur: 10, bg: '#1b2026', btnBg: '#3a424c', rub: '#6b7683', slova: '#f1f5f9', aktivna: '#4b5b6e', ikonaBg: '#525b67', radius: 12 }),
    linija: tstil('Tanka linija', { dizajn: 'puna', alfa: 90, btnAlfa: 0, blur: 0, bg: '#12171d', btnBg: '#12171d', rub: '#12171d', rubPx: 0, slova: '#e9eef4', aktivna: '#3a4552', aktivniStil: 'crta', linija: '#e0ac2b', ikonaBg: '#2b343f', radius: 6, obris: false }),
    zica: tstil('Zlatna žica', { dizajn: 'obris', alfa: 55, btnAlfa: 0, blur: 2, bg: '#0f0f11', btnBg: '#0f0f11', rub: '#d8b25c', rubPx: 1.5, slova: '#f3dea6', aktivna: '#5a481c', aktivniStil: 'obris', linija: '#ffd75e', ikonaBg: '#3a2f14', radius: 10 }),
    dugme: tstil('Zelena dugmad', { bg: '#14231a', btnBg: '#2f6b3c', btnAlfa: 100, rub: '#5fa36c', slova: '#ffffff', aktivna: '#174a24', ikonaBg: '#174a24', radius: 12, obris: false }),
    plava: tstil('Plava dugmad', { bg: '#0f1a33', btnBg: '#24509b', btnAlfa: 100, rub: '#6d97e0', slova: '#ffffff', aktivna: '#102f69', ikonaBg: '#163a78', radius: 14, obris: false }),
    narandza: tstil('Signalna', { bg: '#1c1712', btnBg: '#f59e0b', btnAlfa: 100, rub: '#ffd48a', slova: '#1d1303', aktivna: '#ffe0a3', ikonaBg: '#ffd48a', radius: 10, obris: false }),
    kapsula: tstil('Tamna kapsula', { dizajn: 'kapsula', alfa: 60, blur: 8, bg: '#151a20', btnBg: '#2b3139', btnAlfa: 90, rub: '#5d6672', slova: '#e8e2d0', aktivna: '#5f7f63', ikonaBg: '#525b67', radius: 999 }),
    papir: tstil('Papir (svijetla)', { dizajn: 'puna', alfa: 95, btnAlfa: 100, blur: 0, bg: '#f4f1ea', btnBg: '#ffffff', rub: '#c9c0ac', slova: '#22272d', aktivna: '#e4d5ad', ikonaBg: '#e4ddcc', radius: 12, obris: false }),
    nebo: tstil('Nebo (svijetla)', { alfa: 88, btnAlfa: 90, bg: '#e6eef3', btnBg: '#ffffff', rub: '#6f93aa', slova: '#1f2f3a', aktivna: '#9cc4dc', ikonaBg: '#c3dbe9', radius: 999, obris: false }),
    kontrast: tstil('Jak kontrast', { dizajn: 'puna', alfa: 100, btnAlfa: 100, blur: 0, bg: '#000000', btnBg: '#000000', rub: '#ffffff', rubPx: 2, slova: '#ffffff', aktivna: '#3d3d3d', aktivniStil: 'obris', linija: '#ffe14d', ikonaBg: '#2e2e2e', radius: 8, obris: false }),
    zemlja: tstil('Zemlja', { bg: '#3a3129', btnBg: '#5a4c3f', rub: '#b08d57', slova: '#f6ecd9', aktivna: '#8a6d3f', ikonaBg: '#75614d', radius: 16 }),
  };

  // Šabloni samo za donju traku (v6.6.2): razlikuju se rasporedom dugmadi, ne samo bojom.
  const dstil = (naziv, opis, c) => ({ naziv, opis, v: Object.assign({ dizajn: 'staklo', alfa: 85, blur: 4, btnAlfa: 100, rubPx: 1, obris: false, fs: 0, stanja: false }, c) });
  const DONJA_SABLONI = {
    boje: dstil('Obojena dugmad', 'svako u svojoj boji', { raspored: 'stupac', obojeno: 'dugme', bg: '#10161d', btnBg: '#22303d', rub: '#46586a', rubPx: 0, slova: '#ffffff', ikonaBg: '#33475a', radius: 12 }),
    krug: dstil('Krugovi', 'okrugle ikone u boji', { raspored: 'krugovi', obojeno: 'ikona', bg: '#0f1620', alfa: 80, btnBg: '#0f1620', btnAlfa: 0, rub: '#3a4a5c', rubPx: 0, slova: '#f1f5f9', ikonaBg: '#33475a', radius: 14 }),
    red: dstil('Grafit', 'ikona uz natpis', { raspored: 'red', obojeno: 'ne', bg: '#1b2026', btnBg: '#323b46', rub: '#5d6b7a', slova: '#f1f5f9', ikonaBg: '#323b46', radius: 999 }),
    glavno: dstil('Snimanje naprijed', 'veliko dugme za snimanje', { raspored: 'istaknuto', obojeno: 'ne', bg: '#12181f', btnBg: '#26303b', rub: '#445262', slova: '#ffffff', ikonaBg: '#3b4958', radius: 14 }),
    spojena: dstil('Spojena traka', 'bez razmaka, zlatna slova', { raspored: 'spojeno', obojeno: 'ne', bg: '#20252b', alfa: 94, btnBg: '#20252b', btnAlfa: 0, rub: '#6b5f3f', slova: '#f0dc9e', ikonaBg: '#4a4129', radius: 0 }),
    crte: dstil('Obojene crte', 'tamna, crta u boji', { raspored: 'stupac', obojeno: 'crta', bg: '#0d1218', alfa: 92, btnBg: '#1a222c', rub: '#1a222c', rubPx: 0, slova: '#e9eef4', ikonaBg: '#1a222c', radius: 6 }),
    velike: dstil('Velike ikone', 'jak kontrast, za sunce', { raspored: 'velike', obojeno: 'ne', dizajn: 'puna', bg: '#000000', alfa: 100, blur: 0, btnBg: '#000000', rub: '#ffffff', rubPx: 1.5, slova: '#ffffff', ikonaBg: '#000000', radius: 10 }),
    bijela: dstil('Bijela s bojama', 'svijetla, ikone u boji', { raspored: 'stupac', obojeno: 'ikona', bg: '#eef2f6', alfa: 94, btnBg: '#ffffff', rub: '#c3ced9', slova: '#17212e', ikonaBg: '#d4dee9', radius: 14 }),
  };

  // Šabloni samo za Meni (v6.2.2): svaki ima svoj raspored, ne samo boje. bojeSek = ikona nosi boju svoje sekcije.
  const mstil = (naziv, opis, c) => ({ naziv, opis, v: Object.assign({ alfa: 100, btnAlfa: 100, rubPx: 1, fs: 0, kolone: 0, stanja: false, bojeSek: true }, c) });
  // v7.2.4: svaki šablon mora imati jasnu razliku između podloge, pločice i ikone (raniji su bili u jednom tonu).
  // okoSl/ikonaSl = zasebna boja naslova i pretrage, odnosno crteža ikone ('' = kao slova; `slova` moraju biti čitka NA
  // PLOČICI jer ih tako crtaju i starije verzije na telefonima korisnika), bojePl = cijela pločica u
  // boji sekcije, zagTraka = naslov sekcije je puna traka u boji.
  const MENI_SABLONI = {
    boje: mstil('Boje sekcija', 'cijela pločica u boji', { izgled: 'plocice', bojePl: true, bg: '#0b0f16', sekBg: '#0b0f16', btnBg: '#1c2431', rub: '#0b0f16', rubPx: 0, radius: 16, slova: '#ffffff', naglasak: '#ffffff', ikonaBg: '#ffffff', ikonaSl: '#111827', bojeSek: false }),
    karton: mstil('Bijelo na tamnom', 'bijele pločice, ikone u boji', { izgled: 'plocice', bg: '#0f172a', sekBg: '#1e293b', btnBg: '#ffffff', rub: '#ffffff', radius: 16, slova: '#111827', okoSl: '#ffffff', naglasak: '#fcd34d', ikonaBg: '#1d4ed8' }),
    limeta: mstil('Limeta', 'crna i jarko zelena', { izgled: 'krugovi', bg: '#0a0a0a', sekBg: '#1a1a1a', btnBg: '#1a1a1a', rub: '#3f3f46', radius: 22, slova: '#ffffff', naglasak: '#a3e635', ikonaBg: '#a3e635', ikonaSl: '#111111', bojeSek: false }),
    narandza: mstil('Narandžasta', 'kartice, naslov u traci', { izgled: 'kartice', zagTraka: true, bg: '#111318', sekBg: '#1f232b', btnBg: '#343b47', rub: '#4b5563', radius: 12, slova: '#ffffff', naglasak: '#fb923c', ikonaBg: '#fb923c', ikonaSl: '#1c1208', bojeSek: false }),
    trake: mstil('Trake u boji', 'svijetla, naslovi u boji', { izgled: 'plocice', zagTraka: true, bg: '#cbd5e1', sekBg: '#ffffff', btnBg: '#ffffff', rub: '#94a3b8', radius: 12, slova: '#0f172a', naglasak: '#1e3a8a', ikonaBg: '#1e3a8a' }),
    plava: mstil('Plava i bijela', 'bijele sekcije na plavoj', { izgled: 'kartice', bg: '#1e3a8a', sekBg: '#ffffff', btnBg: '#dbeafe', rub: '#93c5fd', radius: 14, slova: '#172554', okoSl: '#ffffff', naglasak: '#1d4ed8', ikonaBg: '#1d4ed8', ikonaSl: '#ffffff', bojeSek: false }),
    suma: mstil('Šuma i krem', 'krem pločice na zelenoj', { izgled: 'plocice', bg: '#0c2417', sekBg: '#14532d', btnBg: '#fdf6e3', rub: '#fdf6e3', radius: 20, slova: '#14321f', okoSl: '#ffffff', naglasak: '#fde68a', ikonaBg: '#15803d', ikonaSl: '#ffffff', bojeSek: false }),
    zlatni: mstil('Crno zlato', 'zlatne ikone na crnom', { izgled: 'lista', zagTraka: true, bg: '#0a0a0a', sekBg: '#1c1917', btnBg: '#1c1917', rub: '#57534e', radius: 12, slova: '#fafaf9', naglasak: '#fbbf24', ikonaBg: '#fbbf24', ikonaSl: '#1c1408', bojeSek: false }),
    popis: mstil('Bijeli popis', 'svijetla lista, ikone u boji', { izgled: 'lista', bg: '#1f2937', sekBg: '#ffffff', btnBg: '#ffffff', rub: '#cbd5e1', radius: 16, slova: '#111827', okoSl: '#ffffff', naglasak: '#1d4ed8', ikonaBg: '#1d4ed8' }),
    velike: mstil('Velika dugmad', 'za rad u rukavicama', { izgled: 'velike', bojePl: true, bg: '#111827', sekBg: '#111827', btnBg: '#1f2937', rub: '#111827', rubPx: 0, radius: 20, slova: '#ffffff', naglasak: '#fde047', ikonaBg: '#ffffff', ikonaSl: '#111827', bojeSek: false }),
    zbijene: mstil('Zbijeno', 'sve na jednom ekranu', { izgled: 'zbijene', bg: '#0f172a', sekBg: '#1e293b', btnBg: '#f8fafc', rub: '#f8fafc', radius: 10, slova: '#111827', okoSl: '#ffffff', naglasak: '#7dd3fc', ikonaBg: '#0369a1' }),
    kontrast: mstil('Jak kontrast', 'crno, bijelo i žuto', { izgled: 'plocice', bg: '#000000', sekBg: '#000000', btnBg: '#000000', rub: '#ffffff', rubPx: 2, radius: 8, slova: '#ffffff', naglasak: '#ffe14d', ikonaBg: '#ffe14d', ikonaSl: '#000000', bojeSek: false }),
  };
  // Stavke Menija koje se po profilu mogu skloniti (v7.2.0): [naziv, dio onclick-a ili sekcija]. Pretraga u
  // Meniju ih i dalje nalazi. Server, Ažuriraj, Upute, nalog i odjava se namjerno ne nude.
  const STAVKE = {
    s_karte: ['Karte i slojevi', 'karte'], ucitaj: ['Učitaj kartu', 'openLoadMapScreen'], instalirane: ['Instalirane karte', "_lsTab('inst')"], kml: ['Dodaj KML / SHP', 'openLayerImport'], granice: ['Granice odjela', 'openGraniceModal'], tematska: ['Tematska karta', 'showTemModal'], referentna: ['Referentna karta', 'openRefKartaPanel'],
    s_teren: ['Rad na terenu', 'teren'], rad: ['Rad na terenu (tab Teren)', 'TerenWorkspace.open('], slika: ['Uslikaj lokaciju', 'startLocPhoto'], vodi: ['Vodi me do odjela', 'showGuideChoice'], mjerenja: ['Mjerenja i tragovi', 'toggleMjtrgDropdown'], kretanje: ['Dijeljenje kretanja', 'shareSheetOpen'], explorer: ['Explorer 3D', 'explorerMeni'], teren3d: ['3D teren', 'Teren3D.izbor'], snimanja: ['Izvještaj snimanja vlaka', 'IzvjestajSnimanja'],
    s_proj: ['Projekti i izvoz', 'proj'], odjel: ['Izvještaj odjela', 'DepartmentReport'], upravljanje: ['Upravljanje projektima', 'showProjectManagement()'], stampa: ['Print / štampa', 'showPrintModal'], sumarija: ['Izvještaj šumarije', 'showProjectManagement(true)'], izvjestaji: ['Sedmični / mjesečni izvještaji', 'showIzvjestaji'],
  };
  const SEK_BOJE = { teren: '#15803d', karte: '#0369a1', proj: '#b45309', izg: '#7c3aed', rac: '#526077' };

  const broj = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  const boja = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  // Zadani dio određuje koja polja postoje; tip zadane vrijednosti određuje provjeru.
  const PROVJERE = {
    dizajn: (v, d) => (DIZAJNI[v] ? v : d), izgled: (v, d) => (IZGLEDI[v] ? v : d), aktivniStil: (v, d) => (AKTIVNI[v] ? v : d),
    stil: (v, d) => (g.UiDugmad && g.UiDugmad.STILOVI[v] ? v : d),
    skrij: v => (Array.isArray(v) ? Object.keys(STAVKE).filter(k => v.includes(k)) : []),
    velicina: (v, d) => broj(v, 60, 120, d),
    raspored: (v, d) => (RASPOREDI[v] ? v : d), obojeno: (v, d) => (OBOJENO[v] ? v : d),
    radius: (v, d) => (v >= 999 ? 999 : broj(v, 0, 30, d)),
    alfa: (v, d) => broj(v, 0, 100, d), btnAlfa: (v, d) => broj(v, 0, 100, d),
    blur: (v, d) => broj(v, 0, 20, d), rubPx: (v, d) => broj(v, 0, 4, d),
    fs: v => (v ? broj(v, 9, 16, 0) : 0), kolone: v => (v ? broj(v, 2, 4, 0) : 0),
  };
  function normDio(t, z) {
    t = t && typeof t === 'object' ? t : {};
    const o = {};
    Object.keys(z).forEach(k => {
      if (PROVJERE[k]) o[k] = PROVJERE[k](t[k], z[k]);
      else if (typeof z[k] === 'boolean') o[k] = t[k] === undefined ? z[k] : !!t[k];
      else o[k] = boja(t[k], z[k]);
    });
    return o;
  }
  // Server/keš daju proizvoljan JSON; u CSS ide samo ono što prođe ovu provjeru.
  function normalizuj(p) {
    p = p && typeof p === 'object' ? p : {};
    const o = { v: 1, dan: !!p.dan };
    Object.keys(ZADANO).forEach(k => { if (p[k] && typeof p[k] === 'object') o[k] = normDio(p[k], ZADANO[k]); });
    return o;
  }
  function rgba(hex, alfa) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.round(alfa) / 100 + ')';
  }

  // Selektori nose tri :not(#id) da pobijede postojeća !important pravila trake
  // (ona imaju najviše 3 id-a); popup lokacije i meni Izmjeri se namjerno ne diraju.
  const X = ':not(#uie1):not(#uie2):not(#uie3)';
  const sjena = o => o.obris ? '0 0 2px #000,0 1px 3px rgba(0,0,0,.9)' : 'none';
  const fs = o => o.fs ? 'font-size:' + o.fs + 'px!important;' : '';
  const zamuti = n => { const v = n ? 'blur(' + n + 'px)' : 'none'; return 'backdrop-filter:' + v + '!important;-webkit-backdrop-filter:' + v + '!important;'; };
  const okvir = o => 'border:' + o.rubPx + 'px solid ' + (o.rubPx ? o.rub : 'transparent') + '!important;';
  const dugme = o => 'background:' + rgba(o.btnBg, o.btnAlfa) + '!important;' + okvir(o);
  const lik = o => 'border-radius:' + o.radius + 'px!important;color:' + o.slova + '!important;text-shadow:' + sjena(o) + '!important;' + fs(o);

  // Zadana noćna tema ikonama daje tamni drop-shadow; bez obrisa bi ostao kao mrlja.
  const ikonaSjena = (sel, o) => sel + '{filter:' + (o.obris ? 'drop-shadow(0 0 1px #000) drop-shadow(0 1px 2px rgba(0,0,0,.8))' : 'none') + '!important}';

  // Dugme Korisnici ima svoju boju (zadano oker, field-design.css) i šabloni je ne mijenjaju. Kad je
  // promijenjena samo ona, ostatak trake ostaje kakav je bio.
  const KOR = ['korBg', 'korSlova'];
  const samoKorisnici = G => Object.keys(ZADANO.gornja).every(k => KOR.includes(k) || G[k] === ZADANO.gornja[k]);
  // Šta šablon nikad ne mijenja: boja dugmeta Korisnici i izbor stavki Menija.
  const svoje = (p, k) => (k === 'gornja' && p && p.gornja ? { korBg: p.gornja.korBg, korSlova: p.gornja.korSlova } : k === 'meni' && p && p.meni ? { skrij: p.meni.skrij } : {});
  function cssGornja(T, G) {
    const kor = T + '{--kor-bg:' + G.korBg + ';--kor-ink:' + G.korSlova + '}';
    if (samoKorisnici(G) && (G.korBg !== ZADANO.gornja.korBg || G.korSlova !== ZADANO.gornja.korSlova)) return [kor];
    const B = T + ' #tab-bar' + X;
    return [
      kor,
      T + '.tb-karta #tab-bar' + X + '{background:' + rgba(G.bg, G.alfa) + '!important;' + zamuti(G.blur) + '}',
      T + ':not(.tb-karta) #tab-bar' + X + '{background:' + G.bg + '!important;' + zamuti(0) + '}',
      B + ' .tab-btn{' + dugme(G) + lik(G) + 'box-shadow:' + (G.rubPx ? '0 0 0 1px rgba(0,0,0,.35)' : 'none') + '!important}',
      B + ' .tab-btn.active{' + (G.aktivniStil === 'crta' ? 'box-shadow:inset 0 -4px 0 ' + G.linija : G.aktivniStil === 'obris' ? 'border:3px solid ' + G.linija : 'background:' + G.aktivna) + '!important}',
      B + ' .tab-btn *{color:inherit!important}',
      B + ' .tab-btn.active .tbi{background:transparent!important;border-color:transparent!important}',
      ikonaSjena(B + ' .tab-btn .tbi', G),
    ];
  }
  function cssDonja(T, D) {
    const B = T + ' #action-bar' + X;
    const svi = ['> button', '#ab-izmjeri', '#ab-loc'];
    const sel = (lista, dodatak) => lista.map(s => B + ' ' + s + (dodatak || '')).join(',');
    // Boje stanja: Snimi vlaku ostaje cijelo svoje, a Lokacija zadržava obris i
    // kvadrat ikone (crveno/žuto/zeleno) — podloga i slova se ipak mijenjaju.
    const bezBrec = '> button' + (D.stanja ? ':not(#brec)' : '');
    const ikone = [bezBrec, '#ab-izmjeri'].concat(D.stanja ? [] : ['#ab-loc']);
    return [
      B + ':not(.solo-loc){background:' + rgba(D.bg, D.alfa) + '!important;' + zamuti(D.blur) + 'border-color:' + rgba(D.rub, Math.min(60, D.alfa + 20)) + '!important}',
      sel([bezBrec, '#ab-izmjeri', '#ab-loc']) + '{background:' + rgba(D.btnBg, D.btnAlfa) + '!important}',
      sel(ikone) + '{' + okvir(D) + '}',
      sel(svi) + '{' + lik(D) + '}',
      sel(svi, ' > span:not(.ab-ico)') + '{color:inherit!important;' + fs(D) + '}',
      sel(ikone, ' .ab-ico') + '{background:' + D.ikonaBg + '!important;color:' + D.slova + '!important;--dm-accent:' + D.slova + '}',
      sel(ikone, ' .ab-ico svg') + '{color:' + D.slova + '!important}',
      ikonaSjena(sel(svi, ' .ab-ico svg'), D),
    ].concat(cssRaspored(B + '.teren-traka', D));
  }
  function cssRaspored(B, D) {
    const r = [], sva = ['#brec', '#btragovi', '#ab-izmjeri', '#ab-loc'];
    const s = (dod, l) => (l || sva).map(x => B + ' ' + x + (dod || '')).join(',');
    const natpis = ' > span:not(.ab-ico):not(#brec-nm):not(#brec-izbor)', ikona = n => '{width:' + n + 'px!important;height:' + n + 'px!important;';
    const uRed = '{flex-direction:row!important;gap:4px!important;padding:0 3px!important}';
    // Snimi vlaku postoji samo uz projekat; bez njega je prvo dugme Tragovi
    const prvo = ['#brec', '#brec[style*="display: none"] ~ #btragovi'];
    // Izbor vlake (⋯) uz natpis u istom redu dobija svoje mjesto, da ne stoji preko teksta
    const izbor = B + ' #brec{padding-right:23px!important}' + B + ' #brec #brec-izbor{top:0!important;right:0!important;width:23px;min-width:0;height:100%;display:grid;place-items:center;padding:0!important}';
    if (D.raspored !== 'stupac' || D.obojeno !== 'ne') r.push(s() + '{box-shadow:none!important}', B + ' #brec #brec-izbor{background:none!important;color:inherit!important;text-shadow:none!important;height:19px;line-height:15px}');
    if (D.obojeno !== 'ne') {
      r.push(s() + '{background:' + rgba(D.btnBg, D.btnAlfa) + '!important;' + okvir(D) + '}');
      r.push(s(' .ab-ico svg') + '{color:' + (D.obojeno === 'crta' ? D.slova : '#fff') + '!important;--dm-accent:' + (D.obojeno === 'crta' ? D.slova : '#fff') + ';filter:none!important}');
      if (D.obojeno === 'crta') r.push(s(' .ab-ico') + '{background:transparent!important}');
      DUGMAD.forEach(([q, puna, svijetla]) => {
        if (D.obojeno === 'ikona') r.push(B + ' ' + q + ' .ab-ico{background:' + puna + '!important}');
        if (D.obojeno === 'crta') r.push(B + ' ' + q + '{box-shadow:inset 0 3px 0 ' + svijetla + '!important}');
        if (D.obojeno === 'dugme') r.push(B + ' ' + q + '{background:' + puna + '!important;color:#fff!important}', B + ' ' + q + ' .ab-ico{background:rgba(255,255,255,.2)!important}');
      });
    }
    if (D.raspored === 'red') r.push('@media(min-width:341px){' + s() + uRed, s(natpis) + '{white-space:nowrap;font-size:' + Math.min(D.fs || 11.5, 12) + 'px!important}', s(' .ab-ico') + ikona(18) + 'background:transparent!important;flex:none}', B + ' > *{flex:1 1 max-content!important}' + B + ' #brec{flex-shrink:0!important}' + izbor + '}', '@media(min-width:341px) and (max-width:379px){' + s() + '{gap:3px!important;padding:0 1px!important}' + B + ' #brec{padding-right:22px!important}' + s(natpis) + '{font-size:11px!important;letter-spacing:-.25px}' + s(' .ab-ico') + ikona(16) + '}}');
    if (D.raspored === 'krugovi') r.push(s(' .ab-ico') + ikona(26) + 'border-radius:50%!important}');
    if (D.raspored === 'velike') r.push(s(' .ab-ico') + ikona(25) + 'background:transparent!important}', s(' .ab-ico svg') + ikona(24) + '}');
    if (D.raspored === 'istaknuto') r.push(
      B + ' > *{flex:1 1 max-content!important}', s('', prvo) + '{flex:1.9 0 max-content!important;background:#c2410c!important;border-color:#fdba74!important;color:#fff!important;flex-direction:row!important;gap:5px!important}',
      s(' .ab-ico', prvo) + ikona(24) + 'background:rgba(255,255,255,.2)!important;flex:none}', s(' .ab-ico svg', prvo) + ikona(18) + 'color:#fff!important}', s(natpis, prvo) + '{white-space:nowrap;font-size:13px!important;color:#fff!important}', izbor, '@media(max-width:340px){' + s(natpis) + '{font-size:10px!important;letter-spacing:-.2px}' + s(' .ab-ico', prvo) + ikona(18) + '}' + s(natpis, prvo) + '{font-size:11.5px!important}}');
    if (D.raspored === 'spojeno') r.push(B + '{gap:0!important}', s() + '{border-width:0 0 0 1px!important;border-color:' + D.rub + '!important;border-style:solid!important;border-radius:0!important;box-shadow:none!important}', s('', prvo) + '{border-left-width:0!important}');
    return r;
  }
  // Veličina važi u obje teme; `zoom` smanjuje dugme, crtež i razmake zajedno.
  function cssVelicina(T, K) {
    const zum = (t, z) => (z === 1 ? [] : [t + ' #map-ctrl-bar' + X + ' > :is(#map-layer-btns,#map-zoom-btns){zoom:' + z.toFixed(3) + '}']);
    const v = K.velicina / 100, st = g.UiDugmad && g.UiDugmad.STILOVI[K.stil];
    return zum('html', v).concat(st ? zum(T, v * g.UiDugmad.MJERA) : []);
  }
  const samoVelicina = (K) => Object.keys(ZADANO.karta).every(k => k === 'velicina' || K[k] === ZADANO.karta[k]);
  function cssKarta(T, K) {
    if (samoVelicina(K)) return cssVelicina(T, K);   // mijenjana je samo veličina: izgled ostaje kakav je bio
    const B = T + ' #map-ctrl-bar' + X;
    const okviri = [B + ' #map-zoom-btns', B + ' #map-layer-btns > button'].join(',');
    return [
      okviri + '{' + dugme(K) + lik(K) + zamuti(K.blur) + '}',
      B + ' #map-zoom-btns button{background:transparent!important;color:' + K.slova + '!important;text-shadow:' + sjena(K) + '!important}',
      B + ' button *{color:inherit!important}',
      ikonaSjena(B + ' .ic', K),
    ].concat(g.UiDugmad ? g.UiDugmad.css(T, X, K.stil) : [], cssVelicina(T, K));
  }
  const samoStavke = M => M.skrij.length && Object.keys(ZADANO.meni).every(k => k === 'skrij' || M[k] === ZADANO.meni[k]);
  // Izbor stavki važi u obje teme; dok traje pretraga ništa nije sklonjeno.
  const cssStavke = M => M.skrij.map(k => 'html body #menu-dropdown:not([data-trazi])' + X + ' ' + (k.startsWith('s_') ? '.mdrop-sek-' + STAVKE[k][1] : '.mdrop-item[onclick*="' + STAVKE[k][1] + '"]') + '{display:none!important}');
  function cssMeni(T, M) {
    if (samoStavke(M)) return cssStavke(M);
    const B = T + ' #menu-dropdown' + X;
    // Red Server nosi boje stanja (čeka slanje, nova verzija) — po izboru ostaju.
    // "Ažuriraj" je uvijek zlatan, bez obzira na šablon.
    const plocica = '.mdrop-item:not(#menu-azuriraj)' + (M.stanja ? ':not(#mdrop-server):not(#mdrop-primljeni)' : '');
    const pSl = M.slova, oko = M.okoSl || M.slova, iSl = M.ikonaSl || (M.okoSl && svj(M.ikonaBg) < .3 ? '#ffffff' : M.slova);
    const boje = '--sek:' + M.naglasak + ';--sek-i:' + M.ikonaBg + ';--sek-ink:' + M.slova + ';--field-ink:' + M.slova + ';--field-muted:' + mijesaj(M.slova, M.sekBg, 72) + ';--field-border:' + M.rub + ';--field-bg:' + M.btnBg + ';--field-card:' + M.sekBg + ';';
    const r = [
      B + '{background:' + rgba(M.bg, M.alfa) + '!important;border-color:' + M.rub + '!important;color:' + oko + '!important;' + boje + '}',
      B + ' .mdrop-top,' + B + ' .mdrop-scroll,' + B + ' .mdrop-footer{background:transparent!important;color:' + oko + '!important}',
      B + ' .mdrop-top b,' + B + ' .mdrop-tema{color:' + oko + '!important}',
      B + ' .mdrop-user,' + B + ' .mdrop-user :is(span,svg){color:' + pSl + '!important}',
      B + ' .mdrop-trazi input::placeholder{color:inherit!important;opacity:.78}',
      B + ' .mdrop-sections > *{' + boje + '}',
      B + ' .mdrop-section,' + B + ' .mdrop-trazi{background:' + M.sekBg + '!important;' + okvir(M) + 'border-radius:' + Math.min(30, M.radius + 2) + 'px!important}',
      B + ' .mdrop-trazi input,' + B + ' .mdrop-trazi svg{color:' + M.slova + '!important}',
      B + ' .mdrop-hdr{color:' + M.naglasak + '!important}',
      B + ' .mdrop-hdr::after{color:inherit!important}',
      B + ' ' + plocica + '{' + dugme(M) + 'border-radius:' + M.radius + 'px!important;color:' + pSl + '!important;box-shadow:none!important}',
      B + ' ' + plocica + ' small{color:inherit!important;opacity:.75}',
      B + ' ' + plocica + ' .mdrop-ico:not(.dm-map-art){background:' + M.ikonaBg + '!important;color:' + iSl + '!important;--dm-accent:' + iSl + '}',
    ];
    r.push(B + ' #menu-azuriraj{border-radius:' + M.radius + 'px!important}');
    if (M.bojeSek) {
      const ik = (sel, h) => r.push(sel + ' .mdrop-ico:not(.dm-map-art){background:' + h + '!important;color:#fff!important;--dm-accent:#fff}');
      Object.keys(SEK_BOJE).forEach(k => ik(B + ' .mdrop-sek-' + k + ' ' + plocica, SEK_BOJE[k]));
      if (!M.stanja) { ik(B + ' #mdrop-server' + X, SEK_BOJE.karte); ik(B + ' #mdrop-primljeni' + X, SEK_BOJE.teren); }
    }
    // Pretraga stoji na podlozi sekcije: uzima onu od dvije boje slova koja se tu vidi.
    if (M.okoSl) {
      const sSl = Math.abs(svj(M.sekBg) - svj(oko)) < .35 ? pSl : oko;
      r.push(B + ' .mdrop-sections > *{--field-ink:' + sSl + '}', B + ' .mdrop-trazi input,' + B + ' .mdrop-trazi svg,' + B + ' .mdrop-tema{color:' + sSl + '!important}');
    }
    if (M.bojePl) {
      Object.keys(SEK_BOJE).forEach(k => r.push(B + ' .mdrop-sek-' + k + ' ' + plocica + '{background:' + SEK_BOJE[k] + '!important;border-color:' + SEK_BOJE[k] + '!important;color:#fff!important}'));
      if (!M.stanja) r.push(B + ' #mdrop-server' + X + '{background:' + SEK_BOJE.karte + '!important;color:#fff!important}', B + ' #mdrop-primljeni' + X + '{background:' + SEK_BOJE.teren + '!important;color:#fff!important}');
    }
    if (M.zagTraka) {
      const tr = (k, h) => r.push(B + ' ' + k + '{background:' + h + '!important;color:' + (svj(h) > .35 ? '#111827' : '#ffffff') + '!important;border-radius:' + Math.min(10, M.radius) + 'px!important;padding-left:10px!important;padding-right:10px!important}', B + ' ' + k + '::before{display:none!important}', B + ' ' + k + '::after{color:inherit!important}', B + ' ' + k + ' .mdrop-tema{color:inherit!important}');
      if (M.bojeSek) Object.keys(SEK_BOJE).forEach(k => tr('.mdrop-sek-' + k + ' .mdrop-hdr', SEK_BOJE[k])); else tr('.mdrop-hdr', M.naglasak);
    }
    if (svj(M.bg) > .4) r.push(B + ' .mdrop-x{color:#b91c1c!important;--x-crvena:#b91c1c}');
    const G = B + ' .mdrop-section:not(details):not(.mdrop-hitno),' + B + ' .mdrop-rac-g', I = B + ' :is(.mdrop-section:not(.mdrop-hitno),.mdrop-rac-g) .mdrop-item' + X, U = I + ':not(.mdrop-siroka)';
    if (M.izgled === 'krugovi') r.push(
      U + '{background:transparent!important;border-color:transparent!important;min-height:90px!important;gap:7px!important;padding:6px 2px!important}',
      U + ' .mdrop-ico{width:52px!important;height:52px!important;border-radius:50%!important}',
      U + ' .mdrop-ico .dm-menu-svg{width:29px!important;height:29px!important}', U + ' .mdrop-ico.dm-map-art .dm-menu-svg{width:52px!important;height:52px!important}');
    if (M.izgled === 'kartice') r.push(
      G + '{grid-template-columns:repeat(2,minmax(0,1fr))!important}',
      U + '{flex-direction:row!important;justify-content:flex-start!important;text-align:left!important;gap:9px!important;min-height:58px!important;padding:7px 9px!important}', U + ' .mdrop-lbl{min-width:0}');
    if (M.izgled === 'lista') r.push(
      G + '{grid-template-columns:minmax(0,1fr)!important;gap:0!important}',
      I + '{flex-direction:row!important;justify-content:flex-start!important;text-align:left!important;gap:13px!important;min-height:52px!important;padding:6px 8px!important;background:transparent!important;border:0!important;border-top:1px solid ' + M.rub + '!important;border-radius:0!important;font-size:15px!important}',
      I + ' .mdrop-lbl{flex:1;min-width:0}', U + '::after{content:"›";font:600 20px/1 system-ui;opacity:.55}');
    if (M.izgled === 'velike') r.push(
      G + '{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important}',
      U + '{min-height:104px!important;gap:9px!important;font-size:15px!important}', U + ' .mdrop-lbl{font-size:15px!important}',
      U + ' .mdrop-ico{width:50px!important;height:50px!important;border-radius:14px!important}',
      U + ' .mdrop-ico .dm-menu-svg{width:30px!important;height:30px!important}', U + ' .mdrop-ico.dm-map-art .dm-menu-svg{width:50px!important;height:50px!important}');
    if (M.izgled === 'zbijene') r.push(
      G + '{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:5px!important}',
      U + '{min-height:64px!important;gap:4px!important;padding:5px 1px!important}', U + ' .mdrop-lbl{font-size:10.5px!important;line-height:1.15!important;letter-spacing:-.2px}',
      U + ' .mdrop-ico{width:28px!important;height:28px!important}', U + ' .mdrop-ico .dm-menu-svg{width:19px!important;height:19px!important}', U + ' .mdrop-ico.dm-map-art .dm-menu-svg{width:28px!important;height:28px!important}');
    if (M.fs) r.push(B + ' .mdrop-lbl{' + fs(M) + '}');
    if (M.kolone && M.izgled !== 'lista') r.push(B + ' .mdrop-section:not(details):not(.mdrop-hitno),' + B + ' .mdrop-rac-g{grid-template-columns:repeat(' + M.kolone + ',minmax(0,1fr))!important}');
    return r.concat(cssStavke(M));
  }
  const GRADI = { gornja: cssGornja, donja: cssDonja, karta: cssKarta, meni: cssMeni };
  function css(p) {
    p = normalizuj(p);
    const T = (p.dan ? 'html' : 'html:not([data-field-theme=day])') + ' body';
    return Object.keys(GRADI).reduce((r, k) => (p[k] ? r.concat(GRADI[k](T, p[k])) : r), []).join('\n');
  }

  let _sve = (function () { try { const o = JSON.parse(localStorage.getItem(KES) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  let _ed = null; // { profil, tab: dio ekrana, pod: podtab, visoko, koraci, naprijed, ciljevi:Set, boja, nacrti:{profil:postavke|null}, izmijenjeno:Set }
  // Dijelovi ekrana i njihovi podtabovi: u jednom trenutku je otvoren samo jedan, da se ne skrola.
  const TABOVI = { sabloni: 'Cijeli izgled', gornja: 'Gornja', donja: 'Donja', karta: 'Karta', meni: 'Meni' };
  const PODOVI = { sabloni: { gotovi: 'Šabloni', moji: 'Moji', vise: 'Više' }, meni: { sabloni: 'Šabloni', boje: 'Boje', oblik: 'Oblik', detalji: 'Detalji', stavke: 'Stavke' } };
  const podovi = t => PODOVI[t] || { sabloni: 'Šabloni', boje: 'Boje', oblik: 'Oblik', detalji: 'Detalji' };

  function profilKorisnika() {
    try { if (typeof isSpdField === 'function' && isSpdField()) return 'teren'; } catch (e) {}
    try { if (typeof isAdmin === 'function' && isAdmin()) return 'admin'; } catch (e) {}
    return 'projektant';
  }
  function upisiStil(txt) {
    let el = document.getElementById('ui-izgled-css');
    if (!txt) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'ui-izgled-css'; document.head.appendChild(el); }
    if (el.textContent !== txt) el.textContent = txt;
  }
  // ── Lični izgled ──
  const MOJ = 'tvlake_ui_moj_v1';
  const uid = () => { try { return (typeof sbUser !== 'undefined' && sbUser && sbUser.id) || ''; } catch (e) { return ''; } };
  const imeProfila = k => (k === 'moj' ? 'Moj izgled' : PROFILI[k]);
  const mojiSvi = () => { try { const o = JSON.parse(localStorage.getItem(MOJ) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  function licni() {   // izgled od admina, preko njega dijelovi koje je korisnik sam promijenio
    const b = _sve[profilKorisnika()], m = uid() && mojiSvi()[uid()];
    if (!m || typeof m !== 'object') return b || null;
    const o = normalizuj(Object.assign({}, b, m)); if (!('dan' in m)) o.dan = !!(b && b.dan);
    return o;
  }
  const sacuvan = k => (k === 'moj' ? licni() : _sve[k]) || null;
  function licniUpisi(p) {
    if (!uid()) throw Error('Nisi prijavljen');
    const b = _sve[profilKorisnika()] || {}, o = mojiSvi(), m = {}, isto = (x, y, z) => JSON.stringify(normDio(x, z)) === JSON.stringify(normDio(y, z));
    if (p) Object.keys(ZADANO).forEach(k => { if (p[k] && !(b[k] && isto(p[k], b[k], ZADANO[k]))) m[k] = p[k]; });
    if (p && !!p.dan !== !!b.dan) m.dan = !!p.dan;
    if (Object.keys(m).length) o[uid()] = m; else delete o[uid()];
    localStorage.setItem(MOJ, JSON.stringify(o));
  }
  function mojUkloni() { try { licniUpisi(null); } catch (e) {} primijeni(); }
  const imaMoj = () => !!(uid() && mojiSvi()[uid()]);
  function primijeni() {
    if (_ed) { const n = _ed.nacrti[_ed.profil]; upisiStil(n ? css(n) : ''); return; }
    const p = jeAdmin() ? _sve[profilKorisnika()] : licni();
    upisiStil(p ? css(p) : '');
  }
  function sacuvajKes() { try { localStorage.setItem(KES, JSON.stringify(_sve)); } catch (e) {} }

  async function ucitaj() {
    if (typeof sb === 'undefined' || !sb || typeof sbUser === 'undefined' || !sbUser || sbUser._cachedStub || navigator.onLine === false) return false;
    try {
      const q = sb.from('ui_izgled').select('profil,postavke');
      const r = typeof _withTimeout === 'function' ? await _withTimeout(q, 10000) : await q;
      if (r.error) throw r.error;
      const novo = {};
      (r.data || []).forEach(x => { if (PROFILI[x.profil]) novo[x.profil] = normalizuj(x.postavke); });
      _sve = novo; sacuvajKes(); primijeni();
      return true;
    } catch (e) { return false; }
  }

  // ── Editor: admin uređuje profile, ostali svoj izgled ──────────────────────────────────────────────
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function jeAdmin() { try { return typeof _stvarnoAdmin === 'function' ? _stvarnoAdmin() : !!(g.sbProfile && g.sbProfile.is_admin); } catch (e) { return false; } }
  function poruka(t) { if (typeof showToast === 'function') showToast(t); }

  function otvori() {
    if (!uid()) { poruka('Prvo se prijavi.'); return; }
    // Dok je editor otvoren dugmad na karti ne rade svoj posao, pa se tokom snimanja ne bi moglo pauzirati.
    try { if (typeof _anyRecOn === 'function' && _anyRecOn()) { poruka('Prvo završi snimanje, pa mijenjaj izgled.'); return; } } catch (e) {}
    const licno = !jeAdmin(), nacrti = {};
    if (licno) { const m = licni(); nacrti.moj = m ? normalizuj(m) : null; }
    else Object.keys(PROFILI).forEach(k => { nacrti[k] = _sve[k] ? normalizuj(_sve[k]) : null; });
    _ed = { licno, profil: licno ? 'moj' : profilKorisnika(), tab: 'sabloni', pod: 'gotovi', visoko: {}, dio: 'sve', ton: 'svi', ciljevi: new Set(), boja: 'slova', koraci: [], naprijed: [], pregledPrije: g._pregledKao, nacrti, izmijenjeno: new Set(), status: '' };
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    let bg = document.getElementById('uie-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'uie-bg';
      bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Editor izgleda');
      bg.addEventListener('click', klik);
      bg.addEventListener('input', unos);
      bg.addEventListener('change', izborCilja);
      bg.addEventListener('pointerdown', e => { if (e.target.closest('[data-a=prije]')) prije(true); });
      ['pointerup', 'pointercancel', 'pointerout'].forEach(v => bg.addEventListener(v, e => { if (e.target.closest('[data-a=prije]')) prije(false); }));
      document.body.appendChild(bg);
    }
    DODIRI.forEach(v => g.addEventListener(v, dodirTrake, { capture: true, passive: false }));
    render(); prikaziProfil(_ed.profil);
    ucitaj().then(ok => { if (ok && _ed) { Object.keys(_ed.nacrti).forEach(k => { const p = sacuvan(k); if (!_ed.izmijenjeno.has(k)) _ed.nacrti[k] = p ? normalizuj(p) : null; }); render(); primijeni(); } });
  }
  function zatvori() {
    if (_ed && _ed.izmijenjeno.size && typeof confirm === 'function' && !confirm('Ima nesačuvanih izmjena. Zatvoriti bez čuvanja?')) return;
    const prije = _ed && _ed.pregledPrije, licno = _ed && _ed.licno; _ed = null; DODIRI.forEach(v => g.removeEventListener(v, dodirTrake, true)); document.getElementById('uie-bg')?.remove(); document.getElementById('uie-nazad')?.remove();
    if (!licno) postaviPregled(prije); primijeni();
  }
  // Trake na karti izgledaju kao kod profila koji se uređuje (npr. admin ima samo
  // pilulu Lokacija, projektant cijelu donju traku). Privremeno — ne pamti se.
  function postaviPregled(v) {
    if (typeof g._pregledKao === 'undefined' || typeof _primijeniUlogeUI !== 'function') return;
    g._pregledKao = v || '';
    try { _primijeniUlogeUI(typeof sbProfile !== 'undefined' ? sbProfile : null); } catch (e) {}
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    const bar = document.getElementById('pregled-kao-bar'); if (bar) bar.remove();
  }
  function prikaziProfil(k) { if (k !== 'moj') postaviPregled(k === 'admin' ? '' : k); primijeni(); }
  // Dok je editor otvoren, dodir trake ili dugmeta na karti otvara njegove boje umjesto da ga pokrene.
  const DODIRI = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'contextmenu', 'click'];
  function dodirTrake(e) {
    const bg = document.getElementById('uie-bg'), el = e.target && e.target.closest ? e.target : null;
    if (!_ed || !bg || !el || bg.classList.contains('uie-skriven')) return;
    const q = el.closest('#tab-bar,#action-bar,#map-layer-btns,#map-zoom-btns'); if (!q) return;
    e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
    if (e.type !== 'click' && e.type !== 'touchend') return;
    if (e.type === 'touchend') dodirTrake.t = Date.now(); else if (Date.now() - (dodirTrake.t || 0) < 700) return;   // click istog dodira
    const dio = q.id === 'tab-bar' ? 'gornja' : q.id === 'action-bar' ? 'donja' : 'karta';
    otvoriDio(dio, 'boje'); _ed.boja = el.closest('#admin-tab-btn') ? 'korBg' : el.closest('.tab-btn.active') ? 'aktivna' : 'btnBg';
    render(); istakni(q);
  }
  function istakni(q) {
    q.classList.add('uie-cilj'); clearTimeout(istakni.t); istakni.t = setTimeout(() => document.querySelectorAll('.uie-cilj').forEach(x => x.classList.remove('uie-cilj')), 900);
  }
  function otvoriDio(t, pod) {
    _ed.tab = t; _ed.boja = 'slova'; _ed.ciljevi = new Set(CILJEVI[t] ? [t] : []);
    _ed.pod = podovi(t)[pod || _ed.pod] ? pod || _ed.pod : Object.keys(podovi(t))[0];
  }
  // Pritisni i drži: vidi se izgled koji korisnici imaju sada.
  function prije(da) { if (!_ed) return; if (da) { const p = sacuvan(_ed.profil); upisiStil(p ? css(p) : ''); } else primijeni(); }

  const slikaStanja = () => { const p = _ed.nacrti[_ed.profil]; return { profil: _ed.profil, p: p ? normalizuj(p) : null, bio: _ed.izmijenjeno.has(_ed.profil) }; };
  // Jedan korak po potezu: povlačenje klizača se ne gomila.
  function zapamti(kljuc) {
    _ed.naprijed = [];
    const zadnji = _ed.koraci[_ed.koraci.length - 1];
    if (kljuc && zadnji && zadnji.kljuc === kljuc && zadnji.profil === _ed.profil) return;
    _ed.koraci.push(Object.assign({ kljuc }, slikaStanja()));
    if (_ed.koraci.length > 40) _ed.koraci.shift();
  }
  function korak(iz, u) {
    const k = iz.pop(); if (!k) return;
    _ed.profil = k.profil; u.push(slikaStanja());
    _ed.nacrti[k.profil] = k.p; _ed.status = ''; _ed.nij = null;
    if (k.bio) _ed.izmijenjeno.add(k.profil); else _ed.izmijenjeno.delete(k.profil);
    render(); prikaziProfil(k.profil);
  }
  // Izgledi koji su bili sačuvani prije zadnjih izmjena (na ovom uređaju, po 5 za profil).
  const HIST = 'tvlake_ui_historija_v1';
  function lsNiz(k, prazno) { try { const o = JSON.parse(localStorage.getItem(k) || 'null'); return o && typeof o === 'object' ? o : prazno; } catch (e) { return prazno; } }
  function historijaDodaj(k, p) {
    if (!p) return; const h = lsNiz(HIST, {}); h[k] = [{ t: Date.now(), p }].concat(Array.isArray(h[k]) ? h[k] : []).slice(0, 5);
    try { localStorage.setItem(HIST, JSON.stringify(h)); } catch (e) {}
  }
  const historija = () => { const l = lsNiz(HIST, {})[_ed.profil]; return Array.isArray(l) ? l.filter(x => x && x.p) : []; };
  // Zadnjih pet boja koje nisu u paleti.
  const ZADNJE = 'tvlake_ui_zadnje_boje_v1';
  const zadnjeBoje = () => { const l = lsNiz(ZADNJE, []); return Array.isArray(l) ? l.filter(h => HEX.test(h)).slice(0, 5) : []; };
  function zadnjaDodaj(h) {
    if (PALETA.some(([x]) => x === h)) return;
    try { localStorage.setItem(ZADNJE, JSON.stringify([h].concat(zadnjeBoje().filter(x => x !== h)).slice(0, 5))); } catch (e) {}
  }
  // Vlastiti šabloni ostaju na telefonu administratora (najviše 6).
  const MOJI = 'tvlake_ui_moji_sabloni_v1';
  function mojiSabloni() {
    try { const l = JSON.parse(localStorage.getItem(MOJI) || '[]'); return Array.isArray(l) ? l.filter(m => m && m.id && m.v) : []; } catch (e) { return []; }
  }
  async function mojDodaj() {
    const l = mojiSabloni();
    if (l.length >= 6) { _ed.status = 'Najviše 6 vlastitih šablona — obriši neki.'; statusRed(); return; }
    let ime = 'Moj šablon ' + (l.length + 1);
    if (typeof _dlgPrompt === 'function') { ime = await _dlgPrompt('Naziv šablona', ime); if (ime == null || !_ed) return; }
    l.push({ id: 'moj' + Date.now(), naziv: String(ime).trim().slice(0, 30) || 'Moj šablon', v: normalizuj(Object.assign({}, ZADANO, _ed.nacrti[_ed.profil] || {})) });
    try { localStorage.setItem(MOJI, JSON.stringify(l)); _ed.status = 'Šablon je sačuvan na ovom telefonu.'; } catch (e) { _ed.status = 'Šablon nije sačuvan — memorija je puna.'; }
    render();
  }
  function mojBrisi(id) {
    try { localStorage.setItem(MOJI, JSON.stringify(mojiSabloni().filter(m => m.id !== id))); _ed.status = 'Šablon je obrisan.'; } catch (e) {}
    render();
  }
  function primijeniSablon(id) {
    zapamti();
    const p = _ed.nacrti[_ed.profil];
    const izvor = SABLONI[id] ? SABLONI[id].v : (mojiSabloni().find(m => m.id === id) || {}).v;
    if (!izvor) return;
    const novo = Object.assign({}, p || {}); // dijelovi koji nisu izabrani ostaju kakvi jesu
    DIJELOVI[_ed.dio][1].forEach(k => { if (izvor[k]) novo[k] = izvor[k]; });
    ['gornja', 'meni'].forEach(k => { if (novo[k] && DIJELOVI[_ed.dio][1].includes(k)) novo[k] = Object.assign({}, novo[k], svoje(p, k)); });
    if (novo.karta && novo.karta.velicina === undefined && p && p.karta) novo.karta = Object.assign({}, novo.karta, { velicina: p.karta.velicina });
    _ed.nacrti[_ed.profil] = normalizuj(novo);
    promijenjeno(true);
  }

  function primijeniMeniSablon(id) {
    const m = MENI_SABLONI[id]; if (!m) return;
    zapamti(); const p = nacrt(); p.meni = normDio(Object.assign({}, m.v, svoje(p, 'meni')), ZADANO.meni); promijenjeno(true);
  }
  // Dugmad na karti nemaju traku ispod sebe, pa providno dugme preuzima podlogu trake.
  const zaCilj = (v, k) => (k === 'karta' && v.btnAlfa < v.alfa ? Object.assign({}, v, { btnBg: v.bg, btnAlfa: v.alfa }) : v);
  function primijeniTrakeSablon(id) {
    const m = TRAKE_SABLONI[id]; if (!m) return;
    zapamti(); const p = nacrt();
    meta().forEach(k => { p[k] = normDio(Object.assign({ stil: p[k] && p[k].stil, velicina: p[k] && p[k].velicina }, zaCilj(m.v, k), svoje(p, k)), ZADANO[k]); });   // boje ne mijenjaju izabran izgled ni veličinu dugmadi
    promijenjeno(true);
  }
  function primijeniDonjaSablon(id) {
    const m = DONJA_SABLONI[id]; if (!m) return;
    zapamti(); nacrt().donja = normDio(m.v, ZADANO.donja); promijenjeno(true);
  }
  // Slova se mijenjaju samo tamo gdje se stvarno slabo vide: bijela ili tamna, šta je čitljivije.
  function popraviSlova() {
    zapamti(); const p = nacrt();
    meta().forEach(k => {
      const o = p[k] || normDio({}, ZADANO[k]);
      if (!slaboSeVidi(o)) return;
      const b = Object.assign({}, o, { slova: '#ffffff' }), t = Object.assign({}, o, { slova: '#14181d' });
      p[k] = normDio(kontrast(b) >= kontrast(t) ? b : Object.assign(t, { obris: false }), ZADANO[k]);
    });
    promijenjeno(true);
  }
  function nacrt() {
    if (!_ed.nacrti[_ed.profil]) _ed.nacrti[_ed.profil] = normalizuj({});
    return _ed.nacrti[_ed.profil];
  }
  const meta = () => (_ed.tab === 'sabloni' ? Object.keys(ZADANO) : _ed.tab === 'meni' ? ['meni'] : [_ed.tab].concat(Object.keys(CILJEVI).filter(k => k !== _ed.tab && _ed.ciljevi.has(k))));
  // Vrijednosti koje kontrole prikazuju: prvi označeni cilj, a polja koja on nema
  // (npr. "aktivni tab" uz dugmad na karti) uzimaju se od sljedećeg označenog.
  function prikaz() {
    const p = _ed.nacrti[_ed.profil] || {};
    return meta().reverse().reduce((o, k) => Object.assign(o, p[k] || ZADANO[k]), {});
  }
  // Izmjena ide na SVE označene ciljeve, ali samo na polja koja cilj stvarno ima.
  function upisi(polja) {
    zapamti(Object.keys(polja).length === 1 ? Object.keys(polja)[0] : '');
    const p = nacrt();
    meta().forEach(k => {
      const nova = Object.keys(polja).filter(f => f in ZADANO[k]);
      if (!nova.length) return;
      if (!p[k]) p[k] = normDio({}, ZADANO[k]);
      nova.forEach(f => { p[k][f] = polja[f]; });
    });
  }
  function promijenjeno(crtaj) { _ed.izmijenjeno.add(_ed.profil); _ed.status = ''; primijeni(); if (crtaj) render(); else statusRed(); }

  function zadano() {
    zapamti();
    const p = _ed.nacrti[_ed.profil];
    // Lično: „Zadano” vraća ono što je za taj dio postavio admin.
    const b = _ed.licno ? _sve[profilKorisnika()] : null;
    if (p) meta().forEach(k => { if (b && b[k]) p[k] = normDio(b[k], ZADANO[k]); else delete p[k]; });
    if (p && !Object.keys(ZADANO).some(k => p[k])) _ed.nacrti[_ed.profil] = null;
    promijenjeno(true);
  }
  function pogledajKartu() {
    pogledajMeni(true);
  }
  function pogledajMeni(samoKarta) {
    const bg = document.getElementById('uie-bg'); if (!bg) return;
    bg.classList.add('uie-skriven');
    const nazad = document.createElement('button');
    nazad.type = 'button'; nazad.id = 'uie-nazad'; nazad.textContent = '‹ Nazad u EDITOR';
    nazad.addEventListener('click', () => {
      nazad.remove(); bg.classList.remove('uie-skriven');
      try { if (typeof closeMenuDropdown === 'function') closeMenuDropdown(); } catch (e) {}
    });
    document.body.appendChild(nazad);
    if (samoKarta === true) return;
    // Poslije tekućeg klika — inače ga "klik van Menija" odmah zatvori.
    setTimeout(() => { try { if (typeof toggleMenuDropdown === 'function') toggleMenuDropdown(); } catch (e) {} }, 60);
  }

  function klik(e) {
    const bg = e.currentTarget;
    e.stopPropagation();
    if (e.target === bg || e.target.closest('.uie-x')) { zatvori(); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'profil') { _ed.profil = v; render(); prikaziProfil(v); return; }
    if (a === 'sablon') { primijeniSablon(v); return; }
    if (a === 'mstil') { primijeniMeniSablon(v); return; }
    if (a === 'kstil') { upisi({ stil: v }); promijenjeno(true); return; }
    if (a === 'tstil') { primijeniTrakeSablon(v); return; }
    if (a === 'dstil') { primijeniDonjaSablon(v); return; }
    if (a === 'raspored' || a === 'obojeno') { upisi({ [a]: v }); promijenjeno(true); return; }
    if (a === 'popravi') { popraviSlova(); return; }
    if (a === 'dio') { _ed.dio = v; render(); return; }
    if (a === 'ton') { _ed.ton = v; render(); return; }
    if (a === 'aktivniStil') { upisi({ aktivniStil: v }); promijenjeno(true); return; }
    if (a === 'izgled') { upisi({ izgled: v }); promijenjeno(true); return; }
    if (a === 'ponisti') { korak(_ed.koraci, _ed.naprijed); return; }
    if (a === 'ponovi') { korak(_ed.naprijed, _ed.koraci); return; }
    if (a === 'tab') { otvoriDio(v); render(); const q = document.getElementById({ gornja: 'tab-bar', donja: 'action-bar', karta: 'map-layer-btns' }[v]); if (q) istakni(q); return; }
    if (a === 'pod') { _ed.pod = v; render(); return; }
    if (a === 'visina') { _ed.visoko[_ed.tab] = !visoko(); render(); return; }
    if (a === 'vrati') { const h = historija()[Number(v)]; if (h) { zapamti(); _ed.nacrti[_ed.profil] = normalizuj(h.p); promijenjeno(true); _ed.status = 'Vraćen raniji izgled — pritisni Sačuvaj.'; statusRed(); } return; }
    if (a === 'boja') { _ed.boja = v; render(); return; }
    if (a === 'paleta') { _ed.nij = null; upisi({ [_ed.boja]: v }); promijenjeno(true); return; }
    if (a === 'dizajn') { upisi(Object.assign({ dizajn: v }, DIZAJNI[v].v)); promijenjeno(true); return; }
    if (a === 'oblik') { upisi({ radius: Number(v) }); promijenjeno(true); return; }
    if (a === 'kolone') { upisi({ kolone: Number(v) }); promijenjeno(true); return; }
    if (a === 'kopiraj') {
      const izvor = normalizuj(nacrt());
      Object.keys(PROFILI).forEach(k => { if (k !== _ed.profil) { _ed.nacrti[k] = normalizuj(izvor); _ed.izmijenjeno.add(k); } });
      _ed.koraci = []; _ed.naprijed = []; _ed.status = 'Kopirano na sve profile — pritisni Sačuvaj.'; render(); return;
    }
    if (a === 'zadano') { zadano(); return; }
    if (a === 'pogled') { pogledajMeni(); return; }
    if (a === 'karta') { pogledajKartu(); return; }
    if (a === 'mojdodaj') { mojDodaj(); return; }
    if (a === 'mojbrisi') { mojBrisi(v); return; }
    if (a === 'sacuvaj') { sacuvaj(); }
  }
  function izborCilja(e) {
    if (!_ed) return; const d = e.target.dataset || {};
    if (d.c) { if (e.target.checked) _ed.ciljevi.add(d.c); else _ed.ciljevi.delete(d.c); render(); }
    if (d.st) {
      zapamti(); const p = nacrt(); if (!p.meni) p.meni = normDio({}, ZADANO.meni);
      p.meni.skrij = PROVJERE.skrij(e.target.checked ? p.meni.skrij.filter(k => k !== d.st) : p.meni.skrij.concat(d.st)); promijenjeno(true);
    }
    if (e.target.type === 'color' || d.k === 'nijansa') { zadnjaDodaj(prikaz()[_ed.boja]); render(); }
  }
  function unos(e) {
    const el = e.target; const k = el.dataset && el.dataset.k; if (!k || !_ed) return;
    if (k === 'dan') { zapamti('dan'); nacrt().dan = el.checked; promijenjeno(true); return; }
    if (el.type === 'checkbox') upisi({ [k]: el.checked });
    else if (el.type === 'color') { _ed.nij = null; upisi({ [k]: el.value }); }
    else if (k === 'nijansa') { const n = Number(el.value); _ed.nij.v = n; upisi({ [_ed.boja]: mijesaj(n < 0 ? '#000000' : '#ffffff', _ed.nij.baza, Math.abs(n)) }); }
    else if (k === 'providnost') upisi({ alfa: 100 - Number(el.value) });
    else if (k === 'btnProv') upisi({ btnAlfa: 100 - Number(el.value) });
    else upisi({ [k]: Number(el.value) });
    const out = el.parentElement && el.parentElement.querySelector('output');
    if (out) out.textContent = izlaz(k, el.value);
    promijenjeno(false);
  }
  const izlaz = (k, v) => (k === 'nijansa' ? (Number(v) ? (v > 0 ? 'svjetlije ' : 'tamnije ') + Math.abs(v) + ' %' : 'osnovna') : k === 'radius' ? (Number(v) >= 999 ? 'kapsula' : v + ' px') : k === 'blur' || k === 'rubPx' ? v + ' px' : k === 'fs' ? (Number(v) ? v + ' px' : 'zadano') : v + ' %');

  async function sacuvaj() {
    const prof = Array.from(_ed.izmijenjeno);
    if (!prof.length) { _ed.status = 'Nema izmjena za čuvanje.'; statusRed(); return; }
    if (_ed.licno) {
      const p = _ed.nacrti.moj, staro = licni();
      try {
        licniUpisi(p ? normalizuj(p) : null); if (JSON.stringify(staro) !== JSON.stringify(licni())) historijaDodaj('moj', staro);
        _ed.izmijenjeno.clear(); _ed.status = 'Sačuvano na ovom telefonu. Vidiš ga samo ti.';
      } catch (e) { _ed.status = 'Nije sačuvano — memorija telefona je puna.'; }
      render(); primijeni(); return;
    }
    if (typeof sb === 'undefined' || !sb || navigator.onLine === false) { _ed.status = 'Čuvanje traži internet — izmjene su još samo u editoru.'; statusRed(); return; }
    _ed.status = 'Čuvam…'; statusRed();
    const greske = [];
    for (const k of prof) {
      const p = _ed.nacrti[k];
      try {
        const r = await sb.rpc('admin_set_ui_izgled', { p_profil: k, p_postavke: p ? normalizuj(p) : null });
        if (r.error) throw r.error;
        if (JSON.stringify(_sve[k] || null) !== JSON.stringify(p ? normalizuj(p) : null)) historijaDodaj(k, _sve[k]);
        if (p) _sve[k] = normalizuj(p); else delete _sve[k];
        _ed.izmijenjeno.delete(k);
      } catch (e) {
        const m = String((e && (e.message || e.code)) || e);
        greske.push(PROFILI[k] + ': ' + (/PGRST202|PGRST205|42P01|does not exist|ui_izgled/i.test(m) ? 'server nema tabelu — pokreni migraciju 20261216_ui_izgled.sql' : m));
      }
    }
    sacuvajKes();
    _ed.status = greske.length ? 'Nije sačuvano — ' + greske.join(' · ') : 'Sačuvano. Korisnici dobiju izgled pri sljedećem pokretanju ili osvježavanju.';
    render(); primijeni();
  }
  function statusRed() {
    const s = document.getElementById('uie-status'); if (!s || !_ed) return;
    s.textContent = _ed.status || (_ed.izmijenjeno.size ? 'Nesačuvano: ' + Array.from(_ed.izmijenjeno).map(imeProfila).join(', ') : _ed.licno ? (imaMoj() ? 'Tvoj izgled je sačuvan na ovom telefonu.' : 'Koristiš izgled koji imaju svi.') : (_ed.nacrti[_ed.profil] ? 'Sačuvan izgled za ovaj profil.' : 'Ovaj profil koristi zadani izgled aplikacije.'));
    s.className = _ed.status || _ed.izmijenjeno.size ? 'paznja' : '';
  }

  const chip = (a, v, naziv, izabran) => '<button type="button" data-a="' + a + '" data-v="' + v + '" aria-pressed="' + !!izabran + '">' + esc(naziv) + '</button>';
  const chips = (a, parovi, sel) => '<div class="uie-chips" data-chips="' + a + '">' + parovi.map(([v, n]) => chip(a, v, n, v === sel)).join('') + '</div>';
  const kv = (k, n, v) => '<label class="uie-chk"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '><span>' + n + '</span></label>';
  const klizac = (k, n, v, min, max, st) => '<label class="uie-kl"><span>' + n + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + (st || 1) + '" value="' + v + '"><output>' + izlaz(k, v) + '</output></label>';

  // Odnos svjetline slova i podloge (WCAG). Karta ispod je pretpostavljena kao srednje svijetla.
  const svj = h => { const c = [1, 3, 5].map(i => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const mijesaj = (gore, dole, a) => '#' + [1, 3, 5].map(i => Math.round(parseInt(gore.slice(i, i + 2), 16) * a / 100 + parseInt(dole.slice(i, i + 2), 16) * (1 - a / 100)).toString(16).padStart(2, '0')).join('');
  function kontrast(t) {
    const iza = 'sekBg' in t ? t.sekBg : 'bg' in t ? mijesaj(t.bg, '#b9c0ac', t.alfa) : '#b9c0ac';
    const a = svj(t.slova), b = svj(mijesaj(t.btnBg, iza, t.btnAlfa));
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }
  // Tamni obris spašava svijetla slova na providnoj traci, pa se tada ne upozorava.
  const slaboSeVidi = t => kontrast(t) < 3 && !(t.obris && svj(t.slova) > .35);
  const upozorenje = t => (slaboSeVidi(t) ? '<p class="uie-upoz">⚠ Slova se slabo vide na ovoj podlozi. Smanji providnost ili izaberi drugu boju slova. <button type="button" data-a="popravi">Popravi</button></p>' : '');

  const upozCiljevi = () => { const p = _ed.nacrti[_ed.profil] || {}; const l = meta().filter(k => p[k] && slaboSeVidi(p[k])); return l.length ? upozorenje(p[l[0]]) : ''; };
  const imeBoje = h => (PALETA.find(([x]) => x === h) || [h, h.toUpperCase()])[1];
  function bojeHtml(t, popis) {
    const polja = popis.filter(([k]) => k in t && (k !== 'linija' || t.aktivniStil !== 'ispuna') && (!KOR.includes(k) || (_ed.profil === 'admin' && _ed.tab === 'gornja')));
    if (!polja.some(([k]) => k === _ed.boja)) _ed.boja = (polja.find(([k]) => k === 'slova') || polja[0])[0];
    const k = _ed.boja, mj = _ed.profil + _ed.tab + k, jos = zadnjeBoje(), vr = f => t[f] || t.slova;   // prazno = ista boja kao slova
    if (!_ed.nij || _ed.nij.k !== mj) _ed.nij = { k: mj, baza: vr(k), v: 0 };
    const uzorak = ([h, n]) => '<button type="button" data-a="paleta" data-v="' + h + '" title="' + n + '" aria-label="' + n + '" aria-pressed="' + (vr(k) === h) + '"><i style="background:' + h + '"></i></button>';
    return '<div class="uie-uloge">' + polja.map(([f, n]) => '<button type="button" data-a="boja" data-v="' + f + '" aria-pressed="' + (f === k) + '"><i style="background:' + vr(f) + '"></i><span>' + n + '</span></button>').join('') + '</div>' +
      '<div class="uie-paleta">' + PALETA.map(uzorak).join('') + jos.map(h => uzorak([h, h.toUpperCase()])).join('') +
      '<label class="uie-boja" title="Druga boja"><input type="color" data-k="' + k + '" value="' + vr(k) + '" aria-label="Druga boja po izboru"></label></div>' +
      klizac('nijansa', 'Nijansa · ' + imeBoje(vr(k)), _ed.nij.v, -60, 60, 5);
  }
  const uzorakStil = (v, t) => { const o = Object.assign({}, t, v); return 'background:' + rgba(o.btnBg || '#f1f5f9', Math.max(o.btnAlfa || 0, 6)) + ';border:' + o.rubPx + 'px solid ' + o.rub + ';border-radius:' + Math.min(o.radius, 16) + 'px;color:' + o.slova; };
  const oblikHtml = t => '<div class="uie-oblici">' + OBLICI.map(([n, v]) => '<button type="button" data-a="oblik" data-v="' + v + '" aria-pressed="' + (v === t.radius) + '"><i style="border-radius:' + Math.min(v, 14) + 'px"></i><span>' + n + '</span></button>').join('') + '</div>' + (t.radius >= 999 ? '' : klizac('radius', 'Zaobljenje', t.radius, 0, 30));
  const oblikIme = r => (OBLICI.find(([, v]) => v === r) || [r + ' px'])[0];

  // Umanjena traka: tri dugmeta, srednje je otvoreni tab.
  const aktivnoMini = o => (o.aktivniStil === 'crta' ? 'box-shadow:inset 0 -2px 0 ' + o.linija : o.aktivniStil === 'obris' ? 'border:2px solid ' + o.linija : 'background:' + o.aktivna);
  function trakaMini(v) {
    const o = normDio(v, ZADANO.gornja), st = 'background:' + rgba(o.btnBg, o.btnAlfa) + ';border:' + Math.min(o.rubPx, 1.5) + 'px solid ' + o.rub + ';border-radius:' + Math.min(o.radius, 9) + 'px;color:' + o.slova + ';text-shadow:' + (o.obris ? '0 0 2px #000' : 'none') + ';';
    return '<span class="uie-mapa uie-tm"><em style="background:' + rgba(o.bg, o.alfa) + '"><i style="' + st + '">Aa</i><i style="' + st + aktivnoMini(o) + '">Aa</i><i style="' + st + '">Aa</i></em></span>';
  }
  const istaTraka = v => { const p = _ed.nacrti[_ed.profil]; return !!p && meta().every(k => p[k] && JSON.stringify(normDio(p[k], ZADANO[k])) === JSON.stringify(normDio(Object.assign({ stil: p[k].stil, velicina: p[k].velicina }, zaCilj(v, k), svoje(p, k)), ZADANO[k]))); };

  // Umanjena donja traka sa pravim ikonama, u rasporedu i bojama šablona.
  const MINI = [['dm-tractor', 'Snimi'], ['dm-tracks', 'Trag'], ['ic-uglomjer', 'Izmjeri'], ['dm-location', 'Lokac.']];
  function donjaMini(v) {
    const o = normDio(v, ZADANO.donja), boje = [DUGMAD[0], DUGMAD[1], DUGMAD[2], DUGMAD[5]];
    const dug = MINI.map(([ik, n], i) => {
      const [, puna, svijetla] = boje[i], glavno = o.raspored === 'istaknuto' && !i, cijelo = glavno || o.obojeno === 'dugme';
      const st = 'background:' + (cijelo ? puna : rgba(o.btnBg, o.btnAlfa)) + ';border:' + Math.min(o.rubPx, 1) + 'px solid ' + o.rub + ';border-radius:' + Math.min(o.radius, 9) + 'px;color:' + (cijelo ? '#fff' : o.slova) + (o.obojeno === 'crta' ? ';box-shadow:inset 0 2px 0 ' + svijetla : '');
      const pod = o.obojeno === 'ikona' ? puna : cijelo ? 'rgba(255,255,255,.2)' : /^(red|velike)$/.test(o.raspored) || o.obojeno === 'crta' ? 'transparent' : o.ikonaBg;
      return '<i' + (glavno ? ' class="gl"' : '') + ' style="' + st + '"><b style="--dm-accent:currentColor;background:' + pod + (o.obojeno === 'ikona' ? ';color:#fff' : '') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + (ik.startsWith('dm-') ? 'static/icons/navigation.svg' : '') + '#' + ik + '"/></svg></b><u>' + n + '</u></i>';
    }).join('');
    return '<span class="uie-mapa uie-dm" data-r="' + o.raspored + '"><em style="background:' + rgba(o.bg, o.alfa) + ';--r:' + o.rub + '">' + dug + '</em></span>';
  }
  const istaDonja = v => { const p = _ed.nacrti[_ed.profil]; return !!(p && p.donja) && JSON.stringify(normDio(p.donja, ZADANO.donja)) === JSON.stringify(normDio(v, ZADANO.donja)); };

  // Izgled tri dugmeta desno na karti (ima vlastite boje, +/− i dalje prati boje ispod).
  function dugmadKarteHtml() {
    if (!g.UiDugmad) return '';
    const K = (_ed.nacrti[_ed.profil] || {}).karta || ZADANO.karta, sad = K.stil;
    const stavke = [['zadano', 'Zadano', 'kakva su sada']].concat(Object.keys(g.UiDugmad.STILOVI).map(k => [k, g.UiDugmad.STILOVI[k].naziv, g.UiDugmad.STILOVI[k].opis]));
    return '<p class="uie-korak">Dugmad na karti <small>(strelica, karte, omiljene, oznake, + i −)</small></p>' + klizac('velicina', 'Veličina dugmadi', K.velicina, 60, 120, 5) +
      '<p class="uie-nap">Ispod 80 % ih je teže pogoditi prstom.</p><div class="uie-msab uie-dkar">' + stavke.map(([k, n, o]) =>
      '<button type="button" data-a="kstil" data-v="' + k + '" aria-pressed="' + (k === sad) + '">' + (k === 'zadano' ? '<span class="uie-mapa uie-dk"><i></i><i></i><i></i><i></i></span>' : g.UiDugmad.mini(k)) + '<span>' + n + '<small>' + o + '</small></span></button>').join('') + '</div>';
  }
  const slobodno = t => ('fs' in t ? klizac('fs', 'Veličina slova', t.fs, 0, 16) : '');
  function trakeHtml() {
    const t = prikaz(), T = _ed.tab, pod = _ed.pod, ima = k => meta().includes(k);
    const naslov = x => '<p class="uie-korak">' + x + '</p>';
    let h = '<div class="uie-isto" role="group" aria-label="Mijenjaj zajedno"><span>Zajedno sa:</span>' + Object.keys(CILJEVI).filter(k => k !== T).map(k => '<label><input type="checkbox" data-c="' + k + '"' + (_ed.ciljevi.has(k) ? ' checked' : '') + '><span>' + CILJEVI[k] + '</span></label>').join('') + '</div>' +
      (_ed.profil === 'admin' && T === 'donja' ? '<p class="uie-nap">Administrator na karti ima samo dugme Lokacija. Cijelu traku vidiš na profilu Projektant.</p>' : '') + upozCiljevi();
    if (pod === 'sabloni') h += (T === 'karta' ? dugmadKarteHtml() + naslov('Boje') : '') +
      (T === 'donja' ? '<div class="uie-msab uie-dsab">' + Object.keys(DONJA_SABLONI).map(k => { const m = DONJA_SABLONI[k]; return '<button type="button" data-a="dstil" data-v="' + k + '" aria-pressed="' + istaDonja(m.v) + '">' + donjaMini(m.v) + '<span>' + m.naziv + '<small>' + m.opis + '</small></span></button>'; }).join('') + '</div>' + naslov('Samo boje') : '') +
      '<div class="uie-msab">' + Object.keys(TRAKE_SABLONI).map(k => '<button type="button" data-a="tstil" data-v="' + k + '" aria-pressed="' + istaTraka(TRAKE_SABLONI[k].v) + '">' + trakaMini(TRAKE_SABLONI[k].v) + '<span>' + TRAKE_SABLONI[k].naziv + '</span></button>').join('') + '</div>';
    if (pod === 'boje') h += bojeHtml(t, BOJE);
    if (pod === 'oblik') h += oblikHtml(t) + naslov('Dizajn') +
      '<div class="uie-dizajni">' + Object.keys(DIZAJNI).map(k => '<button type="button" data-a="dizajn" data-v="' + k + '" aria-pressed="' + (t.dizajn === k) + '"><span class="uie-mapa"><em style="background:' + rgba(t.bg || t.btnBg, DIZAJNI[k].v.alfa) + '"><i style="' + uzorakStil(DIZAJNI[k].v, t) + '">Aa</i><i style="' + uzorakStil(DIZAJNI[k].v, t) + '">Aa</i></em></span><span>' + DIZAJNI[k].naziv + '</span></button>').join('') + '</div>' +
      (ima('gornja') ? naslov('Otvoreni tab') + chips('aktivniStil', Object.keys(AKTIVNI).map(k => [k, AKTIVNI[k]]), t.aktivniStil) : '') +
      (ima('donja') ? naslov('Raspored donje trake') + chips('raspored', Object.keys(RASPOREDI).map(k => [k, RASPOREDI[k]]), t.raspored) + naslov('Vlastita boja dugmeta') + chips('obojeno', Object.keys(OBOJENO).map(k => [k, OBOJENO[k]]), t.obojeno) : '');
    if (pod === 'detalji') h += ('alfa' in t ? klizac('providnost', 'Providnost trake', 100 - t.alfa, 0, 100) : '') +
      klizac('btnProv', 'Providnost dugmeta', 100 - t.btnAlfa, 0, 100) + klizac('blur', 'Zamućenje karte iza', t.blur, 0, 20) + klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5) + slobodno(t) +
      kv('obris', 'Tamni obris oko slova (čitljivost na karti)', t.obris) + (ima('donja') ? kv('stanja', 'Zadrži boje stanja (Lokacija, Snimi vlaku)', t.stanja) : '');
    return h;
  }
  // Umanjeni Meni u bojama i rasporedu šablona.
  function meniMini(v) {
    const m = normDio(v, ZADANO.meni), s = Object.values(SEK_BOJE), ik = i => 'background:' + (m.bojeSek ? s[i] : m.ikonaBg), krug = m.izgled === 'krugovi', red2 = i => (m.bojeSek || m.bojePl ? s[i] : m.naglasak);
    const st = 'background:' + m.btnBg + ';border-color:' + m.rub + ';border-radius:' + Math.min(m.radius, 12) / 2 + 'px', linija = '<u style="background:' + (m.bojePl ? '#fff' : m.slova) + '"></u>', boji = i => (m.bojePl ? ';background:' + s[i] + ';border-color:' + s[i] : krug || m.izgled === 'lista' ? ';background:transparent' : '');
    const red = (i, n) => '<span class="uie-ms" style="background:' + m.sekBg + ';border-color:' + m.rub + ';border-radius:' + Math.min(m.radius, 16) / 2 + 'px"><q style="background:' + (m.zagTraka ? red2(i) + ';width:100%;height:5px' : m.naglasak) + '"></q>' + Array.from({ length: n }, () => '<i style="' + st + boji(i) + '"><b style="' + ik(i) + '"></b>' + linija + '</i>').join('') + '</span>';
    const n = { plocice: 3, krugovi: 3, kartice: 4, lista: 2, velike: 2, zbijene: 8 }[m.izgled];
    return '<span class="uie-mm" data-izgled="' + m.izgled + '" style="background:' + m.bg + ';border-color:' + m.rub + '"><span class="uie-mh"><i style="' + st + '"></i><i style="' + st + '"></i><i class="zlato" style="border-radius:' + Math.min(m.radius, 12) / 2 + 'px"></i></span>' + red(0, n) + red(1, n) + '</span>';
  }
  const istiMeni = v => { const p = _ed.nacrti[_ed.profil]; return !!(p && p.meni) && JSON.stringify(normDio(p.meni, ZADANO.meni)) === JSON.stringify(normDio(Object.assign({}, v, svoje(p, 'meni')), ZADANO.meni)); };
  // Nude se samo stavke koje taj profil stvarno ima (uloga ih krije sa hidden ili style).
  function stavkeHtml(t) {
    const M = document.getElementById('menu-dropdown'), ima = k => { const e = k.startsWith('s_') ? true : M && M.querySelector('.mdrop-item[onclick*="' + STAVKE[k][1] + '"]'); return e === true || (e && !e.hidden && e.style.display !== 'none'); };
    let sek = '';
    return '<p class="uie-nap">Skini kvačicu za ono što ' + (_ed.licno ? 'ti' : 'ovom profilu') + ' ne treba. Pretraga u Meniju to i dalje nalazi.</p><div class="uie-stavke">' + Object.keys(STAVKE).filter(ima).map(k => {
      if (k.startsWith('s_')) sek = k;
      const zak = sek && sek !== k && t.skrij.includes(sek);
      return '<label' + (k.startsWith('s_') ? ' class="uie-sek"' : '') + '><input type="checkbox" data-st="' + k + '"' + (t.skrij.includes(k) || zak ? '' : ' checked') + (zak ? ' disabled' : '') + '><span>' + STAVKE[k][0] + '</span></label>';
    }).join('') + '</div>';
  }
  function meniHtml() {
    const t = prikaz(), pod = _ed.pod, naslov = x => '<p class="uie-korak">' + x + '</p>';
    return '<button type="button" class="uie-pogled" data-a="pogled">Pogledaj Meni uživo</button>' + upozCiljevi() + (pod === 'sabloni' ?
      '<div class="uie-msab">' + Object.keys(MENI_SABLONI).map(k => { const m = MENI_SABLONI[k]; return '<button type="button" data-a="mstil" data-v="' + k + '" aria-pressed="' + istiMeni(m.v) + '">' + meniMini(m.v) + '<span>' + m.naziv + '<small>' + m.opis + '</small></span></button>'; }).join('') + '</div>' : pod === 'boje' ?
      bojeHtml(t, BOJE_MENI) + kv('bojeSek', 'Ikone u boji svoje sekcije', t.bojeSek) + kv('bojePl', 'Cijela pločica u boji sekcije', t.bojePl) + kv('zagTraka', 'Naslov sekcije kao traka u boji', t.zagTraka) : pod === 'oblik' ?
      naslov('Raspored stavki') + chips('izgled', Object.keys(IZGLEDI).map(k => [k, IZGLEDI[k]]), t.izgled) + naslov('Kolone pločica') + chips('kolone', [[0, 'Zadano'], [2, '2'], [3, '3'], [4, '4']], t.kolone) + naslov('Oblik pločica') + oblikHtml(t) : pod === 'stavke' ? stavkeHtml(t) :
      klizac('providnost', 'Providnost Menija', 100 - t.alfa, 0, 100) + klizac('btnProv', 'Providnost pločice', 100 - t.btnAlfa, 0, 100) + klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5) + slobodno(t) + kv('stanja', 'Zadrži boje reda Server (Pošalji, Pošta)', t.stanja));
  }

  // Umanjeni telefon: gornja traka, dugmad na karti i donja traka u bojama šablona.
  function telefon(v) {
    const G = normDio(v.gornja, ZADANO.gornja), D = normDio(v.donja, ZADANO.donja), K = normDio(v.karta, ZADANO.karta);
    const dug = (o, tekst, jos) => '<i style="background:' + rgba(o.btnBg, o.btnAlfa) + ';border-color:' + o.rub + ';border-radius:' + Math.min(o.radius, 12) + 'px;color:' + o.slova + ';' + (jos || '') + '">' + tekst + '</i>';
    const traka = (o, sadrzaj) => '<em style="background:' + rgba(o.bg, Math.max(o.alfa, 12)) + '">' + sadrzaj + '</em>';
    return '<span class="uie-mapa uie-tel">' + traka(G, dug(G, 'Meni') + dug(G, 'Karta', aktivnoMini(G)) + dug(G, 'Vlake')) +
      '<b>' + dug(K, '+') + dug(K, '★') + '</b>' + traka(D, dug(D, 'Tragovi') + dug(D, 'Izmjeri') + dug(D, 'Lokacija')) + '</span>';
  }
  function sabloniHtml() {
    const sad = _ed.nacrti[_ed.profil], isti = v => { if (!sad) return false; return DIJELOVI[_ed.dio][1].every(k => JSON.stringify(normDio(Object.assign({ velicina: sad[k] && sad[k].velicina }, v[k], svoje(sad, k)), ZADANO[k])) === JSON.stringify(normDio(sad[k], ZADANO[k]))); };
    const red = (id, naziv, v) => '<button type="button" data-a="sablon" data-v="' + esc(id) + '" aria-pressed="' + isti(v) + '">' + telefon(v) + '<span>' + esc(naziv) + '</span></button>';
    const moji = mojiSabloni();
    const svijetla = id => svj(SABLONI[id].c.bg) > .4;
    const popis = Object.keys(SABLONI).filter(id => _ed.ton === 'svi' || svijetla(id) === (_ed.ton === 'svijetli'));
    if (_ed.pod === 'moji') return '<button type="button" class="uie-pogled" data-a="mojdodaj">+ Sačuvaj trenutni izgled kao šablon</button>' +
      (moji.length ? '<div class="uie-sabloni uie-moji">' + moji.map(m => '<div>' + red(m.id, m.naziv, m.v) + '<button type="button" class="uie-brisi" data-a="mojbrisi" data-v="' + esc(m.id) + '" aria-label="Obriši šablon ' + esc(m.naziv) + '">Obriši</button></div>').join('') + '</div>' : '<p class="uie-nap">Nema vlastitih. Doradi izgled pa ga sačuvaj ovdje za kasnije.</p>');
    if (_ed.pod === 'vise') {
      const d = n => String(n).padStart(2, '0'), kad = t => { const x = new Date(t); return d(x.getDate()) + '.' + d(x.getMonth() + 1) + '. u ' + d(x.getHours()) + ':' + d(x.getMinutes()); }, h = historija();
      return '<p class="uie-lbl">' + (_ed.licno ? 'Moji raniji izgledi' : 'Raniji izgledi profila ' + PROFILI[_ed.profil]) + '</p>' + (h.length ? '<div class="uie-hist">' + h.map((x, i) => '<div>' + telefon(x.p) + '<span>Važio do ' + kad(x.t) + '</span><button type="button" data-a="vrati" data-v="' + i + '">Vrati</button></div>').join('') + '</div>' : '<p class="uie-nap">Kad sačuvaš novi izgled, prethodni ostaje ovdje (zadnjih 5, na ovom uređaju).</p>') +
        (_ed.licno ? '' : '<button type="button" class="uie-pogled" data-a="kopiraj">Kopiraj ovaj izgled na sve profile</button>') + kv('dan', 'Primijeni i u dnevnom modu', !!(sad && sad.dan));
    }
    return '<p class="uie-korak uie-prvi">Na šta ide šablon</p>' + chips('dio', Object.keys(DIJELOVI).map(k => [k, DIJELOVI[k][0]]), _ed.dio) +
      chips('ton', [['svi', 'Svi (' + Object.keys(SABLONI).length + ')'], ['tamni', 'Tamni'], ['svijetli', 'Svijetli']], _ed.ton) +
      '<div class="uie-sabloni">' + popis.map(id => red(id, SABLONI[id].naziv, SABLONI[id].v)).join('') + '</div>';
  }
  // Trake i dugmad se uređuju u nižem prozoru, da se karta i dugmad na njoj vide dok se mijenjaju.
  const visoko = () => (_ed.tab in _ed.visoko ? _ed.visoko[_ed.tab] : !CILJEVI[_ed.tab]);
  function render() {
    const bg = document.getElementById('uie-bg'); if (!bg || !_ed) return;
    const mjesto = _ed.profil + _ed.tab + _ed.pod, sc = render._mjesto === mjesto ? (bg.querySelector('.uie-body')?.scrollTop || 0) : 0;
    render._mjesto = mjesto;   // drugi tab ili profil počinje od vrha
    const p = _ed.nacrti[_ed.profil] || {};
    const v = visoko(), ik = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
    bg.innerHTML = '<section class="uie-sh"' + (v ? '' : ' data-nisko') + '>' +
      '<header class="uie-h">' + (_ed.licno ? '<b class="uie-moj">Moj izgled</b>' : '<div class="uie-seg" role="group" aria-label="Profil čiji izgled uređuješ">' + Object.keys(PROFILI).map(k => '<button type="button" data-a="profil" data-v="' + k + '" aria-pressed="' + (k === _ed.profil) + '" title="' + PROFILI[k] + '">' + { admin: 'Admin', projektant: 'Projektant', teren: 'Terenski' }[k] + (_ed.izmijenjeno.has(k) ? '<i title="Nesačuvano"></i>' : '') + '</button>').join('') + '</div>') +
      '<button type="button" class="uie-oko" data-a="karta" aria-label="Vidi kartu">' + ik('M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6') + '</button>' +
      '<button type="button" class="uie-oko" data-a="visina" aria-label="' + (v ? 'Smanji prozor' : 'Povećaj prozor') + '">' + ik(v ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6') + '</button><button type="button" class="uie-x" aria-label="Zatvori editor">✕</button></header>' +
      '<div class="uie-vrh">' +
      '<div class="uie-tabs">' + Object.keys(TABOVI).map(k => chip('tab', k, TABOVI[k], _ed.tab === k)).join('') + '</div></div>' +
      '<div class="uie-podovi">' + Object.keys(podovi(_ed.tab)).map(k => chip('pod', k, podovi(_ed.tab)[k], _ed.pod === k)).join('') + '</div>' +
      '<div class="uie-body">' +
      (!p.dan && document.documentElement.getAttribute('data-field-theme') === 'day' && _ed.pod !== 'vise' ? '<div class="uie-upoz">Uključen je dnevni mod, pa se izmjene sada ne vide.' + kv('dan', 'Primijeni i u dnevnom modu', false) + '</div>' : '') +
      (_ed.tab === 'meni' ? meniHtml() : _ed.tab === 'sabloni' ? sabloniHtml() : trakeHtml()) +
      '</div><p id="uie-status" aria-live="polite"></p>' +
      '<footer class="uie-f">' +
      '<button type="button" data-a="ponisti" aria-label="Poništi"' + (_ed.koraci.length ? '' : ' disabled') + '>' + ik('M9 7L4 12l5 5M4 12h10a5 5 0 010 10h-3') + '</button>' +
      '<button type="button" data-a="ponovi" aria-label="Ponovi"' + (_ed.naprijed.length ? '' : ' disabled') + '>' + ik('M15 7l5 5-5 5M20 12H10a5 5 0 000 10h3') + '</button>' +
      '<button type="button" data-a="prije" title="Pritisni i drži">Prije</button><button type="button" data-a="zadano">Zadano</button>' +
      '<button type="button" class="uie-sac" data-a="sacuvaj"' + (_ed.izmijenjeno.size ? '' : ' data-mirno') + '>Sačuvaj</button></footer></section>';
    const body = bg.querySelector('.uie-body'); if (body) body.scrollTop = sc;
    statusRed();
  }

  g.UiEditor = { otvori, zatvori, ucitaj, primijeni, css, normalizuj, profilKorisnika, mojUkloni, imaMoj, _stanje: () => ({ sve: _sve, ed: _ed }) };
})(typeof window !== 'undefined' ? window : globalThis);
