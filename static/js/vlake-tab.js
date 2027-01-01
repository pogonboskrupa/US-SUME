// Tab Vlake: stanje cijelog odjela, vlake kolega u istom spisku, otvorena vlaka, rad sa više vlaka i izvoz.
// Spisak crta rndList (glavni.js); ovdje je ono što se tiče cijelog odjela, a ne samo mojih vlaka.
const VlakeTab = (() => {
  let otv = '', odabir = null, pok = null, sloj = null, posao = 0;
  const omoti = new WeakMap(), danM = new WeakMap(), el = id => document.getElementById(id);

  // ── Vlake kolega kao redovi spiska. Omot je stalan po vlaci da rade memoizacije nagiba i kvaliteta. ──
  function kolege() {
    const out = [];
    for (const [k, kv] of Object.entries(kolegeVlakeMap || {})) {
      if (!kv?.pts || kv.pts.length < 2 || kv.projektId !== _aktivniProjektId || _vlMoja(kv) >= 0) continue;
      let o = omoti.get(kv);
      if (!o || o.pts !== kv.pts) { o = { _kol: k, projektId: kv.projektId }; omoti.set(kv, o); }
      const nm = kv.nm || k.split('::').slice(1).join('::');
      Object.assign(o, { nm, kr: Number(kv.kr) || (nm.includes('.') ? 1 : 0), pts: kv.pts, strana: kv.strana || null, lager: kv.lager || '', lagerPt: kv.lagerPt || null, naPutu: !!(kv.naPutu || kv.na_putu), ime: kv.ime || 'Kolega', sbId: kv.sbId || null, color: kv.color || '#38bdf8' });
      out.push(o);
    }
    return out;
  }
  const kratko = ime => { const d = String(ime || '').trim().split(/\s+/); return d.length > 1 ? d[0] + ' ' + d[1][0] + '.' : d[0] || 'Kolega'; };
  const moje = () => vlake.filter(v => !v._deleted && v.projektId === _aktivniProjektId);
  const sve = () => [...moje(), ...kolege()];

  // Snimljena tačka nosi vrijeme, tačnost ili GPS visinu; nacrtana nema ništa od toga.
  const nacrtana = v => v.pts.length > 1 && !v.pts.some(p => p.t || p.ac || (p.al || 0) !== 0);
  function ponoc() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() / 1000; }
  function danasM(v) {
    const od = ponoc(), n = v.pts.length, m = danM.get(v);
    if (m && m.n === n && m.od === od) return m.d;
    let d = 0;
    for (let i = 1; i < n; i++) if (v.pts[i].t >= od) d += dst(v.pts[i - 1].la, v.pts[i - 1].lo, v.pts[i].la, v.pts[i].lo);
    danM.set(v, { n, od, d });
    return d;
  }
  const ceka = v => !v._kol && typeof _tabPending === 'function' && !!_tabPending(v);
  const fali = v => v._kol ? [] : [_vlBezLagera(v) && 'lager', _vlKvalSlab(v) && 'gps', ceka(v) && 'slanje'].filter(Boolean);
  // Preuzeta kolegina vlaka je u stvarnosti jedna, pa se i broji jednom.
  function nastavak(v, l) {
    return l.some(x => x !== v && x.nm === v.nm && !!x._kol !== !!v._kol && dst(x.pts[x.pts.length - 1].la, x.pts[x.pts.length - 1].lo, v.pts[0].la, v.pts[0].lo) <= 15);
  }

  // ── Stanje odjela ──
  function zaglavlje(l, ukupno) {
    const broj = l.filter(v => v.pts.length > 1 && !nastavak(v, l)), gl = broj.filter(v => !(v.kr > 0)).length, kr = broj.length - gl;
    const { ha } = _projPovrsinaHa(), dan = l.reduce((s, v) => s + danasM(v), 0);
    if (!recOn) zakazi();
    const p = pok && pok.pid === _aktivniProjektId ? pok : null, dio = [], nc = _vlFilter === 'rijesi' && !isReadOnly() && l.some(ceka);
    if (dan >= 1) dio.push('Danas +' + fmtL(dan));
    if (p?.r) dio.push(p.r.bezHa >= .1 ? `<button type="button" id="vlt-bez" onclick="VlakeTab.naKarti()">bez vlake ${p.r.bezHa.toFixed(1).replace('.', ',')} ha ›</button>` : 'cijeli odjel pokriven');
    else if (p?.lijeno) dio.push('<button type="button" id="vlt-bez" onclick="VlakeTab.granice()">izračunaj pokrivenost ›</button>');
    return `<div><b>${fmtL(ukupno)}</b>${ha > 0 && ukupno > 0 ? ` · <b>${Math.round(ukupno / ha)}</b> m/ha` : ''} · ${gl} ${_vlBrojVlaka(gl)}${kr ? `, ${kr} ${_vlKrakRijec(kr)}` : ''}</div>${dio.length ? '<div class="vlt-dan">' + dio.join('<i>·</i>') + '</div>' : ''}${nc ? `<button type="button" id="vlt-posalji" onclick="VlakeTab.posalji()">Pošalji na server sve što čeka</button>` : ''}`;
  }

  // ── Koliko odjela je dalje od bafera od svih vlaka. Računa se poslije crtanja spiska i samo kad se nešto promijeni. ──
  function granica() {
    const p = (_projekti || []).find(x => x.id === _aktivniProjektId), r = p && _projGranica(p);
    if (!r || r.length < 3) return null;
    const k = r.map(q => Array.isArray(q) ? [q[1], q[0]] : [q.lng ?? q.lo, q.lat ?? q.la]);
    if (k[0][0] !== k.at(-1)[0] || k[0][1] !== k.at(-1)[1]) k.push(k[0]);
    return { type: 'Polygon', coordinates: [k] };
  }
  function zakazi() {
    const moj = ++posao;
    setTimeout(() => {
      if (moj !== posao || recOn || _activeTab !== 'vlake' || !_aktivniProjektId) return;
      const l = sve().filter(v => v.pts.length > 1), sig = _aktivniProjektId + '|' + bufRadius + '|' + kmlLs.filter(k => k?._lijeno).length + '|' + l.map(v => v.pts.length + ':' + calcL(v.pts).toFixed(1)).join();
      if (pok?.sig === sig) return;
      const g = granica();
      pok = { sig, pid: _aktivniProjektId, r: g && l.length ? IzvjestajOdjela.mreza({ geometry: g, vlake: l, pojas: bufRadius }) : null, lijeno: !g && kmlLs.some(k => k?._lijeno && (typeof _kmlJeGranicaPoImenu !== 'function' || _kmlJeGranicaPoImenu(k.name))) };
      if (sloj) crtajSloj();
      rndList();
    }, 250);
  }
  async function granice() { showToast('Učitavam granice…'); await _kmlLijenoUcitajSve(); pok = null; rndList(); if (!granica()) showToast('Granica ovog odjela nije nađena među učitanim granicama'); }

  function ukloniSloj() { if (sloj) { map.removeLayer(sloj); sloj = null; } el('vlt-na-karti')?.remove(); }
  function crtajSloj() {
    ukloniSloj();
    const m = pok?.r?.maska; if (!m) return;
    const c = document.createElement('canvas'); c.width = m.kol; c.height = m.red;
    const x = c.getContext('2d'); x.fillStyle = 'rgba(245,158,11,.62)';
    for (let j = 0; j < m.red; j++) for (let i = 0; i < m.kol; i++) if (m.c[j * m.kol + i]) x.fillRect(i, m.red - 1 - j, 1, 1);
    sloj = L.imageOverlay(c.toDataURL(), [[m.s, m.w], [m.n, m.e]], { interactive: false, className: 'vlt-sloj', pane: 'overlayPane' }).addTo(map);
    const d = document.createElement('div'); d.id = 'vlt-na-karti';
    d.innerHTML = `<span><i></i>Dalje od ${bufRadius} m od vlake: <b>${pok.r.bezHa.toFixed(1).replace('.', ',')} ha</b></span><button type="button" aria-label="Skloni prikaz mjesta bez vlake" onclick="VlakeTab.skloni()">✕</button>`;
    map.getContainer().append(d); L.DomEvent.disableClickPropagation(d);
  }
  function naKarti() {
    if (!pok?.r?.maska) return;
    switchTab('karta'); crtajSloj();
    const m = pok.r.maska; map.fitBounds([[m.s, m.w], [m.n, m.e]], { padding: [30, 30] });
  }

  // ── Red i otvorena vlaka ──
  function dodir(v, i) {
    if (odabir) { oznaci(v); return true; }
    if (!v._kol) { otv = ''; return false; }
    if (otv === v._kol || recOn) kartaKolege(v);
    else { otv = v._kol; rndList(); }
    return true;
  }
  function kartaKolege(v) {
    const kv = kolegeVlakeMap[v._kol]; if (!kv) return;
    if (_getHiddenProjektIds().has(v.projektId)) { _setProjektVlakeHidden(v.projektId, false); _updVlakeMapVisibility(); _updPdVlakeBtn(v.projektId); }
    switchTab('karta');
    const b = L.latLngBounds(kv.pts.map(p => [p.la, p.lo])); map.fitBounds(b, { padding: [40, 40], maxZoom: 18 });
    const s = kv.pts[kv.pts.length >> 1]; showKolegeVlakaInfo(v._kol, L.latLng(s.la, s.lo));
  }
  const dugme = (kl, fn, txt, ico) => `<button type="button" class="vact ${kl}" onclick="event.stopPropagation();${fn}">${ico ? `<svg class="ic" aria-hidden="true"><use href="#${ico}"/></svg>` : ''}${txt}</button>`;
  function smjer(v) {
    if (typeof VlakaDirection === 'undefined') return '';
    try { return { start: 'ka početku', end: 'ka kraju', both: 'dvosmjer' }[VlakaDirection.actualMode(v)] || ''; } catch (e) { return ''; }
  }
  function detalji(v, i, d, st, isKrak, grana, ro) {
    const p = (k, x) => `<span>${k} <b>${x}</b></span>`, r = [], k = _vlKvalZa(v), l = isKrak ? _vlDoLagera(v) : null;
    const mat = v.nm.split('.').slice(0, -1).join('.');
    const duzina = !isKrak ? '' : v.naPutu ? `<p class="vlt-duz">Krak izlazi na put, računa se samo <b>${fmtL(d)}</b></p>`
      : l && l.uz ? `<p class="vlt-duz">Do lagera <b>${fmtL(l.uk)}</b> = krak ${fmtL(d)} + ${_escHtml(mat)} ${fmtL(l.uz)}</p>` : '';
    if (st) r.push(p('Najveći nagib', st.max + ' %'), p(`Preko ${st.limit} %`, st.prekoM > 0 ? fmtL(st.prekoM) : 'nema'));
    if (v.pts.some(q => q.al && q.al !== 0)) { const e = calcElev(v.pts); r.push(p('Uspon', e.up + ' m'), p('Silaz', e.down + ' m')); }
    if (grana) r.push(p('S krakovima', fmtL(grana.ukupnoM)));
    const zt = v.pts.reduce((a, q) => q.t > a ? q.t : a, 0), sm = smjer(v);
    r.push(nacrtana(v) ? '<span><b>Nacrtana</b>, nije snimljena</span>' : zt ? p('Snimljena', fmtDateShort(new Date(zt * 1000).toISOString())) : '');
    if (sm) r.push(p('Smjer', sm));
    const f = new Set(fali(v)), red = (txt, dug) => `<div class="vfali-red"><span>${txt}</span>${dug || ''}</div>`, dg = (fn, t) => `<button type="button" onclick="event.stopPropagation();${fn}">${t}</button>`;
    let h = duzina + `<div class="vdet">${r.filter(Boolean).join('')}</div>`;
    if (v._kol) {
      const uredi = v.sbId && typeof TudjeVlake !== 'undefined' && TudjeVlake.smije(v.projektId);
      return h + `<div class="vlt-ko">Radi: <b>${_escHtml(v.ime)}</b>${v.lager ? ' · lager ' + _escHtml(_lagTxt(v)) : ''}</div><div class="vcard-actions">${dugme('', `VlakeTab.karta('${_jsAttr(v._kol)}')`, 'Karta')}${uredi ? dugme('', `TudjeVlake.otvori('${_jsAttr(v.sbId)}')`, 'Uredi') : ''}${dugme('', `VlakeTab.posaljiJednu('${_jsAttr(v._kol)}')`, 'Pošalji')}</div>`;
    }
    if (!ro) {
      if (f.has('lager')) h += red('Bez lagera', dg(`_lagerUredi(${i})`, 'Dodaj'));
      if (f.has('gps')) h += red('Slab GPS, tačnost oko ±' + Math.round(k.med) + ' m');
      if (f.has('slanje')) h += red('Čeka slanje na server', dg('VlakeTab.posalji()', 'Pošalji'));
      if (isKrak) h += `<label class="vcard-naputu" onclick="event.stopPropagation();"><input type="checkbox" onchange="event.stopPropagation();listToggleNaPutu(${i},this.checked)" ${v.naPutu ? 'checked' : ''}> Završava na putu</label>`;
    }
    h += '<div class="vcard-actions">' + (ro ? dugme('', `showVlakaOnMap(${i})`, 'Karta') + dugme('', `showElevProfile(${i})`, 'Profil') + dugme('', `VlakeTab.posaljiJednu(${i})`, 'Pošalji')
      : dugme('gl', `selI(${i});switchTab('karta');setTimeout(togRec,30)`, 'Nastavi', 'ic-pocni') + dugme('', `VlakeTab.krak(${i})`, '+ Krak') + dugme('', `showVlakaOnMap(${i})`, 'Karta')
        + dugme('', `_vlUredi(${i})`, 'Uredi') + dugme('', `_lagerUredi(${i})`, 'Lager') + dugme('', `VlakeTab.vise(${i})`, 'Više')) + '</div>';
    if (grana) h += `<button type="button" class="vkr-tog" onclick="event.stopPropagation();_vlKrakToggle(${i})">${grana.skupljen ? 'Prikaži' : 'Sakrij'} ${grana.nKrak} ${_vlKrakRijec(grana.nKrak)}</button>`;
    return h;
  }
  const izaberi = async (naslov, l) => { const i = await _dlgActions(naslov, l.map(x => ({ label: x[0] }))); if (i != null && i >= 0 && l[i]) await l[i][1](); };
  function krak(i) {
    const v = vlake[i]; if (!v) return;
    izaberi('Krak vlake ' + _escHtml(v.nm), ['L', 'D'].map(s => [(s === 'L' ? 'Lijevi' : 'Desni') + ' · ' + _escHtml(_nextKrakNm(v.nm, s)), () => _vlKrakMjesto(v, s)]));
  }
  function vise(i) {
    const v = vlake[i]; if (!v) return;
    const ja = () => vlake.indexOf(v);
    izaberi('Vlaka ' + _escHtml(v.nm), [
      ['Profil terena', () => showElevProfile(ja())],
      ['Smjer izvlačenja', () => { showVlakaOnMap(ja()); const s = v.pts[v.pts.length >> 1]; if (s) setTimeout(() => showVlakaPopup(ja(), L.latLng(s.la, s.lo)), 350); }],
      ['Preimenuj', () => preimenuj(v)], ['Premjesti u drugi projekat', () => premjesti([v, ...djeca(v)])],
      ['Pošalji kolegi', () => posaljiKml([v])], ['Obriši', () => dlV(ja())]]);
  }
  async function preimenuj(v) {
    if (recOn) { showToast('Završi snimanje pa preimenuj'); return; }
    const rod = v.kr > 0 ? vlake[_parentOf(v)] : null, n = djeca(v).length;
    if (v.kr > 0 && !rod) { showToast('Vlaka ovog kraka nije među tvojim vlakama'); return; }
    const unos = await _dlgPrompt((rod ? 'Novi broj kraka vlake ' + rod.nm : 'Novi naziv vlake (npr. T5)') + (n ? '\nSa njom se preimenuju i njeni krakovi (' + n + ').' : ''), v.nm, { title: 'Preimenuj', okLabel: 'Sačuvaj' });
    if (unos == null || !vlake.includes(v) || String(unos).trim() === v.nm) return;
    const r = _vsdImeProvjera(unos, rod, v.projektId); if (r.greska) { showToast('⚠ ' + r.greska); return; }
    const ok = await _vlPreimenujStablo(v, r.nm); if (ok && rod) v.strana = r.strana;
    showToast(ok ? '✓ Preimenovano u ' + v.nm : 'Naziv nije prihvaćen (zauzet ili slanje traje)'); rndList();
  }

  // ── Više vlaka odjednom ──
  const djeca = v => v._kol ? [] : moje().filter(x => x.nm.startsWith(v.nm + '.'));
  function oznaci(v) { const s = [v, ...djeca(v)], da = !odabir.has(v); s.forEach(x => da ? odabir.add(x) : odabir.delete(x)); rndList(); }
  function odaberi(da = true) { odabir = da ? new Set() : null; otv = ''; rndList(); }
  function odabirSve() { const l = sve(); odabir = new Set(odabir.size === l.length ? [] : l); rndList(); }
  const lista = () => { const s = new Set(sve()); return [...odabir].filter(v => s.has(v)).sort((a, b) => _vlCmpNm(a.nm, b.nm)); };
  function dno(ima) {
    const e = el('vlt-dno'), g = el('vlt-odabir'); if (!e || !g) return;
    if (!ima && odabir) odabir = null;
    document.body.classList.toggle('vlt-bira', !!odabir);
    if (!odabir) {
      g.innerHTML = '';
      e.innerHTML = (ima && !recOn ? '<button type="button" id="vlt-odaberi" onclick="VlakeTab.odaberi()">Odaberi više</button>' : '') + (_aktivniProjektId ? '<button type="button" id="vlt-izvoz" onclick="VlakeTab.izvoz()">Izvoz i uvoz</button>' : '');
      return;
    }
    const l = lista(), kol = l.some(v => v._kol), ro = isReadOnly(), bez = !l.length ? ' disabled' : '', samo = kol || ro || !l.length ? ' disabled' : '';
    g.innerHTML = `<span><b>Odabrane ${l.length}</b><small>${l.length ? fmtL(_ukupnoVlakeM(l)) : 'dodirni vlake u spisku'}</small></span><button type="button" onclick="VlakeTab.odabirSve()">Sve</button><button type="button" class="vlt-x" aria-label="Zatvori odabir" onclick="VlakeTab.odaberi(false)">✕</button>`;
    e.innerHTML = `<div id="vlt-radnje"><button type="button"${bez} onclick="VlakeTab.radnja('kolegi')">KML kolegi</button><button type="button"${bez} onclick="VlakeTab.radnja('fajl')">KML fajl</button><button type="button"${samo} onclick="VlakeTab.radnja('premjesti')">Premjesti</button><button type="button" class="br"${samo} onclick="VlakeTab.radnja('obrisi')">Obriši</button></div>${kol ? '<p>Vlake kolega možeš samo poslati.</p>' : ''}`;
  }
  function radnja(sta) {
    const l = lista(); if (!l.length) return;
    return { kolegi: () => posaljiKml(l), fajl: () => kmlFajl(l), premjesti: () => premjesti(l), obrisi: () => obrisi(l) }[sta]();
  }
  const naziv = l => 'Vlake ' + (_kmlOdjel() || '') + (l.length < 4 ? ' ' + l.map(v => v.nm).join(', ') : '');
  const posaljiKml = l => podaciPosalji('kml', naziv(l).trim(), mkKML(l));
  const kmlFajl = l => _shareKmlOrDownload(mkKMLNaziv(), mkKML(l), naziv(l), naziv(l), () => _izvFajl(mkKMLNaziv(), 'application/vnd.google-earth.kml+xml', mkKML(l), naziv(l)));
  function posaljiJednu(k) { const v = typeof k === 'number' ? vlake[k] : kolege().find(x => x._kol === k); if (v) posaljiKml([v]); }

  async function premjesti(l) {
    if (recOn) { showToast('Završi snimanje pa premjesti'); return; }
    const u = new Set(l), sam = l.find(v => v.kr > 0 && moje().some(x => v.nm.startsWith(x.nm + '.') && !u.has(x)));
    if (sam) { showToast('Krak ' + sam.nm + ' ide zajedno sa svojom vlakom — označi i nju'); return; }
    const iz = _aktivniProjektId, cilj = (_projekti || []).filter(p => p.id !== iz);
    if (!cilj.length) { showToast('Nema drugog projekta. Prvo ga napravi.'); return; }
    await izaberi('Premjesti ' + l.map(v => _escHtml(v.nm)).join(', ') + ' u', cilj.map(p => [_escHtml(['Odjel ' + String(p.odjel || '—').replace(/^odjel\s*/i, ''), p.gj, p.datum ? fmtDateShort(p.datum) : ''].filter(Boolean).join(' · ')), async () => {
      const st = _impStablo(l.map(v => ({ nm: v.nm, kr: v.kr, strana: v.strana, na_putu: v.naPutu, pts: v.pts, korisnik_id: sbUser?.id, projektant_ime: v.projektantIme, _v: v })), { id: p.id, uid: sbUser?.id });
      odabir = null;
      await _impPremjesti(st.map(t => ({ v: t.v, nm: t.novi })), iz, p.id);
    }]));
  }
  async function obrisi(l) {
    if (recOn) { showToast('Završi snimanje prije brisanja'); return; }
    const uid = sbUser?.id, unos = await _dlgPrompt('Brišu se trajno: ' + l.map(v => v.nm).join(', ') + '.\nZa potvrdu upiši koliko ih je (' + l.length + ').', '', { title: 'Obriši vlake', inputMode: 'numeric', okLabel: 'Obriši' });
    if (unos == null) return;
    if (String(unos).trim() !== String(l.length)) { showToast('Broj se ne slaže, ništa nije obrisano'); return; }
    if (sbUser?.id !== uid || recOn) return;
    odabir = null; let n = 0;
    const ove = l.filter(v => vlake.includes(v) && v.projektId === _aktivniProjektId);
    n = ove.length;
    if (n) { _sbDeleteVise(ove); for (const v of ove) _vlakaObrisi(vlake.indexOf(v), true); stopRec(); _saveLocalVlake(); rndList(); }
    showToast('Obrisano vlaka i krakova: ' + n);
  }

  // ── Izvoz i uvoz ──
  function csv() {
    const c = x => { const s = String(x ?? ''); return /[;"\n]/.test(s) || /^[=+@-]/.test(s) ? '"' + (/^[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; }, br = x => String(Math.round(x * 10) / 10).replace('.', ',');
    const lim = _vlNagibLimit(), l = sve().filter(v => v.pts.length > 1).sort((a, b) => _vlCmpNm(a.nm, b.nm));
    const t = [['Vlaka', 'Vrsta', 'Dužina (m)', 'Do lagera (m)', 'Prosječan nagib (%)', 'Najveći nagib (%)', 'Preko ' + lim + ' % (m)', 'Lager', 'Projektant', 'Stanje'],
      ...l.map(v => { const d = calcL(v.pts), s = _vlNagib(v, d), g = _vlDoLagera(v); return [v.nm, v.kr > 0 ? 'krak' : 'vlaka', Math.round(d), Math.round(g.uk), s ? br(s.avg) : '', s ? s.max : '', s ? Math.round(s.prekoM) : '', v.lager ? _lagTxt(v) : '', v._kol ? v.ime : v.projektantIme || getIme(), nacrtana(v) ? 'nacrtana' : 'snimljena']; })];
    return '\ufeff' + t.map(r => r.map(c).join(';')).join('\r\n');
  }
  function izvoz() {
    const pid = _aktivniProjektId, l = sve().filter(v => v.pts.length > 1), uv = isReadOnly() ? [] : [['Uvezi vlake (KML ili drugi projekat)', () => impVlakaOpen(pid)]];
    izaberi('Izvoz i uvoz', l.length ? [['Dužina vlaka (Word)', () => VlakeWord.otvori(pid)], ['Izvještaj sa spiskom vlaka (PDF)', () => exportProjektPDF()],
      ['Tabela za Excel', () => _izvFajl('Vlake_' + (_kmlOdjel() || 'odjel').replace(/[^\w-]+/g, '_') + '.csv', 'text/csv', csv(), 'Vlake')], ['KML svih vlaka', () => kmlFajl(l)], ['Štampa karte', () => showPrintModal()], ...uv] : uv);
  }
  return { kolege, kratko, nacrtana, danasM, fali, ceka, zaglavlje, pokrivenost: () => pok?.r || null, granice, naKarti, skloni: ukloniSloj, dodir, karta: k => { const v = kolege().find(x => x._kol === k); if (v) kartaKolege(v); }, detalji, krak, vise,
    odaberi, odabirSve, radnja, dno, posaljiJednu, izvoz, posalji: async () => { await serverPosalji(); rndList(); },
    otvorena: () => otv, bira: () => !!odabir, odabrana: v => !!odabir?.has(v), zatvori: () => { otv = ''; } };
})();
