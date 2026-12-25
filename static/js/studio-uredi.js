// Studio vlaka, podtab „Uredi" (v6.7.7): ispravljanje već snimljene ili nacrtane vlake, na telefonu i desktopu.
// GPS vlaka ima stotine tačaka, pa se radi nad DIJELOM: tačka ili dio se bira dodirom na ručku ili na samu liniju.
// Mjesto gdje počinje krak uvijek ostaje na vlaci. Geometrija se mijenja samo kroz _vsdZamijeni (Poništi / Ponovi).
'use strict';
(function (root) {
  const on = () => typeof _vsdOn !== 'undefined' && _vsdOn;
  const desk = () => !!root.Desktop?.aktivan();
  const sel = () => _vsdSel !== null ? vlake[_vsdSel] : null;
  let izb = null, izbSloj = null, ugl = null, uglSloj = null, pre = null, preSloj = null, preMis = null;
  let korak = 0;        // biranje dijela: 1 = čeka prvi kraj, 2 = čeka drugi
  let spajanje = false; // otvoren spisak vlaka za spajanje
  const skini = l => { if (l) map.removeLayer(l); return null; };
  const linija = (ll, st) => L.polyline(ll.map(p => [p.la, p.lo]), { pane: 'vlakeLines', renderer: _zivaRenderer('vlakeLines'), interactive: false, ...st });

  // Svaka druga izmjena vlake (broj tačaka, Poništi, druga vlaka) poništava izbor.
  function izbor() {
    const v = sel();
    return izb && izb.v === v && !_vsdPen && izb.n === v.pts.length ? { v, a: Math.min(izb.a, izb.b), b: Math.max(izb.a, izb.b) } : null;
  }
  function ocisti() { izb = ugl = pre = null; korak = 0; spajanje = false; }
  function otvori() { _vsdTab = 'uredi'; _vsdSkl = false; }

  function biraj(k, shift) {
    const v = sel(), s = izbor(); if (!v || pre || ugl) return;
    if (korak === 2 && s || shift && s) { izb = { v, n: v.pts.length, a: izb.a, b: k }; korak = 0; }
    else if (korak === 1) { izb = { v, n: v.pts.length, a: k, b: k }; korak = 2; }
    else if (s && s.a === k && s.b === k) izb = null;
    else izb = { v, n: v.pts.length, a: k, b: k };
    spajanje = false; otvori(); _vsdRender();
  }
  function izaberi(k) { const v = sel(); if (v && _vsdTab === 'uredi' && !pre && !ugl && !korak && k >= 0) izb = { v, n: v.pts.length, a: k, b: k }; }
  // Miš uhvati liniju bilo gdje, ne samo na vidljivoj tački: hvataljka prati kursor duž linije.
  let hvat = null, hvatOkvir = 0, hvatE = null;
  function bezHvataljke() { hvat = skini(hvat); }
  function hvataljka() {
    const v = sel(); if (_vsdVuce) return;
    if (!on() || !v || _vsdPen || _vsdTab !== 'uredi' || pre || ugl || korak) { bezHvataljke(); return; }
    const c = map.latLngToContainerPoint(hvatE), blizu = m => { const q = map.latLngToContainerPoint(m.getLatLng()); return Math.hypot(q.x - c.x, q.y - c.y) < 13; };
    const q = _vsdHandles.some(blizu) || _vsdMids.some(blizu) ? null : _vsdSnapTo({ la: hvatE.lat, lo: hvatE.lng }, [{ i: _vsdSel, pts: v.pts }], _vsdProj(), 9);
    if (!q) { bezHvataljke(); return; }
    if (hvat) { hvat.q = q; hvat.setLatLng([q.la, q.lo]); return; }
    const m = hvat = L.marker([q.la, q.lo], { icon: L.divIcon({ className: 'vsd-h vsd-hv', iconSize: [14, 14], iconAnchor: [7, 7] }), draggable: true, keyboard: false, zIndexOffset: 750, title: 'Povuci da pomjeriš, klik bira' }).addTo(map);
    m.q = q; let k = -1; const vuca = _vsdVucaTacke(v, m, () => k);
    m.on('dragstart', () => { k = m.q.vertex ? m.q.seg : m.q.seg + 1; if (m.q.vertex) _vsdZapamti(v); else _vsdUmetni(v, k, m.q.la, m.q.lo); vuca.start(); });
    m.on('drag', vuca.drag); m.on('dragend', vuca.kraj);
    m.on('click', e => { L.DomEvent.stop(e); klik({ latlng: m.getLatLng(), originalEvent: e.originalEvent }); });
  }
  function rucka(m, k) {
    m.options.title = desk() ? 'Povuci da pomjeriš · klik bira · Shift+klik bira dio · desni klik briše' : 'Povuci da pomjeriš, dodirni da izabereš';
    const el = m.getElement?.(), s = izbor(); if (el) { el.title = m.options.title; if (s && k >= s.a && k <= s.b) el.classList.add('izb'); }
    m.on('click', e => { L.DomEvent.stop(e); biraj(k, e.originalEvent?.shiftKey); });
  }
  // Dodir na kartu dok je otvoren ovaj podtab. true = obrađeno.
  function klik(e) {
    const v = sel(); if (!on() || _vsdPen || !v) return false;
    if (pre) { preTacka(e.latlng, e.originalEvent?.shiftKey); return true; }
    if (_vsdTab !== 'uredi' || ugl) return !!ugl;
    // Ručke su prorijeđene, pa se tačka može izabrati i dodirom na liniju.
    const c = map.latLngToContainerPoint(e.latlng); let k = -1, d = desk() ? 10 : 22;
    v.pts.forEach((p, i) => { const q = map.latLngToContainerPoint([p.la, p.lo]), x = Math.hypot(q.x - c.x, q.y - c.y); if (x < d) { d = x; k = i; } });
    if (k < 0) {   // prava dionica bez tačke u blizini: tačka se doda tačno gdje je dodirnuto (oblik linije ostaje isti)
      const q = _vsdSnapTo({ la: e.latlng.lat, lo: e.latlng.lng }, [{ i: _vsdSel, pts: v.pts }], _vsdProj(), d);
      if (q && q.seg < v.pts.length - 1) { k = q.seg + 1; const s = izbor(); _vsdUmetni(v, k, q.la, q.lo); if (s) izb = { v, n: v.pts.length, a: izb.a + (izb.a >= k), b: izb.b + (izb.b >= k) }; _vsdPoslijeIzmjene(v); }
    }
    if (k < 0) return korak > 0;   // dok se bira dio, promašaj ne prelazi na drugu vlaku
    biraj(k, e.originalEvent?.shiftKey); return true;
  }

  // ── Brisanje, skraćivanje, dijeljenje ──────────────────────────────────────
  const stoji = (v, spoj) => { const z = new Set(spoj.values()); if (v.kr > 0) z.add(v.pts[0]); return z; };   // tačke koje se ne brišu
  const krakoviU = (spoj, pts, a, b) => [...spoj].filter(([, t]) => { const j = pts.indexOf(t); return j > a && j < b; }).map(([x]) => x);
  const imena = l => l.map(x => x.nm).join(', ');
  function brisivih(s) { const z = stoji(s.v, _vsdSpojevi(s.v).spoj); if (s.a === s.b) return z.has(s.v.pts[s.a]) ? 0 : 1; return s.v.pts.slice(s.a, s.b + 1).filter(p => !z.has(p)).length; }
  const vraca = () => desk() ? ' (Ctrl+Z vraća)' : ' (↩ vraća)';
  function brisiIzbor() {
    const s = izbor(); if (!s) return;
    if (s.a === s.b) { const k = _vsdBrisiTacku(s.a); if (k === null) return; izaberi(k); _vsdRender(); showToast('Tačka obrisana' + vraca()); return; }
    const { pts, spoj } = _vsdSpojevi(s.v), z = stoji(s.v, spoj), van = new Set(s.v.pts.slice(s.a, s.b + 1).filter(p => !z.has(p))), nove = pts.filter(p => !van.has(p));
    if (nove.length < 2) { showToast('Vlaka mora imati bar 2 tačke. Cijelu vlaku briše „Obriši“'); return; }
    const n = van.size; if (!n) { showToast('Ovdje počinje krak, tačka se može samo pomjeriti'); return; }
    izb = null; _vsdZamijeni(s.v, nove, spoj); _vsdRender(); showToast('Dio obrisan' + vraca());
  }
  // strana: 'poc' skida sve prije izabrane tačke, 'kraj' sve poslije nje
  function skrati(strana) {
    const s = izbor(); if (!s || s.a !== s.b) return;
    const v = s.v, t = v.pts[s.a], { pts, spoj } = _vsdSpojevi(v), k = pts.indexOf(t);
    if (strana === 'poc' && v.kr > 0) { showToast('Krak uvijek počinje na svojoj vlaci'); return; }
    const van = krakoviU(spoj, pts, strana === 'poc' ? -1 : k, strana === 'poc' ? k : pts.length);
    if (van.length) { showToast('Na tom dijelu počinje ' + imena(van) + '. Prvo premjesti ili obriši te krakove'); return; }
    const nove = strana === 'poc' ? pts.slice(k) : pts.slice(0, k + 1);
    if (nove.length < 2) { showToast('Vlaka mora imati bar 2 tačke'); return; }
    const m = calcL(pts) - calcL(nove); izb = null; _vsdZamijeni(v, nove, spoj); _vsdRender(); showToast(v.nm + ' je kraća za ' + fmtL(m) + vraca());
  }
  const samoAutor = v => { if (v?._tudja) showToast('Vlaku kolege možeš ispraviti, a podijeliti i spojiti je može samo ' + v._tudja.ime); return !!v?._tudja; };
  async function podijeli() {
    const s = izbor(); if (!s || s.a !== s.b || samoAutor(s.v)) return;
    const v = s.v, t = v.pts[s.a], { pts, spoj } = _vsdSpojevi(v), k = pts.indexOf(t);
    if (k < 1 || k > pts.length - 2) { showToast('Izaberi tačku između početka i kraja'); return; }
    const kr = krakoviU(spoj, pts, k, pts.length), br = _nextMainBr(), nm = 'T' + br, l2 = _lag2(v);
    const ok = await _dlgConfirm('Podijeliti ' + v.nm + ' ovdje?\n' + v.nm + ' ostaje do ove tačke (' + fmtL(calcL(pts.slice(0, k + 1))) + '), ostatak postaje ' + nm + ' (' + fmtL(calcL(pts.slice(k))) + ').'
      + (kr.length ? '\nKrakovi ' + imena(kr) + ' prelaze na ' + nm + '.' : '') + (l2 ? '\nLager ' + l2 + ' na kraju upiši ponovo na ' + nm + '.' : '') + '\nOvo se ne može poništiti.', { title: '✂ Podijeli vlaku', okLabel: 'Podijeli' });
    if (!ok || !on() || sel() !== v || v.pts[s.a] !== t) return;
    const nova = vlake[_vsdKreiraj(nm, br, 0, null, getBojaVlake(), -1)], drugi = pts.slice(k).map(p => ({ ...p }));
    delete drugi[0].gap; nova.pts = drugi; nova.poly.setLatLngs(drugi.map(p => [p.la, p.lo]));
    izb = null; _vsdZamijeni(v, pts.slice(0, k + 1), spoj); if (l2) v.lagerPt = v.lagerPt && !v.lagerPt.a ? { la: v.lagerPt.la, lo: v.lagerPt.lo } : null;
    for (const x of kr) { await _vlPreimenujStablo(x, _nextKrakNm(nm, x.strana)); x.junctionOnParent = _findJunctionIdx(nova.pts, x.pts[0]); }
    _vsdIst = []; _vsdNap = []; _vsdIstV = null;   // Poništi bi vratio dio koji sada pripada novoj vlaci
    updateVlakaLabel(vlake.indexOf(nova)); updateVlakaLabel(vlake.indexOf(v)); _saveLocalVlake(); sbFlushVlaka(vlake.indexOf(v)); sbFlushVlaka(vlake.indexOf(nova));
    rndList(); updProjStats(); if (on()) _vsdRender(); showToast('✓ ' + v.nm + ' je podijeljena, ostatak je ' + nm);
  }

  // ── Spajanje dvije vlake ───────────────────────────────────────────────────
  // Najbliži krajevi; krak zadržava početak na svojoj vlaci, pa se nastavlja samo od kraja.
  function veza(v, o) {
    const d = (a, b) => dst(a.la, a.lo, b.la, b.lo), A = v.pts[0], B = v.pts.at(-1), C = o.pts[0], D = o.pts.at(-1);
    const m = [{ m: d(B, C), kraj: true, obrni: false }, { m: d(B, D), kraj: true, obrni: true }];
    if (!v.kr) m.push({ m: d(A, D), kraj: false, obrni: false }, { m: d(A, C), kraj: false, obrni: true });
    return m.sort((a, b) => a.m - b.m)[0];
  }
  function kandidati(v) {
    return vlake.filter(o => o !== v && !o._tudja && (o.projektId || null) === (v.projektId || null) && o.pts.length > 1 && !o.nm.startsWith(v.nm + '.') && !v.nm.startsWith(o.nm + '.'))
      .map(o => ({ o, z: veza(v, o) })).filter(x => x.z.m <= 150).sort((a, b) => a.z.m - b.z.m).slice(0, 6);
  }
  function spoji() { if (samoAutor(sel())) return; ocistiRad(); spajanje = !spajanje; _vsdRender(); }
  async function spojiSa(i) {
    const v = sel(), o = vlake[i]; if (!v || !o || o === v) return;
    const z = veza(v, o), kr = _vsdDjeca(o);
    const ok = await _dlgConfirm('Spojiti ' + o.nm + ' na ' + v.nm + '?\nOstaje jedna vlaka ' + v.nm + ', a ' + o.nm + ' se briše.'
      + (z.m > 30 ? '\nIzmeđu njih je ' + fmtL(z.m) + ', to će biti ravna linija.' : '') + (kr.length ? '\nKrakovi ' + imena(kr) + ' prelaze na ' + v.nm + '.' : '')
      + (v.lager && o.lager ? '\nOstaje lager ' + v.lager + ', a ' + o.lager + ' se briše.' : '') + '\nOvo se ne može poništiti.', { title: '🔗 Spoji vlake', okLabel: 'Spoji' });
    if (!ok || !on() || sel() !== v || !vlake.includes(o)) return;
    const { pts, spoj } = _vsdSpojevi(v), kopija = o.pts.map(p => ({ ...p }));
    if (z.obrni) { const g = kopija.map(p => !!p.gap); kopija.forEach(p => delete p.gap); kopija.reverse(); g.forEach((x, j) => { if (x && j) kopija[kopija.length - j].gap = true; }); }
    const prvi = z.kraj ? pts : kopija, drugi = z.kraj ? kopija : pts;
    // Zajednička tačka se ne duplira; briše se ona iz kopije, da spoj kraka ostane.
    if (z.m < .5) { if (z.kraj) kopija.shift(); else kopija.pop(); } else if (z.m > 30 && drugi[0]) drugi[0].gap = true;
    spajanje = false; _vsdZamijeni(v, prvi.concat(drugi), spoj); if (!v.lager && o.lager && !o.kr) v.lager = o.lager;
    for (const x of kr) { await _vlPreimenujStablo(x, _nextKrakNm(v.nm, x.strana)); x.junctionOnParent = _findJunctionIdx(v.pts, x.pts[0]); }
    _vsdUkloni(o); _vsdSel = actI = vlake.indexOf(v);
    _vsdIst = []; _vsdNap = []; _vsdIstV = null;
    updateVlakaLabel(_vsdSel); _saveLocalVlake(); sbFlushVlaka(_vsdSel); rndList(); updProjStats(); _vsdRender();
    showToast('✓ ' + o.nm + ' je sada dio vlake ' + v.nm);
  }

  // ── Precrtavanje dijela ────────────────────────────────────────────────────
  function precrtaj() {
    const s = izbor(); if (!s || s.a === s.b) return;
    const { pts, spoj } = _vsdSpojevi(s.v), kr = krakoviU(spoj, pts, pts.indexOf(s.v.pts[s.a]), pts.indexOf(s.v.pts[s.b]));
    if (kr.length) { showToast('Unutar dijela počinje ' + imena(kr) + '. Izaberi dio prije ili poslije tog kraka'); return; }
    pre = { v: s.v, n: s.v.pts.length, a: s.a, b: s.b, nove: [] }; _vsdRender();
  }
  function preTacka(ll, shift) {
    const cur = { la: ll.lat, lo: ll.lng }, sn = shift ? null : _vsdSnapTo(cur, _vsdLines(_vsdSel, cur, _VSD_SNAP_PX), _vsdProj(), _VSD_SNAP_PX);
    const p = sn ? { la: sn.la, lo: sn.lo, al: sn.al || 0 } : { ...cur, al: 0 }, z = pre.nove.at(-1);
    if (z && dst(z.la, z.lo, p.la, p.lo) < 2) return;
    pre.nove.push(p); _vsdRender();
  }
  function preNazad() { if (!pre) return false; if (pre.nove.length) pre.nove.pop(); else pre = null; _vsdRender(); return true; }
  function prePrimijeni() {
    const x = pre, v = sel(); if (!x || x.v !== v || v.pts.length !== x.n) { pre = null; _vsdRender(); return; }
    const { pts, spoj } = _vsdSpojevi(v), i = pts.indexOf(v.pts[x.a]), j = pts.indexOf(v.pts[x.b]), nove = pts.slice(0, i + 1).concat(x.nove, pts.slice(j));
    const kraj = nove[i + 1 + x.nove.length]; if (kraj.gap) nove[i + 1 + x.nove.length] = (() => { const q = { ...kraj }; delete q.gap; spoj.forEach((t, k) => { if (t === kraj) spoj.set(k, q); }); return q; })();
    pre = izb = null; _vsdZamijeni(v, nove, spoj); _vsdRender(); showToast('Dio je precrtan' + vraca());
  }
  function preCrtaj() {
    preSloj = skini(preSloj); if (!pre) return;
    const v = pre.v, a = v.pts[pre.a], b = v.pts[pre.b], ll = [a, ...pre.nove, ...(preMis ? [preMis] : []), b];
    preSloj = L.layerGroup([linija(v.pts.slice(pre.a, pre.b + 1), { color: '#64748b', weight: 6, opacity: .55 }), linija(ll, { color: '#fff', weight: 7, opacity: .9 }), linija(ll, { color: '#0369a1', weight: 3.5, opacity: 1 }),
      ...pre.nove.map(p => L.marker([p.la, p.lo], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'vsd-h izb', iconSize: [14, 14], iconAnchor: [7, 7] }) }))]).addTo(map);
  }
  let okvir = 0;
  function mis(e) {
    if (desk() && !pre) { hvatE = e.latlng; if (!hvatOkvir) hvatOkvir = requestAnimationFrame(() => { hvatOkvir = 0; hvataljka(); }); }
    if (!pre || !desk()) return; preMis = { la: e.latlng.lat, lo: e.latlng.lng };
    if (!okvir) okvir = requestAnimationFrame(() => { okvir = 0; if (pre) preCrtaj(); });
  }

  // ── Uglačavanje: između čvorišta, da spojevi krakova i krajevi ostanu gdje jesu ──
  function uglacaj(pts, stoje, a, b, krug, eps) {
    const m = [a, ...pts.map((p, k) => k).filter(k => k > a && k < b && stoje.has(pts[k])), b], out = pts.slice(0, a + 1);
    for (let i = 1; i < m.length; i++) {
      const dio = pts.slice(m[i - 1], m[i] + 1), kraj = pts[m[i]];
      const g = dio.length > 2 ? _uglObradi(dio, krug, eps).slice(1) : [kraj];
      const sred = g.filter(p => p !== kraj && !(p.la === kraj.la && p.lo === kraj.lo)); out.push(...sred, kraj);
    }
    return out.concat(pts.slice(b + 1));
  }
  function uglNovo() {
    const v = ugl && sel(); if (!v || ugl.v !== v || _vsdPen || v.pts.length !== ugl.n) return null;
    const { pts, spoj } = _vsdSpojevi(v);
    return { v, spoj, nove: uglacaj(pts, new Set(spoj.values()), pts.indexOf(v.pts[ugl.a]), pts.indexOf(v.pts[ugl.b]), ugl.krug, ugl.eps) };
  }
  function ugladi() {
    const v = sel(); if (!on() || !v || _vsdPen) return;
    if (ugl) { ugl = null; _vsdRender(); return; }
    const s = izbor(), dio = s && s.b - s.a > 1, a = dio ? s.a : 0, b = dio ? s.b : v.pts.length - 1;
    if (b - a < 2) { showToast('Premalo tačaka za uglačavanje'); return; }
    pre = null; spajanje = false; korak = 0; ugl = { v, n: v.pts.length, a, b, krug: 5, eps: 2 }; otvori(); _vsdRender();
  }
  function uglPregled() {
    uglSloj = skini(uglSloj); const r = uglNovo(), e = document.getElementById('vsd-ugl-info'); if (!r) return;
    uglSloj = L.layerGroup([linija(r.nove, { color: '#fff', weight: 7, opacity: .9 }), linija(r.nove, { color: '#a21caf', weight: 3.5, opacity: 1 })]).addTo(map);
    if (e) e.textContent = _uglInfoTxt(r.v.pts, r.nove);
  }
  function uglPostavi(k, x) { if (!ugl) return; ugl[k] = +x; const e = document.getElementById('vsd-ugl-' + k); if (e) e.textContent = +x ? x + ' m' : 'isklj.'; uglPregled(); }
  function uglPrimijeni() {
    const r = uglNovo(); if (!r) return; const n = r.v.pts.length - r.nove.length; ugl = izb = null;
    _vsdZamijeni(r.v, r.nove, r.spoj); _vsdRender(); showToast(n ? 'Uglačano, tačaka manje: ' + n + vraca() : 'Nema šta uglačati');
  }

  // ── Prikaz podtaba ─────────────────────────────────────────────────────────
  const dugme = (f, t, o = {}) => `<button type="button" class="vsd-b${o.k ? ' ' + o.k : ''}" onclick="${f}"${o.off ? ' disabled' : ''}${o.tit ? ` title="${o.tit}"` : ''}>${t}${o.kbd ? `<kbd>${o.kbd}</kbd>` : ''}</button>`;
  let otvoreno = false;   // „Više" ostaje kako ga je korisnik ostavio, i kad se panel ponovo iscrta
  const vise = () => `<details class="vsd-vise"${otvoreno ? ' open' : ''} ontoggle="StudioU.visePamti(this.open)"><summary>Više</summary><div>`;
  function radHtml(v) {
    if (pre) return `<div class="vsd-uredi"><strong>Precrtaj dio</strong><small>${desk() ? 'Klikni' : 'Dodirni'} novu trasu redom, od jednog do drugog kraja. Siva linija je ono što se mijenja.</small>
      <div>${dugme('StudioU.preNazad()', pre.nove.length ? '↩ Zadnju tačku' : 'Odustani')}${dugme('StudioU.prePrimijeni()', pre.nove.length ? '✓ Primijeni (' + pre.nove.length + ')' : '✓ Ravna linija', { k: 'ok', kbd: '↵' })}</div></div>`;
    if (uglNovo()) {
      const kl = (k, t, do_, tit) => `<label title="${tit}"><span>${t}</span><input type="range" min="0" max="${do_}" step="0.5" value="${ugl[k]}" oninput="StudioU.uglPostavi('${k}',this.value)" aria-label="${t}"><b id="vsd-ugl-${k}">${ugl[k] ? ugl[k] + ' m' : 'isklj.'}</b></label>`;
      return `<div class="vsd-uredi vsd-ugl"><strong>Ugladi ${ugl.a || ugl.b < ugl.n - 1 ? 'izabrani dio' : _escHtml(v.nm)}</strong>${kl('krug', 'Vraćanje i stajanje', 15, 'Skuplja petlje i gomilu tačaka na jednom mjestu')}${kl('eps', 'Sitno krivudanje', 8, 'Izbacuje tačke koje od linije odstupaju manje od ovoga')}
        <small id="vsd-ugl-info"></small><div>${dugme('StudioU.uglPrimijeni()', '✓ Primijeni', { k: 'ok' })}${dugme('StudioU.ugladi()', 'Odustani')}</div></div>`;
    }
    if (spajanje) {
      const k = kandidati(v);
      return `<div class="vsd-uredi"><strong>Spoji ${_escHtml(v.nm)} sa…</strong><small>${k.length ? 'Vlake čiji je kraj najbliži:' : 'Nijedna vlaka nema kraj do 150 m od krajeva ove vlake.'}</small>
        <div class="vsd-kand">${k.map(({ o, z }) => dugme('StudioU.spojiSa(' + vlake.indexOf(o) + ')', '<b>' + _escHtml(o.nm) + '</b> · ' + fmtL(calcL(o.pts)) + '<i>' + (z.m < 1 ? 'dodiruje se' : 'razmak ' + fmtL(z.m)) + '</i>')).join('')}</div><div>${dugme('StudioU.spoji()', 'Odustani')}</div></div>`;
    }
    const s = izbor();
    if (korak) return `<div class="vsd-uredi"><strong>Izaberi dio</strong><small>${desk() ? 'Klikni' : 'Dodirni'} na liniji ${korak === 1 ? 'mjesto gdje dio počinje' : 'mjesto gdje se dio završava'}.</small><div>${dugme('StudioU.bezIzbora()', 'Odustani')}</div></div>`;
    if (!s) return `<div class="vsd-uredi">${desk() ? '<ul class="vsd-kako"><li><b>Povuci</b> tačku ili liniju da je pomjeriš</li><li><b>Klik</b> pa <b>Delete</b> briše tačku</li><li><b>Shift+klik</b> bira cijeli dio</li><li><b>Ctrl+Z</b> vraća</li></ul>' : '<ul class="vsd-kako"><li><b>Povuci</b> tačku da je pomjeriš</li><li><b>Dodirni</b> je pa <b>Obriši</b></li><li><b>↩</b> vraća</li></ul>'}
      <div>${dugme('StudioU.dio()', '▭ Izaberi dio')}${dugme('StudioU.ugladi()', '〰 Ugladi', { kbd: 'G', tit: 'Ispravi krivudanje GPS snimka (G)' })}${dugme('_vsdPenDown()', '▶ Nastavi', { kbd: 'C', tit: 'Nastavi crtati od kraja vlake' })}</div></div>`;
    const n = brisivih(s);
    if (s.b > s.a) return `<div class="vsd-uredi"><strong>Izabran dio · ${s.b - s.a + 1} tač. · ${fmtL(calcL(v.pts.slice(s.a, s.b + 1)))}</strong>
      <div>${dugme('StudioU.brisiIzbor()', '🗑 Obriši dio', { k: 'war', off: !n, kbd: 'Del' })}${dugme('StudioU.precrtaj()', '✏ Precrtaj dio', { tit: 'Nacrtaj novu trasu između krajeva dijela' })}${s.b - s.a > 1 ? dugme('StudioU.ugladi()', '〰 Ugladi dio', { kbd: 'G' }) : ''}${dugme('StudioU.bezIzbora()', 'Poništi izbor')}</div></div>`;
    const od = calcL(v.pts.slice(0, s.a + 1)), kraj = s.a === v.pts.length - 1;
    return `<div class="vsd-uredi"><div class="vsd-tac">${dugme('StudioU.pomak(-1)', '‹', { off: !s.a, tit: 'Prethodna tačka' })}<strong>Izabrana tačka<small>${!s.a ? 'početak vlake' : kraj ? 'kraj vlake' : fmtL(od) + ' od početka'}</small></strong>${dugme('StudioU.pomak(1)', '›', { off: kraj, tit: 'Sljedeća tačka' })}</div>
      <div>${dugme('StudioU.brisiIzbor()', '🗑 Obriši tačku', { k: 'war', off: !n, kbd: 'Del', tit: n ? '' : 'Ovdje počinje krak' })}${dugme('StudioU.bezIzbora()', '✓ Gotovo', { kbd: 'Esc' })}</div>
      ${vise()}${dugme('StudioU.dio()', '▭ Dio odavde')}${s.a && !kraj ? dugme("StudioU.skrati('kraj')", 'Odreži do kraja', { tit: 'Vlaka završava ovdje' }) + (v.kr ? '' : dugme("StudioU.skrati('poc')", 'Odreži od početka', { tit: 'Vlaka počinje ovdje' })) + dugme('StudioU.podijeli()', '✂ Podijeli ovdje', { tit: 'Ostatak postaje nova vlaka' }) : ''}</div></details></div>`;
  }
  function html(v, red, listaHtml) {
    if (!v || v.pts.length < 2) return `<div class="vsd-sec"><span>Koju vlaku uređuješ?</span><small>${desk() ? 'klikni' : 'dodirni'} na karti ili ovdje</small></div>${listaHtml}`;
    const r = red.map(x => x.i).filter(i => vlake[i].pts.length > 1), k = r.indexOf(_vsdSel), susj = d => r[(k + d + r.length) % r.length];
    const rad = pre || ugl || spajanje || korak || izbor();   // dok se radi nad dijelom, panel je nizak i linija se vidi
    return radHtml(v) + (rad ? '' : `<div class="vsd-sec"><span>Cijela vlaka</span></div><div class="vsd-cijela">
      ${dugme('_vsdPreimenuj()', '✎ Ime', { kbd: 'F2', tit: v.kr ? 'Promijeni broj kraka' : 'Promijeni naziv, krakovi ga prate' })}${dugme(`_lagerUredi(${_vsdSel})`, '🏷 Lager')}${dugme('_vsdZoomSel()', '⌖ Zumiraj', { kbd: 'F' })}</div>${vise()}
      ${dugme('StudioU.okreni()', '⇄ Okreni', { off: v.kr > 0, kbd: 'R', tit: v.kr ? 'Krak uvijek počinje na svojoj vlaci' : 'Zamijeni početak i kraj (R)' })}${v._tudja ? '' : dugme('StudioU.spoji()', '🔗 Spoji', { tit: 'Spoji sa drugom vlakom u jednu' })}${v._tudja ? '' : dugme('_vsdObrisi()', '🗑 Obriši vlaku', { k: 'war', tit: 'Obriši cijelu vlaku' })}</div></details>
      ${r.length > 1 ? `<div class="vsd-susj">${dugme(`_vsdSelect(${susj(-1)},false)`, '‹ ' + _escHtml(vlake[susj(-1)].nm))}${dugme('StudioU.sve()', '☰ Sve vlake')}${dugme(`_vsdSelect(${susj(1)},false)`, _escHtml(vlake[susj(1)].nm) + ' ›')}</div>` : ''}`);
  }
  // Žuto je dio koji se pomjera ili briše; kod jedne tačke zavisi od zuma, pa se crta i poslije njega.
  function oznaci() {
    izbSloj = skini(izbSloj); const s = izbor(); if (!s || ugl || pre || _vsdTab !== 'uredi') return;
    const [a, b] = s.a === s.b ? _vsdRaspon(s.v, s.a) : [s.a, s.b];
    izbSloj = linija(s.v.pts.slice(a, b + 1), { color: '#fde047', weight: 9, opacity: s.a === s.b ? .5 : .75 }).addTo(map);
  }
  function crtaj() {   // zove se iz _vsdRender, poslije panela
    uglSloj = skini(uglSloj);
    const v = sel();
    if (izb && !izbor()) { izb = null; if (korak === 2) korak = 0; }
    if (ugl && !uglNovo()) ugl = null;
    if (pre && (pre.v !== v || _vsdPen || pre.n !== v.pts.length)) pre = null;
    if (!v || _vsdPen || _vsdTab !== 'uredi') { korak = 0; spajanje = false; }
    oznaci();
    if (ugl) uglPregled();
    if (!pre) preMis = null; preCrtaj();
    document.getElementById('map')?.classList.toggle('vsd-bira', !!(pre || korak));
  }
  function tipka(k) {
    if (_vsdPen) return false;
    if (pre) { if (k === 'Escape') { pre = null; _vsdRender(); return true; } if (k === 'Enter') { prePrimijeni(); return true; } if (k === 'Backspace') return preNazad(); return false; }
    if (k === 'Escape' && (ugl || korak || spajanje || izbor())) { if (ugl) ugl = null; else if (korak || spajanje) { korak = 0; spajanje = false; } else izb = null; _vsdRender(); return true; }
    if (k === 'Enter' && ugl) { uglPrimijeni(); return true; }
    if ((k === 'Delete' || k === 'Backspace') && izbor()) { brisiIzbor(); return true; }
    if (k === 'Delete' && sel() && _vsdTab === 'uredi') { showToast('Klikni tačku, pa Delete'); return true; }   // ne briše cijelu vlaku slučajno
    if ((k === 'g' || k === 'G') && sel()) { ugladi(); return true; }
    if ((k === 'r' || k === 'R') && sel()) { okreni(); return true; }
    return false;
  }
  function okreni() {
    const v = sel(); if (!v || _vsdPen) return;
    if (v.kr) { showToast('Krak uvijek počinje na svojoj vlaci'); return; }
    const dj = _vsdDjeca(v), n = v.pts.length; _vsdZapamti(v);
    const prekid = v.pts.map(p => !!p.gap);
    v.pts.forEach(p => { delete p.gap; }); v.pts.reverse();
    prekid.forEach((g, i) => { if (g && i) v.pts[n - i].gap = true; });   // prekid je između dvije tačke, ne na tački
    dj.forEach(k => { if (Number.isInteger(k.junctionOnParent)) { k.junctionOnParent = n - 1 - k.junctionOnParent; scheduleVlakaSave(vlake.indexOf(k)); } });
    if (_lag2(v)) { _vsdIst.at(-1).lag = [v.lager, v.lagerPt]; const l = v.lager; v.lager = _lag2(v); v.lagerPt = _lagPtNovo(v, null, l); }   // lager na svakom kraju ostaje na svom putu
    izb = null; _vsdPoslijeIzmjene(v); _vsdRender(); showToast(v.nm + ': početak i kraj su zamijenjeni');
  }
  function ocistiRad() { izb = ugl = pre = null; korak = 0; }
  function dio() { korak = izbor() ? 2 : 1; _vsdRender(); }
  function bezIzbora() { ocisti(); _vsdRender(); }
  function sve() { ocisti(); _vsdSelStil(_vsdSel, false); _vsdSel = null; _vsdRender(); }
  function pomak(d) {
    const s = izbor(); if (!s) return; const k = _vsdRaspon(s.v, s.a)[d < 0 ? 0 : 1]; if (k === s.a) return;
    izb = { v: s.v, n: s.v.pts.length, a: k, b: k }; const p = L.latLng(s.v.pts[k].la, s.v.pts[k].lo);
    if (!map.getBounds().pad(-.15).contains(p)) map.panTo(p); _vsdRender();
  }
  root.StudioU = {
    rucka, klik, mis, html, crtaj, tipka, kraj() { ocisti(); bezHvataljke(); izbSloj = skini(izbSloj); uglSloj = skini(uglSloj); preSloj = skini(preSloj); preMis = null; document.getElementById('map')?.classList.remove('vsd-bira'); },
    bezRucki: () => !!(ugl || pre), uvijek: () => { const s = izbor(); return s ? [s.a, s.b] : []; }, crtaDio: () => !!pre,
    izaberi, bezHvataljke, oznaci, visePamti: x => { otvoreno = x; }, brisiIzbor, skrati, podijeli, spoji, spojiSa, precrtaj, preNazad, prePrimijeni, ugladi, uglPostavi, uglPrimijeni, okreni, dio, bezIzbora, sve, pomak
  };
})(window);
