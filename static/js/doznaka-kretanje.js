/* Doznaka → Više → „Predloži plan rada": kojim redom i kuda kroz odjel.
   Račun je u plan-kretanja.js (Worker); ovdje su visine, prikaz, napredak i čuvanje po odjelu. */
(function (root) {
'use strict';
const OKO = 'doznakaKretanje', $ = id => document.getElementById(id);
let ko = null, d = null, sloj = null, linije = null, oznake = null, radi = false, posao = 0, poruka = '', kart = false, crta = null, tmr = null, ceka = null, crtano = null, nap = { b: null, d: null, v: null };

const odjel = () => _dozOdjeli.find(o => o.id === _dozSelId);
const opseg = () => (typeof sbUser !== 'undefined' && sbUser?.id && odjel()) ? sbUser.id + ':' + odjel().id : null;
const kljuc = () => 'tvlake_doz_kretanje_v1_' + ko;
const granica = () => _dozGetBoundaryGeoJSON(odjel())?.geometry || null;
const potpisG = () => JSON.stringify(granica());
const cuvaj = () => { if (ko && d) _kmlcSave(kljuc(), d); };
const rijec = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const nPojas = n => n + ' ' + rijec(n, 'pojas', 'pojasa', 'pojaseva');
const par = () => d?.par || { sirina: Math.max(10, Math.min(40, _DOZ_BAND_OUTER_M || 20)), ljudi: 1, strmina: 75, okreni: false, medje: [] };

async function sync() {
  const s = opseg();
  if (s !== ko) {
    zatvoriKarticu(true); ocisti(); posao++; radi = false; ceka = null; ko = s; d = null; poruka = ''; crtajRad(); if (!s) return;
    const z = await _kmlcGet(kljuc()).catch(() => null); if (ko !== s) return;
    if (z && z.r && z.par && !d) d = z;
    osvjezi();
  }
  crtajRad();
}
// ── Napredak: pojas je urađen kad je bar 65 % njegove linije u snimljenim pojasevima, ili ga korisnik označi ──
function napredak() {
  if (!d?.r) return null;
  let b = []; try { b = _dozComputeBands(odjel()) || []; } catch (e) {}
  if (nap.b === b && nap.d === d && nap.g === JSON.stringify(d.rucno || {})) return nap.v;
  const kut = b.map(x => [turf.bbox(x.polygon), x.polygon]), got = {};
  for (const gr of d.r.prolazi) for (const p of gr) {
    const r = d.rucno?.[p.br]; if (r != null) { got[p.br] = !!r; continue; }
    if (!kut.length) continue;
    let n = 0, u = 0;
    for (const l of p.dij) for (let i = 1; i < l.length; i++) { const k = Math.max(1, Math.round(raz(l[i - 1], l[i]) / 25)); for (let t = 0; t < k; t++) { const f = (t + .5) / k, q = [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f]; n++; if (kut.some(([o, g]) => q[0] >= o[0] && q[0] <= o[2] && q[1] >= o[1] && q[1] <= o[3] && turf.booleanPointInPolygon(q, g))) u++; } }
    if (n && u / n >= .65) got[p.br] = true;
  }
  const sada = d.r.prolazi.findIndex(gr => gr.some(p => !got[p.br]));
  let br = 0; d.r.prolazi.forEach(gr => gr.forEach(p => { if (got[p.br]) br++; }));
  nap = { b, d, g: JSON.stringify(d.rucno || {}), v: { got, br, sada } };
  return nap.v;
}
const raz = (a, b) => dst(a[1], a[0], b[1], b[0]);
const STRANE = ['sjever', 'sjeveroistok', 'istok', 'jugoistok', 'jug', 'jugozapad', 'zapad', 'sjeverozapad'];
const smjer = p => { if (p.silaz) return 'niz stranu'; const a = p.dij[0][0], z = p.dij[p.dij.length - 1], b = z[z.length - 1]; if (p.krug || raz(a, b) < 30) return 'ukrug'; const k = Math.PI / 180, x = (b[0] - a[0]) * Math.cos(a[1] * k), y = b[1] - a[1]; return 'prema ' + ({ istok: 'istoku', zapad: 'zapadu', sjever: 'sjeveru', jug: 'jugu' }[STRANE[Math.round((Math.atan2(x, y) / k + 360) % 360 / 45) % 8]] || STRANE[Math.round((Math.atan2(x, y) / k + 360) % 360 / 45) % 8] + 'u'); };
const KRAJ = { put: 'puta', granica: 'granice', 'međa': 'međe', strmina: 'strmine', teren: 'vrha' };
const odDo = p => p.silaz ? 'od puta, uz bočnu granicu' : p.krug ? 'kružni pojas' : 'od ' + KRAJ[p.a] + ' do ' + KRAJ[p.b];
const naziv = gr => gr.length > 1 ? 'Pojasevi ' + gr[0].br + '–' + gr[gr.length - 1].br : 'Pojas ' + gr[0].br;
// Ko šta radi u prolazu: svako uzima svoj pojas, a ko je bio najviše vraća se po njemu (P1 počinje najniže).
const vodilja = i => d.par.ljudi > 1 ? d.r.vodilje?.[i] : null;
const ekipaTxt = (gr, i, n) => { if (!(d.par.ljudi > 1) || !gr[0].tko) return ''; const v = vodilja(i); return [v ? 'P' + v.tko + ' se vraća po svom ' + v.br : '', ...gr.filter(p => !n.got[p.br]).map(p => 'P' + p.tko + ' → ' + p.br)].filter(Boolean).join(' · '); };
// Norma po projektantu i danu prema srednjem prečniku sastojine (cm → ha).
const NORMA = { 20: 1.5, 30: 2, 40: 2.5, 50: 3, 60: 3.5 }, precnik = () => NORMA[d?.precnik] ? d.precnik : 40, ucinak = () => NORMA[precnik()];
const br2 = v => String(v).replace('.', ',');
const nDana = n => n + ' ' + rijec(n, 'radni dan', 'radna dana', 'radnih dana');
// Neurađeni prolazi raspoređeni po danima: prolaz pripada danu u kojem mu pada sredina površine.
function dani(n) {
  const poDanu = ucinak() * (d.par.ljudi || 1), dan = new Map(), ha = []; let zbir = 0;
  d.r.prolazi.forEach((gr, i) => {
    const a = gr.reduce((s, p) => s + (n.got[p.br] ? 0 : p.m), 0) * d.r.sirina / 1e4; if (!a) return;
    const k = Math.floor((zbir + a / 2) / poDanu); zbir += a;
    if (!ha[k]) ha[k] = { ha: 0, od: null, do: null };
    const x = ha[k], sl = gr.filter(p => !n.got[p.br]); x.ha += a; if (x.od == null) x.od = sl[0].br; x.do = sl[sl.length - 1].br; dan.set(i, k);
  });
  const red = ha.filter(Boolean); ha.forEach((x, k) => { if (x) x.br = red.indexOf(x) + 1; });
  return { dan, ha, red, n: red.length, ukupno: zbir };
}
function precnikIzbor(v) { if (!d || !NORMA[v]) return; d.precnik = v; cuvaj(); osvjezi(); crtajRad(); crtajKarticu(); }
// Svaki dan svoja boja, ista na karti, u spisku i u poslanom KML-u; urađeni pojasevi su sivi.
const BOJE = ['#1d4ed8', '#c2410c', '#15803d', '#7e22ce', '#be123c', '#0f766e', '#a16207'];
const bojaDana = (D, i) => D.dan.has(i) ? BOJE[(D.ha[D.dan.get(i)].br - 1) % BOJE.length] : BOJE[0];

// ── Kartica u tabu Više ──
function crtajRad() {
  const el = $('doz-kretanje'); if (!el) return;
  const o = odjel(); if (!o) { el.innerHTML = ''; return; }
  const g = granica(), n = napredak(), otv = el.querySelector('details')?.open;
  if (!n) {
    el.innerHTML = `<button type="button" class="pkr-novi" onclick="DoznakaKretanje.predlozi()" ${radi ? 'disabled' : ''}><svg class="ic" aria-hidden="true"><use href="#ic-potez"/></svg><span><b>${radi ? 'Računam plan…' : 'Predloži plan rada'}</b><small>${_escHtml(poruka || (g ? 'Od najniže granice, po izohipsama, pojas po pojas' : 'Prvo odredi granicu odjela'))}</small></span></button>`;
    return;
  }
  const uk = d.r.brPojaseva, gr = d.r.prolazi[n.sada], star = d.g !== potpisG(), D = dani(n), prvi = D.red[0];
  const ime = gr ? naziv(gr) : 'Svi pojasevi su urađeni', dg = (r, i, t, k) => `<button type="button" class="${k || ''}" onclick="DoznakaKretanje.${r}()"><svg class="ic" aria-hidden="true"><use href="#${i}"/></svg> ${t}</button>`;
  el.innerHTML = `<div class="pkr"><div class="pkr-t"><b>Plan rada</b><span>${n.br} od ${nPojas(uk)}</span></div>
    <div class="pkr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${uk}" aria-valuenow="${n.br}"><i style="width:${Math.round(n.br / uk * 100)}%"></i></div>
    <div class="pkr-s"><b>${gr ? 'Sljedeće: ' : ''}${ime}</b><small>${star ? 'Granica odjela je promijenjena. Dodirni Izmijeni za nov plan.' : gr ? smjer(gr[0]) + ' · ' + fmtL(gr.reduce((s, p) => Math.max(s, p.m), 0)) + ' · ' + odDo(gr[0]) : 'Provjeri na karti da nije ostalo rupa.'}</small></div>
    ${gr && !star && ekipaTxt(gr, n.sada, n) ? `<div class="pkr-tko">${ekipaTxt(gr, n.sada, n)}</div>` : ''}
    ${d.r.putKroz && !star ? '<div class="pkr-v">Put dijeli odjel: svaka strana se radi posebno.</div>' : ''}
    ${d.r.silaz === 'nema-puta' && !star ? '<div class="pkr-v">Nema učitanog KML puta, pa plan ne računa silazak od puta.</div>' : ''}
    ${prvi && !star ? `<div class="pkr-dan" style="--d:${BOJE[0]}"><b>Danas do pojasa ${prvi.do}</b><span>${br2(prvi.ha.toFixed(1))} ha · s današnjim ${nDana(D.n)}</span></div>` : ''}
    <div class="pkr-u" role="radiogroup" aria-label="Srednji prečnik"><small>Srednji prečnik (cm) · ${br2(ucinak())} ha na dan po projektantu</small><span>${Object.keys(NORMA).map(Number).map(v => `<button type="button" role="radio" aria-checked="${v === precnik()}" aria-label="${v} cm" onclick="DoznakaKretanje.precnik(${v})">${v}</button>`).join('')}</span></div>
    <div class="pkr-d">${dg('naKarti', 'ic-karta', 'Na karti', 'gl')}${gr ? dg('vodi', 'ic-meta', 'Do početka') : ''}${dg('izmijeni', 'ic-postavke', 'Izmijeni')}</div>
    <div class="pkr-d">${dg('prikaz', d.vid === false ? 'ic-prikazi' : 'ic-sakrij', d.vid === false ? 'Prikaži' : 'Sakrij')}${dg('posalji', 'ic-posalji', 'Pošalji ekipi')}${dg('obrisi', 'ic-obrisi', 'Obriši', 'br')}</div>
    <details${otv ? ' open' : ''}><summary>Svi pojasevi</summary><div class="pkr-l">${otv ? spisak(n) : ''}</div></details></div>`;
  const det = el.querySelector('details'); det.ontoggle = () => { const l = det.querySelector('.pkr-l'); if (det.open && !l.innerHTML) l.innerHTML = spisak(napredak()); };
}
const spisak = n => { const D = dani(n); let zadnji = null; return d.r.prolazi.map((gr, i) => { const k = D.dan.get(i); let h = ''; if (k != null && k !== zadnji) { zadnji = k; const x = D.ha[k]; h = `<div class="pkr-dn" style="--d:${bojaDana(D, i)}"><b>Dan ${x.br}</b><span>pojasevi ${x.od}–${x.do} · ${br2(x.ha.toFixed(1))} ha</span></div>`; } const v = vodilja(i); if (v) h += `<div class="pkr-v">↩ P${v.tko} se vraća po svom pojasu ${v.br}</div>`; return h + gr.map(p => `<div class="pkr-r${n.got[p.br] ? ' ok' : i === n.sada ? ' sad' : ''}" style="--d:${bojaDana(D, i)}"><button type="button" class="pkr-i" onclick="DoznakaKretanje.zum(${p.br})"><b>${p.br}</b><span>${smjer(p)}<small>${d.par.ljudi > 1 && p.tko ? 'P' + p.tko + ' · ' : ''}${odDo(p)} · ${p.h} m n.v.</small></span><em>${fmtL(p.m)}</em></button><button type="button" class="pkr-k" role="checkbox" aria-checked="${!!n.got[p.br]}" aria-label="Pojas ${p.br} urađen" onclick="DoznakaKretanje.oznaci(${p.br})"></button></div>`).join(''); }).join(''); };
function oznaci(br) { const n = napredak(); if (!n) return; d.rucno = { ...(d.rucno || {}), [br]: n.got[br] ? 0 : 1 }; cuvaj(); osvjezi(); crtajRad(); }
const nadji = br => { for (const gr of d.r.prolazi) for (const p of gr) if (p.br === br) return p; };

// ── Karta ──
function ocisti() { if (sloj) map.removeLayer(sloj); sloj = linije = oznake = crtano = null; }
// Poziva se pri svakom osvježavanju tragova (i usred snimanja) — crta se samo kad se napredak promijeni.
function prati() { if (d?.r && d.vid !== false && napredak() !== crtano) osvjezi(); }
function osvjezi() {
  ocisti(); const n = napredak(); if (!n || d.vid === false && !kart) return; crtano = n;
  if (!map.getPane(OKO)) { const p = map.createPane(OKO); p.style.zIndex = 436; p.style.pointerEvents = 'none'; }
  const rend = L.canvas({ pane: OKO, padding: .2 }), LL = l => l.map(q => [q[1], q[0]]), O = { pane: OKO, renderer: rend, interactive: false, lineCap: 'round' };
  sloj = L.layerGroup().addTo(map); linije = L.layerGroup().addTo(sloj); oznake = L.layerGroup().addTo(sloj);
  for (const l of par().medje || []) L.polyline(LL(l), { ...O, color: '#111827', weight: 3, dashArray: '2 7' }).addTo(linije);
  for (const l of d.r.strmo || []) L.polyline(LL(l), { ...O, color: '#dc2626', weight: 1.5, dashArray: '1 6' }).addTo(linije);
  const D = dani(n);
  d.r.prolazi.forEach((gr, i) => { const sad = i === n.sada; for (const p of gr) {
    const ok = n.got[p.br], b = ok ? '#6b7280' : bojaDana(D, i), w = ok ? 1.5 : sad ? 4.5 : 2.4;
    for (const l of p.dij) { if (!ok) L.polyline(LL(l), { ...O, color: '#fff', weight: w + 2.5, opacity: .75 }).addTo(linije); L.polyline(LL(l), { ...O, color: b, weight: w, opacity: ok ? .7 : 1 }).addTo(linije); }
    for (let k = 1; k < p.dij.length; k++) L.polyline(LL([p.dij[k - 1][p.dij[k - 1].length - 1], p.dij[k][0]]), { ...O, color: b, weight: w * .7, dashArray: '3 6' }).addTo(linije);
  } });
  crtajOznake(n);
}
const ugao = (a, b) => { const p = map.project([a[1], a[0]], 18), q = map.project([b[1], b[0]], 18); return Math.round(Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI); };
function naPutu(l, m) { let s = 0; for (let i = 1; i < l.length; i++) { const x = raz(l[i - 1], l[i]); if (s + x >= m && x) { const t = (m - s) / x; return [[l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t], ugao(l[i - 1], l[i])]; } s += x; } return [l[l.length - 1], 0]; }
function crtajOznake(n) {
  if (!oznake) return; oznake.clearLayers(); n = n || napredak(); if (!n) return;
  const z = map.getZoom(), ima = [], stane = (ll, r) => { const p = map.latLngToLayerPoint([ll[1], ll[0]]); if (ima.some(q => Math.hypot(q.x - p.x, q.y - p.y) < r)) return false; ima.push(p); return true; };
  const D = dani(n), red = d.r.prolazi.map((gr, i) => [gr, i]).sort((a, b) => (b[1] === n.sada) - (a[1] === n.sada));
  for (const [gr, i] of red) for (const p of gr) {
    const sad = i === n.sada, ok = n.got[p.br]; if (!sad && (z < 14 || ok)) continue;
    const l = p.dij[0], q = l[0]; if (!stane(q, sad ? 14 : 24)) continue;
    L.marker([q[1], q[0]], { pane: OKO, interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="pk-br${sad ? ' sad' : ''}" style="--d:${ok ? '#4b5563' : bojaDana(D, i)}"><i style="transform:rotate(${naPutu(l, 25)[1]}deg)"></i><b>${p.br}</b>${sad && !ok && d.par.ljudi > 1 && p.tko ? `<em>P${p.tko}</em>` : ''}</span>` }) }).addTo(oznake);
    if (sad) { const D = Math.max(...p.dij.map(x => x.reduce((s, c, k) => k ? s + raz(x[k - 1], c) : 0, 0))), g = p.dij.find(x => x.reduce((s, c, k) => k ? s + raz(x[k - 1], c) : 0, 0) === D); for (const f of [.3, .55, .8]) { const [t, u] = naPutu(g, D * f); if (stane(t, 20)) L.marker([t[1], t[0]], { pane: OKO, interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="pk-st" style="transform:rotate(${u}deg)"></span>` }) }).addTo(oznake); } }
  }
}
const uokviri = () => map.fitBounds(L.geoJSON(granica()).getBounds(), { paddingTopLeft: [20, 90], paddingBottomRight: [50, kart ? 190 : 90], maxZoom: 17, animate: false });
function naKarti() { d.vid = true; cuvaj(); switchTab('karta'); setTimeout(() => { map.invalidateSize(); uokviri(); osvjezi(); }, 80); }
function zum(br) { const p = nadji(br); if (!p) return; d.vid = true; switchTab('karta'); setTimeout(() => { map.invalidateSize(); osvjezi(); map.fitBounds(L.latLngBounds(p.dij.flat().map(q => [q[1], q[0]])), { padding: [50, 90], maxZoom: 17, animate: false }); }, 80); }
function vodi() { const n = napredak(), gr = n && d.r.prolazi[n.sada]; if (!gr) return; const p = gr.find(x => !n.got[x.br]), q = p.dij[0][0]; _vodiDo(q[1], q[0], 'Početak pojasa ' + p.br); }
function prikaz() { d.vid = d.vid === false; cuvaj(); osvjezi(); crtajRad(); showToast(d.vid ? 'Plan je na karti' : 'Plan je sakriven sa karte'); }
async function obrisi() { if (!await _dlgConfirm('Plan se briše samo sa ovog telefona. Snimljeni pojasevi ostaju.', { title: 'Obrisati plan rada?', danger: true })) return; const k = kljuc(); posao++; d = null; ocisti(); await _kmlcSave(k, null); crtajRad(); }
async function posalji() {
  const x = _escHtml, n = napredak(), D = dani(n), kml = h => 'ff' + h.slice(5) + h.slice(3, 5) + h.slice(1, 3), k = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x('Plan doznake ' + odjel().name)}</name>` + d.r.prolazi.flatMap((gr, i) => gr.map(p => `<Placemark><name>${p.br}</name><description>${x((D.dan.has(i) ? 'Dan ' + D.ha[D.dan.get(i)].br + ', ' : '') + (d.par.ljudi > 1 && p.tko ? 'P' + p.tko + ', ' : '') + smjer(p) + ', ' + odDo(p) + ', ' + p.m + ' m')}</description><Style><LineStyle><color>${kml(n.got[p.br] ? '#6b7280' : bojaDana(D, i))}</color><width>2</width></LineStyle></Style><MultiGeometry><Point><coordinates>${p.dij[0][0].join(',')}</coordinates></Point>${p.dij.map(l => `<LineString><coordinates>${l.map(q => q.join(',')).join(' ')}</coordinates></LineString>`).join('')}</MultiGeometry></Placemark>`)).join('') + '</Document></kml>';
  await podaciPosalji('kml', 'Plan doznake ' + odjel().name, k);
}

// ── Račun ──
async function visine() {
  const B = L.geoJSON(granica()).getBounds().pad(.05), online = navigator.onLine !== false; if (online) try { _mrezaSila(60000); } catch (e) {}
  for (const z of [13, 14, 12]) {
    const x1 = Math.floor(_termLon2x(B.getWest(), z)), x2 = Math.floor(_termLon2x(B.getEast(), z)), y1 = Math.floor(_termLat2y(B.getNorth(), z)), y2 = Math.floor(_termLat2y(B.getSouth(), z)), sve = [];
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) sve.push({ x, y }); if (sve.length > 64) continue;
    const pl = await Promise.all(sve.map(async t => { const s = await _getTerrariumTile(z, t.x, t.y).catch(() => null); if (!s) return null; try { return { ...t, elev: _terrariumDecodeTile(s) }; } finally { s.close?.(); } }));
    if (pl.every(Boolean)) return { z, plocice: pl };
  }
  throw Error('Nema preuzetih visina za ovaj odjel. Uključi internet pa ponovi — poslije plan radi i bez signala.');
}
const uRadniku = u => new Promise((ok, ne) => {
  let w; const sam = () => { try { ok(PlanKretanja.izracunaj({ ...u, visina: PlanKretanja.visinaIzPlocica(u.z, u.plocice) })); } catch (e) { ne(e); } };
  try { w = new Worker('static/js/plan-kretanja.js'); } catch (e) { return sam(); }
  const t = setTimeout(() => { w.terminate(); ne(Error('Račun traje predugo. Povećaj širinu pojasa.')); }, 60000);
  w.onmessage = e => { clearTimeout(t); w.terminate(); e.data.ok ? ok(e.data.r) : ne(Error(e.data.e)); };
  w.onerror = () => { clearTimeout(t); w.terminate(); sam(); };
  w.postMessage(u);
});
async function izracunaj(p) {
  const s = ko, moj = ++posao, g = granica(), gp = potpisG(); radi = true; poruka = ''; crtajRad(); crtajKarticu();
  try {
    const od = typeof lastP !== 'undefined' && lastP ? [lastP.lo, lastP.la] : null, vis = await visine(); if (ko !== s || moj !== posao) return false;
    let put = []; try { put = SmjerVoznje.izrezi(await DepartmentReport.putevi(), g).map(l => l.map(q => [q[1], q[0]])); } catch (e) {}
    const r = await uRadniku({ ...vis, granica: g, od, put, ...p }); if (ko !== s || moj !== posao) return false;
    // Ručno označeni pojasevi važe samo dok su to isti pojasevi.
    d = { par: p, r, g: gp, vid: true, precnik: precnik(), rucno: d && d.r.brPojaseva === r.brPojaseva && d.par.sirina === p.sirina && d.g === gp && !p.okreni === !d.par.okreni && d.par.ljudi === p.ljudi ? d.rucno : {} }; cuvaj(); return true;
  } catch (e) { if (ko === s && moj === posao) { poruka = e.message; if (kart) showToast(e.message); } return false; }
  finally { if (ko === s && moj === posao) { radi = false; if (!tmr) ceka = null; osvjezi(); crtajRad(); crtajKarticu(); } }
}
async function predlozi() {
  if (radi) return; if (!granica()) { DoznakaProjectBoundary.start(); return; }
  if (_dozGpsOn || recOn || _tragOn) { showToast('Završi snimanje pa napravi plan'); return; }
  if (await izracunaj(par())) otvoriKarticu();
}
function izmijeni() { if (_dozGpsOn || recOn || _tragOn) { showToast('Završi snimanje pa mijenjaj plan'); return; } if (d.g !== potpisG()) { predlozi(); return; } otvoriKarticu(); }

// ── Kartica na karti: promjena se odmah vidi ──
function otvoriKarticu() {
  kart = true; document.body.classList.add('pk-on'); switchTab('karta');
  let el = $('pk-kart'); if (!el) { el = document.createElement('div'); el.id = 'pk-kart'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Plan rada'); document.body.appendChild(el); }
  crtajKarticu(); el.hidden = false; setTimeout(() => { map.invalidateSize(); uokviri(); osvjezi(); }, 80);
}
function zatvoriKarticu(tiho) { if (crta) crtajMedju(false); if (tmr) { if (tiho) clearTimeout(tmr), tmr = null; else posaljiNaRacun(); } if (!kart) return; kart = false; document.body.classList.remove('pk-on'); const el = $('pk-kart'); if (el) el.hidden = true; if (!tiho) showToast('Plan je sačuvan · Doznaka → Više'); osvjezi(); crtajRad(); }
function crtajKarticu() {
  const el = $('pk-kart'); if (!el || !d || !kart) return; const p = ceka || d.par, r = d.r, nn = napredak(), D = nn ? dani(nn) : null, X = '<button type="button" class="pk-x" onclick="DoznakaKretanje.zatvori()" aria-label="Zatvori plan rada">✕</button>';
  if (crta) { el.innerHTML = `<div class="pk-t"><b>Podijeli odjel</b><small>Dodirni kartu uz put, potok ili greben, s kraja na kraj odjela. Tu pojasevi staju.</small></div><div class="pk-d"><button type="button" onclick="DoznakaKretanje.medjaNazad()">${crta.t.length ? 'Vrati tačku' : 'Odustani'}</button><button type="button" class="ok" ${crta.t.length < 2 ? 'disabled' : ''} onclick="DoznakaKretanje.medjaKraj()">Podijeli</button></div>`; return; }
  const kor = (k, n, v, j) => `<div class="pk-k"><small>${n}</small><span><button type="button" aria-label="${n} manje" onclick="DoznakaKretanje.korak('${k}',-1)">−</button><b>${v}${j}</b><button type="button" aria-label="${n} više" onclick="DoznakaKretanje.korak('${k}',1)">＋</button></span></div>`;
  el.innerHTML = X + `<div class="pk-t"><b>${radi ? 'Računam…' : nPojas(r.brPojaseva) + (D?.n ? ' · ' + nDana(D.n) : '')}</b><small>${r.ravno ? 'Ravan teren: pojasevi idu dužom stranom odjela' : r.visMin + '–' + r.visMax + ' m n.v. · ' + (r.silaz === 'ima' ? 'kreni od puta' : r.silaz === 'duz-puta' ? '1 ide uz put' : 'počni od broja 1') + (r.strmo.length ? ' · crveno se preskače' : '')}</small></div>
    <div class="pk-r">${kor('sirina', 'Širina', p.sirina, ' m')}${kor('ljudi', 'Ljudi', p.ljudi, '')}${kor('strmina', 'Preskoči strmo', p.strmina ? '>' + p.strmina : 'ništa', p.strmina ? '%' : '')}</div>
    <div class="pk-d"><button type="button" onclick="DoznakaKretanje.okreni()">⇄ Strana</button><button type="button" onclick="DoznakaKretanje.medja()">${p.medje.length ? 'Spoji nazad' : 'Podijeli'}</button><button type="button" class="ok" onclick="DoznakaKretanje.zatvori()">Gotovo</button></div>`;
}
const NIZ = { sirina: [10, 12, 15, 20, 25, 30, 35, 40], ljudi: [1, 2, 3, 4, 5, 6, 7, 8], strmina: [40, 50, 60, 75, 90, 0] };
// Novi izbor važi tek kad se plan izračuna; ako račun ne uspije, ostaje dosadašnji plan.
function promijeni(x) { ceka = { ...(ceka || d.par), ...x }; crtajKarticu(); clearTimeout(tmr); tmr = setTimeout(posaljiNaRacun, 350); }
function posaljiNaRacun() { clearTimeout(tmr); tmr = null; if (ceka) izracunaj(ceka); }
function korak(k, s) { const n = NIZ[k], v = (ceka || d.par)[k]; let i = n.indexOf(v); if (i < 0) i = n.reduce((a, q, j) => Math.abs(q - v) < Math.abs(n[a] - v) ? j : a, 0); const j = Math.max(0, Math.min(n.length - 1, i + s)); if (n[j] !== v) promijeni({ [k]: n[j] }); }
function medja() { if ((ceka || d.par).medje.length) { promijeni({ medje: [] }); return; } crtajMedju(true); }
function crtajMedju(on) {
  const c = map.getContainer();
  if (!on) { if (!crta) return; c.removeEventListener('click', crta.klik, true); if (crta.l) map.removeLayer(crta.l); crta = null; crtajKarticu(); return; }
  crta = { t: [], l: L.polyline([], { color: '#111827', weight: 4, dashArray: '2 7', interactive: false, pane: OKO }).addTo(map), klik: e => {
    if (!e.target.closest('.leaflet-map-pane') && e.target !== c) return; e.stopImmediatePropagation(); if (map.dragging.moved()) return;
    const q = map.mouseEventToLatLng(e); crta.t.push([q.lng, q.lat]); crta.l.setLatLngs(crta.t.map(a => [a[1], a[0]])); crtajKarticu();
  } };
  c.addEventListener('click', crta.klik, true); crtajKarticu();
}
function medjaNazad() { if (!crta.t.length) { crtajMedju(false); return; } crta.t.pop(); crta.l.setLatLngs(crta.t.map(a => [a[1], a[0]])); crtajKarticu(); }
function medjaKraj() {
  // Krajevi se produže do izvan odjela: rijetko ko dodirne tačno na granicu.
  const t = crta.t.slice(), dalje = (a, b) => { const l = raz(a, b) || 1, k = Math.min(80 / l, 5); return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k]; };
  crtajMedju(false); promijeni({ medje: [[dalje(t[1], t[0]), ...t, dalje(t[t.length - 2], t[t.length - 1])]] });
}
map.on('zoomend', () => { if (oznake) crtajOznake(); });
root.DoznakaKretanje = { precnik: precnikIzbor, dani: () => dani(napredak()), sync, osvjezi, predlozi, izmijeni, naKarti, vodi, prikaz, obrisi, posalji, oznaci, zum, korak, okreni: () => promijeni({ okreni: !(ceka || d.par).okreni }), prati, reset: () => sync(), medja, medjaNazad, medjaKraj, zatvori: () => zatvoriKarticu(), stanje: () => ({ ko, d, radi, poruka, kart, n: napredak() }) };
})(typeof window !== 'undefined' ? window : globalThis);
