// EDITOR izgleda (v6.1.0): admin podešava gornju (#tab-bar) i donju (#action-bar)
// traku — dizajn, oblik dugmadi, boje slova/podloge, providnost — posebno za
// profil Administrator / Projektant / Terenski. Postavke idu u tabelu ui_izgled
// (migracija 20261216_ui_izgled.sql) i keširaju se lokalno, pa važe i offline.
// Bez postavki za profil aplikacija zadržava svoj zadani izgled (ništa se ne ubacuje).
(function (g) {
  'use strict';
  const KES = 'tvlake_ui_izgled_v1';
  const PROFILI = { admin: 'Administrator', projektant: 'Projektant', teren: 'Terenski profil' };
  const TRAKE = { gornja: 'Gornja traka', donja: 'Donja traka' };
  const ZADANO = {
    gornja: { dizajn: 'staklo', bg: '#0a121e', alfa: 11, blur: 2, btnBg: '#ffffff', btnAlfa: 10, radius: 12, rub: '#ffffff', rubPx: 1.5, slova: '#f6dc8a', aktivna: '#166534', obris: true, fs: 0 },
    donja: { dizajn: 'staklo', bg: '#0a121e', alfa: 11, blur: 2, btnBg: '#ffffff', btnAlfa: 10, radius: 14, rub: '#ffffff', rubPx: 1.5, slova: '#ffffff', obris: true, fs: 0, stanja: true },
  };
  const DIZAJNI = {
    staklo: { naziv: 'Staklo', v: { alfa: 11, blur: 2, btnAlfa: 10, rubPx: 1.5, obris: true } },
    puna: { naziv: 'Puna traka', v: { alfa: 100, blur: 0, btnAlfa: 0, rubPx: 0, obris: false } },
    obris: { naziv: 'Samo obris', v: { alfa: 0, blur: 0, btnAlfa: 0, rubPx: 2, obris: true } },
    kapsula: { naziv: 'Kapsula', v: { alfa: 40, blur: 8, btnAlfa: 14, rubPx: 1, radius: 999, obris: true } },
  };
  const OBLICI = [['Uglasto', 4], ['Zaobljeno', 12], ['Jako zaobljeno', 20], ['Kapsula', 999]];
  const HEX = /^#[0-9a-f]{6}$/i;

  const broj = (v, min, max, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
  const boja = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  function normTraka(t, z) {
    t = t && typeof t === 'object' ? t : {};
    const o = {
      dizajn: DIZAJNI[t.dizajn] ? t.dizajn : z.dizajn,
      bg: boja(t.bg, z.bg), alfa: broj(t.alfa, 0, 100, z.alfa), blur: broj(t.blur, 0, 20, z.blur),
      btnBg: boja(t.btnBg, z.btnBg), btnAlfa: broj(t.btnAlfa, 0, 100, z.btnAlfa),
      radius: t.radius >= 999 ? 999 : broj(t.radius, 0, 30, z.radius),
      rub: boja(t.rub, z.rub), rubPx: broj(t.rubPx, 0, 4, z.rubPx),
      slova: boja(t.slova, z.slova), obris: t.obris === undefined ? z.obris : !!t.obris,
      fs: t.fs ? broj(t.fs, 9, 16, 0) : 0,
    };
    if ('aktivna' in z) o.aktivna = boja(t.aktivna, z.aktivna);
    if ('stanja' in z) o.stanja = t.stanja === undefined ? z.stanja : !!t.stanja;
    return o;
  }
  // Server/keš daju proizvoljan JSON; u CSS ide samo ono što prođe ovu provjeru.
  function normalizuj(p) {
    p = p && typeof p === 'object' ? p : {};
    return { v: 1, dan: !!p.dan, gornja: normTraka(p.gornja, ZADANO.gornja), donja: normTraka(p.donja, ZADANO.donja) };
  }
  function rgba(hex, alfa) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.round(alfa) / 100 + ')';
  }

  // Selektori nose tri :not(#id) da pobijede postojeća !important pravila trake
  // (ona imaju najviše 3 id-a); popup lokacije i meni Izmjeri se namjerno ne diraju.
  function css(p) {
    p = normalizuj(p);
    const T = (p.dan ? 'html' : 'html:not([data-field-theme=day])') + ' body';
    const X = ':not(#uie1):not(#uie2):not(#uie3)';
    const sjena = o => o.obris ? '0 0 2px #000,0 1px 3px rgba(0,0,0,.9)' : 'none';
    const fs = o => o.fs ? 'font-size:' + o.fs + 'px!important;' : '';
    const blur = o => 'backdrop-filter:' + (o.blur ? 'blur(' + o.blur + 'px)' : 'none') + '!important;-webkit-backdrop-filter:' + (o.blur ? 'blur(' + o.blur + 'px)' : 'none') + '!important;';
    const dugme = o => 'background:' + rgba(o.btnBg, o.btnAlfa) + '!important;border:' + o.rubPx + 'px solid ' + (o.rubPx ? o.rub : 'transparent') + '!important;';
    const lik = o => 'border-radius:' + o.radius + 'px!important;color:' + o.slova + '!important;text-shadow:' + sjena(o) + '!important;' + fs(o);
    const G = p.gornja, D = p.donja;
    const r = [];
    r.push(T + '.tb-karta #tab-bar' + X + '{background:' + rgba(G.bg, G.alfa) + '!important;' + blur(G) + '}');
    r.push(T + ':not(.tb-karta) #tab-bar' + X + '{background:' + G.bg + '!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}');
    r.push(T + ' #tab-bar' + X + ' .tab-btn{' + dugme(G) + lik(G) + 'box-shadow:' + (G.rubPx ? '0 0 0 1px rgba(0,0,0,.35)' : 'none') + '!important}');
    r.push(T + ' #tab-bar' + X + ' .tab-btn.active{background:' + G.aktivna + '!important}');
    r.push(T + ' #tab-bar' + X + ' .tab-btn *{color:inherit!important}');
    r.push(T + ' #action-bar' + X + ':not(.solo-loc){background:' + rgba(D.bg, D.alfa) + '!important;' + blur(D) + 'border-color:' + rgba(D.rub, Math.min(60, D.alfa + 20)) + '!important}');
    const dug = ['> button' + (D.stanja ? ':not(#brec)' : ''), '#ab-izmjeri'].concat(D.stanja ? [] : ['#ab-loc']);
    r.push(dug.map(s => T + ' #action-bar' + X + ' ' + s).join(',') + '{' + dugme(D) + '}');
    r.push(['> button', '#ab-izmjeri', '#ab-loc'].map(s => T + ' #action-bar' + X + ' ' + s).join(',') + '{' + lik(D) + '}');
    r.push(['> button', '#ab-izmjeri', '#ab-loc'].map(s => T + ' #action-bar' + X + ' ' + s + ' > span:not(.ab-ico)').join(',') + '{color:inherit!important;' + fs(D) + '}');
    return r.join('\n');
  }

  let _sve = (function () { try { const o = JSON.parse(localStorage.getItem(KES) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
  let _ed = null; // { profil, traka, nacrti:{profil:postavke|null}, izmijenjeno:Set }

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
    _ed = { profil: profilKorisnika(), traka: 'gornja', nacrti, izmijenjeno: new Set(), status: '' };
    try { if (typeof switchTab === 'function') switchTab('karta'); } catch (e) {}
    let bg = document.getElementById('uie-bg');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'uie-bg';
      bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Editor izgleda');
      bg.addEventListener('click', klik);
      bg.addEventListener('input', unos);
      document.body.appendChild(bg);
    }
    render(); primijeni();
    ucitaj().then(ok => { if (ok && _ed) { Object.keys(PROFILI).forEach(k => { if (!_ed.izmijenjeno.has(k)) _ed.nacrti[k] = _sve[k] ? normalizuj(_sve[k]) : null; }); render(); primijeni(); } });
  }
  function zatvori() {
    if (_ed && _ed.izmijenjeno.size && typeof confirm === 'function' && !confirm('Ima nesačuvanih izmjena. Zatvoriti bez čuvanja?')) return;
    _ed = null; document.getElementById('uie-bg')?.remove(); primijeni();
  }
  function nacrt() {
    if (!_ed.nacrti[_ed.profil]) _ed.nacrti[_ed.profil] = normalizuj({});
    return _ed.nacrti[_ed.profil];
  }
  function promijenjeno(crtaj) { _ed.izmijenjeno.add(_ed.profil); _ed.status = ''; primijeni(); if (crtaj) render(); else statusRed(); }

  function klik(e) {
    const bg = e.currentTarget;
    if (e.target === bg || e.target.closest('.uie-x')) { zatvori(); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, v = b.dataset.v;
    if (a === 'profil') { _ed.profil = v; render(); primijeni(); return; }
    if (a === 'traka') { _ed.traka = v; render(); return; }
    const t = nacrt()[_ed.traka];
    if (a === 'dizajn') { Object.assign(t, DIZAJNI[v].v, { dizajn: v }); promijenjeno(true); return; }
    if (a === 'oblik') { t.radius = Number(v); promijenjeno(true); return; }
    if (a === 'kopiraj') {
      const izvor = normalizuj(nacrt());
      Object.keys(PROFILI).forEach(k => { if (k !== _ed.profil) { _ed.nacrti[k] = normalizuj(izvor); _ed.izmijenjeno.add(k); } });
      _ed.status = 'Kopirano na sve profile — sačuvaj svaki profil.'; render(); return;
    }
    if (a === 'zadano') { _ed.nacrti[_ed.profil] = null; promijenjeno(true); return; }
    if (a === 'sacuvaj') { sacuvaj(); }
  }
  function unos(e) {
    const el = e.target; const k = el.dataset && el.dataset.k; if (!k || !_ed) return;
    if (k === 'dan') { nacrt().dan = el.checked; promijenjeno(false); return; }
    const t = nacrt()[_ed.traka];
    if (el.type === 'checkbox') t[k] = el.checked;
    else if (el.type === 'color') t[k] = el.value;
    else if (k === 'providnost') t.alfa = 100 - Number(el.value);
    else if (k === 'btnProv') t.btnAlfa = 100 - Number(el.value);
    else t[k] = Number(el.value);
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

  function render() {
    const bg = document.getElementById('uie-bg'); if (!bg || !_ed) return;
    const sc = bg.querySelector('.uie-body')?.scrollTop || 0;
    const p = _ed.nacrti[_ed.profil] || normalizuj({});
    const t = p[_ed.traka];
    const chips = (a, obj, sel) => Object.keys(obj).map(k => '<button type="button" data-a="' + a + '" data-v="' + k + '" aria-pressed="' + (k === sel) + '">' + esc(typeof obj[k] === 'string' ? obj[k] : obj[k].naziv) + (a === 'profil' && _ed.izmijenjeno.has(k) ? ' •' : '') + '</button>').join('');
    const bojaRed = (k, n) => '<label class="uie-boja"><input type="color" data-k="' + k + '" value="' + t[k] + '"><span>' + n + '</span></label>';
    const klizac = (k, n, v, min, max, st) => '<label class="uie-kl"><span>' + n + '</span><input type="range" data-k="' + k + '" min="' + min + '" max="' + max + '" step="' + (st || 1) + '" value="' + v + '"><output>' + izlaz(k, v) + '</output></label>';
    const kv = (k, n, v) => '<label class="uie-chk"><input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '><span>' + n + '</span></label>';
    bg.innerHTML = '<section class="uie-sh">' +
      '<header class="uie-h"><div><b>EDITOR izgleda</b><small>Gornja i donja traka po profilu · pregled uživo na karti</small></div><button type="button" class="uie-x" aria-label="Zatvori editor">✕</button></header>' +
      '<div class="uie-body">' +
      '<div class="uie-lbl">Profil</div><div class="uie-chips">' + chips('profil', PROFILI, _ed.profil) + '</div>' +
      '<div class="uie-chips uie-tabs">' + chips('traka', TRAKE, _ed.traka) + '</div>' +
      '<div class="uie-lbl">Dizajn</div><div class="uie-chips">' + chips('dizajn', DIZAJNI, t.dizajn) + '</div>' +
      '<div class="uie-lbl">Oblik dugmadi</div><div class="uie-chips">' + OBLICI.map(([n, v]) => '<button type="button" data-a="oblik" data-v="' + v + '" aria-pressed="' + (t.radius === v) + '">' + n + '</button>').join('') + '</div>' +
      (t.radius >= 999 ? '' : klizac('radius', 'Zaobljenje', t.radius, 0, 30)) +
      '<div class="uie-lbl">Boje</div><div class="uie-boje">' + bojaRed('slova', 'Slova i ikone') + bojaRed('bg', 'Podloga trake') + bojaRed('btnBg', 'Podloga dugmeta') + bojaRed('rub', 'Obris dugmeta') + (_ed.traka === 'gornja' ? bojaRed('aktivna', 'Aktivni tab') : '') + '</div>' +
      '<div class="uie-lbl">Providnost i obris</div>' +
      klizac('providnost', 'Providnost trake', 100 - t.alfa, 0, 100) +
      klizac('blur', 'Zamućenje iza trake', t.blur, 0, 20) +
      klizac('btnProv', 'Providnost dugmeta', 100 - t.btnAlfa, 0, 100) +
      klizac('rubPx', 'Debljina obrisa', t.rubPx, 0, 4, 0.5) +
      klizac('fs', 'Veličina slova', t.fs, 0, 16) +
      kv('obris', 'Tamni obris oko slova (čitljivost na karti)', t.obris) +
      (_ed.traka === 'donja' ? kv('stanja', 'Zadrži boje stanja (Lokacija, Snimi vlaku)', t.stanja) : '') +
      '<label class="uie-chk"><input type="checkbox" data-k="dan"' + (p.dan ? ' checked' : '') + '><span>Primijeni i u dnevnom modu</span></label>' +
      '<p class="uie-nap">Providnost trake važi preko karte; na ostalim tabovima traka je puna boja podloge.</p>' +
      '</div>' +
      '<footer class="uie-f"><p id="uie-status" aria-live="polite"></p><div class="uie-akc">' +
      '<button type="button" data-a="zadano">Vrati zadano</button><button type="button" data-a="kopiraj">Kopiraj na sve profile</button>' +
      '<button type="button" class="uie-sac" data-a="sacuvaj">Sačuvaj</button></div></footer></section>';
    const body = bg.querySelector('.uie-body'); if (body) body.scrollTop = sc;
    statusRed();
  }

  g.UiEditor = { otvori, zatvori, ucitaj, primijeni, css, normalizuj, profilKorisnika, _stanje: () => ({ sve: _sve, ed: _ed }) };
})(typeof window !== 'undefined' ? window : globalThis);
