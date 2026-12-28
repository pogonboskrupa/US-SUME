// Vlake po danima: koji dan je šta urađeno, ko i koliko metara, i taj dan na karti.
// Isti prikaz koriste Projekat → Po danima i detalji u Upravljanju projektima.
const RadPoDanima = (() => {
  const BOJE = ['#1d4ed8', '#c2410c', '#15803d', '#7e22ce', '#be123c', '#0f766e', '#a16207'];
  const DANI = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub'], PANE = 'rad-dani';
  const ctx = new Map(), nastalo = new Map();
  let K = null;   // prikaz na karti
  const dv = n => String(n).padStart(2, '0');
  const danOd = ms => { const d = new Date(ms); return d.getFullYear() + '-' + dv(d.getMonth() + 1) + '-' + dv(d.getDate()); };
  const sat = t => { const d = new Date(t * 1000); return dv(d.getHours()) + ':' + dv(d.getMinutes()); };
  const kratko = d => d.slice(8) + '.' + d.slice(5, 7) + '.';
  const ime = r => String(r.ime || r.projektant_ime || (r.korisnik_id ? _pmUserName(r.korisnik_id) : '') || 'Nepoznat').trim();
  const dobro = t => t > 1.5e9 && t < 4e9;

  // Dan dolazi iz vremena GPS tačke. Tačka bez vremena (ubačena u uređivanju) pripada danu oko nje; cijela vlaka
  // bez vremena (nacrtana) ide u dan kad je stigla na server, a ako ni to nije poznato, ostaje „bez datuma".
  function izracunaj(rows) {
    const m = new Map(), bez = [];
    for (const r of rows || []) {
      const p = r.pts || []; if (p.length < 2) continue;
      const kr = Number(r.kr) > 0 || /\./.test(String(r.nm || '')), prva = p.find(x => dobro(x.t));
      if (!prva) {
        const c = Date.parse(r.created_at || ''), s = { nm: r.nm, kr, ime: ime(r), m: calcL(p), dijelovi: [p], nac: !p.some(x => x.ac || x.al) };
        if (Number.isFinite(c)) dodaj(m, danOd(c), s); else bez.push(s);
        continue;
      }
      const poDanu = new Map(); let t = prva.t, zad = null;
      for (let i = 1; i < p.length; i++) {
        if (dobro(p[i].t)) t = p[i].t;
        const dan = danOd(t * 1000); let s = poDanu.get(dan);
        if (!s) poDanu.set(dan, s = { nm: r.nm, kr, ime: ime(r), m: 0, dijelovi: [], od: t, do: t, nast: poDanu.size > 0 });
        if (zad !== dan) s.dijelovi.push([p[i - 1]]);
        s.dijelovi[s.dijelovi.length - 1].push(p[i]);
        s.m += dst(p[i - 1].la, p[i - 1].lo, p[i].la, p[i].lo);
        const od = dobro(p[i - 1].t) && danOd(p[i - 1].t * 1000) === dan ? p[i - 1].t : t;
        s.od = Math.min(s.od, od); s.do = Math.max(s.do, t); zad = dan;
      }
      poDanu.forEach((s, dan) => dodaj(m, dan, s));
    }
    const po = (a, b) => String(a.nm).localeCompare(String(b.nm), 'bs', { numeric: true });
    const dani = [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([dan, st]) => {
      st.sort(po); const sa = st.filter(s => s.od);
      return { dan, stavke: st, m: st.reduce((n, s) => n + s.m, 0), od: sa.length ? Math.min(...sa.map(s => s.od)) : 0, do: sa.length ? Math.max(...sa.map(s => s.do)) : 0 };
    });
    dani.forEach((d, i) => { d.boja = BOJE[(dani.length - 1 - i) % BOJE.length]; });   // boja dana ostaje ista kad stigne nov dan
    return { dani, bez: bez.sort(po) };
  }
  function dodaj(m, dan, s) { if (!m.has(dan)) m.set(dan, []); m.get(dan).push(s); }

  const broj = st => { const k = st.filter(s => s.kr).length, v = st.length - k; return [v && v + ' ' + _vlBrojVlaka(v), k && k + ' ' + _vlKrakRijec(k)].filter(Boolean).join(', '); };
  const nDana = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' dan' : ' dana');
  const red = s => `<li><b>${_escHtml(s.nm || '—')}</b><span>${_escHtml(s.ime)}${s.od ? ' · ' + sat(s.od) + '–' + sat(s.do) : ''}${s.nast ? ' · nastavak' : ''}${s.nac ? ' · nacrtana' : ''}</span><em>${fmtL(s.m)}</em></li>`;

  function crtaj(gdje, el, rows, pid) {
    if (!el) return;
    const s = ctx.get(gdje)?.pid === pid ? ctx.get(gdje) : { pid, ko: '', otv: new Set(), vise: false };
    const sig = pid + '|' + s.ko + '|' + s.vise + '|' + rows.map(r => [r.nm, ime(r), r.pts?.length, r.pts?.length ? r.pts[r.pts.length - 1].la : '', r.created_at || ''].join()).join(';');
    s.el = el; s.rows = rows; ctx.set(gdje, s);
    if (s.sig === sig && el.firstChild) return;
    s.sig = sig;
    const ljudi = [...new Set(rows.filter(r => (r.pts || []).length > 1).map(ime))].sort((a, b) => a.localeCompare(b, 'bs'));
    if (s.ko && !ljudi.includes(s.ko)) s.ko = '';
    const { dani, bez } = s.r = izracunaj(s.ko ? rows.filter(r => ime(r) === s.ko) : rows), naj = Math.max(1, ...dani.map(d => d.m)), uk = dani.reduce((n, d) => n + d.m, 0);
    if (!dani.length && !bez.length) { el.innerHTML = '<div class="pm-empty">U ovom projektu još nema vlaka.</div>'; return; }
    const g = JSON.stringify(gdje).replace(/"/g, "'"), vidi = s.vise ? dani : dani.slice(0, 10);
    el.innerHTML = (dani.length ? `<div class="rd-uk"><span><b>${nDana(dani.length)}</b> rada · prosjek <b>${fmtL(uk / dani.length)}</b> na dan</span><button type="button" onclick="RadPoDanima.naKarti(${g},'')">Svi dani na karti</button></div>` : '')
      + (ljudi.length > 1 ? `<div class="rd-ko" role="group" aria-label="Projektant">${['', ...ljudi].map(k => `<button type="button" aria-pressed="${s.ko === k}" data-ko="${_escHtml(k)}" onclick="RadPoDanima.ko(${g},this.dataset.ko)">${_escHtml(k || 'Svi')}</button>`).join('')}</div>` : '')
      + vidi.map(d => `<details class="rd-dan" data-dan="${d.dan}"${s.otv.has(d.dan) ? ' open' : ''} ontoggle="RadPoDanima.otvori(${g},'${d.dan}',this.open)"><summary><span class="rd-d"><b>${DANI[new Date(d.dan + 'T12:00:00').getDay()]} ${fmtDateShort(d.dan)}</b><small>${broj(d.stavke)}${d.od ? ' · ' + sat(d.od) + '–' + sat(d.do) : ''}</small></span><b class="rd-m">${fmtL(d.m)}</b><i style="width:${Math.round(d.m / naj * 100)}%"></i></summary><ul>${d.stavke.map(red).join('')}</ul><button type="button" class="rd-karta" onclick="RadPoDanima.naKarti(${g},'${d.dan}')">Prikaži na karti</button></details>`).join('')
      + (dani.length > vidi.length ? `<button type="button" class="rd-vise" onclick="RadPoDanima.vise(${g})">Još ${nDana(dani.length - vidi.length)}</button>` : '')
      + (bez.length ? `<details class="rd-bez"><summary><span class="rd-d"><b>Bez datuma</b><small>${broj(bez)} · nacrtano ili snimljeno starijom verzijom</small></span><b class="rd-m">${fmtL(bez.reduce((n, x) => n + x.m, 0))}</b></summary><ul>${bez.map(red).join('')}</ul></details>` : '');
  }
  function ponovo(g) { const s = ctx.get(g); if (s) { s.sig = ''; crtaj(g, s.el, s.rows, s.pid); } }

  // Projekat → Po danima. Nacrtana vlaka nema vrijeme, pa se dan kad je nastala jednom pročita sa servera.
  function projekat() {
    const el = document.getElementById('proj-dani'), pid = _projPid(); if (!el || !pid) return;
    const z = nastalo.get(pid), rows = _projektVlakeRows(pid).map(r => ({ ...r, created_at: r.created_at || z?.m.get(r.id) }));
    crtaj('proj', el, rows, pid);
    if (rows.some(r => r.id && !r.created_at && !(r.pts || []).some(p => dobro(p.t))) && !(z && Date.now() - z.kad < 60000) && _mrezaProbaj()) {
      nastalo.set(pid, { kad: Date.now(), m: z?.m || new Map() });
      _withTimeout(sb.from('vlake').select('id,created_at').eq('projekt_id', pid), 15000).then(q => {
        if (!q.data?.length) return;
        nastalo.get(pid).m = new Map(q.data.map(r => [r.id, r.created_at])); if (_projPid() === pid) projekat();
      }).catch(() => {});
    }
  }

  // ── Na karti: izabrani dan u boji, ostalo sivo; „Svi" boji svaki dan svojom bojom. ──
  function naKarti(g, dan) {
    const s = ctx.get(g); if (!s?.r) return;
    if (recOn || _tragOn) { showToast('Prvo završi snimanje.'); return; }
    if (g === 'pm') closeProjectManagement();
    switchTab('karta'); skloni();
    if (!map.getPane(PANE)) { const p = map.createPane(PANE); p.style.zIndex = 400; p.style.pointerEvents = 'none'; }
    K = { r: s.r, pid: s.pid, rend: L.canvas({ pane: PANE, padding: .3 }), grp: L.layerGroup().addTo(map), dan: null };
    const e = document.createElement('div'); e.id = 'rd-karta'; document.body.classList.add('rd-on'); map.getContainer().append(e);
    L.DomEvent.disableClickPropagation(e); L.DomEvent.disableScrollPropagation(e);
    izaberi(dan, true);
  }
  function izaberi(dan, uklopi) {
    if (!K) return;
    K.dan = dan; K.ist = 0; K.grp.clearLayers();
    const okvir = L.latLngBounds([]), lin = (pts, o) => L.polyline(pts, { pane: PANE, renderer: K.rend, interactive: false, lineCap: 'round', ...o }).addTo(K.grp);
    const svi = [...K.r.dani].reverse(), pts = x => x.map(p => [p.la, p.lo]);
    if (dan) [...svi.filter(d => d.dan !== dan).flatMap(d => d.stavke), ...K.r.bez].forEach(s => s.dijelovi.forEach(x => lin(pts(x), { color: '#64748b', weight: 3, opacity: .75 })));
    const ist = svi.filter(d => !dan || d.dan === dan);
    ist.forEach(d => d.stavke.forEach(s => s.dijelovi.forEach(x => lin(pts(x), { color: '#fff', weight: 9, opacity: .95 }))));
    ist.forEach(d => d.stavke.forEach(s => {
      K.ist += s.m;
      s.dijelovi.forEach(x => { okvir.extend(pts(x)); lin(pts(x), { color: d.boja, weight: 5, opacity: 1 }); });
      const x = s.dijelovi.reduce((a, b) => b.length > a.length ? b : a), q = x[x.length >> 1];
      if (dan) L.marker([q.la, q.lo], { icon: L.divIcon({ className: 'rd-br', iconSize: [0, 0], html: `<span style="background:${d.boja}">${_escHtml(s.nm)}</span>` }), interactive: false, keyboard: false, pane: 'vlakeLabels' }).addTo(K.grp);
    }));
    const c = K.rend.getContainer?.() || K.rend._container; if (c) c.style.pointerEvents = 'none';
    const e = document.getElementById('rd-karta'), st = ist[0]?.stavke || [], ruc = e.querySelector('.rd-traka')?.scrollLeft || 0;
    e.innerHTML = `<div class="rd-kz"><span><b>${dan ? DANI[new Date(dan + 'T12:00:00').getDay()] + ' ' + fmtDateShort(dan) : 'Svi dani'} · ${fmtL(K.ist)}</b><small>${dan ? _escHtml(st.map(s => s.nm).join(', ')) : 'svaki dan ima svoju boju'}</small></span><button type="button" class="rd-x" aria-label="Zatvori prikaz po danima" onclick="RadPoDanima.skloni()">✕</button></div>
      <div class="rd-traka">${['', ...K.r.dani.map(d => d.dan)].map(k => { const d = K.r.dani.find(x => x.dan === k); return `<button type="button" data-dan="${k}" aria-pressed="${k === dan}" onclick="RadPoDanima.izaberi(this.dataset.dan)">${d ? `<i style="background:${d.boja}"></i>${kratko(k)}` : 'Svi'}</button>`; }).join('')}</div>`;
    const t = e.querySelector('.rd-traka'), a = t.querySelector('[aria-pressed=true]'); t.scrollLeft = uklopi && a ? a.offsetLeft - 60 : ruc;
    if (okvir.isValid()) map.fitBounds(okvir, { paddingTopLeft: [60, 110], paddingBottomRight: [60, 170], maxZoom: 17, animate: !uklopi });
  }
  function skloni() {
    if (!K) return;
    map.removeLayer(K.grp); try { map.removeLayer(K.rend); } catch (e) {}
    document.getElementById('rd-karta')?.remove(); document.body.classList.remove('rd-on'); K = null;
  }
  return { izracunaj, crtaj, projekat, naKarti, izaberi, skloni, stanje: () => ({ dan: K?.dan, istaknuto: K?.ist || 0 }), imaDana: g => !!ctx.get(g)?.r?.dani.length,
    ko: (g, k) => { const s = ctx.get(g); if (s) { s.ko = k; ponovo(g); } }, vise: g => { const s = ctx.get(g); if (s) { s.vise = true; ponovo(g); } },
    otvori: (g, d, da) => { const s = ctx.get(g); if (s) s.otv[da ? 'add' : 'delete'](d); } };
})();
