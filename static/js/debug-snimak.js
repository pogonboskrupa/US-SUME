// ─── DEBUG → Snimanje: „crna kutija“ snimanja vlake i traga ─────────────────
// Bilježi svaki GPS fiks i šta je aplikacija s njim uradila (upisan / odbijen i zašto), pauze, odlazak u
// pozadinu i gašenje aplikacije. Iz toga se poslije vidi ZAŠTO vlaka ima rupu ili ravnu liniju — ranije se to
// pogađalo iz slike. Ostaje na telefonu (zadnja 3 dana, a najmanje 6 snimanja, IndexedDB); šalje se samo na izričit dodir.
// U vrućem putu je samo dodavanje u niz; na disk ide u komadima (30 s ili 40 fiksova).
const DebugSnimak = (() => {
  const NAJVISE = 6, CUVA_MS = 3 * 864e5, KAPA = 90, KOMAD = 40, KLJUC_OFF = 'tvlake_dsn_off', KLJUC_PROBA = 'tvlake_dsn_proba';
  const RAZLOG = { ok: 'upisano', malo: 'premali pomak', stoji: 'stajanje u mjestu', miruje: 'telefon miruje, GPS je odlutao', stazom: 'hod po već snimljenom', odlazak: 'povratak do vozila',
    gps: 'slaba tačnost', brzo: 'prebrzo', skok: 'GPS skok', signal: 'čeka dobar signal', ne: 'nije upisano' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sat = (t, sek) => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + (sek ? ':' + p(d.getSeconds()) : ''); };
  const dan = t => { const d = new Date(t); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.'; };
  const traj = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min' + (s % 60 && s < 600 ? ' ' + s % 60 + ' s' : '') : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'; };
  const udalj = (a, b) => { const k = Math.cos(a[1] * Math.PI / 180) * 111320; return Math.hypot((b[1] - a[1]) * 111320, (b[2] - a[2]) * k); };
  const med = (a, q = .5) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };

  // ── Baza ──
  let dbP = null;
  function baza() {
    return dbP ||= new Promise((ok, ne) => {
      const r = indexedDB.open('dendro-snimci', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('sesije', { keyPath: 'id' }); r.result.createObjectStore('dijelovi', { autoIncrement: true }).createIndex('s', 's'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; ne(r.error); };
    });
  }
  async function tx(store, nacin, f) {
    const db = await baza();
    return new Promise((ok, ne) => { const t = db.transaction(store, nacin); let v; const q = f(t); if (q) q.onsuccess = () => { v = q.result; }; t.oncomplete = () => ok(v); t.onerror = t.onabort = () => ne(t.error); });
  }
  const sesije = async () => ((await tx(['sesije'], 'readonly', t => t.objectStore('sesije').getAll())) || []).sort((a, b) => b.id - a.id);
  const fiksovi = async id => ((await tx(['dijelovi'], 'readonly', t => t.objectStore('dijelovi').index('s').getAll(id))) || []).flatMap(d => d.f).sort((a, b) => a[0] - b[0]);
  const brisi = id => tx(['sesije', 'dijelovi'], 'readwrite', t => {
    t.objectStore('sesije').delete(id);
    t.objectStore('dijelovi').index('s').openCursor(id).onsuccess = e => { const c = e.target.result; if (c) { c.delete(); c.continue(); } };
  });

  // Radni dan ima i po 20 snimanja; izvještaj na kraju dana mora imati sva (izvjestaj-snimanja.js).
  const visak = (S, sad) => S.filter((x, i) => i >= KAPA || (i >= NAJVISE && sad - x.poc > CUVA_MS));

  // ── Bilježenje ──
  const tek = { vlaka: null, trag: null };
  let red = Promise.resolve();
  const ukljuceno = () => { try { return localStorage.getItem(KLJUC_OFF) !== '1'; } catch (e) { return true; } };
  function pocni(tip) {
    if (tek[tip] || !ukljuceno()) return;
    const id = Date.now() * 2 + (tip === 'trag' ? 1 : 0);       // vlaka i trag mogu početi u istoj ms
    const s = tek[tip] = { meta: { id, tip, poc: Date.now(), kraj: null, zad: Date.now(), ver: typeof APP_VER !== 'undefined' ? APP_VER : '', nm: naziv(tip), n: 0, dog: [] }, f: [], t: Date.now() };
    if (tip === 'vlaka') s.meta.od = pocetna(), s.meta.gps8 = zadnji8();
    if (document.hidden) dogadjaj('pozadina', '', tip);
    red = red.then(async () => { await tx(['sesije'], 'readwrite', t => { t.objectStore('sesije').put(s.meta); }); for (const x of visak(await sesije(), Date.now())) await brisi(x.id); }).catch(() => {});
  }
  const naziv = tip => { try { return tip === 'vlaka' ? (vlake[actI]?.nm || 'Vlaka') : 'Trag'; } catch (e) { return tip; } };
  // Vlaka koja se nastavlja: bez njenog kraja se snimak ne može ponoviti kako je bilo na terenu.
  function pocetna() { try { const v = vlake[actI]; return v && v.pts.length ? { nm: v.nm, n: v.pts.length, p: v.pts.slice(-300).map(q => [+q.la.toFixed(7), +q.lo.toFixed(7)]) } : null; } catch (e) { return null; } }
  // Zadnji fiksevi prije početka/nastavka: po njima se sudi da li je signal miran i ima li skoka
  const zadnji8 = () => { try { return JSON.stringify(_vlSigFix.map(p => [p.t, +p.la.toFixed(7), +p.lo.toFixed(7), +p.ac.toFixed(1)])); } catch (e) { return ''; } };
  function dogadjaj(vrsta, opis, tip) {
    for (const k of tip ? [tip] : ['vlaka', 'trag']) if (tek[k] && tek[k].meta.dog.length < 1200) tek[k].meta.dog.push([Date.now(), vrsta, opis || '']);
  }
  function zapisi(tip, x) {
    if (!tek[tip]) pocni(tip);
    const s = tek[tip]; if (!s) return;
    s.f.push(x); s.meta.n++;
    if (s.f.length >= KOMAD || Date.now() - s.t > 30000) isprazni(tip);
  }
  function isprazni(tip) {
    const s = tek[tip]; if (!s) return;
    const f = s.f; s.f = []; s.t = Date.now(); s.meta.zad = Date.now();
    const meta = JSON.parse(JSON.stringify(s.meta));
    red = red.then(() => tx(['sesije', 'dijelovi'], 'readwrite', t => { if (f.length) t.objectStore('dijelovi').add({ s: meta.id, f }); t.objectStore('sesije').put(meta); })).catch(() => {});
  }
  function zavrsi(tip) {
    const s = tek[tip]; if (!s) return;
    s.meta.kraj = Date.now();
    try {
      // trag je ovdje već ispražnjen; njegova dužina se računa iz upisanih fiksova (opis)
      if (tip === 'vlaka') s.meta.vlake = [...new Set([actI, ...Object.keys(_vlSesijaPocetak).map(Number)])].filter(i => vlake[i]).map(i => ({ nm: vlake[i].nm, m: Math.round(calcL(vlake[i].pts)), tac: vlake[i].pts.length }));
    } catch (e) {}
    isprazni(tip); tek[tip] = null;
  }
  // Omotač oko obrade fiksa: original se izvršava isto; bilježenje ga ne smije oboriti.
  function zakaci() {
    const omot = (ime, prije, poslije) => {
      const f = window[ime]; if (typeof f !== 'function') return;
      window[ime] = function () {
        let p; try { p = prije && prije(arguments); } catch (e) {}
        const r = f.apply(this, arguments);
        try { poslije && poslije(arguments, p, r); } catch (e) {}
        return r;
      };
      Object.assign(window[ime], f);   // funkcija čuva stanje na sebi (npr. .kret); snimanje može već teći
    };
    const kas = t => t ? Math.max(0, Math.round((Date.now() - t) / 100) / 10) : 0, z = (x, n) => Math.round(x * n) / n;
    // korak telefona u trenutku fiksa [broj pokreta, sekundi od zadnjeg]: od njega zavisi „stoji“ i „miruje“
    const senzor = () => { const s = Date.now(); return typeof _kret !== 'undefined' && _kret.dobar > 0 && s - _kret.dobar < 3000 ? [_kret.akt, Math.min(999, Math.round((s - _kret.zadAkt) / 1000))] : []; };
    omot('_vlakaProcessGpsPoint', () => { const ide = recOn && actI !== null; if (ide) _vlIshod = ''; return ide; }, (a, ide) => {
      if (!ide || (recPaused && !a[6])) return;
      const t = a[5] || (typeof _onPLastFixTs !== 'undefined' && _onPLastFixTs) || Date.now();
      zapisi('vlaka', [t, z(a[0], 1e7), z(a[1], 1e7), z(a[2], 10), a[4] == null ? null : z(a[4], 10), a[3] ? Math.round(a[3]) : null, _vlIshod || 'ok', a[6] ? 1 : 0, a[6] ? 0 : kas(t), ...senzor()]);
    });
    // _addTragPoint(la, lo, ac, al, sp, vrijeme, izBafera)
    omot('_addTragPoint', () => _tragOn && !_tragOtSlaze ? _tragPts.length : -1, (a, n) => {
      if (n < 0 || (_tragPaused && !a[6])) return;
      const t = a[5] || Date.now();
      zapisi('trag', [t, z(a[0], 1e7), z(a[1], 1e7), z(a[2], 10), a[4] == null ? null : z(a[4], 10), a[3] ? Math.round(a[3]) : null, _tragPts.length > n ? 'ok' : 'ne', a[6] ? 1 : 0, 0]);
    });
    omot('_bgRecStart', null, () => { if (recOn) pocni('vlaka'); if (_tragOn) pocni('trag'); });
    omot('_bgRecStopIfIdle', () => { if (!recOn) zavrsi('vlaka'); if (!_tragOn) zavrsi('trag'); });
    const cija = w => w === _recPauseWin ? 'vlaka' : w === _tragPauseWin ? 'trag' : null;
    omot('_pauziOtvoriProzor', null, a => { const k = cija(a[0]); if (k) { dogadjaj('pauza', '', k); isprazni(k); } });
    omot('_pauziZatvoriProzor', a => { const k = cija(a[0]); if (k && a[0].some(x => x.end == null)) dogadjaj('nastavak', k === 'vlaka' ? zadnji8() : '', k); });
    omot('_restartGpsWatch', null, (a, p, r) => { if (r !== false) dogadjaj('gps-ponovo', String(a[0] || '')); });
    // Dodiri tokom snimanja: šta je korisnik uradio i šta je iz toga nastalo
    const akt = () => recOn && vlake[actI], ime = () => vlake[actI]?.nm || '';
    omot('noviKrakStrana', () => akt() || null, (a, v) => { if (v) dogadjaj(vlake[actI] !== v ? 'krak' : 'krak-odbijen', a[0] + ' ' + ime() + (a[2] ? ' @' + a[2].la.toFixed(6) + ',' + a[2].lo.toFixed(6) : ''), 'vlaka'); });
    omot('vratiSeNaRoditelja', () => akt() || null, (a, v) => { if (v && vlake[actI] !== v) dogadjaj('nazad', ime(), 'vlaka'); });
    omot('_vlPrebaciNa', () => akt() || null, (a, v) => { if (v && vlake[actI] !== v) dogadjaj('vlaka', ime(), 'vlaka'); });
    omot('_vlKreni', null, a => { if (recOn && recPaused && _vlKrakCeka && lastP) dogadjaj('daleko', Math.round(dst(_vlKrakCeka.mjesto.la, _vlKrakCeka.mjesto.lo, lastP.la, lastP.lo)) + ' m', 'vlaka'); });
    omot('_recUpisPostavi', () => _recUpis.stanje, (a, bio) => { if (recOn && a[0] !== bio && (a[0] === 'van' || bio === 'van')) dogadjaj(a[0] === 'van' ? 'ne-snima' : 'snima', '', 'vlaka'); });
    document.addEventListener('visibilitychange', () => { if (!tek.vlaka && !tek.trag) return; dogadjaj(document.hidden ? 'pozadina' : 'ekran'); isprazni('vlaka'); isprazni('trag'); });
    addEventListener('error', () => dogadjaj('greska', 'greška u kodu'));
    probaPrekinuta();
  }

  // ── Analiza (čista logika) ──
  function intervali(dog, od, do_, kraj) {
    const r = []; let p = null;
    for (const [t, v] of dog || []) { if (v === od && p === null) p = t; else if (v === do_ && p !== null) { r.push([p, t]); p = null; } }
    if (p !== null) r.push([p, kraj]);
    return r;
  }
  const preklop = (I, a, b) => I.reduce((s, [x, y]) => s + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0);
  function analiza(m, F, teceSad) {
    const kraj = m.kraj || Math.max(m.zad || m.poc, F.length ? F[F.length - 1][0] : 0);
    const pauze = intervali(m.dog, 'pauza', 'nastavak', kraj), poz = intervali(m.dog, 'pozadina', 'ekran', kraj);
    const o = { trajanje: kraj - m.poc, pauza: preklop(pauze, m.poc, kraj), pozadina: preklop(poz, m.poc, kraj), n: F.length, po: {}, rupe: [], bez: [], nalazi: [] };
    F.forEach(x => { o.po[x[6]] = (o.po[x[6]] || 0) + 1; });
    o.ac = med(F.map(x => x[3])); o.ac95 = med(F.map(x => x[3]), .95); o.kas = med(F.filter(x => !x[7]).map(x => x[8]));
    // rupa = telefon nije dao poziciju duže od 15 s, a snimanje nije bilo pauzirano
    const U = F.filter(x => x[6] === 'ok'); o.m = U.reduce((s, x, i) => i ? s + udalj(U[i - 1], x) : 0, 0); o.tac = U.length;
    const T = [m.poc, ...F.map(x => x[0]), kraj];
    for (let i = 1; i < T.length; i++) {
      const d = T[i] - T[i - 1] - preklop(pauze, T[i - 1], T[i]);
      if (d > (i === 1 ? 30000 : 15000)) o.rupe.push({ od: T[i - 1], ms: d, pozadina: preklop(poz, T[i - 1], T[i]) > d * .5, m: i > 1 && i < T.length - 1 ? udalj(F[i - 2], F[i - 1]) : 0, i });
    }
    // hod bez upisa: uzastopni odbijeni fiksovi (tačnost, brzina, skok) dok se kreće
    const lose = new Set(['gps', 'brzo', 'skok']);
    for (let i = 0; i < F.length; i++) if (lose.has(F[i][6])) {
      let j = i; while (j + 1 < F.length && lose.has(F[j + 1][6])) j++;
      const d = udalj(F[i], F[j]);
      if (d > 25 && F[j][0] - F[i][0] > 8000) { const r = {}; for (let k = i; k <= j; k++) r[F[k][6]] = (r[F[k][6]] || 0) + 1; o.bez.push({ od: F[i][0], ms: F[j][0] - F[i][0], m: d, razlog: Object.entries(r).sort((a, b) => b[1] - a[1])[0][0], i, j }); }
      i = j;
    }
    const N = (s, t) => o.nalazi.push([s, t]);
    if (!m.kraj && !teceSad) N('kvar', 'Aplikacija je ugašena usred snimanja, zadnji zapis u ' + sat(kraj) + '. Najčešće je to štednja baterije: Debug → Provjere → Optimizacija baterije.');
    const rP = o.rupe.filter(x => x.pozadina), rE = o.rupe.filter(x => !x.pozadina), naj = a => a.reduce((x, y) => y.ms > x.ms ? y : x);
    const dal = (m.dog || []).filter(x => x[1] === 'daleko').pop();
    // U pauzi se pozicije ne bilježe: ranije je i tada pisalo da telefon nije dao GPS (teren 28.12.).
    if (!F.length && o.pauza >= .8 * o.trajanje && o.pauza > 0) N('paznja', 'Snimanje je cijelo vrijeme bilo na pauzi, pa ništa nije upisano.' + (dal ? ' Do kraja vlake je bilo ' + dal[2] + '.' : ''));
    else if (!F.length && o.trajanje < 15000) N('paznja', 'Zaustavljeno poslije ' + traj(o.trajanje) + ', prije prve GPS pozicije.');
    else if (!F.length) N('kvar', 'Telefon nije dao nijednu GPS poziciju.');
    if (rP.length) { const x = naj(rP); N('kvar', 'GPS je stajao ' + rP.length + '× dok je aplikacija bila u pozadini ili ekran ugašen (najduže ' + traj(x.ms) + ' od ' + sat(x.od) + (x.m > 20 ? ', preskočeno ' + Math.round(x.m) + ' m' : '') + '). Isključi ograničenje baterije.'); }
    if (rE.length && F.length) { const x = naj(rE); N('paznja', 'GPS se nije javljao ' + rE.length + '× sa upaljenim ekranom (najduže ' + traj(x.ms) + ' od ' + sat(x.od) + (x.m > 20 ? ', preskočeno ' + Math.round(x.m) + ' m' : '') + ').'); }
    if (o.bez.length) { const x = o.bez.reduce((a, b) => b.m > a.m ? b : a), uk = o.bez.reduce((a, b) => a + b.m, 0); N('paznja', 'Hod bez upisa: ' + Math.round(uk) + ' m ukupno, najduže ' + Math.round(x.m) + ' m od ' + sat(x.od) + ' — ' + RAZLOG[x.razlog] + '.'); }
    if (o.ac != null && o.ac > 15) N('paznja', 'Slab signal: polovina fiksova je lošija od ±' + Math.round(o.ac) + ' m. Linija odstupa toliko, bez obzira na aplikaciju.');
    if ((o.po.skok || 0) > Math.max(3, F.length * .03)) N('paznja', 'GPS je skakao ' + o.po.skok + '× (odbijeno).');
    if (o.kas != null && o.kas > 3) N('paznja', 'Pozicije stižu sa zakašnjenjem od ' + o.kas.toFixed(1).replace('.', ',') + ' s.');
    const gr = (m.dog || []).filter(x => x[1] === 'greska').length; if (gr) N('kvar', 'Greška u kodu tokom snimanja (' + gr + '×) — vidi Debug → Greške.');
    if (!o.nalazi.length) N('ok', 'Snimanje je teklo uredno.');
    return o;
  }
  function opis(m, o) {
    const uk = Object.entries(o.po).sort((a, b) => b[1] - a[1]).map(([k, n]) => (RAZLOG[k] || k) + ' ' + n + ' (' + Math.round(n / o.n * 100) + '%)').join(', ');
    return [(m.vlake || (o.tac ? [{ nm: m.nm, m: Math.round(o.m), tac: o.tac }] : [])).map(v => v.nm + ' ' + v.m + ' m, ' + v.tac + ' tač.').join(' · '), 'Trajanje ' + traj(o.trajanje) + (o.pauza ? ', pauza ' + traj(o.pauza) : '') + (o.pozadina ? ', u pozadini ' + traj(o.pozadina) : ''),
      o.n ? 'GPS fiksova ' + o.n + ': ' + uk : '', o.ac != null ? 'Tačnost ±' + Math.round(o.ac) + ' m (95% do ±' + Math.round(o.ac95) + ' m)' : ''].filter(Boolean);
  }

  // ── Prikaz u Debugu ──
  let lista = null, karta = null;
  async function render() {
    const el = document.getElementById('snimanje-card'); if (!el) return;
    try {
      await red; const S = (await sesije()).slice(0, NAJVISE); lista = [];
      for (const m of S) { const tece = Object.values(tek).some(t => t && t.meta.id === m.id); lista.push({ m: tece ? Object.values(tek).find(t => t && t.meta.id === m.id).meta : m, o: analiza(m, await fiksovi(m.id), tece), tece }); }
    } catch (e) { lista = lista || []; }
    const RED = { kvar: 0, paznja: 1, ok: 2 };
    let h = '<div class="dbp-h"><b>Snimanja vlaka i tragova</b><small>zadnjih ' + NAJVISE + ', samo na ovom telefonu</small></div>';
    if (!lista.length) h += '<p class="dsn-p">Još nema zapisa. Snimi vlaku ili trag, pa ovdje piše šta je GPS davao i zašto neki dio nije upisan.</p>';
    lista.forEach(({ m, o, tece }, i) => {
      const gore = o.nalazi.reduce((a, b) => RED[b[0]] < RED[a] ? b[0] : a, 'ok');
      h += '<details class="dsn dsn-' + gore + '"' + (i === 0 ? ' open' : '') + '><summary><i aria-hidden="true"></i><b>' + esc(m.nm) + '</b><small>' + (tece ? 'snima se' : dan(m.poc) + ' ' + sat(m.poc) + ' · ' + traj(o.trajanje)) + '</small></summary>' +
        o.nalazi.map(n => '<p class="dsn-n dsn-n-' + n[0] + '">' + esc(n[1]) + '</p>').join('') + opis(m, o).map(t => '<p class="dsn-p">' + esc(t) + '</p>').join('') +
        '<div class="dbp-a"><button type="button" onclick="DebugSnimak.naKarti(' + i + ')"' + (o.n ? '' : ' disabled') + '>Na karti</button><button type="button" onclick="DebugSnimak.posalji(' + i + ')"' + (o.n ? '' : ' disabled') + '>Pošalji snimak</button></div></details>';
    });
    h += '<label class="dsn-c"><input type="checkbox"' + (ukljuceno() ? ' checked' : '') + ' onchange="DebugSnimak.ukljuci(this.checked)"> Bilježi buduća snimanja</label>';
    h += '<div id="dsn-proba">' + probaHtml() + '</div>';
    el.innerHTML = h;
  }
  async function naKarti(i) {
    const x = lista && lista[i]; if (!x) return;
    skloni(); await red;
    const F = await fiksovi(x.m.id); if (!F.length) return;
    const o = analiza(x.m, F, x.tece), g = L.layerGroup(), R = L.canvas({ padding: .3, pane: pan() }), kor = Math.max(1, Math.ceil(F.length / 6000));
    const rupa = new Set(o.rupe.map(r => r.i - 1));
    let dio = []; const linija = () => { if (dio.length > 1) L.polyline(dio, { renderer: R, color: '#38bdf8', weight: 2, opacity: .7, interactive: false }).addTo(g); };
    F.forEach((f, k) => {
      if (k && rupa.has(k)) { linija(); dio = []; L.polyline([[F[k - 1][1], F[k - 1][2]], [f[1], f[2]]], { renderer: R, color: '#f43f5e', weight: 3, dashArray: '6 6', interactive: false }).addTo(g); }
      dio.push([f[1], f[2]]);
      if (k % kor) return;
      const los = ['gps', 'brzo', 'skok'].includes(f[6]);
      L.circleMarker([f[1], f[2]], { renderer: R, radius: los ? 4 : 3, weight: 0, fillOpacity: .9, fillColor: f[6] === 'ok' ? '#22c55e' : los ? '#f43f5e' : '#94a3b8', interactive: false }).addTo(g);
    });
    linija();
    switchTab('karta'); g.addTo(map); karta = { g, R }; map.fitBounds(L.latLngBounds(F.map(f => [f[1], f[2]])).pad(.15), { maxZoom: 18, animate: false });
    const b = document.createElement('div'); b.id = 'dsn-bar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span><b>' + esc(x.m.nm) + '</b> · <i style="color:#22c55e">●</i> upisano <i style="color:#94a3b8">●</i> nepotrebno <i style="color:#f43f5e">●</i> odbijeno <i style="color:#f43f5e">┅</i> bez GPS-a</span><button type="button" aria-label="Zatvori prikaz snimka" onclick="DebugSnimak.skloni()">✕</button>';
    document.body.appendChild(b);
  }
  // Iznad vlaka i tragova (inače linija vlake pokrije sirove pozicije), a dodir prolazi na kartu ispod.
  function pan() { if (!map.getPane('dsnPane')) { const p = map.createPane('dsnPane'); p.style.zIndex = 460; p.style.pointerEvents = 'none'; } return 'dsnPane'; }
  function skloni() { document.getElementById('dsn-bar')?.remove(); if (karta) { map.removeLayer(karta.g); map.removeLayer(karta.R); karta = null; } }
  async function posalji(i) {
    const x = lista && lista[i]; if (!x) return;
    const F = await fiksovi(x.m.id), ime = 'snimak-' + String(x.m.nm).replace(/[^\w.-]/g, '_') + '-' + new Date(x.m.poc).toISOString().slice(0, 16).replace(/\D/g, '') + '.json';
    const t = JSON.stringify({ vrsta: 'us-sume-snimak', v: 1, uredjaj: navigator.userAgent, meta: x.m, nalazi: x.o.nalazi, polja: ['t', 'la', 'lo', 'ac', 'brzina', 'visina', 'ishod', 'izBafera', 'kasni', 'pokreta', 'mirujeSek'], f: F });
    if (!await _dlgConfirm('Snimak sadrži tačnu putanju kretanja (' + F.length + ' pozicija). Pošalji ga samo onome ko istražuje grešku.', { title: 'Pošalji snimak', okLabel: 'Nastavi' })) return;
    if (typeof AndroidShare !== 'undefined' && AndroidShare.shareFile) { try { AndroidShare.shareFile(ime, 'data:application/json;base64,' + btoa(unescape(encodeURIComponent(t))), ime, 'Snimak za provjeru'); return; } catch (e) {} }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = ime; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function ukljuci(da) { try { da ? localStorage.removeItem(KLJUC_OFF) : localStorage.setItem(KLJUC_OFF, '1'); } catch (e) {} if (!da) { zavrsi('vlaka'); zavrsi('trag'); } }
  async function zadnje() {
    await red; const m = (await sesije())[0]; if (!m) return null;
    const tece = Object.values(tek).some(t => t && t.meta.id === m.id);
    return { m, o: analiza(m, await fiksovi(m.id), tece) };
  }
  async function tekst() {
    try {
      await red; const S = (await sesije()).slice(0, 3), r = [];
      for (const m of S) { const o = analiza(m, await fiksovi(m.id), Object.values(tek).some(t => t && t.meta.id === m.id)); r.push('• ' + m.nm + ' ' + dan(m.poc) + ' ' + sat(m.poc) + ' (' + m.ver + ')\n  ' + [...o.nalazi.map(n => n[1]), ...opis(m, o)].join('\n  ')); }
      return r.length ? r.join('\n') : 'Nema zapisa snimanja.';
    } catch (e) { return 'Zapisi snimanja nisu dostupni: ' + (e?.message || e); }
  }

  // ── Proba snimanja: cijeli lanac (GPS, pozadinski servis, upis) bez pravljenja vlake ──
  let proba = null, probaRez = null;
  const smije = () => !(recOn || _tragOn || _dozGpsOn) && ![_CRASH_VLAKA_KEY, _CRASH_TRAG_KEY, 'tvlake_native_journal'].some(k => localStorage.getItem(k)) && !localStorage.getItem(_DOZ_LIVE_KEY);
  const imaServis = () => typeof AndroidGps !== 'undefined' && typeof AndroidGps.readNativeBuffer === 'function';
  function probaHtml() {
    if (proba) return '<h4>Proba u toku</h4><p class="dsn-p">Ugasi ekran, stavi telefon u džep i prošetaj minut-dva. Vrati se ovdje i pritisni Završi.</p><div class="dbp-a"><button type="button" onclick="DebugSnimak.probaKraj()">Završi probu</button></div>';
    return '<h4>Proba snimanja</h4><p class="dsn-p">Provjerava radi li snimanje na ovom telefonu i sa ugašenim ekranom. Ne pravi vlaku.</p>' +
      (probaRez ? probaRez.map(n => '<p class="dsn-n dsn-n-' + n[0] + '">' + esc(n[1]) + '</p>').join('') : '') + '<div class="dbp-a"><button type="button" onclick="DebugSnimak.probaPocni()">Počni probu</button></div>';
  }
  const probaCrtaj = () => { const e = document.getElementById('dsn-proba'); if (e) e.innerHTML = probaHtml(); };
  function probaPocni() {
    if (!smije()) { showToast('Prvo završi snimanje koje je u toku ili nedovršeno'); return; }
    proba = { t: Date.now(), gps: gpsOn, ziv: [], skriveno: 0, od: null };
    try { localStorage.setItem(KLJUC_PROBA, String(proba.t)); } catch (e) {}
    proba.id = navigator.geolocation.watchPosition(p => proba && proba.ziv.push([p.timestamp || Date.now(), p.coords.accuracy]), e => { if (proba) proba.gr = e.code; }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    proba.vis = () => { if (document.hidden) proba.od = Date.now(); else if (proba.od) { proba.skriveno += Date.now() - proba.od; proba.od = null; } };
    document.addEventListener('visibilitychange', proba.vis);
    if (imaServis()) try { AndroidGps.startRecording('Proba snimanja'); } catch (e) { proba.servis = e.message; }
    probaRez = null; probaCrtaj();
  }
  function probaOcijeni(p, nativni, kraj) {
    const r = [], tr = kraj - p.t, rupa = a => { let n = 0; const T = [p.t + 5000, ...a, kraj]; for (let i = 1; i < T.length; i++) n = Math.max(n, T[i] - T[i - 1]); return n; };
    if (p.gr === 1) r.push(['kvar', 'Lokacija nije dozvoljena aplikaciji.']);
    const ziv = p.ziv.map(x => x[0]), ac = med(p.ziv.map(x => x[1]));
    r.push(ziv.length ? ['ok', 'GPS radi: ' + ziv.length + ' pozicija' + (ac != null ? ', tačnost ±' + Math.round(ac) + ' m' : '') + '.'] : ['kvar', 'GPS nije dao nijednu poziciju za ' + traj(tr) + '. Provjeri da li je lokacija uključena i probaj napolju.']);
    if (nativni === null) r.push(['info', 'Snimanje u pozadini se provjerava samo u APK-u.']);
    else if (!nativni.length) r.push(['kvar', 'Pozadinski servis nije zapisao nijednu poziciju' + (p.servis ? ': ' + p.servis : '') + ' — sa ugašenim ekranom se ne bi snimalo.']);
    else { const g = rupa(nativni); r.push(g > 20000 ? ['kvar', 'Pozadinski servis je stao na ' + traj(g) + '. Isključi ograničenje baterije za aplikaciju.'] : ['ok', 'Pozadinski servis radi: ' + nativni.length + ' pozicija, najduži razmak ' + traj(g) + '.']); }
    if (nativni !== null && p.skriveno < 30000) r.push(['paznja', 'Ekran je bio ugašen samo ' + traj(p.skriveno) + ' — za pouzdan odgovor ponovi sa bar minutom u džepu.']);
    try { localStorage.setItem('tvlake_dsn_upis', 'x'.repeat(200000)); localStorage.removeItem('tvlake_dsn_upis'); r.push(['ok', 'Upis u memoriju radi.']); } catch (e) { r.push(['kvar', 'Memorija aplikacije je puna — snimak se ne bi sačuvao.']); }
    return r;
  }
  function probaServisKraj() {
    if (!imaServis()) return null;
    let n = []; try { n = _nativeBufUzmi().map(p => p.t); _nativeBufPotvrdi(); } catch (e) {}
    try { AndroidGps.stopRecording(); } catch (e) {}
    return n;
  }
  function probaKraj() {
    const p = proba; if (!p) return;
    navigator.geolocation.clearWatch(p.id); document.removeEventListener('visibilitychange', p.vis); if (p.od) p.skriveno += Date.now() - p.od;
    const nat = probaServisKraj(); proba = null; try { localStorage.removeItem(KLJUC_PROBA); } catch (e) {}
    probaRez = probaOcijeni(p, nat, Date.now()); probaCrtaj();
  }
  // Aplikacija je ugašena usred probe: to je i odgovor. Servis se mora zaustaviti, inače bi pisao dalje.
  function probaPrekinuta() {
    try {
      const t = +localStorage.getItem(KLJUC_PROBA); if (!t) return;
      localStorage.removeItem(KLJUC_PROBA); probaServisKraj();
      probaRez = [['kvar', 'Proba započeta u ' + sat(t) + ' je prekinuta: telefon je ugasio aplikaciju. Isto se dešava i sa snimanjem — isključi ograničenje baterije.']];
    } catch (e) {}
  }
  return { zakaci, render, analiza, opis, sesije, fiksovi, spreman: () => red, visak, RAZLOG, naKarti, skloni, posalji, ukljuci, tekst, zadnje, probaPocni, probaKraj, _t: { analiza, opis, probaOcijeni, tek, sesije, fiksovi, spreman: () => red } };
})();
if (typeof window !== 'undefined' && typeof window._vlakaProcessGpsPoint === 'function') {
  if (typeof DebugZapis !== 'undefined') DebugZapis.omotaj();
  DebugSnimak.zakaci();
}
if (typeof module !== 'undefined' && module.exports) module.exports = DebugSnimak;
