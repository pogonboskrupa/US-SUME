/* Referentna karta (v7.2.5): moje karte na telefonu, ocrtan odjel i veličina papira (v7.2.6), poravnanje povlačenjem, poređenje sa kartom, vlake sa papira.
   Slika i tačke su u IndexedDB `dendro-refkarte` (rade bez signala). Izabrana karta je u _refImg/_refCPs/_refBounds/
   _refOverlay (glavni.js), jer iz njih čita prepoznavanje vlaka (reference-vlake.js); ostale prikazane su u _refRepoOverlays. */
globalThis.RefKarta = (() => {
  'use strict';
  const R = RefKartaRacun, $ = id => document.getElementById(id), esc = s => _escHtml(String(s ?? ''));
  const MAX_PX = 2800, DOBRO_M = 12, LICI = .07;
  let karte = [], uid = null, akt = null, mod = null, server = null, serverT = '', odabrana = null, alat = 'tacka';
  const slike = new Map();   // id → {url, img}: dekodirana slika samo za karte koje su na ekranu ili izabrane
  const kor = () => { try { return sbUser?.id || 'guest'; } catch (e) { return 'guest'; } };
  const nadji = id => karte.find(k => k.id === id);

  /* ── Skladište ── */
  let baza = null;
  function db() {
    return baza ||= new Promise((ok, ne) => {
      const r = indexedDB.open('dendro-refkarte', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('karte', { keyPath: 'id' }); r.result.createObjectStore('slike'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => { baza = null; ne(r.error); };
    });
  }
  async function tx(pisi, f) {
    const d = await db();
    return new Promise((ok, ne) => {
      const t = d.transaction(['karte', 'slike'], pisi ? 'readwrite' : 'readonly'), r = f(t.objectStore('karte'), t.objectStore('slike'));
      t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => ne(t.error || Error('upis nije uspio'));
    });
  }
  async function spremi(k, blob) {
    globalThis.StareVlake?.osvjezi();
    try { await tx(true, (a, b) => { const c = JSON.parse(JSON.stringify(k)); delete c._H; a.put(c); if (blob) b.put(blob, k.id); }); return true; }
    catch (e) { showToast('⚠ Karta nije sačuvana na telefonu (' + (e?.name === 'QuotaExceededError' ? 'nema mjesta' : e?.message || 'greška') + ')'); return false; }
  }
  const slikaBlob = id => tx(false, (a, b) => b.get(id));
  let ucitano = null;
  function ucitajSve() {
    const u = kor(); if (ucitano && uid === u) return ucitano;
    if (uid !== u) { skloniSve(); karte = []; akt = null; server = null; uid = u; }
    return ucitano = (async () => { try { karte = ((await tx(false, a => a.getAll())) || []).filter(k => k.uid === u).sort((a, b) => b.t - a.t); } catch (e) { console.warn('Referentne karte:', e); } })();
  }

  /* ── Slika na karti ── */
  // Na karti je samo vidljivi dio papira. Cijela slika (do 2800 px) u gustoći ekrana je zauzimala ~16 ekrana
  // grafičke memorije, pa je telefon prestajao crtati komade Menija, traka i karte (v7.2.8).
  const RUB = .25;
  const Sloj = L.Layer.extend({
    initialize(img, w, h, H, opa) { Object.assign(this, { img, w, h, H, opa }); },
    onAdd(m) {
      const c = this._c = L.DomUtil.create('canvas', 'rk-slika leaflet-zoom-animated'); c.style.opacity = this.opa; c.width = c.height = 0;
      // Crta procesor: grafička memorija drži samo ovo platno, ne i cijelu sliku.
      this._x = c.getContext('2d', { willReadFrequently: true }); m.getPane('refKarte').appendChild(c);
      m.on('moveend zoomend resize viewreset', this.crtaj, this); m.on('move', this._dopuni, this); m.on('zoom', this._z, this); if (m.options.zoomAnimation) m.on('zoomanim', this._za, this); this.crtaj();
    },
    onRemove(m) {
      m.off('moveend zoomend resize viewreset', this.crtaj, this); m.off('move', this._dopuni, this); m.off('zoom', this._z, this); m.off('zoomanim', this._za, this);
      cancelAnimationFrame(this._raf); clearTimeout(this._puna); this._raf = 0; this._brzo = false; this._c.remove(); this._c.width = this._c.height = 0; this._c = this._x = this._d = null;
    },
    getElement() { return this._c; },
    setOpacity(o) { this.opa = o; if (this._c) this._c.style.opacity = o; },
    // Dok se papir namješta prstom slika ide grublje, puna čim prst stane
    setH(H) {
      const t = performance.now(); this.H = H; this._brzo = t - (this._tH || -1e9) < 150; this._tH = t; this._zakazi();
      clearTimeout(this._puna); if (this._brzo) this._puna = setTimeout(() => { this._brzo = false; this.crtaj(); }, 160);
    },
    _zakazi() { if (this._map && !this._raf) this._raf = requestAnimationFrame(() => { this._raf = 0; this.crtaj(); }); },
    _z() { this._xf(this._map.getCenter(), this._map.getZoom()); }, _za(e) { this._xf(e.center, e.zoom); },
    _xf(c, z) { const d = this._d; if (!d) return; const s = this._map.getZoomScale(z, d.z), o = this._map._getNewPixelOrigin(c, z); L.DomUtil.setTransform(this._c, L.point(d.x * s - o.x, d.y * s - o.y), s); },
    // Dio koji treba nacrtati, u pikselima svijeta na tom zumu: ekran sa rubom, i nikad više od papira
    _dio(z, rub) {
      const m = this._map, s = m.getSize(), a = m.getPixelOrigin().add(m.containerPointToLayerPoint([-s.x * rub, -s.y * rub])), e = 2 ** (z - R.Z), oko = this._pojas() * e, t = this._obris().map(p => [p[0] * e, p[1] * e]);
      const [xs, ys] = [0, 1].map(j => { const v = t.map(p => p[j]), g = [Math.min(...v), Math.max(...v)]; if (!oko) return g; const q = this._papir().map(p => p[j] * e); return [Math.max(g[0] - oko, Math.min(...q)), Math.min(g[1] + oko, Math.max(...q))]; });
      const x0 = Math.floor(Math.max(a.x, Math.min(...xs) - 1)), y0 = Math.floor(Math.max(a.y, Math.min(...ys) - 1)), x1 = Math.ceil(Math.min(a.x + s.x * (1 + 2 * rub), Math.max(...xs) + 1)), y1 = Math.ceil(Math.min(a.y + s.y * (1 + 2 * rub), Math.max(...ys) + 1));
      return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0, z } : null;
    },
    _papir() { return [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]].map(p => R.primijeni(this.H, p[0], p[1])); },
    _obris() { return this.rez ? this.rez.map(p => R.uSvijet(p[0], p[1])) : this.izr ? this.izr.map(p => R.primijeni(this.H, p[0], p[1])) : this._papir(); },
    _pojas() { return !this.rez && this.izr && this.oko || 0; },   // papir oko ocrtanog odjela, u mjeri svijeta
    // Dok prst vuče: crta se ponovo tek kad se pojavi dio koji još nije nacrtan
    _dopuni() { const z = this._map.getZoom(), d = this._d; if (d && d.z !== z) return; const t = this._dio(z, 0); if (t && (!d || t.x < d.x || t.y < d.y || t.x + t.w > d.x + d.w || t.y + t.h > d.y + d.h)) this._zakazi(); },
    crtaj() {
      const m = this._map, c = this._c; if (!m || !c) return;
      const z = m.getZoom(), d = this._d = this._dio(z, this._brzo ? .05 : RUB); if (!d) { c.width = c.height = 0; c.style.width = c.style.height = '0'; return; }
      const g = this._brzo ? 1 : Math.min(devicePixelRatio || 1, 2), W = Math.ceil(d.w * g), V = Math.ceil(d.h * g), x = this._x, o = m.getPixelOrigin(), e = 2 ** (z - R.Z);
      if (c.width !== W || c.height !== V) { c.width = W; c.height = V; } else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, V); }
      c.style.width = W / g + 'px'; c.style.height = V / g + 'px'; L.DomUtil.setTransform(c, L.point(d.x - o.x, d.y - o.y), 1);
      const M = R.mul([e * g, 0, -d.x * g, 0, e * g, -d.y * g, 0, 0, 1], this.H).map((v, i, a) => v / a[8]), P = (a, b) => R.primijeni(M, a, b);
      x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'medium';
      const put = t => { x.beginPath(); t.forEach((p, i) => { const q = [(p[0] * e - d.x) * g, (p[1] * e - d.y) * g]; i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); }, oko = this._pojas() * e * g;
      if (oko) {   // odjel sa pojasom: prvo oblik, pa papir samo preko njega
        put(this._papir()); x.clip(); put(this._obris()); x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = 'round'; x.lineWidth = 2 * oko; x.fill(); x.stroke(); x.globalCompositeOperation = 'source-atop';
      } else if (this.rez || this.izr) { put(this._obris()); x.clip(); }
      if (Math.abs(M[6]) * this.w + Math.abs(M[7]) * this.h < 1e-6) { x.setTransform(M[0], M[3], M[1], M[4], M[2], M[5]); x.drawImage(this.img, 0, 0, this.w, this.h); }
      else this._koso(x, M, P, W, V);
      x.restore();
      if (this.rupa) {
        const t = this.rupa.map(p => { const q = R.uSvijet(p[0], p[1]); return [(q[0] * e - d.x) * g, (q[1] * e - d.y) * g]; });
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); t.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath();
        x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; x.fill();
        x.globalCompositeOperation = 'source-over'; x.setLineDash([6 * g, 5 * g]); x.lineWidth = 1.5 * g; x.strokeStyle = '#b3006b'; x.stroke(); x.restore();
      }
    },
    // Papir uslikan ukoso: platno ne zna perspektivu, pa ide polje po polje, svako sa svojim nagibom (greška ispod pola piksela)
    _koso(x, M, P, W, V) {
      const w = this.w, h = this.h; let n = 4, polja;
      for (; ; n *= 2) {
        const a = w / n, b = h / n; let gr = 0; polja = [];
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const k = [P(i * a, j * b), P(i * a + a, j * b), P(i * a + a, j * b + b), P(i * a, j * b + b)], X = k.map(p => p[0]), Y = k.map(p => p[1]);
          if (Math.max(...X) < 0 || Math.max(...Y) < 0 || Math.min(...X) > W || Math.min(...Y) > V) continue;
          const s = P((i + .5) * a, (j + .5) * b); gr = Math.max(gr, Math.hypot((X[0] + X[1] + X[2] + X[3]) / 4 - s[0], (Y[0] + Y[1] + Y[2] + Y[3]) / 4 - s[1])); polja.push([i, j, s]);
        }
        if (gr < .5 || n >= 64) break;
      }
      const a = w / n, b = h / n;
      for (const [i, j, s] of polja) {
        const u = (i + .5) * a, v = (j + .5) * b, q = M[6] * u + M[7] * v + M[8], A = (M[0] - s[0] * M[6]) / q, B = (M[3] - s[1] * M[6]) / q, C = (M[1] - s[0] * M[7]) / q, D = (M[4] - s[1] * M[7]) / q;
        const r = 1 + 1 / Math.sqrt(Math.abs(A * D - B * C)), x0 = Math.max(0, i * a - r), y0 = Math.max(0, j * b - r), x1 = Math.min(w, i * a + a + r), y1 = Math.min(h, j * b + b + r);   // preklop, da se ne vide spojevi
        x.setTransform(A, B, C, D, s[0] - A * u - C * v, s[1] - B * u - D * v); x.drawImage(this.img, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      }
    }
  });
  const svijet = t => t.map(p => { const q = R.uSvijet(p.lat, p.lng); return { x: p.imgX, y: p.imgY, X: q[0], Y: q[1] }; });
  function racun(k, t) {
    t = t || k.tacke;
    const la = t[0]?.lat ?? R.izSvijeta(k.baza.X, k.baza.Y)[0];
    return R.izracunaj(svijet(t), k.baza, k.w, k.h, R.mPoPx(la));
  }
  const H = k => (k.id === zivo.id && zivo.H) || (k._H ||= racun(k).H);
  const zivo = { id: null, H: null };   // dok se tačka vuče
  // Prozor u papiru (samo dok se poravnava): unutar zaokruženog dijela vidi se karta ispod. Stoji na terenu, pa papir klizi oko njega.
  let rupa = null, prijeProzora = 'tacka';
  const cijela = k => [[0, 0], [k.w, 0], [k.w, k.h], [0, k.h]];
  const naKartu = (k, px) => { const h = H(k); return px.map(p => { const q = R.primijeni(h, p[0], p[1]); return R.izSvijeta(q[0], q[1]); }); };
  // Papir odjela aktivnog projekta: prvo onaj sa precrtanim vlakama, pa namješten
  function zaProjekat() {
    const a = projekti(null).akt; if (!a) return null; const l = karte.filter(k => k.odjel && istiOdjel(k, a));
    return l.find(k => k.crtano?.length && namjesten(k)) || l.find(namjesten) || l[0] || null;
  }
  // Precrtane stare vlake iz tuđeg fajla: samo nazivi i brojevi
  const crtanoIz = (t, f) => Array.isArray(t) ? t.slice(0, 200).map(c => ({ nm: ReferenceVlake.nazivRuke(c?.nm), px: Array.isArray(c?.px) ? c.px.filter(p => Array.isArray(p) && broj(p[0]) && broj(p[1])).slice(0, 2000).map(p => [p[0] * f, p[1] * f]) : [] })).filter(c => c.nm && c.px.length > 1) : [];
  // Koliko se papira vidi oko ocrtanog odjela, u metrima (-1 = cijeli). Vlake izlaze iz odjela do kamionskog puta.
  const OKO = 200, okoOd = v => [0, 100, 200, 300, 500, -1].includes(v) ? v : OKO, okoZa = k => k.sirok ? 0 : okoOd(k.oko);
  const sirina = k => k.tacke[0]?.lat ?? R.izSvijeta(k.baza.X, k.baza.Y)[0];
  // Vidljivi dio papira kao maska u pikselima slike (× s)
  function maska(x, s) {
    const k = nadji(akt); x.fillStyle = x.strokeStyle = '#fff'; if (!k?.izrez || okoZa(k) < 0) { x.fillRect(0, 0, x.canvas.width, x.canvas.height); return; }
    const h = H(k), a = R.primijeni(h, k.w / 2, k.h / 2), b = R.primijeni(h, k.w / 2 + 100, k.h / 2), px = Math.hypot(b[0] - a[0], b[1] - a[1]) / 100 * R.mPoPx(sirina(k));
    x.beginPath(); k.izrez.forEach((p, i) => i ? x.lineTo(p[0] * s, p[1] * s) : x.moveTo(p[0] * s, p[1] * s)); x.closePath(); x.fill(); x.lineJoin = 'round'; x.lineWidth = Math.max(1, 2 * okoZa(k) / px * s); x.stroke();
  }
  // Papir stoji na svom mjestu: po tačkama, rukom ili po obliku odjela
  const namjesten = k => k.tacke.length > 1 || !!k.rucno || (k.oblik != null && k.oblik < LICI);
  function okvir(k, sve) {
    const h = H(k), t = (!sve && k.izrez || cijela(k)).map(p => { const q = R.primijeni(h, p[0], p[1]); return R.izSvijeta(q[0], q[1]); });
    return L.latLngBounds(t);
  }
  async function slikaZa(k) {
    if (slike.has(k.id)) return slike.get(k.id);
    const b = await slikaBlob(k.id); if (!b) throw Error('Slika ove karte nije na telefonu');
    if (slike.has(k.id)) return slike.get(k.id);
    const url = URL.createObjectURL(b), img = new Image(); img.src = url;
    try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw Error('Slika se ne može prikazati'); }
    const o = { url, img, sloj: null }; slike.set(k.id, o); return o;
  }
  function otpusti(id) { const o = slike.get(id); if (!o) return; if (o.sloj) map.removeLayer(o.sloj); URL.revokeObjectURL(o.url); slike.delete(id); }
  function skloniSve() { [...slike.keys()].forEach(otpusti); globali(); }
  // Jedino mjesto koje odlučuje šta je na karti
  async function uskladi() {
    for (const k of karte) {
      const treba = k.vis || k.id === akt, o = treba ? await slikaZa(k).catch(e => { showToast('⚠ ' + k.naziv + ': ' + e.message); k.vis = false; return null; }) : null;
      if (!treba) { if (slike.has(k.id)) otpusti(k.id); continue; }
      if (!o) continue;
      if (!o.sloj) o.sloj = new Sloj(o.img, k.w, k.h, H(k), .6);
      o.sloj.setOpacity(mod === 'pored' && poredi === 'crta' && k.id === akt ? 1 : k.opa / 100);
      o.sloj.rupa = mod === 'por' && k.id === akt ? rupa : null;
      o.sloj.rez = k.samo ? granica(k) : null; const oko = okoZa(k); o.sloj.oko = oko > 0 ? oko / R.mPoPx(sirina(k)) : 0; o.sloj.izr = !k.izrez || oko < 0 ? null : oko ? k.izrez : R.prosiri(k.izrez, Math.max(k.w, k.h) * .005); o.sloj.setH(H(k));
      if (k.vis && (!mod || k.id === akt)) { if (!map.hasLayer(o.sloj)) o.sloj.addTo(map); } else if (map.hasLayer(o.sloj)) map.removeLayer(o.sloj);
    }
    globali();
  }
  function globali() {
    const k = nadji(akt), o = k && slike.get(k.id);
    _refImg = o?.img || null; _refOverlay = o?.sloj || null; _refCPs = k ? k.tacke : [];
    if (k) { const b = okvir(k); _refBounds = [[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]]; } else _refBounds = null;
    _refRepoOverlays = {}; slike.forEach((s, id) => { if (id !== akt && s.sloj) _refRepoOverlays[id] = s.sloj; });
    if (typeof ReferenceVlake !== 'undefined') ReferenceVlake.refreshQuick();
  }
  async function izaberi(id) { if (akt !== id) { akt = id; ReferenceVlake.invalidate(true); } await uskladi(); }

  /* ── Projekat kojem papir pripada ── */
  const GJ = s => String(s || '').trim().toLocaleLowerCase('bs');
  function istiOdjel(k, p) {
    const a = _odjelBroj(k.odjel), b = _odjelBroj(p.odjel); if (!a || !b) return false;
    return (a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ')) && (!k.gj || !p.gj || GJ(k.gj) === GJ(p.gj));   // „81” i „81 Risovac” su isti odjel, 81/1 i 81/2 nisu
  }
  /* akt = aktivni projekat, dobar = papir je za njega (ili se ne zna), drugi = neaktivni projekat ovog odjela */
  function projekti(k) {
    const svi = typeof _projekti !== 'undefined' && _projekti || [], akt = svi.find(p => p.id === _aktivniProjektId) || null, dobar = !!akt && (!k?.odjel || istiOdjel(k, akt));
    return { akt, dobar, drugi: !dobar && k?.odjel && svi.find(p => istiOdjel(k, p)) || null };
  }
  const nazivProj = p => 'Odjel ' + String(p.odjel || '?').replace(/^odjel\s+/i, '') + (p.gj ? ' · ' + p.gj : '');

  /* ── Granica odjela ── */
  function granica(k) {
    k = k || nadji(akt); if (!k) return null;
    try {
      const { akt: p, drugi } = projekti(k), q = p && (!k.odjel || istiOdjel(k, p)) ? p : drugi;
      return (q && _projGranica(q)) || (k.odjel && _odjelGranica(k.odjel, k.gj)?.ring) || null;
    } catch (e) { return null; }
  }
  let grSloj = null, grUglovi = [];
  function granicaCrtaj(da) {
    if (grSloj) { map.removeLayer(grSloj); grSloj = null; } grUglovi = [];
    const g = da && granica(); if (!g) { if (!da) try { _oslobodiPaneRenderer('refTacke'); } catch (e) {} return null; }
    pane(); grSloj = L.polygon(g, { pane: 'refTacke', color: '#0284c7', weight: 5, opacity: .75, fill: false, interactive: false }).addTo(map);
    grUglovi = R.uglovi(g, R.mPoPx(g[0][0])); return g;
  }
  function pane() { if (!map.getPane('refTacke')) Object.assign(map.createPane('refTacke').style, { zIndex: 640, pointerEvents: 'none' }); }

  /* ── Nova karta ── */
  async function platno(bmp, max, q) {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (!blob) throw Error('Slika se ne može obraditi');
    return { blob, w: c.width, h: c.height };
  }
  async function dekodiraj(f) {
    try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); }
    catch (e) { const u = URL.createObjectURL(f), i = new Image(); i.src = u; try { await i.decode(); return i; } catch (x) { throw Error('Ovaj fajl nije slika koju mogu otvoriti'); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } }
  }
  let pdfLib = null;
  function pdf() {
    return pdfLib ||= new Promise((ok, ne) => { const s = document.createElement('script'); s.src = 'static/libs/pdf.min.js'; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'static/libs/pdf.worker.min.js'; ok(window.pdfjsLib); }; s.onerror = () => { pdfLib = null; ne(Error('Čitač PDF-a nije učitan')); }; document.head.appendChild(s); });
  }
  async function izPdfa(f) {
    // isEvalSupported:false — PDF je tuđi fajl i ne smije dobiti izvršavanje koda kroz fontove
    const d = await (await pdf()).getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
    try {
      let n = 1; if (d.numPages > 1) { const o = await _dlgPrompt('PDF ima ' + d.numPages + ' strana. Na kojoj je karta?', '1', { title: 'Strana PDF-a', inputMode: 'numeric' }); if (o === null) return null; n = Math.min(d.numPages, Math.max(1, parseInt(o) || 1)); }
      const s = await d.getPage(n), v = s.getViewport({ scale: 1 }), vp = s.getViewport({ scale: MAX_PX / Math.max(v.width, v.height) }), c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height); await s.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; return c;
    } finally { d.destroy(); }
  }
  /* Slika bez tačaka: ocrtan odjel se po obliku složi sa granicom; inače preko odjela ili vidljivog dijela karte */
  function mjesto(k) {
    const g = granica(k), o = g && k.izrez && !k.sirok && R.poObliku(k.izrez, g); k.oblik = o ? o.odstupa : null; if (o && o.odstupa < LICI) return o.baza;
    const c = k.izrez || cijela(k), xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), m = okvirno(k, g, Math.max(...xs) - x0, Math.max(...ys) - y0);
    return { X: m.X - x0 * m.k, Y: m.Y - y0 * m.k, k: m.k };
  }
  function okvirno(k, g, w, h) {
    const b = g ? L.latLngBounds(g).pad(k.izrez && !k.sirok ? 0 : .2) : map.getBounds(), a = R.uSvijet(b.getNorth(), b.getWest()), c = R.uSvijet(b.getSouth(), b.getEast());
    const m = Math.max((c[0] - a[0]) / w, (c[1] - a[1]) / h) * (g ? 1 : .8), kk = g ? m : Math.min((c[0] - a[0]) / w, (c[1] - a[1]) / h) * .8;
    return { X: (a[0] + c[0]) / 2 - w * kk / 2, Y: (a[1] + c[1]) / 2 - h * kk / 2, k: kk };
  }
  function slicica(k, bmp) {
    try {
      const c = document.createElement('canvas'), t = k.izrez || cijela(k), xs = t.map(p => p[0]), ys = t.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = k.izrez ? Math.max(w, h) : Math.min(w, h);
      c.width = c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 96, 96); x.drawImage(bmp, x0 + (w - s) / 2, y0 + (h - s) / 2, s, s, 0, 0, 96, 96); k.th = c.toDataURL('image/jpeg', .7);
    } catch (e) {}
  }
  async function dodaj(o, blob, bmp) {
    await ucitajSve();
    const k = Object.assign({ id: 'rk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), uid, naziv: '', odjel: '', gj: '', t: Date.now(), tacke: [], opa: 60, vis: true, samo: false }, o);
    k.baza ||= mjesto(k);
    slicica(k, bmp);
    const ok = await spremi(k, blob); karte.unshift(k);
    if (!ok) { const url = URL.createObjectURL(blob), img = new Image(); img.src = url; await img.decode(); slike.set(k.id, { url, img, sloj: null }); }   // bar za ovo pokretanje
    return k;
  }
  let radi = false;
  async function ucitaj(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f || radi) return; radi = true; stanje('Učitavam sliku…');
    try {
      const jePdf = /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name), src = jePdf ? await izPdfa(f) : await dekodiraj(f); if (!src) return;
      const { blob, w, h } = await platno(src, MAX_PX, .86), p = (_projekti || []).find(p => p.id === _aktivniProjektId);
      const k = await dodaj({ w, h, odjel: p ? String(p.odjel || '') : '', gj: p?.gj || '', naziv: p?.odjel ? 'Odjel ' + p.odjel + (p.gj ? ' · ' + p.gj : '') : 'Karta ' + datum(Date.now()) }, blob, src);
      src.close?.(); await izaberi(k.id); ReferenceVlake.showQuick(); stanje(''); await ocrtaj(k); await poravnaj(k.id);
    } catch (x) { showToast('⚠ ' + (x.message || 'Slika nije učitana')); } finally { radi = false; stanje(''); lista(); }
  }
  const datum = t => { const d = new Date(t); return d.getDate() + '.' + (d.getMonth() + 1) + '.'; };
  function stanje(t) { const e = $('rk-stanje'); if (e) { e.textContent = t; e.hidden = !t; } }

  /* ── Moje karte ── */
  function tacnost(k) {
    const n = k.tacke.length; if (n < 2) return [namjesten(k) ? 'namještena · tačnost se ne zna' : 'nije poravnata', 'z'];
    const r = racun(k); if (r.greska == null) return [n + (n < 5 ? ' tačke' : ' tačaka') + ' · tačnost se ne zna', 'z'];
    const m = Math.max(1, Math.round(r.greska)); return ['± ' + m + ' m · ' + n + (n < 5 ? ' tačke' : ' tačaka') + (m > DOBRO_M ? ' · popravi' : ''), m > DOBRO_M ? 'z' : 'd'];
  }
  function lista() {
    const e = $('rk-lista'); if (!e || uid === null) return;
    e.innerHTML = karte.length ? karte.map(k => {
      const [t, b] = tacnost(k), i = "'" + k.id + "'", iz = k.od ? 'od: ' + k.od + ' · ' : '';
      return `<div class="rk-k${k.vis ? ' on' : ''}"><button type="button" class="rk-k1" onclick="RefKarta.idi(${i})" aria-label="Pokaži na karti: ${esc(k.naziv)}">${k.th ? `<img src="${esc(k.th)}" alt="">` : '<i></i>'}<span><b>${esc(k.naziv)}</b><small>${esc(iz + datum(k.t))}${k.vis ? ' · na karti' : ''}</small><em class="${b}">${t}</em></span></button>
        <label class="rk-pr"><input type="checkbox" role="switch" ${k.vis ? 'checked' : ''} onchange="RefKarta.vidi(${i},this.checked)" aria-label="Prikaži ${esc(k.naziv)} na karti"><i></i></label>
        ${k.vis ? `<label class="rk-kl"><span>Providnost</span><input type="range" min="10" max="100" value="${k.opa}" oninput="RefKarta.opa(${i},this.value)"></label>` : ''}
        <div class="rk-ra"><button type="button"${!namjesten(k) ? ' class="g"' : ''} onclick="RefKarta.poravnaj(${i})">Poravnaj</button><button type="button" onclick="RefKarta.pored(${i})">Uporedi</button><button type="button" onclick="RefKarta.vlake(${i})">Vlake${k.crtano?.length ? ' (' + k.crtano.length + ')' : ''}</button><button type="button" onclick="RefKarta.vise(${i})" aria-label="Još radnji: ${esc(k.naziv)}">⋯</button></div></div>`;
    }).join('') : '<p class="ref-note">Slikaj papirnu kartu 1:10 000 što ravnije odozgo. Ostaje na telefonu i radi bez signala.</p>';
    const s = $('rk-server'); if (!s) return;
    s.innerHTML = !server ? `<p class="ref-note">${esc(serverT || 'Karte koje su kolege sačuvale na server.')}</p>` : server.length ? server.map(r => {
      const ima = karte.some(k => k.srvId === r.id), i = "'" + esc(r.id) + "'";
      return `<div class="rk-s"><span>${esc(r.name)}</span>${ima ? '<em>na telefonu</em>' : `<button type="button" onclick="RefKarta.preuzmi(${i})">Preuzmi</button>`}${r.user_id === kor() ? `<button type="button" class="rk-del" onclick="RefKarta.srvObrisi(${i})" aria-label="Obriši ${esc(r.name)} sa servera"><svg class="ic"><use href="#ic-obrisi"/></svg></button>` : ''}</div>`;
    }).join('') : '<p class="ref-note">Na serveru nema sačuvanih karata.</p>';
  }
  async function vidi(id, on) { const k = nadji(id); if (!k) return; k.vis = !!on; if (on) ReferenceVlake.showQuick(); spremi(k); await uskladi(); lista(); }
  async function idi(id) { const k = nadji(id); if (!k) return; if (!k.vis) await vidi(id, true); pokazi(k); }
  function pokazi(k) { const b = okvir(k); if (b.isValid()) map.fitBounds(b, { padding: [24, 24], animate: false }); }
  function opa(id, v) { const k = nadji(id); if (!k) return; k.opa = +v; slike.get(id)?.sloj?.setOpacity(v / 100); clearTimeout(opa.t); opa.t = setTimeout(() => spremi(k), 500); }
  async function vise(id) {
    const k = nadji(id); if (!k) return;
    const r = [['✂ Ocrtaj šta se vidi', ocrtaj], ['✎ Naziv, odjel i GJ', uredi], ['📤 Pošalji kolegi', posalji], ['☁ Sačuvaj na server za sve', naServer], ['🗑 Obriši sa telefona', obrisi]];
    const i = await _dlgActions(k.naziv, r.map((a, n) => ({ label: a[0], danger: n === 4 }))); if (r[i]) await r[i][1](k); lista();
  }
  async function uredi(k) {
    const o = await _dlgPrompt('Broj odjela na papiru (po njemu tražim granicu):', k.odjel || '', { title: 'Odjel' }); if (o === null) return;
    const g = await _dlgPrompt('Gospodarska jedinica:', k.gj || '', { title: 'GJ' }); if (g === null) return;
    const prije = k.odjel + '|' + k.gj; k.odjel = o.trim(); k.gj = g.trim();
    // Papir složen po granici pogrešnog odjela inače ostane tamo i piše da je namješten
    if (prije !== k.odjel + '|' + k.gj && !k.tacke.length && !k.rucno) { k.baza = mjesto(k); delete k._H; }
    const n = await _dlgPrompt('Naziv karte:', k.odjel ? 'Odjel ' + k.odjel + (k.gj ? ' · ' + k.gj : '') : k.naziv, { title: 'Naziv' }); if (n && n.trim()) k.naziv = n.trim().slice(0, 80);
    await spremi(k); await uskladi();
  }
  async function obrisi(k) {
    if (!await _dlgConfirm('Obrisati kartu „' + k.naziv + '” sa telefona? Slika i poravnanje se ne mogu vratiti.' + (k.crtano?.length ? ' Brišu se i precrtane vlake koje nisu dodane u projekat (' + k.crtano.length + ').' : ''), { danger: true, okLabel: 'Obriši' })) return;
    try { await tx(true, (a, b) => { a.delete(k.id); b.delete(k.id); }); } catch (e) { showToast('⚠ Brisanje nije uspjelo'); return; }
    karte = karte.filter(x => x !== k); globalThis.StareVlake?.osvjezi(); otpusti(k.id); if (akt === k.id) { akt = null; ReferenceVlake.invalidate(true); } globali();
  }

  /* ── Slanje i prijem ── */
  async function posalji(k) {
    const b = await slikaBlob(k.id).catch(() => null) || (slike.get(k.id) && await (await fetch(slike.get(k.id).url)).blob()); if (!b) { showToast('Slika nije na telefonu'); return; }
    const bmp = await dekodiraj(b); let url = '';
    for (const [px, q] of [[MAX_PX, .8], [2400, .74], [2000, .7], [1600, .66], [1200, .6]]) { const p = await platno(bmp, px, q); url = await _blobUData(p.blob); if (url.length < 2.5e6) break; }
    const c = okvir(k).getCenter(), n = { v: 1, naziv: k.naziv, odjel: k.odjel, gj: k.gj, w: k.w, h: k.h, tacke: k.tacke, baza: k.baza, izrez: k.izrez || undefined, oko: k.oko, sirok: k.sirok || undefined, crtano: k.crtano?.length ? k.crtano.map(c => ({ nm: c.nm, px: c.px })) : undefined, rucno: namjesten(k) && k.tacke.length < 2 || undefined };
    await podaciPosalji('kml', 'Karta papir · ' + k.naziv, `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${_escXml(k.naziv)}</name><ExtendedData><Data name="dendro_refkarta"><value>${_escXml(JSON.stringify(n))}</value></Data></ExtendedData><Placemark><name>${_escXml(k.naziv)}</name><description><![CDATA[<img src="${url}" width="320"/>]]></description><Point><coordinates>${c.lng},${c.lat},0</coordinates></Point></Placemark></Document></kml>`);
  }
  const je = x => /^Karta papir · /.test(String(x?.naziv || ''));
  // Ocrtan odjel iz tuđeg fajla: samo brojevi unutar slike
  function izrezIz(t, f, w, h) { if (!Array.isArray(t) || t.length < 3 || t.length > 300 || !t.every(p => Array.isArray(p) && broj(p[0]) && broj(p[1]))) return null; return t.map(p => [Math.max(0, Math.min(w, p[0] * f)), Math.max(0, Math.min(h, p[1] * f))]); }
  const broj = v => typeof v === 'number' && isFinite(v);
  async function izKml(kml, od) {
    const m = /<Data name="dendro_refkarta"><value>([\s\S]*?)<\/value>/.exec(kml), s = /<img src="(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)"/.exec(kml); if (!m || !s) return false;
    let o; try { o = JSON.parse(_porukaXmlTekst(m[1])); } catch (e) { return false; }
    if (!broj(o.w) || !broj(o.h) || !(o.w > 0 && o.h > 0) || !Array.isArray(o.tacke) || !o.baza || !['X', 'Y', 'k'].every(a => broj(o.baza[a]))) return false;
    await ucitajSve(); const potpis = String(o.naziv) + '|' + s[1].length + '|' + JSON.stringify(o.tacke) + (o.rucno ? JSON.stringify(o.baza) : '');
    let k = karte.find(k => k.potpis === potpis);
    if (!k) {
      const blob = await (await fetch(s[1])).blob(), bmp = await dekodiraj(blob), f = bmp.width / o.w;
      const tacke = o.tacke.filter(t => ['imgX', 'imgY', 'lat', 'lng'].every(a => broj(t?.[a]))).slice(0, 60).map(t => ({ imgX: t.imgX * f, imgY: t.imgY * f, lat: t.lat, lng: t.lng }));
      k = await dodaj({ naziv: String(o.naziv || 'Karta').slice(0, 80), odjel: String(o.odjel || ''), gj: String(o.gj || ''), od: String(od || 'kolega'), w: bmp.width, h: bmp.height, tacke, baza: { X: o.baza.X, Y: o.baza.Y, k: o.baza.k / f, b: broj(o.baza.b) ? o.baza.b / f : 0 }, izrez: izrezIz(o.izrez, f, bmp.width, bmp.height), oko: okoOd(o.oko), sirok: o.sirok === true, crtano: crtanoIz(o.crtano, f), rucno: o.rucno === true, potpis }, blob, bmp);
    }
    if (typeof _primljeniZatvori === 'function') _primljeniZatvori(); switchTab('karta'); k.vis = true; spremi(k); await izaberi(k.id); ReferenceVlake.showQuick(); pokazi(k); showToast('✓ ' + k.naziv + ' je u Meni → Referentna karta'); return true;
  }
  async function serverUcitaj() {
    server = null; serverT = 'Učitavam…'; lista();
    try { const { data, error } = await sb.from('ref_karte').select('*').order('uploaded_at', { ascending: false }); if (error) throw error; server = data || []; }
    catch (e) { serverT = _isNetworkErr(e) ? 'Nema veze sa serverom. Karte na telefonu rade i bez nje.' : 'Karte se ne mogu učitati: ' + (e.message || '?'); }
    lista();
  }
  async function preuzmi(id) {
    const r = server?.find(x => x.id === id); if (!r || radi) return; radi = true; showToast('⏳ Preuzimam kartu…');
    try {
      const o = await _fetchT(`${SUPA_URL}/storage/v1/object/public/ref-karte/${r.storage_path}`, 90000); if (!o.ok) throw Error('Slika nije na serveru');
      const izv = await o.blob(), bmp = await dekodiraj(izv), p = await platno(bmp, MAX_PX, .86), f = p.w / bmp.width, b = r.bounds;
      const tacke = (r.control_points || []).map(t => ({ imgX: t.imgX * f, imgY: t.imgY * f, lat: t.lat, lng: t.lng }));
      // Karta sačuvana starijom verzijom bez tačaka ima samo okvir: njegovi uglovi su njeno poravnanje.
      if (tacke.length < 2 && b) { const [[s, w], [n, e]] = b; tacke.splice(0, 9, { imgX: 0, imgY: 0, lat: n, lng: w }, { imgX: p.w, imgY: 0, lat: n, lng: e }, { imgX: 0, imgY: p.h, lat: s, lng: w }); }
      const c0 = r.control_points?.[0] || {}, iz = /^Odjel (.+?)(?: · (.+))?$/.exec(String(r.name)) || [];   // starije verzije nisu slale odjel, samo naziv
      const k = await dodaj({ naziv: String(r.name).slice(0, 80), odjel: String(c0.odjel ?? iz[1] ?? ''), gj: String(c0.gj ?? iz[2] ?? ''), od: r.user_id === kor() ? '' : 'server', srvId: r.id, w: p.w, h: p.h, tacke, izrez: izrezIz(r.control_points?.[0]?.izrez, f, p.w, p.h), oko: okoOd(r.control_points?.[0]?.oko), sirok: r.control_points?.[0]?.sirok === true, crtano: crtanoIz(r.control_points?.[0]?.crtano, f) }, p.blob, bmp); await izaberi(k.id); ReferenceVlake.showQuick(); pokazi(k); showToast('✓ Karta je na telefonu');
    } catch (e) { showToast('⚠ ' + (_isNetworkErr(e) ? 'Nema veze sa serverom' : e.message)); } finally { radi = false; lista(); }
  }
  async function naServer(k) {
    if (!sbUser) { showToast('Prijavi se'); return; } if (!namjesten(k)) { showToast('Prvo poravnaj kartu'); return; }
    try {
      showToast('⏳ Šaljem na server…'); const h = H(k), t = k.tacke.length > 1 ? k.tacke.map(t => ({ ...t })) : cijela(k).slice(0, 3).map(p => { const q = R.primijeni(h, p[0], p[1]), l = R.izSvijeta(q[0], q[1]); return { imgX: p[0], imgY: p[1], lat: l[0], lng: l[1] }; }); Object.assign(t[0], { odjel: k.odjel, gj: k.gj, ...(k.crtano?.length ? { crtano: k.crtano.map(c => ({ nm: c.nm, px: c.px })) } : {}) }); if (k.izrez) Object.assign(t[0], { izrez: k.izrez, oko: okoOd(k.oko), sirok: !!k.sirok });
      const b = await slikaBlob(k.id), put = sbUser.id + '/' + Date.now() + '.jpg', g = okvir(k, true);
      const u = await sb.storage.from('ref-karte').upload(put, b, { contentType: 'image/jpeg', upsert: false }); if (u.error) throw u.error;
      const { data, error } = await sb.from('ref_karte').insert({ user_id: sbUser.id, name: k.naziv, storage_path: put, bounds: [[g.getSouth(), g.getWest()], [g.getNorth(), g.getEast()]], opacity: k.opa / 100, control_points: t }).select('id').single(); if (error) throw error;
      k.srvId = data.id; await spremi(k); showToast('✓ Karta je na serveru'); serverUcitaj();
    } catch (e) { showToast('⚠ ' + (_isNetworkErr(e) ? 'Nema veze sa serverom. Karta ostaje na telefonu.' : e.message)); }
  }
  async function srvObrisi(id) {
    const r = server?.find(x => x.id === id); if (!r || !await _dlgConfirm('Obrisati „' + r.name + '” sa servera? Karte koje su već na telefonima ostaju.', { danger: true, okLabel: 'Obriši' })) return;
    try { const { error } = await sb.from('ref_karte').delete().eq('id', id); if (error) throw error; await sb.storage.from('ref-karte').remove([r.storage_path]); server = server.filter(x => x !== r); lista(); } catch (e) { showToast('⚠ ' + e.message); }
  }

  /* ── Traka uz kartu ── */
  function smije() {
    if (typeof recOn !== 'undefined' && recOn || typeof _tragOn !== 'undefined' && _tragOn || typeof _dozGpsOn !== 'undefined' && _dozGpsOn) { showToast('Prvo završi snimanje'); return false; }
    if (typeof _vsdOn !== 'undefined' && _vsdOn || typeof _msrOn !== 'undefined' && _msrOn || typeof activeTool !== 'undefined' && activeTool && activeTool !== 'select') { showToast('Prvo završi crtanje ili mjerenje'); return false; }
    return true;
  }
  async function pocni(m, id) {
    const k = nadji(id); if (!k) return null; kraj(true); switchTab('karta'); closeRefKartaPanel();
    k.vis = true; mod = m; globalThis.StareVlake?.odmah(); ReferenceVlake.showQuick(); await izaberi(id); if (mod !== m) return null;
    const t = $('rk-traka'); t.dataset.m = m; t.hidden = false; document.body.classList.add('rk-rad'); $('rk-tr-nv').textContent = k.naziv; return k;
  }
  function kraj(tiho) {
    if (!mod) return; const k = nadji(akt); koloKraj();
    const vl = mod === 'vlake' || mod === 'prst'; if (gesta) otkaziGestu(); mod = null; rupa = null; ReferenceVlake.sakrij(vl); if (vl) globalThis.StareVlake?.odmah(); prsti.clear(); crta(false); granicaCrtaj(false); oznake(false); document.body.classList.remove('rk-rad', 'rk-vuce'); $('rk-traka').hidden = true;
    mapaRadi(true); map.doubleClickZoom.enable(); if (map.getPane('refKarte')) map.getPane('refKarte').style.visibility = ''; $('rk-crtez').replaceChildren();
    uskladi(); if (k) spremi(k); if (!tiho) openRefKartaPanel();
  }

  /* ── Poravnanje ── */
  let istorija = [], markeri = null;
  async function poravnaj(id) {
    if (!smije()) return; const k = await pocni('por', id); if (!k) return;
    istorija = []; odabrana = null; rupa = null; prozorDugme(); map.doubleClickZoom.disable();
    const bez = !k.tacke.length, g = granicaCrtaj(true);
    if (bez && g && !k.rucno) { k.baza = mjesto(k); delete k._H; await uskladi(); }
    postaviAlat(bez ? 'papir' : 'tacka');
    if (bez || !map.getBounds().intersects(okvir(k))) { const b = g ? L.latLngBounds(g) : okvir(k); map.fitBounds(b, { padding: [40, 40], animate: false }); }
    oznake(true); porTekst();
    // Granice koje se pri pokretanju ne učitavaju
    if (!g && typeof _kmlLijenoUcitajSve === 'function') { try { if (await _kmlLijenoUcitajSve(x => !!window.GithubLayers?.isBoundary?.(x)) && mod === 'por' && granicaCrtaj(true)) { if (!k.tacke.length && !k.rucno && !gesta) { k.baza = mjesto(k); delete k._H; await uskladi(); map.fitBounds(L.latLngBounds(granica(k)), { padding: [40, 40], animate: false }); } porTekst(); } } catch (e) {} }
  }
  /* Šta prst radi: papir (pomjera, uvećava i okreće cijeli papir), tacka (povlači mjesto sa papira), karta */
  const mapaRadi = (on, zum = on) => { map.dragging[on ? 'enable' : 'disable'](); for (const z of ['touchZoom', 'scrollWheelZoom']) map[z]?.[zum ? 'enable' : 'disable'](); };
  function postaviAlat(a) { alat = a; mapaRadi(a === 'karta', a !== 'papir'); document.querySelectorAll('#rk-traka [data-al]').forEach(b => b.setAttribute('aria-pressed', b.dataset.al === a)); }
  async function izaberiAlat(a) {
    const k = nadji(akt); if (mod !== 'por' || !k || gesta) return;
    if (a === 'prozor') {
      if (rupa) { postaviProzor(null); return; }
      if (alat === 'prozor') { postaviAlat(prijeProzora); porTekst(); return; }
      prijeProzora = alat;
    }
    if (a === 'papir' && k.tacke.length) {   // tačke drže papir: dok su tu, ručna veličina bi im pokvarila tačnost
      if (k.tacke.length > 1 && !await _dlgConfirm('Papir sada drže tačke (' + k.tacke.length + '). Da ga ponovo namjestiš rukom, tačke se brišu. ↶ Vrati ih vraća.', { title: 'Nova veličina', okLabel: 'Namjesti rukom' })) return;
      if (mod !== 'por') return;
      const h = H(k), t = cijela(k).map(p => { const q = R.primijeni(h, p[0], p[1]); return { x: p[0], y: p[1], X: q[0], Y: q[1] }; }), s = R.uklopi(t, 'slicna'); zapamti(k); k.baza = { k: s[0], b: s[3], X: s[2], Y: s[5] }; k.rucno = true; odabrana = null; postaviTacke(k, []);
    }
    postaviAlat(a); porTekst();
  }
  const prozorDugme = () => { const b = $('rk-prozor'); if (b) b.textContent = rupa ? '✕ Prozor' : '◯ Prozor'; };
  function postaviProzor(t) { rupa = t; prozorDugme(); uskladi(); porTekst(); }
  async function ocrtaj(k) {
    k = k || nadji(akt); if (!k) return; let o; try { o = await slikaZa(k); } catch (e) { showToast('⚠ ' + e.message); return; }
    const r = await RefIzrez.otvori({ img: o.img, w: k.w, h: k.h, tacke: k.izrez, naslov: k.naziv, sirok: k.sirok, oko: okoOd(k.oko) }); if (!r || !nadji(k.id)) { if (!k.vis && k.id !== akt) otpusti(k.id); return; }
    const nov = r.t.length ? r.t.map(p => p.map(v => Math.round(v * 10) / 10)) : null, stoji = namjesten(k), isto = JSON.stringify(nov) === JSON.stringify(k.izrez) && !!k.sirok === r.sirok;
    k.izrez = nov; k.sirok = r.sirok; k.oko = r.oko;
    // Namješten papir ostaje gdje je kad se mijenja samo ono što se vidi; veličina se računa ponovo samo iz ocrtane granice odjela.
    if (!k.tacke.length && !(stoji && (isto || k.sirok || !nov))) {
      const baza = mjesto(k), dobro = k.oblik != null && k.oblik < LICI; if (dobro || !stoji) { k.rucno = false; k.baza = baza; } else k.rucno = true; delete k._H;
      if (k.oblik >= LICI) showToast('Ocrtani oblik ne liči na granicu odjela ' + (k.odjel || '') + '. ' + (stoji ? 'Papir ostaje gdje je bio.' : 'Veličinu namjesti prstima.'));
    }
    slicica(k, o.img); istorija = []; await spremi(k); await uskladi(); if (mod === 'por') { oznake(true); porTekst(); }
  }
  function oznake(on) {
    if (markeri) { map.removeLayer(markeri); markeri = null; } if (!on) return; const k = nadji(akt), l = racun(k).najgora?.i; pane();
    markeri = L.layerGroup(k.tacke.map((t, i) => L.marker([t.lat, t.lng], { pane: 'refTacke', interactive: false, icon: L.divIcon({ className: 'rk-t' + (i === l ? ' los' : '') + (i === odabrana ? ' izb' : ''), html: '<b>' + (i + 1) + '</b>', iconSize: [30, 30] }) }))).addTo(map);
  }
  function porTekst() {
    const k = nadji(akt), n = k.tacke.length, r = racun(k), m = $('rk-gr'), h = $('rk-hint'), g = grSloj;
    m.textContent = r.greska == null ? '' : '± ' + Math.max(1, Math.round(r.greska)) + ' m'; m.className = r.greska > DOBRO_M ? 'z' : 'd';
    const sta = g ? 'Povuci ugao odjela sa papira na isti ugao plave granice.' : 'Povuci poznato mjesto sa papira (raskrsnica, ugao) na isto mjesto na karti.';
    const mis = matchMedia('(hover:hover) and (pointer:fine)').matches, cilj = g ? 'sa plavom granicom' : 'sa kartom';
    h.textContent = alat === 'prozor' ? 'Zaokruži prstom dio papira kroz koji želiš vidjeti kartu.' : rupa && alat !== 'karta' ? 'U prozoru je karta. Izjednači izohipse, puteve i potoke na rubu prozora' + (alat === 'papir' ? ' (pomjeraj papir).' : ' (povuci tačku).') : alat === 'karta' ? 'Pomjeraš i zumiraš kartu. Papir stoji na njoj.' : alat === 'papir' ? (k.oblik != null && k.oblik < LICI && !k.rucno ? 'Papir je složen po obliku odjela. Dotjeraj ga: ' : 'Izjednači papir ' + cilj + ': ') + (mis ? 'vuci mišem, točkić mijenja veličinu, Shift + točkić okreće.' : 'jedan prst pomjera, dva uvećavaju i okreću.') : odabrana != null ? 'Tačka ' + (odabrana + 1) + ' je izabrana.' : r.najgora ? 'Najviše griješi tačka ' + (r.najgora.i + 1) + ' (' + Math.round(r.najgora.m) + ' m). Povuci je ili obriši.'
      : n < 3 ? sta + (n ? ' Još ' + (3 - n) + '.' : '') : r.greska == null ? 'Papir je namješten. Još jedna tačka pokazuje kolika je greška.' : r.greska > DOBRO_M ? (n < 5 ? 'Greška je velika. Još jedna tačka pokazuje koja ne valja.' : 'Greška je velika. Provjeri tačke redom.') : 'Dobro je poravnato. Još tačaka daje bolju procjenu.';
    const b = $('rk-tac-obr'), i = odabrana ?? r.najgora?.i; b.hidden = i == null; b.textContent = 'Obriši ' + ((i ?? 0) + 1); b.dataset.i = i ?? '';
    $('rk-vrati').disabled = !istorija.length; $('rk-gotovo').textContent = 'Gotovo';
  }
  function promijeni(t) {
    const k = nadji(akt); zapamti(k); postaviTacke(k, t);
  }
  function zapamti(k, baza) { istorija.push({ tacke: k.tacke, baza: baza || k.baza, rucno: k.rucno }); if (istorija.length > 50) istorija.shift(); }
  function postaviTacke(k, t) { k.tacke = t; delete k._H; ReferenceVlake.invalidate(); spremi(k); uskladi(); oznake(true); porTekst(); }
  function vrati() { if (mod === 'prst') { ReferenceVlake.ukloniZadnju(); return; } if (!istorija.length) return; if (gesta) return; odabrana = null; const k = nadji(akt), s = istorija.pop(); k.baza = s.baza; k.rucno = s.rucno; if (alat === 'papir' && s.tacke.length) postaviAlat('tacka'); postaviTacke(k, s.tacke); }
  function obrisiTacku() { const i = $('rk-tac-obr').dataset.i; if (i === '') return; odabrana = null; promijeni(nadji(akt).tacke.filter((_, j) => j !== +i)); }

  /* ── Povlačenje prstom: tačka (por) ili linija (prst) ── */
  const prsti = new Map(); let gesta = null;
  const naKarti = e => e.target.closest?.('#map') && !e.target.closest('button,input,a,label,.leaflet-control,#rk-traka');
  const mjestoP = e => { const r = map.getContainer().getBoundingClientRect(); return [(e.clientX - r.left) * map.getSize().x / r.width, (e.clientY - r.top) * map.getSize().y / r.height]; };
  const uSv = p => { const l = map.containerPointToLatLng(p); return R.uSvijet(l.lat, l.lng); };
  const naEkr = (X, Y) => { const p = map.latLngToContainerPoint(R.izSvijeta(X, Y)); return [p.x, p.y]; };
  function otkaziGestu() { const k = nadji(akt); if (gesta?.vrsta === 'tacka') { zivo.id = null; zivo.H = null; slike.get(k.id)?.sloj?.setH(H(k)); oznake(true); } if (gesta?.vrsta === 'papir') { k.baza = gesta.B0; delete k._H; slike.get(k.id)?.sloj?.setH(H(k)); } gesta = null; lupa(null); $('rk-crtez').replaceChildren(); document.body.classList.remove('rk-vuce'); if (mod === 'por') postaviAlat(alat); }
  function dolje(e) {
    if (mod !== 'por' && mod !== 'prst' || !naKarti(e) || e.pointerType === 'mouse' && e.button) return;
    prsti.set(e.pointerId, mjestoP(e)); if (mod === 'por' && alat === 'papir') { papirOd(); return; }
    if (prsti.size > 1) { if (gesta) otkaziGestu(); return; }
    const p = mjestoP(e), k = nadji(akt);
    if (mod === 'por' && alat === 'prozor') { gesta = { vrsta: 'prozor', id: e.pointerId, t: [p] }; document.body.classList.add('rk-vuce'); return; }
    if (mod === 'prst') { gesta = { vrsta: 'linija', id: e.pointerId, t: [p] }; document.body.classList.add('rk-vuce'); lupa(p, uSv(p)); return; }
    let i = -1, d0 = 26; k.tacke.forEach((t, j) => { const q = map.latLngToContainerPoint([t.lat, t.lng]), d = Math.hypot(q.x - p[0], q.y - p[1]); if (d < d0) { d0 = d; i = j; } });
    if (i < 0 && alat !== 'tacka') return;
    map.dragging.disable(); const g = { vrsta: 'tacka', id: e.pointerId, p0: p, i, pom: [0, 0] };
    if (i >= 0) { const q = map.latLngToContainerPoint([k.tacke[i].lat, k.tacke[i].lng]); g.pom = [q.x - p[0], q.y - p[1]]; g.px = [k.tacke[i].imgX, k.tacke[i].imgY]; }
    else { const inv = R.inverz(H(k)), s = uSv(p); g.px = inv && R.primijeni(inv, s[0], s[1]); if (!g.px || g.px[0] < 0 || g.px[1] < 0 || g.px[0] > k.w || g.px[1] > k.h) { showToast('Počni na papiru'); return; } }
    gesta = g; document.body.classList.add('rk-vuce'); vuci(p);
  }
  function vuci(p) {
    const g = gesta, k = nadji(akt), c = [p[0] + g.pom[0], p[1] + g.pom[1]]; let cilj = uSv(c); g.uhv = false;
    if (Math.hypot(p[0] - g.p0[0], p[1] - g.p0[1]) > 5) g.pom_ = true;
    if (g.pom_ || g.i < 0) { let d0 = 13; for (const u of grUglovi) { const q = naEkr(u.X, u.Y), d = Math.hypot(q[0] - c[0], q[1] - c[1]); if (d < d0) { d0 = d; cilj = [u.X, u.Y]; g.uhv = true; } } }
    const l = R.izSvijeta(cilj[0], cilj[1]), t = { imgX: g.px[0], imgY: g.px[1], lat: l[0], lng: l[1] };
    g.t = g.i < 0 ? [...k.tacke, t] : k.tacke.map((x, i) => i === g.i ? t : x);
    zivo.id = k.id; zivo.H = racun(k, g.t).H; slike.get(k.id)?.sloj?.setH(zivo.H); lupa(p, cilj, g.uhv);
  }
  // Cijeli papir pod prstima. Kad se broj prstiju promijeni, kreće se od trenutnog položaja.
  function papirOd() {
    const k = nadji(akt); if (gesta?.raf) { cancelAnimationFrame(gesta.raf); papirDo(); }
    gesta = { vrsta: 'papir', a: [...prsti.values()].slice(0, 2).map(uSv), ids: [...prsti.keys()].slice(0, 2), B: k.baza, B0: gesta?.vrsta === 'papir' ? gesta.B0 : k.baza }; document.body.classList.add('rk-vuce');
  }
  function papirDo() { const k = nadji(akt), g = gesta, b = g.ids.map(i => prsti.get(i)); g.raf = 0; if (b.some(p => !p)) return; k.baza = R.pomjeri(g.B, g.a, b.map(uSv)); delete k._H; slike.get(k.id)?.sloj?.setH(H(k)); }
  function papirKraj(B0) { const k = nadji(akt); if (Math.abs(B0.X - k.baza.X) + Math.abs(B0.Y - k.baza.Y) < 1e-6) return; zapamti(k, B0); k.rucno = true; postaviTacke(k, k.tacke); }
  let kolo = null;
  function tockic(e) {
    if (mod !== 'por' || alat !== 'papir' || !naKarti(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (gesta) return;
    const k = nadji(akt), p = uSv(mjestoP(e)), d = Math.max(-480, Math.min(480, e.deltaY || e.deltaX)), f = Math.exp(-d * .0009), r = e.shiftKey ? d * .00025 : 0, B = k.baza, u = e.shiftKey ? Math.cos(r) : f, v = Math.sin(r);
    kolo ||= { B0: B }; k.baza = { k: u * B.k - v * (B.b || 0), b: v * B.k + u * (B.b || 0), X: u * (B.X - p[0]) - v * (B.Y - p[1]) + p[0], Y: v * (B.X - p[0]) + u * (B.Y - p[1]) + p[1] }; delete k._H; slike.get(k.id)?.sloj?.setH(H(k));
    clearTimeout(kolo.t); kolo.t = setTimeout(koloKraj, 350);
  }
  function koloKraj() { if (!kolo) return; const b = kolo.B0; clearTimeout(kolo.t); kolo = null; if (mod === 'por') papirKraj(b); }
  function mice(e) {
    if (gesta?.vrsta === 'papir') { if (!prsti.has(e.pointerId)) return; e.preventDefault(); prsti.set(e.pointerId, mjestoP(e)); gesta.raf ||= requestAnimationFrame(() => { if (gesta?.vrsta === 'papir') papirDo(); }); return; }
    if (!gesta || e.pointerId !== gesta.id) return; e.preventDefault(); gesta.e = e;
    if (gesta.raf) return; const g = gesta;
    g.raf = requestAnimationFrame(() => { g.raf = 0; if (gesta !== g) return; const p = mjestoP(g.e); if (g.vrsta === 'tacka') vuci(p); else { const z = g.t.at(-1); if (Math.hypot(p[0] - z[0], p[1] - z[1]) > 3) { g.t.push(p); crtez(g.t); } if (g.vrsta === 'linija') lupa(p, uSv(p)); } });
  }
  function gore(e) {
    if (gesta?.vrsta === 'papir' && prsti.has(e.pointerId)) {
      if (e.type === 'pointerup') prsti.set(e.pointerId, mjestoP(e)); cancelAnimationFrame(gesta.raf); gesta.raf = 0; papirDo(); prsti.delete(e.pointerId); if (prsti.size) { papirOd(); return; }
      const B0 = gesta.B0; gesta = null; document.body.classList.remove('rk-vuce'); papirKraj(B0); return;
    }
    prsti.delete(e.pointerId); const g = gesta; if (!g || e.pointerId !== g.id) return;
    if (e.type === 'pointercancel') { otkaziGestu(); return; }
    const p = mjestoP(e); cancelAnimationFrame(g.raf);
    if (g.vrsta === 'linija') { g.t.push(p); otkaziGestu(); linija(g.t); return; }
    if (g.vrsta === 'prozor') {
      g.t.push(p); otkaziGestu(); const X = g.t.map(q => q[0]), Y = g.t.map(q => q[1]);
      if (g.t.length < 4 || Math.max(...X) - Math.min(...X) < 30 || Math.max(...Y) - Math.min(...Y) < 30) { showToast('Zaokruži veći dio'); return; }
      postaviAlat(prijeProzora); postaviProzor(g.t.map(q => { const l = map.containerPointToLatLng(q); return [l.lat, l.lng]; })); return;
    }
    vuci(p); const t = g.t, pomaknuta = g.pom_, i = g.i; otkaziGestu();
    if (i >= 0 && !pomaknuta) { odabrana = odabrana === i ? null : i; oznake(true); porTekst(); return; }
    odabrana = null; promijeni(t);
  }
  const crtez = t => { $('rk-crtez').innerHTML = '<polyline points="' + t.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '"/>'; };
  function gutaj(e) { if ((mod === 'por' || mod === 'prst') && naKarti(e)) { e.stopImmediatePropagation(); e.preventDefault(); } }
  document.addEventListener('pointerdown', dolje, true); document.addEventListener('pointermove', mice, { capture: true, passive: false });
  document.addEventListener('pointerup', gore, true); document.addEventListener('pointercancel', gore, true);
  document.addEventListener('wheel', tockic, { capture: true, passive: false });
  for (const v of ['click', 'dblclick', 'contextmenu']) document.addEventListener(v, gutaj, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mod && !document.querySelector('#dlg-sheet.show')) { if (gesta) otkaziGestu(); else kraj(); } });

  /* Lupa: ono što je pod prstom, 2,5× uvećano — podloga, papir i granica. Podloga se ne čita nazad, samo crta. */
  function lupa(p, cilj, uhv, trag) {
    const c = $('rk-lupa'); if (!c) return; if (!p || !nadji(akt)) { c.hidden = true; return; } trag ||= gesta?.vrsta === 'linija' ? gesta.t.map(t => ({ x: t[0], y: t[1] })) : null;
    const d = 132, Q = 2.5, dpr = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), k = nadji(akt), o = slike.get(k.id), m = map.getContainer().getBoundingClientRect();
    if (c.width !== d * dpr) c.width = c.height = d * dpr; c.hidden = false;
    const lijevo = p[0] > map.getSize().x / 2; c.style.left = Math.max(6, Math.min(map.getSize().x - d - 6, p[0] + (lijevo ? -d - 34 : 34))) + 'px'; c.style.top = Math.max(6, p[1] - d - 24) + 'px';
    const q = naEkr(cilj[0], cilj[1]); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#e2e8f0'; x.fillRect(0, 0, d, d); x.save(); x.translate(d / 2, d / 2); x.scale(Q, Q); x.translate(-q[0], -q[1]);
    const pola = d / 2 / Q, sk = map.getSize().x / m.width;
    document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile,.leaflet-tile-pane canvas.leaflet-tile').forEach(e => { const r = e.getBoundingClientRect(), l = (r.left - m.left) * sk, t = (r.top - m.top) * sk, w = r.width * sk, h = r.height * sk; if (l > q[0] + pola || t > q[1] + pola || l + w < q[0] - pola || t + h < q[1] - pola || e.complete === false) return; try { x.drawImage(e, l, t, w, h); } catch (z) {} });
    // Papir oko jedne tačke: perspektiva je tu praktično ravna
    const h = H(k), inv = R.inverz(h), u = inv && R.primijeni(inv, cilj[0], cilj[1]);
    if (u && o) { const a = R.primijeni(h, u[0], u[1]), b = R.primijeni(h, u[0] + 1, u[1]), e = R.primijeni(h, u[0], u[1] + 1), s = 2 ** (map.getZoom() - R.Z); x.save(); if (rupa) { x.beginPath(); x.rect(q[0] - d, q[1] - d, 2 * d, 2 * d); rupa.forEach((t, i) => { const z = map.latLngToContainerPoint(t); i ? x.lineTo(z.x, z.y) : x.moveTo(z.x, z.y); }); x.closePath(); x.clip('evenodd'); } x.transform((b[0] - a[0]) * s, (b[1] - a[1]) * s, (e[0] - a[0]) * s, (e[1] - a[1]) * s, q[0], q[1]); x.translate(-u[0], -u[1]); x.globalAlpha = .72; x.drawImage(o.img, 0, 0, k.w, k.h); x.restore(); }
    const g = grSloj && granica(k); if (g) { x.beginPath(); g.forEach((t, i) => { const z = map.latLngToContainerPoint(t); i ? x.lineTo(z.x, z.y) : x.moveTo(z.x, z.y); }); x.closePath(); x.strokeStyle = 'rgba(2,132,199,.75)'; x.lineWidth = 2.4; x.stroke(); }
    if (trag) { x.beginPath(); trag.forEach((t, i) => i ? x.lineTo(t.x, t.y) : x.moveTo(t.x, t.y)); x.strokeStyle = '#ea580c'; x.lineWidth = 1.4; x.stroke(); }
    x.restore(); x.beginPath(); x.moveTo(d / 2 - 15, d / 2); x.lineTo(d / 2 + 15, d / 2); x.moveTo(d / 2, d / 2 - 15); x.lineTo(d / 2, d / 2 + 15); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); x.strokeStyle = uhv ? '#15803d' : '#ea580c'; x.lineWidth = 2; x.stroke(); c.dataset.uhv = !!uhv;
  }

  /* ── Poređenje ── */
  let poredi = 'crta', dio = .5;
  async function pored(id) {
    const snima = typeof recOn !== 'undefined' && recOn || typeof _tragOn !== 'undefined' && _tragOn || typeof _dozGpsOn !== 'undefined' && _dozGpsOn;
    if (!snima && !smije()) return; const k = await pocni('pored', id); if (!k) return;
    document.body.classList.toggle('rk-rad', !snima); $('rk-traka').hidden = snima;   // dok se snima traka snimanja mora ostati dostupna
    if (!map.getBounds().intersects(okvir(k))) pokazi(k); $('rk-opa').value = k.opa; $('rk-samo').checked = !!k.samo; $('rk-samo').disabled = !granica(k); poredNacin('crta');
  }
  function poredNacin(n) {
    poredi = n; document.querySelectorAll('#rk-traka [data-pn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pn === n)); $('rk-opa-red').hidden = n !== 'prov'; crta(n === 'crta'); uskladi();
  }
  function crta(on) { const e = $('rk-crta'), p = map.getPane('refKarte'); if (!e) return; e.hidden = !on; if (!on) { if (p) p.style.clipPath = ''; return; } crtaPostavi(); }
  function crtaPostavi() { const e = $('rk-crta'); if (e.hidden || mod !== 'pored') return; const X = map.getSize().x * dio, l = map.containerPointToLayerPoint([X, 0]).x; e.style.left = X + 'px'; map.getPane('refKarte').style.clipPath = `polygon(-99999px -99999px,${l}px -99999px,${l}px 99999px,-99999px 99999px)`; }
  function samo(on) { const k = nadji(akt); if (!k) return; k.samo = !!on; spremi(k); uskladi(); }
  const drzi = on => { const p = map.getPane('refKarte'); if (p && mod === 'pored') p.style.visibility = on ? 'hidden' : ''; };

  /* ── Vlake sa papira ── */
  async function vlake(id) {
    if (!smije()) return; const k = await pocni('vlake', id); if (!k) return;
    if (!namjesten(k)) showToast('Karta nije poravnata: vlake bi pale na pogrešno mjesto. Prvo Poravnaj.');
    if (!map.getBounds().intersects(okvir(k))) pokazi(k); ReferenceVlake.osvjezi();
  }
  function prstom(on) {
    if (on && !namjesten(nadji(akt))) { showToast('Prvo poravnaj kartu'); return; }
    if (on && isReadOnly()) { showToast('Pregledni nalog — samo čitanje'); return; }
    mod = on ? 'prst' : 'vlake'; $('rk-traka').dataset.m = mod; if (on) { map.dragging.disable(); map.doubleClickZoom.disable(); } else { map.dragging.enable(); map.doubleClickZoom.enable(); ReferenceVlake.osvjezi(); }
  }
  async function linija(t, vec) {
    let d = 0; for (let i = 1; i < t.length; i++) d += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); if (d < 24) return;
    const g = !vec && t.map((p, i) => i && i < t.length - 1 ? [(t[i - 1][0] + 2 * p[0] + t[i + 1][0]) / 4, (t[i - 1][1] + 2 * p[1] + t[i + 1][1]) / 4] : p), ll = vec || _dpSimplify2D(g, 1.2).map(p => { const q = map.containerPointToLatLng(p); return [q.lat, q.lng]; });
    const br = ReferenceVlake.slobodanBroj(), o = await _dlgPrompt('Broj vlake sa papira (krak npr. 5.1):', 'T' + br, { title: 'Precrtana vlaka' }); if (o === null) return;
    const nm = ReferenceVlake.nazivRuke(o); if (!nm) { showToast('Upiši broj, npr. 5 ili 5.1 za krak'); return linija(t, ll); }
    if (!ReferenceVlake.dodajLiniju(nm, ll)) { showToast(nm + ' već postoji, upiši drugi broj'); return linija(t, ll); }
  }

  /* ── Vraćanje pri pokretanju ── */
  async function vrati0() { await ucitajSve(); if (karte.some(k => k.vis)) await uskladi(); else ReferenceVlake.refreshQuick(); }
  // Dugme „Ref. · Prikaži“: vraća ono što je sklonjeno, inače papir aktivnog odjela, inače najnoviji
  async function prikazi() {
    await ucitajSve(); let l = karte.filter(k => k.bio); if (!l.length) l = [zaProjekat() || karte[0]].filter(Boolean); if (!l.length) return;
    for (const k of l) { k.vis = true; k.bio = false; spremi(k); } ReferenceVlake.showQuick(); await uskladi(); lista();
    if (!l.some(k => map.getBounds().intersects(okvir(k)))) pokazi(l[0]);
  }
  const ima = () => uid === kor() && karte.length > 0;
  document.addEventListener('DOMContentLoaded', () => {
    const e = $('rk-crta'); if (typeof map === 'undefined' || !e) return; map.on('move zoom zoomend resize viewreset', crtaPostavi); let v = false; e.addEventListener('pointerdown', x => { v = true; e.setPointerCapture(x.pointerId); x.stopPropagation(); x.preventDefault(); });
    e.addEventListener('pointermove', x => { if (!v) return; dio = Math.max(.03, Math.min(.97, mjestoP(x)[0] / map.getSize().x)); crtaPostavi(); }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { v = false; });
    e.addEventListener('keydown', x => { const s = { ArrowLeft: -.03, ArrowRight: .03 }[x.key]; if (s) { dio = Math.max(.03, Math.min(.97, dio + s)); crtaPostavi(); } }); L.DomEvent.disableClickPropagation(e);
    const d = $('rk-drzi'); d.addEventListener('pointerdown', x => { d.setPointerCapture(x.pointerId); drzi(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(n, () => drzi(false)); d.addEventListener('contextmenu', x => x.preventDefault());
    L.DomEvent.disableClickPropagation($('rk-traka')); L.DomEvent.disableScrollPropagation($('rk-traka'));
  });
  // Za Studio (precrtavanje): karta koja je već na terenu; ako je nema, `ima` je ona koju prvo treba namjestiti
  async function zaPrecrtavanje() {
    await ucitajSve(); const n = karte.filter(namjesten), p = (_projekti || []).find(p => p.id === _aktivniProjektId), isti = k => !!p && !!k.odjel && istiOdjel(k, p);
    return { karta: n.find(k => k.vis && isti(k)) || n.find(isti) || n.find(k => k.vis && !k.odjel) || n.find(k => k.vis) || null, ima: karte.find(isti) || karte.find(k => k.vis) || karte[0] || null };
  }
  async function zaCrtanje(id) { const k = nadji(id); if (!k) return; k.vis = true; ReferenceVlake.showQuick(); spremi(k); await izaberi(id); if (k.vis && !map.getBounds().intersects(okvir(k))) pokazi(k); }
  // Crveni X na dugmetu: papir se skine sa karte, a ostaje sačuvan u Meniju
  async function skloni() { karte.forEach(k => { k.bio = !!k.vis; if (k.vis) { k.vis = false; spremi(k); } }); await uskladi(); lista(); window.StudioP?.provjeri(); }
  async function otvori() { await ucitajSve(); lista(); if (!server && !serverT && navigator.onLine !== false) serverUcitaj(); }
  // Piksel slike ↔ karta za prepoznavanje vlaka
  const uPiksel = ll => { const k = nadji(akt), i = k && R.inverz(H(k)); if (!i) return null; const q = R.primijeni(i, ...R.uSvijet(ll.lat, ll.lng)); return { imgX: q[0], imgY: q[1] }; };
  const izPiksela = (x, y) => { const q = R.primijeni(H(nadji(akt)), x, y); return R.izSvijeta(q[0], q[1]); };
  return { prikazi, ima, zaProjekat, naKartu, stoji: namjesten, projekti: k => projekti(k || nadji(akt)), nazivProj, zapisi: k => spremi(k), maska, zaPrecrtavanje, spremi: zaCrtanje, skloni, lupa: (p, trag) => lupa(p && [p.x, p.y], p && uSv(p), false, trag), ucitaj, otvori, lista, vidi, idi, opa, vise, poravnaj, pored, poredNacin, samo, vlake, prstom, vrati, obrisiTacku, alat: izaberiAlat, ocrtaj: () => ocrtaj(), kraj, serverUcitaj, preuzmi, srvObrisi, je, izKml, granica, uPiksel, izPiksela, pokreni: vrati0, dodaj, izaberi, karte: () => karte, racun: () => racun(nadji(akt)), aktivna: () => nadji(akt), mod: () => mod };
})();
