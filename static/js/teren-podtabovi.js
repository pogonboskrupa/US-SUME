// Teren: četiri podtaba (Ovdje · U blizini · Zapisi · Alati). Sve se čita sa telefona; jedini mrežni posao je
// preuzimanje visina, i to tek na dodir. Računica je u čistim funkcijama (najblize, granica, blizina).
(function (root) {
  'use strict';
  const el = id => document.getElementById(id), esc = s => _escHtml(String(s ?? ''));
  const PODTABOVI = ['ovdje', 'blizu', 'zapisi', 'alati'], KRUG = 2000, NAJVISE = 25;
  const KM = 111320, ik = n => '<svg class="ic" aria-hidden="true"><use href="#ic-' + n + '"/></svg>';
  let pod = 'ovdje', redovi = [], zadnjiHtml = {}, zadnjiBliz = 0, zadnjiZap = 0;

  // ── Geometrija (metri oko moje pozicije) ──
  const k = la => Math.cos(la * Math.PI / 180) * KM;
  // Najbliže mjesto na liniji; pts su {la, lo}.
  function najblize(ja, pts) {
    const kx = k(ja.la); let naj = null, px = 0, py = 0, ima = false;
    for (const p of pts) {
      if (!p || !Number.isFinite(p.la) || !Number.isFinite(p.lo)) continue;
      const x = (p.lo - ja.lo) * kx, y = (p.la - ja.la) * KM;
      let tx = x, ty = y;
      if (ima) { const dx = x - px, dy = y - py, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(px * dx + py * dy) / l)) : 0; tx = px + t * dx; ty = py + t * dy; }
      const d = tx * tx + ty * ty;
      if (!naj || d < naj.d) naj = { d, x: tx, y: ty };
      px = x; py = y; ima = true;
    }
    return naj && { d: Math.sqrt(naj.d), la: ja.la + naj.y / KM, lo: ja.lo + naj.x / kx, b: (Math.atan2(naj.x, naj.y) * 180 / Math.PI + 360) % 360 };
  }
  // Granica odjela: prstenovi [[la, lo]…]; prsten se zatvara i kad zadnja tačka nije ponovljena.
  function granica(ja, prstenovi) {
    let naj = null;
    for (const r of prstenovi || []) {
      if (!r || r.length < 3) continue;
      const g = najblize(ja, [...r, r[0]].map(([la, lo]) => ({ la, lo })));
      if (g && (!naj || g.d < naj.d)) naj = g;
    }
    return naj;
  }
  function unutar(la, lo, prstenovi) {
    let u = false;
    for (const r of prstenovi || []) for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if ((r[i][0] > la) !== (r[j][0] > la) && lo < (r[j][1] - r[i][1]) * (la - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) u = !u;
    return u;
  }
  function hektari(prstenovi) {
    let m = 0;
    for (const r of prstenovi || []) { const kx = k(r[0][0]); let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p[1] - r[0][1]) * (q[0] - r[0][0]) - (q[1] - r[0][1]) * (p[0] - r[0][0]); } m += Math.abs(a / 2) * kx * KM; }
    return m / 10000;
  }
  const ha = v => (v < 10 ? v.toFixed(2) : v.toFixed(1)).replace('.', ',') + ' ha';
  const dalj = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  const ja = () => typeof lastP !== 'undefined' && lastP && Number.isFinite(lastP.la) ? lastP : null;

  // ── Odjel u kojem stojim ── obris cijelog odjela (svi odsjeci) se spaja jednom po odjelu.
  let odj = { src: null }; const obrisi = new Map();
  function prsten(l) { let g = l?.getLatLngs?.(); while (Array.isArray(g) && Array.isArray(g[0])) g = g[0]; return Array.isArray(g) ? g.map(p => [p.lat, p.lng]) : []; }
  function mojOdjel() {
    const p = ja(), src = typeof _trnOdMemo !== 'undefined' ? _trnOdMemo : null;
    if (!p || !src?.nm || !root.GraniceTrazi?.podaci) return null;
    if (odj.src === src) return odj;
    const c = GraniceTrazi.na(p.la, p.lo, true);
    if (!c) { odj = { src }; return odj; }
    const d = GraniceTrazi.podaci(c), kljuc = d.gj + '|' + (d.odjel || c.l._kmlName || '');
    odj = { src, ...d, naziv: c.l._kmlName || '', kljuc, svoj: [prsten(c.l)] };
    if (!obrisi.has(kljuc)) {
      obrisi.set(kljuc, null);
      if (d.odjel) setTimeout(() => {
        let g = null; try { g = GraniceTrazi.odjel(d.odjel, d.gj); } catch (e) {}
        obrisi.set(kljuc, g?.dijelovi || null);
        if (typeof _activeTab !== 'undefined' && _activeTab === 'teren') { ovdje(); crtaj(true); }
      }, 60);
    }
    return odj;
  }
  const obris = o => o?.kljuc ? obrisi.get(o.kljuc) || o.svoj : null;

  // Nagib i strana pada iz modela terena: razlika visina na 40 m lijevo/desno i gore/dolje.
  function nagib(p, visina) {
    const s = 40, kx = k(p.la), z = [[0, s], [0, -s], [s, 0], [-s, 0]].map(([x, y]) => visina(p.la + y / KM, p.lo + x / kx));
    if (!z.every(v => typeof v === 'number' && Number.isFinite(v))) return null;
    const gy = (z[0] - z[1]) / (2 * s), gx = (z[2] - z[3]) / (2 * s), n = Math.hypot(gx, gy) * 100;
    return { n, pad: (Math.atan2(-gx, -gy) * 180 / Math.PI + 360) % 360 };
  }
  function ovdje() {
    const p = ja(), info = el('trn-odjel-info'), nEl = el('trn-nagib'); if (!info) return;
    const o = mojOdjel(), dio = [];
    if (o?.svoj) {
      if (o.odsjek) dio.push('odsjek ' + esc(o.odsjek) + ' ' + ha(hektari(o.svoj)));
      const cijeli = obrisi.get(o.kljuc);
      if (cijeli || !o.odsjek) dio.push((o.odsjek ? 'odjel ' : '') + ha(hektari(cijeli || o.svoj)));
      const g = granica(p, obris(o)); if (g) dio.push('granica <b style="white-space:nowrap">' + dalj(g.d) + ' ' + _azimutSmjer(g.b) + '</b>');
    }
    postavi(info, dio.join(' · ')); info.hidden = !dio.length;
    let n = null; if (p) try { n = nagib(p, (la, lo) => _nvDemSync(la, lo)); } catch (e) {}
    nEl.textContent = !n ? '—' : n.n < 3 ? 'ravno' : Math.round(n.n) + ' %, pad ' + _azimutSmjer(n.pad);
  }
  // Isti sadržaj se ne upisuje ponovo: zamjena dugmeta usred dodira guta dodir.
  function postavi(e, html) { if (e && zadnjiHtml[e.id] !== html) { zadnjiHtml[e.id] = html; e.innerHTML = html; } }

  // ── U blizini ──
  function sveVlake() {
    const out = [], ima = new Set();
    const dodaj = (v, ime) => {
      const pts = (v.pts || []).filter(p => p && Number.isFinite(p.la)); if (pts.length < 2 || v._deleted) return;
      const kl = v.nm + '|' + pts[0].la.toFixed(5) + pts[0].lo.toFixed(5); if (ima.has(kl)) return; ima.add(kl);
      out.push({ nm: v.nm, pts, ime: v.projektantIme || v.projektant_ime || ime || '', krak: Number(v.kr) > 0 || /\./.test(String(v.nm)), kr: Number(v.kr) || 0, lager: v.lager || '', lagerPt: v.lagerPt || v.lager_pt || null, naPutu: !!(v.naPutu || v.na_putu) });
    };
    (typeof vlake !== 'undefined' ? vlake : []).forEach(v => dodaj(v, 'moja'));
    Object.values(typeof kolegeVlakeMap !== 'undefined' && kolegeVlakeMap || {}).forEach(v => dodaj(v, v.ime));
    let sif = []; try { sif = _lsJsonMemo(_TRN_SHARED_KEY) || []; } catch (e) {}
    sif.forEach(e => (e.vlake || []).forEach(v => dodaj(v, e.projekat?.vlasnik)));
    return out;
  }
  function blizina(p, vrsta) {
    const l = [], dodaj = (v, naziv, opis, g, x) => { if (g && g.d <= KRUG) l.push({ v, naziv, opis, ...g, ...x }); }, tr = v => vrsta === 'sve' || vrsta === v;
    const na = (la, lo) => najblize(p, [{ la, lo }]);
    if (tr('vlake') || tr('lageri')) for (const v of sveVlake()) {
      if (tr('vlake')) dodaj('vlake', (v.krak ? 'Krak ' : 'Vlaka ') + v.nm, [v.ime, dalj(calcL(v.pts))].filter(Boolean).join(' · '), najblize(p, v.pts));
      if (tr('lageri')) {
        const r = v.lager && _lagerRefTacka(v), drugi = _lag2(v), kraj = v.pts[v.pts.length - 1];
        if (r && Number.isFinite(r.la)) dodaj('lageri', 'Lager ' + v.lager, (v.krak ? 'krak ' : 'vlaka ') + v.nm, na(r.la, r.lo));
        if (drugi) dodaj('lageri', 'Lager ' + drugi, 'drugi kraj vlake ' + v.nm, na(kraj.la, kraj.lo));
      }
    }
    if (tr('tacke')) _tacke.forEach((t, i) => dodaj('tacke', t.nm || 'Tačka ' + (i + 1), 'moja tačka', na(t.la, t.lo), { idx: i }));
    if (tr('slike')) _locFotos.forEach(f => dodaj('slike', f.opis || 'Slika bez opisa', 'slika · ' + _trnKad(f.ts), na(f.la, f.lo), { ts: f.ts }));
    return l.sort((a, b) => a.d - b.d);
  }
  const VRSTE_B = [['sve', 'Sve'], ['vlake', 'Vlake'], ['lageri', 'Lageri'], ['tacke', 'Tačke'], ['slike', 'Slike']];
  let vrstaB = 'sve', bliz = [], susjed = { k: '' };
  function blizuCrtaj() {
    postavi(el('trn-bl-vrste'), VRSTE_B.map(([v, t]) => '<button type="button" aria-pressed="' + (v === vrstaB) + '" class="' + (v === vrstaB ? 'on' : '') + '" onclick="TerenP.vrsta(\'' + v + '\')">' + t + '</button>').join(''));
    const p = ja(), lista = el('trn-bl-lista'), nap = el('trn-bl-nap'); if (!lista) return;
    if (!p) { bliz = []; postavi(lista, '<div class="trn-empty">Čekam GPS poziciju. Ovdje će pisati šta je najbliže tebi.</div>'); nap.textContent = ''; return; }
    bliz = blizina(p, vrstaB).slice(0, NAJVISE);
    const o = mojOdjel(), g = vrstaB === 'sve' ? granica(p, obris(o)) : null;
    if (g) {
      const kl = g.la.toFixed(4) + g.lo.toFixed(4);
      if (susjed.k !== kl) {   // šta je 15 m iza granice
        const r = g.b * Math.PI / 180; let nm = '';
        try { nm = VodiMe.nazivNa(g.la + Math.cos(r) * 15 / KM, g.lo + Math.sin(r) * 15 / k(p.la), true); } catch (e) {}
        susjed = { k: kl, nm: nm ? nm.split(' · ').pop() : '' };
      }
      bliz.push({ v: 'granica', naziv: 'Granica odjela', opis: (susjed.nm ? 'iza nje je ' + susjed.nm + ' · ' : '') + 'GPS ±' + Math.round(p.ac || 0) + ' m', ...g });
      bliz.sort((a, b) => a.d - b.d);
    }
    let html = '';
    if (vrstaB === 'sve' && _trnGraniceStanje() === 'lijeno') html += '<div class="trn-bl"><span class="trn-bl-t">Granice odjela nisu učitane</span><button type="button" class="trn-btn trn-btn-outline" onclick="terenGraniceUcitaj()">Učitaj</button></div>';
    html += bliz.map((x, i) => '<div class="trn-bl" data-v="' + x.v + '"><span class="trn-str" style="--b:' + Math.round(x.b) + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l7 17-7-4-7 4z"/></svg></span>' +
      '<button type="button" class="trn-bl-t" onclick="TerenP.pokazi(' + i + ')"><b>' + esc(x.naziv) + '</b><small>' + esc(x.opis) + '</small></button><span class="trn-bl-d">' + (x.d < 5 ? 'tu' : dalj(x.d).replace(' ', '\u00a0') + '<small>' + _azimutSmjer(x.b) + '</small>') + '</span>' +
      '<button type="button" class="trn-btn trn-btn-outline" onclick="TerenP.' + (x.v === 'granica' ? 'pokazi' : 'vodi') + '(' + i + ')">' + (x.v === 'granica' ? 'Karta' : 'Vodi') + '</button></div>').join('');
    postavi(lista, html || '<div class="trn-empty">U krugu od 2 km nema ničega što je sačuvano na ovom telefonu.</div>');
    nap.textContent = bliz.length ? (typeof _compassHeading !== 'undefined' && _compassHeading != null ? 'Strelice se okreću kako se okrećeš.' : 'Kompas nije dostupan: strelica gore znači sjever.') + ' Krug od 2 km, podaci sa telefona.' : '';
  }
  function pokazi(i) {
    const x = bliz[i]; if (!x) return;
    if (x.idx != null) return terenZoomTacka(x.idx);
    switchTab('karta'); setTimeout(() => map.setView([x.la, x.lo], Math.max(map.getZoom(), 17)), 80);
  }
  function vodi(i) { const x = bliz[i]; if (!x) return; if (x.idx != null) vodiMeDoTacke(x.idx); else _vodiDo(x.la, x.lo, x.naziv); }
  function smjer() {
    if (pod !== 'blizu') return;
    const h = typeof _compassHeading !== 'undefined' && _compassHeading != null ? Math.round(_compassHeading) : 0;
    el('trn-bl-lista')?.style.setProperty('--h', h);
  }

  // ── Zapisi: jedan spisak ──
  let samoOdjel = true, odabir = null; try { samoOdjel = localStorage.getItem('tvlake_teren_odjel') !== '0'; } catch (e) {}
  const VRSTE_Z = { foto: 'slika', tacke: 'tacka', trag: 'trag', msr: 'mjerenje' };
  function sviZapisi() {
    const p = ja(), l = [];
    const od = (la, lo) => { const g = p && najblize(p, [{ la, lo }]); return !g ? '' : g.d < 5 ? 'tu' : dalj(g.d) + ' ' + _azimutSmjer(g.b); };
    _locFotos.forEach(f => l.push({ v: 'foto', id: f.ts, ts: Number(f.ts), naziv: f.opis || 'Slika bez opisa', trazi: 'odjel ' + (f.odjel || '') + ' ' + (f.gj || ''), opis: ['slika', f.odjel && 'odj. ' + f.odjel, od(f.la, f.lo)], slika: f.thumb, m: [[f.la, f.lo]] }));
    _tacke.forEach((t, i) => l.push({ v: 'tacke', id: i, ts: Number(t.ts) || 0, naziv: t.nm || 'Tačka ' + (i + 1), opis: ['tačka', od(t.la, t.lo), _tackaNavIdx === i && 'navigacija'], vozilo: t.nm === _TRN_VOZILO_NM, m: [[t.la, t.lo]] }));
    const rijetko = pts => { const s = Math.max(1, Math.floor(pts.length / 20)); return pts.filter((_, i) => i % s === 0); };
    _tragRegistry.forEach(t => l.push({ v: 'trag', id: t.id, ts: _tvTragMs(t) || 0, naziv: _tragIme(t), opis: [_tragFmtLen(_tragCalcLen(t.pts)), String(_tragVrijeme(t)).split(' · ')[1], t.fotos?.length && 'slika: ' + t.fotos.length], boja: t.color, m: rijetko(t.pts).map(q => [q[0], q[1]]) }));
    _msrRegistry.forEach(m => l.push({ v: 'msr', id: m.id, ts: new Date(m.date).getTime() || 0, naziv: m.name || 'Mjerenje', opis: [_tvMsrVrijednost(m).v, (_TV_MSR_MOD[m.mode] || _TV_MSR_MOD.dist).lbl], boja: m.color, m: rijetko(m.pts || []).map(q => [q.lat, q.lng]) }));
    return l.sort((a, b) => b.ts - a.ts);
  }
  const kljuc = r => r.v + ':' + r.id;
  function zapisiCrtaj() {
    const lista = el('trn-zapisi-list'); if (!lista) return;
    const o = mojOdjel(), pr = obris(o), svi = sviZapisi(), uOdjelu = pr && samoOdjel ? svi.filter(r => r.m.some(([la, lo]) => unutar(la, lo, pr))) : svi;
    const n = v => uOdjelu.filter(r => r.v === v).length, broj = (id, x) => { const e = el(id); if (e) e.textContent = x; };
    broj('trn-sve-cnt', uOdjelu.length); broj('trn-foto-cnt', n('foto')); broj('trn-tacke-cnt', n('tacke')); broj('trn-trag-cnt', n('trag')); broj('trn-msr-cnt', n('msr'));
    ['sve', ...Object.keys(VRSTE_Z)].forEach(v => { const b = el('trn-seg-' + v); if (b) { b.classList.toggle('on', v === _trnTab); b.setAttribute('aria-selected', String(v === _trnTab)); } });
    const oz = el('trn-odj-izbor'); oz.hidden = !pr;
    if (pr) postavi(oz, [[true, 'Odjel ' + (o.odjel || o.naziv || '')], [false, 'Svi odjeli']].map(([v, t]) => '<button type="button" aria-pressed="' + (v === samoOdjel) + '" class="' + (v === samoOdjel ? 'on' : '') + '" onclick="TerenP.odjel(' + v + ')">' + esc(t.trim()) + '</button>').join(''));
    const izb = _trnTab === 'sve' ? uOdjelu : uOdjelu.filter(r => r.v === _trnTab);
    redovi = TerenWorkspace.rows(izb, _trnTab, r => r.naziv + ' ' + (r.trazi || ''));
    const IKONA = { foto: 'kamera', tacke: 'pozicija', trag: 'trag', msr: 'uglomjer' }; let grupa = '';
    const html = redovi.map((r, i) => {
      const per = _tvPeriod(r.ts), gl = per !== grupa ? '<div class="trn-z-g">' + esc(per) + '</div>' : ''; grupa = per;
      const on = odabir?.has(kljuc(r)), boja = /^#[0-9a-f]{3,8}$/i.test(r.boja || '') ? ' style="border-left:4px solid ' + r.boja + '"' : '';
      return gl + '<div class="trn-z" data-v="' + r.v + '">' + (r.slika ? '<img alt="" src="' + esc(r.slika) + '">' : '<span class="trn-z-ik"' + boja + '>' + ik(r.vozilo ? 'vozilo' : IKONA[r.v]) + '</span>') +
        '<button type="button" class="trn-bl-t" onclick="TerenP.red(' + i + ')"' + (odabir ? ' role="checkbox" aria-checked="' + !!on + '"' : '') + '><b>' + esc(r.naziv) + '</b><small>' + esc([_trnKad(r.ts), ...r.opis].filter(Boolean).join(' · ')) + '</small></button>' +
        (odabir ? '<span class="trn-z-kv' + (on ? ' on' : '') + '" aria-hidden="true">' + (on ? '✓' : '') + '</span>' : '<button type="button" class="trn-z-m" aria-label="Radnje: ' + esc(r.naziv) + '" onclick="TerenP.meni(' + i + ')">⋯</button>') + '</div>';
    }).join('');
    postavi(lista, html || '<div class="trn-empty">' + (izb.length ? 'Nema rezultata za ovu pretragu.' : pr && samoOdjel && svi.length ? 'U ovom odjelu još nema zapisa. Ukupno na telefonu: ' + svi.length + '.' : 'Još nema zapisa. Slika, tačka, trag i mjerenje se pojave ovdje čim ih napraviš.') + '</div>');
    const tr = el('trn-odabir'); tr.hidden = !izb.length && !odabir;
    postavi(tr, odabir ? '<button type="button" class="trn-btn trn-btn-outline" onclick="TerenP.odaberi(false)">Odustani</button><button type="button" class="trn-btn trn-btn-pos" onclick="TerenP.posalji()"' + (odabir.size ? '' : ' disabled') + '>' + ik('posalji') + ' Pošalji (' + odabir.size + ')</button>'
      : '<button type="button" class="trn-btn trn-btn-outline" onclick="TerenP.odaberi(true)">Odaberi više i pošalji</button>');
  }
  function odaberi(da) { odabir = da ? new Set() : null; zapisiCrtaj(); }
  function red(i) {
    const r = redovi[i]; if (!r) return;
    if (odabir) { const q = kljuc(r); odabir.has(q) ? odabir.delete(q) : odabir.add(q); zapisiCrtaj(); return; }
    if (r.v === 'foto') openFotoFullscreen(r.id); else if (r.v === 'tacke') terenZoomTacka(r.id); else if (r.v === 'trag') _tragRegZoom(r.id); else terenZoomMsr(r.id);
  }
  async function meni(i) {
    const r = redovi[i]; if (!r) return;
    const doMjesta = ['Vodi me', () => _vodiDo(r.m[0][0], r.m[0][1], r.naziv)];
    const R = r.v === 'foto' ? [['Pošalji kolegi', () => _fotoPosalji(r.id)], doMjesta, ['Opis i odjel', () => _fotoOpisUredi(r.id)], ['Obriši', () => fotoObrisiPitaj(r.id, false)]]
      : r.v === 'tacke' ? [['Vodi me', () => vodiMeDoTacke(r.id)], ['Pošalji kolegi', () => _tackaPosalji(r.id)], ['Podijeli koordinate', () => terenShareTacka(r.id)], ['Preimenuj', () => _renameTacka(r.id)], ['Obriši', () => _tackaObrisiPitaj(r.id)]]
      : r.v === 'trag' ? [['Pošalji ili sačuvaj', () => _tragKmlMeni(r.id)], ['Vodi me do početka', doMjesta[1]], ['Obriši', () => terenObrisiTrag(r.id)]]
      : [['Uredi', () => _msrRegZoom(r.id)], ['Pošalji ili sačuvaj', () => _msrPosalji(r.id)], ['Obriši', () => terenObrisiMsr(r.id)]];
    const j = await _dlgActions(r.naziv, R.map((x, n) => ({ label: x[0], danger: n === R.length - 1 })));
    if (R[j]) { await R[j][1](); if (typeof _activeTab !== 'undefined' && _activeTab === 'teren') zapisiCrtaj(); }
  }
  // Više zapisa u jednom KML-u. Slike se smanjuju istim putem kao kod traga, da fajl stane na server.
  async function kmlOdabranih(sta, naziv) {
    const mjesta = kml => kml.match(/<Placemark>[\s\S]*?<\/Placemark>/g) || [], dio = [], slike = [];
    for (const r of sta) {
      if (r.v === 'foto') { const f = _locFotos.find(x => x.ts === r.id); if (f) slike.push(f); }
      else if (r.v === 'trag') { const t = _tragRegistry.find(x => x.id === r.id); if (t) { dio.push(...mjesta(_tragToKml(t))); slike.push(...(t.fotos || [])); } }
      else if (r.v === 'msr') { const m = _msrRegistry.find(x => x.id === r.id); if (m) dio.push(...mjesta(_msrToKml(m))); }
      else { const t = _tacke[r.id]; if (t) dio.push('<Placemark><name>' + _escXml(r.naziv) + '</name><Point><coordinates>' + t.lo + ',' + t.la + ',0</coordinates></Point></Placemark>'); }
    }
    const jedinstvene = [...new Map(slike.map(f => [f.ts, f])).values()]; let poslano = 0;
    if (jedinstvene.length) { const s = await _tragKmlSaSlikama({ name: naziv, pts: [], fotos: jedinstvene }); poslano = s.poslano; dio.push(...mjesta(s.kml).slice(1)); }   // prvo mjesto je prazna linija traga
    return { kml: '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + _escXml(naziv) + '</name>' + dio.join('\n') + '</Document></kml>', slika: jedinstvene.length, poslano };
  }
  function posalji() {
    const sta = sviZapisi().filter(r => odabir?.has(kljuc(r))); if (!sta.length) return;
    const o = mojOdjel(), d = new Date(), naziv = 'Teren ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + (o?.odjel ? ' odjel ' + o.odjel : '');
    const n = v => sta.filter(r => r.v === v).length, opis = [['foto', 'slike'], ['tacke', 'tačke'], ['trag', 'tragovi'], ['msr', 'mjerenja']].filter(([v]) => n(v)).map(([v, t]) => t + ': ' + n(v)).join(' · ');
    _tizOtvori({ name: naziv, color: '#fbbf24', opis }, async radnja => {
      let r; try { if (n('foto') || n('trag')) showToast('⏳ Pripremam zapise…'); r = await kmlOdabranih(sta, naziv); } catch (e) { showToast('⚠ Zapisi nisu pripremljeni: ' + (e?.message || e)); return; }
      if (r.poslano < r.slika) showToast('⚠ Stane ' + r.poslano + ' od ' + r.slika + ' slika; ostale pošalji posebno');
      const fajl = _tragKmlIme({ name: naziv }), sacuvaj = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.kml], { type: 'application/vnd.google-earth.kml+xml' })); a.download = fajl; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); showToast('💾 Sačuvano: ' + fajl); };
      if (radnja === 'kolegi') await podaciPosalji('kml', naziv, r.kml);
      else if (radnja === 'podijeli') await _shareKmlOrDownload(fajl, r.kml, naziv, naziv, sacuvaj);
      else sacuvaj();
      odaberi(false);
    });
  }
  async function zapazanje() {
    if (!ja()) { showToast('Uključi GPS prije zapažanja.'); return; }
    const i = await _dlgActions('Novo zapažanje na ovom mjestu', [{ label: 'Slika sa opisom' }, { label: 'Samo tekst' }]);
    if (i === 0) { switchTab('karta'); setTimeout(() => startLocPhoto(), 50); } else if (i === 1) await TerenWorkspace.note();
  }

  // ── Alati: da li sve radi bez signala ──
  let provjera = 0, visine = [];
  function okolina() { const p = ja(), c = p ? { la: p.la, lo: p.lo } : (m => ({ la: m.lat, lo: m.lng }))(map.getCenter()); const dy = KRUG / KM, dx = KRUG / k(c.la); return { c, gps: !!p, b: L.latLngBounds([c.la - dy, c.lo - dx], [c.la + dy, c.lo + dx]) }; }
  function karteNaTelefonu(c) {
    const sl = typeof _sqlLayers !== 'undefined' ? _sqlLayers : [];
    return sl.map(s => { const b = String(s.meta?.bounds || '').split(',').map(Number), zna = b.length === 4 && b.every(Number.isFinite); return { ime: s.name, zna, pokriva: zna && c.lo >= b[0] && c.la >= b[1] && c.lo <= b[2] && c.la <= b[3] }; });
  }
  async function alatiCrtaj() {
    const kut = el('trn-spremno'); if (!kut) return;
    const moj = ++provjera, { c, gps, b } = okolina(), s = [], ka = karteNaTelefonu(c), po = ka.find(x => x.pokriva), nz = ka.find(x => !x.zna);
    const naz = t => String(t).replace(/\.(sqlitedb|mbtiles|sqlite|db)$/i, '');
    s.push(po ? [1, 'Offline karta', naz(po.ime)] : nz ? [1, 'Offline karta', naz(nz.ime)] : ka.length ? [0, 'Offline karta ne pokriva ovo mjesto', '', 'Karte', 'openMapManager()'] : [0, 'Nema offline karte', '', 'Dodaj', 'openMapManager()']);
    const gr = _trnGraniceStanje();
    s.push(gr === 'nema' ? [0, 'Nema granica odjela', '', 'Preuzmi', 'terenGraniceUcitaj()'] : [1, 'Granice odjela', gr === 'lijeno' ? 'na telefonu' : gr === 'ucitava' ? 'učitavam…' : 'učitane']);
    let fali = null;
    try {
      const pl = _nvDemPlociceZa(b, [12, 13, 14]), kes = await caches.open(_TERR_CACHE);
      const nadj = await Promise.all(pl.map(t => kes.match(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${t.z}/${t.x}/${t.y}.png`)));
      fali = pl.filter((_, i) => !nadj[i]);
    } catch (e) {}
    if (moj !== provjera) return;
    visine = fali || [];
    if (fali) s.push(fali.length ? [0, 'Visine terena (nagib, N.V.)', '', 'Preuzmi ' + Math.max(1, Math.round(fali.length * _NV_DEM_KB / 1024)) + ' MB', 'TerenP.visine()'] : [1, 'Visine terena', 'na telefonu']);
    if (typeof AndroidGps !== 'undefined' && typeof AndroidGps.hasBatteryOptExemption === 'function') {
      let ok = true; try { ok = AndroidGps.hasBatteryOptExemption(); } catch (e) {}
      s.push(ok ? [1, 'Štednja baterije', 'ne gasi snimanje'] : [0, 'Štednja baterije može ugasiti snimanje', '', 'Isključi', 'TerenP.baterija()']);
    }
    const n = s.filter(x => !x[0]).length;
    postavi(kut, '<div class="trn-card-h"><span>Spreman za teren bez signala?</span><span class="trn-pill ' + (n ? 'warn' : 'ok') + '">' + (n ? 'fali: ' + n : 'spremno') + '</span></div><small class="trn-muted">' + (gps ? 'Za 2 km oko tebe.' : 'Za 2 km oko sredine karte (GPS nema poziciju).') + '</small>' +
      s.map(x => '<div class="trn-sp" data-ok="' + x[0] + '"><i aria-hidden="true">' + (x[0] ? '✓' : '!') + '</i><span>' + esc(x[1]) + '</span>' + (x[3] ? '<button type="button" class="trn-btn trn-btn-outline" onclick="' + x[4] + '">' + esc(x[3]) + '</button>' : '<small>' + esc(x[2]) + '</small>') + '</div>').join(''));
    const t = (id, v) => { const e = el(id); if (e) e.textContent = v; };
    t('trn-k-offline', ka.length ? ka.length + ' na telefonu' : 'nijedna'); t('trn-k-podloga', String(typeof _activeLayerKey === 'function' ? _activeLayerKey() || '' : '').replace(/^_sqlite.*/, 'offline karta').replace(/^[^\p{L}]+/u, '') || 'izaberi');
  }
  async function preuzmiVisine() {
    if (!visine.length || _nvDemDlUToku || !await _mrezaZaPreuzimanje('Preuzimanje terena')) return;
    _nvDemDlUToku = true;
    try {
      const r = await _nvDemPreuzmi(visine, (i, n) => { if (i % 4 === 0 || i === n) showToast('⏳ Visine terena: ' + i + ' / ' + n); });
      showToast(r.kvota ? '⚠ Nema više prostora na telefonu' : r.gresaka ? '⚠ Nije sve preuzeto, pokreni ponovo' : '✓ Visine terena su na telefonu');
    } finally { _nvDemDlUToku = false; }
    alatiCrtaj(); _trnPozicijaRender();
  }
  function baterija() { try { AndroidGps.requestBatteryOptExemption(); } catch (e) {} }

  // ── Podtabovi ──
  function izaberi(p, bezSkrola) {
    if (!PODTABOVI.includes(p)) return;
    if (p !== 'zapisi') odabir = null;
    pod = p; const pan = el('teren-panel'); if (!pan) return;
    pan.dataset.tp = p;
    PODTABOVI.forEach(x => { const b = el('trn-pod-' + x); if (b) b.setAttribute('aria-selected', String(x === p)); });
    if (!bezSkrola) pan.scrollTop = 0;
    crtaj(true);
  }
  // sve=false je GPS fiks: spisak se tada osvježava najviše jednom u 3 s, da dodir ne pogodi red koji se upravo pomjerio.
  function crtaj(sve) {
    const t = Date.now();
    if (pod === 'blizu' && (sve || t - zadnjiBliz > 3000)) { zadnjiBliz = t; blizuCrtaj(); smjer(); }
    else if (pod === 'zapisi' && (sve || (!odabir && t - zadnjiZap > 5000))) { zadnjiZap = t; zapisiCrtaj(); }
    else if (pod === 'alati' && sve) alatiCrtaj();
  }
  function za(id) { const s = el(id)?.closest?.('[data-za]'); if (s) izaberi(s.dataset.za, true); }

  root.TerenP = { izaberi, za, crtaj, ovdje, smjer, vrsta(v) { vrstaB = v; blizuCrtaj(); smjer(); }, pokazi, vodi, red, meni, odaberi, posalji, zapazanje, visine: preuzmiVisine, baterija,
    odjel(v) { samoOdjel = v; try { localStorage.setItem('tvlake_teren_odjel', v ? '1' : '0'); } catch (e) {} zapisiCrtaj(); },
    najblize, granica, unutar, hektari, nagib, kmlOdabranih, sviZapisi };
})(typeof window !== 'undefined' ? window : globalThis);
