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
    donja: { ikonaBg: '#525b67', dizajn: 'staklo', bg: '#2b3139', alfa: 11, blur: 2, btnBg: '#f1f5f9', btnAlfa: 10, radius: 14, rub: '#e8e2d0', rubPx: 1.5, slova: '#e8e2d0', obris: true, fs: 0, stanja: true },
    karta: { dizajn: 'staklo', blur: 2, btnBg: '#2b3139', btnAlfa: 30, radius: 12, rub: '#e8e2d0', rubPx: 1, slova: '#e8e2d0', obris: true },
    meni: { bg: '#2b3139', alfa: 100, sekBg: '#323942', btnBg: '#3f4650', btnAlfa: 100, radius: 12, rub: '#5d6672', rubPx: 1, slova: '#e8e2d0', naglasak: '#d8c07a', ikonaBg: '#525b67', fs: 0, kolone: 0, stanja: false, izgled: 'plocice', bojeSek: false },
  };
  // Raspored stavki u Meniju (v6.2.2)
  const IZGLEDI = { plocice: 'Pločice', krugovi: 'Krugovi', kartice: 'Kartice', lista: 'Lista' };
  const DIZAJNI = {
    staklo: { naziv: 'Staklo', v: { alfa: 11, blur: 2, btnAlfa: 10, rubPx: 1.5, obris: true } },
    puna: { naziv: 'Puna traka', v: { alfa: 100, blur: 0, btnAlfa: 0, rubPx: 0, obris: false } },
    obris: { naziv: 'Samo obris', v: { alfa: 0, blur: 0, btnAlfa: 0, rubPx: 2, obris: true } },
    kapsula: { naziv: 'Kapsula', v: { alfa: 40, blur: 8, btnAlfa: 14, rubPx: 1, radius: 999, obris: true } },
  };
  const OBLICI = [['Uglasto', 4], ['Zaobljeno', 12], ['Jako zaobljeno', 20], ['Kapsula', 999]];
  const BOJE = [['ikonaBg', 'Podloga ikone (donja)'], ['slova', 'Slova i ikone'], ['bg', 'Podloga trake'], ['btnBg', 'Podloga dugmeta'], ['rub', 'Obris'], ['aktivna', 'Aktivni tab']];
  const BOJE_MENI = [['slova', 'Slova i ikone'], ['bg', 'Podloga Menija'], ['sekBg', 'Podloga sekcije'], ['btnBg', 'Pločica'], ['rub', 'Obris'], ['naglasak', 'Naslovi sekcija'], ['ikonaBg', 'Podloga ikone']];
  const HEX = /^#[0-9a-f]{6}$/i;

  // Šablon mijenja sve četiri cjeline odjednom iz nekoliko osnovnih boja.
  const sablon = (naziv, c) => {
    const traka = { dizajn: 'staklo', bg: c.bg, alfa: c.alfa, blur: 4, btnBg: c.dugme, btnAlfa: c.dugmeAlfa, radius: c.radius, rub: c.rub, rubPx: c.rubPx, slova: c.slova, obris: c.obris, fs: 0 };
    return {
      naziv, c,
      v: {
        gornja: Object.assign({}, traka, { aktivna: c.aktivna }),
        donja: Object.assign({}, traka, { ikonaBg: c.ikona, stanja: true }),
        karta: { dizajn: 'staklo', blur: 4, btnBg: c.bg, btnAlfa: Math.max(c.alfa, 70), radius: c.radius, rub: c.rub, rubPx: c.rubPx, slova: c.slova, obris: c.obris },
        meni: { bg: c.bg, alfa: 100, sekBg: c.sek, btnBg: c.dugme2, btnAlfa: 100, radius: Math.min(c.radius, 30), rub: c.rub, rubPx: 1, slova: c.slova, naglasak: c.naglasak, ikonaBg: c.ikona, fs: 0, kolone: 0, stanja: false },
      },
    };
  };
  const SABLONI = {
    zlatna: sablon('Antracit i zlatna', { bg: '#2b3139', alfa: 80, dugme: '#3f4650', dugmeAlfa: 80, dugme2: '#3f4650', sek: '#323942', ikona: '#525b67', rub: '#8a7a52', rubPx: 1, slova: '#e3cf94', naglasak: '#d8c07a', aktivna: '#6b5a2e', radius: 14, obris: true }),
    oker: sablon('Miš i oker', { bg: '#4a4742', alfa: 80, dugme: '#5b5750', dugmeAlfa: 80, dugme2: '#5b5750', sek: '#524e48', ikona: '#6d675e', rub: '#b08d57', rubPx: 1, slova: '#f1ead9', naglasak: '#d3b074', aktivna: '#8a6d3f', radius: 10, obris: true }),
    nebo: sablon('Nebo plava (svijetla)', { bg: '#e6eef3', alfa: 88, dugme: '#ffffff', dugmeAlfa: 85, dugme2: '#ffffff', sek: '#d5e4ee', ikona: '#c3dbe9', rub: '#6f93aa', rubPx: 1, slova: '#1f2f3a', naglasak: '#2f6583', aktivna: '#9cc4dc', radius: 999, obris: false }),
    suma: sablon('Šumska zelena', { bg: '#26342a', alfa: 80, dugme: '#34463a', dugmeAlfa: 80, dugme2: '#34463a', sek: '#2e3d32', ikona: '#4f6b52', rub: '#7f9a7f', rubPx: 1.5, slova: '#e8e2d0', naglasak: '#a9c4a0', aktivna: '#5f7f63', radius: 6, obris: true }),
  };

  // Šabloni samo za Meni (v6.2.2): svaki ima svoj raspored, ne samo boje. bojeSek = ikona nosi boju svoje sekcije.
  const mstil = (naziv, opis, c) => ({ naziv, opis, v: Object.assign({ alfa: 100, btnAlfa: 100, rubPx: 1, fs: 0, kolone: 0, stanja: false, bojeSek: true }, c) });
  const MENI_SABLONI = {
    noc: mstil('Ponoć', 'okrugle ikone', { izgled: 'krugovi', bg: '#0b1120', sekBg: '#121a2c', btnBg: '#121a2c', rub: '#243049', radius: 18, slova: '#e8eefb', naglasak: '#8fb4ff', ikonaBg: '#2b4a86' }),
    lista: mstil('Grafit', 'pregledna lista', { izgled: 'lista', bg: '#16181d', sekBg: '#22252c', btnBg: '#22252c', rub: '#363b45', radius: 14, slova: '#f3f4f6', naglasak: '#a9b1bf', ikonaBg: '#4b5563' }),
    bijela: mstil('Svijetla', 'bijele pločice', { izgled: 'plocice', bg: '#eef1f5', sekBg: '#ffffff', btnBg: '#f5f7fa', rub: '#d5dce5', radius: 16, slova: '#17212e', naglasak: '#475569', ikonaBg: '#0f766e' }),
    more: mstil('Tirkizna', 'široke kartice', { izgled: 'kartice', bg: '#07252b', sekBg: '#0c323a', btnBg: '#124650', rub: '#1f6673', radius: 14, slova: '#e6fbfd', naglasak: '#5eead4', ikonaBg: '#0f766e', bojeSek: false }),
    suma: mstil('Krošnja', 'zelene pločice', { izgled: 'plocice', bg: '#14231a', sekBg: '#1b3024', btnBg: '#26422f', rub: '#3d6249', radius: 22, slova: '#f2f0e2', naglasak: '#bfe08a', ikonaBg: '#4d7a3a', bojeSek: false }),
    zlatni: mstil('Crno zlato', 'tanki zlatni obris', { izgled: 'plocice', bg: '#0d0d0f', sekBg: '#131316', btnBg: '#0d0d0f', rub: '#8a7038', radius: 6, slova: '#f3e7c4', naglasak: '#e0b84f', ikonaBg: '#2a2312', bojeSek: false }),
  };
  const SEK_BOJE = { teren: '#15803d', karte: '#0369a1', proj: '#b45309', izg: '#7c3aed', rac: '#526077' };

  const broj = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  const boja = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  // Zadani dio određuje koja polja postoje; tip zadane vrijednosti određuje provjeru.
  const PROVJERE = {
    dizajn: (v, d) => (DIZAJNI[v] ? v : d), izgled: (v, d) => (IZGLEDI[v] ? v : d),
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

  // Zadana noćna tema ikonama daje tamni drop-shadow; bez obrisa bi ostao kao mrlja.
  const ikonaSjena = (sel, o) => sel + '{filter:' + (o.obris ? 'drop-shadow(0 0 1px #000) drop-shadow(0 1px 2px rgba(0,0,0,.8))' : 'none') + '!important}';

  function cssGornja(T, G) {
    const B = T + ' #tab-bar' + X;
    return [
      T + '.tb-karta #tab-bar' + X + '{background:' + rgba(G.bg, G.alfa) + '!important;' + zamuti(G.blur) + '}',
      T + ':not(.tb-karta) #tab-bar' + X + '{background:' + G.bg + '!important;' + zamuti(0) + '}',
      B + ' .tab-btn{' + dugme(G) + lik(G) + 'box-shadow:' + (G.rubPx ? '0 0 0 1px rgba(0,0,0,.35)' : 'none') + '!important}',
      B + ' .tab-btn.active{background:' + G.aktivna + '!important}',
      B + ' .tab-btn *{color:inherit!important}',
      B + ' .tab-btn.active .tbi{background:transparent!important;border-color:transparent!important}',
      ikonaSjena(B + ' .tab-btn .tbi', G),
    ];
  }
  function cssDonja(T, D) {
    const B = T + ' #action-bar' + X;
    const svi = ['> button', '#ab-izmjeri', '#ab-loc'];
    const sel = (lista, dodatak) => lista.map(s => B + ' ' + s + (dodatak || '')).join(',');
    // Boje stanja: Snimi vlaku ostaje cijelo svoje, a Lokacija zadržava obris i
    // kvadrat ikone (crveno/žuto/zeleno) — podloga i slova se ipak mijenjaju.
    const bezBrec = '> button' + (D.stanja ? ':not(#brec)' : '');
    const ikone = [bezBrec, '#ab-izmjeri'].concat(D.stanja ? [] : ['#ab-loc']);
    return [
      B + ':not(.solo-loc){background:' + rgba(D.bg, D.alfa) + '!important;' + zamuti(D.blur) + 'border-color:' + rgba(D.rub, Math.min(60, D.alfa + 20)) + '!important}',
      sel([bezBrec, '#ab-izmjeri', '#ab-loc']) + '{background:' + rgba(D.btnBg, D.btnAlfa) + '!important}',
      sel(ikone) + '{' + okvir(D) + '}',
      sel(svi) + '{' + lik(D) + '}',
      sel(svi, ' > span:not(.ab-ico)') + '{color:inherit!important;' + fs(D) + '}',
      sel(ikone, ' .ab-ico') + '{background:' + D.ikonaBg + '!important;color:' + D.slova + '!important;--dm-accent:' + D.slova + '}',
      sel(ikone, ' .ab-ico svg') + '{color:' + D.slova + '!important}',
      ikonaSjena(sel(svi, ' .ab-ico svg'), D),
    ];
  }
  function cssKarta(T, K) {
    const B = T + ' #map-ctrl-bar' + X;
    const okviri = [B + ' #map-zoom-btns', B + ' #map-layer-btns > button'].join(',');
    return [
      okviri + '{' + dugme(K) + lik(K) + zamuti(K.blur) + '}',
      B + ' #map-zoom-btns button{background:transparent!important;color:' + K.slova + '!important;text-shadow:' + sjena(K) + '!important}',
      B + ' button *{color:inherit!important}',
      ikonaSjena(B + ' .ic', K),
    ];
  }
  function cssMeni(T, M) {
    const B = T + ' #menu-dropdown' + X;
    // Red Server nosi boje stanja (čeka slanje, nova verzija) — po izboru ostaju.
    // "Ažuriraj" je uvijek zlatan, bez obzira na šablon.
    const plocica = '.mdrop-item:not(#menu-azuriraj)' + (M.stanja ? ':not(#mdrop-server):not(#mdrop-primljeni)' : '');
    const boje = '--sek:' + M.naglasak + ';--sek-i:' + M.ikonaBg + ';--sek-ink:' + M.slova + ';--field-ink:' + M.slova + ';--field-muted:' + mijesaj(M.slova, M.sekBg, 72) + ';--field-border:' + M.rub + ';--field-bg:' + M.btnBg + ';--field-card:' + M.sekBg + ';';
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
    r.push(B + ' #menu-azuriraj{border-radius:' + M.radius + 'px!important}');
    if (M.bojeSek) {
      const ik = (sel, h) => r.push(sel + ' .mdrop-ico:not(.dm-map-art){background:' + h + '!important;color:#fff!important;--dm-accent:#fff}');
      Object.keys(SEK_BOJE).forEach(k => ik(B + ' .mdrop-sek-' + k + ' ' + plocica, SEK_BOJE[k]));
      if (!M.stanja) { ik(B + ' #mdrop-server' + X, SEK_BOJE.karte); ik(B + ' #mdrop-primljeni' + X, SEK_BOJE.teren); }
    }
    if (svj(M.bg) > .4) r.push(B + ' .mdrop-x{color:#b91c1c!important;--x-crvena:#b91c1c}');
    const G = B + ' .mdrop-section:not(details):not(.mdrop-hitno),' + B + ' .mdrop-rac-g', I = B + ' :is(.mdrop-section:not(.mdrop-hitno),.mdrop-rac-g) .mdrop-item' + X, U = I + ':not(.mdrop-siroka)';
    if (M.izgled === 'krugovi') r.push(
      U + '{background:transparent!important;border-color:transparent!important;min-height:90px!important;gap:7px!important;padding:6px 2px!important}',
      U + ' .mdrop-ico{width:52px!important;height:52px!important;border-radius:50%!important}',
      U + ' .mdrop-ico .dm-menu-svg{width:29px!important;height:29px!important}', U + ' .mdrop-ico.dm-map-art .dm-menu-svg{width:52px!important;height:52px!important}');
    if (M.izgled === 'kartice') r.push(
      G + '{grid-template-columns:repeat(2,minmax(0,1fr))!important}',
      U + '{flex-direction:row!important;justify-content:flex-start!important;text-align:left!important;gap:9px!important;min-height:58px!important;padding:7px 9px!important}', U + ' .mdrop-lbl{min-width:0}');
    if (M.izgled === 'lista') r.push(
      G + '{grid-template-columns:minmax(0,1fr)!important;gap:0!important}',
      I + '{flex-direction:row!important;justify-content:flex-start!important;text-align:left!important;gap:13px!important;min-height:52px!important;padding:6px 8px!important;background:transparent!important;border:0!important;border-top:1px solid ' + M.rub + '!important;border-radius:0!important;font-size:15px!important}',
      I + ' .mdrop-lbl{flex:1;min-width:0}', U + '::after{content:"›";font:600 20px/1 system-ui;opacity:.55}');
    if (M.fs) r.push(B + ' .mdrop-lbl{' + fs(M) + '}');
    if (M.kolone && M.izgled !== 'lista') r.push(B + ' .mdrop-section:not(details):not(.mdrop-hitno),' + B + ' .mdrop-rac-g{grid-template-columns:repeat(' + M.kolone + ',minmax(0,1fr))!important}');
    return r;
  }
  const GRADI = { gornja: cssGornja, donja: cssDonja, karta: cssKarta, meni: cssMeni };
  function css(p) {
    p = normalizuj(p);
    const T = (p.dan ? 'html' : 'html:not([data-field-theme=day])') + ' body';
    return Object.keys(GRADI).reduce((r, k) => (p[k] ? r.concat(GRADI[k](T, p[k])) : r), []).join('\n');
  }

  let _sve = (function () { try { const o = JSON.parse(localStorage.getItem(KES) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  let _ed = null; // { profil, tab:'trake'|'meni'|'sabloni', koraci:[], ciljevi:Set, boja, nacrti:{profil:postavke|null}, izmijenjeno:Set }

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
    _ed = { profil: profilKorisnika(), tab: 'sabloni', sekcije: { dizajn: true, boje: true }, ciljevi: new Set(Object.keys(CILJEVI)), boja: 'slova', koraci: [], pregledPrije: g._pregledKao, nacrti, izmijenjeno: new Set(), status: '' };
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    let bg = document.getElementById('uie-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'uie-bg';
      bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Editor izgleda');
      bg.addEventListener('click', klik);
      bg.addEventListener('input', unos);
      bg.addEventListener('change', izborCilja);
      // Otvorene cjeline se pamte jer se panel crta iznova poslije svake izmjene.
      bg.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.s; if (k && _ed) _ed.sekcije[k] = e.target.open; }, true);
      document.body.appendChild(bg);
    }
    render(); prikaziProfil(_ed.profil);
    ucitaj().then(ok => { if (ok && _ed) { Object.keys(PROFILI).forEach(k => { if (!_ed.izmijenjeno.has(k)) _ed.nacrti[k] = _sve[k] ? normalizuj(_sve[k]) : null; }); render(); primijeni(); } });
  }
  function zatvori() {
    if (_ed && _ed.izmijenjeno.size && typeof confirm === 'function' && !confirm('Ima nesačuvanih izmjena. Zatvoriti bez čuvanja?')) return;
    const prije = _ed && _ed.pregledPrije; _ed = null; document.getElementById('uie-bg')?.remove(); document.getElementById('uie-nazad')?.remove();
    postaviPregled(prije); primijeni();
  }
  // Trake na karti izgledaju kao kod profila koji se uređuje (npr. admin ima samo
  // pilulu Lokacija, projektant cijelu donju traku). Privremeno — ne pamti se.
  function postaviPregled(v) {
    if (typeof g._pregledKao === 'undefined' || typeof _primijeniUlogeUI !== 'function') return;
    g._pregledKao = v || '';
    try { _primijeniUlogeUI(typeof sbProfile !== 'undefined' ? sbProfile : null); } catch (e) {}
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    const bar = document.getElementById('pregled-kao-bar'); if (bar) bar.remove();
  }
  function prikaziProfil(k) { postaviPregled(k === 'admin' ? '' : k); primijeni(); }
  // Jedan korak po potezu: povlačenje klizača se ne gomila.
  function zapamti(kljuc) {
    const zadnji = _ed.koraci[_ed.koraci.length - 1];
    if (kljuc && zadnji && zadnji.kljuc === kljuc && zadnji.profil === _ed.profil) return;
    const p = _ed.nacrti[_ed.profil];
    _ed.koraci.push({ kljuc, profil: _ed.profil, p: p ? normalizuj(p) : null, bio: _ed.izmijenjeno.has(_ed.profil) });
    if (_ed.koraci.length > 40) _ed.koraci.shift();
  }
  function ponisti() {
    const k = _ed.koraci.pop();
    if (!k) { _ed.status = 'Nema šta poništiti.'; statusRed(); return; }
    _ed.nacrti[k.profil] = k.p; _ed.profil = k.profil; _ed.status = '';
    if (!k.bio) _ed.izmijenjeno.delete(k.profil);
    render(); prikaziProfil(k.profil);
  }
  // Vlastiti šabloni ostaju na telefonu administratora (najviše 6).
  const MOJI = 'tvlake_ui_moji_sabloni_v1';
  function mojiSabloni() {
    try { const l = JSON.parse(localStorage.getItem(MOJI) || '[]'); return Array.isArray(l) ? l.filter(m => m && m.id && m.v) : []; } catch (e) { return []; }
  }
  async function mojDodaj() {
    const l = mojiSabloni();
    if (l.length >= 6) { _ed.status = 'Najviše 6 vlastitih šablona — obriši neki.'; statusRed(); return; }
    let ime = 'Moj šablon ' + (l.length + 1);
    if (typeof _dlgPrompt === 'function') { ime = await _dlgPrompt('Naziv šablona', ime); if (ime == null || !_ed) return; }
    l.push({ id: 'moj' + Date.now(), naziv: String(ime).trim().slice(0, 30) || 'Moj šablon', v: normalizuj(Object.assign({}, ZADANO, _ed.nacrti[_ed.profil] || {})) });
    try { localStorage.setItem(MOJI, JSON.stringify(l)); _ed.status = 'Šablon je sačuvan na ovom telefonu.'; } catch (e) { _ed.status = 'Šablon nije sačuvan — memorija je puna.'; }
    render();
  }
  function mojBrisi(id) {
    try { localStorage.setItem(MOJI, JSON.stringify(mojiSabloni().filter(m => m.id !== id))); _ed.status = 'Šablon je obrisan.'; } catch (e) {}
    render();
  }
  function primijeniSablon(id) {
    zapamti();
    const p = _ed.nacrti[_ed.profil];
    const izvor = SABLONI[id] ? SABLONI[id].v : (mojiSabloni().find(m => m.id === id) || {}).v;
    if (!izvor) return;
    _ed.nacrti[_ed.profil] = normalizuj(Object.assign({}, izvor, { dan: !!(p && p.dan) }));
    promijenjeno(true);
  }

  function primijeniMeniSablon(id) {
    const m = MENI_SABLONI[id]; if (!m) return;
    zapamti(); nacrt().meni = normDio(m.v, ZADANO.meni); promijenjeno(true);
  }
  function nacrt() {
    if (!_ed.nacrti[_ed.profil]) _ed.nacrti[_ed.profil] = normalizuj({});
    return _ed.nacrti[_ed.profil];
  }
  const meta = () => (_ed.tab === 'sabloni' ? Object.keys(ZADANO) : _ed.tab === 'meni' ? ['meni'] : Object.keys(CILJEVI).filter(k => _ed.ciljevi.has(k)));
  // Vrijednosti koje kontrole prikazuju: prvi označeni cilj, a polja koja on nema
  // (npr. "aktivni tab" uz dugmad na karti) uzimaju se od sljedećeg označenog.
  function prikaz() {
    const p = _ed.nacrti[_ed.profil] || {};
    return meta().reverse().reduce((o, k) => Object.assign(o, p[k] || ZADANO[k]), {});
  }
  // Izmjena ide na SVE označene ciljeve, ali samo na polja koja cilj stvarno ima.
  function upisi(polja) {
    zapamti(Object.keys(polja).length === 1 ? Object.keys(polja)[0] : '');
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
    zapamti();
    const p = _ed.nacrti[_ed.profil];
    if (p) meta().forEach(k => { delete p[k]; });
    if (p && !Object.keys(ZADANO).some(k => p[k])) _ed.nacrti[_ed.profil] = null;
    promijenjeno(true);
  }
  function pogledajKartu() {
    pogledajMeni(true);
  }
  function pogledajMeni(samoKarta) {
    const bg = document.getElementById('uie-bg'); if (!bg) return;
    bg.classList.add('uie-skriven');
    const nazad = document.createElement('button');
    nazad.type = 'button'; nazad.id = 'uie-nazad'; nazad.textContent = '‹ Nazad u EDITOR';
    nazad.addEventListener('click', () => {
      nazad.remove(); bg.classList.remove('uie-skriven');
      try { if (typeof closeMenuDropdown === 'function') closeMenuDropdown(); } catch (e) {}
    });
    document.body.appendChild(nazad);
    if (samoKarta === true) return;
    // Poslije tekućeg klika — inače ga "klik van Menija" odmah zatvori.
    setTimeout(() => { try { if (typeof toggleMenuDropdown === 'function') toggleMenuDropdown(); } catch (e) {} }, 60);
  }

  function klik(e) {
    const bg = e.currentTarget;
    e.stopPropagation();
    if (e.target === bg || e.target.closest('.uie-x')) { zatvori(); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'profil') { _ed.profil = v; render(); prikaziProfil(v); return; }
    if (a === 'sablon') { primijeniSablon(v); return; }
    if (a === 'mstil') { primijeniMeniSablon(v); return; }
    if (a === 'izgled') { upisi({ izgled: v }); promijenjeno(true); return; }
    if (a === 'ponisti') { ponisti(); return; }
    if (a === 'tab') { _ed.tab = v; _ed.boja = 'slova'; render(); return; }
    if (a === 'boja') { _ed.boja = v; render(); return; }
    if (a === 'paleta') { upisi({ [_ed.boja]: v }); promijenjeno(true); return; }
    if (a === 'dizajn') { upisi(Object.assign({ dizajn: v }, DIZAJNI[v].v)); promijenjeno(true); return; }
    if (a === 'oblik') { upisi({ radius: Number(v) }); promijenjeno(true); return; }
    if (a === 'kolone') { upisi({ kolone: Number(v) }); promijenjeno(true); return; }
    if (a === 'kopiraj') {
      const izvor = normalizuj(nacrt());
      Object.keys(PROFILI).forEach(k => { if (k !== _ed.profil) { _ed.nacrti[k] = normalizuj(izvor); _ed.izmijenjeno.add(k); } });
      _ed.koraci = []; _ed.status = 'Kopirano na sve profile — pritisni Sačuvaj.'; render(); return;
    }
    if (a === 'zadano') { zadano(); return; }
    if (a === 'pogled') { pogledajMeni(); return; }
    if (a === 'karta') { pogledajKartu(); return; }
    if (a === 'mojdodaj') { mojDodaj(); return; }
    if (a === 'mojbrisi') { mojBrisi(v); return; }
    if (a === 'sacuvaj') { sacuvaj(); }
  }
  function izborCilja(e) {
    const c = e.target.dataset && e.target.dataset.c; if (!c || !_ed) return;
    if (c === 'sve') { _ed.ciljevi = new Set(e.target.checked ? Object.keys(CILJEVI) : ['gornja']); render(); return; }
    if (e.target.checked) _ed.ciljevi.add(c); else if (_ed.ciljevi.size > 1) _ed.ciljevi.delete(c);
    render();
  }
  function unos(e) {
    const el = e.target; const k = el.dataset && el.dataset.k; if (!k || !_ed) return;
    if (k === 'dan') { zapamti('dan'); nacrt().dan = el.checked; promijenjeno(true); return; }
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
    s.className = _ed.status || _ed.izmijenjeno.size ? 'paznja' : '';
  }

  const lbl = t => '<div class="uie-lbl">' + t + '</div>';
  const chip = (a, v, naziv, izabran) => '<button type="button" data-a="' + a + '" data-v="' + v + '" aria-pressed="' + !!izabran + '">' + esc(naziv) + '</button>';
  const chips = (a, parovi, sel) => '<div class="uie-chips">' + parovi.map(([v, n]) => chip(a, v, n, v === sel)).join('') + '</div>';
  const kv = (k, n, v) => '<label class="uie-chk"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '><span>' + n + '</span></label>';
  const klizac = (k, n, v, min, max, st) => '<label class="uie-kl"><span>' + n + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + (st || 1) + '" value="' + v + '"><output>' + izlaz(k, v) + '</output></label>';

  const kartica = (k, naslov, sazetak, sadrzaj) => '<details class="uie-k" data-s="' + k + '"' + (_ed.sekcije[k] ? ' open' : '') + '><summary><b>' + naslov + '</b><small>' + sazetak + '</small></summary><div>' + sadrzaj + '</div></details>';

  // Odnos svjetline slova i podloge (WCAG). Karta ispod je pretpostavljena kao srednje svijetla.
  const svj = h => { const c = [1, 3, 5].map(i => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const mijesaj = (gore, dole, a) => '#' + [1, 3, 5].map(i => Math.round(parseInt(gore.slice(i, i + 2), 16) * a / 100 + parseInt(dole.slice(i, i + 2), 16) * (1 - a / 100)).toString(16).padStart(2, '0')).join('');
  function kontrast(t) {
    const iza = 'sekBg' in t ? t.sekBg : 'bg' in t ? mijesaj(t.bg, '#b9c0ac', t.alfa) : '#b9c0ac';
    const a = svj(t.slova), b = svj(mijesaj(t.btnBg, iza, t.btnAlfa));
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }
  // Tamni obris spašava svijetla slova na providnoj traci, pa se tada ne upozorava.
  const slaboSeVidi = t => kontrast(t) < 3 && !(t.obris && svj(t.slova) > .35);
  const upozorenje = t => (slaboSeVidi(t) ? '<p class="uie-upoz">⚠ Slova se slabo vide na ovoj podlozi. Smanji providnost ili izaberi drugu boju slova.</p>' : '');

  const imeBoje = h => (PALETA.find(([x]) => x === h) || [h, h.toUpperCase()])[1];
  function bojeHtml(t, popis) {
    const polja = popis.filter(([k]) => k in t);
    if (!polja.some(([k]) => k === _ed.boja)) _ed.boja = (polja.find(([k]) => k === 'slova') || polja[0])[0];
    const k = _ed.boja;
    return '<p class="uie-korak">1. Šta bojiš</p><div class="uie-uloge">' + polja.map(([f, n]) => '<button type="button" data-a="boja" data-v="' + f + '" aria-pressed="' + (f === k) + '"><i style="background:' + t[f] + '"></i><span>' + n + '<small>' + imeBoje(t[f]) + '</small></span></button>').join('') + '</div>' +
      '<p class="uie-korak">2. Boja</p><div class="uie-paleta">' + PALETA.map(([h, n]) => '<button type="button" data-a="paleta" data-v="' + h + '" aria-pressed="' + (t[k] === h) + '"><i style="background:' + h + '"></i><span>' + n + '</span></button>').join('') + '</div>' +
      '<label class="uie-boja"><input type="color" data-k="' + k + '" value="' + t[k] + '"><span>Druga boja po izboru</span></label>';
  }
  const uzorakStil = (v, t) => { const o = Object.assign({}, t, v); return 'background:' + rgba(o.btnBg || '#f1f5f9', Math.max(o.btnAlfa || 0, 6)) + ';border:' + o.rubPx + 'px solid ' + o.rub + ';border-radius:' + Math.min(o.radius, 16) + 'px;color:' + o.slova; };
  const oblikHtml = t => '<div class="uie-oblici">' + OBLICI.map(([n, v]) => '<button type="button" data-a="oblik" data-v="' + v + '" aria-pressed="' + (v === t.radius) + '"><i style="border-radius:' + Math.min(v, 14) + 'px"></i><span>' + n + '</span></button>').join('') + '</div>' + (t.radius >= 999 ? '' : klizac('radius', 'Zaobljenje', t.radius, 0, 30));
  const oblikIme = r => (OBLICI.find(([, v]) => v === r) || [r + ' px'])[0];

  function trakeHtml() {
    const t = prikaz(), traka = 'alfa' in t, sve = _ed.ciljevi.size === Object.keys(CILJEVI).length;
    return '<div class="uie-ciljevi" role="group" aria-label="Šta mijenjaš"><label class="uie-sve"><input type="checkbox" data-c="sve"' + (sve ? ' checked' : '') + '><span>Sve odjednom</span></label>' +
      Object.keys(CILJEVI).map(k => '<label><input type="checkbox" data-c="' + k + '"' + (_ed.ciljevi.has(k) ? ' checked' : '') + '><span>' + CILJEVI[k] + '</span></label>').join('') + '</div>' +
      (_ed.profil === 'admin' && _ed.ciljevi.has('donja') ? '<p class="uie-nap">Administrator na karti ima samo dugme Lokacija. Cijelu donju traku vidiš na profilu Projektant.</p>' : '') +
      upozorenje(t) +
      kartica('dizajn', 'Dizajn i oblik', (DIZAJNI[t.dizajn] || {}).naziv + ' · ' + oblikIme(t.radius),
        '<div class="uie-dizajni">' + Object.keys(DIZAJNI).map(k => '<button type="button" data-a="dizajn" data-v="' + k + '" aria-pressed="' + (t.dizajn === k) + '"><span class="uie-mapa"><em style="background:' + rgba(t.bg || t.btnBg, DIZAJNI[k].v.alfa) + '"><i style="' + uzorakStil(DIZAJNI[k].v, t) + '">Aa</i><i style="' + uzorakStil(DIZAJNI[k].v, t) + '">Aa</i></em></span><span>' + DIZAJNI[k].naziv + '</span></button>').join('') + '</div>' + oblikHtml(t)) +
      kartica('boje', 'Boje', 'slova ' + imeBoje(t.slova), bojeHtml(t, BOJE)) +
      kartica('prov', 'Providnost i obris', (traka ? 'traka ' + (100 - t.alfa) + ' % · ' : '') + 'dugme ' + (100 - t.btnAlfa) + ' %',
        (traka ? klizac('providnost', 'Providnost trake', 100 - t.alfa, 0, 100) : '') +
        klizac('btnProv', 'Providnost dugmeta', 100 - t.btnAlfa, 0, 100) +
        klizac('blur', 'Zamućenje karte iza', t.blur, 0, 20) +
        klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5)) +
      kartica('slova', 'Slova i stanja', (t.fs ? t.fs + ' px' : 'zadana veličina') + (t.obris ? ' · obris' : ''),
        ('fs' in t ? klizac('fs', 'Veličina slova', t.fs, 0, 16) : '') +
        kv('obris', 'Tamni obris oko slova (čitljivost na karti)', t.obris) +
        ('stanja' in t ? kv('stanja', 'Zadrži boje stanja (Lokacija, Snimi vlaku)', t.stanja) : ''));
  }
  // Umanjeni Meni u bojama i rasporedu šablona.
  function meniMini(v) {
    const m = normDio(v, ZADANO.meni), s = Object.values(SEK_BOJE), ik = i => 'background:' + (m.bojeSek ? s[i] : m.ikonaBg);
    const st = 'background:' + m.btnBg + ';border-color:' + m.rub + ';border-radius:' + Math.min(m.radius, 12) / 2 + 'px', linija = '<u style="background:' + m.slova + '"></u>';
    const red = (i, n) => '<span class="uie-ms" style="background:' + m.sekBg + ';border-color:' + m.rub + ';border-radius:' + Math.min(m.radius, 16) / 2 + 'px"><q style="background:' + m.naglasak + '"></q>' + Array.from({ length: n }, () => '<i style="' + st + '"><b style="' + ik(i) + '"></b>' + linija + '</i>').join('') + '</span>';
    const n = { plocice: 3, krugovi: 3, kartice: 4, lista: 2 }[m.izgled];
    return '<span class="uie-mm" data-izgled="' + m.izgled + '" style="background:' + m.bg + ';border-color:' + m.rub + '"><span class="uie-mh"><i style="' + st + '"></i><i style="' + st + '"></i><i class="zlato" style="border-radius:' + Math.min(m.radius, 12) / 2 + 'px"></i></span>' + red(0, n) + red(1, n) + '</span>';
  }
  const istiMeni = v => { const p = _ed.nacrti[_ed.profil]; return !!(p && p.meni) && JSON.stringify(normDio(p.meni, ZADANO.meni)) === JSON.stringify(normDio(v, ZADANO.meni)); };
  function meniHtml() {
    const t = prikaz();
    return '<div class="uie-msab">' + Object.keys(MENI_SABLONI).map(k => { const m = MENI_SABLONI[k]; return '<button type="button" data-a="mstil" data-v="' + k + '" aria-pressed="' + istiMeni(m.v) + '">' + meniMini(m.v) + '<span>' + m.naziv + '<small>' + m.opis + '</small></span></button>'; }).join('') + '</div>' +
      '<button type="button" class="uie-pogled" data-a="pogled">Pogledaj Meni uživo</button>' + upozorenje(t) +
      kartica('dizajn', 'Raspored i oblik', IZGLEDI[t.izgled] + ' · ' + oblikIme(t.radius),
        '<p class="uie-korak">Raspored stavki</p>' + chips('izgled', Object.keys(IZGLEDI).map(k => [k, IZGLEDI[k]]), t.izgled) + '<p class="uie-korak">Kolone pločica</p>' + chips('kolone', [[0, 'Zadano'], [2, '2'], [3, '3'], [4, '4']], t.kolone) + '<p class="uie-korak">Oblik pločica</p>' + oblikHtml(t)) +
      kartica('boje', 'Boje', 'slova ' + imeBoje(t.slova), bojeHtml(t, BOJE_MENI) + kv('bojeSek', 'Ikone u boji svoje sekcije', t.bojeSek)) +
      kartica('prov', 'Providnost i obris', 'Meni ' + (100 - t.alfa) + ' % · pločica ' + (100 - t.btnAlfa) + ' %',
        klizac('providnost', 'Providnost Menija', 100 - t.alfa, 0, 100) +
        klizac('btnProv', 'Providnost pločice', 100 - t.btnAlfa, 0, 100) +
        klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5)) +
      kartica('slova', 'Slova i stanja', t.fs ? t.fs + ' px' : 'zadana veličina',
        klizac('fs', 'Veličina slova', t.fs, 0, 16) + kv('stanja', 'Zadrži boje reda Server (Pošalji, Pošta)', t.stanja));
  }

  // Umanjeni telefon: gornja traka, dugmad na karti i donja traka u bojama šablona.
  function telefon(v) {
    const G = normDio(v.gornja, ZADANO.gornja), D = normDio(v.donja, ZADANO.donja), K = normDio(v.karta, ZADANO.karta);
    const dug = (o, tekst, jos) => '<i style="background:' + rgba(o.btnBg, o.btnAlfa) + ';border-color:' + o.rub + ';border-radius:' + Math.min(o.radius, 12) + 'px;color:' + o.slova + ';' + (jos || '') + '">' + tekst + '</i>';
    const traka = (o, sadrzaj) => '<em style="background:' + rgba(o.bg, Math.max(o.alfa, 12)) + '">' + sadrzaj + '</em>';
    return '<span class="uie-mapa uie-tel">' + traka(G, dug(G, 'Meni') + dug(G, 'Karta', 'background:' + G.aktivna) + dug(G, 'Vlake')) +
      '<b>' + dug(K, '+') + dug(K, '★') + '</b>' + traka(D, dug(D, 'Tragovi') + dug(D, 'Izmjeri') + dug(D, 'Lokacija')) + '</span>';
  }
  function sabloniHtml() {
    const sad = _ed.nacrti[_ed.profil], isti = v => { if (!sad) return false; const a = normalizuj(Object.assign({}, ZADANO, v)), b = normalizuj(Object.assign({}, ZADANO, sad)); a.dan = b.dan = false; return JSON.stringify(a) === JSON.stringify(b); };
    const red = (id, naziv, v) => '<button type="button" data-a="sablon" data-v="' + esc(id) + '" aria-pressed="' + isti(v) + '">' + telefon(v) + '<span>' + esc(naziv) + '</span></button>';
    const moji = mojiSabloni();
    return '<p class="uie-nap">Jedan dodir mijenja obje trake, dugmad na karti i Meni za izabrani profil.</p>' +
      '<div class="uie-sabloni">' + Object.keys(SABLONI).map(id => red(id, SABLONI[id].naziv, SABLONI[id].v)).join('') + '</div>' +
      '<div class="uie-red"><span class="uie-lbl">Moji šabloni</span><button type="button" data-a="mojdodaj">+ Sačuvaj trenutni izgled</button></div>' +
      (moji.length ? '<div class="uie-sabloni uie-moji">' + moji.map(m => '<div>' + red(m.id, m.naziv, m.v) + '<button type="button" class="uie-brisi" data-a="mojbrisi" data-v="' + esc(m.id) + '" aria-label="Obriši šablon ' + esc(m.naziv) + '">Obriši</button></div>').join('') + '</div>' : '<p class="uie-nap">Nema vlastitih. Doradi izgled pa ga sačuvaj ovdje za kasnije.</p>');
  }
  function render() {
    const bg = document.getElementById('uie-bg'); if (!bg || !_ed) return;
    const mjesto = _ed.profil + _ed.tab, sc = render._mjesto === mjesto ? (bg.querySelector('.uie-body')?.scrollTop || 0) : 0;
    render._mjesto = mjesto;   // drugi tab ili profil počinje od vrha
    const p = _ed.nacrti[_ed.profil] || {};
    bg.innerHTML = '<section class="uie-sh">' +
      '<header class="uie-h"><div><b>EDITOR izgleda</b><small id="uie-status" aria-live="polite"></small></div><button type="button" class="uie-oko" data-a="karta">Vidi kartu</button><button type="button" class="uie-x" aria-label="Zatvori editor">✕</button></header>' +
      '<div class="uie-vrh"><div class="uie-seg" role="group" aria-label="Profil">' + Object.keys(PROFILI).map(k => '<button type="button" data-a="profil" data-v="' + k + '" aria-pressed="' + (k === _ed.profil) + '">' + (k === 'teren' ? 'Terenski' : PROFILI[k]) + (_ed.izmijenjeno.has(k) ? '<i title="Nesačuvano"></i>' : '') + '</button>').join('') + '</div>' +
      '<div class="uie-tabs">' + chip('tab', 'sabloni', 'Šabloni', _ed.tab === 'sabloni') + chip('tab', 'trake', 'Trake i dugmad', _ed.tab === 'trake') + chip('tab', 'meni', 'Meni', _ed.tab === 'meni') + '</div></div>' +
      '<div class="uie-body">' +
      (!p.dan && document.documentElement.getAttribute('data-field-theme') === 'day' ? '<p class="uie-upoz">Uključen je dnevni mod, pa se izmjene sada ne vide. Označi "Primijeni i u dnevnom modu" na dnu ili pređi na noćni.</p>' : '') +
      (_ed.tab === 'meni' ? meniHtml() : _ed.tab === 'sabloni' ? sabloniHtml() : trakeHtml()) +
      kv('dan', 'Primijeni i u dnevnom modu', p.dan) +
      '</div>' +
      '<footer class="uie-f">' +
      '<button type="button" data-a="ponisti"' + (_ed.koraci.length ? '' : ' disabled') + '>Poništi</button>' +
      '<button type="button" data-a="zadano">Zadano</button><button type="button" data-a="kopiraj">Na sve profile</button>' +
      '<button type="button" class="uie-sac" data-a="sacuvaj"' + (_ed.izmijenjeno.size ? '' : ' data-mirno') + '>Sačuvaj</button></footer></section>';
    const body = bg.querySelector('.uie-body'); if (body) body.scrollTop = sc;
    statusRed();
  }

  g.UiEditor = { otvori, zatvori, ucitaj, primijeni, css, normalizuj, profilKorisnika, _stanje: () => ({ sve: _sve, ed: _ed }) };
})(typeof window !== 'undefined' ? window : globalThis);
