// Studio vlaka na desktopu (v6.5.8): pokrivenost odjela, paralelna vlaka, okretanje smjera, upis dužine, slojevi terena.
// Na telefonu se ništa odavde ne prikazuje; Studio se ovamo javlja samo kroz StudioD.
'use strict';
(function (root) {
  const on = () => typeof _vsdOn !== 'undefined' && _vsdOn && !!root.Desktop?.aktivan();
  const esc = s => _escHtml(String(s)), br1 = n => n.toFixed(1).replace('.', ',');
  const M = 111195;
  let otkucano = '', zadnji = null, par = null, upaljeno = new Set(), posao = 0;
  let pok = { k: '', stanje: '' }, pokOn = false, pokSloj = null, dioI = -1;

  // ── Pokrivenost: granica odjela minus baferi svih vlaka (i kolega) ─────────
  const projekat = () => (_projekti || []).find(p => p.id === _vsdPid) || null;
  function granica() {
    const p = projekat(), r = p && _projGranica(p); if (!r || r.length < 3) return null;
    const k = r.map(q => Array.isArray(q) ? [q[1], q[0]] : [q.lng ?? q.lo, q.lat ?? q.la]);
    if (k[0][0] !== k.at(-1)[0] || k[0][1] !== k.at(-1)[1]) k.push(k[0]);
    return turf.polygon([k]);
  }
  function racunaj() {
    const g = granica(), sve = _projSveVlake().filter(v => v.pts.length >= 2);
    const k = g ? bufRadius + '|' + g.geometry.coordinates[0].length + g.geometry.coordinates[0][0] + '|' + sve.map(v => _bufPotpis(v.pts)).join(';') : 'nema';
    if (k === pok.k) return;
    const moj = ++posao; pok = { ...pok, k, stanje: g ? 'racuna' : 'nema' }; if (!g) { crtajPok(); return; }
    let ost = g, i = 0; const uk = turf.area(g);
    const korak = () => {
      if (moj !== posao || !on()) { if (moj === posao) pok.k = ''; return; }
      const t0 = performance.now();
      while (i < sve.length && ost && performance.now() - t0 < 30) { const b = buildBufPoly(sve[i++]); if (b) { try { ost = turf.difference(ost, b); } catch (e) {} } }
      if (i < sve.length && ost) { setTimeout(korak, 10); return; }
      const dij = !ost ? [] : (ost.geometry.type === 'Polygon' ? [ost.geometry.coordinates] : ost.geometry.coordinates).map(c => { const f = turf.polygon(c); return { f, ha: turf.area(f) / 1e4 }; }).filter(d => d.ha >= .1).sort((a, b) => b.ha - a.ha);
      const ha = ost ? turf.area(ost) / 1e4 : 0;
      pok = { k, stanje: 'ok', pct: Math.round((1 - ha * 1e4 / uk) * 100), ha, dij }; dioI = -1;
      crtajPok(); const e = document.getElementById('vsd-pok'); if (e) e.outerHTML = pokHtml();
    };
    setTimeout(korak, 120);
  }
  function crtajPok() {
    if (pokSloj) { map.removeLayer(pokSloj); pokSloj = null; }
    if (!pokOn || pok.stanje === 'nema' || !pok.dij?.length) return;
    // Zaseban canvas bez dodira: ne smije presresti klik kojim se crta
    pokSloj = L.geoJSON(pok.dij.map(d => d.f), { interactive: false, pane: 'vlakeLines', renderer: _zivaRenderer('vlakeLines'), style: { color: '#d97706', weight: 1.5, dashArray: '5 4', fillColor: '#f59e0b', fillOpacity: .26 } }).addTo(map);
  }
  function pokHtml() {
    const ok = pok.stanje === 'ok' || pok.stanje === 'racuna' && pok.pct != null, txt = ok ? `<b>${pok.pct} %</b> odjela je do ${bufRadius} m od vlake` + (pok.dij.length ? `<small>Bez vlake ${br1(pok.ha)} ha${pok.dij.length > 1 ? ' u ' + pok.dij.length + ' dijela'.replace('dijela', pok.dij.length > 4 ? 'dijelova' : 'dijela') : ''}</small>` : '<small>Cijeli odjel je pokriven</small>')
      : pok.stanje === 'nema' ? 'Pokrivenost traži granicu odjela' + (kmlLs.some(k => k?._lijeno) ? '' : '<small>Dodaj granice ili nacrtaj poligon odjela</small>') : '<small>Računam pokrivenost…</small>';
    return `<div id="vsd-pok" class="vsd-pok"><div>${txt}</div>${ok && pok.dij.length ? `<button type="button" class="vsd-b${pokOn ? ' ok' : ''}" onclick="StudioD.nepokriveno()" title="Pokaži dijelove bez vlake (U)">${pokOn ? 'Sakrij' : 'Pokaži'}<kbd>U</kbd></button><button type="button" class="vsd-b" onclick="StudioD.dio()" title="Zumiraj na sljedeći nepokriven dio">Sljedeći</button>`
      : pok.stanje === 'nema' && kmlLs.some(k => k?._lijeno) ? '<button type="button" class="vsd-b" onclick="StudioD.granice()">Učitaj granice</button>' : ''}</div>`;
  }
  function nepokriveno() { pokOn = !pokOn; crtajPok(); _vsdRender(); }
  function dio() {
    if (!pok.dij?.length) return; dioI = (dioI + 1) % pok.dij.length; pokOn = true; crtajPok();
    const b = turf.bbox(pok.dij[dioI].f); pogled([[b[1], b[0]], [b[3], b[2]]]); _vsdRender();
    showToast('Dio ' + (dioI + 1) + ' od ' + pok.dij.length + ' · ' + br1(pok.dij[dioI].ha) + ' ha');
  }
  async function granice() { showToast('Učitavam granice…'); await _kmlLijenoUcitajSve(); pok.k = ''; _vsdRender(); }
  // Sadržaj se uokviruje pored panela, gdje god on stajao
  function pogled(b) { map.fitBounds(b, { ..._vsdRazmak(), maxZoom: 18 }); }

  // ── Slojevi terena ─────────────────────────────────────────────────────────
  function sloj(id) {
    const novo = !_ovlState[id]; _instToggle(id, novo); novo ? upaljeno.add(id) : upaljeno.delete(id); _vsdRender();
  }
  const cip = (akt, f, t, tit) => `<button type="button" class="vsd-chip${akt ? ' act' : ''}" aria-pressed="${!!akt}" onclick="${f}" title="${tit}">${t}</button>`;
  function html() {
    if (!on()) return ''; racunaj();
    return pokHtml() + `<div class="vsd-chips vsd-prikaz" aria-label="Prikaz na karti">${cip(_vsdBuf, '_vsdBufToggle()', 'Bafer', 'Bafer oko vlaka, crveno su preklapanja (B)')}${cip(_ovlState.kont, "StudioD.sloj('kont')", 'Izohipse', 'Izohipse 20 m (I)')}${cip(_ovlState.slope, "StudioD.sloj('slope')", 'Nagib terena', 'Karta nagiba terena')}</div>`;
  }

  // ── Izabrana vlaka: paralelna i smjer ──────────────────────────────────────
  function radnjeHtml(v) {
    if (!on() || !v || v.pts.length < 2) return '';
    return `<button type="button" class="vsd-b" onclick="StudioD.paralelna()" title="Nova vlaka na jednakom razmaku od ove (P)">⫽ Paralelna<kbd>P</kbd></button>
      <button type="button" class="vsd-b" onclick="StudioD.okreni()" ${v.kr ? 'disabled' : ''} title="${v.kr ? 'Krak uvijek počinje na svojoj vlaci' : 'Zamijeni početak i kraj (R)'}">⇄ Okreni<kbd>R</kbd></button>`;
  }
  function okreni() {
    const v = vlake[_vsdSel]; if (!v || _vsdPen || par) return;
    if (v.kr) { showToast('Krak uvijek počinje na svojoj vlaci'); return; }
    const dj = _vsdDjeca(v), n = v.pts.length; _vsdZapamti(v);
    const prekid = v.pts.map(p => !!p.gap);
    v.pts.forEach(p => { delete p.gap; }); v.pts.reverse();
    prekid.forEach((g, i) => { if (g && i) v.pts[n - i].gap = true; });   // prekid je između dvije tačke, ne na tački
    dj.forEach(k => { if (Number.isInteger(k.junctionOnParent)) { k.junctionOnParent = n - 1 - k.junctionOnParent; scheduleVlakaSave(vlake.indexOf(k)); } });
    _vsdPoslijeIzmjene(v); _vsdRender(); showToast(v.nm + ': početak i kraj su zamijenjeni');
  }
  // Linija na razmaku d (m, + je desno od smjera crtanja). Tačke koje priđu bliže od d otpadaju, pa u krivinama nema petlji.
  function pomakni(pts, d) {
    const la0 = pts[0].la, lo0 = pts[0].lo, kx = M * Math.cos(la0 * Math.PI / 180);
    const B = pts.map(p => [(p.lo - lo0) * kx, (p.la - la0) * M]), G = [];
    for (let i = 1; i < B.length; i++) { const [a, b] = [B[i - 1], B[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 5)); if (l < .01) continue; for (let j = G.length ? 1 : 0; j <= n; j++) G.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    if (G.length < 2) return [];
    const ud = (x, y) => { let m = Infinity; for (let i = 1; i < B.length; i++) { const a = B[i - 1], b = B[i], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } return m; };
    const out = [], w = 3;
    G.forEach((g, i) => { const a = G[Math.max(0, i - w)], b = G[Math.min(G.length - 1, i + w)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = g[0] + (b[1] - a[1]) / l * d, y = g[1] - (b[0] - a[0]) / l * d; if (ud(x, y) >= Math.abs(d) - 1) out.push({ la: la0 + y / M, lo: lo0 + x / kx, al: 0 }); });
    return out;
  }
  function uGranici(pts) {   // najduži neprekinut dio unutar odjela
    const g = par.g; if (!g) return pts; let naj = [], t = [];
    for (const p of pts) { if (turf.booleanPointInPolygon([p.lo, p.la], g)) t.push(p); else { if (t.length > naj.length) naj = t; t = []; } }
    return t.length > naj.length ? t : naj;
  }
  function razmak(latlng, tacno) {
    const P = par.baza, la0 = P[0].la, kx = M * Math.cos(la0 * Math.PI / 180), x = latlng.lng * kx, y = latlng.lat * M; let m = Infinity, s = 1;
    for (let i = 1; i < P.length; i++) { const ax = P[i - 1].lo * kx, ay = P[i - 1].la * M, dx = P[i].lo * kx - ax, dy = P[i].la * M - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (q < m) { m = q; s = dx * (y - ay) - dy * (x - ax) > 0 ? -1 : 1; } }
    return s * (+otkucano || (tacno ? Math.round(m) : Math.max(5, Math.round(m / 5) * 5)));
  }
  function paralelna() {
    const v = vlake[_vsdSel]; if (!on() || !v || _vsdPen || par || v.pts.length < 2) return;
    par = { v, baza: _dpSimplifyGeo(v.pts, 2), g: granica(), pts: [], sloj: null, kur: null }; otkucano = '';
    _vsdRender(); map.getContainer().classList.add('vsd-pen');
    if (zadnji) parCrtaj(zadnji, false);
    showToast('Pomjeri miša na stranu i razmak, pa klikni. Možeš i upisati metre. Esc odustaje.');
  }
  function parCrtaj(latlng, tacno) {
    par.d = razmak(latlng, tacno); par.pts = _dpSimplifyGeo(uGranici(pomakni(par.baza, par.d)), 1);
    const ll = par.pts.map(p => [p.la, p.lo]);
    if (!par.sloj) par.sloj = L.polyline(ll, { color: getBojaVlake(), weight: 3, dashArray: '8 6', interactive: false, pane: 'vlakeLines', renderer: _zivaRenderer('vlakeLines') }).addTo(map); else par.sloj.setLatLngs(ll);
    kursor(latlng, Math.abs(par.d) + ' m od ' + par.v.nm, par.pts.length > 1 ? 'dužina ' + fmtL(calcL(par.pts)) : 'ovdje ne staje u odjel');
  }
  function kursor(ll, a, b) {
    if (!par.kur) par.kur = L.marker(ll, { interactive: false, keyboard: false, zIndexOffset: 900, icon: L.divIcon({ className: 'vsd-kur', iconSize: [0, 0], html: '<div><b></b><span></span></div>' }) }).addTo(map); else par.kur.setLatLng(ll);
    const e = par.kur.getElement(); e.querySelector('b').textContent = a; e.querySelector('span').textContent = b;
  }
  function parKraj() { if (!par) return null; const x = par; par = null; otkucano = ''; [x.sloj, x.kur].forEach(l => l && map.removeLayer(l)); if (_vsdOn) _vsdRender(); return x; }
  async function parPostavi() {
    if (par.pts.length < 2) { showToast('Na tom razmaku vlaka ne staje u odjel'); return; }
    const pts = par.pts; parKraj(); _vsdPitam = true; let ime = null;
    try { ime = await _vsdPitajIme(null, 'T' + _nextMainBr()); } finally { _vsdPitam = false; }
    if (!ime || !_vsdOn) return;
    const i = _vsdKreiraj(ime.nm, ime.br, 0, null, getBojaVlake(), -1), v = vlake[i];
    v.pts = pts; v.poly.setLatLngs(pts.map(p => [p.la, p.lo]));
    updateVlakaLabel(i); sbFlushVlaka(i); _saveLocalVlake(); rndList(); updProjStats(); _vsdSelect(i, false);
  }

  // ── Način crtanja: prave dionice, trasa po nagibu, slobodna ruka ───────────
  let nacin = 'prava', trasaPct = 0, trasaKes = null, potez = null, potezT = 0, demK = '';
  const PCT = [8, 10, 12, 15, 18, 20, 25];
  const pct = () => { if (!trasaPct) { const n = +(localStorage.getItem('tvlake_vsd_trasa_pct') || 0); trasaPct = PCT.includes(n) ? n : 15; } return trasaPct; };
  function nacinHtml() {
    if (!on()) return '';
    return `<div class="vsd-nacin"><div class="vsd-chips" role="group" aria-label="Način crtanja">${cip(nacin === 'prava', "StudioD.nacin('prava')", 'Tačka po tačka', 'Klik je tačka, između su prave dionice')}${cip(nacin === 'nagib', "StudioD.nacin('nagib')", 'Po nagibu', 'Trasa do miša koja ne prelazi zadani nagib (T)')}${cip(nacin === 'ruka', "StudioD.nacin('ruka')", 'Slobodna ruka', 'Drži lijevo dugme miša i vuci (S)')}</div>`
      + (nacin === 'nagib' ? `<label class="vsd-pct">Najveći nagib <select onchange="StudioD.granicaTrase(this.value)" aria-label="Najveći nagib trase">${PCT.map(n => `<option value="${n}"${n === pct() ? ' selected' : ''}>${n} %</option>`).join('')}</select><small>procjena iz modela terena (~30 m)</small></label>` : '') + '</div>';
  }
  function postaviNacin(n) { nacin = n === nacin && n !== 'prava' ? 'prava' : n; otkucano = ''; trasaKes = null; if (nacin === 'nagib') ucitajTeren(); _vsdRender(); osvjezi(); }
  function granicaTrase(v) { if (!PCT.includes(+v)) return; trasaPct = +v; try { localStorage.setItem('tvlake_vsd_trasa_pct', v); } catch (e) {} trasaKes = null; osvjezi(); document.activeElement?.blur?.(); }
  // Visine za cijeli vidljivi dio karte, da trasa ne čeka pločicu po pločicu
  function ucitajTeren() {
    const b = map.getBounds(), z = 14, x0 = Math.floor(_termLon2x(b.getWest(), z)), x1 = Math.floor(_termLon2x(b.getEast(), z)), y0 = Math.floor(_termLat2y(b.getNorth(), z)), y1 = Math.floor(_termLat2y(b.getSouth(), z));
    const k = [x0, x1, y0, y1].join(); if (k === demK || (x1 - x0 + 1) * (y1 - y0 + 1) > 6) return; demK = k;
    const n = 2 ** z, sv = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) sv.push(_msrDemElevTacka(Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + .5) / n))) * 180 / Math.PI, (x + .5) / n * 360 - 180).catch(() => null));
    Promise.all(sv).then(r => { trasaKes = null; if (r.every(h => h === null)) demK = ''; osvjezi(); });
  }
  // Najkraća trasa od A do B kojoj nijedna dionica ne prelazi granicu (A* na mreži poravnatoj sa pravcem A–B).
  // Oštri lomovi se kažnjavaju, jer ih traktor i forvarder teško prolaze.
  function trasa(a, b, granicaPct, visina) {
    const kx = M * Math.cos(a.la * Math.PI / 180), dx = (b.lo - a.lo) * kx, dy = (b.la - a.la) * M, d = Math.hypot(dx, dy);
    if (d < 25) return null;
    const N = Math.max(4, Math.min(60, Math.round(d / 10))), c = d / N, R = Math.max(6, Math.round(N * .7)), P = Math.max(4, Math.round(N * .25));
    const W = N + 1 + 2 * P, H = 2 * R + 1, ux = dx / d, uy = dy / d, V = new Float32Array(W * H).fill(NaN), g = new Float32Array(W * H).fill(Infinity), od = new Int32Array(W * H).fill(-1), gotovo = new Uint8Array(W * H);
    const xy = i => { const s = (i % W - P) * c, t = ((i / W | 0) - R) * c; return { la: a.la + (s * uy + t * ux) / M, lo: a.lo + (s * ux - t * uy) / kx }; };
    const vis = i => { if (V[i] !== V[i]) { const q = xy(i), h = visina(q.la, q.lo); V[i] = h === null ? -9999 : h; } return V[i]; };
    const S = R * W + P, C = R * W + P + N, max = granicaPct / 100;
    if (vis(S) === -9999 || vis(C) === -9999) return undefined;
    const POM = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { if ((x || y) && !(Math.abs(x) !== 1 && Math.abs(y) !== 1)) POM.push([x, y, Math.hypot(x, y) * c, Math.atan2(y, x)]); }
    const h = i => Math.max(Math.hypot(i % W - P - N, (i / W | 0) - R) * c, Math.abs(vis(i) - V[C]) / max);
    const hp = [], push = (f, i) => { let k = hp.push([f, i]) - 1; while (k) { const p = k - 1 >> 1; if (hp[p][0] <= hp[k][0]) break; [hp[p], hp[k]] = [hp[k], hp[p]]; k = p; } };
    const pop = () => { const t = hp[0], z = hp.pop(); if (hp.length) { hp[0] = z; let k = 0; for (;;) { let m = 2 * k + 1; if (m >= hp.length) break; if (m + 1 < hp.length && hp[m + 1][0] < hp[m][0]) m++; if (hp[k][0] <= hp[m][0]) break; [hp[m], hp[k]] = [hp[k], hp[m]]; k = m; } } return t; };
    const smjer = new Float32Array(W * H); g[S] = 0; push(h(S), S);
    while (hp.length) {
      const i = pop()[1]; if (gotovo[i]) continue; gotovo[i] = 1; if (i === C) break;
      const x = i % W, y = i / W | 0;
      for (const [px, py, l, ug] of POM) {
        const nx = x + px, ny = y + py; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (gotovo[j]) continue; const hj = vis(j); if (hj === -9999 || Math.abs(hj - V[i]) / l > max) continue;
        let k = 0; if (i !== S) { let q = Math.abs(ug - smjer[i]); if (q > Math.PI) q = 2 * Math.PI - q; k = q > 1.75 ? 90 : q > 1.2 ? 30 : q * 2; }
        const n = g[i] + l + k; if (n < g[j]) { g[j] = n; od[j] = i; smjer[j] = ug; push(n + h(j), j); }
      }
    }
    if (od[C] < 0) return null;
    const put = []; for (let i = C; i !== -1; i = od[i]) put.push(xy(i)); put.reverse();
    // Ispravljanje ne smije vratiti strminu: ako je prekorači, uzima se finija linija
    for (const e of [c * .6, c * .3, 0]) { const q = e ? _dpSimplifyGeo(put, e) : put; if (!e || najveci(q, visina) <= granicaPct + 1.5) return q.slice(1, -1); }
  }
  // Najveći nagib duž linije, mjeren na komadima od ~20 m (kraće je ispod tačnosti modela)
  function najveci(L_, visina) {
    let m = 0; for (let i = 1; i < L_.length; i++) { const a = L_[i - 1], b = L_[i], l = dst(a.la, a.lo, b.la, b.lo), n = Math.max(1, Math.round(l / 20)); if (l < 12) continue;
      for (let j = 0; j < n; j++) { const f = t => visina(a.la + (b.la - a.la) * t, a.lo + (b.lo - a.lo) * t), x = f(j / n), y = f((j + 1) / n); if (x !== null && y !== null) m = Math.max(m, Math.abs(y - x) / (l / n) * 100); } }
    return m;
  }
  function put(a, b) {
    if (!on() || nacin !== 'nagib' || otkucano) return null;
    if (dst(a.la, a.lo, b.la, b.lo) < 25) return null;
    const k = [a.la, a.lo, b.la, b.lo, pct()].join();
    if (trasaKes?.k !== k) { const q = trasa(a, b, pct(), _vsdVisina); if (q === undefined) ucitajTeren(); trasaKes = { k, q, max: q ? Math.round(najveci([a, ...q, b], _vsdVisina)) : 0 }; }
    return trasaKes.q || null;
  }
  function tekst(d, uk, q) {
    if (!on() || nacin !== 'nagib' || otkucano || !trasaKes || d < 25) return null;
    if (q) return { seg: fmtL(d) + ' · najviše ' + trasaKes.max + ' %', uk: 'ukupno ' + fmtL(uk + d), strmo: false };
    return { seg: fmtL(d) + ' pravo', uk: trasaKes.q === undefined ? 'visine terena se učitavaju' : 'nema trase do ' + pct() + ' %', strmo: trasaKes.q === null };
  }
  // Slobodna ruka: pritisnut miš crta, pušten završava potez; cijeli potez je jedan korak za Poništi
  function nacinPrimijeni() {
    const ruka = on() && nacin === 'ruka' && _vsdPen && !_vsdLagerMod;
    if (ruka) map.dragging.disable(); else if (!map.dragging.enabled()) map.dragging.enable();
  }
  function rukaDolje(e) {
    if (!on() || nacin !== 'ruka' || !_vsdPen || par || _vsdPitam || e.originalEvent.button || e.originalEvent.target.closest?.('.vsd-h,.vsd-m')) return;
    potez = { t: [e.latlng], o: e.containerPoint, on: false };
  }
  function rukaMis(e) {
    if (!potez) return false;
    if (!(e.originalEvent.buttons & 1)) { rukaGore(); return true; }
    if (!potez.on && e.containerPoint.distanceTo(potez.o) < 6) return true;
    potez.on = true; const z = potez.t.at(-1); if (map.latLngToContainerPoint(z).distanceTo(e.containerPoint) >= 3) potez.t.push(e.latlng);
    const v = vlake[_vsdSel], kraj = v?.pts.at(-1), ll = [...(kraj ? [[kraj.la, kraj.lo]] : []), ...potez.t];
    if (!potez.s) { _vsdClearPreview(); potez.s = L.polyline(ll, { color: v.color, weight: 3, interactive: false, pane: 'vlakeLines', renderer: _zivaRenderer('vlakeLines') }).addTo(map); } else potez.s.setLatLngs(ll);
    return true;
  }
  function rukaGore() {
    const x = potez; potez = null; if (!x) return; if (x.s) map.removeLayer(x.s);
    const v = vlake[_vsdSel]; if (!x.on || !v || !_vsdPen) return;
    potezT = Date.now();
    const red = _vsdIst.length, prazna = !v.pts.length;
    const mpp = map.distance(map.containerPointToLatLng([0, 0]), map.containerPointToLatLng([1, 0]));
    const q = _dpSimplifyGeo(x.t.map(p => ({ la: p.lat, lo: p.lng })), Math.max(1, Math.min(5, mpp * 1.5)));
    if (prazna) _vsdDodajTacku(L.latLng(q[0].la, q[0].lo), false); else _vsdZapamti(v);
    const z = v.pts.at(-1), pocni = prazna || dst(z.la, z.lo, q[0].la, q[0].lo) < 3 ? 1 : 0;   // potez počet na kraju vlake ne duplira tačku
    q.slice(pocni, -1).forEach(p => v.pts.push({ la: p.la, lo: p.lo, al: 0 }));
    const kr = _vsdResolve(L.latLng(q.at(-1).la, q.at(-1).lo), false); v.pts.push({ la: kr.la, lo: kr.lo, al: kr.al || 0 });
    if (prazna && _vsdIst.length > red + 1) _vsdIst.length = red + 1;
    v.poly.setLatLngs(v.pts.map(p => [p.la, p.lo])); scheduleVlakaSave(_vsdSel); updateVlakaLabel(_vsdSel); rndList(); updProjStats(); _vsdRender();
  }

  // ── Miš, tipke, upis dužine ────────────────────────────────────────────────
  function mis(e) { zadnji = e.latlng; if (rukaMis(e)) return true; if (!par) return false; parCrtaj(e.latlng, e.originalEvent?.shiftKey); return true; }
  function klik(e) { if (Date.now() - potezT < 350) return true; if (!par) return false; parCrtaj(e.latlng, e.originalEvent?.shiftKey); parPostavi(); return true; }
  // Upisana dužina: smjer daje miš, dužinu broj
  function duzina(r, zadnja) {
    if (!on() || !otkucano || par || !zadnja) return r;
    const kx = Math.cos(zadnja.la * Math.PI / 180), dx = (r.lo - zadnja.lo) * kx, dy = r.la - zadnja.la, l = Math.hypot(dx, dy); if (!l) return r;
    const f = +otkucano / M / l; return { la: zadnja.la + dy * f, lo: zadnja.lo + dx * f / kx, al: 0, snap: null };
  }
  function osvjezi() { const e = zadnji && { latlng: zadnji }; if (!e) return; if (par) parCrtaj(zadnji, false); else if (_vsdPen) _vsdMoveCrtaj(e); }
  function tipka(e) {
    if (!on()) return false; const k = e.key;
    if (par && k === 'Escape') { parKraj(); return true; }
    if (_vsdPen || par) {
      if (/^\d$/.test(k)) { if (otkucano.length < 4 && (otkucano || k !== '0')) otkucano += k; osvjezi(); return true; }
      if (otkucano && k === 'Backspace') { otkucano = otkucano.slice(0, -1); osvjezi(); return true; }
      if (otkucano && k === 'Escape') { otkucano = ''; osvjezi(); return true; }
      if (k === 'Enter' && par) { parPostavi(); return true; }
      if (k === 'Enter' && otkucano && zadnji && vlake[_vsdSel]?.pts.length) { _vsdDodajTacku(zadnji, false); return true; }
      if (par) return !(e.ctrlKey || e.metaKey);
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const f = { u: () => pok.dij?.length && nepokriveno(), i: () => sloj('kont'), p: () => !_vsdPen && paralelna(), r: () => !_vsdPen && okreni(), t: () => postaviNacin('nagib'), s: () => postaviNacin('ruka') }[k.toLowerCase()];
    if (!f) return false; f(); return true;
  }
  const teren = () => { if (nacin === 'nagib') ucitajTeren(); };
  // Prelaz mišem preko reda istakne liniju na karti
  function panel(el) {
    map.on('mousedown', rukaDolje); map.on('mouseup', rukaGore); map.on('moveend', teren);
    let h = null; const stil = (i, x) => { if (i !== null && i !== _vsdSel) _vsdSelStil(i, x); };
    el.addEventListener('mouseover', e => { const r = e.target.closest('.vsd-li'), i = r ? +r.dataset.i : null; if (i === h) return; stil(h, false); h = i; stil(h, true); });
    el.addEventListener('mouseleave', () => { stil(h, false); h = null; });
  }
  function redNagib(v) { if (!on() || v.pts.length < 2) return ''; let n = null; try { n = _vlNagib(v, calcL(v.pts)); } catch (e) {} return n ? `<span class="meta ng" title="Prosječan i najveći nagib">${Math.round(n.avg)} / ${n.max} %</span>` : ''; }
  function kraj() {
    parKraj(); posao++; map.off('mousedown', rukaDolje); map.off('mouseup', rukaGore); map.off('moveend', teren); if (potez?.s) map.removeLayer(potez.s); potez = null; nacin = 'prava'; trasaKes = null; demK = ''; if (!map.dragging.enabled()) map.dragging.enable(); if (pokSloj) { map.removeLayer(pokSloj); pokSloj = null; } pok = { k: '', stanje: '' }; otkucano = '';
    upaljeno.forEach(id => _ovlState[id] && _instToggle(id, false)); upaljeno.clear();   // sloj koji je korisnik upalio ranije ostaje
  }
  root.StudioD = { html, radnjeHtml, redNagib, panel, tipka, mis, klik, duzina, pogled, sloj, nepokriveno, dio, granice, paralelna, okreni, kraj, pomakni, nacin: postaviNacin, nacinHtml, nacinPrimijeni, granicaTrase, put, tekst, trasa, najveci,
    on, radi: () => !!par, otkucano: () => otkucano, tacka: () => { otkucano = ''; }, odustani: () => !!parKraj(), stanje: () => pok };
})(window);
