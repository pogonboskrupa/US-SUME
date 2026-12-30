// Štampa: nazivi vlaka i krakova, lageri i istaknuta granica odjela (v6.8.5).
// Oznake sa karte su bijele sa crnom sjenom i svaka se slaže za sebe, pa se na papiru preklapaju. Ovdje se
// raspoređuju ZAJEDNO, za veličinu papira: prvo simboli lagera, pa brojevi vlaka, brojevi lagera, pa krakovi.
// Broj se pomjera duž svoje linije dok ne nađe slobodno mjesto; crta se kao vektor, pa je oštar i u PDF-u.
'use strict';
(function (root) {
  const BOJA = '#b3006b';   // te boje nema na topo karti (plavo, narandžasto, smeđe, crno, crveno su zauzeti)
  const NS = 'http://www.w3.org/2000/svg', FONT = 'Arial,Roboto,sans-serif';
  const VEL = { vlaka: 11, lager: 9.5, krak: 9, krakMali: 8 };
  let sloj = null, stanje = { vlaka: 0, krak: 0, lager: 0, bezMjesta: [] }, mjerac = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r1 = n => Math.round(n * 10) / 10;
  function sirina(t, vel) {
    try { mjerac = mjerac || document.createElement('canvas').getContext('2d'); mjerac.font = '800 ' + vel + 'px ' + FONT; return mjerac.measureText(t).width; } catch (e) { return t.length * vel * .6; }
  }

  // ── Raspored (čista geometrija, u px papira) ───────────────────────────────
  // linije: [{id, naziv, krak, pts:[[x,y]], rucno:{x,y,ugao}?}], lageri: [{x,y,naziv}], okvir: {w,h}, sir: (tekst,vel)=>px
  function rasporedi(linije, lageri, okvir, sir, zauz) {
    const zauzeto = [], out = { oznake: [], lageri: [], bezMjesta: [] }, C = 24, mreza = new Map();
    const kljuc = (x, y) => Math.floor(x / C) + ':' + Math.floor(y / C);
    linije.forEach((l, id) => {   // tačke linija na 4 px: oznaka ne smije leći preko tuđe vlake
      for (let i = 1; i < l.pts.length; i++) {
        const a = l.pts[i - 1], b = l.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
        for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n, q = kljuc(x, y); if (!mreza.has(q)) mreza.set(q, []); mreza.get(q).push([x, y, id]); }
      }
    });
    const okv = (x, y, w, h, ug) => ({ x, y, hw: w / 2, hh: h / 2, c: Math.cos(ug), s: Math.sin(ug) });
    const dodir = (a, b, r) => {
      const dx = b.x - a.x, dy = b.y - a.y; if (Math.hypot(dx, dy) > Math.hypot(a.hw, a.hh) + Math.hypot(b.hw, b.hh) + r) return false;
      for (const [ux, uy] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) {
        const p = o => o.hw * Math.abs(ux * o.c + uy * o.s) + o.hh * Math.abs(-ux * o.s + uy * o.c);
        if (Math.abs(dx * ux + dy * uy) > p(a) + p(b) + r) return false;
      }
      return true;
    };
    for (const z of zauz || []) zauzeto.push(okv(z.x, z.y, z.w, z.h, 0));   // brojevi grupa stabala
    const slobodno = (o, r = 1.5) => !zauzeto.some(z => dodir(o, z, r));
    const uListu = o => { const R = Math.hypot(o.hw, o.hh); return o.x > R && o.y > R && o.x < okvir.w - R && o.y < okvir.h - R; };
    const prekoLinija = (o, svoja) => {
      const R = Math.hypot(o.hw, o.hh); let n = 0;
      for (let gx = Math.floor((o.x - R) / C); gx <= Math.floor((o.x + R) / C); gx++) for (let gy = Math.floor((o.y - R) / C); gy <= Math.floor((o.y + R) / C); gy++)
        for (const [x, y, id] of mreza.get(gx + ':' + gy) || []) { const dx = x - o.x, dy = y - o.y; if (Math.abs(dx * o.c + dy * o.s) < o.hw && Math.abs(-dx * o.s + dy * o.c) < o.hh) n += id === svoja ? 1 : 1.6; }
      return n;
    };

    // Lageri na istom mjestu (isti plac) dijele jedan simbol: "L1 · L20".
    const grupe = [];
    for (const l of lageri) { const g = grupe.find(g => Math.hypot(g.x - l.x, g.y - l.y) < 9); if (g) g.nazivi.push(l.naziv); else grupe.push({ x: l.x, y: l.y, nazivi: [l.naziv] }); }
    const naListu = grupe.filter(g => g.x > 0 && g.y > 0 && g.x < okvir.w && g.y < okvir.h);
    for (const g of naListu) zauzeto.push(okv(g.x, g.y, 19, 10, 0));

    const mjera = (l, vel) => [sir(l.naziv, vel) + (l.krak ? 2 : 6), vel + (l.krak ? 0 : 3)];
    function naziv(l, id, komad, od, mali) {
      const vel = mali ? VEL.krakMali : l.krak ? VEL.krak : VEL.vlaka, [w, h] = mjera(l, vel), S = [0];
      for (let i = 1; i < l.pts.length; i++) S.push(S[i - 1] + Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]));
      const T = S[S.length - 1]; if (!(T > 4)) return false;
      const na = s => { s = Math.max(0, Math.min(T, s)); let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = S[i] > S[i - 1] ? (s - S[i - 1]) / (S[i] - S[i - 1]) : 0, a = l.pts[i - 1], b = l.pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
      let naj = null;
      const sred = T * (komad + .5) / od, raspon = T / od / 2;
      for (let k = 0; k <= 14; k++) for (const zn of k ? [1, -1] : [1]) {
        const s = sred + zn * raspon * k / 14.5, a = na(s - w / 2), b = na(s + w / 2), m = na(s);
        let ug = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ug > Math.PI / 2) ug -= Math.PI; if (ug <= -Math.PI / 2) ug += Math.PI;
        const krivo = Math.hypot((a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1]);
        for (const str of [-1, 1]) for (const d of [0, 5, 11]) {
          const od_ = str * (h / 2 + 3.5 + krivo * .7 + d), o = okv(m[0] - Math.sin(ug) * od_, m[1] + Math.cos(ug) * od_, w, h, ug);
          const c0 = krivo * 1.2 + k * 1.1 + d * .8 + (str > 0 ? 1 : 0); if (naj && c0 >= naj.c || !uListu(o) || !slobodno(o)) continue;
          const c = c0 + prekoLinija(o, id) * 6;
          if (!naj || c < naj.c) naj = { c, o };
        }
      }
      // Kratak krak u gužvi: broj iza njegovog kraja, vodoravno.
      if (l.krak && (!naj || naj.c > 45)) {
        const z = l.pts[l.pts.length - 1], p = na(T - 8), dx = z[0] - p[0], dy = z[1] - p[1], q = Math.hypot(dx, dy) || 1;
        for (const t of [5, 10, 16]) { const o = okv(z[0] + dx / q * (t + w / 2 * Math.abs(dx / q)), z[1] + dy / q * (t + h / 2), w, h, 0); if (!uListu(o) || !slobodno(o)) continue; const c = prekoLinija(o, id) * 6 + 8 + t; if (!naj || c < naj.c) naj = { c, o }; }
      }
      if (!naj) return false;
      zauzeto.push(naj.o); out.oznake.push({ naziv: l.naziv, krak: !!l.krak, vel, w, h, x: naj.o.x, y: naj.o.y, ugao: Math.atan2(naj.o.s, naj.o.c) }); return true;
    }
    const duz = l => l.pts.reduce((a, p, i) => i ? a + Math.hypot(p[0] - l.pts[i - 1][0], p[1] - l.pts[i - 1][1]) : 0, 0);
    const vidi = l => l.pts.some(p => p[0] > 0 && p[1] > 0 && p[0] < okvir.w && p[1] < okvir.h);
    const red = linije.map((l, id) => ({ l, id, d: duz(l) })).filter(x => x.l.naziv && x.l.pts.length > 1 && vidi(x.l));
    // Broj koji je korisnik sam postavio ostaje gdje jeste.
    for (const x of red) for (const m of x.l.rucno || []) {
      const vel = x.l.krak ? VEL.krak : VEL.vlaka, [w, h] = mjera(x.l, vel), u = m.ugao * Math.PI / 180, o = okv(m.x + Math.sin(u) * 9, m.y - Math.cos(u) * 9, w, h, u);
      zauzeto.push(o); out.oznake.push({ naziv: x.l.naziv, krak: !!x.l.krak, vel, w, h, x: o.x, y: o.y, ugao: u }); x.ima = x.ima || !m.dodatna;
    }
    const kraci = red.filter(x => x.l.krak).sort((a, b) => a.d - b.d), glavne = red.filter(x => !x.l.krak).sort((a, b) => a.d - b.d);   // kratka linija ima manje izbora, pa bira prva
    for (const x of glavne) if (!x.ima && !naziv(x.l, x.id, 0, 1)) out.bezMjesta.push(x.l.naziv);
    for (const g of naListu) {
      const t = g.nazivi.join(' · '), w = sir(t, VEL.lager) + 4, h = VEL.lager + 2; let naj = null;
      for (const R of [0, 6, 13, 21, 30]) for (let k = 0; k < 16; k++) {
        const u = k * Math.PI / 8, x = g.x + Math.cos(u) * (12 + w / 2 + R), y = g.y + Math.sin(u) * (8 + h / 2 + R), o = okv(x, y, w, h, 0);
        if (!uListu(o) || !slobodno(o, 1)) continue;
        const c = prekoLinija(o, -1) * 4 + R * 1.3 + (k % 8 ? k % 4 ? 3 : 2 : 0); if (!naj || c < naj.c) naj = { c, o, R };
      }
      if (naj) zauzeto.push(naj.o); else out.bezMjesta.push(t);
      out.lageri.push({ x: g.x, y: g.y, naziv: t, tekst: naj ? { x: naj.o.x, y: naj.o.y, w, h, crta: naj.R > 6 } : null });
    }
    for (const x of kraci) if (!x.ima && !naziv(x.l, x.id, 0, 1) && !naziv(x.l, x.id, 0, 1, true)) out.bezMjesta.push(x.l.naziv);
    // Duga vlaka dobije još jedan broj, ali tek kad su svi drugi smješteni.
    for (const x of glavne) if (!x.ima && x.d > 330) { naziv(x.l, x.id, 0, 3); naziv(x.l, x.id, 2, 3); }
    return out;
  }

  // ── Podaci sa karte ────────────────────────────────────────────────────────
  function podaci() {
    const P = p => { const q = map.latLngToContainerPoint([p.la, p.lo]); return [q.x, q.y]; }, L_ = [], G = [], bezLagera = map.getContainer().classList.contains('lager-hidden');
    const lager = (v, tudja) => {
      if (bezLagera || typeof VlakaLager === 'undefined') return; const kr = Number(v.kr) > 0;
      if (v.lager && (!kr || v.naPutu || v.na_putu)) { const at = VlakaLager.positionFor(v, tudja), q = at && P(at); if (q) G.push({ x: q[0], y: q[1], naziv: String(v.lager).toUpperCase() }); }
      const l2 = !kr && typeof _lag2 === 'function' ? _lag2(v) : ''; if (l2) { const q = P(v.pts[v.pts.length - 1]); G.push({ x: q[0], y: q[1], naziv: l2.toUpperCase() }); }
    };
    const dodaj = (v, tudja) => {
      if (!v.pts || v.pts.length < 2) return; const rucno = [];
      if (!tudja) try { const o = _lblOvrGet(v); if (o) { const q = P(o); rucno.push({ x: q[0], y: q[1], ugao: o.rot || 0 }); } for (const e of _lblExtraGet(v)) { const q = P(e); rucno.push({ x: q[0], y: q[1], ugao: e.rot || 0, dodatna: true }); } } catch (e) {}
      L_.push({ naziv: String(v.nm || ''), krak: Number(v.kr) > 0 || String(v.nm).includes('.'), pts: v.pts.map(P), rucno }); lager(v, tudja);
    };
    try { for (const v of vlake) if (v.poly && map.hasLayer(v.poly)) dodaj(v, false); } catch (e) {}
    try { for (const v of Object.values(kolegeVlakeMap)) if (v.poly && map.hasLayer(v.poly)) dodaj(v, true); } catch (e) {}
    try { for (const [id, e] of _pmKartaSet) if (_pmKartaGrp.hasLayer(e.grp)) for (const r of e.rows || []) dodaj({ ...r, projektId: id, lagerPt: r.lager_pt || r.lagerPt || null }, true); } catch (e) {}
    return { L: L_, G };
  }
  // Dijelovi granice: odjel iz više odsjeka zna imati i više odvojenih obrisa.
  function granica(o) {
    const g = o.granica, d = g?.dijelovi || (g?.ring ? [g.ring] : []);
    return d.map(r => r.map(p => Array.isArray(p) ? { la: p[0], lo: p[1] } : { la: p.lat ?? p.la, lo: p.lng ?? p.lo })).filter(r => r.length > 2);
  }

  const LAGER = (x, y) => `<g transform="translate(${r1(x - 9)} ${r1(y - 4.5)})"><rect x="-1.4" y="-1.4" width="20.8" height="11.8" fill="#fff"/><rect width="18" height="9" fill="#fff" stroke="#000" stroke-width="1"/><path d="M0 0H18V9Z" fill="#000"/></g>`;
  function svgOznake(o, cb, boja) {
    const b = cb ? '#000' : boja || BOJA;
    return o.lageri.filter(l => l.tekst?.crta).map(l => `<path d="M${r1(l.x)} ${r1(l.y)}L${r1(l.tekst.x)} ${r1(l.tekst.y)}" stroke="#fff" stroke-width="3"/><path d="M${r1(l.x)} ${r1(l.y)}L${r1(l.tekst.x)} ${r1(l.tekst.y)}" stroke="#000" stroke-width=".9"/>`).join('')
      + o.lageri.map(l => LAGER(l.x, l.y)).join('')
      + o.oznake.map(t => `<g transform="translate(${r1(t.x)} ${r1(t.y)}) rotate(${r1(t.ugao * 180 / Math.PI)})">${t.krak || cb ? '' : `<rect x="${r1(-t.w / 2)}" y="${r1(-t.h / 2)}" width="${r1(t.w)}" height="${r1(t.h)}" rx="3" fill="#fff" stroke="${b}" stroke-width="1"/>`}<text class="so-${t.krak ? 'krak' : 'vlaka'}" y="${r1(t.vel * .36)}" font-size="${t.vel}" fill="${b}"${cb && t.krak ? ' font-weight="500"' : ''}${t.krak || cb ? ' stroke="#fff" stroke-width="3" paint-order="stroke" stroke-linejoin="round"' : ''}>${esc(t.naziv)}</text></g>`).join('')
      + o.lageri.filter(l => l.tekst).map(l => `<text class="so-lager" x="${r1(l.tekst.x)}" y="${r1(l.tekst.y + VEL.lager * .36)}" font-size="${VEL.lager}" fill="#000" stroke="#fff" stroke-width="3.2" paint-order="stroke" stroke-linejoin="round">${esc(l.naziv)}</text>`).join('');
  }
  // o: {cb, granica: {ring|dijelovi}}
  function crtaj(o) {
    skloni(); document.body.classList.add('stampa-ozn');
    if (!map.getPane('stampaOznake')) { map.createPane('stampaOznake').style.cssText += 'z-index:402;pointer-events:none';
      const cb = map.createPane('stampaGranicaCb'), vl = map.getPane('vlakeLines'); cb.style.cssText += 'z-index:400;pointer-events:none'; if (vl) vl.parentNode.insertBefore(cb, vl); }   // isti z kao vlake, a prije njih
    const v = map.getSize(), p0 = map.containerPointToLayerPoint([0, 0]), d = podaci(), okvir = { w: v.x, h: v.y };
    const svg = (pane, html) => { const e = document.createElementNS(NS, 'svg'); e.setAttribute('viewBox', `0 0 ${v.x} ${v.y}`); e.setAttribute('class', 'so-svg'); e.setAttribute('font-family', FONT); e.setAttribute('font-weight', '800'); e.setAttribute('text-anchor', 'middle'); e.style.cssText = `position:absolute;left:${p0.x}px;top:${p0.y}px;width:${v.x}px;height:${v.y}px;overflow:hidden`; e.innerHTML = html; map.getPane(pane).appendChild(e); return e; };
    const g = granica(o); sloj = [];
    if (g.length) {
      const put = g.map(d => 'M' + d.map(p => { const q = map.latLngToContainerPoint([p.la, p.lo]); return r1(q.x) + ' ' + r1(q.y); }).join('L') + 'Z').join('');
      // Granica odjela koji se štampa, po stilu iz editora linija; bez boje sve van odjela izblijedi. Sloj je iznad KML granica, ispod vlaka.
      const c = o.linija || { color: '#1d4ed8', weight: 3.2, dashArray: '13 6' };
      sloj.push(svg('stampaGranicaCb', `${o.cb ? `<path class="so-okolina" d="M0 0H${v.x}V${v.y}H0Z${put}" fill="#fff" fill-opacity=".45" fill-rule="evenodd"/>` : ''}<path d="${put}" fill="none" stroke="#fff" stroke-width="${c.weight + 2.4}" stroke-linejoin="round"/><path class="so-granica" d="${put}" fill="none" stroke="${c.color}" stroke-width="${c.weight}"${c.dashArray ? ` stroke-dasharray="${c.dashArray}"` : ''} stroke-linejoin="round"/>`));
    }
    const r = rasporedi(d.L, d.G, okvir, sirina, o.zauzeto); sloj.push(svg('stampaOznake', svgOznake(r, o.cb, o.boja)));
    stanje = { vlaka: r.oznake.filter(x => !x.krak).length, krak: r.oznake.filter(x => x.krak).length, lager: r.lageri.length, bezMjesta: r.bezMjesta, granica: g.length > 0 };
  }
  function skloni() { (sloj || []).forEach(e => e.remove()); sloj = null; if (typeof document !== 'undefined') document.body.classList.remove('stampa-ozn'); }
  root.StampaOznake = { BOJA, rasporedi, crtaj, skloni, stanje: () => stanje, lagerSvg: () => `<svg viewBox="-2 -2 22 13">${LAGER(9, 4.5)}</svg>` };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StampaOznake;
})(typeof window !== 'undefined' ? window : globalThis);
