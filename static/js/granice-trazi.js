// Granice odjela — pronađi odjel po broju/nazivu u UČITANIM granicama.
// Radi potpuno offline: pretražuje poligone koji su već na telefonu (kmlLs),
// ne pita server. Poligoni nose broj odjela u nazivu ili u atributima
// (ExtendedData / tabela u opisu), pa se pretražuje oboje kroz _layerInfo.
'use strict';
(function (root) {
  const MAX = 12;
  let highlight = null, lastQuery = '';
  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  function leaves(k) {
    const out = [];
    const walk = g => g?.eachLayer?.(l => { if (l._kmlIsPolygon) out.push(l); else if (l.eachLayer) walk(l); });
    walk(k?.grp);
    return out;
  }
  // Atributi poligona kao [[ključ, vrijednost]] — prazno ako info nije dostupan.
  function attrs(l) {
    try { return typeof _layerInfo === 'function' ? _layerInfo(l).attrs : Object.entries(l._kmlExtData || {}); }
    catch (e) { return []; }
  }
  // Poligoni iz slojeva granica imaju prednost; ostali uvezeni poligoni se i
  // dalje pretražuju (vlastiti KML odjela nema GitHub ulogu).
  function candidates(samoGranice) {
    if (typeof kmlLs === 'undefined') return [];
    const isB = k => !!root.GithubLayers?.isBoundary?.(k) || /granic|odjel|boundary/i.test(String(k._origName || k.name || ''));
    // isB jednom po sloju: poziv po poligonu je bio kvadratan (1600 odsjeka = milioni koraka)
    return kmlLs.flatMap((k, i) => { if (!k?.grp) return []; const b = isB(k); return samoGranice && !b ? [] : leaves(k).map(l => ({ k, i, l, b })); });
  }
  // Rang: tačno poklapanje vrijednosti (npr. odjel "105") > početak > sadržano.
  // Broj se poredi i bez decimala ("105.000000" iz SHP-a je 105).
  function score(c, q) {
    const name = norm(c.l._kmlName), vals = attrs(c.l).map(([, v]) => norm(v).replace(/^(\d+)\.0+$/, '$1'));
    const all = [name, ...vals];
    if (all.includes(q)) return 3;
    if (all.some(v => v.startsWith(q))) return 2;
    const tokens = q.split(/\s+/).filter(Boolean), text = all.join(' ');
    return tokens.every(t => text.includes(t)) ? 1 : 0;
  }
  function search(query) {
    const q = norm(query);
    if (!q) return [];
    return candidates().map(c => ({ ...c, s: score(c, q) })).filter(c => c.s > 0)
      .sort((a, b) => b.s - a.s || (b.b - a.b) || String(a.l._kmlName || '').localeCompare(String(b.l._kmlName || ''), 'bs', { numeric: true }));
  }
  function ha(l) {
    try { return typeof turf !== 'undefined' ? turf.area(l.toGeoJSON()) / 10000 : NaN; } catch (e) { return NaN; }
  }
  function podaci(c) {
    const a = attrs(c.l), pick = re => (a.find(([k]) => re.test(k)) || [])[1];
    const od = pick(/^odjel/i);
    return { gj: pick(/^(gj|gospodarsk|gazdinsk.*jedin|g\.?j\.?)$/i) || '', odjel: od ? String(od).replace(/\.0+$/, '') : '', odsjek: String(pick(/^odsjek/i) || '') };
  }
  function dijelovi(c) { const p = podaci(c); return { gj: p.gj, odjel: p.odjel ? p.odjel + p.odsjek : '' }; }
  function label(c) {
    const d = dijelovi(c);
    return [d.gj, d.odjel ? 'odjel ' + d.odjel : ''].filter(Boolean).join(' · ');
  }
  // Cijeli odjel po tačnom broju i GJ (svi njegovi odsjeci); null kad ga nema ili kad je u više GJ, a GJ nije zadana.
  function odjel(broj, gj) {
    const q = norm(broj).replace(/\.0+$/, ''), g = norm(gj).replace(/^g\.?\s*j\.?\s*/, '');
    const nadjeni = [];
    for (const c of candidates(true)) {
      const a = attrs(c.l), pick = re => (a.find(([k]) => re.test(k)) || [])[1];
      const od = pick(/^(odjel|broj_?odj|oznakaodj)/i);
      if (norm(od ?? c.l._kmlName).replace(/^(odjel|odj)\.?\s*/, '').replace(/\.0+$/, '') !== q) continue;
      nadjeni.push({ l: c.l, gj: norm(dijelovi(c).gj).replace(/^g\.?\s*j\.?\s*/, '') });
    }
    const isti = x => x === g || (g.length > 3 && x.length > 3 && (x.includes(g) || g.includes(x)));
    let l = nadjeni;
    if (g && l.some(x => x.gj)) l = l.filter(x => isti(x.gj));
    else if (new Set(l.map(x => x.gj)).size > 1) return null;
    if (!l.length) return null;
    const bounds = L.latLngBounds([]); l.forEach(x => bounds.extend(x.l.getBounds()));
    // Bez GJ u podacima: isti broj razbacan po kilometrima su različiti odjeli
    if (!l.some(x => x.gj) && bounds.getNorth() - bounds.getSouth() > .05) return null;
    let ring = null, dijeloviPrstena = null;
    try {
      let u = l[0].l.toGeoJSON();
      for (let i = 1; i < l.length && i < 60; i++) u = turf.union(u, l[i].l.toGeoJSON()) || u;
      const p = u.geometry.type === 'Polygon' ? [u.geometry.coordinates] : u.geometry.coordinates;
      if (l.length <= 60) ring = p.map(x => x[0]).sort((a, b) => b.length - a.length)[0].map(([lo, la]) => [la, lo]);
      if (l.length <= 60) dijeloviPrstena = p.map(x => x[0].map(([lo, la]) => [la, lo]));
      if (p.length > 1) ring = null;   // odjel iz više odvojenih dijelova nema jedan obris
    } catch (e) {}
    return { name: String(broj), bounds, ring, dijelovi: dijeloviPrstena };
  }
  // Isti broj postoji u više GJ: uzmi onaj na kojem leži većina zadanih tačaka (vlake na listu).
  function odjelNa(broj, tacke) {
    const q = norm(broj), glas = new Map(), sve = [];
    for (const c of candidates(true)) {
      const a = attrs(c.l), od = (a.find(([k]) => /^(odjel|broj_?odj|oznakaodj)/i.test(k)) || [])[1];
      if (norm(od ?? c.l._kmlName).replace(/^(odjel|odj)\.?\s*/, '').replace(/\.0+$/, '') !== q) continue;
      try { sve.push({ gj: dijelovi(c).gj, b: c.l.getBounds(), g: c.l.toGeoJSON() }); } catch (e) {}
    }
    for (const [la, lo] of tacke) for (const x of sve) {
      try { if (x.b.contains([la, lo]) && turf.booleanPointInPolygon([lo, la], x.g)) { glas.set(x.gj, (glas.get(x.gj) || 0) + 1); break; } } catch (e) {}
    }
    const naj = [...glas].sort((a, b) => b[1] - a[1])[0];
    return naj ? odjel(broj, naj[0]) : null;
  }
  function render() {
    const el = document.getElementById('granice-trazi-rez');
    if (!el) return;
    const input = document.getElementById('granice-trazi');
    const q = input ? input.value : lastQuery;
    lastQuery = q;
    if (!norm(q)) { el.innerHTML = ''; return; }
    // Granice se ne parsiraju pri pokretanju (glavni.js _kmlLijenoUcitaj) — učitaj ih pa pretraži ponovo.
    if (typeof kmlLs !== 'undefined' && typeof _kmlLijenoUcitajSve === 'function' && kmlLs.some(k => k && k._lijeno)) {
      el.innerHTML = '<p class="gt-empty">Učitavam granice…</p>';
      if (!render._ucitava) { render._ucitava = true; _kmlLijenoUcitajSve().finally(() => { render._ucitava = false; render(); }); }
      return;
    }
    const all = search(q), esc = typeof _escHtml === 'function' ? _escHtml : String;
    if (!candidates().length) { el.innerHTML = '<p class="gt-empty">Nema učitanih granica. Preuzmi granice ispod ili dodaj vlastiti KML.</p>'; return; }
    if (!all.length) { el.innerHTML = '<p class="gt-empty">Nema odjela za „' + esc(q) + '“.</p>'; return; }
    el.innerHTML = all.slice(0, MAX).map((c, n) => {
      const h = ha(c.l), sub = [label(c), Number.isFinite(h) ? h.toFixed(h < 10 ? 2 : 1).replace('.', ',') + ' ha' : '', c.k.name].filter(Boolean);
      return '<div class="gt-red" role="listitem"><button type="button" class="gt-row" data-n="' + n + '" onclick="GraniceTrazi.open(' + n + ')"><b>' + esc(c.l._kmlName || 'Poligon bez naziva') + '</b><small>' + esc(sub.join(' · ')) + '</small><span aria-hidden="true">›</span></button><button type="button" class="gt-vodi" onclick="GraniceTrazi.vodi(' + n + ')">Vodi me</button></div>';
    }).join('') + (all.length > MAX ? '<p class="gt-empty">Još ' + (all.length - MAX) + ' — suzi pretragu.</p>' : '');
    render._last = all;
  }
  // Slušalac zatvaranja popupa se veže za JEDAN rezultat i skida se u clear():
  // otvaranje drugog rezultata zatvara prethodni popup, pa bi stari slušalac
  // (map.once) odmah obrisao žuti obrub NOVOG rezultata.
  let onClose = null;
  function clear() {
    if (onClose) { try { map.off('popupclose', onClose); } catch (e) {} onClose = null; }
    if (highlight) { try { map.removeLayer(highlight); } catch (e) {} highlight = null; }
  }
  // Odjel se istakne žutim obrubom i kad je sam sloj sakriven ili u režimu
  // "Samo za poligon" — inače bi klik na rezultat pomjerio kartu na prazno.
  function open(n) {
    const c = (render._last || [])[n];
    if (!c || typeof map === 'undefined') return;
    clear();
    try {
      highlight = L.geoJSON(c.l.toGeoJSON(), { interactive: false, style: { color: '#facc15', weight: 4, opacity: 1, fill: true, fillColor: '#facc15', fillOpacity: 0.12, dashArray: '' } }).addTo(map);
    } catch (e) { highlight = null; }
    // U prozoru Karte rezultat ostaje: odjel se pokaže iznad prozora, a uz njega je Vodi me.
    const uProzoru = !!root.KarteSekcija?.otvorena();
    root.document?.querySelectorAll('.gt-red').forEach((e, i) => e.classList.toggle('izabran', i === n));
    root.document?.getElementById('granice-trazi')?.blur();
    if (typeof switchTab === 'function' && typeof _activeTab !== 'undefined' && _activeTab !== 'karta') switchTab('karta');
    const b = c.l.getBounds?.();
    if (b && b.isValid()) {
      map.fitBounds(b, { ...(uProzoru ? root.KarteSekcija.odmak() : { padding: [40, 40] }), maxZoom: 17, animate: false });
      if (!uProzoru && typeof _kmlOpenPopup === 'function') _kmlOpenPopup(c.l, b.getCenter());
    }
    const mine = highlight;
    onClose = () => setTimeout(() => { if (highlight === mine) clear(); }, 0);
    map.on('popupclose', onClose);
  }
  function vodi(n) {
    const c = (render._last || [])[n]; if (!c) return;
    let g = c.l.getLatLngs(); while (Array.isArray(g[0])) g = g[0];
    const t = VodiMe.unutra(g.map(p => [p.lat, p.lng])) || (p => ({ la: p.lat, lo: p.lng }))(c.l.getBounds().getCenter());
    clear(); closeLayerSheet(); _vodiDo(t.la, t.lo, label(c) || c.l._kmlName || 'Odjel');
  }
  // Poligon na dodirnutom mjestu; najmanji pobjeđuje (odsjek/odjel ispred cijele GJ).
  function na(la, lo, samoGranice) {
    let naj = null, najP = Infinity;
    for (const c of candidates(samoGranice)) {
      try {
        const b = c.l.getBounds(); if (!b.contains([la, lo])) continue;
        const p = (b.getNorth() - b.getSouth()) * (b.getEast() - b.getWest());
        if (p < najP && turf.booleanPointInPolygon([lo, la], c.l.toGeoJSON())) { naj = c; najP = p; }
      } catch (e) {}
    }
    return naj;
  }
  root.GraniceTrazi = { search, odjel, odjelNa, na, podaci, render, open, vodi, clear, score, label };
})(typeof window !== 'undefined' ? window : globalThis);
