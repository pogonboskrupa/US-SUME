// Vodi me: dodir na kartu, koordinate, ili cilj po nazivu — odjel iz učitanih granica, sačuvana tačka, vozilo.
// Projekti se ovdje namjerno NE nude (izričit zahtjev): cilj ne zavisi od aktivnog projekta ni od projekata korisnika.
// Radi bez interneta: čita samo ono što je već na telefonu. Bez ovoga je „Vodi me do odjela“ tražilo
// da korisnik sam nađe odjel na karti i dodirne ga.
(function (root) {
  'use strict';
  const PRIKAZI = 8;
  let zadnji = [];
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
  const esc = s => (typeof _escHtml === 'function' ? _escHtml(String(s ?? '')) : String(s ?? ''));

  // Tačka UNUTAR poligona: težište potkovastog odjela zna pasti u susjedni odjel.
  function unutra(prsten) {
    const r = (prsten || []).filter(p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (r.length < 3) return null;
    let a = 90, b = -90; for (const p of r) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
    let naj = null;
    for (const k of [.5, .4, .6, .3, .7]) {
      const la = a + (b - a) * k + 1e-9, x = [];
      for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if ((p[0] > la) !== (q[0] > la)) x.push(p[1] + (la - p[0]) / (q[0] - p[0]) * (q[1] - p[1])); }
      x.sort((m, n) => m - n);
      for (let i = 0; i + 1 < x.length; i += 2) { const s = x[i + 1] - x[i]; if (!naj || s > naj.s * 1.25) naj = { s, la, lo: (x[i] + x[i + 1]) / 2 }; }
    }
    return naj && { la: naj.la, lo: naj.lo };
  }
  function metri(a, b) {
    const k = Math.PI / 180, x = (b.lo - a.lo) * k * Math.cos((a.la + b.la) / 2 * k), y = (b.la - a.la) * k;
    return Math.hypot(x, y) * 6371000;
  }
  function strana(a, b) {
    const k = Math.PI / 180, u = Math.atan2((b.lo - a.lo) * Math.cos((a.la + b.la) / 2 * k), b.la - a.la) / k;
    return ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'][Math.round(((u + 360) % 360) / 45) % 8];
  }
  const duzina = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';

  function odTacaka() {
    if (typeof _tacke === 'undefined') return [];
    return _tacke.map((t, i) => t && Number.isFinite(t.la) && { vrsta: t.nm === 'Vozilo' ? 'vozilo' : 'tacka', naziv: t.nm || 'Tačka ' + (i + 1), opis: t.nm === 'Vozilo' ? 'parkirano' : 'sačuvana tačka', idx: i, la: t.la, lo: t.lo }).filter(Boolean);
  }
  function prstenSloja(l) {
    let g = l?.getLatLngs?.(); while (Array.isArray(g) && Array.isArray(g[0])) g = g[0];
    return Array.isArray(g) ? g.map(p => [p.lat, p.lng]) : [];
  }
  function odGranica(q) {
    if (!q || !root.GraniceTrazi) return [];
    return root.GraniceTrazi.search(q).slice(0, 24).map(r => {
      const c = unutra(prstenSloja(r.l)), oz = root.GraniceTrazi.label(r), ime = r.l._kmlName;
      return c && { vrsta: 'odjel', naziv: oz ? oz.split(' · ').pop().replace(/^odjel/, 'Odjel') : ime || 'Odjel', opis: oz && oz.includes(' · ') ? oz.split(' · ')[0] : (oz ? r.k.name : r.k.name || ''), rang: r.s, ...c };
    }).filter(Boolean);
  }
  // Bez upita: vozilo, pa najbliže tačke. Uz upit: poklapanje naziva, bliže prvo.
  function ciljevi(upit, ja) {
    const q = norm(upit), svi = odTacaka().map(c => ({ ...c, d: ja ? metri(ja, c) : null }));
    const poD = (a, b) => (a.d ?? 1e12) - (b.d ?? 1e12);
    if (!q) return [...svi.filter(c => c.vrsta === 'vozilo'), ...svi.filter(c => c.vrsta !== 'vozilo').sort(poD)].slice(0, 4);
    const broj = q.replace(/^odjel\s+/, '');
    const rang = c => norm(c.naziv) === q ? 3 : norm(c.naziv + ' ' + c.opis).split(/\s+/).some(w => w.startsWith(broj)) ? 2 : norm(c.naziv + ' ' + c.opis).includes(q) ? 1 : 0;
    const nadj = svi.map(c => ({ ...c, rang: rang(c) })).filter(c => c.rang);
    for (const g of odGranica(broj)) {
      const d = ja ? metri(ja, g) : null;
      if (!nadj.some(c => c.vrsta === 'odjel' && metri(c, g) < 60)) nadj.push({ ...g, d });
    }
    return nadj.sort((a, b) => b.rang - a.rang || poD(a, b));
  }
  const IK = { odjel: 'ic-stablo', tacka: 'ic-pozicija', vozilo: 'ic-vozilo' };
  function crtaj() {
    const el = document.getElementById('vm-ciljevi'); if (!el) return;
    const q = document.getElementById('guide-routes-search')?.value || '', ja = typeof lastP !== 'undefined' && lastP ? lastP : null;
    if (norm(q) && typeof kmlLs !== 'undefined' && typeof _kmlLijenoUcitajSve === 'function' && kmlLs.some(k => k && k._lijeno) && !crtaj._ucitava) {
      crtaj._ucitava = true; _kmlLijenoUcitajSve().finally(() => { crtaj._ucitava = false; crtaj(); });
    }
    const svi = ciljevi(q, ja); zadnji = svi.slice(0, PRIKAZI);
    el.innerHTML = zadnji.map((c, i) => '<div class="vm-cilj" data-vrsta="' + c.vrsta + '"><button type="button" class="vm-idi" onclick="VodiMe.kreni(' + i + ')" title="Vodi me"><span class="vm-ik"><svg class="ic"><use href="#' + IK[c.vrsta] + '"/></svg></span><span class="vm-t"><b>' + esc(c.naziv) + '</b><small>' + esc([c.opis, c.d != null ? (duzina(c.d) + ' ' + strana(ja, c)).replace(/ /g, '\u00a0') : ''].filter(Boolean).join(' · ')) + '</small></span><span class="vm-go" aria-hidden="true"><svg class="ic"><use href="#ic-kompas"/></svg></span></button><button type="button" class="vm-put" onclick="VodiMe.ruta(' + i + ')" aria-label="Ruta putem do: ' + esc(c.naziv) + '">Putem</button></div>').join('') +
      (svi.length > zadnji.length ? '<p class="vm-nap">Još ' + (svi.length - zadnji.length) + ' — upiši i gospodarsku jedinicu.</p>' : '') +
      (zadnji.length ? '' : '<p class="vm-nap">' + (crtaj._ucitava ? 'Učitavam granice…' : norm(q) ? 'Nema odjela ni tačke sa tim nazivom. Za ostale odjele preuzmi granice (Dodaj fajl → Sa servera) ili dodirni mjesto na karti.' : '') + '</p>');
  }
  const kreni = i => { const c = zadnji[i]; if (!c) return; if (c.idx != null) { closeGuideChoice(); vodiMeDoTacke(c.idx); } else idi(c); };
  function idi(c) {
    closeGuideChoice();
    if (_guideOn) _guideCancel(true);
    _guideSession++; stopTackaNav(); switchTab('karta');
    if (!gpsOn) startGPS();
    root.Explorer?.start({ la: c.la, lo: c.lo, name: [c.naziv, c.opis].filter(Boolean).join(' · ') });
    root.Explorer?.requestCompass();
  }
  // Ruta putem od moje pozicije do cilja, bez tapkanja početka i kraja.
  const ruta = i => zadnji[i] && putem(zadnji[i]);
  async function putem(c) {
    if (!lastP) { if (!gpsOn) startGPS(); showToast('Čekam GPS poziciju — pokušaj ponovo za koji trenutak'); return; }
    closeGuideChoice();
    if (_guideOn) _guideCancel(true);
    stopTackaNav(); switchTab('karta'); _guideClearResult();
    _guideSession++; _guideOn = true; _guidePts = [{ la: lastP.la, lo: lastP.lo }, { la: c.la, lo: c.lo }];
    await _guideFinish([c.naziv, c.opis].filter(Boolean).join(' · '));
  }

  // ── Koordinate ── sistem je onaj iz Meni → Koordinatni sistem; ovdje se samo piše koji je.
  const ZONA = { z5: ['EPSG:31275', 5, 'MGI zona 5'], z6: ['EPSG:31276', 6, 'MGI zona 6'] };
  // „6 354 662“, „6.354.662“ i „6354662,5“ su isti broj; tačka i zarez se u praksi pišu oboje.
  function broj(t) {
    const s = String(t ?? '').replace(/[^\d.,-]/g, '');
    if (!/\d/.test(s)) return NaN;
    return Number(/^\d{1,3}([.,])\d{3}\1\d{3}([.,]\d+)?$/.test(s) ? s.replace(/[.,]/g, (z, i) => i > 8 ? '.' : '') : s.replace(',', '.'));
  }
  // Stepeni: 44,9123 ili 44°54'44"
  function stepeni(t) {
    const s = String(t ?? '').trim();
    if (!/[°'′"″]/.test(s)) return broj(s);
    const d = (s.match(/\d+(?:[.,]\d+)?/g) || []).map(x => Number(x.replace(',', '.')));
    return d.length && d.length < 4 && !(d[1] >= 60) && !(d[2] >= 60) ? d[0] + (d[1] || 0) / 60 + (d[2] || 0) / 3600 : NaN;
  }
  // {la, lo} ili {greska}. Zamijenjen redoslijed se ispravi sam kad je jednoznačan.
  function koordinate(a, b, sis) {
    let la, lo;
    if (sis === 'wgs') {
      la = stepeni(a); lo = stepeni(b);
      if (!Number.isFinite(la) || !Number.isFinite(lo)) return { greska: 'Upiši širinu i dužinu, npr. 44,8812 i 16,1503.' };
      if (la > 1000 || lo > 1000) return { greska: 'Ovo su Y i X koordinate, a izabran je WGS 84. Sistem se mijenja u Meniju → Koordinatni sistem.' };
      if (la < 25 && lo > 40) [la, lo] = [lo, la];
    } else {
      const [epsg, z, ime] = ZONA[sis] || ZONA.z6;
      let y = broj(a), x = broj(b);
      if (!Number.isFinite(y) || !Number.isFinite(x)) return { greska: 'Upiši Y i X u metrima (po 7 cifara).' };
      if (Math.abs(y) < 200 && Math.abs(x) < 200) return { greska: 'Ovo su stepeni, a izabrana je ' + ime + '. Sistem se mijenja u Meniju → Koordinatni sistem.' };
      if (y < 5.2e6 && y > 4e6 && x > 5.2e6) [y, x] = [x, y];
      if (y < 5e6 || y > 7e6 || x < 4e6 || x > 5.2e6) return { greska: 'Provjeri brojeve: Y ima 7 cifara i počinje sa ' + z + ', X počinje sa 4 ili 5.' };
      if (Math.floor(y / 1e6) !== z) return { greska: 'Ovaj Y je iz zone ' + Math.floor(y / 1e6) + ', a izabrana je ' + ime + '. Sistem se mijenja u Meniju → Koordinatni sistem.' };
      try { [lo, la] = proj4(epsg, 'EPSG:4326', [y, x]); } catch (e) { return { greska: 'Koordinate se ne mogu pretvoriti.' }; }
    }
    if (!(la > 42 && la < 46.6 && lo > 13 && lo < 20)) return { greska: 'Ovo mjesto je izvan Bosne i Hercegovine. Provjeri koordinate.' };
    return { la, lo };
  }
  const polje = id => document.getElementById(id), sistem = () => typeof _koordSis === 'function' ? _koordSis() : 'z6';
  function koordNatpisi() {
    const w = sistem() === 'wgs'; if (!polje('vm-koo')) return;
    polje('vm-koo-sis').textContent = w ? 'WGS 84' : ZONA[sistem()][2];
    polje('vm-koo-l1').textContent = w ? 'Širina' : 'Y'; polje('vm-koo-l2').textContent = w ? 'Dužina' : 'X';
    polje('vm-koo-1').placeholder = w ? '44,8812' : ZONA[sistem()][1] + ' 354 662'; polje('vm-koo-2').placeholder = w ? '16,1503' : '4 972 110';
  }
  function koordOtvori(da) {
    const f = polje('vm-koo'); if (!f) return;
    koordNatpisi(); f.hidden = typeof da === 'boolean' ? !da : !f.hidden;
    polje('vm-koo-dugme').setAttribute('aria-expanded', String(!f.hidden));
    if (!f.hidden) { koordInfo(); polje('vm-koo-1').focus(); }
  }
  function koordInfo(pokaziGresku) {
    const a = polje('vm-koo-1').value, b = polje('vm-koo-2').value, el = polje('vm-koo-info'), puno = a.trim() && b.trim();
    const c = puno ? koordinate(a, b, sistem()) : null, ja = typeof lastP !== 'undefined' && lastP ? lastP : null;
    // Dok se drugi broj još kuca, ne viči da je pogrešan.
    const kuca = c?.greska && !pokaziGresku && sistem() !== 'wgs' && String(broj(b)).split('.')[0].length < 7;
    el.className = c?.greska && !kuca ? 'vm-losa' : '';
    el.textContent = !c || kuca ? (pokaziGresku ? 'Upiši obje koordinate.' : '') : c.greska || [nazivNa(c.la, c.lo, true), ja ? duzina(metri(ja, c)) + ' ' + strana(ja, c) + ' od tebe' : 'Mjesto je pronađeno'].filter(Boolean).join(' · ');
    return c && !c.greska ? c : null;
  }
  // Zalijepljen par („Y 6354662  X 4972110“, „44.8812, 16.1503“) popuni oba polja.
  function koordUnosPolja(e) {
    const p = e.value.match(sistem() === 'wgs' ? /(\d{1,2}[.,]\d{2,})[^\d]+(\d{1,2}[.,]\d{2,})/ : /(\d{7}(?:[.,]\d+)?)\D+(\d{7}(?:[.,]\d+)?)/);
    if (p) { polje('vm-koo-1').value = p[1]; polje('vm-koo-2').value = p[2]; }
    koordInfo();
  }
  function koordKreni(cestom) {
    const c = koordInfo(true); if (!c) return;
    const w = sistem() === 'wgs', t = _tackaKoordTxt(c.la, c.lo);
    const cilj = { ...c, naziv: nazivNa(c.la, c.lo, true) || (w ? t.txt : t.oy + ' ' + _koordKratko(t.y) + ' ' + t.ox + ' ' + _koordKratko(t.x)) };
    if (cestom === true) putem(cilj); else idi(cilj);
  }
  // Naziv odjela na dodirnutom mjestu (samo među učitanim granicama).
  function nazivNa(la, lo, samoGranice) {
    if (typeof kmlLs === 'undefined' || !root.GraniceTrazi?.na) return '';
    const r = root.GraniceTrazi.na(la, lo, samoGranice);
    return r ? root.GraniceTrazi.label(r) || r.l._kmlName || '' : '';
  }
  root.VodiMe = { crtaj, kreni, ruta, ciljevi, unutra, metri, strana, nazivNa, koordinate, koordNatpisi, koordOtvori, koordUnosPolja, koordKreni };
})(typeof window !== 'undefined' ? window : globalThis);
