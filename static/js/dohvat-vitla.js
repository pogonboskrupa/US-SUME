// Dohvat vitla (v7.1.7): doznačena stabla prema vlakama. Udaljenost je vodoravna, do najbliže vlake (i kolegine).
// Račun je čist (bez karte) i radi nad stvarnom udaljenošću, pa 1600 stabala i cijela mreža vlaka idu u jednom koraku;
// ranije je svako stablo provjeravano prema poligonu svake vlake. Prikaz su dva canvasa bez dodira.
'use strict';
(function (root) {
  const M = 111195, VEZA = 40, GRUPA_MIN = 5, ZUM_PX = 40075016.686 / 256;

  // ── Račun ──────────────────────────────────────────────────────────────────
  const kosinus = la => Math.cos(la * Math.PI / 180);
  // linije: [[{la,lo}…]…] → funkcija (la, lo) => udaljenost u metrima do najbliže linije (Infinity bez linija)
  function udaljenost(linije, la0) {
    const C = 60, kx = M * kosinus(la0), mreza = new Map(), seg = []; let r0 = Infinity, r1 = -Infinity, s0 = Infinity, s1 = -Infinity;
    for (const l of linije) for (let i = Math.min(1, l.length - 1); i < l.length; i++) {
      const p = l[Math.max(0, i - 1)], q = l[i], ax = p.lo * kx, ay = p.la * M, bx = q.lo * kx, by = q.la * M, id = seg.push([ax, ay, bx, by]) - 1;
      const x0 = Math.floor(Math.min(ax, bx) / C), x1 = Math.floor(Math.max(ax, bx) / C), y0 = Math.floor(Math.min(ay, by) / C), y1 = Math.floor(Math.max(ay, by) / C);
      if (x0 < r0) r0 = x0; if (x1 > r1) r1 = x1; if (y0 < s0) s0 = y0; if (y1 > s1) s1 = y1;
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ':' + y; let a = mreza.get(k); if (!a) mreza.set(k, a = []); a.push(id); }
    }
    return (la, lo) => {
      if (!seg.length) return Infinity;
      const x = lo * kx, y = la * M, cx = Math.floor(x / C), cy = Math.floor(y / C); let naj = Infinity;
      const kraj = Math.max(Math.abs(cx - r0), Math.abs(cx - r1), Math.abs(cy - s0), Math.abs(cy - s1));
      if (kraj > 400) return Infinity;   // linije su kilometrima daleko
      for (let r = 0; r <= kraj && naj > (r - 1) * C; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j += Math.abs(i) === r ? 1 : 2 * r || 1) {
        const a = mreza.get((cx + i) + ':' + (cy + j)); if (!a) continue;
        for (const id of a) { const [ax, ay, bx, by] = seg[id], dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, t = q ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)) : 0, d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < naj) naj = d; }
      }
      return naj;
    };
  }
  // Stabla van dohvata koja su do 40 m jedno od drugog su ista grupa; najveća je broj 1.
  function grupe(st) {
    const van = st.filter(t => !t.u); if (!van.length) return [];
    const kx = M * kosinus(van[0].la), mreza = new Map(), rod = van.map((_, i) => i), nadji = i => { while (rod[i] !== i) i = rod[i] = rod[rod[i]]; return i; };
    van.forEach((t, i) => {
      const x = t.lo * kx, y = t.la * M, cx = Math.floor(x / VEZA), cy = Math.floor(y / VEZA);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of mreza.get((cx + a) + ':' + (cy + b)) || []) if (Math.hypot(van[j].lo * kx - x, van[j].la * M - y) <= VEZA) rod[nadji(i)] = nadji(j);
      const k = cx + ':' + cy; if (!mreza.has(k)) mreza.set(k, []); mreza.get(k).push(i);
    });
    const g = new Map(); van.forEach((t, i) => { const r = nadji(i); if (!g.has(r)) g.set(r, []); g.get(r).push(t); });
    return [...g.values()].filter(s => s.length >= GRUPA_MIN).sort((a, b) => b.length - a.length).map((s, i) => ({ br: i + 1, st: s, n: s.length, naj: s.reduce((m, t) => Math.max(m, t.d), 0), put: s.filter(t => t.dp <= t.R).length }));
  }
  // stabla: [{la,lo}] ; opc: {R, putevi: [[{la,lo}…]…]|null, uzPut}
  function racun(stabla, linije, opc) {
    const R = opc.R, la0 = stabla.length ? stabla[0].la : 0, D = udaljenost(linije, la0), P = opc.putevi?.length ? udaljenost(opc.putevi, la0) : null;
    const st = stabla.map((t, i) => { const d = D(t.la, t.lo), dp = P ? P(t.la, t.lo) : Infinity; return { i, la: t.la, lo: t.lo, d, dp, R, u: d <= R || !!opc.uzPut && dp <= R }; });
    const van = st.filter(t => !t.u).length;
    return { st, n: st.length, u: st.length - van, van, uzPut: st.filter(t => t.d > R && t.dp <= R).length, grupe: grupe(st), R, imaVlaka: linije.length > 0 };
  }
  // Koliko stabala hvata jedna vlaka i koliko od njih ne hvata nijedna druga
  function hvata(stabla, linija, ostale, R) {
    if (!stabla.length || linija.length < 2) return { u: 0, novih: 0 };
    const A = udaljenost([linija], stabla[0].la), B = udaljenost(ostale, stabla[0].la); let u = 0, novih = 0;
    for (const t of stabla) if (A(t.la, t.lo) <= R) { u++; if (B(t.la, t.lo) > R) novih++; }
    return { u, novih };
  }
  const stabala = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'stablo' : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'stabla' : 'stabala');
  if (typeof module !== 'undefined' && module.exports) module.exports = { udaljenost, grupe, racun, hvata, stabala };
  if (typeof document === 'undefined') return;

  // ── Stanje ─────────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id), esc = s => _escHtml(String(s)), UZ = 'tvlake_dohvat_put';
  let iz = null, rez = null, potpis = '', tmr = null, putevi = null, sloj = null, gi = -1, zadnjiR = 0;   // iz: {tip:'doz'|'kml', naziv, st, k}
  let uzPut = false; try { uzPut = localStorage.getItem(UZ) === '1'; } catch (e) {}
  const aktivan = () => !!iz;

  // Sve vlake koje su poznate telefonu: moje, kolegine, prikazane iz nadzora i preuzete za povezani projekat.
  function linije() {
    const out = [], ima = new Set();
    const dodaj = (pts, v) => { if (!pts || pts.length < 2) return; const k = _bufPotpis(pts); if (ima.has(k)) return; ima.add(k); out.push({ pts, k, v, boja: v.color || v.boja || '#b3006b', poly: v.poly }); };
    try { vlake.forEach(v => { if (!v._deleted) dodaj(v.pts, v); }); } catch (e) {}
    try { Object.values(kolegeVlakeMap).forEach(v => dodaj(v.pts, v)); } catch (e) {}
    try { for (const e of _pmKartaSet.values()) for (const r of e.rows || []) dodaj(r.pts, { boja: r.boja, poly: e.grp }); } catch (e) {}
    try { for (const id of new Set([_dozLinkedProjektId, _aktivniProjektId])) for (const r of _projVlakePreuzmi.kes?.get(id) || []) dodaj(r.pts, r); } catch (e) {}
    return out;
  }
  // Samo linije u blizini stabala: vlake drugih odjela ne smiju praviti pojas preko karte.
  function blizu(sve) {
    if (!iz?.st.length) return []; let a = 90, b = -90, c = 180, d = -180;
    for (const t of iz.st) { a = Math.min(a, t.la); b = Math.max(b, t.la); c = Math.min(c, t.lo); d = Math.max(d, t.lo); }
    const y = 400 / M, x = y / kosinus(a); a -= y; b += y; c -= x; d += x;
    return sve.filter(l => l.pts.some(p => p.la >= a && p.la <= b && p.lo >= c && p.lo <= d));
  }
  function osvjezi(odmah) {
    if (!iz) { vlakeRed(); return; } clearTimeout(tmr); tmr = null;
    if (!odmah) { tmr = setTimeout(() => osvjezi(true), typeof recOn !== 'undefined' && recOn ? 15000 : 250); return; }
    const L_ = blizu(linije()), k = [bufRadius, uzPut, iz.id, iz.st.length, putevi?.length || 0, ...L_.map(l => l.k)].join('|');
    if (k === potpis && rez) { crtaj(); return; }
    potpis = k; rez = racun(iz.st, L_.map(l => l.pts), { R: bufRadius, putevi, uzPut }); rez.linije = L_; zadnjiR = bufRadius;
    if (gi >= rez.grupe.length) gi = -1;
    if (iz.tip === 'doz') try { rez.st.forEach(t => { const q = _dozTreePts[t.i]; if (q) q.inReach = t.u; }); } catch (e) {}
    crtaj(); prikazi();
  }
  function prikazi() { kartica(); doz(); vlakeRed(); const e = $('dv-studio'); if (e && _vsdOn) e.outerHTML = studioHtml(); }
  async function ucitajPuteve(javi) {
    if (putevi) return; let p = []; try { p = await DepartmentReport.putevi(); } catch (e) {}
    putevi = p.map(l => l.map(q => ({ la: q[0], lo: q[1] }))).filter(l => l.length > 1); if (!putevi.length) { putevi = null; if (javi) showToast('Nema učitanih kamionskih puteva (Dodaj fajl → KML sa servera)'); }
  }
  async function put(on) {
    if (on) { await ucitajPuteve(true); if (!putevi) { prikazi(); return; } }
    uzPut = !!on; try { localStorage.setItem(UZ, uzPut ? '1' : '0'); } catch (e) {} osvjezi(true); prikazi();
  }
  function postavi(novo) {
    vratiKml(); const isti = iz && iz.id === novo.id; iz = novo; potpis = ''; if (!isti) gi = -1;
    if (iz.k) { iz.k._dohvat = true; if (map.hasLayer(iz.k.grp)) map.removeLayer(iz.k.grp); }   // iste tačke bi bile nacrtane dvaput
    try { if (bufLayers.length) { clearBuffers(); _vlBaferSync(); } if (_dozBufLayers.length) dozClearBuf(); } catch (e) {}
    ucitajPuteve().then(() => { if (iz === novo && putevi) osvjezi(true); });
    osvjezi(true);
  }
  function vratiKml() { const k = iz?.k; if (!k) return; k._dohvat = false; if (k.vis !== false && k.grp && !map.hasLayer(k.grp) && !(typeof _ozrSkriveno === 'function' && _ozrSkriveno('kml') && (k._zoomSakriven = true))) k.grp.addTo(map); }
  function iskljuci() { if (!iz) return; clearTimeout(tmr); vratiKml(); iz = rez = null; potpis = ''; gi = -1; if (sloj) { map.removeLayer(sloj); sloj = null; } prikazi(); }

  // ── Izvor stabala ──────────────────────────────────────────────────────────
  function tackeKml(k) { const st = []; const w = g => g?.eachLayer?.(l => { if (l._kmlIsPoint && l.getLatLng) { const q = l.getLatLng(); st.push({ la: q.lat, lo: q.lng, name: l._kmlName || '', ext: l._kmlExtData }); } else if (l.eachLayer && !l._kmlIsPolygon) w(l); }); w(k.grp); return st; }
  const doziz = (id, naziv, p) => ({ tip: 'doz', id: 'doz:' + id, naziv, st: p.map(t => ({ la: t.lat, lo: t.lon, name: t.name, desc: t.desc, ext: t.ext })) });
  async function izvori() {
    const out = [];
    try { const sve = JSON.parse(localStorage.getItem(_DOZ_TREES_DATA_KEY) || '{}'); for (const id in sve) if (sve[id]?.length) out.push(doziz(id, 'Doznaka ' + (_dozOdjeli.find(o => o.id === id)?.name || ''), sve[id])); } catch (e) {}
    for (const k of kmlLs) if (k?._lijeno && /stabl|doznak|drv/i.test(k.name || '')) try { await _kmlLijenoUcitaj(k, true); } catch (e) {}
    for (const k of kmlLs) { if (!k?.grp || k._lijeno) continue; const st = tackeKml(k); if (st.length >= 10) out.push({ tip: 'kml', id: 'kml:' + (k._key || k.name), naziv: String(k.name || 'Fajl').replace(/\.km[lz]$/i, ''), st, k }); }
    // Bliže vlakama aktivnog projekta (ili onome što se gleda) ide prvo; daleki fajlovi se nude tek ako bližih nema.
    const L_ = linije().filter(l => !_aktivniProjektId || (l.v.projektId || l.v.projekt_id) === _aktivniProjektId).map(l => l.pts), c = map.getCenter(), D = udaljenost(L_.length ? L_ : [[{ la: c.lat, lo: c.lng }]], c.lat);
    out.forEach(o => { const u = Math.max(1, Math.floor(o.st.length / 60)); let n = 0, b = 0; for (let i = 0; i < o.st.length; i += u) { n++; if (D(o.st[i].la, o.st[i].lo) < 1500) b++; } o.b = b / n; });
    const bl = out.filter(o => o.b > .2); return (bl.length ? bl : out).sort((a, b) => b.b - a.b);
  }
  async function ukljuci() {
    const l = await izvori(); let o = l[0];
    if (!l.length) {
      if (await _dlgConfirm('Nema učitanih stabala. Dodaj KML ili SHP sa tačkama doznačenih stabala, pa ponovo uključi prikaz.', { title: 'Stabla u dohvatu vitla', okLabel: 'Dodaj fajl' })) openLayerImport();
      prikazi(); return false;
    }
    if (l.length > 1) { const v = await _dlgActions('Koja stabla?', l.slice(0, 8).map((x, i) => ({ label: esc(x.naziv) + ' · ' + stabala(x.st.length), value: String(i) }))); if (v == null) { prikazi(); return false; } o = l[+v]; }
    if (!o) { prikazi(); return false; } postavi(o); return true;
  }
  async function prekidac(on) {
    if (!on) { iskljuci(); return; }
    if (!await ukljuci()) return;
    if (!_vsdOn && _activeTab !== 'karta') switchTab('karta');
    if (!_vsdOn) setTimeout(() => { if (iz) { const b = L.latLngBounds(iz.st.map(t => [t.la, t.lo])); if (!map.getBounds().intersects(b)) map.fitBounds(b, { padding: [30, 30] }); } }, 120);
  }
  // Doznaka drži svoja stabla (_dozTreePts); ovdje se samo računaju i crtaju.
  function izDoznake() { const id = 'doz:' + _dozSelId; if (iz && iz.id === id && iz.st.length === _dozTreePts.length) { osvjezi(true); return; } postavi(doziz(_dozSelId, 'Doznaka ' + (_dozOdjeli.find(o => o.id === _dozSelId)?.name || ''), _dozTreePts)); iz.panel = true; if (_dozLinkedProjektId) try { _projVlakePreuzmi(_dozLinkedProjektId)?.then?.(() => osvjezi()); } catch (e) {} }

  // ── Crtanje ────────────────────────────────────────────────────────────────
  function boje() {
    if (typeof _stp !== 'undefined' && _stp?.cb) return { cb: true, u: '#8a8a8a', van: '#000', poj: '#c9c9c9', pa: .55, rub: '#777', prov: 1 };
    const s = _getDozTreesStyle(); return { u: s.inCol, van: s.outCol, poj: '#78c88c', pa: .34, rub: '#28824a', prov: s.opacity };
  }
  const Sloj = () => L.Layer.extend({
    onAdd(m) {
      if (!m.getPane('dohvatDolje')) { m.createPane('dohvatDolje').style.cssText += 'z-index:385;pointer-events:none'; m.createPane('dohvatGore').style.cssText += 'z-index:400;pointer-events:none'; }
      this._c = ['dohvatDolje', 'dohvatGore'].map(p => { const c = L.DomUtil.create('canvas', 'dv-canvas leaflet-zoom-animated'); c.style.cssText = 'position:absolute;pointer-events:none'; m.getPane(p).appendChild(c); return c; });
      m.on('moveend zoomend resize viewreset', this.crtaj, this); m.on('zoom', this._z, this); m.on('zoomanim', this._za, this); this.crtaj();
    },
    onRemove(m) { m.off('moveend zoomend resize viewreset', this.crtaj, this); m.off('zoom', this._z, this); m.off('zoomanim', this._za, this); this._c.forEach(c => c.remove()); this._c = null; },
    _z() { this._xf(this._map.getCenter(), this._map.getZoom()); }, _za(e) { this._xf(e.center, e.zoom); },
    _xf(c, z) { const m = this._map; if (!m || this._zum == null) return; const s = m.getZoomScale(z, this._zum), off = m.getSize().multiplyBy(.5 + this._p).multiplyBy(-s).add(m.project(this._cen, z)).subtract(m._getNewPixelOrigin(c, z)); this._c.forEach(e => L.DomUtil.setTransform(e, off, s)); },
    crtaj() {
      const m = this._map; if (!m || !rez) return; const stampa = typeof _stp !== 'undefined' && !!_stp, p = this._p = stampa ? 0 : .25, sz = m.getSize(), z = this._zum = m.getZoom(); this._cen = m.getCenter();
      const w = Math.round(sz.x * (1 + 2 * p)), h = Math.round(sz.y * (1 + 2 * p)), dpr = stampa ? 2.5 : Math.min(devicePixelRatio || 1, 2), tl = m.containerPointToLayerPoint([-sz.x * p, -sz.y * p]).round(), org = m.getPixelOrigin(), ox = tl.x + org.x, oy = tl.y + org.y;
      const ctx = this._c.map(c => { L.DomUtil.setPosition(c, tl); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; const x = c.getContext('2d'); x.scale(dpr, dpr); x.lineCap = x.lineJoin = 'round'; return x; });
      this._pt = nacrtaj(ctx[0], ctx[1], { w, h, dpr, stampa, P: (la, lo) => { const q = m.project([la, lo], z); return [q.x - ox, q.y - oy]; }, pm: Math.pow(2, z) / ZUM_PX / kosinus(this._cen.lat), pomak: [sz.x * p, sz.y * p] });
    }
  });
  function putanja(x, l, P) { let a = null; for (const p of l) { const q = P(p.la, p.lo); if (!a) x.moveTo(q[0], q[1]); else if (Math.abs(q[0] - a[0]) + Math.abs(q[1] - a[1]) < 1) continue; else x.lineTo(q[0], q[1]); a = q; } }
  function nacrtaj(d, g, o) {
    const B = boje(), r = rez, D2 = Math.max(2, 2 * r.R * o.pm), sve = r.linije.map(l => l.pts); if (uzPut && putevi) sve.push(...putevi);
    // Jedan spojen pojas: debela linija preko svih vlaka na pomoćni canvas, pa jednom na kartu.
    const pc = document.createElement('canvas'); pc.width = d.canvas.width; pc.height = d.canvas.height; const x = pc.getContext('2d'), rub = B.cb ? 1 : 1.5;
    const pruga = (boja, deb, nacin) => { x.globalCompositeOperation = nacin; x.strokeStyle = boja; x.lineWidth = deb; x.beginPath(); sve.forEach(l => putanja(x, l, o.P)); x.stroke(); };
    x.scale(o.dpr, o.dpr); x.lineCap = x.lineJoin = 'round';
    const prenesi = a => { d.save(); d.setTransform(1, 0, 0, 1, 0, 0); d.globalAlpha = a; d.drawImage(pc, 0, 0); d.restore(); x.clearRect(0, 0, o.w, o.h); };
    if (sve.length) { pruga(B.poj, D2, 'source-over'); prenesi(B.pa); pruga(B.rub, D2, 'source-over'); pruga('#000', Math.max(0, D2 - 2 * rub), 'destination-out'); x.globalCompositeOperation = 'source-over'; prenesi(.9); }
    // Vlaka koja nije nacrtana na karti (npr. preuzeta za povezani projekat) mora se vidjeti uz svoj pojas.
    for (const l of r.linije) { if (l.poly && map.hasLayer(l.poly)) continue; for (const [b, s] of [['#fff', 5.5], [B.cb ? '#000' : /^#[\da-f]{6}$/i.test(l.boja) ? l.boja : '#b3006b', 2.6]]) { g.strokeStyle = b; g.lineWidth = s; g.beginPath(); putanja(g, l.pts, o.P); g.stroke(); } }
    const k = o.stampa ? 1 : Math.max(.55, Math.min(1.5, Math.pow(2, (map.getZoom() - 16) / 2))), ru = (o.stampa ? 1.5 : 2.6) * k, rv = (o.stampa ? 2.9 : 5) * k, vidi = q => q[0] > -20 && q[1] > -20 && q[0] < o.w + 20 && q[1] < o.h + 20;
    const T = r.st.map(t => o.P(t.la, t.lo)), kr = (c, q, s) => { c.moveTo(q[0] + s, q[1]); c.arc(q[0], q[1], s, 0, 6.2832); };
    d.globalAlpha = B.prov; d.fillStyle = B.u; d.beginPath(); r.st.forEach((t, i) => { if (t.u && vidi(T[i])) kr(d, T[i], ru); }); d.fill(); d.globalAlpha = 1;
    // Obris grupe: krugovi oko stabala bez unutrašnjosti
    const og = Math.max(rv + 3, Math.min(20 * o.pm, 40)), dg = o.stampa ? 1.1 : 2;
    x.fillStyle = B.van; x.beginPath(); r.grupe.forEach(q => q.st.forEach(t => kr(x, T[t.i], og + dg))); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); r.grupe.forEach(q => q.st.forEach(t => kr(x, T[t.i], og))); x.fill(); x.globalCompositeOperation = 'source-over';
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .9; g.drawImage(pc, 0, 0); g.restore();
    g.globalAlpha = B.prov; g.fillStyle = B.van; g.strokeStyle = '#fff'; g.lineWidth = o.stampa ? .8 : 1.2 * k; g.beginPath(); r.st.forEach((t, i) => { if (!t.u && vidi(T[i])) kr(g, T[i], rv); }); g.stroke(); g.fill(); g.globalAlpha = 1;   // bijeli rub ispod svih tačaka, da ne siječe susjednu
    // Broj stoji pored grupe, na mjestu gdje ne pokriva stabla ni drugi broj.
    const R = o.stampa ? 7 : 12, oz = [], lin = r.linije.flatMap(l => l.pts.map(p => o.P(p.la, p.lo)));
    if (o.pm > .05) for (const q of r.grupe) {
      const u = q.st.map(t => T[t.i]).filter(a => a[0] > R && a[1] > R && a[0] < o.w - R && a[1] < o.h - R); if (!u.length) continue;
      const mx = u.reduce((s, a) => s + a[0], 0) / u.length, my = u.reduce((s, a) => s + a[1], 0) / u.length; let naj = null;
      for (let i = 0; i < 24; i++) {
        const ug = i * Math.PI / 12, c = Math.cos(ug), s = Math.sin(ug), dalj = u.reduce((n, a) => Math.abs((a[0] - mx) * s - (a[1] - my) * c) < R + og ? Math.max(n, (a[0] - mx) * c + (a[1] - my) * s) : n, 0) + og + R + 3, X = mx + c * dalj, Y = my + s * dalj;
        if (X < o.pomak[0] + R || Y < o.pomak[1] + R || X > o.w - o.pomak[0] - R || Y > o.h - o.pomak[1] - R) continue;
        let kaz = dalj * .4; for (const a of oz) if (Math.hypot(a.x - X, a.y - Y) < 2 * R + 3) kaz += 400; r.st.forEach((t, j) => { if (Math.abs(T[j][0] - X) < R + 3 && Math.abs(T[j][1] - Y) < R + 3) kaz += t.u ? 1 : 12; }); for (const a of lin) if (Math.abs(a[0] - X) < R + 5 && Math.abs(a[1] - Y) < R + 5) { kaz += 30; break; }
        if (!naj || kaz < naj.kaz) naj = { kaz, x: X, y: Y };
      }
      if (naj) oz.push({ br: q.br, x: naj.x, y: naj.y });
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${o.stampa ? 8.5 : 13}px Arial,Roboto,sans-serif`;
    for (const a of oz) { const s = gi >= 0 && r.grupe[gi]?.br === a.br && !o.stampa; g.beginPath(); kr(g, [a.x, a.y], R); g.fillStyle = s ? B.van : '#fff'; g.fill(); g.lineWidth = o.stampa ? 1.3 : 2.4; g.strokeStyle = B.van; g.stroke(); g.fillStyle = s ? '#fff' : '#000'; g.fillText(a.br, a.x, a.y + .5); }
    return { T: T.map(a => [a[0] - o.pomak[0], a[1] - o.pomak[1]]), oz: oz.map(a => ({ br: a.br, x: a.x - o.pomak[0], y: a.y - o.pomak[1], r: R + 1 })) };
  }
  function crtaj() { if (!iz || !rez) return; if (!sloj) { sloj = new (Sloj())(); sloj.addTo(map); } else sloj.crtaj(); }

  // Dodir na stablo ili broj grupe. Canvas ne prima dodir, pa ga map.on('click') prosljeđuje ovamo.
  function klik(ll) {
    if (!rez || !sloj?._pt) return false; const p = map.latLngToContainerPoint(ll), g = sloj._pt.oz.find(a => Math.hypot(a.x - p.x, a.y - p.y) < 20);
    if (g) { gi = g.br - 1; crtaj(); kartica(); popupGrupa(rez.grupe[gi], ll); return true; }
    let naj = 16, i = -1; sloj._pt.T.forEach((t, j) => { const d = Math.hypot(t[0] - p.x, t[1] - p.y); if (d < naj) { naj = d; i = j; } }); if (i < 0) return false;
    const t = rez.st[i], s = iz.st[i], ext = Object.entries(s.ext || {}).slice(0, 8).map(([k, v]) => `<div><small>${esc(k)}</small> ${esc(v)}</div>`).join('');
    popup([t.la, t.lo], `<b>${esc(s.name || 'Stablo')}</b><div class="dv-pop-s ${t.u ? 'u' : 'v'}">${t.u ? 'U dohvatu vitla' : 'Van dohvata vitla'}</div><div>${isFinite(t.d) ? Math.round(t.d) + ' m do najbliže vlake' : 'Nema vlake u blizini'}${isFinite(t.dp) && t.dp < 300 ? '<br>' + Math.round(t.dp) + ' m do kamionskog puta' : ''}</div>${ext}`); return true;
  }
  const popup = (ll, html) => L.popup(_popupKarta()).setLatLng(ll).setContent(`<div class="trp dv-pop"><button type="button" class="trp-x" onclick="map.closePopup()" aria-label="Zatvori">✕</button>${html}</div>`).openOn(map);
  const opisG = g => (isFinite(g.naj) ? 'najdalje ' + Math.round(g.naj) + ' m od vlake' : 'bez vlake u blizini') + (g.put && !uzPut ? ' · ' + g.put + ' uz put' : '');
  function popupGrupa(g, ll) { popup(ll, `<b>Grupa ${g.br}</b><div class="dv-pop-s v">${stabala(g.n)} van dohvata</div><div>${opisG(g)}</div>`); }
  function grupa(i) {
    if (!rez?.grupe[i]) return; gi = i; if (!_vsdOn && _activeTab !== 'karta') switchTab('karta');
    setTimeout(() => { const g = rez?.grupe[i]; if (!g) return; const b = L.latLngBounds(g.st.map(t => [t.la, t.lo])); if (_vsdOn) map.fitBounds(b, { ..._vsdRazmak(), maxZoom: 18 }); else map.fitBounds(b, { paddingTopLeft: [50, 90], paddingBottomRight: [60, 150], maxZoom: 18 }); crtaj(); prikazi(); }, 80);
  }
  function sljedeca(s) { if (rez?.grupe.length) grupa(((gi < 0 ? (s > 0 ? -1 : 0) : gi) + s + rez.grupe.length) % rez.grupe.length); }

  // ── Kartica na karti, Doznaka, tab Vlake, Studio ───────────────────────────
  const brojke = () => !rez ? '' : `<b class="u">${rez.u}</b> u dohvatu · <b class="v">${rez.van}</b> van`;
  const vitlo = (cls = '') => `<select class="dv-r ${cls}" aria-label="Dohvat vitla" onchange="Dohvat.radijus(this.value)">${[...new Set([30, 40, 50, 60, bufRadius])].sort((a, b) => a - b).map(m => `<option value="${m}" ${m === bufRadius ? 'selected' : ''}>${m} m</option>`).join('')}<option value="x">Drugi…</option></select>`;
  async function radijus(v) { if (v === 'x') await _bufTrazi(); else _syncBufRadiusEverywhere(+v * 2); osvjezi(true); prikazi(); }
  function kartica() {
    let e = $('dv-kart'); const smije = iz && rez && _activeTab === 'karta' && !recOn && !_tragOn && !_msrOn && !_vsdOn && !_guideOn && _dozDrawType === null && !(typeof _dozGpsOn !== 'undefined' && _dozGpsOn) && !document.body.classList.contains('pk-on') && !window.DepartmentReport?.isDrawing?.();
    document.body.classList.toggle('dv-on', !!smije); if (!smije) { if (e) e.hidden = true; return; }
    if (!e) { e = document.createElement('div'); e.id = 'dv-kart'; e.setAttribute('role', 'region'); e.setAttribute('aria-label', 'Dohvat vitla'); document.body.appendChild(e); }
    e.hidden = false; const n = rez.grupe.length;
    e.innerHTML = `${vitlo()}<div class="dv-t"><b class="u">${rez.u}</b> u dohvatu<small>${!rez.imaVlaka ? 'Nema vlaka uz ova stabla' : !rez.van ? 'Sva stabla su u dohvatu' : `<b class="v">${rez.van}</b> van` + (gi >= 0 && rez.grupe[gi] ? ` · grupa ${gi + 1}: ${rez.grupe[gi].n}` : n ? ` · grupe: ${n}` : '')}</small></div>${n ? `<button type="button" onclick="Dohvat.sljedeca(-1)" aria-label="Prethodna grupa">‹</button><button type="button" onclick="Dohvat.sljedeca(1)" aria-label="Sljedeća grupa">›</button>` : ''}<button type="button" class="dv-x" onclick="Dohvat.iskljuci()" aria-label="Zatvori dohvat vitla">✕</button>`;
  }
  const putRed = () => `<label class="dv-put"><input type="checkbox" ${uzPut ? 'checked' : ''} onchange="Dohvat.put(this.checked)"><span>Računaj i kamionski put${rez?.uzPut ? `<small>${stabala(rez.uzPut)} van dohvata vlake je uz put</small>` : ''}</span></label>`;
  let sveG = false;
  function doz() {
    const e = $('doz-trees-summary'); if (!e) return;
    if (!iz || iz.tip !== 'doz' || iz.id !== 'doz:' + _dozSelId || !rez) { e.innerHTML = _dozTreePts.length ? '<button type="button" class="dv-gl" onclick="dozTreesAnalyze()">Prikaži stabla na karti</button>' : ''; return; }
    const G = rez.grupe, vid = sveG ? G : G.slice(0, 5), p = rez.n ? Math.round(rez.u / rez.n * 100) : 0;
    e.innerHTML = `<div class="dv-sum"><div><b>${p} %</b><small>u dohvatu</small></div><div class="v"><b>${rez.van}</b><small>van dohvata</small></div><div><b>${rez.n}</b><small>ukupno</small></div></div>
      ${rez.imaVlaka ? '' : '<p class="dv-nap">Nema vlaka uz ova stabla. Čim se vlaka nacrta ili snimi, broj se mijenja sam.</p>'}
      <div class="dv-red"><span>Dohvat vitla</span>${vitlo()}</div>${putRed()}
      ${G.length ? `<div class="dv-gt">Gdje fali vlaka</div>${vid.map(g => `<button type="button" class="dv-g" onclick="Dohvat.grupa(${g.br - 1})"><i>${g.br}</i><span>${stabala(g.n)}<small>${opisG(g)}</small></span><em>›</em></button>`).join('')}${G.length > 5 ? `<button type="button" class="dv-jos" onclick="Dohvat.sve()">${sveG ? 'Prikaži manje' : 'Još ' + (G.length - 5)}</button>` : ''}` : ''}
      <div class="dv-d"><button type="button" class="dv-gl" onclick="switchTab('karta')">Vidi na karti</button><button type="button" onclick="dozTreesExportOut()" ${rez.van ? '' : 'disabled'}>Pošalji van dohvata</button><button type="button" class="br" onclick="dozTreesRemoveSaved()">Ukloni</button></div>`;
  }
  function vlakeRed() {
    const e = $('dv-vlake'); if (!e) return;
    e.innerHTML = `<div class="dv-vl"><b>Stabla u dohvatu vitla</b><small>${iz && rez ? brojke() : 'Doznačena stabla prema baferu ± ' + bufRadius + ' m'}</small><label class="vl-baf-sw"><input type="checkbox" ${iz ? 'checked' : ''} aria-label="Prikaži stabla u dohvatu vitla" onchange="Dohvat.prekidac(this.checked)"><span></span></label></div>${iz ? putRed() : ''}`;
  }
  function studioHtml() {
    if (!iz || !rez) return `<div id="dv-studio" class="vsd-extra"><button type="button" class="vsd-b vsd-lgbtn" onclick="Dohvat.prekidac(true)">Stabla u dohvatu vitla</button></div>`;
    const v = _vsdSel !== null ? vlake[_vsdSel] : null; let t = '';
    if (v && v.pts.length > 1) { const k = _bufPotpis(v.pts), h = hvata(iz.st, v.pts, rez.linije.filter(l => l.k !== k && l.v !== v).map(l => l.pts).concat(uzPut && putevi ? putevi : []), bufRadius); t = `<small>${esc(v.nm)} hvata <b>${h.u}</b>, od toga samo ona <b>${h.novih}</b></small>`; }
    return `<div id="dv-studio" class="dv-st"><div>${brojke()}${t}</div>${rez.grupe.length ? '<button type="button" class="vsd-b" onclick="Dohvat.sljedeca(1)" title="Zumiraj na sljedeću grupu van dohvata">Gdje fali</button>' : ''}<button type="button" class="vsd-b dv-sx" onclick="Dohvat.iskljuci()" aria-label="Zatvori stabla">✕</button></div>`;
  }

  // ── Štampa ─────────────────────────────────────────────────────────────────
  function legenda() {
    if (!iz || !rez) return {}; const B = boje(), s = t => `<svg viewBox="0 0 50 10">${t}</svg>`, u = {};
    u.dv_pojas = { svg: s(`<rect x="3" y="1" width="44" height="8" fill="${B.poj}" fill-opacity="${B.pa}" stroke="${B.rub}"/>`), label: `Dohvat vitla ${rez.R} m` };
    u.dv_u = { svg: s([14, 25, 36].map(x => `<circle cx="${x}" cy="5" r="1.7" fill="${B.u}"/>`).join('')), label: `Stablo u dohvatu (${rez.u})` };
    u.dv_van = { svg: s([14, 25, 36].map(x => `<circle cx="${x}" cy="5" r="3.1" fill="${B.van}"/>`).join('')), label: `Stablo van dohvata (${rez.van})` };
    if (rez.grupe.length) u.dv_grupa = { svg: s(`<circle cx="25" cy="5" r="4.3" fill="#fff" stroke="${B.van}"/><text x="25" y="7.2" text-anchor="middle" font-size="6" font-weight="800" font-family="Arial">1</text>`), label: 'Grupa van dohvata' };
    return u;
  }
  const zauzeto = () => sloj?._pt ? sloj._pt.oz.map(a => ({ x: a.x, y: a.y, w: 2 * a.r, h: 2 * a.r })) : [];
  root.Dohvat = { racun, hvata, udaljenost, stabala, aktivan, stanje: () => rez && { n: rez.n, u: rez.u, van: rez.van, R: rez.R, uzPut: rez.uzPut, grupe: rez.grupe.map(g => g.n), izvor: iz.id }, prekidac, postavi, iskljuci, izDoznake, osvjezi, crtaj, klik, grupa, sljedeca, radijus, put, kartica, studioHtml, vlakeRed, doz, sve() { sveG = !sveG; doz(); }, legenda, zauzeto };
})(typeof window !== 'undefined' ? window : globalThis);
