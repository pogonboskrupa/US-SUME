// Izvještaj odjela: vlake unutar granice (dužina, m/ha, pokrivenost) i PDF sa kartama.
// Granica, DEM rezultat i smjer vožnje dolaze iz DepartmentReport.
(function (root) {
  'use strict';
  const M_LAT = 110540, br = (n, d = 1) => Number.isFinite(n) ? n.toFixed(d).replace('.', ',') : '—';

  // Čista računica u metrima. vlake: [{nm, kr, pts:[{la,lo}]}]; pojas = metara po strani.
  function mreza({ geometry, vlake, pojas = 40 }) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates, prst = polys.flat();
    let s = 90, n = -90, w = 180, e = -180;
    for (const r of prst) for (const [lo, la] of r) { s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo); }
    const kx = 111320 * Math.cos((s + n) / 2 * Math.PI / 180), X = lo => (lo - w) * kx, Y = la => (la - s) * M_LAT, sir = X(e), vis = Y(n);
    const rub = [];
    for (const r of prst) for (let i = 0, k = r.length - 1; i < r.length; k = i++) rub.push([X(r[k][0]), Y(r[k][1]), X(r[i][0]), Y(r[i][1])]);
    const unutra = (x, y) => { let u = false; for (const [ax, ay, bx, by] of rub) if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) u = !u; return u; };
    const kor = new Map(), out = [];
    for (const v of vlake) {
      let m = 0; const p = v.pts;
      for (let i = 1; i < p.length; i++) {
        const ax = X(p[i - 1].lo), ay = Y(p[i - 1].la), bx = X(p[i].lo), by = Y(p[i].la), d = Math.hypot(bx - ax, by - ay);
        if (!(d > 0) || Math.max(ax, bx) < -pojas || Math.min(ax, bx) > sir + pojas || Math.max(ay, by) < -pojas || Math.min(ay, by) > vis + pojas) continue;
        const k = Math.max(1, Math.ceil(d / 5));
        for (let j = 0; j < k; j++) {
          const t = (j + .5) / k, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
          if (unutra(x, y)) m += d / k;
          const q = Math.floor(x / pojas) + ':' + Math.floor(y / pojas);
          if (!kor.has(q)) kor.set(q, []); kor.get(q).push(x, y);
        }
      }
      if (m >= 20) out.push({ v, m });
    }
    const kc = Math.max(5, Math.sqrt(sir * vis / 9000)), r2 = pojas * pojas; let sve = 0, pok = 0;
    const kol = Math.ceil(sir / kc), red = Math.ceil(vis / kc), c = new Uint8Array(kol * red);   // 1 = u odjelu, a dalje od pojasa
    for (let j = 0; j < red; j++) for (let i = 0; i < kol; i++) {
      const x = (i + .5) * kc, y = (j + .5) * kc;
      if (!unutra(x, y)) continue;
      sve++;
      const cx = Math.floor(x / pojas), cy = Math.floor(y / pojas); let ima = false;
      for (let a = -1; a <= 1 && !ima; a++) for (let b = -1; b <= 1 && !ima; b++) {
        const l = kor.get((cx + a) + ':' + (cy + b)); if (!l) continue;
        for (let z = 0; z < l.length; z += 2) if ((l[z] - x) ** 2 + (l[z + 1] - y) ** 2 <= r2) { ima = true; break; }
      }
      if (ima) pok++; else c[j * kol + i] = 1;
    }
    const ha = sve * kc * kc / 1e4, duz = out.reduce((a, o) => a + o.m, 0), krak = o => Number(o.v.kr) > 0 || /\./.test(String(o.v.nm || ''));
    return { vlake: out, krakova: out.filter(krak).length, glavnih: out.filter(o => !krak(o)).length, duzina: duz, ha, mHa: ha ? duz / ha : 0, pokriveno: sve ? pok / sve * 100 : 0, bezHa: (sve - pok) * kc * kc / 1e4, maska: { kol, red, c, s, w, n: s + red * kc / M_LAT, e: w + kol * kc / kx }, pojas, unutra: p => unutra(X(p.lo), Y(p.la)) };
  }

  // Sve vlake koje su sada u aplikaciji: moje, kolega u aktivnom projektu i odjeli prikazani iz nadzora.
  function skupi() {
    const out = [], ids = new Set(), kljuc = new Set();
    const dodaj = (v, id, ko) => {
      if (!v || v._deleted || !Array.isArray(v.pts) || v.pts.length < 2) return;
      const p = v.pts[0], k = v.nm + '|' + v.pts.length + '|' + Number(p.la).toFixed(5) + '|' + Number(p.lo).toFixed(5);
      if (id && ids.has(id) || kljuc.has(k)) return;
      if (id) ids.add(id); kljuc.add(k);
      out.push({ nm: v.nm || 'Vlaka', kr: v.kr, pts: v.pts, lager: v.lager, lagerPt: v.lagerPt || v.lager_pt || null, ko: ko || '' });
    };
    const ja = typeof getIme === 'function' ? getIme() : '';
    vlake.forEach(v => dodaj(v, v.sbId, v.projektantIme || ja));
    Object.entries(kolegeVlakeMap || {}).forEach(([k, v]) => dodaj({ ...v, nm: v.nm || k.split('::').slice(1).join('::') }, v.sbId, v.ime));
    if (typeof _pmKartaSet !== 'undefined') _pmKartaSet.forEach(e => e.rows.forEach(r => dodaj(r, r.id, r.projektant_ime)));
    return out;
  }

  // Nagib samo dijela vlake koji je u odjelu (isti nagibi kao na karti i u tabu Vlake).
  function nagib(v, unutra, limit) {
    if (!_vlNagib(v, calcL(v.pts))) return null;   // nema visina
    const gr = _smoothedGrades(v.pts); let m = 0, zb = 0, max = 0, preko = 0;
    for (let i = 0; i < gr.length; i++) {
      if (gr[i] < 0) continue;
      const a = v.pts[i], b = v.pts[i + 1], d = dst(a.la, a.lo, b.la, b.lo), k = Math.max(1, Math.ceil(d / 5)); let n = 0;
      for (let j = 0; j < k; j++) if (unutra({ la: a.la + (b.la - a.la) * (j + .5) / k, lo: a.lo + (b.lo - a.lo) * (j + .5) / k })) n++;
      if (!n) continue;
      const u = d * n / k; m += u; zb += gr[i] * u; max = Math.max(max, gr[i]); if (gr[i] >= limit) preko += u;
    }
    return m ? { avg: zb / m, max: Math.round(max), prekoM: preko, ukupnoM: m } : null;
  }

  let memo = {};
  function podaci(geometry) {
    const sve = skupi(), sig = sve.length + ':' + sve.reduce((a, v) => a + v.pts.length, 0) + ':' + bufRadius + ':' + _vlNagibLimit() + ':' + (typeof _vlDemVerzija !== 'undefined' ? _vlDemVerzija : 0);
    if (memo.g === geometry && memo.sig === sig) return memo.r;
    const r = mreza({ geometry, vlake: sve, pojas: bufRadius });
    let ng = 0, ngM = 0; r.max = 0; r.strmo = []; r.limit = _vlNagibLimit();
    for (const o of r.vlake) {
      o.ng = nagib(o.v, r.unutra, r.limit);
      if (!o.ng) continue;
      ng += o.ng.avg * o.ng.ukupnoM; ngM += o.ng.ukupnoM; r.max = Math.max(r.max, o.ng.max);
      if (o.ng.prekoM > 0) r.strmo.push(o);
    }
    r.nagib = ngM ? ng / ngM : null; r.strmoM = r.strmo.reduce((a, o) => a + o.ng.prekoM, 0);
    r.vlake.sort((a, b) => String(a.v.nm).localeCompare(String(b.v.nm), 'bs', { numeric: true }));
    memo = { g: geometry, sig, r };
    return r;
  }
  // Visine za vlake stižu malo poslije prvog računa: dopuni karticu, a PDF ih kratko sačeka.
  async function saNagibom(geometry, najviseMs) {
    const do_ = Date.now() + najviseMs; let r = podaci(geometry);
    while (r.vlake.some(o => !o.ng) && Date.now() < do_) { await new Promise(q => setTimeout(q, 250)); r = podaci(geometry); }
    return r;
  }
  function dopuni(geometry, jos) {
    if (dopuni.t || !podaci(geometry).vlake.some(o => !o.ng)) return;
    dopuni.t = true;
    saNagibom(geometry, 6000).then(() => { if (jos()) document.getElementById('dr-vlake').innerHTML = html(geometry); }).catch(() => {}).finally(() => { dopuni.t = false; });
  }
  const km = m => m >= 1000 ? br(m / 1000, 2) + ' km' : Math.round(m) + ' m';
  const brojTxt = r => r.glavnih + (r.glavnih % 10 === 1 && r.glavnih % 100 !== 11 ? ' vlaka' : [2, 3, 4].includes(r.glavnih % 10) && ![12, 13, 14].includes(r.glavnih % 100) ? ' vlake' : ' vlaka') + (r.krakova ? ' i ' + r.krakova + (r.krakova % 10 === 1 && r.krakova % 100 !== 11 ? ' krak' : ' krakova') : '');
  function opis(r) {
    return brojTxt(r) + '. Bez vlake u krugu ' + r.pojas + ' m ostaje ' + br(r.bezHa) + ' ha.' + (r.strmo.length ? ' Strmije od ' + r.limit + ' % je ' + km(r.strmoM) + ' vlaka' + ' (' + r.strmo.map(o => o.v.nm).slice(0, 6).join(', ') + (r.strmo.length > 6 ? '…' : '') + ').' : r.nagib === null ? '' : ' Nijedna vlaka ne prelazi ' + r.limit + ' %.');
  }
  function html(geometry) {
    let r; try { r = podaci(geometry); } catch (e) { return ''; }
    if (!r.vlake.length) return '<h3>Vlake u odjelu</h3><p class="dr-vl-nema">Nema vlaka unutar granice. Računaju se one koje su učitane u aplikaciju: tvoje i vlake aktivnog projekta.</p>';
    return '<h3>Vlake u odjelu</h3><div class="dr-metrics"><div><small>Mreža</small><b>' + km(r.duzina) + '</b></div><div><small>Gustoća</small><b>' + Math.round(r.mHa) + ' m/ha</b></div><div><small>Do ' + r.pojas + ' m od vlake</small><b>' + Math.round(r.pokriveno) + ' %</b></div></div><p class="dr-vl-opis">' + _escHtml(opis(r)) + '</p>';
  }
  function tekst(geometry) {
    let r; try { r = podaci(geometry); } catch (e) { return ''; }
    return r.vlake.length ? 'Vlake: ' + km(r.duzina) + ', ' + Math.round(r.mHa) + ' m/ha, do ' + r.pojas + ' m od vlake ' + Math.round(r.pokriveno) + '% površine. ' + opis(r) : '';
  }

  // ── Karta za PDF: razredi, granica, put i vlake, bez podloge pa radi i bez interneta ──
  function karta(mode, d) {
    const { geometry, result: r, route, vl } = d, polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    const z = r.z, P = (la, lo) => L.CRS.EPSG3857.latLngToPoint(L.latLng(la, lo), z), b = L.geoJSON(geometry).getBounds();
    const nw = P(b.getNorth(), b.getWest()), se = P(b.getSouth(), b.getEast()), W = 1240, rub = 60, bw = se.x - nw.x, bh = se.y - nw.y;
    const k = Math.min((W - 2 * rub) / bw, 1040 / bh), H = Math.round(bh * k + 2 * rub + 46), ox = (W - bw * k) / 2 - nw.x * k, oy = rub - nw.y * k;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), q = (la, lo) => { const p = P(la, lo); return [p.x * k + ox, p.y * k + oy]; };
    const putanja = l => { c.beginPath(); l.forEach((p, i) => { const [x, y] = q(p[0], p[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); };
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    const obris = () => { c.beginPath(); for (const po of polys) for (const ring of po) { ring.forEach((p, i) => { const [x, y] = q(p[1], p[0]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); } };
    const slika = (cols, rows, boja) => {
      const m = document.createElement('canvas'); m.width = cols; m.height = rows; const mc = m.getContext('2d'), im = mc.createImageData(cols, rows);
      for (let i = 0; i < cols * rows; i++) { const h = boja(i); if (!h) continue; im.data.set([parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255], i * 4); }
      mc.putImageData(im, 0, 0); return m;
    };
    c.save(); obris(); c.clip('evenodd'); c.globalAlpha = .82; c.imageSmoothingEnabled = false;
    if (mode === 'route') {
      const g = route.grid, m = slika(g.cols, g.rows, i => { const y = Math.floor(i / g.cols); return d.rc[g.cls[(g.rows - 1 - y) * g.cols + i % g.cols]]; });
      const a = q(g.maxLat, g.minLng), e = q(g.minLat, g.maxLng); c.drawImage(m, a[0], a[1], e[0] - a[0], e[1] - a[1]);
    } else {
      const val = mode === 'aspect' ? r.aspects : r.classes, boje = (mode === 'aspect' ? r.stats.aspect : r.stats.slope).map(x => x.color);
      c.drawImage(slika(r.width, r.height, i => val[i] < 0 ? null : boje[val[i]]), r.x0 * k + ox, r.y0 * k + oy, r.width * k, r.height * k);
    }
    c.restore();
    c.save(); c.beginPath(); c.rect(0, 0, W, H - 46); c.clip();
    if (mode === 'route') for (const [st, lw] of [['#fff', 11], ['#5f3dc4', 6]]) { c.strokeStyle = st; c.lineWidth = lw; for (const l of route.linije || []) { putanja(l); c.stroke(); } }
    for (const [st, lw] of [['#fff', 10], ['#111827', 4.5]]) { c.strokeStyle = st; c.lineWidth = lw; for (const o of vl.vlake) { putanja(o.v.pts.map(p => [p.la, p.lo])); c.stroke(); } }
    c.restore();
    obris(); c.strokeStyle = '#fff'; c.lineWidth = 12; c.stroke(); obris(); c.strokeStyle = '#0b7d73'; c.lineWidth = 6; c.stroke();
    c.font = '700 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const zauzeto = [];
    for (const o of vl.vlake) {
      const p = o.v.pts[Math.floor(o.v.pts.length * .55)], [x, y] = q(p.la, p.lo), w = c.measureText(o.v.nm).width + 8;
      if (x < w || x > W - w || y < 20 || y > H - 60 || zauzeto.some(a => Math.abs(a[0] - x) < (a[2] + w) / 2 && Math.abs(a[1] - y) < 38)) continue;
      zauzeto.push([x, y, w]); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeText(o.v.nm, x, y); c.fillStyle = '#111827'; c.fillText(o.v.nm, x, y);
    }
    // sjever i mjerilo
    c.fillStyle = '#111827'; c.beginPath(); c.moveTo(W - 34, 14); c.lineTo(W - 22, 48); c.lineTo(W - 34, 40); c.lineTo(W - 46, 48); c.fill(); c.font = '700 28px Arial'; c.fillText('S', W - 34, 64);
    const mpp = 156543.03392 * Math.cos(b.getCenter().lat * Math.PI / 180) / 2 ** z / k, m = [50, 100, 200, 250, 500, 1000, 2000].filter(x => x / mpp <= W * .35).pop() || 50, dl = m / mpp;
    c.fillRect(20, H - 18, dl, 6); c.fillRect(20, H - 26, 3, 14); c.fillRect(20 + dl - 3, H - 26, 3, 14); c.textAlign = 'left'; c.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 30 + dl, H - 16);
    return cv.toDataURL('image/png');
  }

  async function otvori({ state, result, route, rc, summary }) {
    await saNagibom(state.geometry, 3000);
    const s = result.stats, g = state.geometry, e = _escHtml, vl = podaci(g), d = { geometry: g, result, route, rc, vl };
    const info = (l, v) => '<div><div class="il">' + l + '</div><div class="iv">' + v + '</div></div>';
    const tab = (gl, rows) => '<table><thead><tr><th>' + gl + '</th><th class="r">Udio</th><th class="r">Površina</th></tr></thead><tbody>' + rows.map(r => '<tr><td><i class="bo" style="background:' + r.color + '"></i>' + e(r.name) + '</td><td class="r">' + br(r.percent) + ' %</td><td class="r">' + br(r.ha, 2) + ' ha</td></tr>').join('') + '</tbody></table>';
    const dio = (n, mode, desno) => '<section class="dio"><h2>' + n + '</h2><div class="par"><img alt="' + n + '" src="' + karta(mode, d) + '"><div>' + desno + '</div></div></section>';
    const naziv = state.name || 'odjel bez naziva', dom = s.aspect.reduce((a, b) => b.percent > a.percent ? b : a), sumarija = !sbProfile?.is_admin && sbProfile?.sumarija !== 'ŠPD US ŠUME' ? sbProfile?.sumarija : '';
    const doc = '<!DOCTYPE html><html lang="bs"><head><meta charset="UTF-8"><title>Izvještaj odjela — ' + e(naziv) + '</title><style>\n*{margin:0;padding:0;box-sizing:border-box}\nbody{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#111;background:#fff;padding:12mm 14mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}\nh1{font-size:15pt}.sub{font-size:9pt;color:#555;margin:2px 0 10px}\nh2{font-size:11.5pt;margin:11px 0 6px;padding-bottom:3px;border-bottom:2px solid #0b7d73;color:#0b5f58}\n.info{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 20px;background:#f3f7f6;border-radius:6px;padding:9px 12px}\n.il{font-size:8.5pt;color:#555}.iv{font-weight:bold;font-size:11pt}\n.saz{margin:9px 0;line-height:1.5}\n.dio{break-inside:avoid}.par{display:grid;grid-template-columns:56% 1fr;gap:14px;align-items:start}.par img{width:100%;max-height:80mm;object-fit:contain;border:1px solid #d1d5db}\ntable{width:100%;border-collapse:collapse;font-size:9.5pt}th{background:#0b5f58;color:#fff;padding:4px 7px;text-align:left}td{padding:3.5px 7px;border-bottom:1px solid #e5e7eb}.r{text-align:right}tr{break-inside:avoid}\n.bo{display:inline-block;width:11px;height:11px;margin-right:6px;border-radius:2px;vertical-align:-1px}\n.nap{font-size:8.5pt;color:#555;line-height:1.45;margin-top:7px}\n@media screen and (max-width:700px){.par{grid-template-columns:1fr}.info{grid-template-columns:1fr 1fr!important}}\n@media print{body{padding:0}}\n</style></head><body>'
      + '<h1>Izvještaj odjela — ' + e(naziv) + '</h1><div class="sub">ŠPD Unsko-sanske šume' + (sumarija ? ' · Šumarija ' + e(sumarija) : '') + ' · ' + _fmtDateTime(new Date().toISOString()) + '</div>'
      + '<div class="info">' + info('Površina', br(s.areaHa, 2) + ' ha') + info('Nadmorska visina', Math.round(s.min) + '–' + Math.round(s.max) + ' m') + info('Visinska razlika', Math.round(s.max - s.min) + ' m') + info('Prosječan nagib', br(s.slopeMean) + ' %') + info('Najveći nagib', br(s.slopeMax) + ' %') + info('Pretežna strana', dom.percent > 0 ? e(dom.name) + ' (' + Math.round(dom.percent) + ' %)' : 'ravno') + '</div>'
      + '<p class="saz">' + e(summary) + '</p>'
      + dio('Nagib terena', 'slope', tab('Nagib', s.slope))
      + dio('Ekspozicija', 'aspect', tab('Strana', s.aspect) + '<p class="nap">Ravno / bez ekspozicije: ' + br(s.flat) + ' %</p>')
      + (route ? dio('Smjer vožnje', 'route', tab('Izvlačenje', [{ name: 'Uspon (uz stranu)', color: rc[1], ...route.uspon }, { name: 'Pad (niz stranu)', color: rc[2], ...route.pad }]) + '<p class="nap">Ljubičasto je kamionski put. Prosječna udaljenost do puta ' + Math.round(route.prosjekUdaljenost) + ' m; dalje od ' + route.daleko + ' m je ' + Math.round(route.dalekoPercent) + ' % površine. Računa se zračno do najbližeg dijela puta.</p>') : '')
      + (vl.vlake.length ? '<section><h2>Vlake u odjelu</h2><div class="info">' + info('Mreža', km(vl.duzina)) + info('Gustoća', Math.round(vl.mHa) + ' m/ha') + info('Do ' + vl.pojas + ' m od vlake', Math.round(vl.pokriveno) + ' %') + '</div><p class="saz">' + e(opis(vl)) + '</p><table><thead><tr><th>Vlaka</th><th class="r">U odjelu</th><th class="r">Prosj. nagib</th><th class="r">Najveći</th><th>Lager</th><th>Projektant</th></tr></thead><tbody>' + vl.vlake.map(o => '<tr><td>' + e(String(o.v.nm)) + '</td><td class="r">' + km(o.m) + '</td><td class="r">' + (o.ng ? br(o.ng.avg) + ' %' : '—') + '</td><td class="r">' + (o.ng ? br(o.ng.max, 0) + ' %' : '—') + '</td><td>' + e(_lagTxt(o.v) || '—') + '</td><td>' + e(o.v.ko || '—') + '</td></tr>').join('') + '</tbody></table></section>' : '')
      + '<p class="nap">Teren je procjena iz digitalnog modela visina (oko 30 m), ne mjerenje na terenu; kratke strmine se ne vide. Izračunato ' + _fmtDateTime(new Date(state.calculatedAt || Date.now()).toISOString()) + '.</p></body></html>';
    _openOrDownloadReport(doc, 'Izvjestaj_odjela_' + naziv);
  }

  root.IzvjestajOdjela = { mreza, podaci, html, dopuni, tekst, karta, otvori };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.IzvjestajOdjela;
})(typeof window !== 'undefined' ? window : globalThis);
