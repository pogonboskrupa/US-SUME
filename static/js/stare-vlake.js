// Stare vlake odjela (v7.3.2): linije precrtane sa papira starog projekta stoje na karti kao podloga dok se snimaju
// nove. Nisu vlake projekta: ne šalju se, ne broje se i ne mogu se dodirnuti. Izgled je zato širok providan trag.
'use strict';
(function (root) {
  const BLIZU = 150, POKR = 15, KORAK = 10;   // metri: dokle se javlja udaljenost, kad je dio stare vlake već snimljen, uzorak
  let sloj = null, grupe = '', stan = null, put = [];
  const $ = id => document.getElementById(id), esc = s => _escHtml(String(s ?? ''));
  const ima = () => typeof RefKarta !== 'undefined' && typeof _aktivniProjektId !== 'undefined' && !!_aktivniProjektId;
  const karta = () => ima() ? RefKarta.zaProjekat() : null;
  const linije = k => (k?.crtano || []).filter(c => c.px?.length > 1).map(c => ({ nm: c.nm, pts: RefKarta.naKartu(k, c.px) }));
  const kx = la => 111320 * Math.cos(la * Math.PI / 180), KY = 111132;

  // Najbliža tačka na liniji: { m, x, y } gdje je x istok, a y sjever od tačke p, u metrima
  function najblize(p, L) {
    const X = kx(p[0]); let b = null;
    for (let i = 1; i < L.length; i++) {
      const ax = (L[i - 1][1] - p[1]) * X, ay = (L[i - 1][0] - p[0]) * KY, dx = (L[i][1] - p[1]) * X - ax, dy = (L[i][0] - p[0]) * KY - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), x = ax + t * dx, y = ay + t * dy, m = Math.hypot(x, y);
      if (!b || m < b.m) b = { m, x, y };
    }
    return b;
  }
  // Koliki dio stare vlake već ima novu uz sebe (0–1)
  function pokriveno(L, nove) {
    let n = 0, ok = 0;
    for (let i = 1; i < L.length; i++) {
      const d = Math.hypot((L[i][1] - L[i - 1][1]) * kx(L[i][0]), (L[i][0] - L[i - 1][0]) * KY), k = Math.max(1, Math.round(d / KORAK));
      for (let j = 0; j < k; j++) { const p = [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * (j + .5) / k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * (j + .5) / k]; n++; if (nove.some(v => blizu(v, p) && najblize(p, v.p)?.m <= POKR)) ok++; }
    }
    return n ? ok / n : 0;
  }
  const blizu = (v, p) => p[0] > v.o[0] - .0003 && p[0] < v.o[1] + .0003 && p[1] > v.o[2] - .0004 && p[1] < v.o[3] + .0004;
  function nove() {
    const r = [...vlake.filter(v => v.projektId === _aktivniProjektId && !v._deleted), ...Object.values(kolegeVlakeMap || {}).filter(v => v.projektId === _aktivniProjektId)];
    return r.filter(v => v.pts?.length > 1).map(v => { const p = v.pts.map(q => [q.la, q.lo]), a = p.map(q => q[0]), o = p.map(q => q[1]); return { p, o: [Math.min(...a), Math.max(...a), Math.min(...o), Math.max(...o)] }; });
  }
  function stanje() {
    const k = karta(); if (!k) { stan = { k: null, l: [] }; return stan; }
    const n = nove(), l = linije(k); l.forEach(x => { x.u = pokriveno(x.pts, n); });
    return stan = { k, l, gotovo: l.filter(x => x.u >= .7).length };
  }

  // Podloga na karti: svijetli rub pa providna traka, šira od nove vlake da se preko nje vidi
  function nacrtaj() {
    const { k, l } = stan || stanje(), da = k && k.stare !== false && l.length && RefKarta.mod() !== 'vlake' && RefKarta.mod() !== 'prst';
    const pot = da ? JSON.stringify([k.id, l.map(x => [x.nm, x.u >= .7, x.pts[0], x.pts.length, x.pts.at(-1)])]) : '';
    if (pot === grupe) return; grupe = pot;
    if (sloj) { map.removeLayer(sloj); sloj = null; } if (!da) return;
    if (!map.getPane('stareVlake')) Object.assign(map.createPane('stareVlake').style, { zIndex: 396, pointerEvents: 'none' });
    const r = _zivaRenderer('stareVlake'); sloj = L.layerGroup();
    for (const x of l) {
      const g = x.u >= .7, z = { pane: 'stareVlake', renderer: r, interactive: false, lineCap: 'round', lineJoin: 'round' };
      L.polyline(x.pts, { ...z, color: '#fff', weight: 12, opacity: g ? .25 : .5 }).addTo(sloj);
      L.polyline(x.pts, { ...z, color: '#0e7490', weight: 8, opacity: g ? .25 : .6 }).addTo(sloj);
      const s = x.pts[Math.floor(x.pts.length / 2)];
      L.marker(s, { pane: 'stareVlake', interactive: false, keyboard: false, icon: L.divIcon({ className: 'stv-oz' + (g ? ' g' : ''), html: '<span>stara ' + esc(x.nm) + '</span>', iconSize: [0, 0] }) }).addTo(sloj);
    }
    sloj.addTo(map);
  }

  // ── Dok se snima: najbliža stara vlaka i na kojoj je strani ──
  const STR = ['S', 'SI', 'I', 'JI', 'J', 'JZ', 'Z', 'SZ'];
  function opis(p, ac) {
    let b = null; for (const x of stan?.l || []) { const n = najblize(p, x.pts); if (n && (!b || n.m < b.m)) b = { ...n, nm: x.nm }; }
    if (!b || b.m > BLIZU) return null;
    if (b.m <= Math.max(6, Math.min(12, ac || 0))) return { na: true, t: 'Na staroj ' + b.nm };
    const m = Math.round(b.m) + ' m', a = put[0], z = put.at(-1), hx = a && (z[1] - a[1]) * kx(p[0]), hy = a && (z[0] - a[0]) * KY;
    if (a && Math.hypot(hx, hy) >= 6) {
      const u = Math.atan2(hy * b.x - hx * b.y, hx * b.x + hy * b.y) * 180 / Math.PI;   // + = desno od pravca hoda
      return { t: 'Stara ' + b.nm + ' · ' + m + ' ' + (Math.abs(u) < 35 ? 'pravo' : Math.abs(u) > 145 ? 'iza tebe' : u > 0 ? 'desno →' : '← lijevo') };
    }
    return { t: 'Stara ' + b.nm + ' · ' + m + ' ' + STR[Math.round(((Math.atan2(b.x, b.y) * 180 / Math.PI + 360) % 360) / 45) % 8] };
  }
  function poz() {
    const e = $('stara-info'), on = typeof recOn !== 'undefined' && recOn && !(typeof _vlSig !== 'undefined' && _vlSig) && typeof lastP !== 'undefined' && lastP;
    if (!on) { put = []; if (e) e.hidden = true; return; }
    if (!stan) stanje();
    const p = [lastP.la, lastP.lo], z = put.at(-1);
    if (!z || Math.hypot((p[1] - z[1]) * kx(p[0]), (p[0] - z[0]) * KY) > 3) { put.push(p); if (put.length > 4) put.shift(); }
    const o = stan.k && stan.k.stare !== false ? opis(p, lastP.ac) : null;
    if (!e) { if (!o) return; const d = document.createElement('div'); d.id = 'stara-info'; d.setAttribute('role', 'status'); map.getContainer().appendChild(d); return poz(); }
    e.hidden = !o; if (o) { if (e.textContent !== o.t) e.textContent = o.t; e.classList.toggle('na', !!o.na); }
  }

  // ── Kartica u tabu Vlake i u Projektu ──
  function html() {
    const { k, l, gotovo } = stan, id = k && "'" + k.id + "'", dug = (t, f, g) => `<button type="button"${g ? ' class="g"' : ''} onclick="${f}">${t}</button>`;
    if (!k) return `<div class="stv-t"><b>Stari projekat odjela</b><small>Slikaj papir jednom, pa stare vlake vidiš na karti dok snimaš nove.</small></div><div class="stv-r">${dug('Dodaj papir', 'openRefKartaPanel()', 1)}</div>`;
    if (!RefKarta.stoji(k)) return `<div class="stv-t"><b>Stari projekat odjela</b><small>Papir je učitan, ali još nije namješten na kartu.</small></div><div class="stv-r">${dug('Namjesti papir', `RefKarta.poravnaj(${id})`, 1)}</div>`;
    const pap = dug(k.vis ? 'Sakrij papir' : 'Papir na kartu', `StareVlake.papir()`);
    if (!l.length) return `<div class="stv-t"><b>Stari projekat odjela</b><small>Precrtaj stare vlake sa papira. Ostaju na karti kao podloga za snimanje.</small></div><div class="stv-r">${dug('Precrtaj vlake', 'StareVlake.precrtaj()', 1)}${pap}</div>`;
    return `<div class="stv-t"><b>Stare vlake</b><small>${l.length} sa papira${gotovo ? ' · snimljeno ' + gotovo : ''}</small><label class="vl-baf-sw"><input type="checkbox" ${k.stare !== false ? 'checked' : ''} aria-label="Prikaži stare vlake na karti" onchange="StareVlake.prikazi(this.checked)"><span></span></label></div><div class="stv-r">${dug('Precrtaj ili dodaj', `RefKarta.vlake(${id})`)}${pap}</div>`;
  }
  function kartica() {
    const da = ima() && !isReadOnly(); if (!stan) stanje();
    for (const id of ['stv-vlake', 'stv-proj']) { const e = $(id); if (!e) continue; const h = da ? html() : ''; if (e._h !== h) { e._h = h; e.innerHTML = h; } }
  }
  let ceka = 0;
  // Dok se snima računa se rijetko: vlaka raste na svaki korak, a stare se ne mijenjaju.
  function osvjezi() {
    if (ceka) return; ceka = setTimeout(() => { ceka = 0; try { stanje(); nacrtaj(); kartica(); poz(); } catch (e) { console.warn('Stare vlake:', e); } }, typeof recOn !== 'undefined' && recOn ? 8000 : 250);
  }
  function odmah() { clearTimeout(ceka); ceka = 0; stanje(); nacrtaj(); kartica(); poz(); }
  function prikazi(on) { const k = karta(); if (!k) return; k.stare = !!on; RefKarta.zapisi(k); odmah(); }
  async function papir() { const k = karta(); if (!k) return; await RefKarta.vidi(k.id, !k.vis); odmah(); if (k.vis) switchTab('karta'); }
  async function precrtaj() { const k = karta(); if (!k) return; await RefKarta.vlake(k.id); if (RefKarta.mod() === 'vlake') RefKarta.prstom(true); }

  root.StareVlake = { osvjezi, odmah, poz, prikazi, papir, precrtaj, najblize, pokriveno, stanje: () => stan };
})(typeof window !== 'undefined' ? window : globalThis);
