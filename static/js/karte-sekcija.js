// Karte na jednom mjestu (v7.2.2): prozor je u donjem dijelu ekrana, karta iznad njega ostaje živa.
// Sličice su PRAVE pločice iste karte, na mjestu i zumu koji se upravo gledaju (USFSlika.plocica,
// isti put kao ekran). Kad pločice nema, sličica to piše; crtež umjesto karte se ne prikazuje.
(function (g) {
  'use strict';
  const doc = g.document, el = id => doc.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const PODLOGE = { 'lo-topo': '⛰ Topo', 'lo-sat': '🛰 Satelit', 'lo-google': '📡 Google', 'lo-osm': '🗺 Karta' };
  const IME = { '⛰ Topo': 'Topo', '🛰 Satelit': 'Satelit', '📡 Google': 'Google', '🗺 Karta': 'Karta', '🌍 Sentinel': 'Pokrivenost' };
  const TEREN = { slope: 'Nagib', ekspo: 'Ekspozicija', kont: 'Konture', elev: 'Reljef', nv: 'Visine' };
  const JAC = 'tvlake_ovl_jacina_v1', W = 208, H = 148;
  const otvorena = () => el('layer-sheet')?.style.display === 'block';
  const naKarti = l => { try { return !!l && map.hasLayer(l); } catch (e) { return false; } };
  const zarez = t => String(t).replace('.', ',');
  const sqlMape = () => (typeof _sqlLayers !== 'undefined' ? _sqlLayers : []);

  // ── Podaci o sačuvanim kartama (područje, veličina) ──
  let zapisi = null;
  async function ucitajZapise() {
    try { const r = await _sqlWCall({ type: 'list' }, [], 20000); if (!r || !r.ok) return; zapisi = new Map((r.rows || []).map(x => [x.name, x])); if (otvorena()) { MapCatalog.renderOffline(); offTraka(); if (podrucjaOn) podrucja(true); } } catch (e) {}
  }
  const meta = ime => sqlMape().find(s => s.name === ime)?.meta || zapisi?.get(ime)?.meta || {};
  function okvir(ime) {
    const b = String(meta(ime).bounds || '').split(',').map(Number);
    return b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3] ? b : null;   // z, j, i, s
  }
  const uOkviru = (b, la, lo) => lo >= b[0] && lo <= b[2] && la >= b[1] && la <= b[3];
  // Prema tebi ako GPS radi, inače prema sredini prikaza.
  function mjesto() {
    try { if (gpsOn && lastP) return { la: lastP.la, lo: lastP.lo, gps: true }; } catch (e) {}
    const c = map.getCenter(); return { la: c.lat, lo: c.lng, gps: false };
  }
  function pokrivenost(ime) {
    const b = okvir(ime), z = zapisi?.get(ime), vel = z?.size ? ' · ' + zarez(_mapMgrFmtSize(z.size)) : ''; if (!b) return { ok: null, tekst: 'Radi bez interneta' + vel };
    const m = mjesto();
    if (uOkviru(b, m.la, m.lo)) return { ok: true, tekst: (m.gps ? '✓ Pokriva mjesto gdje si' : '✓ Pokriva ovo mjesto') + vel };
    const la = Math.max(b[1], Math.min(b[3], m.la)), lo = Math.max(b[0], Math.min(b[2], m.lo)), d = _haversine(m.la, m.lo, la, lo);
    return { ok: false, tekst: (d < 1000 ? Math.round(d) + ' m' : zarez((d / 1000).toFixed(d < 1e4 ? 1 : 0)) + ' km') + (m.gps ? ' od tebe, ' : ' odavde, ') + _tackaStrana(_bearing(m.la, m.lo, la, lo)) + vel };
  }

  // ── Sličice ──
  const gotove = new Map();   // ključ sličice → { k, cv }
  function sredina() {
    const v = map.getSize(), vrh = el('layer-sheet')?.getBoundingClientRect().top || v.y, m = map.getContainer().getBoundingClientRect();
    const dno = g.innerWidth >= 1000 ? v.y : Math.max(120, Math.min(v.y, vrh - m.top));
    return map.containerPointToLatLng([v.x / 2, dno / 2]);
  }
  const svijet = (la, lo, z) => { const n = 256 * 2 ** z, r = la * Math.PI / 180; return [(lo + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n]; };
  async function sloj(ctx, l, c, z) {
    const o = l.options || {}, zn = Math.round(Math.max(o.minNativeZoom ?? o.minZoom ?? 0, Math.min(o.maxNativeZoom ?? o.maxZoom ?? 19, z)));
    const k = Math.max(.5, 2 ** (z - zn)), [X, Y] = svijet(c.lat, c.lng, zn), x0 = X - W / 2 / k, y0 = Y - H / 2 / k;
    const posao = [];
    for (let x = Math.floor(x0 / 256); x * 256 < x0 + W / k; x++) for (let y = Math.floor(y0 / 256); y * 256 < y0 + H / k; y++) posao.push([x, y]);
    let n = 0;
    await Promise.all(posao.map(async ([x, y]) => {
      const p = await USFSlika.plocica(l, x, y, zn); if (!p) return;
      const w = p.naturalWidth || p.width || 0;
      if (w > 1 && !p._empty) { ctx.globalAlpha = o.opacity ?? 1; try { ctx.drawImage(p, (x * 256 - x0) * k, (y * 256 - y0) * k, 256 * k + .5, 256 * k + .5); n++; } catch (e) {} }
      if (p.close) p.close(); if (p._blobUrl) try { URL.revokeObjectURL(p._blobUrl); } catch (e) {}
    }));
    return n;
  }
  // slojevi: prvi je podloga, ostali preko nje. Vraća false kad nema nijedne pločice za traženi sloj.
  async function nacrtaj(id, cv, slojevi) {
    if (!cv || !g.USFSlika) return;
    const c = sredina(), z = Math.round(map.getZoom()), k = z + '|' + svijet(c.lat, c.lng, z).map(Math.round).join() + '|' + slojevi.map(l => l._leaflet_id || L.stamp(l)).join();
    const drz = cv.closest('[data-slicica]') || cv.parentElement, stavi = r => {
      if (!cv.isConnected) return;
      cv.width = W; cv.height = H; if (r.cv) cv.getContext('2d').drawImage(r.cv, 0, 0);
      drz.dataset.slicica = r.cv ? 'ima' : 'nema';
    };
    const s = gotove.get(id); if (s && s.k === k) { stavi(s); return; }
    if (s && s.cv) stavi(s); else drz.dataset.slicica = 'ceka';
    cv._k = k;
    const p = doc.createElement('canvas'); p.width = W; p.height = H; const x = p.getContext('2d');
    let zadnji = 0; for (const l of slojevi) zadnji = await sloj(x, l, c, z);
    const r = { k, cv: zadnji ? p : null };
    if (zadnji || !s) gotove.set(id, r);
    if (gotove.size > 40) gotove.delete(gotove.keys().next().value);
    if (cv._k === k) stavi(r);
  }
  const trenutna = () => { const s = sqlMape().find(m => m.visible && naKarti(m.layer)); if (s) return { sql: s.name, l: s.layer, ime: s.name }; const k = Object.keys(TL).find(t => naKarti(TL[t])); return k ? { tl: k, l: TL[k], ime: IME[k] || k } : null; };
  let red = Promise.resolve(), brPosla = 0;
  function slicice() {
    if (!otvorena()) return;
    const moj = ++brPosla, t = el('layer-sheet').dataset.tab, p = [];
    if (t === 'karte') {
      doc.querySelectorAll('#ls-off-traka canvas').forEach(cv => { const s = sqlMape().find(m => m.name === cv.dataset.ime); if (s) p.push(['o:' + s.name, cv, [s.layer], s.name]); });
      for (const id in PODLOGE) p.push(['t:' + PODLOGE[id], doc.querySelector('#' + id + ' canvas'), [TL[PODLOGE[id]]]]);
    } else if (t === 'offline') doc.querySelectorAll('#ls-sqlite-in-grid canvas').forEach(cv => { const s = sqlMape().find(m => m.name === cv.dataset.ime); if (s) p.push(['o:' + s.name, cv, [s.layer], s.name]); });
    else if (t === 'inst') { const b = trenutna(); for (const id in TEREN) p.push(['s:' + id, doc.querySelector('#inst-' + id + '-row canvas'), (b ? [b.l] : []).concat(_OVL[id])]); }
    // Jedna po jedna, da karta ispod ostane glatka; novi zahtjev prekida stari red.
    red = red.catch(() => {}).then(async () => {
      const c = sredina();
      for (const [id, cv, l, ime] of p) {
        if (moj !== brPosla || !otvorena()) return;
        const b = ime && okvir(ime), d = cv && (cv.closest('[data-slicica]') || cv.parentElement);
        if (b && !uOkviru(b, c.lat, c.lng)) { if (d) d.dataset.slicica = 'van'; continue; }   // karta ne pokriva prikaz: ostaje njen sačuvani isječak
        try { await nacrtaj(id, cv, l); } catch (e) { if (d) d.dataset.slicica = 'nema'; }
      }
    });
    return red;
  }

  // ── Podloga: offline karte u istom redu sa online podlogama ──
  function offTraka() {
    const t = el('ls-off-traka'); if (!t) return;
    const m = MapCatalog.localRows(), thumb = n => { try { const x = localStorage.getItem('lm_thumb_' + n) || ''; return /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(x) ? x : ''; } catch (e) { return ''; } };
    t.innerHTML = m.map(r => { const s = thumb(r.name); return '<button type="button" class="ks-pl' + (r.active ? ' active' : '') + '" data-map-action="open" data-map-name="' + esc(r.name) + '" aria-pressed="' + r.active + '" aria-label="' + esc('Prikaži kartu ' + r.name) + '"><span class="ks-sl" data-slicica="' + (s ? 'van' : 'nema') + '"><img alt="" data-map-preview="' + esc(r.name) + '"' + (s ? ' src="' + s + '"' : ' hidden') + '><canvas data-ime="' + esc(r.name) + '"></canvas></span><b>' + esc(r.name) + '</b></button>'; }).join('') +
      '<button type="button" class="ks-pl ks-dodaj" onclick="closeLayerSheet();openLoadMapScreen()"><span class="ks-sl">＋</span><b>Dodaj kartu</b></button>';
  }

  // ── Šta je sada na karti ──
  function cipovi() {
    const o = [], b = trenutna(), x = (k, n) => o.push('<button type="button" data-skloni="' + k + '" aria-label="' + esc('Skloni sa karte: ' + n) + '">' + esc(n) + '<i aria-hidden="true">✕</i></button>');
    o.push('<span class="ks-osn">' + esc(b ? b.ime : 'Bez podloge') + '</span>');
    for (const id in TEREN) if (naKarti(_OVL[id])) x('t:' + id, TEREN[id]);
    const gl = (t) => g.GithubLayers && GithubLayers.layers(t).some(k => k.vis !== false && (naKarti(k.grp) || k._zoomSakriven));
    if (gl('boundaries')) x('boundaries', 'Granice'); if (gl('roads')) x('roads', 'Putevi');
    if (naKarti(gjSloj())) x('geojson', 'GeoJSON odjeli');
    if (el('vl-nagib-toggle')?.checked) x('vlake', 'Nagib vlaka');
    return o.join('');
  }
  function skloni(k) {
    if (k.startsWith('t:')) { _instToggle(k.slice(2), false); const c = el('inst-' + k.slice(2) + '-cb'); if (c) c.checked = false; }
    else if (k === 'vlake') { el('vl-nagib-toggle').checked = false; _vlNagibToggle(false); }
    else if (k === 'geojson') geojson(false);
    else GithubLayers.toggle(k, false);
    sync();
  }
  function sync() {
    if (!el('ls-prikazano')) return;
    const h = cipovi(); if (el('ls-prikazano').innerHTML !== h) el('ls-prikazano').innerHTML = h;
    const b = trenutna();
    for (const id in PODLOGE) { const e = el(id), on = !!b && b.tl === PODLOGE[id]; if (e) { e.classList.toggle('active', on); e.setAttribute('aria-pressed', String(on)); } }
    doc.querySelectorAll('#ls-off-traka [data-map-name]').forEach(e => { const on = !!b && b.sql === e.dataset.mapName; e.classList.toggle('active', on); e.setAttribute('aria-pressed', String(on)); });
    for (const id in TEREN) { const r = el('inst-' + id + '-row'), on = naKarti(_OVL[id]); if (r) { r.classList.toggle('on', on); const c = el('inst-' + id + '-cb'); if (c) c.checked = on; } }
    if (el('ks-geojson')) { el('ks-geojson').hidden = !gjSloj(); el('ks-geojson-cb').checked = naKarti(gjSloj()); }
    drziNatpis();
  }

  const gjSloj = () => (typeof _geojsonLayer !== 'undefined' ? _geojsonLayer : null);
  function geojson(on) {
    const l = gjSloj(); if (!l) return; _geojsonVisible = !!on; try { localStorage.setItem('tvlake_granice_visible', on ? '1' : '0'); } catch (e) {}
    if (on) l.addTo(map); else map.removeLayer(l); sync();
  }

  // ── Izbor bez zatvaranja prozora ──
  // setLayer/setLayerSqlite zatvaraju prozor; dok se bira ovdje, on ostaje da se karte mogu porediti.
  async function zadrzi(f) { closeLayerSheet.ostani = true; try { return await f(); } finally { closeLayerSheet.ostani = false; sync(); } }
  let prethodna = null;
  function zapamti() { const t = trenutna(); if (t) prethodna = t.sql ? { sql: t.sql } : { tl: t.tl }; }
  // Promjena podloge ovdje ne dira ostale slojeve: setLayer bi sakrio GeoJSON odjele.
  function uzPodlogu(f) { const gj = naKarti(gjSloj()); zapamti(); return zadrzi(async () => { await f(); if (gj) geojson(true); }); }
  function izaberi(k) { const t = trenutna(); if (t && t.tl === k) return; return uzPodlogu(() => setLayer(k)); }
  function otvoriLokalnu(ime) { const t = trenutna(); if (t && t.sql === ime) return; return uzPodlogu(() => MapCatalog.openLocal(ime)).then(() => { offTraka(); slicice(); sync(); }); }
  function poredba() {
    const t = trenutna(), p = prethodna && (prethodna.sql ? sqlMape().find(s => s.name === prethodna.sql) : TL[prethodna.tl] && { layer: TL[prethodna.tl], name: IME[prethodna.tl] });
    if (p && p.layer !== t?.l) return { l: p.layer, ime: p.name };
    const k = t?.tl === '🛰 Satelit' ? '⛰ Topo' : '🛰 Satelit'; return { l: TL[k], ime: IME[k] };
  }
  function drziNatpis() { const d = el('ls-drzi'); if (d && !d.dataset.na) d.querySelector('span').textContent = 'Drži da vidiš: ' + poredba().ime; }
  let drzi = null;
  function drziPocni() {
    if (drzi) return; const t = trenutna(), p = poredba(); if (!t || naKarti(p.l)) return;
    p.l.addTo(map); const c = t.l.getContainer?.(); if (c) c.style.visibility = 'hidden';
    drzi = { l: p.l, c }; el('ls-drzi').dataset.na = '1';
  }
  function drziStani() { if (!drzi) return; map.removeLayer(drzi.l); if (drzi.c) drzi.c.style.visibility = ''; drzi = null; delete el('ls-drzi').dataset.na; }

  // ── Područja offline karata ──
  let podrucjaOn = false, podGrupa = null;
  const BOJE = ['#16a34a', '#1d4ed8', '#c2410c', '#7c3aed', '#0e7490', '#b45309'];
  function podrucja(on) {
    if (podGrupa) { map.removeLayer(podGrupa); podGrupa = null; }
    podrucjaOn = !!on; el('ls-podrucja')?.setAttribute('aria-pressed', String(podrucjaOn)); if (!podrucjaOn) return;
    podGrupa = L.layerGroup(); let n = 0;
    MapCatalog.localRows().forEach((r, i) => {
      const b = okvir(r.name); if (!b) return; n++;
      const boja = BOJE[i % BOJE.length];
      L.rectangle([[b[1], b[0]], [b[3], b[2]]], { color: boja, weight: 3, fillOpacity: .1, interactive: false, renderer: L.svg() }).addTo(podGrupa);
      L.marker([b[3], b[0]], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'ks-pod', html: '<b style="background:' + boja + '">' + esc(r.name) + '</b>', iconSize: null, iconAnchor: [0, 0] }) }).addTo(podGrupa);
    });
    podGrupa.addTo(map);
    if (!n) showToast(MapCatalog.localRows().length ? 'Ove karte nemaju upisano područje' : 'Nema offline karata');
  }
  function pokaziPodrucje(ime) {
    const b = okvir(ime); if (!b) { showToast('Karta nema upisano područje'); return; }
    podrucja(true); map.fitBounds([[b[1], b[0]], [b[3], b[2]]], { ...odmak(), animate: false });
  }
  // Razmak da ono što se pokazuje stane iznad prozora.
  function odmak() {
    if (!otvorena()) return { padding: [40, 40] };
    const m = map.getContainer().getBoundingClientRect(), s = el('layer-sheet').getBoundingClientRect();
    return g.innerWidth >= 1000 ? { paddingTopLeft: [40, 40], paddingBottomRight: [Math.max(40, m.right - s.left + 20), 40] } : { paddingTopLeft: [30, 100], paddingBottomRight: [60, Math.max(30, Math.min(m.height - 220, m.bottom - s.top + 16))] };
  }
  async function meniKarte(ime) {
    const sl = sqlMape().find(s => s.name === ime);
    const r = [['Prikaži dokle karta ide', () => pokaziPodrucje(ime)], ['Naziv, providnost i ostalo', () => { closeLayerSheet(); openLoadMapScreen(); _loadmapTab('maps'); }]];
    if (sl) r.push(['<span style="color:#f87171">Obriši kartu sa telefona</span>', async () => { await zadrzi(() => sqlmapConfirmDelete(sqlMape().indexOf(sl))); zapisi = null; ucitajZapise(); offTraka(); slicice(); }]);
    const i = await _dlgActions(esc(ime), r.map(x => ({ label: x[0] }))); if (r[i]) r[i][1]();
  }

  // ── Teren: jačina, klase i stanje za prikazano mjesto ──
  const jacine = () => { try { const o = JSON.parse(localStorage.getItem(JAC) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function jacina(id, v) { v = Math.max(10, Math.min(100, Number(v) || 100)); const o = jacine(); o[id] = v; try { localStorage.setItem(JAC, JSON.stringify(o)); } catch (e) {} _OVL[id].setOpacity(v / 100); }
  function klase() {
    [['slope', _DEM_NAGIB_KLASE], ['ekspo', _DEM_EKSPO_KLASE]].forEach(([id, l]) => {
      const e = el('ks-kl-' + id); if (e) e.innerHTML = l.map(([n, b], i) => '<button type="button" data-klasa="' + id + ':' + i + '" aria-pressed="' + !!_demFilter[id][i] + '"><i style="background:' + b + '"></i>' + esc(n.replace(' i više', ' +')) + '</button>').join('');
    });
    doc.querySelectorAll('#ls-pane-inst [data-jacina]').forEach(i => { i.value = Math.round((_OVL[i.dataset.jacina].options.opacity ?? 1) * 100); });
  }
  async function stanjeTerena() {
    const c = sredina(), n = 2 ** 12, r = c.lat * Math.PI / 180, x = Math.floor((c.lng + 180) / 360 * n), y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
    const jedna = async (z, i, j) => { const b = await _getTerrariumTile(z, i, j, { samoKes: true }).catch(() => null); if (b?.close) b.close(); return !!b; };
    const siroko = await jedna(12, x, y), fino = siroko && await jedna(14, Math.floor((c.lng + 180) / 360 * n * 4), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * 4));
    const h = el('inst-teren'); if (!h) return; h.dataset.stanje = fino ? 'ok' : 'nema';
    el('inst-teren-t').textContent = fino ? 'Teren ovdje radi bez interneta' : siroko ? 'Ovdje su sačuvane samo visine' : 'Teren ovdje traži internet';
    el('inst-teren-s').textContent = fino ? 'Provjereno za mjesto koje gledaš' : 'Za nagib i konture na terenu preuzmi teren dok imaš internet';
    h.querySelector('.inst-teren-btn').textContent = fino ? 'Dopuni' : 'Preuzmi';
  }

  // ── Otvaranje, tab, zatvaranje ──
  function tab(t) {
    const s = el('layer-sheet'); if (!s) return; s.dataset.tab = t; s.scrollTop = 0;
    if (t !== 'offline') podrucja(false);
    if (t === 'karte') offTraka();
    if (t === 'inst') { klase(); stanjeTerena(); }
    if (t === 'granice') { const p = el('ks-preuzmi'), ima = g.GithubLayers && ['boundaries', 'roads'].every(r => GithubLayers.layers(r).length); if (p && !ima) p.open = true; }
    if (t !== 'granice') g.GraniceTrazi?.clear?.();
    sync(); slicice();
  }
  function otvoreno() { doc.body.classList.add('ks-on'); if (!zapisi) ucitajZapise(); if (typeof _lsFillCardBadges === 'function') _lsFillCardBadges(); }
  function zatvoreno() { doc.body.classList.remove('ks-on'); drziStani(); podrucja(false); brPosla++; }
  function prebaci() { if (otvorena()) closeLayerSheet(); else _openLayerSheet(); }

  let odg = 0;
  const kasnije = () => { if (!otvorena()) return; clearTimeout(odg); odg = setTimeout(() => { if (!otvorena()) return; sync(); slicice(); const t = el('layer-sheet').dataset.tab; if (t === 'offline') MapCatalog.renderOffline(); if (t === 'inst') stanjeTerena(); }, 350); };
  try { map.on('moveend', kasnije); map.on('layeradd layerremove', () => { if (otvorena() && !drzi) { clearTimeout(sync.t); sync.t = setTimeout(sync, 60); } }); } catch (e) {}
  try { const j = jacine(); for (const id in TEREN) if (j[id]) _OVL[id].setOpacity(j[id] / 100); } catch (e) {}

  doc.addEventListener('click', e => {
    const t = e.target.closest ? e.target : null; if (!t || !otvorena()) return;
    if (t.closest('#tab-bar,#map-fav-btn,#oznake-btn,#action-bar')) { closeLayerSheet(); return; }
    const b = t.closest('[data-skloni],[data-klasa],[data-karta-meni]'); if (!b) return;
    if (b.dataset.skloni) skloni(b.dataset.skloni);
    else if (b.dataset.kartaMeni) meniKarte(b.dataset.kartaMeni);
    else { const [id, i] = b.dataset.klasa.split(':'); _demFilterSet(id, +i, !_demFilter[id][i]); _demLegendUpdate(); klase(); gotove.delete('s:' + id); slicice(); }
  }, true);
  doc.addEventListener('input', e => { const i = e.target.dataset?.jacina; if (i) jacina(i, e.target.value); });
  doc.addEventListener('pointerdown', e => { if (e.target.closest?.('#ls-drzi')) drziPocni(); });
  ['pointerup', 'pointercancel', 'blur'].forEach(v => g.addEventListener(v, drziStani));
  doc.addEventListener('keydown', e => { if (e.key === 'Escape' && otvorena() && !doc.querySelector('#dlg-overlay.show')) closeLayerSheet(); });

  g.KarteSekcija = { izaberi, otvoriLokalnu, tab, otvoreno, zatvoreno, prebaci, sync, slicice, podrucja, prebaciPodrucja: () => podrucja(!podrucjaOn), pokrivenost, geojson, odmak, otvorena, osvjezi: () => { zapisi = null; ucitajZapise(); } };
})(window);
