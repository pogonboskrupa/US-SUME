// Postavke (v7.2.1): jedan ekran u Meniju za izgled, kartu, snimanje, obavještenja, internet i memoriju.
// Učitava se u zaglavlju, prije karte, jer podloga pri pokretanju mora biti poznata prije nje.
// Vrijednosti su lične i ostaju na telefonu. Kod ih čita sa Postavke.v('kljuc').
(function (g) {
  'use strict';
  const KES = 'tvlake_postavke_v1', DAN = 'tvlake_podsjetnik_dan';
  const ZADANO = { tema: 'rucno', tekst: 'normalna', rukavice: false, podloga: 'zadnja', zvuk: true, ekran: true, obPosta: true, obKretanje: true, podsjetnik: '15:30', wifi: false, maleSlike: false };
  const IZBOR = {
    tema: { rucno: 'Ručno', auto: 'Automatski' },
    tekst: { normalna: 'Normalna', veca: 'Veća', najveca: 'Najveća' },
    podloga: { zadnja: 'Zadnja', '⛰ Topo': 'Topo', '🛰 Satelit': 'Satelit', '📡 Google': 'Google', '🗺 Karta': 'Karta' },
    podsjetnik: { '': 'Isključen', '14:00': '14:00', '15:30': '15:30', '17:00': '17:00' },
  };
  const doc = g.document;
  let P = {};
  try { const o = JSON.parse(g.localStorage.getItem(KES) || '{}'); if (o && typeof o === 'object') P = o; } catch (e) {}
  function v(k) {
    const z = ZADANO[k], x = P[k];
    if (IZBOR[k]) return typeof x === 'string' && x in IZBOR[k] ? x : z;
    return typeof x === 'boolean' ? x : z;
  }
  const poruka = t => { try { g.showToast(t); } catch (e) {} };
  const zovi = (ime, ...a) => { try { return typeof g[ime] === 'function' ? g[ime](...a) : undefined; } catch (e) {} };

  // ── Primjena ──
  function izgled() {
    const h = doc.documentElement; if (!h.toggleAttribute) return;
    if (v('tekst') === 'normalna') h.removeAttribute('data-tekst'); else h.setAttribute('data-tekst', v('tekst'));
    h.toggleAttribute('data-rukavice', v('rukavice'));
  }
  // Ekran se u APK-u inače nikad ne gasi dok je aplikacija otvorena (FLAG_KEEP_SCREEN_ON).
  function ekran() {
    try { if (g.AndroidDevice && typeof g.AndroidDevice.ekranUpaljen === 'function') g.AndroidDevice.ekranUpaljen(v('ekran')); } catch (e) {}
    if (!v('ekran')) zovi('_releaseWakeLock');
    else if (zovi('_anyRecOn')) zovi('_acquireWakeLock');
  }
  function mjesto() {
    try { if (typeof lastP !== 'undefined' && lastP) return [lastP.la, lastP.lo]; } catch (e) {}
    try { const c = map.getCenter(); return [c.lat, c.lng]; } catch (e) {}
    return [44.88, 16.15];
  }
  // Dnevni mod od izlaska do zalaska sunca, na mjestu gdje je korisnik. Radi bez interneta.
  function temaPoSuncu(sad) {
    if (v('tema') !== 'auto' || typeof g._sunceDan !== 'function') return;
    sad = sad || new Date(); const [la, lo] = mjesto(), s = g._sunceDan(sad, la, lo);
    if (!s.izlaz || !s.zalaz) return;
    const dan = sad >= s.izlaz && sad < s.zalaz;
    if (dan !== (doc.documentElement.dataset.fieldTheme === 'day')) g.toggleFieldTheme(true);
  }
  function podsjeti(sad) {
    const t = v('podsjetnik'); if (!t) return false;
    sad = sad || new Date(); const [h, m] = t.split(':').map(Number), od = sad.getHours() * 60 + sad.getMinutes() - (h * 60 + m);
    if (od < 0 || od > 240) return false;   // propušten termin ne zvoni usred noći
    const dan = sad.getFullYear() + '-' + (sad.getMonth() + 1) + '-' + sad.getDate();
    try { if (g.localStorage.getItem(DAN) === dan) return false; } catch (e) {}
    if (zovi('_anyRecOn')) return false;    // dok se snima se čeka
    const n = (zovi('_serverNaCekanju') || {}).stavki || 0; if (!n) return false;
    try { g.localStorage.setItem(DAN, dan); } catch (e) {}
    const txt = 'Nije poslano na server: ' + n + '. Meni → Pošalji na server.';
    poruka('📤 ' + txt);
    try { if (doc.visibilityState !== 'visible' && g.AndroidNotif) g.AndroidNotif.show('📤 Kraj dana', txt); } catch (e) {}
    return true;
  }
  function otkucaj() { try { temaPoSuncu(); podsjeti(); } catch (e) {} }

  // Dva kratka tona uz vibraciju kad snimanje ne upisuje.
  let ac = null;
  function ton() {
    if (!v('zvuk')) return false;
    try {
      ac = ac || new (g.AudioContext || g.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      [0, .22].forEach(t => {
        const o = ac.createOscillator(), j = ac.createGain(), p = ac.currentTime + t;
        o.frequency.value = 880; j.gain.setValueAtTime(.0001, p); j.gain.exponentialRampToValueAtTime(.5, p + .02); j.gain.exponentialRampToValueAtTime(.0001, p + .16);
        o.connect(j); j.connect(ac.destination); o.start(p); o.stop(p + .18);
      });
      return true;
    } catch (e) { return false; }
  }

  function mreza() {
    try { const s = JSON.parse(g.AndroidDevice.status()); if (s.mreza) return s.mreza; } catch (e) {}
    const t = g.navigator && g.navigator.connection && g.navigator.connection.type;
    return t === 'cellular' ? 'mobilna' : t === 'wifi' || t === 'ethernet' ? 'wifi' : '';
  }
  // Veliko preuzimanje: pita samo kad se SIGURNO zna da je mobilna mreža. Nepoznato ne smeta.
  async function smijePreuzeti(sta) {
    if (!v('wifi') || mreza() !== 'mobilna' || typeof g._dlgConfirm !== 'function') return true;
    return !!await g._dlgConfirm(sta + ' troši mobilne podatke. Preuzeti sada ili sačekati Wi-Fi?', { title: 'Nisi na Wi-Fi mreži', okLabel: 'Preuzmi sada' });
  }

  function postavi(k, x) {
    P[k] = x; try { g.localStorage.setItem(KES, JSON.stringify(P)); } catch (e) { poruka('Postavka nije trajno sačuvana — memorija je puna.'); }
    if (k === 'tekst' || k === 'rukavice') { izgled(); setTimeout(() => zovi('_abVisinaSync'), 50); }
    if (k === 'tema') temaPoSuncu();
    if (k === 'ekran') ekran();
    if (k === 'zvuk' && x) ton();
    render();
  }

  // ── Ekran ──
  let tab = 'nalog';
  const TABOVI = { nalog: 'Nalog', izgled: 'Izgled', rad: 'Snimanje', podaci: 'Podaci' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Crtež uz red: prepoznaje se i bez čitanja. Boja pripada sekciji (CSS, .pst-t[data-t]).
  const CRT = {
    ime: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', sumarija: 'M12 3l5 7h-3l4 6h-5v5h-2v-5H6l4-6H7z', rm: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', prip: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4', uloga: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
    pin: 'M6 11h12v9H6zM9 11V7a3 3 0 016 0v4', promjena: 'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5', verzija: 'M12 4v11M7 11l5 5 5-5M5 20h14', odjava: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
    tema: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19', tekst: 'M4 19L9 6l5 13M6 14h6M16 19v-7h4M16 15.500h4', brzina: 'M4 17a8 8 0 1116 0M12 17l4-5', rukavice: 'M7 21v-6l-2-4 2-1 2 2V5h2v6V4h2v7V5h2v7l2-1v5l-2 5z', editor: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4',
    koord: 'M12 3v18M3 12h18M12 7a5 5 0 100 10 5 5 0 000-10', ozr: 'M3 16L16 3l5 5L8 21zM8 11l2 2M11 8l2 2M14 5l2 2', linije: 'M4 18c5 0 4-12 9-12 4 0 3 6 7 6', vlake: 'M12 21V11M12 11L5 4M12 13l7-7', podloga: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    zvuk: 'M5 10v4h3l5 4V6L8 10zM16 9a4 4 0 010 6', ekran: 'M7 3h10v18H7zM11 18h2', _suma: 'M12 3l6 9h-3l4 6H5l4-6H6zM12 18v3', baterija: 'M4 8h14v8H4zM18 11h2v2h-2M7 11v2', obPosta: 'M4 6h16v12H4zM4 7l8 6 8-6', obKretanje: 'M4 20l5-14 3 9 9-3z', podsjetnik: 'M12 5a8 8 0 100 16 8 8 0 000-16zM12 9v4l3 2M5 3L2 6M19 3l3 3',
    wifi: 'M4 10a12 12 0 0116 0M7 13.500a7 7 0 0110 0M12 18h.01', maleSlike: 'M4 5h16v14H4zM4 16l5-5 4 4 3-2 4 4', karte: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', kes: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', rad: 'M7 3h10v18H7zM10 7h4M10 11h4M10 15h2', uk: 'M12 3v9h9A9 9 0 1112 3z', kopija: 'M8 8h12v12H8zM4 16V4h12', vrati: 'M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2', zadano: 'M4 12a8 8 0 108-8H7M10 1L7 4l3 3',
  };
  const ik = k => (CRT[k] ? '<i class="pst-ik" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + CRT[k] + '"/></svg></i>' : '');
  const tekst = (n, o) => '<span><b>' + n + '</b>' + (o ? '<small>' + o + '</small>' : '') + '</span>';
  const red = {
    sw: (k, n, o, da) => '<button type="button" role="switch" class="pst-r" data-k="' + k + '" aria-checked="' + !!da + '">' + ik(k) + tekst(n, o) + '<i class="pst-sw" aria-hidden="true"></i></button>',
    ide: (a, n, o, vr) => '<button type="button" class="pst-r" data-a="' + a + '">' + ik(a) + tekst(n, o) + '<em>' + esc(vr || '') + ' ›</em></button>',
    izbor: (k, n, o) => '<div class="pst-r pst-iz"><p>' + ik(k) + tekst(n, o) + '</p><div role="group" aria-label="' + n + '">' + Object.keys(IZBOR[k]).map(x => '<button type="button" data-k="' + k + '" data-v="' + x + '" aria-pressed="' + (v(k) === x) + '">' + IZBOR[k][x] + '</button>').join('') + '</div></div>',
    info: (id, n, o, vr) => '<div class="pst-r" id="' + id + '">' + ik(id.slice(4)) + tekst(n, o) + '<em>' + esc(vr || '…') + '</em></div>',
  };
  const brzina = () => (g.DendroRender && g.DendroRender.state.userMode) || 'auto';
  const sek = (n, ...r) => '<section><h3>' + n + '</h3><div class="pst-k">' + r.join('') + '</div></section>';
  // ── Nalog ──
  let pinVidi = false, pinT = 0;
  const pinSakrij = () => { pinVidi = false; clearTimeout(pinT); };
  const profil = () => { try { return sbUser && sbProfile ? sbProfile : null; } catch (e) { return null; } };
  function nalogHtml() {
    const p = profil(); if (!p) return '<p class="pst-n">Nisi prijavljen.</p>';
    const n = (f, d) => { try { return f() || d; } catch (e) { return d; } };
    const teren = n(() => _jeTerenski(p), false), uloga = p.is_admin ? 'Administrator' : n(isVodeci, false) ? 'Vodeći projektant' : teren ? 'Terenski korisnik' : 'Projektant';
    const ime = [p.ime, p.prezime].filter(Boolean).join(' ').trim() || 'Korisnik', pin = n(nalogTrenutniPin, ''), sum = n(() => _sumKratko(p.sumarija), '') || '—';
    return '<div class="pst-ja"><i aria-hidden="true">' + esc(n(() => _nalogInicijali(p), '?')) + '</i><span><b>' + esc(ime) + '</b><small>' + esc(uloga + (teren ? '' : ' · ' + sum)) + '</small></span></div>' +
      sek('Moji podaci', red.ide('ime', 'Ime i prezime', '', ime), red.info('pst-uloga', 'Uloga', 'određuje je admin', uloga),
        teren ? red.ide('prip', 'Šumarija u kojoj radiš', '', n(() => _sumKratko(p.pripadnost), '') || 'odaberi') : red.info('pst-sumarija', 'Šumarija', 'mijenja je admin', sum),
        red.ide('rm', 'Radno mjesto', '', n(() => _rmNaziv(p.radno_mjesto), '') || 'odaberi')) +
      sek('Prijava', '<div class="pst-r" id="pst-pin">' + ik('pin') + tekst('Trenutni PIN', pin ? 'šifra kojom se prijavljuješ' : 'nije zapamćen na ovom telefonu, pa se ne može prikazati') +
        (pin ? '<em class="pst-pin">' + (pinVidi ? esc(pin) : '•'.repeat(4)) + '</em><button type="button" class="pst-vidi" data-a="pinvidi" aria-pressed="' + pinVidi + '">' + (pinVidi ? 'Sakrij' : 'Prikaži') + '</button>' : '') + '</div>',
        red.ide('promjena', 'Promijeni PIN', 'traži internet')) +
      (pin ? '' : '<p class="pst-n">PIN se pamti kad se prijaviš uz „Ostani prijavljen”. Ako si ga zaboravio, ovdje možeš odmah postaviti novi.</p>') +
      sek('Aplikacija', red.ide('verzija', 'Verzija', 'provjeri ima li nova', n(() => APP_VER, '')), red.ide('odjava', 'Odjava', 'ako nešto nije poslano, prvo te pita'));
  }
  function sadrzaj() {
    if (tab === 'nalog') return nalogHtml();
    if (tab === 'rad') return sek('Snimanje i GPS',
      red.sw('zvuk', 'Zvuk kad ne snima', 'uz vibraciju, da čuješ iz džepa', v('zvuk')),
      red.sw('ekran', 'Ekran ostaje upaljen', 'dok je aplikacija otvorena; ugasi da štediš bateriju, snimanje radi i dalje', v('ekran')),
      red.sw('_suma', 'Šumski mod', 'strožije filtriranje GPS-a pod krošnjama', (() => { try { return _forestMode; } catch (e) { return true; } })()),
      red.ide('baterija', 'Baterija i pokretanje', 'da telefon ne prekine snimanje')) +
      sek('Obavještenja', red.sw('obPosta', 'Nova pošta', 'obavijest telefona i kartica na ekranu', v('obPosta')),
        red.sw('obKretanje', 'Kolega dijeli kretanje sa mnom', '', v('obKretanje')),
        red.izbor('podsjetnik', 'Podsjeti me da pošaljem', 'ako na kraju dana nešto čeka slanje')) +
      '<p class="pst-n">Obavještenja stižu dok aplikacija radi, i u pozadini. Kad je potpuno zatvorena, ne stižu.</p>';
    if (tab === 'podaci') return sek('Internet',
      red.sw('wifi', 'Pitaj prije velikog preuzimanja', 'kad nisi na Wi-Fi: offline karte, teren, nova verzija', v('wifi')),
      red.sw('maleSlike', 'Šalji manje slike', 'brže na slabom signalu, slabija kvaliteta kod primaoca', v('maleSlike'))) +
      sek('Memorija telefona', red.info('pst-karte', 'Offline karte'), red.ide('kes', 'Pregledane karte i teren', 'pogledaj i obriši ono što se može ponovo skinuti'), red.info('pst-rad', 'Na telefonu'), red.info('pst-uk', 'Ukupno zauzima aplikacija')) +
      sek('Kopija', red.ide('kopija', 'Sačuvaj kopiju podataka', 'fajl za novi telefon ili za svaki slučaj'), red.ide('vrati', 'Vrati iz kopije', 'dodaje samo ono čega na telefonu nema'),
        red.ide('zadano', 'Vrati zadane postavke', 'terenski podaci ostaju'));
    const koord = (() => { try { return _KOORD_SIS[_koordSis()]; } catch (e) { return ''; } })();
    return sek('Izgled', red.ide('editor', 'EDITOR: trake, dugmad i Meni', (() => { try { return _stvarnoAdmin(); } catch (e) { return false; } })() ? 'izgled za svaki profil' : 'boje, oblik i veličina, samo za tebe', (() => { try { return UiEditor.imaMoj() ? 'moj' : ''; } catch (e) { return ''; } })()), red.izbor('tema', 'Dnevni mod', v('tema') === 'auto' ? 'uključen od izlaska do zalaska sunca' : 'prebacuješ ga sam, u Meniju'),
      red.izbor('tekst', 'Veličina teksta', 'u tabovima, Meniju i Pošti'),
      '<div class="pst-r pst-iz"><p>' + ik('brzina') + tekst('Brzina prikaza', 'Lagani štedi bateriju i slabiji telefon') + '</p><div role="group" aria-label="Brzina prikaza">' + [['auto', 'Automatski'], ['lite', 'Lagani'], ['full', 'Puni']].map(x => '<button type="button" data-k="_brzina" data-v="' + x[0] + '" aria-pressed="' + (brzina() === x[0]) + '">' + x[1] + '</button>').join('') + '</div></div>',
      red.sw('rukavice', 'Rad u rukavicama', 'veća dugmad na karti i u donjoj traci', v('rukavice'))) +
      sek('Karta', red.ide('koord', 'Koordinatni sistem', '', koord), red.ide('ozr', 'Prikaz oznaka u razmjeri', 'do koje razmjere se vide slike, tačke i mjerenja'), red.ide('linije', 'Stil linija', 'tragovi i mjerenja'), red.ide('vlake', 'Stil i boja vlaka', 'boje, debljina, lager, strelice'),
        red.izbor('podloga', 'Podloga pri pokretanju', 'Zadnja = ona koju si zadnju gledao, i offline karta'));
  }
  function render() {
    const bg = doc.getElementById('post-bg'); if (!bg) return;
    const t = bg.querySelector('.pst-t'), sc = t && bg.dataset.t === tab ? t.scrollTop : 0; bg.dataset.t = tab;
    bg.innerHTML = '<div class="pst-sh"><header><b>Postavke</b><button type="button" class="pst-x" aria-label="Zatvori postavke">✕</button></header>' +
      '<div class="pst-tabs" role="tablist">' + Object.keys(TABOVI).map(k => '<button type="button" role="tab" data-t="' + k + '" aria-selected="' + (k === tab) + '">' + TABOVI[k] + '</button>').join('') + '</div><div class="pst-t" data-t="' + tab + '">' + sadrzaj() + '</div></div>';
    bg.querySelector('.pst-t').scrollTop = sc;
    if (tab === 'podaci') memorija();
  }
  const upisi = (id, t) => { const e = doc.querySelector('#' + id + ' em'); if (e) e.textContent = t; };
  const vel = b => (b >= 1073741824 ? (b / 1073741824).toFixed(1).replace('.', ',') + ' GB' : Math.round(b / 1048576) + ' MB');
  async function memorija() {
    const n = (f) => { try { return f() || 0; } catch (e) { return 0; } };
    upisi('pst-rad', [[n(() => vlake.length), 'vlaka'], [n(() => _tragRegistry.length), 'tragova'], [n(() => _locFotos.length), 'slika']].map(x => x.join(' ')).join(' · '));
    try { const e = await g.navigator.storage.estimate(); upisi('pst-uk', vel(e.usage || 0)); } catch (e) { upisi('pst-uk', '—'); }
    try { const r = await g._sqlWCall({ type: 'list' }, [], 20000), l = r.rows || []; upisi('pst-karte', l.length ? l.length + ' · ' + vel(l.reduce((s, m) => s + (m.size || 0), 0)) : 'nema'); } catch (e) { upisi('pst-karte', '—'); }
  }
  async function radnja(a) {
    if (a === 'pinvidi') { const da = !pinVidi; pinSakrij(); pinVidi = da; if (da) pinT = setTimeout(() => { pinSakrij(); render(); }, 15000); render(); return; }
    const dio = { ime: 'ime', rm: 'rm', prip: 'prip', promjena: 'pin' }[a]; if (dio) { pinSakrij(); zovi('nalogOtvori', dio); return; }
    if (a === 'editor') { zatvori(); g.UiEditor?.otvori(); return; }
    if (a === 'koord') { await zovi('koordSisOtvori'); render(); return; }
    if (a === 'ozr') { zovi('ozrOtvori'); return; }
    if (a === 'zadano') { zadane(); return; }
    if (a === 'vrati') { zovi('vratiKopijuIzaberi'); return; }
    if (a === 'kopija') { zovi('_exportFieldRecovery'); return; }
    if (a === 'baterija') { zovi('showDeviceSettings'); return; }
    zatvori();
    zovi({ linije: 'openStilLinija', vlake: 'openVlakaStyle', kes: 'showCacheMgr', verzija: 'azurirajAplikaciju', odjava: 'doLogout' }[a]);
  }
  async function zadane() {
    if (!await g._dlgConfirm('Vraćaju se zadane postavke, koordinatni sistem i prikaz oznaka, i sklanja se tvoj izgled iz EDITOR-a. Vlake, tragovi, slike, karte i boje linija ostaju kakvi jesu.', { title: 'Vrati zadane postavke', okLabel: 'Vrati zadano' })) return;
    P = {}; try { g.localStorage.removeItem(KES); } catch (e) {}
    izgled(); ekran(); if (doc.documentElement.dataset.fieldTheme === 'day') g.toggleFieldTheme(true);
    zovi('_koordSisSet', 'z6'); zovi('_ozrVratiZadano'); try { g.UiEditor?.mojUkloni(); } catch (e) {} try { if (!_forestMode) _togForestMode(); } catch (e) {}
    setTimeout(() => zovi('_abVisinaSync'), 50); render(); poruka('Vraćene su zadane postavke');
  }
  function klik(e) {
    const bg = e.currentTarget, b = e.target.closest('button');
    if (e.target === bg || (b && b.matches('.pst-x'))) { zatvori(); return; }
    if (!b) return; const d = b.dataset;
    if (d.t) { tab = d.t; pinSakrij(); render(); return; }
    if (d.a) { radnja(d.a); return; }
    if (d.k === '_brzina') { g.DendroRender?.setMode(d.v); render(); return; }
    if (d.k === '_suma') { zovi('_togForestMode'); render(); return; }
    if (d.k) postavi(d.k, 'v' in d ? d.v : !v(d.k));
  }
  const tipka = e => { if (e.key === 'Escape' && doc.getElementById('post-bg') && !doc.getElementById('ozr-bg') && (doc.getElementById('nalog-modal')?.hidden ?? true)) { e.stopPropagation(); zatvori(); } };
  function otvori(t) {
    if (t && TABOVI[t]) tab = t;
    if (!doc.getElementById('post-bg')) {
      const bg = doc.createElement('div'); bg.id = 'post-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Postavke');
      bg.addEventListener('click', klik); doc.body.appendChild(bg); doc.addEventListener('keydown', tipka);
    }
    render();
  }
  function zatvori() { pinSakrij(); doc.getElementById('post-bg')?.remove(); doc.removeEventListener('keydown', tipka); }

  // ── Pokretanje ──
  izgled();
  if (v('podloga') !== 'zadnja') { try { g.localStorage.setItem('tvlake_last_map', JSON.stringify({ type: 'tl', key: v('podloga'), sqlId: null })); } catch (e) {} }
  if (doc.addEventListener) {
    doc.addEventListener('DOMContentLoaded', () => { ekran(); setTimeout(otkucaj, 1500); g.setInterval(otkucaj, 60000); });
    doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') otkucaj(); else if (pinVidi) { pinSakrij(); render(); } });
  }
  g.Postavke = { v, postavi, otvori, zatvori, ton, smijePreuzeti, temaPoSuncu, podsjeti, mreza, osvjezi: render };
})(typeof window !== 'undefined' ? window : globalThis);
