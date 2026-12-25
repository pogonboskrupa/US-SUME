// ─── IZVJEŠTAJ SNIMANJA VLAKA (Meni → Izvještaj snimanja) ───────────────────
// Projektant na kraju dana jednim dodirom pošalje šta se dešavalo: svaku GPS poziciju i šta je s njom urađeno,
// dodire (pauza, krak, nazad), odlazak u pozadinu, vlake tog dana i greške. Zapis vodi debug-snimak.js.
// Fajl je KML (vlake i GPS se vide na karti), a puni zapis je u njemu sažet (gzip + base64), pa ga
// tests/perf/ponovi-snimak.py pusti ponovo kroz kod. Bez signala čeka i ode sam; bez dodira se ne šalje ništa.
const IzvjestajSnimanja = (() => {
  const dva = n => String(n).padStart(2, '0');
  const kljucDana = t => { const d = new Date(t); return d.getFullYear() + '-' + dva(d.getMonth() + 1) + '-' + dva(d.getDate()); };
  const sat = t => { const d = new Date(t); return dva(d.getHours()) + ':' + dva(d.getMinutes()); };
  const datum = k => k.slice(8) + '.' + k.slice(5, 7) + '.';
  const traj = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + dva(m % 60) + ' min'; };
  const snimanja = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' snimanje' : ' snimanja');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAZIV = /^Snimanje vlaka /, MAX = 2800000;

  // ── Omot (čista logika) ──
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  async function sazmi(t) {
    const u = new TextEncoder().encode(t);
    if (typeof CompressionStream === 'undefined') return 'b64:' + b64(u);
    return 'gz:' + b64(new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()));
  }
  async function procitaj(kml) {
    const m = /<Data name="dendro_snimanje"><value>(gz|b64):([A-Za-z0-9+/=]+)<\/value>/.exec(String(kml || ''));
    if (!m) return null;
    const u = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0));
    if (m[1] === 'b64') return JSON.parse(new TextDecoder().decode(u));
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  function linije(z) {
    const L = (nm, stil, p) => p.length > 1 ? '<Placemark><name>' + esc(nm) + '</name><styleUrl>#' + stil + '</styleUrl><LineString><coordinates>' + p.map(q => q[1] + ',' + q[0]).join(' ') + '</coordinates></LineString></Placemark>' : '';
    let h = '';
    for (const s of z.sesije) {
      let dio = [], zad = 0;
      const nm = 'GPS ' + s.meta.nm + ' ' + sat(s.meta.poc);
      for (const f of s.f) { if (zad && f[0] - zad > 20000) { h += L(nm, 'g', dio); dio = []; } dio.push([f[1], f[2]]); zad = f[0]; }
      h += L(nm, 'g', dio);
    }
    for (const v of z.vlake) h += L(v.nm, 'v', v.p);
    return h;
  }
  async function kml(z) {
    const omot = (crtez, d) => '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>' + esc(z.naziv) + '</name><Style id="v"><LineStyle><color>ff1673f9</color><width>4</width></LineStyle></Style><Style id="g"><LineStyle><color>fff8bd38</color><width>1.5</width></LineStyle></Style>' +
      crtez + '<ExtendedData><Data name="dendro_snimanje"><value>' + d + '</value></Data></ExtendedData></Document></kml>';
    const d = await sazmi(JSON.stringify(z)), pun = omot(linije(z), d);
    return pun.length <= MAX ? pun : omot(linije({ sesije: [], vlake: z.vlake }), d);   // puni zapis je važniji od crteža
  }

  // ── Sastavljanje ──
  async function dani() {
    await DebugSnimak.spreman();
    const m = new Map();
    for (const s of await DebugSnimak.sesije()) if (s.tip === 'vlaka') { const k = kljucDana(s.poc); (m.get(k) || m.set(k, []).get(k)).push(s); }
    m.forEach(a => a.sort((x, y) => x.poc - y.poc));
    return m;
  }
  function vlakeDana(k, S) {
    const nm = new Set(S.flatMap(s => (s.vlake || []).map(v => v.nm)));
    return vlake.filter(v => v.pts.length > 1 && (v.pts.some(p => p.t && kljucDana(p.t * 1000) === k) || nm.has(v.nm) && v.pts.some(p => p.t)))
      .map(v => ({ nm: v.nm, br: v.br, kr: v.kr, strana: v.strana || null, projektId: v.projektId || null, sbId: v.sbId || null, spoj: v.junctionOnParent ?? null, m: Math.round(calcL(v.pts)),
        p: v.pts.map(p => [+p.la.toFixed(6), +p.lo.toFixed(6), p.t || null, p.ac ?? null, p.gap ? 1 : 0, p.al ? Math.round(p.al) : null]) }));
  }
  async function sastavi(k, napomena) {
    const S = (await dani()).get(k) || [], ses = [];
    for (const m of S) { const f = await DebugSnimak.fiksovi(m.id), o = DebugSnimak.analiza(m, f); ses.push({ meta: m, nalazi: o.nalazi, opis: DebugSnimak.opis(m, o), f }); }
    let bat = null; try { bat = !!AndroidGps.hasBatteryOptExemption(); } catch (e) {}
    let gr = []; try { gr = DebugZapis.ucitaj().filter(x => kljucDana(x.zad) === k); } catch (e) {}
    let ime = ''; try { ime = getIme() || ''; } catch (e) {}
    return { vrsta: 'us-sume-dan', v: 1, dan: k, naziv: ('Snimanje vlaka ' + datum(k) + (ime ? ' · ' + ime : '')).slice(0, 120), ver: typeof APP_VER !== 'undefined' ? APP_VER : '', uredjaj: navigator.userAgent, baterijaIzuzeta: bat,
      napravljen: Date.now(), napomena: String(napomena || '').slice(0, 1000), polja: ['t', 'la', 'lo', 'ac', 'brzina', 'visina', 'ishod', 'izBafera', 'kasni', 'pokreta', 'mirujeSek'], sesije: ses, vlake: vlakeDana(k, S), greske: gr };
  }

  // ── Slanje ──
  // Zapis čekanja je samo dan i napomena; sadržaj se slaže iz baze kad krene, pa ne troši memoriju dvaput.
  const uid = () => (typeof sbUser !== 'undefined' && sbUser && sbUser.id) || '';
  const KLJ = () => 'tvlake_izv_snimanja_v1:' + uid();
  const stanje = () => { try { const o = JSON.parse(localStorage.getItem(KLJ()) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function upisi(k, x) {
    const o = stanje(); o[k] = Object.assign({}, o[k], x);
    Object.keys(o).sort().slice(0, -10).forEach(d => delete o[d]);
    try { localStorage.setItem(KLJ(), JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  let radi = false;
  async function poslji(k, rucno) {
    if (radi || !uid() || typeof sb === 'undefined' || !sb) return 'ceka';
    radi = true;
    const cije = uid(), snimljenoDo = Date.now();
    try {
      if (rucno) _mrezaSila(60000);
      if (_odlBezVeze() || (!rucno && !_mrezaProbaj())) return 'ceka';
      if (sbUser._cachedStub && !(await _sesijaPinom(!!rucno))) return 'ceka';
      const z = await sastavi(k, (stanje()[k] || {}).nap), t = await kml(z);
      if (uid() !== cije) return 'ceka';
      if (t.length > MAX) { upisi(k, { ceka: 0, gr: 'veliko' }); return 'greska'; }
      const r = await _withTimeout(sb.rpc('posalji_izvjestaj_snimanja', { p_naziv: z.naziv, p_sadrzaj: t }), 30000 + t.length / 12);
      if (r.error) throw r.error;
      if (uid() !== cije) return 'ceka';
      if (!r.data) { upisi(k, { ceka: 0, gr: 'primalac' }); return 'greska'; }
      upisi(k, { ceka: 0, gr: '', posl: snimljenoDo }); return 'ok';
    } catch (e) {
      const nema = e && (e.code === 'PGRST202' || /posalji_izvjestaj_snimanja|schema cache/i.test(String(e.message || '')));
      if (nema) { upisi(k, { ceka: 0, gr: 'migracija' }); return 'greska'; }
      if (_odlKlasa(e) === 'server') { upisi(k, { ceka: 0, gr: String(e.message || e).slice(0, 140) }); return 'greska'; }
      return 'ceka';                                       // ponovljen isti dan na serveru samo zamijeni raniji
    } finally { radi = false; }
  }
  async function cekaju() {
    for (const k of Object.keys(stanje()).filter(d => stanje()[d].ceka)) {
      const r = await poslji(k, false); if (r === 'ok') showToast('✓ Izvještaj snimanja ' + datum(k) + ' je poslan');
      if (r === 'ceka') break;
    }
    crtaj();
  }

  // ── Prozor ──
  let dan = null;
  const el = () => document.getElementById('izs-panel');
  function okvir(naslov, pod) {
    let e = el();
    if (!e) { e = document.createElement('div'); e.id = 'izs-panel'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); document.body.appendChild(e); }
    e.setAttribute('aria-label', naslov);
    return '<header><div><b>' + esc(naslov) + '</b><small>' + esc(pod) + '</small></div><button type="button" aria-label="Zatvori izvještaj snimanja" onclick="IzvjestajSnimanja.zatvori()">✕</button></header>';
  }
  const redSesije = (m, nalazi, tr) => {
    const g = nalazi.some(n => n[0] === 'kvar') ? 'kvar' : nalazi.some(n => n[0] === 'paznja') ? 'paznja' : 'ok', v = (m.vlake || []).filter(x => x.m > 0);
    return '<li class="izs-' + g + '"><b>' + esc(v.length ? v.map(x => x.nm).join(', ') : m.nm) + '</b><span>' + sat(m.poc) + ' · ' + tr + (v.length ? ' · ' + v.reduce((s, x) => s + x.m, 0) + ' m' : '') + '</span>' + nalazi.filter(n => n[0] !== 'ok').map(n => '<p>' + esc(n[1].replace(/ ?(Najčešće je to|Isključi|— vidi Debug|Debug →).*$/, '')) + '</p>').join('') + '</li>';
  };
  const GR = { migracija: 'Server još ne prima izvještaje (admin treba pokrenuti migraciju 20261225). Pošalji ga kao fajl.', primalac: 'Nema admina koji bi ga primio. Pošalji ga kao fajl.', veliko: 'Prevelik je za server. Pošalji ga kao fajl.' };
  let crtanje = 0;
  async function crtaj() {
    if (!el() || el().dataset.v !== 'moj') return;
    const br = ++crtanje, D = await dani(), K = [...D.keys()].sort().reverse(), danas = kljucDana(Date.now());
    if (!dan || !D.has(dan)) dan = K[0] || danas;
    const S = D.get(dan) || [], red = []; let uk = 0;
    for (const m of S) { const o = DebugSnimak.analiza(m, await DebugSnimak.fiksovi(m.id), !m.kraj && recOn && m === S[S.length - 1]); uk += o.trajanje - o.pauza; red.push(redSesije(m, o.nalazi, traj(o.trajanje))); }
    if (br !== crtanje || !el()) return;
    const st = stanje()[dan] || {}, zadnje = S.length ? Math.max(...S.map(m => m.kraj || m.zad || m.poc)) : 0, novo = st.posl && zadnje > st.posl;
    const por = radi ? 'Šaljem…' : st.ceka ? '⏳ Čeka signal, poslaće se sam.' : st.gr ? '⚠ ' + (GR[st.gr] || st.gr) : st.posl ? '✓ Poslano ' + datum(kljucDana(st.posl)) + ' u ' + sat(st.posl) + (novo ? ' — poslije toga je još snimano, pošalji ponovo.' : '') : '';
    const kuca = document.activeElement && document.activeElement.id === 'izs-nap' ? document.activeElement.selectionStart : null;
    let h = okvir('Izvještaj snimanja vlaka', 'Pošalji na kraju radnog dana') + '<main>';
    if (K.length > 1) h += '<div class="izs-dani">' + K.slice(0, 4).map(k => '<button type="button" aria-pressed="' + (k === dan) + '" onclick="IzvjestajSnimanja.dan(\'' + k + '\')">' + (k === danas ? 'Danas' : datum(k)) + '</button>').join('') + '</div>';
    if (!S.length) h += '<p class="izs-prazno">Nema snimljenih vlaka u zadnja 3 dana na ovom telefonu.</p>';
    else h += '<p class="izs-sum"><b>' + snimanja(S.length) + '</b> · ' + traj(uk) + ' bez pauza</p><label for="izs-nap">Šta nije bilo dobro? (nije obavezno)</label><textarea id="izs-nap" rows="2" maxlength="1000" placeholder="npr. T4 ima ravnu liniju kod potoka" oninput="IzvjestajSnimanja.nap(this.value)">' + esc(st.nap) + '</textarea><ul>' + red.join('') + '</ul>';
    h += '</main>';
    if (S.length) h += '<footer>' + (por ? '<p role="status">' + esc(por) + '</p>' : '') + '<div><button type="button" class="pri" onclick="IzvjestajSnimanja.posalji()"' + (radi || recOn ? ' disabled' : '') + '>' + (recOn ? 'Prvo završi snimanje' : st.posl ? 'Pošalji ponovo' : 'Pošalji izvještaj') + '</button><button type="button" onclick="IzvjestajSnimanja.fajl()"' + (recOn ? ' disabled' : '') + '>Kao fajl</button></div><small>Ide adminu: GPS pozicije snimanja, vlake tog dana i greške aplikacije.</small></footer>';
    const skr = el().querySelector('main')?.scrollTop || 0;
    el().innerHTML = h; el().querySelector('main').scrollTop = skr;
    if (kuca != null) { const t = document.getElementById('izs-nap'); if (t) { t.focus(); t.setSelectionRange(kuca, kuca); } }
  }
  function otvori() { okvir('Izvještaj snimanja vlaka', ''); el().dataset.v = 'moj'; dan = null; return crtaj().then(() => { cekaju().catch(() => {}); }); }
  function zatvori() { el()?.remove(); }
  async function posalji() {
    const k = dan; if (!k || radi || recOn) return;
    upisi(k, { ceka: 1, gr: '' });
    const p = poslji(k, true); crtaj();
    const r = await p;
    await crtaj();
    if (r === 'ok') showToast('✓ Izvještaj je poslan');
    else if (r === 'ceka') showToast('💾 Sačuvano — šalje se samo čim bude signala');
  }
  function podijeli(naziv, t) {
    const ime = naziv.replace(/[^\p{L}\p{N}.-]+/gu, '-').replace(/-+$/, '') + '.kml';
    return _shareKmlOrDownload(ime, t, naziv, naziv, () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/vnd.google-earth.kml+xml' })); a.download = ime; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
  }
  async function fajl() { if (!dan || recOn) return; const z = await sastavi(dan, (stanje()[dan] || {}).nap); await podijeli(z.naziv, await kml(z)); }

  // ── Admin: primljeni izvještaj iz Pošte ──
  async function pregled(t) {
    let z = null; try { z = await procitaj(t); } catch (e) {}
    if (!z || !Array.isArray(z.sesije)) { showToast('⚠ Izvještaj se ne može pročitati'); return; }
    const tel = (/Android [\d.]+; ([^;)]+)/.exec(z.uredjaj) || [])[1] || '', uk = z.vlake.reduce((s, v) => s + v.m, 0);
    let h = okvir(z.naziv, [z.ver, tel, z.baterijaIzuzeta === false ? 'baterija ograničena' : ''].filter(Boolean).join(' · ')) + '<main>';
    if (z.napomena) h += '<p class="izs-nap">„' + esc(z.napomena) + '“</p>';
    h += '<p class="izs-sum"><b>' + snimanja(z.sesije.length) + '</b> · ' + z.vlake.length + ' vlaka i krakova · ' + uk + ' m</p><ul>' + z.sesije.map(s => redSesije(s.meta, s.nalazi, traj((s.meta.kraj || s.meta.zad) - s.meta.poc))).join('') + '</ul>';
    if (z.greske.length) h += '<p class="izs-sum"><b>Greške aplikacije</b></p><ul>' + z.greske.map(g => '<li class="izs-kvar"><b>' + esc(g.m) + '</b><span>' + esc(g.g || '') + ' · ' + g.n + '×</span></li>').join('') + '</ul>';
    el().dataset.v = 'tudj'; el().innerHTML = h + '</main>';
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    const kasnije = () => setTimeout(() => { cekaju().catch(() => {}); }, 6000);
    window.addEventListener('online', kasnije);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kasnije(); });
    setTimeout(kasnije, 20000);
  }
  return { otvori, zatvori, dan: k => { dan = k; crtaj(); }, nap: t => upisi(dan, { nap: String(t).slice(0, 1000) }), posalji, fajl, podijeli, pregled, je: x => !!x && x.vrsta === 'kml' && NAZIV.test(String(x.naziv || '')), _t: { sastavi, kml, procitaj, cekaju, stanje, kljucDana } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = IzvjestajSnimanja;
