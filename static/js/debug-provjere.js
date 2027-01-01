// ─── DEBUG → Provjera aplikacije (samo admin) ────────────────────────────────
// Svaka provjera odgovara na jedno pitanje sa terena i, gdje je to bezbjedno, nudi
// popravku jednim dodirom. Provjere samo ČITAJU lokalno stanje (nema mrežnih poziva
// ni upisa); mijenja se nešto tek na dugme. Provjera koja pukne ne obara ostale.
// Ishod: 'kvar' | 'paznja' | 'ok' | 'info' (info = podatak, nije ni dobro ni loše).
const DebugProvjere = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const snima = () => (typeof recOn !== 'undefined' && recOn) || (typeof _tragOn !== 'undefined' && _tragOn) || (typeof _dozGpsOn !== 'undefined' && _dozGpsOn);
  const prije = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'upravo' : m < 60 ? 'prije ' + m + ' min' : m < 2880 ? 'prije ' + Math.round(m / 60) + ' h' : 'prije ' + Math.round(m / 1440) + ' dana'; };
  const imena = (a, n = 4) => a.slice(0, n).join(', ') + (a.length > n ? ' i još ' + (a.length - n) : '');

  // Čista logika (testira se bez aplikacije).
  function vlakeGreske(vl, roditelj, udalj) {
    const g = { koord: [], sirocad: [], spoj: [], skok: [], dupli: [] }, vidjeno = new Set();
    vl.forEach((v, i) => {
      if (!v || !Array.isArray(v.pts)) return;
      const k = v.nm + '|' + (v.projektId || '');
      if (vidjeno.has(k)) g.dupli.push(v.nm); else vidjeno.add(k);
      if (v.pts.some(p => !p || !Number.isFinite(p.la) || !Number.isFinite(p.lo))) { g.koord.push(v.nm); return; }
      if (String(v.nm || '').includes('.')) {
        const r = roditelj(v);
        if (r < 0) g.sirocad.push(v.nm);
        else if (Number.isFinite(v.junctionOnParent) && v.junctionOnParent >= (vl[r].pts || []).length) g.spoj.push(i);
      }
      // samo GPS tačke (imaju tačnost): kod ručno crtane vlake dug segment je normalan
      for (let j = 1; j < v.pts.length; j++) {
        const a = v.pts[j - 1], b = v.pts[j];
        if (a.ac != null && b.ac != null && !b.gap && udalj(a.la, a.lo, b.la, b.lo) > 150) { g.skok.push(v.nm); break; }
      }
    });
    return g;
  }
  function osteceni(kljucevi, citaj) {
    return kljucevi.filter(k => { const v = citaj(k); if (!v) return false; try { JSON.parse(v); return false; } catch (e) { return true; } });
  }
  // Razlika sata telefona i GPS-a: najmanja od zadnjih fiksova, jer kasna isporuka razliku samo povećava.
  function satRazlika(tel) {
    const d = (tel || []).map(x => (x.sad - x.ts) / 1000).filter(Number.isFinite);
    return d.length ? d.reduce((a, b) => Math.abs(b) < Math.abs(a) ? b : a) : null;
  }

  const P = [
    // ── Snimanje ──
    { gr: 'Snimanje', ime: 'Optimizacija baterije', f() {
      if (typeof AndroidGps === 'undefined' || typeof AndroidGps.hasBatteryOptExemption !== 'function') return ['info', 'Provjerava se samo u APK-u.'];
      return AndroidGps.hasBatteryOptExemption() ? ['ok', 'Aplikacija smije raditi bez ograničenja.']
        : ['kvar', 'Telefon smije ugasiti aplikaciju usred snimanja — odatle rupe i ravne linije u tragu.', 'Isključi ograničenje', () => AndroidGps.requestBatteryOptExemption()];
    } },
    { gr: 'Snimanje', ime: 'Dozvola za lokaciju', async f() {
      let st = null;
      try { st = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch (e) {}
      if (st === 'denied') return ['kvar', 'Lokacija je zabranjena — ništa se ne može snimati.', 'Otvori postavke', () => showDeviceSettings()];
      return typeof _GPS_TEL !== 'undefined' && _GPS_TEL.length ? ['ok', 'GPS šalje poziciju.'] : ['info', 'Nije zabranjena; u ovoj sesiji još nema pozicije.'];
    } },
    { gr: 'Snimanje', ime: 'Sat telefona', f() {
      const r = satRazlika(typeof _GPS_TEL !== 'undefined' ? _GPS_TEL : []);
      if (r == null) return ['info', 'Uključi lokaciju pa ponovi — poredi se sa GPS vremenom.'];
      return Math.abs(r) > 60 ? ['paznja', 'Sat se razlikuje od GPS-a za ' + Math.round(Math.abs(r)) + ' s. Uključi automatsko vrijeme u postavkama telefona; pogrešan sat kvari prijavu i redoslijed izmjena.'] : ['ok', 'Slaže se sa GPS-om.'];
    } },
    { gr: 'Snimanje', ime: 'Zaostali GPS zapis', f() {
      const j = typeof _nativeJournalStat === 'function' ? _nativeJournalStat() : null;
      if (!j) return ['ok', 'Nema zaostalog zapisa.'];
      if (snima()) return ['info', j.kb + ' KB, snimanje je u toku.'];
      const star = !j.zadnji || Date.now() - j.zadnji >= 6 * 3600000;
      return star ? ['paznja', j.kb + ' KB · ' + j.tacaka + ' tačaka bez snimanja kojem pripadaju. Troši memoriju tragova.', 'Očisti', () => _nativeJournalSiroce()]
        : ['info', j.kb + ' KB, svjež — čuva se 6 h zbog oporavka.'];
    } },
    { gr: 'Snimanje', ime: 'Zadnje snimanje', async f() {
      const z = typeof DebugSnimak !== 'undefined' ? await DebugSnimak.zadnje() : null;
      if (!z) return ['info', 'Još nema zapisa — pravi se sam pri snimanju vlake ili traga.'];
      const n = z.o.nalazi[0], ime = z.m.nm + ', ' + prije(z.m.poc) + ': ';
      return n[0] === 'ok' ? ['ok', ime + 'teklo uredno.'] : [n[0], ime + n[1], 'Detalji', () => { tab('snimanje'); }];
    } },
    // ── Podaci ──
    { gr: 'Podaci', ime: 'Memorija aplikacije', f() {
      const kb = _lsZauzetoKB(), pct = Math.round(kb * 512 / 5242880 * 100);   // KB su UTF-16, granica je u znakovima
      if (pct < 60) return ['ok', pct + '% popunjeno.'];
      return [pct > 85 ? 'kvar' : 'paznja', pct + '% popunjeno. Kad se napuni, novi snimci se ne mogu sačuvati. „Oslobodi“ briše samo sličice karata; ostalo: pošalji na server i obriši stare tragove.', 'Oslobodi', () => { const n = _lsOslobodi(); showToast(n ? '✓ Oslobođeno ' + Math.round(n / 1024) + ' K znakova' : 'Nema šta osloboditi — obriši stare tragove'); }];
    } },
    { gr: 'Podaci', ime: 'Ispravnost sačuvanih podataka', f() {
      const lose = osteceni(_fieldArchiveKeys().concat(_OL.QUEUE), ls);
      const orig = Object.keys(localStorage).filter(k => k.endsWith('_ostecen')), zadrzan = orig.length > 0;
      if (!lose.length && !zadrzan) return ['ok', 'Svi zapisi se mogu pročitati.'];
      return ['kvar', (lose.length ? 'Ne može se pročitati: ' + imena(lose) + '. ' : '') + (zadrzan ? 'Zadržan je oštećen original: ' + imena(orig) + '. ' : '') + 'Ne briši aplikaciju — prvo sačuvaj kopiju.', 'Sačuvaj sirovu kopiju', () => sirovaKopija(lose.concat(orig))];
    } },
    { gr: 'Podaci', ime: 'Rezervna kopija', f() {
      const n = (typeof _tragRegistry !== 'undefined' ? _tragRegistry.length : 0), f = (typeof _locFotos !== 'undefined' ? _locFotos.length : 0);
      if (!n && !f) return ['ok', 'Nema tragova ni slika koje postoje samo na telefonu.'];
      const t = +ls('tvlake_rezerva_zadnja') || 0, staro = Date.now() - t > 14 * 86400000;
      return [staro ? 'paznja' : 'ok', 'Samo na ovom telefonu: tragova ' + n + ', slika ' + f + '. ' + (t ? 'Zadnja kopija ' + prije(t) + '.' : 'Kopija još nije pravljena.') + ' Kopija sadrži tragove i mjerenja, ne i slike u punoj veličini.', 'Napravi kopiju', () => _exportFieldRecovery()];
    } },
    { gr: 'Podaci', ime: 'Red za slanje', f() {
      const q = _OL.loadQueue().filter(o => !o._uid || o._uid === sbUser?.id), st = q.filter(o => o._blocked);
      if (!q.length) return ['ok', 'Sve je poslano.'];
      if (!st.length) return ['info', q.length + ' na čekanju — šalje se ručno, Meni → Pošalji na server.'];
      const gr = st.map(o => o._lastErr && (o._lastErr.message || o._lastErr.msg || o._lastErr.code || o._lastErr)).filter(Boolean).map(String);
      return ['kvar', st.length + ' od ' + q.length + ' server je odbio' + (gr[0] ? ': ' + gr[0].slice(0, 140) : '.') + ' Podaci su sačuvani na telefonu.', 'Pošalji ponovo', () => serverPosalji()];
    } },
    { gr: 'Podaci', ime: 'Ispravnost vlaka', f() {
      if (!vlake.length) return ['info', 'Nema učitanih vlaka.'];
      const g = vlakeGreske(vlake, _parentOf, dst), t = [];
      if (g.koord.length) t.push('neispravne koordinate: ' + imena(g.koord));
      if (g.sirocad.length) t.push('krak bez glavne vlake: ' + imena(g.sirocad));
      if (g.dupli.length) t.push('isti broj dvaput: ' + imena(g.dupli));
      if (g.skok.length) t.push('GPS skok preko 150 m: ' + imena(g.skok));
      if (g.spoj.length) t.push('pogrešno mjesto spoja: ' + imena(g.spoj.map(i => vlake[i].nm)));
      if (!t.length) return ['ok', vlake.length + ' vlaka i krakova bez greške.'];
      const popravi = g.spoj.length && !snima();
      return [g.koord.length ? 'kvar' : 'paznja', t.join(' · ') + (popravi ? '' : '. Ispravlja se u Studiju vlaka.'),
        popravi ? 'Popravi spojeve' : null, popravi ? () => g.spoj.forEach(i => { const v = vlake[i], r = vlake[_parentOf(v)]; if (r) v.junctionOnParent = _findJunctionIdx(r.pts, v.pts[0]); }) : null];
    } },
    // ── Karta ──
    { gr: 'Karta', ime: 'Dodir na kartu i dugmad', f() {
      const prazni = Object.entries(map._paneRenderers || {}).filter(([, r]) => r && r._layers && !Object.keys(r._layers).length).map(([k]) => k);
      const ov = document.getElementById('dlg-overlay'), siroce = !!(ov && ov.classList.contains('show') && !_dlgResolve);
      if (!prazni.length && !siroce) return ['ok', 'Ništa ne zaklanja kartu.'];
      return ['kvar', (siroce ? 'Nevidljiv sloj dijaloga hvata dodire. ' : '') + (prazni.length ? 'Prazan sloj karte (' + prazni.join(', ') + ') hvata dodire.' : ''), 'Ukloni', () => { if (siroce) _dlgHealOrphanedOverlay(); prazni.forEach(_oslobodiPaneRenderer); }];
    } },
    { gr: 'Karta', ime: 'Offline karte', f() {
      const pale = (typeof _sqlRestoreFailed !== 'undefined' ? _sqlRestoreFailed : []).filter(x => x.error), n = _sqlLayers.length;
      if (!pale.length) return n ? ['ok', 'Otvoreno karata: ' + n + '.'] : ['info', 'Nijedna offline karta nije otvorena.'];
      return ['kvar', 'Nije učitana: ' + pale.map(x => x.name + ' (' + x.error + ')').join(', '), 'Učitaj ponovo', async () => { for (const x of pale) await sqlmapRetryOne(x.name); }];
    } },
    { gr: 'Karta', ime: 'Teren za offline', async f() {
      const c = map.getCenter(), n = Math.pow(2, 12), r = c.lat * Math.PI / 180;
      const x = Math.floor((c.lng + 180) / 360 * n), y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
      const b = await _getTerrariumTile(12, x, y, { samoKes: true });
      if (b && b.close) b.close();
      return b ? ['ok', 'Visine za prikazano mjesto rade bez interneta.'] : ['paznja', 'Za prikazano mjesto nema sačuvanih visina — bez interneta nema N.V., nagiba ni 3D terena.', 'Preuzmi teren', () => nvDemPreuzmiUi()];
    } },
    // ── Veza ──
    { gr: 'Veza', ime: 'Prijava na server', f() {
      if (!sbUser) return ['kvar', 'Nema prijavljenog korisnika.'];
      return sbUser._cachedStub ? ['paznja', 'Radiš sa sačuvanim profilom; slanje čeka pravu prijavu.', 'Prijavi u pozadini', () => { _mrezaSila(20000); return _upgradeToOnlineSession(); }] : ['ok', 'Prijava je važeća.'];
    } },
    { gr: 'Veza', ime: 'Veza sa serverom', f() {
      const k = _netKvalitet(), ms = _netMedijanMs();
      if (k === 'dobra') return ['ok', 'Dobra' + (ms != null ? ', odziv ' + ms + ' ms.' : '.')];
      if (k === 'nepoznato') return ['info', 'Još nije mjerena.', 'Provjeri', () => _netProvjeriVezu()];
      return ['paznja', _netRazlog(), 'Provjeri', () => _netProvjeriVezu()];
    } },
    { gr: 'Veza', ime: 'Izmjene kolega uživo', f() {
      const s = typeof _rtVlakeChannel !== 'undefined' && _rtVlakeChannel ? _rtVlakeChannel.state : null;
      if (s === 'joined') return ['ok', 'Stižu odmah.'];
      if (_netKvalitet() === 'nema') return ['info', 'Čeka vezu.'];
      return ['paznja', 'Kanal nije povezan (' + (s || 'nije pokrenut') + ') — izmjene kolega stižu tek pri osvježavanju.', 'Poveži', () => sbStartRealtime()];
    } },
    // ── Uređaj ──
    { gr: 'Uređaj', ime: 'Android WebView', f() {
      const m = navigator.userAgent.match(/Chrome\/(\d+)/), v = m ? +m[1] : 0;
      if (!v) return ['info', 'Verzija nije poznata.'];
      return v < 103 ? ['paznja', 'Verzija ' + v + ' je stara. Ažuriraj „Android System WebView“ u Play prodavnici — aplikacija radi brže i stabilnije.'] : ['ok', 'Verzija ' + v + '.'];
    } },
    { gr: 'Uređaj', ime: '3D prikaz', f() {
      const c = document.createElement('canvas'), gl = c.getContext('webgl');
      if (!gl) return ['kvar', 'WebGL nije dostupan — 3D teren neće raditi. Pomaže ažuriranje WebView-a.'];
      const e = gl.getExtension('WEBGL_debug_renderer_info'), ime = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      return /swiftshader|llvmpipe|software/i.test(ime) ? ['paznja', 'Crta procesor umjesto grafike (' + ime + ') — 3D će biti spor.'] : ['ok', ime + (document.documentElement.classList.contains('render-lite') ? ' · lagani prikaz' : '')];
    } },
    { gr: 'Uređaj', ime: 'Prostor na telefonu', async f() {
      if (!navigator.storage?.estimate) return ['info', 'Nije dostupno.'];
      const s = await navigator.storage.estimate(), mb = Math.round((s.quota - s.usage) / 1048576);
      return mb < 300 ? ['paznja', 'Aplikaciji je ostalo oko ' + mb + ' MB. Obriši offline karte koje ne koristiš.', 'Otvori karte', () => { openLoadMapScreen(); }] : ['ok', 'Slobodno za aplikaciju oko ' + (mb > 1024 ? Math.round(mb / 1024) + ' GB.' : mb + ' MB.')];
    } },
    { gr: 'Uređaj', ime: 'Greške u radu', f() {
      const g = typeof DebugZapis !== 'undefined' ? DebugZapis.ucitaj() : [], novo = g.filter(x => Date.now() - x.zad < 7 * 86400000);
      if (!novo.length) return ['ok', g.length ? 'Nema novih u zadnjih 7 dana.' : 'Nema zabilježenih grešaka.'];
      return [novo.some(x => x.snima) ? 'kvar' : 'paznja', novo.length + ' u zadnjih 7 dana. Zadnja: ' + novo[0].m + (novo[0].g ? ' (' + novo[0].g + ')' : ''), 'Pogledaj', () => { tab('greske'); }];
    } }
  ];

  async function sirovaKopija(kljucevi) {
    const o = {}; kljucevi.forEach(k => { o[k] = ls(k); });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    a.download = 'US-SUME-osteceno-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  let rez = null, radi = false, popravke = [];
  async function pokreni() {
    if (radi || !sbProfile?.is_admin) return;
    radi = true; crtaj();
    const r = [];
    for (const p of P) {
      let o;
      try {
        o = await Promise.race([Promise.resolve().then(() => p.f()), new Promise(k => setTimeout(() => k(['info', 'Provjera nije završila na vrijeme.']), 6000))]);
      } catch (e) { o = ['info', 'Provjera nije uspjela: ' + (e?.message || e)]; }
      r.push({ gr: p.gr, ime: p.ime, st: o[0], txt: o[1], dug: o[2], popravi: o[3] });
    }
    rez = { at: Date.now(), r }; radi = false; crtaj();
  }
  async function popravi(i, btn) {
    const x = popravke[i]; if (!x) return;
    if (btn) btn.disabled = true;
    try { await x.popravi(); } catch (e) { showToast('⚠ ' + x.ime + ': ' + (e?.message || e)); }
    pokreni();
  }
  const RED = { kvar: 0, paznja: 1, info: 2, ok: 3 };
  const zapisi = () => Object.values(_debugRead()).filter(x => x.state !== 'uspjeh').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  function redHtml(x) {
    let d = '';
    if (x.popravi) { popravke.push(x); d = '<button type="button" onclick="DebugProvjere.popravi(' + (popravke.length - 1) + ',this)">' + esc(x.dug) + '</button>'; }
    return '<div class="dbp-r dbp-' + x.st + '"><i aria-hidden="true"></i><div><b>' + esc(x.ime) + '</b><span>' + esc(x.txt) + '</span>' + '</div>' + d + '</div>';
  }
  function crtaj() {
    const el = document.getElementById('provjere-card');
    if (!el) return;
    if (!sbProfile?.is_admin) { el.innerHTML = ''; return; }
    popravke = [];
    let h = '<div class="dbp-h"><b>Provjera aplikacije</b><small>' + (radi ? 'Provjeravam…' : rez ? prije(rez.at) : '') + '</small></div>';
    if (rez) {
      const lose = rez.r.filter(x => x.st === 'kvar' || x.st === 'paznja').sort((a, b) => RED[a.st] - RED[b.st]), ost = rez.r.filter(x => !lose.includes(x));
      h += '<div class="dbp-s ' + (lose.length ? 'dbp-ima' : 'dbp-cisto') + '">' + (lose.length ? 'Za popravku ili pažnju: ' + lose.length : 'Sve provjereno je u redu') + '</div>' + lose.map(redHtml).join('');
      h += '<details><summary>Uredno i ostalo (' + ost.length + ')</summary>' + [...new Set(ost.map(x => x.gr))].map(g => '<h4>' + g + '</h4>' + ost.filter(x => x.gr === g).map(redHtml).join('')).join('') + '</details>';
    }
    h += '<div class="dbp-a"><button type="button" onclick="DebugProvjere.pokreni()"' + (radi ? ' disabled' : '') + '>Provjeri ponovo</button></div>';
    el.innerHTML = h;
  }
  // Greške koda + ostalo što je aplikacija sama zabilježila (_debugUpsert)
  function greskeCrtaj() {
    const el = document.getElementById('greske-card');
    if (!el) return;
    if (!sbProfile?.is_admin) { el.innerHTML = ''; return; }
    const g = DebugZapis.ucitaj(), z = zapisi(), up = DebugZapis.upozorenja();
    let h = '<div class="dbp-h"><b>Greške u kodu</b><small>pamte se i poslije zatvaranja</small></div>';
    if (!g.length) h += '<div class="dbp-s dbp-cisto">Nema zabilježenih grešaka</div>';
    h += g.map((x, i) => '<details class="dbp-z"' + (i === 0 ? ' open' : '') + '><summary><span>' + esc(x.m) + '</span><small>' + (x.n > 1 ? x.n + '× · ' : '') + prije(x.zad) + '</small></summary><p class="dsn-p"><b>' + esc(x.g || 'mjesto nepoznato') + '</b> · ' + esc(x.ver) + ' · ekran ' + esc(x.tab || '?') + (x.snima ? ' · u toku snimanja' : '') + '</p>' +
      (x.prije?.length ? '<h4>Prije greške</h4><pre>' + x.prije.map(k => esc(DebugZapis.sat(k[0]).slice(7) + '  ' + k[1])).join('\n') + '</pre>' : '') + (x.stek ? '<h4>Put kroz kod</h4><pre>' + esc(x.stek) + '</pre>' : '') +
      '<button type="button" onclick="DebugZapis.obrisi(' + i + ');DebugProvjere.greskeCrtaj()">Riješeno, obriši</button></details>').join('');
    if (z.length) h += '<h4>Zabilježeno na ovom telefonu</h4>' + z.map(x => '<details class="dbp-z"><summary>' + esc(x.title) + '<small>' + esc(x.state) + ' · ' + prije(x.updatedAt || 0) + '</small></summary><pre>' + esc(x.text) + '</pre><button type="button" data-id="' + esc(x.id) + '" onclick="DebugProvjere.rijeseno(this.dataset.id)">Riješeno, obriši</button></details>').join('');
    if (up.length) h += '<details class="dbp-z"><summary>Upozorenja od pokretanja<small>' + up.length + '</small></summary><pre>' + up.map(k => esc(DebugZapis.sat(k[0]).slice(7) + '  ' + k[1])).join('\n') + '</pre></details>';
    el.innerHTML = h;
  }
  let otvoren = 'provjere';
  function tab(k) {
    otvoren = k;
    const p = document.getElementById('dbt-p'); if (!p) return;
    p.dataset.d = k;
    document.querySelectorAll('.dbt button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.d === k)));
    _adminDebugRender();
  }
  // Crta se samo otvoreni dio; provjere idu same samo kad nisu svježe.
  function render() {
    const p = document.getElementById('debug-panel');
    if (!p || p.style.display === 'none') return false;
    document.querySelectorAll('.dbt button').forEach(b => { b.setAttribute('aria-selected', String(b.dataset.d === otvoren)); });
    const n = DebugZapis.ucitaj().filter(x => Date.now() - x.zad < 7 * 86400000).length + zapisi().length, g = document.querySelector('.dbt [data-d=greske]');
    if (g) g.textContent = 'Greške' + (n ? ' ' + n : '');
    if (otvoren === 'provjere') { crtaj(); if (!rez || Date.now() - rez.at > 60000) pokreni(); }
    else if (otvoren === 'greske') greskeCrtaj();
    else if (otvoren === 'snimanje') DebugSnimak.render();
    return otvoren;
  }
  let zapisT = null;
  function zapisStigao() { clearTimeout(zapisT); zapisT = setTimeout(() => { try { render(); } catch (e) {} }, 300); }
  function rijeseno(id) { _debugRemove(id); greskeCrtaj(); }
  // Jedan izvještaj sa svim što treba za pronalaženje greške
  async function tekst() {
    const zn = { kvar: '[KVAR]', paznja: '[PAŽNJA]', info: '[info]', ok: '[ok]' };
    const dio = (n, t) => '\n\n══ ' + n + ' ══\n' + t;
    let brz = ''; try { brz = JSON.stringify(_perfSnimak()); } catch (e) {}
    return 'US-SUME ' + (typeof APP_VER !== 'undefined' ? APP_VER : '') + ' · ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC\n' + navigator.userAgent +
      dio('GREŠKE', DebugZapis.tekst() + zapisi().map(x => '\n— ' + x.title + ' (' + x.state + ')\n' + x.text).join('')) +
      (rez ? dio('PROVJERE', rez.r.slice().sort((a, b) => RED[a.st] - RED[b.st]).map(x => zn[x.st] + ' ' + x.ime + ': ' + x.txt).join('\n')) : '') +
      dio('SNIMANJE', typeof DebugSnimak !== 'undefined' ? await DebugSnimak.tekst() : '—') + dio('BRZINA', brz);
  }
  async function kopiraj() {
    const t = await tekst();
    try { await navigator.clipboard.writeText(t); }
    catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
    showToast('✓ Izvještaj kopiran');
  }
  async function posalji() {
    if (typeof AndroidShare === 'undefined' || !AndroidShare.shareText) return kopiraj();
    try { AndroidShare.shareText('US-SUME izvještaj', await tekst()); } catch (e) { kopiraj(); }
  }
  return { render, tab, pokreni, popravi, rijeseno, greskeCrtaj, zapisStigao, kopiraj, posalji, tekst, _t: { vlakeGreske, osteceni, satRazlika } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = DebugProvjere;
