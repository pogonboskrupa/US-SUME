// Desktop alati (miš + širina ≥ 1000 px): komandna tražilica (Ctrl+K), tabela vlaka, statusna traka sa
// koordinatama kursora, desni klik na karti, prevlačenje fajlova, širina panela, prečice na tastaturi.
// Na telefonu se ne pravi nijedan element i ne kači nijedan slušalac osim provjere širine.
(function (root) {
  'use strict';
  const MQ = '(min-width:1000px) and (hover:hover) and (pointer:fine)', mq = root.matchMedia ? root.matchMedia(MQ) : { matches: false };
  const $ = id => document.getElementById(id), esc = s => _escHtml(String(s ?? ''));
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  const ic = n => '<svg class="ic" aria-hidden="true"><use href="#ic-' + n + '"/></svg>';
  const cuvaj = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, citaj = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const karta = fn => { if (_activeTab !== 'karta') switchTab('karta'); setTimeout(fn, 80); };
  const broj = (v, d = 0) => Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '';
  let gotovo = false;

  // ── Komandna tražilica ─────────────────────────────────────────────────────
  // Koordinate: "6355582 4973547" (GK Y X) ili "44.9 16.1" (širina dužina).
  function koordinate(q) {
    const n = (q.match(/-?\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.'));
    if (n.length !== 2 || /[a-z]/i.test(q)) return null;
    if (n[0] > 5e6 && n[0] < 8e6 && n[1] > 4e6 && n[1] < 6e6) { try { const w = mgiToWgs(n[0], n[1]); return { la: w[0], lo: w[1] }; } catch (e) { return null; } }
    return Math.abs(n[0]) <= 90 && Math.abs(n[1]) <= 180 && /[.,]/.test(q) ? { la: n[0], lo: n[1] } : null;
  }
  function stavke(q) {
    const t = norm(q), rijeci = t.split(/\s+/).filter(Boolean), r = [];
    const ima = x => { const n = norm(x); return rijeci.every(w => n.includes(w)); };
    const k = koordinate(q);
    if (k) r.push({ g: 'Karta', n: 'Idi na koordinate', o: k.la.toFixed(5) + ', ' + k.lo.toFixed(5), f: () => karta(() => map.setView([k.la, k.lo], Math.max(map.getZoom(), 16))) });
    document.querySelectorAll('#tab-bar .tab-btn').forEach(b => { const n = b.textContent.trim(); if (b.offsetParent && n !== 'Meni' && ima(n)) r.push({ g: 'Otvori', n, f: () => b.click() }); });
    if (!t || ima('tabela vlaka')) if (_aktivniProjektId) r.push({ g: 'Otvori', n: 'Tabela vlaka', o: 'B', f: () => tabela(true) });
    if ((!t || ima('uzduzni profil vlake nagib visina')) && _aktivniProjektId) r.push({ g: 'Otvori', n: 'Uzdužni profil', o: 'V', f: () => profil(true) });
    if (t) {
      (_projekti || []).filter(p => ima('odjel ' + p.odjel + ' ' + (p.gj || ''))).slice(0, 8).forEach(p => r.push({ g: 'Projekti', n: 'Odjel ' + (p.odjel || '—'), o: p.gj, f: () => { switchTab('projekat'); showProjektDetalji(p.id); } }));
      vlake.map((v, i) => [v, i]).filter(([v]) => (!_aktivniProjektId || v.projektId === _aktivniProjektId) && ima('vlaka ' + v.nm + ' ' + (v.lager || ''))).slice(0, 8)
        .forEach(([v, i]) => r.push({ g: 'Vlake', n: v.nm, o: fmtL(calcL(v.pts)) + (v.lager ? ' · lager ' + v.lager : ''), f: () => showVlakaOnMap(i) }));
      try { root.GraniceTrazi.search(q).slice(0, 8).forEach(c => r.push({ g: 'Granice', n: root.GraniceTrazi.label(c) || c.l._kmlName || 'Poligon', o: c.k.name, f: () => karta(() => map.fitBounds(c.l.getBounds(), { padding: [60, 60], maxZoom: 17 })) })); } catch (e) {}
    }
    document.querySelectorAll('#menu-dropdown .mdrop-item').forEach(b => {
      if (b.hidden || b.style.display === 'none') return;
      const n = (b.querySelector('span:not(.mdrop-bedz)')?.textContent || b.textContent).trim().replace(/\s+/g, ' ');
      if (t ? ima(n + ' ' + (b.title || '') + ' ' + (b.dataset.kw || '')) : false) r.push({ g: 'Alati', n: b.title && b.title.length < 40 ? b.title : n, f: () => b.click() });
    });
    return r.slice(0, 30);
  }
  let lista = [], sel = 0;
  function crtajCmd() {
    const q = $('dsk-cmd-q').value; lista = stavke(q); sel = Math.min(sel, Math.max(0, lista.length - 1));
    let g = '';
    $('dsk-cmd-l').innerHTML = lista.length ? lista.map((x, i) => (x.g !== g ? '<div class="dc-g">' + esc(g = x.g) + '</div>' : '') +
      '<button type="button" role="option" aria-selected="' + (i === sel) + '" data-i="' + i + '"><b>' + esc(x.n) + '</b><small>' + esc(x.o || '') + '</small></button>').join('') : '<p>Ništa ne odgovara. Probaj broj odjela, naziv vlake, alat ili koordinate.</p>';
    $('dsk-cmd-l').querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }
  function cmd(on) {
    const m = $('dsk-cmd'); if (!m) return;
    m.hidden = !on; if (on) { sel = 0; $('dsk-cmd-q').value = ''; crtajCmd(); $('dsk-cmd-q').focus(); }
  }
  function pokreni(i) { const x = lista[i]; if (!x) return; cmd(false); try { x.f(); } catch (e) { showToast('Nije uspjelo: ' + e.message); } }

  // ── Tabela vlaka ───────────────────────────────────────────────────────────
  const KOL = [['nm', 'Vlaka'], ['vrsta', 'Vrsta'], ['duz', 'Dužina (m)', 1], ['dol', 'Do lagera (m)', 1], ['uspon', 'Uspon (m)', 1], ['prosj', 'Prosjek (%)', 1], ['max', 'Najveći (%)', 1], ['preko', 'Preko granice (m)', 1], ['lager', 'Lager'], ['gps', 'GPS (±m)', 1], ['tac', 'Tačaka', 1], ['ko', 'Projektant'], ['stanje', 'Stanje']];
  let tSort = ['nm', 1], tSel = new Set(), tRed = [], isticanje = null, zadnjiRed = -1;
  function podaci() {
    const pid = _aktivniProjektId; if (!pid) return [];
    const sve = _projektVlakeRows(pid);
    return sve.map(r => {
      const pts = r.pts || [], d = calcL(pts), moja = r.korisnik_id === sbUser?.id, v = (moja ? vlake.find(x => !x._tudja && x.projektId === pid && x.nm === r.nm) : vlake.find(x => x._tudja && x.sbId === r.id)) || null;
      const n = _projNagib(r, d), k = _vlKvalZa({ pts }), krak = /\./.test(String(r.nm || ''));
      return { r, v, pts, id: _projektVlakeIdentity(r), nm: r.nm || '', vrsta: krak ? 'krak' : 'vlaka', duz: d, dol: _vlDoLagera(r, sve).uk, uspon: pts.some(q => q.al) ? calcElev(pts).up : NaN, prosj: n ? n.avg : NaN, max: n ? n.max : NaN, preko: n ? n.prekoM : NaN,
        lager: _lagTxt(v || r), gps: k ? k.med : NaN, tac: pts.length, ko: moja ? _projektIme(sbUser.id) || 'ja' : r.ime || _projektIme(r.korisnik_id), stanje: v ? (_tabPending(v) ? 'čeka slanje' : 'na serveru') : 'na serveru' };
    });
  }
  function celija(x, [k, , num]) { const v = x[k]; return num ? (Number.isFinite(v) ? broj(v) : '—') : esc(v || '—'); }
  function crtajTabelu() {
    const t = $('dsk-tab'); if (!t || t.hidden) return;
    const q = norm($('dsk-tab-q').value), [k, s] = tSort, num = KOL.find(c => c[0] === k)[2], por = new Intl.Collator('bs', { numeric: true });
    tRed = podaci().filter(x => !q || norm([x.nm, x.vrsta, x.lager, x.ko, x.stanje].join(' ')).includes(q))
      .sort((a, b) => num ? (Number.isFinite(a[k]) ? Number.isFinite(b[k]) ? (a[k] - b[k]) * s : -1 : 1) : por.compare(a[k], b[k]) * s || por.compare(a.nm, b.nm));
    const ids = new Set(tRed.map(x => x.id)); tSel.forEach(i => ids.has(i) || tSel.delete(i));
    $('dsk-tab-t').innerHTML = '<thead><tr>' + KOL.map(c => '<th' + (c[2] ? ' class="n"' : '') + ' aria-sort="' + (c[0] === k ? s > 0 ? 'ascending' : 'descending' : 'none') + '"><button type="button" data-k="' + c[0] + '">' + c[1] + (c[0] === k ? s > 0 ? ' ↑' : ' ↓' : '') + '</button></th>').join('') + '</tr></thead><tbody>' +
      tRed.map((x, i) => '<tr data-i="' + i + '"' + (tSel.has(x.id) ? ' class="on"' : '') + '>' + KOL.map(c => '<td' + (c[2] ? ' class="n"' : '') + '>' + celija(x, c) + '</td>').join('') + '</tr>').join('') + '</tbody>';
    const iz = tSel.size ? tRed.filter(x => tSel.has(x.id)) : tRed, uk = iz.reduce((a, x) => a + x.duz, 0);
    $('dsk-tab-s').textContent = !_aktivniProjektId ? 'Izaberi projekat' : (tSel.size ? 'Izabrano ' + iz.length + ' od ' + tRed.length : tRed.length + ' vlaka i krakova') + ' · ' + fmtL(uk);
    $('dsk-tab-z').disabled = !iz.length; $('dsk-tab-c').disabled = !tRed.length;
  }
  function istakni(x) {
    if (isticanje) { map.removeLayer(isticanje); isticanje = null; }
    if (x && x.pts.length > 1) isticanje = L.polyline(x.pts.map(p => [p.la, p.lo]), { color: '#fde047', weight: 8, opacity: .6, interactive: false }).addTo(map);
  }
  function tabela(on) {
    const t = $('dsk-tab'); if (!t) return;
    t.hidden = !on; document.body.classList.toggle('dsk-tab-on', !!on); cuvaj('tvlake_dsk_tab', on ? '1' : '0'); $('dsk-tab-b')?.setAttribute('aria-pressed', String(!!on));
    if (on) crtajTabelu(); else istakni(null);
    setTimeout(() => map.invalidateSize({ pan: false }), 30);
  }
  function csv() {
    const c = v => /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v, red = (tSel.size ? tRed.filter(x => tSel.has(x.id)) : tRed);
    // Tačka-zarez i decimalni zarez: tako Excel na bs/hr postavkama čita brojeve.
    const txt = '\ufeff' + [KOL.map(k => k[1]), ...red.map(x => KOL.map(k => k[2] ? broj(x[k[0]], 1) : String(x[k[0]] || '')))].map(r => r.map(c).join(';')).join('\r\n');
    const p = _projekti.find(x => x.id === _aktivniProjektId), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'vlake_' + String(p?.odjel || 'odjel').replace(/[^\w-]+/g, '_') + '_' + todayStr() + '.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Lager se upisuje i direktno u tabeli i iz menija na vlaci; čuvanje je isto kao u popisu lagera Studija.
  const lagerMoze = v => !!v && v.pts.length >= 2 && (v.kr === 0 || v.naPutu);
  function lagerUpisi(v, t) {
    t = String(t ?? '').trim().slice(0, 12); const i = vlake.indexOf(v); if (i < 0 || t === (v.lager || '')) return;
    v.lager = t; updateVlakaLabel(i); sbFlushVlaka(i); _saveLocalVlake(); rndList(); if (_vsdOn) _vsdRender();
  }
  function lagerPolje(td, v) {
    const u = document.createElement('input'); let kraj = false; u.value = v.lager || ''; u.maxLength = 12; u.setAttribute('aria-label', 'Lager vlake ' + v.nm); td.textContent = ''; td.append(u); u.focus(); u.select();
    const z = ok => { if (kraj) return; kraj = true; const t = u.value; u.remove(); if (ok) lagerUpisi(v, t); crtajTabelu(); };
    u.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') z(true); else if (e.key === 'Escape') z(false); }; u.onblur = () => z(true);
  }

  // ── Uzdužni profil ─────────────────────────────────────────────────────────
  let prof = null, profTacka = null;
  function profVlaka() {
    if (_vsdOn) return _vsdSel !== null ? vlake[_vsdSel] : null;
    const x = tSel.size === 1 && !$('dsk-tab').hidden ? tRed.find(r => tSel.has(r.id)) : null;
    return x ? x.v || { nm: x.nm, pts: x.pts, projektId: _aktivniProjektId } : actI !== null ? vlake[actI] : null;
  }
  function profTackaSkloni() { if (profTacka) { map.removeLayer(profTacka); profTacka = null; } }
  function crtajProfil() {
    const k = $('dsk-prof'); if (!k || k.hidden) return;
    const v = profVlaka(), g = $('dsk-prof-g'), t = $('dsk-prof-t'); prof = null; profTackaSkloni();
    const p = v && v.pts.length > 1 ? _vlProfilZa(v.pts) : null;
    $('dsk-prof-n').textContent = v ? v.nm : 'Profil';
    if (!p) { t.textContent = ''; g.innerHTML = '<p>' + (!v ? 'Izaberi vlaku na karti, u listi ili u tabeli.' : v.pts.length < 2 ? 'Vlaka još nema dvije tačke.' : 'Visine terena se učitavaju. Bez interneta profil radi samo gdje je teren preuzet.') + '</p>'; return; }
    const W = Math.max(300, g.clientWidth), H = Math.max(60, g.clientHeight), L0 = 46, D = 18, L = p.s[p.s.length - 1], a = Math.min(...p.h), b = Math.max(...p.h), r = Math.max(b - a, 10), m = (a + b) / 2;
    const x = s => L0 + (W - L0 - 12) * s / L, y = h => 8 + (H - D - 8) * (1 - (h - m + r / 2) / r);
    let up = 0, dn = 0; for (let i = 1; i < p.h.length; i++) { const d = p.h[i] - p.h[i - 1]; d > 0 ? up += d : dn -= d; }
    const n = _vlNagib(v, calcL(v.pts)), kor = [50, 100, 200, 250, 500, 1000, 2000].find(q => L / q <= 9) || 5000, lin = p.s.map((s, i) => x(s).toFixed(1) + ',' + y(p.h[i]).toFixed(1)).join(' ');
    let o = ''; for (let s = 0; s <= L; s += kor) o += '<line x1="' + x(s) + '" x2="' + x(s) + '" y1="8" y2="' + (H - D) + '"/><text x="' + x(s) + '" y="' + (H - 5) + '" text-anchor="' + (s ? 'middle' : 'start') + '">' + Math.round(s) + '</text>';
    g.innerHTML = '<svg width="' + W + '" height="' + H + '" role="img" aria-label="Profil ' + esc(v.nm) + '">' + o + '<text x="' + (L0 - 6) + '" y="' + (y(b) + 4) + '" text-anchor="end">' + Math.round(b) + ' m</text><text x="' + (L0 - 6) + '" y="' + (y(a) + 4) + '" text-anchor="end">' + Math.round(a) + ' m</text>' +
      '<polygon points="' + x(0) + ',' + (H - D) + ' ' + lin + ' ' + x(L) + ',' + (H - D) + '"/><polyline points="' + lin + '"/><line id="dsk-prof-k" y1="8" y2="' + (H - D) + '" hidden/></svg>';
    const opis = fmtL(L) + ' · uspon ' + Math.round(up) + ' m · pad ' + Math.round(dn) + ' m' + (n ? ' · prosjek ' + Math.round(n.avg) + ' % · najveći ' + n.max + ' %' : '');
    t.textContent = opis; prof = { p, uz: _vlPreuzorkuj(v.pts, 10), L0, W, L, opis };
  }
  function profMis(e) {
    if (!prof) return; const r = $('dsk-prof-g').getBoundingClientRect(), s = Math.max(0, Math.min(1, (e.clientX - r.left - prof.L0) / (prof.W - prof.L0 - 12))) * prof.L;
    let i = 0; prof.p.s.forEach((q, j) => { if (Math.abs(q - s) < Math.abs(prof.p.s[i] - s)) i = j; });
    const u = prof.uz[i], k = $('dsk-prof-k'), px = prof.L0 + (prof.W - prof.L0 - 12) * prof.p.s[i] / prof.L; if (!u) return;
    k.removeAttribute('hidden'); k.setAttribute('x1', px); k.setAttribute('x2', px);
    $('dsk-prof-t').textContent = Math.round(prof.p.s[i]) + ' m od početka · ' + Math.round(prof.p.h[i]) + ' m n.v.' + (prof.p.g[i] >= 0 ? ' · nagib ' + Math.round(prof.p.g[i]) + ' %' : '');
    if (!profTacka) profTacka = root.L.marker([u.la, u.lo], { interactive: false, keyboard: false, zIndexOffset: 950, icon: root.L.divIcon({ className: 'dsk-pt', iconSize: [14, 14], iconAnchor: [7, 7] }) }).addTo(map); else profTacka.setLatLng([u.la, u.lo]);
    return u;
  }
  function profil(on) {
    const k = $('dsk-prof'); if (!k) return; if (on === undefined) on = k.hidden;
    k.hidden = !on; document.body.classList.toggle('dsk-prof-on', !!on); cuvaj('tvlake_dsk_prof', on ? '1' : '0'); $('dsk-prof-b')?.setAttribute('aria-pressed', String(!!on));
    if (on) crtajProfil(); else profTackaSkloni();
    setTimeout(() => { map.invalidateSize({ pan: false }); crtajProfil(); }, 30);
  }

  // ── Prethodni / sljedeći prikaz karte ──────────────────────────────────────
  let pog = [], pogI = -1, pogT = 0, pogIde = false;
  function pogPamti() {
    clearTimeout(pogT); pogT = setTimeout(() => {
      if (pogIde) { pogIde = false; return; } if (document.body.matches('.explorer-follow,.stampa-on')) return;
      const c = map.getCenter(), z = map.getZoom(), p = pog[pogI]; if (p && p.z === z && map.latLngToContainerPoint(p.c).distanceTo(map.getSize().divideBy(2)) < 40) return;
      pog = pog.slice(Math.max(0, pogI - 48), pogI + 1); pog.push({ c, z }); pogI = pog.length - 1; pogDugmad();
    }, 350);
  }
  function pogDugmad() { if ($('dsk-pn')) { $('dsk-pn').disabled = pogI < 1; $('dsk-pd').disabled = pogI >= pog.length - 1; } }
  function pogled(d) { const p = pog[pogI + d]; if (!p) return; pogI += d; pogIde = true; map.setView(p.c, p.z, { animate: false }); pogDugmad(); }

  // ── Statusna traka ─────────────────────────────────────────────────────────
  let mis = null, okvir = 0;
  function status() {
    okvir = 0; const c = mis || map.getCenter(), g = _tackaKoordTxt(c.lat, c.lng); if (!$('dsk-xy')) return;
    $('dsk-xy').textContent = g.oy + ' ' + _koordKratko(g.y) + '  ' + g.ox + ' ' + _koordKratko(g.x);
    let h = null; try { h = _nvDemSync(c.lat, c.lng); } catch (e) {}
    $('dsk-nv').textContent = Number.isFinite(h) ? Math.round(h) + ' m n.v.' : '';
  }
  const statusUskoro = () => { if (!okvir) okvir = requestAnimationFrame(status); };
  function stanje() {
    if (!$('dsk-raz')) return;
    $('dsk-raz').textContent = '1:' + ($('map-scale-val')?.textContent || '—');
    const p = (_projekti || []).find(x => x.id === _aktivniProjektId);
    $('dsk-pr').textContent = p ? 'Odjel ' + (p.odjel || '—') + (p.gj ? ' · ' + p.gj : '') : 'Nema aktivnog projekta';
  }

  // ── Desni klik na karti ────────────────────────────────────────────────────
  const zauzeto = () => (typeof _vsdOn !== 'undefined' && _vsdOn) || _msrOn || activeTool !== 'select' || (typeof _dozDrawType !== 'undefined' && _dozDrawType !== null) || root.DepartmentReport?.isDrawing?.() || (typeof ProjectTerrain !== 'undefined' && ProjectTerrain.isDrawing());
  async function kopiraj(t) { try { await navigator.clipboard.writeText(t); showToast('Kopirano: ' + t); } catch (e) { showToast(t); } }
  function meni(e) {
    if (!mq.matches || zauzeto()) return;
    L.DomEvent.preventDefault(e.originalEvent || e);
    const { lat, lng } = e.latlng, g = _tackaKoordTxt(lat, lng), m = $('dsk-ctx'); let od = ''; try { const n = root.GraniceTrazi.na(lat, lng, true); od = n ? root.GraniceTrazi.label(n) || n.l._kmlName || '' : ''; } catch (x) {}
    const sve = [...vlake, ...Object.values(kolegeVlakeMap || {}).filter(k => k.sbId && root.TudjeVlake?.smije(k.projektId))];
    const st = [], hit = _aktivniProjektId ? _vsdSnapTo({ la: lat, lo: lng }, sve.map((v, i) => ({ i, v, pts: v.pts || [] })).filter(x => x.v.projektId === _aktivniProjektId && x.pts.length > 1 && x.v.poly && map.hasLayer(x.v.poly)), _vsdProj(), 10) : null;
    if (hit) {
      const v = sve[hit.i], tudja = !vlake.includes(v); st.push(['<b>' + esc(v.nm) + '</b> · ' + fmtL(calcL(v.pts)) + (v.lager ? ' · lager ' + esc(_lagTxt(v)) : ''), null]);
      if (tudja) st.push(['Uredi u Studiju', () => root.TudjeVlake.otvori(v.sbId)]);
      else if (!isReadOnly()) st.push(['Uredi u Studiju', () => vlakeStudioUredi(vlake.indexOf(v))]);
      if (!tudja) st.push(['Uzdužni profil', () => { actI = vlake.indexOf(v); tSel.clear(); crtajTabelu(); profil(true); crtajProfil(); }]);
      if (!tudja && !isReadOnly()) st.push(['Lager…', () => _lagerUredi(vlake.indexOf(v))]);
    }
    if (od) st.push(['<b>' + esc(od) + '</b>', null]);
    if (g.oy === 'Y') st.push(['Kopiraj Y ' + _koordKratko(g.y) + ' X ' + _koordKratko(g.x), () => kopiraj('Y ' + g.y + ' X ' + g.x)]);
    st.push(['Kopiraj ' + lat.toFixed(6) + ', ' + lng.toFixed(6), () => kopiraj(lat.toFixed(6) + ', ' + lng.toFixed(6))],
      ['Dodaj tačku ovdje', async () => { const n = await _dlgPrompt('Naziv tačke:', '', { title: 'Nova tačka' }); if (n != null) _createTacka(lat, lng, n.trim()); }],
      ['Mjeri udaljenost odavde', () => { _izmjeriPick('dist'); setTimeout(() => _msrAddPoint({ lat, lng }), 60); }], ['Mjeri površinu odavde', () => { _izmjeriPick('area'); setTimeout(() => _msrAddPoint({ lat, lng }), 60); }],
      ['Centriraj kartu ovdje', () => map.panTo([lat, lng])]);
    const isk = typeof _kmlKlikUTacki === 'function' ? _kmlKlikUTacki(e.latlng) : [];
    if (isk.length) st.push(['Uključi klik na: ' + esc(isk.map(k => k.name || 'fajl').join(', ')), () => isk.forEach(k => _kmlKlikPostavi(k, false))]);
    m.innerHTML = st.map((x, i) => x[1] ? '<button type="button" role="menuitem" data-i="' + i + '">' + x[0] + '</button>' : '<div>' + x[0] + '</div>').join('');
    m.onclick = ev => { const b = ev.target.closest('button'); if (b) { m.hidden = true; st[+b.dataset.i][1](); } };
    m.hidden = false; const o = e.originalEvent || {}, r = m.getBoundingClientRect();
    m.style.left = Math.min(o.clientX || 0, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(o.clientY || 0, innerHeight - r.height - 8) + 'px';
    m.querySelector('button')?.focus();
  }

  // ── Prevlačenje fajlova na prozor ──────────────────────────────────────────
  async function fajlovi(f) {
    const ext = x => x.name.toLowerCase().split('.').pop(), karte = f.filter(x => ['sqlitedb', 'mbtiles', 'sqlite', 'db'].includes(ext(x))), kml = f.filter(x => ['kml', 'kmz'].includes(ext(x))), shp = f.filter(x => ['shp', 'dbf', 'prj', 'shx', 'cpg'].includes(ext(x)));
    if (!karte.length && !kml.length && !shp.length) { showToast('Podržano: KML, KMZ, SHP (sa .dbf i .prj), MBTiles i SQLiteDB'); return; }
    if (kml.length) await layerImportFiles({ files: kml, value: '' }, 'kml');
    if (shp.length) await layerImportFiles({ files: shp, value: '' }, 'shp');
    for (const x of karte) await sqlmapLoadFile(x);
  }

  // ── Prečice ────────────────────────────────────────────────────────────────
  const PREC = [['Ctrl K', 'traži odjel, vlaku, alat ili koordinate'], ['1 – 9', 'tab po redu'], ['B', 'tabela vlaka'], ['D  P  N  T', 'udaljenost, površina, nagib, tačka'], ['V', 'uzdužni profil vlake'], ['S', 'Studio vlaka'], ['Alt ←  Alt →', 'prethodni, sljedeći prikaz karte'], ['+  −', 'uvećaj, umanji'], ['Desni klik', 'meni na karti'], ['Esc', 'zatvori ili prekini'], ['?', 'ova lista']];
  function tipke(e) {
    if (!mq.matches) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') { if (!sbUser) return; e.preventDefault(); cmd($('dsk-cmd').hidden); return; }
    if (e.key === 'Escape') { for (const i of ['dsk-ctx', 'dsk-cmd', 'dsk-pom']) if (!$(i).hidden) { $(i).hidden = true; e.stopPropagation(); return; } return; }
    if (e.altKey && !e.ctrlKey && /^Arrow(Left|Right)$/.test(e.key) && sbUser && _activeTab !== undefined) { if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; e.preventDefault(); pogled(e.key === 'ArrowLeft' ? -1 : 1); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !sbUser) return;
    const a = document.activeElement; if (a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) return;
    const otvoren = x => x.id !== 'dlg-sheet' && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden';
    if (!$('dsk-cmd').hidden || document.querySelector('#dlg-sheet.show') || [...document.querySelectorAll('[aria-modal=true]')].some(otvoren)) return;
    if (document.body.matches('.stampa-on,.t3-otvoren,.rep-on,.explorer-follow') || zauzeto()) return;
    const k = e.key.toLowerCase(), f = /^[1-9]$/.test(k) ? () => [...document.querySelectorAll('#tab-bar .tab-btn')].filter(b => b.offsetParent && !b.id.includes('menu'))[+k - 1]?.click()
      : { b: () => tabela($('dsk-tab').hidden), v: () => profil(), d: () => _izmjeriPick('dist'), p: () => _izmjeriPick('area'), n: () => _izmjeriPick('nagib'), t: () => _izmjeriPick('tacka'), s: () => vlakeStudioOpen(), '+': () => map.zoomIn(), '-': () => map.zoomOut(), '?': () => { $('dsk-pom').hidden = false; } }[k];
    if (f) { e.preventDefault(); f(); }
  }

  // ── Širina panela ──────────────────────────────────────────────────────────
  const sirina = w => { w = Math.round(Math.max(360, Math.min(w, innerWidth * .55))); document.documentElement.style.setProperty('--pw', w + 'px'); return w; };
  function vuci(e) {
    e.preventDefault(); const rail = $('tab-bar').getBoundingClientRect().right, v = $('dsk-vuci'); let w = 0; v.setPointerCapture(e.pointerId); v.classList.add('on');
    const mv = x => { w = sirina(x.clientX - rail); }, kraj = () => { v.removeEventListener('pointermove', mv); v.classList.remove('on'); if (w) cuvaj('tvlake_dsk_pw', w); map.invalidateSize({ pan: false }); };
    v.addEventListener('pointermove', mv); v.addEventListener('pointerup', kraj, { once: true }); v.addEventListener('pointercancel', kraj, { once: true });
  }

  function napravi() {
    if (gotovo || !mq.matches || !document.body || typeof map === 'undefined') return; gotovo = true;
    const d = document.createElement('div'); d.id = 'dsk';
    d.innerHTML = '<div id="dsk-vuci" title="Povuci za širinu, dupli klik vraća zadanu"></div>' +
      '<div id="dsk-tab" hidden><div class="dt-h"><b>Vlake</b><span id="dsk-tab-s"></span><input id="dsk-tab-q" type="search" placeholder="Filtriraj…" aria-label="Filtriraj tabelu vlaka"><button type="button" id="dsk-tab-z">Prikaži na karti</button><button type="button" id="dsk-tab-c">Izvezi za Excel</button><button type="button" class="dt-x" aria-label="Zatvori tabelu vlaka">✕</button></div><div class="dt-b"><table id="dsk-tab-t"></table></div></div>' +
      '<div id="dsk-prof" hidden><div class="dt-h"><b id="dsk-prof-n"></b><span id="dsk-prof-t"></span><button type="button" class="dt-x" aria-label="Zatvori profil">✕</button></div><div id="dsk-prof-g"></div></div>' +
      '<div id="dsk-st"><button type="button" id="dsk-pn" disabled aria-label="Prethodni prikaz karte" title="Prethodni prikaz (Alt ←)">‹</button><button type="button" id="dsk-pd" disabled aria-label="Sljedeći prikaz karte" title="Sljedeći prikaz (Alt →)">›</button><span id="dsk-xy" title="GK koordinate kursora"></span><span id="dsk-nv"></span><button type="button" id="dsk-raz" title="Promijeni razmjeru"></button><span id="dsk-pr"></span><i></i><button type="button" id="dsk-prof-b" aria-pressed="false">Profil</button><button type="button" id="dsk-tab-b" aria-pressed="false">Tabela vlaka</button><button type="button" id="dsk-k">Traži <kbd>Ctrl K</kbd></button><button type="button" id="dsk-p" aria-label="Prečice na tastaturi">?</button></div>' +
      '<div id="dsk-ctx" role="menu" hidden></div><div id="dsk-pad" hidden><b>Pusti fajl da ga dodaš na kartu</b><span>KML, KMZ, SHP, MBTiles, SQLiteDB</span></div>' +
      '<div id="dsk-cmd" hidden><div role="dialog" aria-label="Traži"><input id="dsk-cmd-q" type="text" autocomplete="off" spellcheck="false" placeholder="Odjel, vlaka, alat ili koordinate…" aria-label="Traži odjel, vlaku, alat ili koordinate"><div id="dsk-cmd-l" role="listbox"></div></div></div>' +
      '<div id="dsk-pom" hidden><div role="dialog" aria-label="Prečice na tastaturi"><button type="button" class="dsk-x" aria-label="Zatvori prečice">✕</button><b>Prečice</b><dl>' + PREC.map(p => '<dt>' + p[0].split('  ').map(x => '<kbd>' + x + '</kbd>').join(' ') + '</dt><dd>' + p[1] + '</dd>').join('') + '</dl></div></div>';
    document.body.appendChild(d);
    const w = +citaj('tvlake_dsk_pw'); if (w) sirina(w);
    $('dsk-vuci').addEventListener('pointerdown', vuci); $('dsk-vuci').ondblclick = () => { document.documentElement.style.removeProperty('--pw'); try { localStorage.removeItem('tvlake_dsk_pw'); } catch (e) {} map.invalidateSize({ pan: false }); };
    $('dsk-raz').onclick = e => { e.stopPropagation(); toggleScaleMenu(e); }; $('dsk-k').onclick = () => cmd(true); $('dsk-p').onclick = () => { $('dsk-pom').hidden = false; }; $('dsk-tab-b').onclick = () => tabela($('dsk-tab').hidden);
    $('dsk-pom').onclick = () => { $('dsk-pom').hidden = true; }; $('dsk-cmd').onclick = e => { if (e.target.id === 'dsk-cmd') cmd(false); };
    $('dsk-cmd-q').oninput = () => { sel = 0; crtajCmd(); };
    $('dsk-cmd-q').onkeydown = e => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (n) { e.preventDefault(); sel = (sel + n + lista.length) % Math.max(1, lista.length); crtajCmd(); } else if (e.key === 'Enter') { e.preventDefault(); pokreni(sel); } };
    $('dsk-cmd-l').onclick = e => { const b = e.target.closest('button'); if (b) pokreni(+b.dataset.i); };
    const t = $('dsk-tab-t'); $('dsk-tab-q').oninput = crtajTabelu; d.querySelector('#dsk-tab .dt-x').onclick = () => tabela(false); d.querySelector('#dsk-prof .dt-x').onclick = () => profil(false); $('dsk-prof-b').onclick = () => profil();
    $('dsk-pn').onclick = () => pogled(-1); $('dsk-pd').onclick = () => pogled(1); const pg = $('dsk-prof-g'); pg.onmousemove = profMis; pg.onclick = e => { const u = profMis(e); if (u) map.panTo([u.la, u.lo]); };
    pg.onmouseleave = () => { profTackaSkloni(); if (prof) { $('dsk-prof-t').textContent = prof.opis; $('dsk-prof-k')?.setAttribute('hidden', ''); } }; addEventListener('resize', () => { clearTimeout(pg._t); pg._t = setTimeout(crtajProfil, 150); });
    $('dsk-tab-c').onclick = csv;
    $('dsk-tab-z').onclick = () => { const p = (tSel.size ? tRed.filter(x => tSel.has(x.id)) : tRed).flatMap(x => x.pts.map(q => [q.la, q.lo])); if (p.length) map.fitBounds(p, { padding: [50, 50] }); };
    t.onclick = e => {
      // Prvi klik ponovo crta tabelu, pa preglednik 'dblclick' ne pošalje redu — zato se broji ovdje.
      if (e.detail === 2 && !e.target.closest('th')) { dvoklik(e); return; }
      const k = e.target.closest('th button')?.dataset.k, r = e.target.closest('tr[data-i]');
      if (k) { tSort = [k, tSort[0] === k ? -tSort[1] : KOL.find(c => c[0] === k)[2] ? -1 : 1]; crtajTabelu(); return; } if (!r) return;
      const i = +r.dataset.i, id = tRed[i].id;
      if (e.shiftKey && zadnjiRed >= 0) for (let j = Math.min(i, zadnjiRed); j <= Math.max(i, zadnjiRed); j++) tRed[j] && tSel.add(tRed[j].id);
      else if (e.ctrlKey || e.metaKey) tSel.has(id) ? tSel.delete(id) : tSel.add(id); else { const samo = tSel.size === 1 && tSel.has(id); tSel.clear(); if (!samo) tSel.add(id); }
      zadnjiRed = i; crtajTabelu();
      // Studio i tabela dijele izbor.
      if (_vsdOn && !_vsdPen && tSel.size === 1 && tRed[i].v && tSel.has(id)) _vsdSelect(vlake.indexOf(tRed[i].v), false);
      crtajProfil();
    };
    const dvoklik = e => {
      const r = e.target.closest('tr[data-i]'), td = e.target.closest('td'), x = r && tRed[+r.dataset.i];
      if (x && td.cellIndex === KOL.findIndex(c => c[0] === 'lager') && !isReadOnly()) { if (lagerMoze(x.v)) lagerPolje(td, x.v); else showToast(x.v ? 'Krak dobija lager samo kad izlazi na put' : 'Lager mijenja samo vlasnik vlake'); return; }
      if (r) { const p = tRed[+r.dataset.i].pts.map(q => [q.la, q.lo]); if (p.length) map.fitBounds(p, { padding: [60, 60] }); } };
    t.onmouseover = e => { const r = e.target.closest('tr[data-i]'); istakni(r ? tRed[+r.dataset.i] : null); }; t.onmouseleave = () => istakni(null);
    map.on('mousemove', e => { mis = e.latlng; statusUskoro(); }); map.on('mouseout', () => { mis = null; statusUskoro(); }); map.on('move', () => { if (!mis) statusUskoro(); }); map.on('zoomend moveend', stanje);
    map.on('contextmenu', meni); document.addEventListener('pointerdown', e => { if (!$('dsk-ctx').hidden && !e.target.closest('#dsk-ctx')) $('dsk-ctx').hidden = true; }, true); map.on('movestart', () => { $('dsk-ctx').hidden = true; });
    let dub = 0; const nosi = e => mq.matches && sbUser && [...(e.dataTransfer?.types || [])].includes('Files');
    addEventListener('dragenter', e => { if (nosi(e)) { dub++; $('dsk-pad').hidden = false; } }); addEventListener('dragleave', e => { if (nosi(e) && --dub <= 0) { dub = 0; $('dsk-pad').hidden = true; } });
    addEventListener('dragover', e => { if (nosi(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!nosi(e)) return; e.preventDefault(); dub = 0; $('dsk-pad').hidden = true; fajlovi([...e.dataTransfer.files]).catch(x => showToast('Uvoz nije uspio: ' + x.message)); });
    document.addEventListener('keydown', tipke, true);
    // Tabela i traka prate podatke kroz postojeća crtanja, bez vlastitih upita.
    const o = root.rndList; root.rndList = function () { const r = o.apply(this, arguments); stanje(); clearTimeout(o._t); o._t = setTimeout(() => { if (!$('dsk-tab-t').querySelector('input')) crtajTabelu(); crtajProfil(); }, 250); return r; };
    map.on('moveend', pogPamti); pogPamti();
    status(); stanje(); if (citaj('tvlake_dsk_tab') === '1') tabela(true); if (citaj('tvlake_dsk_prof') === '1') profil(true); map.invalidateSize({ pan: false });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', napravi); else napravi();
  mq.addEventListener?.('change', napravi);
  root.Desktop = { aktivan: () => gotovo && mq.matches, tabela, cmd, koordinate, stavke, profil, osvjezi: () => { if (gotovo && mq.matches) crtajProfil(); } };
})(window);
