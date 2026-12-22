// EDITOR izgleda (v6.1.0, proširen v6.1.1): admin podešava gornju traku (#tab-bar),
// donju (#action-bar), dugmad na karti i Meni — posebno za profil Administrator /
// Projektant / Terenski. Postavke idu u tabelu ui_izgled (migracija
// 20261216_ui_izgled.sql) i keširaju se lokalno, pa važe i offline.
// Svaki dio (gornja/donja/karta/meni) je NEOBAVEZAN: CSS se ubacuje samo za dio
// koji je admin stvarno podesio, ostalo zadržava zadani izgled aplikacije.
(function (g) {
  'use strict';
  const KES = 'tvlake_ui_izgled_v1';
  const PROFILI = { admin: 'Administrator', projektant: 'Projektant', teren: 'Terenski profil' };
  const CILJEVI = { gornja: 'Gornja traka', donja: 'Donja traka', karta: 'Dugmad na karti' };
  const PALETA = [
    ['#b08d57', 'Oker'], ['#d8c07a', 'Zlatna'], ['#8b929c', 'Siva'], ['#8a857c', 'Miš boja'], ['#3f4650', 'Antracit'],
    ['#2b3139', 'Antracit tamna'], ['#5f7f63', 'Zelena'], ['#9cc4dc', 'Nebo plava'], ['#e8e2d0', 'Krem'], ['#f1f5f9', 'Bijela'],
  ];
  const ZADANO = {
    gornja: { dizajn: 'staklo', bg: '#2b3139', alfa: 11, blur: 2, btnBg: '#f1f5f9', btnAlfa: 10, radius: 12, rub: '#e8e2d0', rubPx: 1.5, slova: '#d8c07a', aktivna: '#5f7f63', obris: true, fs: 0 },
    donja: { dizajn: 'staklo', bg: '#2b3139', alfa: 11, blur: 2, btnBg: '#f1f5f9', btnAlfa: 10, radius: 14, rub: '#e8e2d0', rubPx: 1.5, slova: '#e8e2d0', obris: true, fs: 0, stanja: true },
    karta: { dizajn: 'staklo', blur: 2, btnBg: '#2b3139', btnAlfa: 30, radius: 12, rub: '#e8e2d0', rubPx: 1, slova: '#e8e2d0', obris: true },
    meni: { bg: '#2b3139', alfa: 100, sekBg: '#323942', btnBg: '#3f4650', btnAlfa: 100, radius: 12, rub: '#5d6672', rubPx: 1, slova: '#e8e2d0', naglasak: '#d8c07a', ikonaBg: '#525b67', fs: 0, kolone: 0, stanja: false },
  };
  const DIZAJNI = {
    staklo: { naziv: 'Staklo', v: { alfa: 11, blur: 2, btnAlfa: 10, rubPx: 1.5, obris: true } },
    puna: { naziv: 'Puna traka', v: { alfa: 100, blur: 0, btnAlfa: 0, rubPx: 0, obris: false } },
    obris: { naziv: 'Samo obris', v: { alfa: 0, blur: 0, btnAlfa: 0, rubPx: 2, obris: true } },
    kapsula: { naziv: 'Kapsula', v: { alfa: 40, blur: 8, btnAlfa: 14, rubPx: 1, radius: 999, obris: true } },
  };
  const OBLICI = [['Uglasto', 4], ['Zaobljeno', 12], ['Jako zaobljeno', 20], ['Kapsula', 999]];
  const BOJE = [['slova', 'Slova i ikone'], ['bg', 'Podloga trake'], ['btnBg', 'Podloga dugmeta'], ['rub', 'Obris'], ['aktivna', 'Aktivni tab']];
  const BOJE_MENI = [['slova', 'Slova i ikone'], ['bg', 'Podloga Menija'], ['sekBg', 'Podloga sekcije'], ['btnBg', 'Pločica'], ['rub', 'Obris'], ['naglasak', 'Naslovi sekcija'], ['ikonaBg', 'Podloga ikone']];
  const HEX = /^#[0-9a-f]{6}$/i;

  const broj = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  const boja = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  // Zadani dio određuje koja polja postoje; tip zadane vrijednosti određuje provjeru.
  const PROVJERE = {
    dizajn: (v, d) => (DIZAJNI[v] ? v : d),
    radius: (v, d) => (v >= 999 ? 999 : broj(v, 0, 30, d)),
    alfa: (v, d) => broj(v, 0, 100, d), btnAlfa: (v, d) => broj(v, 0, 100, d),
    blur: (v, d) => broj(v, 0, 20, d), rubPx: (v, d) => broj(v, 0, 4, d),
    fs: v => (v ? broj(v, 9, 16, 0) : 0), kolone: v => (v ? broj(v, 2, 4, 0) : 0),
  };
  function normDio(t, z) {
    t = t && typeof t === 'object' ? t : {};
    const o = {};
    Object.keys(z).forEach(k => {
      if (PROVJERE[k]) o[k] = PROVJERE[k](t[k], z[k]);
      else if (typeof z[k] === 'boolean') o[k] = t[k] === undefined ? z[k] : !!t[k];
      else o[k] = boja(t[k], z[k]);
    });
    return o;
  }
  // Server/keš daju proizvoljan JSON; u CSS ide samo ono što prođe ovu provjeru.
  function normalizuj(p) {
    p = p && typeof p === 'object' ? p : {};
    const o = { v: 1, dan: !!p.dan };
    Object.keys(ZADANO).forEach(k => { if (p[k] && typeof p[k] === 'object') o[k] = normDio(p[k], ZADANO[k]); });
    return o;
  }
  function rgba(hex, alfa) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.round(alfa) / 100 + ')';
  }

  // Selektori nose tri :not(#id) da pobijede postojeća !important pravila trake
  // (ona imaju najviše 3 id-a); popup lokacije i meni Izmjeri se namjerno ne diraju.
  const X = ':not(#uie1):not(#uie2):not(#uie3)';
  const sjena = o => o.obris ? '0 0 2px #000,0 1px 3px rgba(0,0,0,.9)' : 'none';
  const fs = o => o.fs ? 'font-size:' + o.fs + 'px!important;' : '';
  const zamuti = n => { const v = n ? 'blur(' + n + 'px)' : 'none'; return 'backdrop-filter:' + v + '!important;-webkit-backdrop-filter:' + v + '!important;'; };
  const okvir = o => 'border:' + o.rubPx + 'px solid ' + (o.rubPx ? o.rub : 'transparent') + '!important;';
  const dugme = o => 'background:' + rgba(o.btnBg, o.btnAlfa) + '!important;' + okvir(o);
  const lik = o => 'border-radius:' + o.radius + 'px!important;color:' + o.slova + '!important;text-shadow:' + sjena(o) + '!important;' + fs(o);

  function cssGornja(T, G) {
    const B = T + ' #tab-bar' + X;
    return [
      T + '.tb-karta #tab-bar' + X + '{background:' + rgba(G.bg, G.alfa) + '!important;' + zamuti(G.blur) + '}',
      T + ':not(.tb-karta) #tab-bar' + X + '{background:' + G.bg + '!important;' + zamuti(0) + '}',
      B + ' .tab-btn{' + dugme(G) + lik(G) + 'box-shadow:' + (G.rubPx ? '0 0 0 1px rgba(0,0,0,.35)' : 'none') + '!important}',
      B + ' .tab-btn.active{background:' + G.aktivna + '!important}',
      B + ' .tab-btn *{color:inherit!important}',
    ];
  }
  function cssDonja(T, D) {
    const B = T + ' #action-bar' + X;
    const svi = ['> button', '#ab-izmjeri', '#ab-loc'];
    const sel = (lista, dodatak) => lista.map(s => B + ' ' + s + (dodatak || '')).join(',');
    const obojivi = ['> button' + (D.stanja ? ':not(#brec)' : ''), '#ab-izmjeri'].concat(D.stanja ? [] : ['#ab-loc']);
    return [
      B + ':not(.solo-loc){background:' + rgba(D.bg, D.alfa) + '!important;' + zamuti(D.blur) + 'border-color:' + rgba(D.rub, Math.min(60, D.alfa + 20)) + '!important}',
      sel(obojivi) + '{' + dugme(D) + '}',
      sel(svi) + '{' + lik(D) + '}',
      sel(svi, ' > span:not(.ab-ico)') + '{color:inherit!important;' + fs(D) + '}',
    ];
  }
  function cssKarta(T, K) {
    const B = T + ' #map-ctrl-bar' + X;
    const okviri = [B + ' #map-zoom-btns', B + ' #map-layer-btns > button'].join(',');
    return [
      okviri + '{' + dugme(K) + lik(K) + zamuti(K.blur) + '}',
      B + ' #map-zoom-btns button{background:transparent!important;color:' + K.slova + '!important;text-shadow:' + sjena(K) + '!important}',
      B + ' button *{color:inherit!important}',
    ];
  }
  function cssMeni(T, M) {
    const B = T + ' #menu-dropdown' + X;
    // Red Server nosi boje stanja (čeka slanje, nova verzija) — po izboru ostaju.
    const plocica = '.mdrop-item' + (M.stanja ? ':not(#mdrop-server):not(#mdrop-primljeni):not(#menu-azuriraj)' : '');
    const boje = '--sek:' + M.naglasak + ';--sek-i:' + M.ikonaBg + ';--sek-ink:' + M.slova + ';';
    const r = [
      B + '{background:' + rgba(M.bg, M.alfa) + '!important;border-color:' + M.rub + '!important;color:' + M.slova + '!important;' + boje + '}',
      B + ' .mdrop-top,' + B + ' .mdrop-scroll,' + B + ' .mdrop-footer{background:transparent!important;color:' + M.slova + '!important}',
      B + ' .mdrop-top b,' + B + ' .mdrop-user,' + B + ' .mdrop-tema{color:' + M.slova + '!important}',
      B + ' .mdrop-sections > *{' + boje + '}',
      B + ' .mdrop-section,' + B + ' .mdrop-trazi{background:' + M.sekBg + '!important;' + okvir(M) + 'border-radius:' + Math.min(30, M.radius + 2) + 'px!important}',
      B + ' .mdrop-trazi input,' + B + ' .mdrop-trazi svg{color:' + M.slova + '!important}',
      B + ' .mdrop-hdr{color:' + M.naglasak + '!important}',
      B + ' ' + plocica + '{' + dugme(M) + 'border-radius:' + M.radius + 'px!important;color:' + M.slova + '!important;box-shadow:none!important}',
      B + ' ' + plocica + ' small{color:inherit!important;opacity:.75}',
      B + ' ' + plocica + ' .mdrop-ico:not(.dm-map-art){background:' + M.ikonaBg + '!important;color:' + M.slova + '!important;--dm-accent:' + M.slova + '}',
    ];
    if (M.fs) r.push(B + ' .mdrop-lbl{' + fs(M) + '}');
    if (M.kolone) r.push(B + ' .mdrop-section:not(details):not(.mdrop-hitno),' + B + ' .mdrop-rac-g{grid-template-columns:repeat(' + M.kolone + ',minmax(0,1fr))!important}');
    return r;
  }
  const GRADI = { gornja: cssGornja, donja: cssDonja, karta: cssKarta, meni: cssMeni };
  function css(p) {
    p = normalizuj(p);
    const T = (p.dan ? 'html' : 'html:not([data-field-theme=day])') + ' body';
    return Object.keys(GRADI).reduce((r, k) => (p[k] ? r.concat(GRADI[k](T, p[k])) : r), []).join('\n');
  }

  let _sve = (function () { try { const o = JSON.parse(localStorage.getItem(KES) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  let _ed = null; // { profil, tab:'trake'|'meni', ciljevi:Set, boja, nacrti:{profil:postavke|null}, izmijenjeno:Set }

  function profilKorisnika() {
    try { if (typeof isSpdField === 'function' && isSpdField()) return 'teren'; } catch (e) {}
    try { if (typeof isAdmin === 'function' && isAdmin()) return 'admin'; } catch (e) {}
    return 'projektant';
  }
  function upisiStil(txt) {
    let el = document.getElementById('ui-izgled-css');
    if (!txt) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'ui-izgled-css'; document.head.appendChild(el); }
    if (el.textContent !== txt) el.textContent = txt;
  }
  function primijeni() {
    if (_ed) { const n = _ed.nacrti[_ed.profil]; upisiStil(n ? css(n) : ''); return; }
    const p = _sve[profilKorisnika()];
    upisiStil(p ? css(p) : '');
  }
  function sacuvajKes() { try { localStorage.setItem(KES, JSON.stringify(_sve)); } catch (e) {} }

  async function ucitaj() {
    if (typeof sb === 'undefined' || !sb || typeof sbUser === 'undefined' || !sbUser || sbUser._cachedStub || navigator.onLine === false) return false;
    try {
      const q = sb.from('ui_izgled').select('profil,postavke');
      const r = typeof _withTimeout === 'function' ? await _withTimeout(q, 10000) : await q;
      if (r.error) throw r.error;
      const novo = {};
      (r.data || []).forEach(x => { if (PROFILI[x.profil]) novo[x.profil] = normalizuj(x.postavke); });
      _sve = novo; sacuvajKes(); primijeni();
      return true;
    } catch (e) { return false; }
  }

  // ── Editor (samo pravi admin) ──────────────────────────────────────────────
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function jeAdmin() { try { return typeof _stvarnoAdmin === 'function' ? _stvarnoAdmin() : !!(g.sbProfile && g.sbProfile.is_admin); } catch (e) { return false; } }
  function poruka(t) { if (typeof showToast === 'function') showToast(t); }

  function otvori() {
    if (!jeAdmin()) { poruka('Editor izgleda je samo za administratora.'); return; }
    const nacrti = {};
    Object.keys(PROFILI).forEach(k => { nacrti[k] = _sve[k] ? normalizuj(_sve[k]) : null; });
    _ed = { profil: profilKorisnika(), tab: 'trake', ciljevi: new Set(['gornja']), boja: 'slova', nacrti, izmijenjeno: new Set(), status: '' };
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    let bg = document.getElementById('uie-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'uie-bg';
      bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Editor izgleda');
      bg.addEventListener('click', klik);
      bg.addEventListener('input', unos);
      bg.addEventListener('change', izborCilja);
      document.body.appendChild(bg);
    }
    render(); primijeni();
    ucitaj().then(ok => { if (ok && _ed) { Object.keys(PROFILI).forEach(k => { if (!_ed.izmijenjeno.has(k)) _ed.nacrti[k] = _sve[k] ? normalizuj(_sve[k]) : null; }); render(); primijeni(); } });
  }
  function zatvori() {
    if (_ed && _ed.izmijenjeno.size && typeof confirm === 'function' && !confirm('Ima nesačuvanih izmjena. Zatvoriti bez čuvanja?')) return;
    _ed = null; document.getElementById('uie-bg')?.remove(); document.getElementById('uie-nazad')?.remove(); primijeni();
  }
  function nacrt() {
    if (!_ed.nacrti[_ed.profil]) _ed.nacrti[_ed.profil] = normalizuj({});
    return _ed.nacrti[_ed.profil];
  }
  const meta = () => (_ed.tab === 'meni' ? ['meni'] : Object.keys(CILJEVI).filter(k => _ed.ciljevi.has(k)));
  // Vrijednosti koje kontrole prikazuju: prvi označeni cilj, a polja koja on nema
  // (npr. "aktivni tab" uz dugmad na karti) uzimaju se od sljedećeg označenog.
  function prikaz() {
    const p = _ed.nacrti[_ed.profil] || {};
    return meta().reverse().reduce((o, k) => Object.assign(o, p[k] || ZADANO[k]), {});
  }
  // Izmjena ide na SVE označene ciljeve, ali samo na polja koja cilj stvarno ima.
  function upisi(polja) {
    const p = nacrt();
    meta().forEach(k => {
      const nova = Object.keys(polja).filter(f => f in ZADANO[k]);
      if (!nova.length) return;
      if (!p[k]) p[k] = normDio({}, ZADANO[k]);
      nova.forEach(f => { p[k][f] = polja[f]; });
    });
  }
  function promijenjeno(crtaj) { _ed.izmijenjeno.add(_ed.profil); _ed.status = ''; primijeni(); if (crtaj) render(); else statusRed(); }

  function zadano() {
    const p = _ed.nacrti[_ed.profil];
    if (p) meta().forEach(k => { delete p[k]; });
    if (p && !Object.keys(ZADANO).some(k => p[k])) _ed.nacrti[_ed.profil] = null;
    promijenjeno(true);
  }
  function pogledajMeni() {
    const bg = document.getElementById('uie-bg'); if (!bg) return;
    bg.classList.add('uie-skriven');
    const nazad = document.createElement('button');
    nazad.type = 'button'; nazad.id = 'uie-nazad'; nazad.textContent = '‹ Nazad u EDITOR';
    nazad.addEventListener('click', () => {
      nazad.remove(); bg.classList.remove('uie-skriven');
      try { if (typeof closeMenuDropdown === 'function') closeMenuDropdown(); } catch (e) {}
    });
    document.body.appendChild(nazad);
    // Poslije tekućeg klika — inače ga "klik van Menija" odmah zatvori.
    setTimeout(() => { try { if (typeof toggleMenuDropdown === 'function') toggleMenuDropdown(); } catch (e) {} }, 60);
  }

  function klik(e) {
    const bg = e.currentTarget;
    e.stopPropagation();
    if (e.target === bg || e.target.closest('.uie-x')) { zatvori(); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'profil') { _ed.profil = v; render(); primijeni(); return; }
    if (a === 'tab') { _ed.tab = v; _ed.boja = 'slova'; render(); return; }
    if (a === 'boja') { _ed.boja = v; render(); return; }
    if (a === 'paleta') { upisi({ [_ed.boja]: v }); promijenjeno(true); return; }
    if (a === 'dizajn') { upisi(Object.assign({ dizajn: v }, DIZAJNI[v].v)); promijenjeno(true); return; }
    if (a === 'oblik') { upisi({ radius: Number(v) }); promijenjeno(true); return; }
    if (a === 'kolone') { upisi({ kolone: Number(v) }); promijenjeno(true); return; }
    if (a === 'kopiraj') {
      const izvor = normalizuj(nacrt());
      Object.keys(PROFILI).forEach(k => { if (k !== _ed.profil) { _ed.nacrti[k] = normalizuj(izvor); _ed.izmijenjeno.add(k); } });
      _ed.status = 'Kopirano na sve profile — pritisni Sačuvaj.'; render(); return;
    }
    if (a === 'zadano') { zadano(); return; }
    if (a === 'pogled') { pogledajMeni(); return; }
    if (a === 'sacuvaj') { sacuvaj(); }
  }
  function izborCilja(e) {
    const c = e.target.dataset && e.target.dataset.c; if (!c || !_ed) return;
    if (e.target.checked) _ed.ciljevi.add(c); else if (_ed.ciljevi.size > 1) _ed.ciljevi.delete(c);
    render();
  }
  function unos(e) {
    const el = e.target; const k = el.dataset && el.dataset.k; if (!k || !_ed) return;
    if (k === 'dan') { nacrt().dan = el.checked; promijenjeno(false); return; }
    if (el.type === 'checkbox') upisi({ [k]: el.checked });
    else if (el.type === 'color') upisi({ [k]: el.value });
    else if (k === 'providnost') upisi({ alfa: 100 - Number(el.value) });
    else if (k === 'btnProv') upisi({ btnAlfa: 100 - Number(el.value) });
    else upisi({ [k]: Number(el.value) });
    const out = el.parentElement && el.parentElement.querySelector('output');
    if (out) out.textContent = izlaz(k, el.value);
    promijenjeno(false);
  }
  const izlaz = (k, v) => (k === 'radius' ? (Number(v) >= 999 ? 'kapsula' : v + ' px') : k === 'blur' || k === 'rubPx' ? v + ' px' : k === 'fs' ? (Number(v) ? v + ' px' : 'zadano') : v + ' %');

  async function sacuvaj() {
    const prof = Array.from(_ed.izmijenjeno);
    if (!prof.length) { _ed.status = 'Nema izmjena za čuvanje.'; statusRed(); return; }
    if (typeof sb === 'undefined' || !sb || navigator.onLine === false) { _ed.status = 'Čuvanje traži internet — izmjene su još samo u editoru.'; statusRed(); return; }
    _ed.status = 'Čuvam…'; statusRed();
    const greske = [];
    for (const k of prof) {
      const p = _ed.nacrti[k];
      try {
        const r = await sb.rpc('admin_set_ui_izgled', { p_profil: k, p_postavke: p ? normalizuj(p) : null });
        if (r.error) throw r.error;
        if (p) _sve[k] = normalizuj(p); else delete _sve[k];
        _ed.izmijenjeno.delete(k);
      } catch (e) {
        const m = String((e && (e.message || e.code)) || e);
        greske.push(PROFILI[k] + ': ' + (/PGRST202|PGRST205|42P01|does not exist|ui_izgled/i.test(m) ? 'server nema tabelu — pokreni migraciju 20261216_ui_izgled.sql' : m));
      }
    }
    sacuvajKes();
    _ed.status = greske.length ? 'Nije sačuvano — ' + greske.join(' · ') : 'Sačuvano. Korisnici dobiju izgled pri sljedećem pokretanju ili osvježavanju.';
    render(); primijeni();
  }
  function statusRed() {
    const s = document.getElementById('uie-status'); if (!s || !_ed) return;
    s.textContent = _ed.status || (_ed.izmijenjeno.size ? 'Nesačuvano: ' + Array.from(_ed.izmijenjeno).map(k => PROFILI[k]).join(', ') : (_ed.nacrti[_ed.profil] ? 'Sačuvan izgled za ovaj profil.' : 'Ovaj profil koristi zadani izgled aplikacije.'));
  }

  const lbl = t => '<div class="uie-lbl">' + t + '</div>';
  const chip = (a, v, naziv, izabran) => '<button type="button" data-a="' + a + '" data-v="' + v + '" aria-pressed="' + !!izabran + '">' + esc(naziv) + '</button>';
  const chips = (a, parovi, sel) => '<div class="uie-chips">' + parovi.map(([v, n]) => chip(a, v, n, v === sel)).join('') + '</div>';
  const kv = (k, n, v) => '<label class="uie-chk"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '><span>' + n + '</span></label>';
  const klizac = (k, n, v, min, max, st) => '<label class="uie-kl"><span>' + n + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + (st || 1) + '" value="' + v + '"><output>' + izlaz(k, v) + '</output></label>';

  function bojeHtml(t, popis) {
    const polja = popis.filter(([k]) => k in t);
    if (!polja.some(([k]) => k === _ed.boja)) _ed.boja = polja[0][0];
    const k = _ed.boja;
    return lbl('Boje — izaberi šta bojiš, pa boju') +
      '<div class="uie-chips">' + polja.map(([f, n]) => '<button type="button" data-a="boja" data-v="' + f + '" aria-pressed="' + (f === k) + '"><i class="uie-tacka" style="background:' + t[f] + '"></i>' + n + '</button>').join('') + '</div>' +
      '<div class="uie-paleta">' + PALETA.map(([h, n]) => '<button type="button" data-a="paleta" data-v="' + h + '" aria-pressed="' + (t[k] === h) + '"><i style="background:' + h + '"></i><span>' + n + '</span></button>').join('') + '</div>' +
      '<label class="uie-boja"><input type="color" data-k="' + k + '" value="' + t[k] + '"><span>Druga boja po izboru</span></label>';
  }
  const oblikHtml = (naslov, t) => lbl(naslov) + chips('oblik', OBLICI.map(([n, v]) => [v, n]), t.radius) + (t.radius >= 999 ? '' : klizac('radius', 'Zaobljenje', t.radius, 0, 30));

  function trakeHtml() {
    const t = prikaz();
    const traka = 'alfa' in t;
    return lbl('Šta mijenjaš (može više odjednom)') +
      '<div class="uie-ciljevi">' + Object.keys(CILJEVI).map(k => '<label><input type="checkbox" data-c="' + k + '"' + (_ed.ciljevi.has(k) ? ' checked' : '') + '><span>' + CILJEVI[k] + '</span></label>').join('') + '</div>' +
      lbl('Dizajn') + chips('dizajn', Object.keys(DIZAJNI).map(k => [k, DIZAJNI[k].naziv]), t.dizajn) +
      oblikHtml('Oblik dugmadi', t) + bojeHtml(t, BOJE) +
      lbl('Providnost i obris') +
      (traka ? klizac('providnost', 'Providnost trake', 100 - t.alfa, 0, 100) : '') +
      klizac('blur', 'Zamućenje iza', t.blur, 0, 20) +
      klizac('btnProv', 'Providnost dugmeta', 100 - t.btnAlfa, 0, 100) +
      klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5) +
      ('fs' in t ? klizac('fs', 'Veličina slova', t.fs, 0, 16) : '') +
      kv('obris', 'Tamni obris oko slova (čitljivost na karti)', t.obris) +
      ('stanja' in t ? kv('stanja', 'Zadrži boje stanja (Lokacija, Snimi vlaku)', t.stanja) : '');
  }
  function meniHtml() {
    const t = prikaz();
    return '<button type="button" class="uie-pogled" data-a="pogled">👁 Pogledaj Meni uživo</button>' +
      lbl('Kolone pločica') + chips('kolone', [[0, 'Zadano'], [2, '2'], [3, '3'], [4, '4']], t.kolone) +
      oblikHtml('Oblik pločica', t) + bojeHtml(t, BOJE_MENI) +
      lbl('Providnost, obris i slova') +
      klizac('providnost', 'Providnost Menija', 100 - t.alfa, 0, 100) +
      klizac('btnProv', 'Providnost pločice', 100 - t.btnAlfa, 0, 100) +
      klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5) +
      klizac('fs', 'Veličina slova', t.fs, 0, 16) +
      kv('stanja', 'Zadrži boje reda Server (Pošalji, Pošta, Ažuriraj)', t.stanja);
  }
  function render() {
    const bg = document.getElementById('uie-bg'); if (!bg || !_ed) return;
    const sc = bg.querySelector('.uie-body')?.scrollTop || 0;
    const p = _ed.nacrti[_ed.profil] || {};
    bg.innerHTML = '<section class="uie-sh">' +
      '<header class="uie-h"><div><b>EDITOR izgleda</b><small>Trake, dugmad i Meni po profilu</small></div><button type="button" class="uie-x" aria-label="Zatvori editor">✕</button></header>' +
      '<div class="uie-body">' +
      lbl('Profil') + chips('profil', Object.keys(PROFILI).map(k => [k, PROFILI[k] + (_ed.izmijenjeno.has(k) ? ' •' : '')]), _ed.profil) +
      '<div class="uie-chips uie-tabs">' + chip('tab', 'trake', 'Trake i dugmad', _ed.tab === 'trake') + chip('tab', 'meni', 'Meni', _ed.tab === 'meni') + '</div>' +
      (_ed.tab === 'meni' ? meniHtml() : trakeHtml()) +
      kv('dan', 'Primijeni i u dnevnom modu', p.dan) +
      '</div>' +
      '<footer class="uie-f"><p id="uie-status" aria-live="polite"></p><div class="uie-akc">' +
      '<button type="button" data-a="zadano">' + (_ed.tab === 'meni' ? 'Zadani Meni' : 'Zadano za označeno') + '</button><button type="button" data-a="kopiraj">Kopiraj na sve profile</button>' +
      '<button type="button" class="uie-sac" data-a="sacuvaj">Sačuvaj</button></div></footer></section>';
    const body = bg.querySelector('.uie-body'); if (body) body.scrollTop = sc;
    statusRed();
  }

  g.UiEditor = { otvori, zatvori, ucitaj, primijeni, css, normalizuj, profilKorisnika, _stanje: () => ({ sve: _sve, ed: _ed }) };
})(typeof window !== 'undefined' ? window : globalThis);
