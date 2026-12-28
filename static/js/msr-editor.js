// Editor sačuvanog mjerenja (Izmjeri → Uredi). Dodir na kartu ovdje ne dodaje tačke:
// tačke se vuku, ubacuju na sredini stranice i brišu; na kraj se dodaje samo uz ＋.
// Prsten 0 je linija/obris (_msrPts), prstenovi 1+ su rupe u površini.
const MsrEditor = (() => {
  const SREDINA_PX = 56, RAZMAK_PX = 30, ISTORIJA_MAX = 60;
  let on = false, sloj = null, original = null, istorija = [], izbor = null, dodaje = false;

  const zapis = () => _msrZapis();
  const mod = () => zapis()?.mode || 'dist';
  const prstenovi = () => [_msrPts, ...(mod() === 'area' ? zapis()?.rupe || [] : [])];
  const najmanje = () => (mod() === 'area' ? 3 : 2);
  const kopija = a => a.map(p => ({ ...p }));
  const snimak = () => ({ pts: kopija(_msrPts), rupe: (zapis()?.rupe || []).map(kopija) });

  function zapamti() {
    istorija.push(snimak());
    if (istorija.length > ISTORIJA_MAX) istorija.shift();
  }

  function spremi() {
    const m = zapis(); if (!m) return;
    m.pts = _msrPts.slice();
    _msrRegSave();
    _msrRedraw();
    _msrUpdPanel();
  }

  function postavi(rupe) {
    const m = zapis(); if (!m) return;
    if (rupe.length) m.rupe = rupe; else delete m.rupe;
  }

  async function visina(t) {
    const elev = await _msrFetchElev(t.lat, t.lng);
    t.elev = elev;
    if (on && _msrPts.includes(t)) { spremi(); crtaj(); }
  }

  function mjesto(ll) {
    const q = _msrVeziOn() ? _msrVeziNadji(ll) : null;
    if (q) _msrVeziTrag(q);
    return { lat: q ? q.lat : ll.lat, lng: q ? q.lng : ll.lng, elev: null };
  }

  function stavi(r, i, ll) {
    const t = mjesto(ll);
    prstenovi()[r][i] = t;
    return t;
  }

  function ikona(klasa, mjera) {
    return L.divIcon({ className: 'msre ' + klasa, html: '<i></i>', iconSize: [mjera, mjera], iconAnchor: [mjera / 2, mjera / 2] });
  }

  function marker(ll, klasa, mjera, vrh) {
    return L.marker(ll, { draggable: true, icon: ikona(klasa, mjera), zIndexOffset: vrh, keyboard: false }).addTo(sloj);
  }

  function rucka(r, i) {
    const p = prstenovi()[r][i], izabrana = izbor && izbor.r === r && izbor.i === i;
    const mk = marker([p.lat, p.lng], 'msre-t' + (izabrana ? ' on' : ''), 44, izabrana ? 1100 : 900);
    mk.on('click', () => { izbor = izabrana ? null : { r, i }; crtaj(); });
    mk.on('dragstart', () => { zapamti(); izbor = { r, i }; });
    mk.on('drag', e => { const ll = e.target.getLatLng(); prstenovi()[r][i] = { lat: ll.lat, lng: ll.lng, elev: null }; _msrRedraw(); _msrUpdPanel(); });
    mk.on('dragend', e => { const t = stavi(r, i, e.target.getLatLng()); spremi(); crtaj(); visina(t); });
  }

  function sredina(r, i, a, b) {
    const mk = marker([(a.lat + b.lat) / 2, (a.lng + b.lng) / 2], 'msre-m', 36, 800);
    const ubaci = () => { zapamti(); prstenovi()[r].splice(i + 1, 0, { lat: 0, lng: 0, elev: null }); izbor = { r, i: i + 1 }; };
    const gotovo = ll => { const t = stavi(r, i + 1, ll); spremi(); crtaj(); visina(t); };
    mk.on('click', () => { ubaci(); gotovo(mk.getLatLng()); });
    mk.on('dragstart', ubaci);
    mk.on('drag', e => { const ll = e.target.getLatLng(); prstenovi()[r][i + 1] = { lat: ll.lat, lng: ll.lng, elev: null }; _msrRedraw(); _msrUpdPanel(); });
    mk.on('dragend', e => gotovo(e.target.getLatLng()));
  }

  // Ručke samo u prikazu i dovoljno razmaknute (linija iz „Crtaj“ ima stotine tačaka); zumom se pojave ostale.
  function crtaj() {
    if (!on) return;
    sloj.clearLayers();
    const okvir = map.getBounds().pad(0.1), nagib = mod() === 'nagib';
    prstenovi().forEach((ring, r) => {
      const n = ring.length, zatvoren = r > 0 || (mod() === 'area' && n >= 3);
      const px = ring.map(p => map.latLngToContainerPoint([p.lat, p.lng]));
      const uzete = [];
      ring.forEach((p, i) => {
        const kraj = !zatvoren && (i === 0 || i === n - 1), izabrana = izbor && izbor.r === r && izbor.i === i;
        if (!kraj && !izabrana && (!okvir.contains([p.lat, p.lng]) || uzete.some(q => q.distanceTo(px[i]) < RAZMAK_PX))) return;
        uzete.push(px[i]);
        rucka(r, i);
      });
      if (nagib) return;
      for (let i = 0; i < (zatvoren ? n : n - 1); i++) {
        const k = (i + 1) % n;
        if (px[i].distanceTo(px[k]) >= SREDINA_PX && okvir.contains([(ring[i].lat + ring[k].lat) / 2, (ring[i].lng + ring[k].lng) / 2])) sredina(r, i, ring[i], ring[k]);
      }
    });
    alati();
  }

  function mozeBrisati() {
    if (!izbor || mod() === 'nagib') return false;
    return izbor.r > 0 || _msrPts.length > najmanje();
  }

  function alati() {
    const el = id => document.getElementById(id);
    if (el('mqm-undo')) el('mqm-undo').disabled = !istorija.length;
    if (el('mqm-brisi-tacku')) { el('mqm-brisi-tacku').disabled = !mozeBrisati(); el('mqm-brisi-tacku').hidden = mod() === 'nagib'; }
    if (el('mqm-dodaj')) { el('mqm-dodaj').hidden = mod() === 'nagib'; el('mqm-dodaj').setAttribute('aria-pressed', String(dodaje)); }
  }

  function obrisi() {
    if (!mozeBrisati()) return;
    zapamti();
    const { r, i } = izbor;
    izbor = null;
    if (r === 0) _msrPts.splice(i, 1);
    else {
      const rupe = zapis().rupe;
      rupe[r - 1].splice(i, 1);
      if (rupe[r - 1].length < 3) { rupe.splice(r - 1, 1); showToast('Rupa uklonjena'); }
      postavi(rupe);
    }
    spremi();
    crtaj();
  }

  function ponisti() {
    const s = istorija.pop(); if (!s) return;
    _msrPts = s.pts;
    postavi(s.rupe);
    izbor = null;
    spremi();
    crtaj();
  }

  function dodavanje(da) {
    dodaje = da === undefined ? !dodaje : !!da;
    izbor = null;
    _msrVeziSidro = null;
    crtaj();
    if (dodaje) showToast('Dodir na kartu dodaje tačku na kraj');
  }

  async function klik(e) {
    if (dodaje) {
      zapamti();
      const cekaj = _msrAddPoint(e.latlng);
      crtaj();
      await cekaj;
      crtaj();
    } else if (izbor) { izbor = null; crtaj(); }
  }

  function tipka(e) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); obrisi(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); ponisti(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (dodaje) dodavanje(false); else { izbor = null; crtaj(); } }
  }

  // nova: false pri povratku iz crtanja rupe — historija i original ostaju od ulaska u uređivanje.
  function pocni(nova = true) {
    const m = zapis(); if (!m) return;
    if (nova || !original || original.id !== m.id) { original = JSON.parse(JSON.stringify(m)); istorija = []; }
    izbor = null;
    dodaje = false;
    on = true;
    _msrOn = true; // ostali slušaoci karte (vlake, KML, druga mjerenja) miruju
    if (!sloj) sloj = L.layerGroup();
    sloj.addTo(map);
    map.on('click', klik);
    map.on('zoomend moveend', crtaj);
    document.addEventListener('keydown', tipka);
    document.body.classList.add('msr-uredi');
    const pre = document.querySelector('.mqm-pre'); if (pre) pre.textContent = 'Odustani';
    _msrRedraw();
    crtaj();
  }

  function kraj() {
    if (!on) return;
    on = false;
    map.off('click', klik);
    map.off('zoomend moveend', crtaj);
    document.removeEventListener('keydown', tipka);
    document.body.classList.remove('msr-uredi');
    const pre = document.querySelector('.mqm-pre'); if (pre) pre.textContent = 'Preskoči';
    sloj.clearLayers();
    map.removeLayer(sloj);
  }

  // Vraća mjerenje na stanje s ulaska u uređivanje (tačke, rupe, izgled).
  function odustani() {
    const i = original ? _msrRegistry.findIndex(x => x.id === original.id) : -1;
    if (on && i >= 0) {
      _msrRegistry[i] = original;
      _msrPts = kopija(original.pts);
      _msrColor = original.color || '#fcd34d';
      _msrRegSave();
    }
    original = null;
  }

  return { pocni, kraj, odustani, ponisti, obrisi, dodavanje, aktivan: () => on };
})();
