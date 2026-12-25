// Studio vlaka na desktopu (v6.5.8): pokrivenost odjela, okretanje smjera, upis dužine, slojevi terena.
// Na telefonu se ništa odavde ne prikazuje; Studio se ovamo javlja samo kroz StudioD.
'use strict';
(function (root) {
  const on = () => typeof _vsdOn !== 'undefined' && _vsdOn && !!root.Desktop?.aktivan();
  const esc = s => _escHtml(String(s)), br1 = n => n.toFixed(1).replace('.', ',');
  const M = 111195;
  let otkucano = '', zadnji = null, upaljeno = new Set(), posao = 0;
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

  // ── Izabrana vlaka: smjer ──────────────────────────────────────
  function radnjeHtml(v) {
    if (!on() || !v || v.pts.length < 2) return '';
    return `<button type="button" class="vsd-b" onclick="StudioD.okreni()" ${v.kr ? 'disabled' : ''} title="${v.kr ? 'Krak uvijek počinje na svojoj vlaci' : 'Zamijeni početak i kraj (R)'}">⇄ Okreni<kbd>R</kbd></button>`;
  }
  function okreni() {
    const v = vlake[_vsdSel]; if (!v || _vsdPen) return;
    if (v.kr) { showToast('Krak uvijek počinje na svojoj vlaci'); return; }
    const dj = _vsdDjeca(v), n = v.pts.length; _vsdZapamti(v);
    const prekid = v.pts.map(p => !!p.gap);
    v.pts.forEach(p => { delete p.gap; }); v.pts.reverse();
    prekid.forEach((g, i) => { if (g && i) v.pts[n - i].gap = true; });   // prekid je između dvije tačke, ne na tački
    dj.forEach(k => { if (Number.isInteger(k.junctionOnParent)) { k.junctionOnParent = n - 1 - k.junctionOnParent; scheduleVlakaSave(vlake.indexOf(k)); } });
    if (_lag2(v)) { _vsdIst.at(-1).lag = [v.lager, v.lagerPt]; const l = v.lager; v.lager = _lag2(v); v.lagerPt = _lagPtNovo(v, null, l); }   // lager na svakom kraju ostaje na svom putu
    _vsdPoslijeIzmjene(v); _vsdRender(); showToast(v.nm + ': početak i kraj su zamijenjeni');
  }
  // ── Uređivanje snimljene vlake (v6.7.5): izbor tačaka, brisanje dijela, uglačavanje ──
  // GPS vlaka ima stotine tačaka, pa pomjeranje i brisanje jedne po jedne nije dovoljno.
  // Klik bira tačku, Shift+klik dio do nje. Tačka u kojoj počinje krak uvijek ostaje na svom mjestu.
  let izb = null, izbSloj = null, ugl = null, uglSloj = null;
  const skini = l => { if (l) map.removeLayer(l); return null; };
  const linija = (pts, st) => L.polyline(pts.map(p => [p.la, p.lo]), { pane: 'vlakeLines', renderer: _vlakeRenderer, interactive: false, ...st }).addTo(map);
  function izbor() {   // svaka druga izmjena vlake (pomjeranje broja tačaka, Poništi, druga vlaka) poništava izbor
    const v = vlake[_vsdSel];
    return izb && izb.v === v && !_vsdPen && izb.n === v.pts.length ? { v, a: Math.min(izb.a, izb.b), b: Math.max(izb.a, izb.b) } : null;
  }
  function rucka(m, k) {
    if (!on()) return;
    m.options.title = 'Povuci da pomjeriš · klik bira · Shift+klik bira dio · desni klik briše';
    const el = m.getElement?.(), s = izbor(); if (el) { el.title = m.options.title; if (s && k >= s.a && k <= s.b) el.classList.add('izb'); }
    m.on('click', e => {
      L.DomEvent.stop(e); const v = vlake[_vsdSel], s = izbor(), jos = s && e.originalEvent?.shiftKey;
      if (!jos && s && s.a === k && s.b === k) izb = null; else izb = { v, n: v.pts.length, a: jos ? izb.a : k, b: k };
      _vsdRender();
    });
  }
  const zast = v => new Set(_vsdDjeca(v).map(x => x.junctionOnParent));
  function brisivih(s) { const z = zast(s.v); let n = 0; for (let k = s.a; k <= s.b; k++) if (!z.has(k) && !(k === 0 && s.v.kr > 0)) n++; return n; }
  // Zamjena tačaka uz krakove: novi niz nosi iste objekte na čvorištima, pa se indeks početka kraka nađe ponovo.
  function zamijeni(v, nove) {
    const dj = _vsdDjeca(v).map(x => [x, v.pts[x.junctionOnParent]]);
    _vsdZapamti(v); v.pts = nove;
    dj.forEach(([x, t]) => { const j = t ? nove.indexOf(t) : -1; if (j >= 0 && j !== x.junctionOnParent) { x.junctionOnParent = j; scheduleVlakaSave(vlake.indexOf(x)); } });
    _vsdPoslijeIzmjene(v);
  }
  function brisiIzbor() {
    const s = izbor(); if (!s) return;
    const z = zast(s.v), nove = s.v.pts.filter((p, k) => k < s.a || k > s.b || z.has(k) || (k === 0 && s.v.kr > 0));
    if (nove.length < 2) { showToast('Vlaka mora imati bar 2 tačke. Cijelu vlaku briše „Obriši“'); return; }
    const n = s.v.pts.length - nove.length; if (!n) { showToast('Ovdje počinje krak, tačka se može samo pomjeriti'); return; }
    izb = null; zamijeni(s.v, nove); _vsdRender(); showToast(n === 1 ? 'Tačka obrisana (Ctrl+Z vraća)' : 'Obrisano tačaka: ' + n + ' (Ctrl+Z vraća)');
  }
  // Uglačavanje između čvorišta, da spojevi krakova i krajevi ostanu tačno gdje jesu.
  function uglacaj(pts, stoje, a, b, krug, eps) {
    const m = [a, ...[...stoje].filter(k => k > a && k < b).sort((x, y) => x - y), b], out = pts.slice(0, a + 1);
    for (let i = 1; i < m.length; i++) {
      const dio = pts.slice(m[i - 1], m[i] + 1), kraj = pts[m[i]];
      const g = dio.length > 2 ? _uglObradi(dio, krug, eps).slice(1) : [kraj];
      const sred = g.filter(p => p !== kraj && !(p.la === kraj.la && p.lo === kraj.lo)); out.push(...sred, kraj);
    }
    return out.concat(pts.slice(b + 1));
  }
  function uglNovo() {
    const v = ugl && vlake[_vsdSel]; if (!v || ugl.v !== v || _vsdPen || v.pts.length !== ugl.n) return null;
    return { v, nove: uglacaj(v.pts, zast(v), ugl.a, ugl.b, ugl.krug, ugl.eps) };
  }
  function uglOtvori() {
    const v = vlake[_vsdSel]; if (!on() || !v || _vsdPen) return;
    if (ugl) { ugl = null; _vsdRender(); return; }
    const s = izbor(), a = s && s.b - s.a > 1 ? s.a : 0, b = s && s.b - s.a > 1 ? s.b : v.pts.length - 1;
    if (b - a < 2) { showToast('Premalo tačaka za uglačavanje'); return; }
    ugl = { v, n: v.pts.length, a, b, krug: 5, eps: 2 }; _vsdRender();
  }
  function uglPregled() {
    uglSloj = skini(uglSloj); const r = uglNovo(), e = document.getElementById('vsd-ugl-info'); if (!r) return;
    uglSloj = L.layerGroup([linija(r.nove, { color: '#fff', weight: 7, opacity: .9 }), linija(r.nove, { color: '#a21caf', weight: 3.5, opacity: 1 })]).addTo(map);
    if (e) e.textContent = _uglInfoTxt(r.v.pts, r.nove);
  }
  function uglPostavi(k, x) { if (!ugl) return; ugl[k] = +x; const e = document.getElementById('vsd-ugl-' + k); if (e) e.textContent = +x ? x + ' m' : 'isklj.'; uglPregled(); }
  function uglPrimijeni() {
    const r = uglNovo(); if (!r) return; const n = r.v.pts.length - r.nove.length; ugl = izb = null;
    zamijeni(r.v, r.nove); _vsdRender(); showToast(n ? 'Uglačano, tačaka manje: ' + n + ' (Ctrl+Z vraća)' : 'Nema šta uglačati');
  }
  function urediHtml(v) {
    if (!on() || !v || _vsdPen || v.pts.length < 2) return '';
    if (uglNovo()) {
      const kl = (k, t, do_, tit) => `<label title="${tit}"><span>${t}</span><input type="range" min="0" max="${do_}" step="0.5" value="${ugl[k]}" oninput="StudioD.uglPostavi('${k}',this.value)" aria-label="${t}"><b id="vsd-ugl-${k}">${ugl[k] ? ugl[k] + ' m' : 'isklj.'}</b></label>`;
      return `<div class="vsd-uredi vsd-ugl"><strong>Ugladi ${ugl.a || ugl.b < ugl.n - 1 ? 'izabrani dio' : _escHtml(v.nm)}</strong>${kl('krug', 'Vraćanje i stajanje', 15, 'Skuplja petlje i gomilu tačaka na jednom mjestu')}${kl('eps', 'Sitno krivudanje', 8, 'Izbacuje tačke koje od linije odstupaju manje od ovoga')}
        <small id="vsd-ugl-info"></small><div><button type="button" class="vsd-b ok" onclick="StudioD.uglPrimijeni()">✓ Primijeni</button><button type="button" class="vsd-b" onclick="StudioD.ugladi()">Odustani</button></div></div>`;
    }
    const s = izbor();
    if (!s) return `<div class="vsd-uredi"><button type="button" class="vsd-b" onclick="StudioD.ugladi()" title="Ispravi krivudanje GPS snimka (G)">〰 Ugladi<kbd>G</kbd></button><small>Klik na tačku je bira, Shift+klik bira dio do nje</small></div>`;
    const n = brisivih(s), vise = s.b > s.a;
    return `<div class="vsd-uredi"><strong>${vise ? 'Izabran dio · ' + (s.b - s.a + 1) + ' tač. · ' + fmtL(calcL(v.pts.slice(s.a, s.b + 1))) : 'Izabrana tačka ' + (s.a + 1) + ' od ' + v.pts.length}</strong>
      <div><button type="button" class="vsd-b war" onclick="StudioD.brisiIzbor()" ${n ? '' : 'disabled title="Ovdje počinje krak"'}>🗑 ${vise ? 'Obriši dio' : 'Obriši tačku'}<kbd>Del</kbd></button>${s.b - s.a > 1 ? '<button type="button" class="vsd-b" onclick="StudioD.ugladi()">〰 Ugladi dio<kbd>G</kbd></button>' : ''}<button type="button" class="vsd-b" onclick="StudioD.bezIzbora()">Poništi izbor</button></div></div>`;
  }
  function bezIzbora() { izb = null; _vsdRender(); }
  function urediCrtaj() {
    izbSloj = skini(izbSloj); uglSloj = skini(uglSloj);
    if (izb && !izbor()) izb = null; if (ugl && !uglNovo()) ugl = null;
    const s = izbor(); if (s && s.b > s.a && !ugl) izbSloj = linija(s.v.pts.slice(s.a, s.b + 1), { color: '#fde047', weight: 9, opacity: .75 });
    if (ugl) uglPregled();
  }
  function urediTipka(k) {
    if (_vsdPen) return false;
    if (k === 'Escape' && (ugl || izbor())) { if (ugl) ugl = null; else izb = null; _vsdRender(); return true; }
    if (k === 'Enter' && ugl) { uglPrimijeni(); return true; }
    if (k === 'Delete' && izbor()) { brisiIzbor(); return true; }
    if ((k === 'g' || k === 'G') && vlake[_vsdSel]) { uglOtvori(); return true; }
    return false;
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
    if (!on() || nacin !== 'ruka' || !_vsdPen || _vsdPitam || e.originalEvent.button || e.originalEvent.target.closest?.('.vsd-h,.vsd-m')) return;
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
  function mis(e) { zadnji = e.latlng; return rukaMis(e); }
  function klik() { return Date.now() - potezT < 350; }
  // Upisana dužina: smjer daje miš, dužinu broj
  function duzina(r, zadnja) {
    if (!on() || !otkucano || !zadnja) return r;
    const kx = Math.cos(zadnja.la * Math.PI / 180), dx = (r.lo - zadnja.lo) * kx, dy = r.la - zadnja.la, l = Math.hypot(dx, dy); if (!l) return r;
    const f = +otkucano / M / l; return { la: zadnja.la + dy * f, lo: zadnja.lo + dx * f / kx, al: 0, snap: null };
  }
  function osvjezi() { const e = zadnji && { latlng: zadnji }; if (!e) return; if (_vsdPen) _vsdMoveCrtaj(e); }
  function tipka(e) {
    if (!on()) return false; const k = e.key;
    if (_vsdPen) {
      if (/^\d$/.test(k)) { if (otkucano.length < 4 && (otkucano || k !== '0')) otkucano += k; osvjezi(); return true; }
      if (otkucano && k === 'Backspace') { otkucano = otkucano.slice(0, -1); osvjezi(); return true; }
      if (otkucano && k === 'Escape') { otkucano = ''; osvjezi(); return true; }
      if (k === 'Enter' && otkucano && zadnji && vlake[_vsdSel]?.pts.length) { _vsdDodajTacku(zadnji, false); return true; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (urediTipka(k)) return true;
    const f = { u: () => pok.dij?.length && nepokriveno(), i: () => sloj('kont'), r: () => !_vsdPen && okreni(), t: () => postaviNacin('nagib'), s: () => postaviNacin('ruka') }[k.toLowerCase()];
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
    izb = ugl = null; izbSloj = skini(izbSloj); uglSloj = skini(uglSloj); posao++; map.off('mousedown', rukaDolje); map.off('mouseup', rukaGore); map.off('moveend', teren); if (potez?.s) map.removeLayer(potez.s); potez = null; nacin = 'prava'; trasaKes = null; demK = ''; if (!map.dragging.enabled()) map.dragging.enable(); if (pokSloj) { map.removeLayer(pokSloj); pokSloj = null; } pok = { k: '', stanje: '' }; otkucano = '';
    upaljeno.forEach(id => _ovlState[id] && _instToggle(id, false)); upaljeno.clear();   // sloj koji je korisnik upalio ranije ostaje
  }
  root.StudioD = { uglacava: () => !!ugl, rucka, urediHtml, urediCrtaj, uglacaj, ugladi: uglOtvori, uglPostavi, uglPrimijeni, brisiIzbor, bezIzbora, html, radnjeHtml, redNagib, panel, tipka, mis, klik, duzina, pogled, sloj, nepokriveno, dio, granice, okreni, kraj, nacin: postaviNacin, nacinHtml, nacinPrimijeni, granicaTrase, put, tekst, trasa, najveci,
    on, otkucano: () => otkucano, tacka: () => { otkucano = ''; }, stanje: () => pok };
})(window);
