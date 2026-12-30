// List iz pregleda štampe kao slika, za slanje drugim korisnicima (v7.1.8).
// Slika se slaže iz onoga što je u pregledu: pločice, canvasi, SVG i natpisi, istim redom kojim ih crta preglednik.
// Snimka ekrana ne postoji ni u WebView-u ni u pregledniku, a štampa u PDF ide kroz sistemski prozor i ne vraća fajl.
'use strict';
(function (root) {
  const SVG_POLJA = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity', 'stroke-opacity', 'opacity', 'fill-rule', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'paint-order', 'display', 'visibility'];
  const NIVOI = [[2800, .85], [2800, .72], [2400, .72], [2000, .72], [1600, .68], [1300, .6]];
  let radi = false;

  const providna = b => !b || b === 'transparent' || /,\s*0\)$/.test(b);
  async function slikaSvg(e, w, h, k) {
    const c = e.cloneNode(true), iz = [e, ...e.querySelectorAll('*')], u = [c, ...c.querySelectorAll('*')];
    iz.forEach((x, i) => { const s = getComputedStyle(x); let t = ''; for (const p of SVG_POLJA) t += p + ':' + s.getPropertyValue(p) + ';'; u[i].removeAttribute('class'); u[i].setAttribute('style', t.replace(/"/g, "'")); });
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${w} ${h}`);
    c.setAttribute('width', w * k); c.setAttribute('height', h * k);
    if (/url\(/.test(c.outerHTML)) document.querySelectorAll('#stp-cb-defs defs').forEach(d => c.insertBefore(d.cloneNode(true), c.firstChild));   // šrafura nagiba
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c)); await im.decode(); return im;
  }
  // Slika sa drugog servera bez dozvole bi zaključala cijeli canvas (toBlob bi pao), pa se preskoči.
  const svoja = i => { const s = i.currentSrc || i.src || ''; return /^(blob|data):/.test(s) || !!i.crossOrigin || (() => { try { return new URL(s, location.href).origin === location.origin; } catch (e) { return false; } })(); };

  // sirina = duža strana u pikselima
  async function napravi(duza) {
    const mapa = map.getContainer(), R0 = mapa.getBoundingClientRect(), sk = R0.width / mapa.offsetWidth, W = mapa.offsetWidth, H = mapa.offsetHeight, k = duza / Math.max(W, H);
    const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    let bez = 0; const okv = r => [(r.left - R0.left) / sk, (r.top - R0.top) / sk, r.width / sk, r.height / sk];
    const red = e => [...e.children].map((d, i) => ({ d, i, z: parseInt(getComputedStyle(d).zIndex, 10) || 0 })).sort((a, b) => a.z - b.z || a.i - b.i).map(q => q.d);
    function tekst(cv, s, a, f) {
      const g = document.createRange(), v = cv.data, re = /\S+\s*/g; let m; x.globalAlpha = a; x.filter = f; x.fillStyle = s.color; x.font = `${s.fontStyle} ${s.fontWeight} ${parseFloat(s.fontSize) * k}px ${s.fontFamily}`; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
      const mj = x.measureText('Hg'), asc = mj.fontBoundingBoxAscent, desc = mj.fontBoundingBoxDescent;
      while ((m = re.exec(v))) { g.setStart(cv, m.index); g.setEnd(cv, m.index + m[0].trimEnd().length); const r = g.getClientRects()[0]; if (!r || !r.width) continue; const [l, t, , h] = okv(r), y = t * k + (h * k - asc - desc) / 2 + asc, T = s.textTransform === 'uppercase' ? m[0].trimEnd().toUpperCase() : m[0].trimEnd(); if (s.textShadow !== 'none') { x.lineWidth = 3 * k; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.strokeText(T, l * k, y); } x.fillText(T, l * k, y); }
    }
    async function el(e, a, f) {
      const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return; a *= parseFloat(s.opacity); if (!(a > 0)) return; if (s.filter && s.filter !== 'none') f = s.filter;
      const [l, t, w, h] = okv(e.getBoundingClientRect()), T = e.tagName.toLowerCase(), van = l > W || t > H || l + w < 0 || t + h < 0;
      if (T === 'img' || T === 'canvas' || T === 'svg') {
        if (van || !(w > 0 && h > 0) || T === 'img' && !(e.complete && e.naturalWidth) || T === 'canvas' && !e.width) return; if (T === 'img' && !svoja(e)) { bez++; return; }
        x.globalAlpha = a; x.filter = f; const x0 = Math.round(l * k), y0 = Math.round(t * k);   // cijeli pikseli: između pločica nema crte
        try { x.drawImage(T === 'svg' ? await slikaSvg(e, w, h, k) : e, x0, y0, Math.round((l + w) * k) - x0, Math.round((t + h) * k) - y0); } catch (q) { bez++; }
        return;
      }
      if (w > 0 && h > 0 && !van) {
        x.globalAlpha = a; x.filter = f; if (!providna(s.backgroundColor)) { x.fillStyle = s.backgroundColor; x.fillRect(l * k, t * k, w * k, h * k); }
        const B = n => providna(s['border' + n + 'Color']) || s['border' + n + 'Style'] === 'none' ? 0 : parseFloat(s['border' + n + 'Width']), rub = (n, ...r) => { if (B(n)) { x.fillStyle = s['border' + n + 'Color']; x.fillRect(...r.map(q => q * k)); } };
        rub('Top', l, t, w, B('Top')); rub('Bottom', l, t + h - B('Bottom'), w, B('Bottom')); rub('Left', l, t, B('Left'), h); rub('Right', l + w - B('Right'), t, B('Right'), h);
      }
      for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim() && !van) tekst(n, s, a, f);
      for (const d of red(e)) await el(d, a, f);
    }
    const p = mapa.querySelector('.leaflet-map-pane'), dod = [...mapa.querySelectorAll(':scope > .stp-el')];
    if (p) for (const d of red(p)) await el(d, 1, 'none');
    for (const d of dod) await el(d, 1, 'none');
    x.filter = 'none'; x.globalAlpha = 1; return { c, bez };
  }
  const umanji = (c, duza) => { const m = Math.max(c.width, c.height); if (duza >= m) return c; const o = document.createElement('canvas'); o.width = Math.round(c.width * duza / m); o.height = Math.round(c.height * duza / m); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  const jpg = (c, q) => new Promise((da, ne) => { try { c.toBlob(b => b ? da(b) : ne(new Error('prazna slika')), 'image/jpeg', q); } catch (e) { ne(e); } });
  const uData = b => new Promise((da, ne) => { const r = new FileReader(); r.onload = () => da(r.result); r.onerror = ne; r.readAsDataURL(b); });

  const naslov = () => _stpNaslovTekst() || 'Karta';
  // Kolegi ide kroz Poštu, istim putem kao fotografija; mora stati u ograničenje poruke, pa se smanjuje samo koliko treba.
  async function kolegi(c, st) {
    const m = st.centar, f = { ts: Date.now(), odjel: st.odjel, gj: st.gj, opis: st.opis, la: m.lat, lo: m.lng }; let kml = '', px = 0;
    for (const [d, q] of NIVOI) { const o = umanji(c, d); kml = _fotoToKml(f, await uData(await jpg(o, q))); px = d; if (new Blob([kml]).size <= _PRIM_MAX_BAJTA) break; }
    let thumb = await uData(await jpg(umanji(c, 110), .6)); if (thumb.length > 6100) thumb = await uData(await jpg(umanji(c, 80), .5));
    await zapamti(f.ts, await uData(await jpg(umanji(c, Math.min(px, 2000)), .72)));
    return podaciPosalji('kml', 'Foto karte · ' + st.naslov, kml, { meta: { ts: f.ts, thumb, opis: f.opis } });
  }
  // Zadnjih 10 poslanih karata ostaje na telefonu, da se iz Poslano mogu ponovo otvoriti.
  const SPIS = 'tvlake_poslane_karte_v1', KLJ = ts => 'poslanakarta:' + ts;
  async function zapamti(ts, d) { try { await _kmlcSave(KLJ(ts), d); let l = JSON.parse(localStorage.getItem(SPIS) || '[]'); l.unshift(ts); for (const s of l.splice(10)) await _kmlcDelete(KLJ(s)); localStorage.setItem(SPIS, JSON.stringify(l)); } catch (e) {} }
  async function poslana(ts) { try { const d = await _kmlcGet(KLJ(ts)); return typeof d === 'string' ? d : null; } catch (e) { return null; } }

  async function posalji() {
    if (!_stp || radi) return;
    if (_stp.naslov && !(_stp.odjel || '').trim()) { _stpTraziOdjel(); return; }
    const red = (l, o) => `<b>${l}</b><small style="display:block;font-weight:500;opacity:.85">${o}</small>`;
    const i = await _dlgActions('Pošalji kartu kao sliku', [{ label: red(isAdmin() ? 'Korisniku u aplikaciji' : 'Kolegi u aplikaciji', 'Stiže u Poštu → Fotografije') }, { label: red('Podijeli', 'Viber, WhatsApp, e-mail…') }, { label: red('Sačuvaj sliku', 'Na ovaj uređaj') }]);
    if (i == null || !_stp) return; radi = true; document.body.classList.add('stp-slika');
    try {
      await _stpCekajPlocice(8000); if (typeof PrintSlope !== 'undefined') await PrintSlope.ready(); if (!_stp) return; _stpCbPrimijeni(); showToast('Pravim sliku…'); await new Promise(r => setTimeout(r, 60));
      const st = { naslov: naslov(), odjel: (_stp.odjel || '').trim(), gj: (_stp.gj || '').trim(), centar: map.getCenter(), opis: `Karta ${_stp.fmt.slice(0, 2)}, mjerilo 1:${_stpBroj(_stp.mjerilo)}` };
      const { c, bez } = await napravi(i === 0 ? 2800 : _stp.fmt.startsWith('A3') ? 4000 : 3000); if (bez) showToast('⚠ Dio podloge nije mogao u sliku');
      if (i === 0) { await kolegi(c, st); return; }
      const b = await jpg(c, .9), ime = st.naslov.replace(/[\\/:*?"<>|·.]+/g, ' ').trim().replace(/\s+/g, '_').slice(0, 60) + '_karta.jpg';
      if (i === 1) { await _izvozFajl(ime, b, 'image/jpeg', st.naslov); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ime; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); showToast('💾 Sačuvano: ' + ime);
    } catch (e) { showToast('⚠ Slika nije napravljena: ' + (e?.message || e)); }
    finally { radi = false; document.body.classList.remove('stp-slika'); }
  }
  root.StampaSlika = { napravi, posalji, poslana };
})(typeof window !== 'undefined' ? window : globalThis);
