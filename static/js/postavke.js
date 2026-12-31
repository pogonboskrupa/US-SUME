// Postavke (v7.2.1): jedan ekran u Meniju za izgled, kartu, snimanje, obavještenja, internet i memoriju.
// Učitava se u zaglavlju, prije karte, jer podloga pri pokretanju mora biti poznata prije nje.
// Vrijednosti su lične i ostaju na telefonu. Kod ih čita sa Postavke.v('kljuc').
(function (g) {
  'use strict';
  const KES = 'tvlake_postavke_v1', DAN = 'tvlake_podsjetnik_dan';
  const ZADANO = { tema: 'rucno', tekst: 'normalna', rukavice: false, podloga: 'zadnja', zvuk: true, ekran: true, obPosta: true, obKretanje: true, podsjetnik: '15:30', wifi: true, maleSlike: false };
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
  let tab = 'izgled';
  const TABOVI = { izgled: 'Izgled i karta', rad: 'Snimanje', podaci: 'Podaci' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tekst = (n, o) => '<span><b>' + n + '</b>' + (o ? '<small>' + o + '</small>' : '') + '</span>';
  const red = {
    sw: (k, n, o, da) => '<button type="button" role="switch" class="pst-r" data-k="' + k + '" aria-checked="' + !!da + '">' + tekst(n, o) + '<i class="pst-sw" aria-hidden="true"></i></button>',
    ide: (a, n, o, vr) => '<button type="button" class="pst-r" data-a="' + a + '">' + tekst(n, o) + '<em>' + esc(vr || '') + ' ›</em></button>',
    izbor: (k, n, o) => '<div class="pst-r pst-iz">' + tekst(n, o) + '<div role="group" aria-label="' + n + '">' + Object.keys(IZBOR[k]).map(x => '<button type="button" data-k="' + k + '" data-v="' + x + '" aria-pressed="' + (v(k) === x) + '">' + IZBOR[k][x] + '</button>').join('') + '</div></div>',
    info: (id, n, o) => '<div class="pst-r" id="' + id + '">' + tekst(n, o) + '<em>…</em></div>',
  };
  const brzina = () => (g.DendroRender && g.DendroRender.state.userMode) || 'auto';
  const sek = (n, ...r) => '<section><h3>' + n + '</h3><div class="pst-k">' + r.join('') + '</div></section>';
  function sadrzaj() {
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
    return sek('Izgled', red.izbor('tema', 'Dnevni mod', v('tema') === 'auto' ? 'uključen od izlaska do zalaska sunca' : 'prebacuješ ga sam, u Meniju'),
      red.izbor('tekst', 'Veličina teksta', 'u tabovima, Meniju i Pošti'),
      '<div class="pst-r pst-iz">' + tekst('Brzina prikaza', 'Lagani štedi bateriju i slabiji telefon') + '<div role="group" aria-label="Brzina prikaza">' + [['auto', 'Automatski'], ['lite', 'Lagani'], ['full', 'Puni']].map(x => '<button type="button" data-k="_brzina" data-v="' + x[0] + '" aria-pressed="' + (brzina() === x[0]) + '">' + x[1] + '</button>').join('') + '</div></div>',
      red.sw('rukavice', 'Rad u rukavicama', 'veća dugmad na karti i u donjoj traci', v('rukavice'))) +
      sek('Karta', red.ide('koord', 'Koordinatni sistem', '', koord), red.ide('ozr', 'Prikaz oznaka u razmjeri', 'do koje razmjere se vide slike, tačke i mjerenja'), red.ide('linije', 'Stil linija', 'tragovi i mjerenja'), red.ide('vlake', 'Stil i boja vlaka', 'boje, debljina, lager, strelice'),
        red.izbor('podloga', 'Podloga pri pokretanju', 'Zadnja = ona koju si zadnju gledao, i offline karta'));
  }
  function render() {
    const bg = doc.getElementById('post-bg'); if (!bg) return;
    const t = bg.querySelector('.pst-t'), sc = t && bg.dataset.t === tab ? t.scrollTop : 0; bg.dataset.t = tab;
    bg.innerHTML = '<div class="pst-sh"><header><b>Postavke</b><button type="button" class="pst-x" aria-label="Zatvori postavke">✕</button></header>' +
      '<div class="pst-tabs" role="tablist">' + Object.keys(TABOVI).map(k => '<button type="button" role="tab" data-t="' + k + '" aria-selected="' + (k === tab) + '">' + TABOVI[k] + '</button>').join('') + '</div><div class="pst-t">' + sadrzaj() + '</div></div>';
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
    if (a === 'koord') { await zovi('koordSisOtvori'); render(); return; }
    if (a === 'ozr') { zovi('ozrOtvori'); return; }
    if (a === 'zadano') { zadane(); return; }
    if (a === 'vrati') { zovi('vratiKopijuIzaberi'); return; }
    if (a === 'kopija') { zovi('_exportFieldRecovery'); return; }
    if (a === 'baterija') { zovi('showDeviceSettings'); return; }
    zatvori();
    zovi({ linije: 'openStilLinija', vlake: 'openVlakaStyle', kes: 'showCacheMgr' }[a]);
  }
  async function zadane() {
    if (!await g._dlgConfirm('Vraćaju se zadane postavke, koordinatni sistem i prikaz oznaka. Vlake, tragovi, slike, karte i boje linija ostaju kakvi jesu.', { title: 'Vrati zadane postavke', okLabel: 'Vrati zadano' })) return;
    P = {}; try { g.localStorage.removeItem(KES); } catch (e) {}
    izgled(); ekran(); if (doc.documentElement.dataset.fieldTheme === 'day') g.toggleFieldTheme(true);
    zovi('_koordSisSet', 'z6'); zovi('_ozrVratiZadano'); try { if (!_forestMode) _togForestMode(); } catch (e) {}
    setTimeout(() => zovi('_abVisinaSync'), 50); render(); poruka('Vraćene su zadane postavke');
  }
  function klik(e) {
    const bg = e.currentTarget, b = e.target.closest('button');
    if (e.target === bg || (b && b.matches('.pst-x'))) { zatvori(); return; }
    if (!b) return; const d = b.dataset;
    if (d.t) { tab = d.t; render(); return; }
    if (d.a) { radnja(d.a); return; }
    if (d.k === '_brzina') { g.DendroRender?.setMode(d.v); render(); return; }
    if (d.k === '_suma') { zovi('_togForestMode'); render(); return; }
    if (d.k) postavi(d.k, 'v' in d ? d.v : !v(d.k));
  }
  const tipka = e => { if (e.key === 'Escape' && doc.getElementById('post-bg') && !doc.getElementById('ozr-bg')) { e.stopPropagation(); zatvori(); } };
  function otvori(t) {
    if (t && TABOVI[t]) tab = t;
    if (!doc.getElementById('post-bg')) {
      const bg = doc.createElement('div'); bg.id = 'post-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Postavke');
      bg.addEventListener('click', klik); doc.body.appendChild(bg); doc.addEventListener('keydown', tipka);
    }
    render();
  }
  function zatvori() { doc.getElementById('post-bg')?.remove(); doc.removeEventListener('keydown', tipka); }

  // ── Pokretanje ──
  izgled();
  if (v('podloga') !== 'zadnja') { try { g.localStorage.setItem('tvlake_last_map', JSON.stringify({ type: 'tl', key: v('podloga'), sqlId: null })); } catch (e) {} }
  if (doc.addEventListener) {
    doc.addEventListener('DOMContentLoaded', () => { ekran(); setTimeout(otkucaj, 1500); g.setInterval(otkucaj, 60000); });
    doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') otkucaj(); });
  }
  g.Postavke = { v, postavi, otvori, zatvori, ton, smijePreuzeti, temaPoSuncu, podsjeti, mreza };
})(typeof window !== 'undefined' ? window : globalThis);
