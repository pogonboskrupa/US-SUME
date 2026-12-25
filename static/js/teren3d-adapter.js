'use strict';
// Adapteri između 3D pregleda terena (static/js/teren3d.js, vlastiti WebGL) i ove aplikacije.
// teren3d.js traži globale USFSlika (pločice podloge), USFTacke (tačke/fotografije) i _izvozFajl; ovdje se grade
// iz postojećih izvora (_sqlLayers + slojevi na karti, _tacke, _locFotos, AndroidShare) — bez ijednog novog mrežnog puta.
// Visine dolaze iz _getTerrariumTile (isti keš kao N.V./Nagib/Konture), pa radi offline čim je teren preuzet.
(function (root) {
  // ── Podloga: slojevi pločica koji su TRENUTNO na karti (offline .sqlitedb/MBTiles, online) ──
  function slojeviPodloge() {
    if (typeof map === 'undefined' || !root.L) return [];
    const out = [];
    map.eachLayer(l => {
      if (!(l instanceof L.GridLayer) || !l._map || l.options.opacity === 0 || typeof l.createTile !== 'function') return;
      const pane = map.getPane(l.options.pane || 'tilePane'); if (pane && getComputedStyle(pane).display === 'none') return;
      out.push({ l, z: Number((pane && getComputedStyle(pane).zIndex) || 0) * 1000 + (Number(l.options.zIndex) || 0) });
    });
    return out.sort((a, b) => a.z - b.z).map(x => x.l);
  }
  function imeSloja(l) {
    const rec = typeof _sqlLayers !== 'undefined' ? _sqlLayers.find(x => x.layer === l) : null;
    if (rec) return String(rec.name).replace(/\.(sqlitedb|mbtiles)$/i, '');
    const a = String(l.options.attribution || '').replace(/<[^>]+>/g, '').replace(/&copy;|©/g, '©').trim();
    return a ? a.slice(0, 60) : '';
  }
  // Jedna pločica sloja na zumu z: isti put kao ekran (keš, nativni most, sql.js). null = nema/isteklo.
  // Offline karte (_sqlLayers) se čitaju DIREKTNO (nativni most / radnik), mimo Leafletovog rasporeda: layer.createTile
  // pločicu koju sloj ne vodi u svojoj mreži (_tiles) odbacuje kao napuštenu (_sqlTilePrio → null), pa je tekstura ostajala prazna.
  async function plocicaOffline(rec, x, y, z) {
    const name = rec.name;
    let blob = null;
    try {
      const nUrl = (root.NativeOfflineMaps && NativeOfflineMaps.tileUrl) ? NativeOfflineMaps.tileUrl(name) : null;
      if (nUrl) {
        const r = await fetch(nUrl + '/' + z + '/' + x + '/' + y);
        if (r.ok) blob = await r.blob();
      } else if (typeof _wTileScheduleCall === 'function') {
        const r = await _wTileScheduleCall({ type: 'tile', name, z, x, y }, () => 0);
        if (r && r.data) blob = new Blob([r.data], { type: typeof _tileMime === 'function' ? _tileMime(r.data) : 'image/png' });
      }
    } catch (e) { blob = null; }
    if (!blob || !blob.size) return null;
    try { if (typeof createImageBitmap === 'function') return await createImageBitmap(blob); } catch (e) {}
    return new Promise(res => {
      const u = URL.createObjectURL(blob), im = new Image();
      im.onload = () => res(im); im.onerror = () => { URL.revokeObjectURL(u); res(null); }; im.src = u;
    });
  }
  function plocica(l, x, y, z) {
    const rec = typeof _sqlLayers !== 'undefined' ? _sqlLayers.find(r => r.layer === l) : null;
    if (rec) return plocicaOffline(rec, x, y, z);
    return new Promise(res => {
      let gotovo = false; const kraj = el => { if (!gotovo) { gotovo = true; clearTimeout(t); res(el); } };
      const t = setTimeout(() => kraj(null), 9000);
      try {
        const coords = L.point(x, y); coords.z = z;
        const stari = l._tileZoom; l._tileZoom = z; // TileLayer.getTileUrl čita zoom iz _tileZoom
        let el;
        try { el = l.createTile(coords, (err, tile) => { const e2 = tile || el; if (!e2) return kraj(null); if (e2.tagName === 'IMG' && !e2.complete) { e2.onload = () => kraj(e2); e2.onerror = () => kraj(null); } else kraj(err ? null : e2); }); }
        finally { l._tileZoom = stari; }
        if (el && l.createTile.length < 2) kraj(el); // sinhroni createTile (canvas) ne zove done
        if (el && el.tagName === 'IMG' && !el.crossOrigin && el.src && /^https?:/.test(el.src) && !el.src.startsWith(location.origin)) {
          el.crossOrigin = 'anonymous'; const src = el.src; el.src = ''; el.src = src; // inače bi zaprljao canvas
        }
      } catch (e) { kraj(null); }
    });
  }
  root.USFSlika = { plocica, slojeviPodloge, imeSloja };

  // ── Tačke i fotografije ──
  const KATEGORIJE = [
    { k: 'tacka', ik: '📍', boja: '#facc15', t: 'Tačka' },
    { k: 'foto', ik: '📷', boja: '#38bdf8', t: 'Fotografija' }
  ];
  function citajTacke() {
    const out = [];
    try { (typeof _tacke !== 'undefined' ? _tacke : []).forEach(t => { if (t && Number.isFinite(t.la) && Number.isFinite(t.lo)) out.push({ id: 't' + t.ts, la: t.la, lo: t.lo, kat: 'tacka', naziv: t.nm || 'Tačka', datum: t.ts, foto: [], opis: '' }); }); } catch (e) {}
    try { (typeof _locFotos !== 'undefined' ? _locFotos : []).forEach(f => { if (f && Number.isFinite(f.la) && Number.isFinite(f.lo)) out.push({ id: 'f' + f.ts, la: f.la, lo: f.lo, kat: 'foto', naziv: f.opis ? String(f.opis).slice(0, 40) : 'Fotografija', datum: f.ts, foto: [f.ts], opis: f.opis || '' }); }); } catch (e) {}
    return out;
  }
  async function fotoUrl(ts, puna) {
    try {
      const f = (typeof _locFotos !== 'undefined' ? _locFotos : []).find(x => String(x.ts) === String(ts));
      if (!f) return null;
      if (!puna) return f.thumb || f.full || null;
      if (f.full) return f.full;
      if (typeof _kmlcGet === 'function') { const full = await _kmlcGet('fotofull:' + f.ts); if (full) return full; }
      return f.thumb || null;
    } catch (e) { return null; }
  }
  root.USFTacke = { KATEGORIJE, citaj: citajTacke, fotoUrl };

  // ── Tragovi (snimljeni + trag koji se snima) i moja pozicija ──
  const TRAG_MAX_TACAKA = 400, TRAG_MAX = 25;
  function proredi(pts, maks) {
    const r = pts.filter(q => Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [q[0], q[1]]);
    if (r.length <= maks) return r;
    const k = (r.length - 1) / (maks - 1), o = []; for (let i = 0; i < maks; i++) o.push(r[Math.round(i * k)]); return o;
  }
  // linije za 3D: vidljivi snimljeni tragovi koji zalaze u obuhvat bb + živi trag; max TRAG_MAX, svaki ≤ TRAG_MAX_TACAKA tačaka
  function linijeTragova(bb) {
    const out = [], u = q => q[0] >= bb.s && q[0] <= bb.n && q[1] >= bb.w && q[1] <= bb.e;
    try {
      (typeof _tragRegistry !== 'undefined' ? _tragRegistry : []).forEach(t => {
        if (out.length >= TRAG_MAX || !t || t.visible === false || !Array.isArray(t.pts) || t.pts.length < 2) return;
        const pts = t.pts.map(q => [q[0], q[1]]);
        if (!pts.some(u)) return;
        out.push({ pts: proredi(pts, TRAG_MAX_TACAKA), boja: /^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : '#38bdf8', sir: 3, grupa: 'tragovi', fiksna: true });
      });
      if (typeof _tragOn !== 'undefined' && _tragOn && Array.isArray(_tragPts) && _tragPts.length >= 2 && _tragPts.some(u))
        out.push({ pts: proredi(_tragPts, TRAG_MAX_TACAKA), boja: '#ef4444', sir: 4, grupa: 'tragovi', fiksna: true });
    } catch (e) {}
    return out;
  }
  root.USFTragovi = { linije: linijeTragova, proredi };
  // trenutna GPS pozicija i smjer telefona (kompas) — samo čita, ne pokreće GPS
  root.USFGps = { polozaj() {
    const p = typeof lastP !== 'undefined' ? lastP : null;
    if (!p || !Number.isFinite(p.la) || !Number.isFinite(p.lo)) return null;
    const k = typeof _compassHeading !== 'undefined' && Number.isFinite(_compassHeading) ? _compassHeading : null;
    return { la: p.la, lo: p.lo, ac: p.ac, kurs: k };
  } };

  // ── Izvoz fajla (slika 3D prikaza) ──
  if (typeof root._izvozFajl !== 'function') {
    root._izvozFajl = async function (ime, blob, mime, naslov) {
      try {
        if (typeof AndroidShare !== 'undefined' && AndroidShare.shareFile) {
          const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; const K = 0x8000;
          for (let i = 0; i < buf.length; i += K) s += String.fromCharCode.apply(null, buf.subarray(i, i + K));
          AndroidShare.shareFile(ime, 'data:' + mime + ';base64,' + btoa(s), naslov || ime, naslov || ime); return;
        }
        const file = new File([blob], ime, { type: mime });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: naslov || ime }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
        const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = ime; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 4000);
      } catch (e) { if (typeof showToast === 'function') showToast('⚠ Izvoz nije uspio: ' + e.message); }
    };
  }

  // ── Ulazne tačke ──
  const MAX_HA = 2500;
  const prstenIzPts = pts => { const r = (pts || []).map(q => [q.la, q.lo]); if (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1])) r.push(r[0]); return r; };
  const hektara = ring => { try { return turf.area(turf.polygon([ring.map(([la, lo]) => [lo, la])])) / 1e4; } catch (e) { return 0; } };
  const fmtHa = ha => ha ? ' · ' + (ha < 100 ? ha.toFixed(1) : Math.round(ha)).toString().replace('.', ',') + ' ha' : '';
  function dostupno() {
    if (root.USFTeren3D && root.USFTeren3D.otvori) return true;
    if (typeof showToast === 'function') showToast('⚠ 3D teren nije dostupan');
    return false;
  }
  // GeoJSON Polygon/MultiPolygon ([lon,lat]) → prvi prsten + ostali kao dodatni poligoni
  function prstenoviIzGeometrije(g) {
    if (!g) return [];
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.map(p => p[0].map(([lo, la]) => [la, lo])).filter(r => r.length >= 4);
  }
  function otvoriPoligon(ring, naziv, opc) {
    if (!dostupno()) return;
    const dod = (opc && opc.dodatni) || [];
    const ha = hektara(ring) + dod.reduce((z, r) => z + hektara(r), 0);
    if (ha > MAX_HA && typeof showToast === 'function') showToast('ℹ Područje je veliko (' + Math.round(ha) + ' ha) — 3D će biti grublji');
    root.USFTeren3D.otvori(ring, naziv + fmtHa(ha), opc);
  }
  // Izvještaj odjela: granica koju je korisnik izabrao/nacrtao
  function izvjestaj() {
    const st = root.DepartmentReport && root.DepartmentReport.snapshot ? root.DepartmentReport.snapshot().state : null;
    const r = prstenoviIzGeometrije(st && st.geometry);
    if (!r.length) { if (typeof showToast === 'function') showToast('Prvo izaberi ili nacrtaj granicu odjela'); return; }
    otvoriPoligon(r[0], (st && st.name) || 'Odjel', r.length > 1 ? { dodatni: r.slice(1) } : undefined);
  }
  // Studio vlaka: sve vlake odjela kao linije na terenu, lageri kao oznake
  function vlakeStudio() {
    if (!dostupno()) return;
    const pid = typeof _vsdPid !== 'undefined' ? _vsdPid : null;
    const arr = typeof vlake !== 'undefined' ? vlake : [];
    const odabrane = arr.filter(v => (v.projektId || null) === (pid || null) && v.pts && v.pts.length >= 2);
    if (!odabrane.length) { if (typeof showToast === 'function') showToast('Odjel još nema vlaka za prikaz'); return; }
    let s = 90, n = -90, w = 180, e = -180;
    odabrane.forEach(v => v.pts.forEach(p => { s = Math.min(s, p.la); n = Math.max(n, p.la); w = Math.min(w, p.lo); e = Math.max(e, p.lo); }));
    const ring = [[s, w], [s, e], [n, e], [n, w], [s, w]];
    const linije = odabrane.map(v => ({ pts: v.pts.map(p => [p.la, p.lo]), boja: /^#[0-9a-f]{6}$/i.test(v.color || '') ? v.color : '#fb923c', sirina: v.kr > 0 ? 1 : 1.6 }));
    const tacke = [];
    odabrane.forEach(v => {
      if (!v.lager || (v.kr > 0 && !v.naPutu)) return;
      const q = (v.lagerPt && !v.lagerPt.a ? v.lagerPt : null) || (v.naPutu && v.kr > 0 ? v.pts[v.pts.length - 1] : v.pts[0]);
      if (q) tacke.push({ la: q.la, lo: q.lo, oz: String(v.lager), boja: '#f59e0b', opis: v.nm });
      if (!(v.kr > 0) && v.lagerPt && v.lagerPt.l2) { const z = v.pts[v.pts.length - 1]; tacke.push({ la: z.la, lo: z.lo, oz: String(v.lagerPt.l2), boja: '#f59e0b', opis: v.nm }); }
    });
    const duz = odabrane.reduce((z, v) => z + (typeof calcL === 'function' ? calcL(v.pts) : 0), 0);
    root.USFTeren3D.otvori(ring, 'Vlake u odjelu' + (duz ? ' · ' + Math.round(duz) + ' m' : ''), { bezPoligona: true, linije, tacke, prelet: null });
  }
  // Pogled karte (ono što se trenutno vidi)
  function pogledKarte() {
    if (!dostupno() || typeof map === 'undefined') return;
    const b = map.getBounds(), s = b.getSouth(), n = b.getNorth(), w = b.getWest(), e = b.getEast();
    const dy = (n - s) * 0.05, dx = (e - w) * 0.05;
    otvoriPoligon([[s + dy, w + dx], [s + dy, e - dx], [n - dy, e - dx], [n - dy, w + dx], [s + dy, w + dx]], 'Pogled karte');
  }
  // Oko moje pozicije (500 m)
  function okoMene() {
    if (!dostupno()) return;
    const p = typeof lastP !== 'undefined' ? lastP : null;
    if (!p) { if (typeof showToast === 'function') showToast('⚠ GPS nema položaj — uključi „Moja lokacija” ili koristi pogled karte'); return; }
    const d = 500, dy = d / 111320, dx = d / (111320 * Math.cos(p.la * Math.PI / 180));
    otvoriPoligon([[p.la - dy, p.lo - dx], [p.la - dy, p.lo + dx], [p.la + dy, p.lo + dx], [p.la + dy, p.lo - dx], [p.la - dy, p.lo - dx]], 'Oko mene');
  }
  // ── Izbor: šta prikazati u 3D (prvi ekran poslije dodira na „3D teren”) ──
  function izborZatvori() { const e = document.getElementById('t3-izbor'); if (e) e.remove(); }
  function izbor() {
    if (!dostupno()) return;
    izborZatvori();
    const bg = document.createElement('div'); bg.id = 't3-izbor';
    bg.innerHTML = '<div class="t3-iz-list" role="dialog" aria-label="3D teren"><div class="t3-iz-hdr"><b>🏔 3D teren</b><button type="button" class="t3-iz-x" aria-label="Zatvori">✕</button></div>'
      + '<button type="button" class="t3-iz-b" data-a="crtaj"><span>✏</span><b>Nacrtaj poligon</b><i>Dodirom na karti označi područje</i></button>'
      + '<button type="button" class="t3-iz-b" data-a="pogled"><span>🗺</span><b>Pregled sa karte</b><i>Ono što se sada vidi na karti</i></button>'
      + '<button type="button" class="t3-iz-b" data-a="oko"><span>📍</span><b>Oko mene 1 km × 1 km</b><i>Prema tvojoj GPS poziciji</i></button></div>';
    bg.onclick = e => {
      if (e.target === bg || e.target.closest('.t3-iz-x')) { izborZatvori(); return; }
      const b = e.target.closest('.t3-iz-b'); if (!b) return;
      izborZatvori();
      if (b.dataset.a === 'crtaj') nacrtaj(); else if (b.dataset.a === 'pogled') pogledKarte(); else okoMene();
    };
    document.body.appendChild(bg);
  }
  // Crtanje poligona dodirom na karti: tačke, Poništi, Završi (≥ 3 tačke) → 3D
  let _crtaj = null;
  function nacrtajKraj() {
    if (!_crtaj) return;
    try { map.getContainer().removeEventListener('click', _crtaj.h, true); } catch (e) {}
    try { if (_crtaj.sloj) map.removeLayer(_crtaj.sloj); } catch (e) {}
    try { map.getContainer().classList.remove('t3-crta'); } catch (e) {}
    if (_crtaj.bar) _crtaj.bar.remove();
    _crtaj = null;
  }
  function nacrtaj() {
    if (typeof map === 'undefined' || !root.L) return;
    nacrtajKraj();
    const st = { pts: [], sloj: L.polygon([], { color: '#facc15', weight: 3, fillOpacity: 0.2, interactive: false }).addTo(map), bar: null, h: null };
    const bar = document.createElement('div'); bar.id = 't3-crtaj-bar';
    bar.innerHTML = '<span id="t3-crtaj-t"></span><button type="button" data-a="nazad">↩ Poništi</button><button type="button" data-a="kraj" class="gl">✓ Završi</button><button type="button" data-a="odustani">✕</button>';
    const osvjezi = () => { st.sloj.setLatLngs(st.pts); const n = st.pts.length; bar.querySelector('#t3-crtaj-t').textContent = n < 3 ? 'Dodirni kartu: tačka ' + (n + 1) + (n ? ' (min. 3)' : '') : n + ' tačaka — dodaj još ili Završi'; bar.querySelector('[data-a=kraj]').disabled = n < 3; };
    st.h = e => {
      if (bar.contains(e.target)) return;
      e.stopPropagation(); e.preventDefault();
      st.pts.push(map.mouseEventToLatLng(e)); osvjezi();
    };
    bar.onclick = e => {
      const a = e.target.closest('button'); if (!a) return;
      if (a.dataset.a === 'nazad') { st.pts.pop(); osvjezi(); }
      else if (a.dataset.a === 'odustani') nacrtajKraj();
      else if (a.dataset.a === 'kraj' && st.pts.length >= 3) {
        const ring = st.pts.map(q => [q.lat, q.lng]); ring.push(ring[0]);
        nacrtajKraj(); otvoriPoligon(ring, 'Nacrtani poligon');
      }
    };
    st.bar = bar; document.body.appendChild(bar); map.getContainer().classList.add('t3-crta');
    map.getContainer().addEventListener('click', st.h, true);
    _crtaj = st; osvjezi();
  }
  root.Teren3D = { izbor, nacrtaj, izvjestaj, vlake: vlakeStudio, pogledKarte, okoMene, otvoriPoligon, prstenoviIzGeometrije, prstenIzPts };
})(typeof window !== 'undefined' ? window : globalThis);
