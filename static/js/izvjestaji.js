// IZVJEŠTAJI: sedmični/mjesečni učinak projektanata (vlaka + doznaka) i zajednički
// pregled izvještaja sa štampom/PDF-om. Podaci: RPC izvjestaj_aktivnost (admin: sve
// šumarije; vodeći: samo svoja).
let _izvMode   = 'sedmica';   // 'sedmica' | 'mjesec'
let _izvAnchor = new Date();  // dan unutar prikazanog perioda
let _izvRows   = null;        // rezultat RPC-a (niz) ili {_err}
let _izvPrije  = null;        // ukupno u prethodnom periodu {vl, doz}
let _izvTrend  = null;        // zbirovi zadnjih 6 perioda (RPC ucinak_trend); null dok ne stigne ili bez migracije
let _izvTab    = 'pregled';   // pregled | ljudi | odjeli | dani
let _izvOsoba  = '';          // ključ izabranog projektanta (filter)
let _izvSum    = '';          // šumarija (samo admin)
let _izvDan    = '';          // izabrani dan sa grafikona
let _izvStaro  = false;       // server bez migracije 20261224: vlaka se čita iz starog dnevnika
let _izvSeq    = 0;           // brzo listanje: stariji odgovor ne smije pregaziti noviji

const _DANI_PUNI = ['nedjelja','ponedjeljak','utorak','srijeda','četvrtak','petak','subota'];
const _IZV_MJESECI = ['Januar','Februar','Mart','April','Maj','Juni','Juli','August','Septembar','Oktobar','Novembar','Decembar'];
const _izvFmtKm = m => (Number(m || 0) / 1000).toFixed(2).replace('.', ',') + ' km';
const _izvFmtHa = h => Number(h || 0).toFixed(2).replace('.', ',') + ' ha';
function _izvDanPuni(dateStr) {
  const d = new Date(String(dateStr).length <= 10 ? dateStr + 'T12:00:00' : dateStr);
  return fmtDateShort(dateStr) + ' (' + _DANI_PUNI[d.getDay()] + ')';
}
function _izvIso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function _izvRangeOf(mode, anchor) {
  const d = new Date(anchor);
  if (mode === 'sedmica') {
    const dow = (d.getDay() + 6) % 7; // 0=pon .. 6=ned
    const od = _izvIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow));
    const doo = _izvIso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow + 6));
    return { od, doo, label: 'Sedmica ' + fmtDateShort(od) + ' – ' + fmtDateShort(doo) };
  }
  const od = _izvIso(new Date(d.getFullYear(), d.getMonth(), 1)), doo = _izvIso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  return { od, doo, label: _IZV_MJESECI[d.getMonth()] + ' ' + d.getFullYear() + '.' };
}
// Pomak za cijeli period. Mjesec ide preko PRVOG u mjesecu: 31.03. − 1 mjesec bi inače bio 03.03.
function _izvPomak(mode, anchor, dir) {
  const d = new Date(anchor);
  return mode === 'sedmica' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + dir * 7) : new Date(d.getFullYear(), d.getMonth() + dir, 1);
}
const _izvKljuc = r => (r.ime_prezime || '—') + '|' + (r.sumarija || '');

// Čista funkcija: redovi RPC-a -> zbirovi, projektanti i dani (najnoviji prvo).
function _izvSazmi(rows) {
  const osobe = new Map(), dani = new Map();
  let vl = 0, doz = 0;
  for (const r of rows) {
    const v = Number(r.vrijednost || 0), jeVl = r.vrsta === 'vlaka', k = _izvKljuc(r);
    if (!osobe.has(k)) osobe.set(k, { kljuc: k, ime: r.ime_prezime || '—', sum: r.sumarija || '—', vl: 0, doz: 0, dani: new Set() });
    if (!dani.has(r.datum)) dani.set(r.datum, { datum: r.datum, vl: 0, doz: 0, st: [] });
    const o = osobe.get(k), d = dani.get(r.datum);
    if (jeVl) { vl += v; o.vl += v; d.vl += v; } else { doz += v; o.doz += v; d.doz += v; }
    o.dani.add(r.datum); d.st.push(r);
  }
  return { vl, doz, osobe: [...osobe.values()].sort((a, b) => b.vl - a.vl || b.doz - a.doz || a.ime.localeCompare(b.ime, 'bs')),
    dani: [...dani.values()].sort((a, b) => String(b.datum).localeCompare(String(a.datum))) };
}

function showIzvjestaji() {
  if (!(sbProfile?.is_admin || isVodeci())) return;
  document.getElementById('izv-modal').classList.add('show');
  document.getElementById('izv-title').textContent = 'Učinak projektanata';
  document.getElementById('izv-opseg').textContent = sbProfile?.is_admin ? 'Sve šumarije' : 'Šumarija ' + (sbProfile?.sumarija || '');
  _izvOsoba = ''; _izvSum = ''; _izvDan = ''; _izvTab = 'pregled';
  _izvFetch();
}
function closeIzvjestaji() {
  ++_izvSeq;
  document.getElementById('izv-modal').classList.remove('show');
}
function _izvSetMode(mode) {
  if (_izvMode === mode) return;
  _izvMode = mode; _izvAnchor = new Date(); _izvFetch();
}
function _izvNav(dir) { _izvAnchor = _izvPomak(_izvMode, _izvAnchor, dir); _izvFetch(); }
function _izvDanas() { _izvAnchor = new Date(); _izvFetch(); }
function _izvToolbar() {
  const r = _izvRangeOf(_izvMode, _izvAnchor), sad = _izvRangeOf(_izvMode, new Date()), tekuci = r.od === sad.od;
  for (const m of ['sedmica', 'mjesec']) {
    const b = document.getElementById('izv-mode-' + m);
    b.classList.toggle('active', _izvMode === m); b.setAttribute('aria-pressed', String(_izvMode === m));
  }
  document.getElementById('izv-period-label').innerHTML = _esc(r.label.replace(/^Sedmica (\d+\.\d+\.)\d+ /, '$1 ')) + '<small>' + (tekuci ? (_izvMode === 'sedmica' ? 'ova sedmica' : 'ovaj mjesec') : '') + '</small>';
  document.getElementById('izv-napred').disabled = r.od >= sad.od;
  document.getElementById('izv-danas').hidden = tekuci;
}
async function _izvPovuci(r) {
  // Server vraća najviše 1000 redova po odgovoru: mjesec za cijelu firmu bi tiho ostao bez ostatka.
  const sve = async fn => {
    const out = [];
    for (;;) {
      let q = sb.rpc(fn, { p_od: r.od, p_do: r.doo });
      if (q && typeof q.range === 'function') q = q.range(out.length, out.length + 999);
      const { data, error } = await q;
      if (error) throw error;
      out.push(...(data || []));
      if ((data || []).length < 1000) return out;
    }
  };
  let data;
  try { data = await sve('ucinak_projektanata'); _izvStaro = false; }
  catch (e) {
    if (e.code !== 'PGRST202' && !/schema cache|does not exist/i.test(e.message || '')) throw e;
    data = await sve('izvjestaj_aktivnost'); _izvStaro = true;
  }
  return (data || []).filter(_izvMoje);
}
// Vodeći: i na klijentu isključivo svoja šumarija (server već filtrira)
const _izvMoje = x => !!sbProfile?.is_admin || (isVodeci() && !!sbProfile.sumarija && (x.sumarija || '') === sbProfile.sumarija);
async function _izvFetch() {
  const n = ++_izvSeq, r = _izvRangeOf(_izvMode, _izvAnchor);
  _izvRows = null; _izvPrije = null; _izvTrend = null; _izvDan = '';
  _izvToolbar(); _izvRenderBody();
  let rows;
  try { rows = await _izvPovuci(r); } catch (e) { rows = { _err: e }; }
  if (n !== _izvSeq) return;
  _izvRows = rows;
  _izvRenderBody();
  if (rows._err) return;
  try {
    const p = await _izvPovuci(_izvRangeOf(_izvMode, _izvPomak(_izvMode, _izvAnchor, -1)));
    if (n !== _izvSeq) return;
    _izvPrije = p; _izvRenderBody();
  } catch (e) {}
  try {
    const per = _izvPeriodi(), q = await sb.rpc('ucinak_trend', { p_od: per[0].od, p_do: r.doo, p_korak: _izvMode === 'sedmica' ? 'week' : 'month' });
    if (n !== _izvSeq || !q || q.error || !Array.isArray(q.data)) return;
    _izvTrend = q.data.filter(_izvMoje); _izvRenderBody();
  } catch (e) {}
}
// Zadnjih 6 perioda, izabrani je posljednji.
function _izvPeriodi() {
  return [5, 4, 3, 2, 1, 0].map(k => { const a = _izvPomak(_izvMode, _izvAnchor, -k); return { a, ..._izvRangeOf(_izvMode, k ? a : _izvAnchor) }; });
}
function _izvIdi(od) { _izvAnchor = new Date(od + 'T12:00:00'); _izvFetch(); }
function _izvTabSet(t) { _izvTab = t; if (t !== 'dani') _izvDan = ''; _izvRenderBody(); document.getElementById('izv-body').scrollTop = 0; }

// Period koji još traje poredi se sa istim brojem dana ranije, inače bi svaka sedmica do petka bila „pad“.
function _izvPrijeIsto(danas = _izvIso(new Date())) {
  if (!_izvPrije) return null;
  const r = _izvRangeOf(_izvMode, _izvAnchor), p = _izvRangeOf(_izvMode, _izvPomak(_izvMode, _izvAnchor, -1));
  const red = _izvPrije.filter(_izvProdji), sed = _izvMode === 'sedmica';
  if (danas < r.od || danas >= r.doo) return { ..._izvSazmi(red), naziv: sed ? 'sedmica prije' : 'mjesec prije' };
  const dana = Math.round((new Date(danas + 'T12:00:00') - new Date(r.od + 'T12:00:00')) / 864e5), g = new Date(p.od + 'T12:00:00');
  g.setDate(g.getDate() + dana);
  return { ..._izvSazmi(red.filter(x => String(x.datum) <= _izvIso(g))), naziv: sed ? 'do istog dana prošle sedmice' : 'do istog dana prošlog mjeseca' };
}
function _izvRazlika(sad, prije, fmt, naziv) {
  const pct = prije > 0 ? Math.round((sad - prije) / prije * 100) : null;
  return (pct === null || !pct ? '' : `<i class="${pct > 0 ? 'gore' : 'dolje'}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct)} %</i> `) + naziv + ' ' + fmt(prije);
}

// Projektanti koji u periodu nemaju ništa na serveru. Vlake se šalju ručno, pa to ne znači da nisu radili.
const _izvIme = x => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase();
function _izvBezRada(rows) {
  let svi = []; try { svi = _OL.load(_OL.KOLEGE) || []; } catch (e) {}
  const moja = sbProfile?.is_admin ? _izvSum : sbProfile?.sumarija, vid = new Set(), ima = new Set(rows.map(r => _izvIme(r.ime_prezime) + '|' + (r.sumarija || '')));
  return [...svi, sbProfile || {}].map(k => ({ ime: ((k.ime || '') + ' ' + (k.prezime || '')).trim(), sum: k.sumarija || '', k }))
    .filter(x => x.ime && x.sum && x.sum !== 'ŠPD US ŠUME' && !x.k.is_admin && x.k.odobren !== false && (!moja || x.sum === moja))
    .filter(x => { const q = _izvIme(x.ime) + '|' + x.sum; if (vid.has(q)) return false; vid.add(q); return !ima.has(q); })
    .sort((a, b) => a.sum.localeCompare(b.sum, 'bs') || a.ime.localeCompare(b.ime, 'bs'));
}
const _izvOdjelTxt = o => !o || o === '—' ? 'Bez odjela' : /^odjel/i.test(o) ? o : 'Odjel ' + o;
// Zbir po odjelu ili šumariji
function _izvGrupa(rows, kljuc) {
  const m = new Map();
  for (const r of rows) {
    const k = kljuc(r), v = Number(r.vrijednost || 0);
    if (!m.has(k)) m.set(k, { k, sum: r.sumarija || '—', vl: 0, doz: 0, ko: new Set(), dani: new Set() });
    const g = m.get(k); g[r.vrsta === 'vlaka' ? 'vl' : 'doz'] += v; g.ko.add(r.ime_prezime || '—'); g.dani.add(r.datum);
  }
  return [...m.values()].sort((a, b) => b.vl - a.vl || b.doz - a.doz || a.k.localeCompare(b.k, 'bs', { numeric: true }));
}
const _izvDana = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'dan' : 'dana');
const _izvObje = o => (o.vl ? _izvFmtKm(o.vl) : '') + (o.vl && o.doz ? ' · ' : '') + (o.doz ? _izvFmtHa(o.doz) : '');
const _izvProdji = r => (!_izvSum || (r.sumarija || '—') === _izvSum) && (!_izvOsoba || _izvKljuc(r) === _izvOsoba);
function _izvFiltrirano() { return Array.isArray(_izvRows) ? _izvRows.filter(_izvProdji) : []; }
function _izvOsobaSet(k) { _izvOsoba = _izvOsoba === k ? '' : k; _izvRenderBody(); }
function _izvSumSet(s) { _izvSum = s; _izvOsoba = ''; _izvRenderBody(); }
function _izvDanSet(d) { _izvDan = _izvDan === d ? '' : d; if (_izvDan) _izvTab = 'dani'; _izvRenderBody(); }

// Stupci po danu. Vlaka (km) i doznaka (ha) su različite mjere, pa svaka ima svoj grafikon.
function _izvGraf(naslov, klasa, polje, fmt, saz, r) {
  const m = new Map(saz.dani.map(d => [d.datum, d[polje]])), max = Math.max(...m.values());
  if (!(max > 0)) return '';
  let st = '', os = '';
  for (let d = new Date(r.od + 'T12:00:00'); _izvIso(d) <= r.doo; d.setDate(d.getDate() + 1)) {
    const iso = _izvIso(d), v = m.get(iso) || 0, br = d.getDate();
    const opis = _DANI_PUNI[d.getDay()] + ' ' + fmtDateShort(iso) + ': ' + fmt(v);
    st += `<button type="button" class="izv-st${_izvDan === iso ? ' on' : ''}" ${v ? '' : 'disabled'} title="${opis}" aria-label="${opis}" onclick="_izvDanSet('${iso}')"><i style="height:${v ? Math.max(3, Math.round(v / max * 100)) : 0}%"></i></button>`;
    os += '<span>' + (_izvMode === 'sedmica' ? _DANI_PUNI[d.getDay()].slice(0, 3) : (br === 1 || br % 5 === 0 ? br : '')) + '</span>';
  }
  return `<figure class="izv-graf ${klasa}"><figcaption>${naslov}<small>najviše ${fmt(max)}</small></figcaption><div class="izv-stupci">${st}</div><div class="izv-os" aria-hidden="true">${os}</div></figure>`;
}

// Isti stupci za kretanje kroz 6 perioda; dodir vodi na taj period.
function _izvGrafTrend(naslov, klasa, vrsta, fmt) {
  const per = _izvPeriodi(), m = new Map();
  for (const t of _izvTrend.filter(_izvProdji)) if ((t.vrsta === 'vlaka') === (vrsta === 'vlaka')) m.set(String(t.period), (m.get(String(t.period)) || 0) + Number(t.vrijednost || 0));
  const max = Math.max(...per.map(p => m.get(p.od) || 0)); if (!(max > 0)) return '';
  return `<figure class="izv-graf izv-trend ${klasa}"><figcaption>${naslov}<small>${_izvMode === 'sedmica' ? '6 sedmica' : '6 mjeseci'}</small></figcaption><div class="izv-stupci">${per.map((p, i) => {
    const v = m.get(p.od) || 0, opis = p.label + ': ' + fmt(v);
    return `<button type="button" class="izv-st${i === 5 ? ' on' : ''}" title="${opis}" aria-label="${opis}" onclick="${i === 5 ? '' : `_izvIdi('${p.od}')`}"><i style="height:${v ? Math.max(3, Math.round(v / max * 100)) : 0}%"></i></button>`;
  }).join('')}</div><div class="izv-os" aria-hidden="true">${per.map((p, i) => '<span>' + (_izvMode === 'sedmica' ? (i % 2 ? +p.od.slice(8) + '.' + +p.od.slice(5, 7) + '.' : '') : _IZV_MJESECI[+p.od.slice(5, 7) - 1].slice(0, 3)) + '</span>').join('')}</div></figure>`;
}

function _izvRenderBody() {
  const el = document.getElementById('izv-body'), foot = document.getElementById('izv-foot');
  const prazno = t => { el.innerHTML = '<div class="pm-empty">' + t + '</div>'; if (foot) foot.hidden = true; };
  if (_izvRows === null) return prazno('⏳ Učitavam izvještaj…');
  if (_izvRows._err) {
    const e = _izvRows._err;
    if (/function .*does not exist|schema cache|PGRST202/i.test(e.message || '') || e.code === 'PGRST202') return prazno('⚠ Primijeni migraciju 20260707 na Supabase (izvjestaj_aktivnost ne postoji)');
    const mreza = typeof _isNetworkErr === 'function' && _isNetworkErr(e);
    return prazno((mreza ? 'Izvještaj se računa na serveru, a veze trenutno nema.' : 'Greška: ' + _esc(e.message || '?')) + '<br><button type="button" class="pm-act-btn" onclick="_izvFetch()">Pokušaj ponovo</button>');
  }
  const isAdm = !!sbProfile?.is_admin, r = _izvRangeOf(_izvMode, _izvAnchor);
  const sumarije = isAdm ? [...new Set(_izvRows.map(x => x.sumarija || '—'))].sort((a, b) => a.localeCompare(b, 'bs')) : [];
  const izborSum = sumarije.length > 1 ? `<select class="izv-sum" aria-label="Šumarija" onchange="_izvSumSet(this.value)"><option value="">Sve šumarije</option>${sumarije.map(s => `<option value="${_escHtml(s)}"${s === _izvSum ? ' selected' : ''}>${_escHtml(s)}</option>`).join('')}</select>` : '';
  const staro = _izvStaro ? '<p class="izv-staro">Nove vlake ovdje nisu uračunate. ' + (isAdm ? 'Pokreni migraciju 20261224_ucinak_iz_vlaka.sql na serveru.' : 'Admin treba ažurirati server.') + '</p>' : '';
  if (!_izvRows.length) return prazno(staro + 'Nema aktivnosti u ovom periodu.');
  const rows = _izvFiltrirano(), saz = _izvSazmi(rows), uSum = _izvRows.filter(x => !_izvSum || (x.sumarija || '—') === _izvSum), svi = _izvSazmi(uSum);
  const prije = _izvPrijeIsto(), bez = _izvBezRada(uSum), odjeli = _izvGrupa(rows, r => _izvOdjelTxt(r.odjel) + (isAdm && !_izvSum ? '|' + (r.sumarija || '—') : ''));
  const kpi = (v, l, p, sta) => `<${sta ? `button type="button" onclick="${sta}"` : 'div'} class="izv-kpi"><small>${l}</small><b>${v}</b>${p ? `<em>${p}</em>` : ''}</${sta ? 'button' : 'div'}>`;
  const osoba = _izvOsoba ? saz.osobe[0] || svi.osobe.find(o => o.kljuc === _izvOsoba) : null, danaVl = saz.dani.filter(d => d.vl > 0).length;
  let h = staro + izborSum;
  if (_izvOsoba) h += `<button type="button" class="izv-filter" onclick="_izvOsobaSet(_izvOsoba)">Samo ${_esc(osoba?.ime || '')} <span>prikaži sve</span></button>`;
  h += '<div class="izv-tabovi" role="tablist" aria-label="Dio izvještaja">' + [['pregled', 'Pregled'], ['ljudi', 'Ljudi', svi.osobe.length], ['odjeli', 'Odjeli', odjeli.length], ['dani', 'Dani', saz.dani.length]].map(([k, t, n]) =>
    `<button type="button" role="tab" id="izv-tab-${k}" aria-selected="${_izvTab === k}" onclick="_izvTabSet('${k}')">${t}${n ? ` <small>${n}</small>` : ''}</button>`).join('') + '</div>';

  if (_izvTab === 'pregled') {
    h += `<div class="izv-kpis">${kpi(saz.vl ? _izvFmtKm(saz.vl) : '—', 'Vlaka', prije ? _izvRazlika(saz.vl, prije.vl, _izvFmtKm, prije.naziv) : '')}${kpi(saz.doz ? _izvFmtHa(saz.doz) : '—', 'Doznaka', prije ? _izvRazlika(saz.doz, prije.doz, _izvFmtHa, prije.naziv) : '')}${kpi(saz.dani.length, 'Radnih dana', danaVl ? _izvFmtKm(saz.vl / danaVl) + ' vlaka po danu' : '')}${_izvOsoba ? kpi(odjeli.length, 'Odjela', '') : kpi(svi.osobe.length + (bez.length ? ' od ' + (svi.osobe.length + bez.length) : ''), 'Projektanata radilo', bez.length ? bez.length + ' bez poslanog rada ›' : '', "_izvTabSet('ljudi')")}</div>`;
    if (_izvTrend) h += '<div class="izv-grafovi izv-dva">' + _izvGrafTrend('Vlaka', 'vl', 'vlaka', _izvFmtKm) + _izvGrafTrend('Doznaka', 'doz', 'doznaka', _izvFmtHa) + '</div>';
    h += '<div class="izv-grafovi">' + _izvGraf('Vlaka po danu', 'vl', 'vl', _izvFmtKm, saz, r) + _izvGraf('Doznaka po danu', 'doz', 'doz', _izvFmtHa, saz, r) + '</div>';
    const poSum = isAdm && !_izvSum && !_izvOsoba ? _izvGrupa(rows, x => x.sumarija || '—') : [];
    if (poSum.length > 1) h += '<section class="izv-sek"><h4>Šumarije</h4>' + poSum.map(g => _izvRed(g, g.k, _izvBrLjudi(g.ko.size) + ' · ' + _izvDana(g.dani.size), Math.max(1, poSum[0].vl), `_izvSumSet(this.dataset.k)`)).join('') + '</section>';
  } else if (_izvTab === 'ljudi') {
    const maxVl = Math.max(1, ...svi.osobe.map(o => o.vl)), bilo = new Map(prije ? _izvSazmi(_izvPrije.filter(x => !_izvSum || (x.sumarija || '—') === _izvSum)).osobe.map(o => [o.kljuc, o]) : []);
    h += '<section class="izv-sek">' + svi.osobe.map(o => {
      const p = bilo.get(o.kljuc), dv = o.vl ? _izvFmtKm(o.vl / new Set(uSum.filter(x => x.vrsta === 'vlaka' && _izvKljuc(x) === o.kljuc).map(x => x.datum)).size) + ' vlaka po danu' : '';
      return `<button type="button" class="izv-osoba${o.kljuc === _izvOsoba ? ' on' : ''}" aria-pressed="${o.kljuc === _izvOsoba}" data-k="${_escHtml(o.kljuc)}" onclick="_izvOsobaSet(this.dataset.k)"><span class="izv-o1"><b>${_esc(o.ime)}</b><strong>${_izvObje(o)}</strong></span><span class="izv-tr"><i style="width:${(o.vl / maxVl * 100).toFixed(1)}%"></i></span><small>${[isAdm ? _esc(o.sum) : '', _izvDana(o.dani.size) + ' rada', dv, p ? (_izvMode === 'sedmica' ? 'sedmica' : 'mjesec') + ' prije ' + _izvObje(p) : ''].filter(Boolean).join(' · ')}</small></button>`;
    }).join('') + '</section>';
    if (bez.length) h += `<section class="izv-sek izv-bez"><h4>Bez poslanog rada <small>${bez.length}</small></h4><p>Na serveru nema ničeg za ovaj period. Vlake se šalju ručno, pa možda još čekaju na telefonu.</p><ul>${bez.map(x => '<li>' + _esc(x.ime) + (isAdm && !_izvSum ? ' <small>' + _esc(x.sum) + '</small>' : '') + '</li>').join('')}</ul></section>`;
  } else if (_izvTab === 'odjeli') {
    const maxVl = Math.max(1, ...odjeli.map(o => o.vl));
    h += '<section class="izv-sek">' + odjeli.map(o => _izvRed(o, o.k.split('|')[0], [isAdm && !_izvSum ? o.sum : '', [...o.ko].join(', '), _izvDana(o.dani.size)].filter(Boolean).join(' · '), maxVl)).join('') + '</section><p class="izv-nap">Isti broj odjela u dvije gospodarske jedinice ovdje je jedan red.</p>';
  } else {
    const dani = _izvDan ? saz.dani.filter(d => d.datum === _izvDan) : saz.dani;
    h += `<section class="izv-sek">${_izvDan ? `<h4>${_izvDanPuni(_izvDan)} <button type="button" class="izv-svi" onclick="_izvDanSet('')">svi dani</button></h4>` : ''}` + dani.map(d =>
      `<div class="izv-dan"><div class="izv-dh"><b>${_izvDanPuni(d.datum)}</b><span>${_izvObje(d)}</span></div>${d.st.map(e => {
        const gdje = [e.odjel ? _izvOdjelTxt(e.odjel) : '', isAdm ? e.sumarija : ''].filter(Boolean).map(_esc).join(' · ');
        return `<div class="izv-dl"><i class="${e.vrsta === 'vlaka' ? 'vl' : 'doz'}"></i><span><b>${_esc(e.ime_prezime)}</b>${gdje ? '<small>' + gdje + '</small>' : ''}</span><em>${e.vrsta === 'vlaka' ? _izvFmtKm(e.vrijednost) + ' vlaka' : _izvFmtHa(e.vrijednost) + ' doznaka'}</em></div>`;
      }).join('')}</div>`).join('') + '</section>';
  }
  el.innerHTML = h;
  if (foot) foot.hidden = false;
}

const _izvBrLjudi = n => n + (n % 10 === 1 && n % 100 !== 11 ? ' projektant' : ' projektanata');
function _izvRed(g, ime, opis, max, sta) {
  return `<${sta ? `button type="button" data-k="${_escHtml(g.k)}" onclick="${sta}"` : 'div'} class="izv-osoba izv-red"><span class="izv-o1"><b>${_esc(ime)}</b><strong>${_izvObje(g)}</strong></span><span class="izv-tr"><i style="width:${(g.vl / max * 100).toFixed(1)}%"></i></span><small>${_esc(opis)}</small></${sta ? 'button' : 'div'}>`;
}
function _izvOpseg() {
  const o = _izvOsoba ? _izvSazmi(_izvFiltrirano()).osobe[0] : null;
  return [_izvSum || (sbProfile?.is_admin ? 'Sve šumarije' : (sbProfile?.sumarija || '—')), o?.ime].filter(Boolean).join(' · ');
}
// Kratak tekst za Viber/SMS/e-poštu
function _izvTekst() {
  const s = _izvSazmi(_izvFiltrirano()), isAdm = !!sbProfile?.is_admin, bez = _izvOsoba ? [] : _izvBezRada(_izvFiltrirano());
  const v = o => [o.vl ? _izvFmtKm(o.vl) + ' vlaka' : '', o.doz ? _izvFmtHa(o.doz) + ' doznake' : ''].filter(Boolean).join(', ') || '—';
  return ['Učinak projektanata — ' + _izvRangeOf(_izvMode, _izvAnchor).label, _izvOpseg(), 'Ukupno: ' + v(s) + ' (' + s.dani.length + ' radnih dana)', '',
    ...s.osobe.map((o, i) => (i + 1) + '. ' + o.ime + (isAdm ? ' (' + o.sum + ')' : '') + ': ' + v(o)),
    ...(bez.length ? ['', 'Bez poslanog rada: ' + bez.map(x => x.ime).join(', ')] : [])].join('\n');
}
async function _izvPodijeli() {
  if (!_izvFiltrirano().length) { showToast('Nema podataka za izvještaj'); return; }
  const t = _izvTekst();
  try { if (window.AndroidShare?.shareText) { AndroidShare.shareText('Učinak projektanata', t); return; } } catch (e) {}
  try { if (navigator.share) { await navigator.share({ title: 'Učinak projektanata', text: t }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(t); showToast('Sažetak je kopiran'); } catch (e) { showToast('⚠ Kopiranje nije uspjelo'); }
}
// Decimalni zarez, ";" i BOM: Excel na bs/hr postavkama tačku čita kao tekst ili datum
function _izvCsvTekst(rows) {
  const c = x => { const s = String(x ?? ''); return /[;"\n]/.test(s) || /^[=+@-]/.test(s) ? '"' + (/^[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
  const br = x => String(Math.round(Number(x || 0) * 1000) / 1000).replace('.', ',');
  return '\ufeff' + [['Datum', 'Projektant', 'Šumarija', 'Odjel', 'Vlaka (m)', 'Doznaka (ha)'], ...rows.slice().sort((a, b) => String(a.datum).localeCompare(String(b.datum))).map(r =>
    [fmtDateShort(r.datum), r.ime_prezime, r.sumarija, r.odjel, r.vrsta === 'vlaka' ? br(r.vrijednost) : '', r.vrsta === 'vlaka' ? '' : br(r.vrijednost)])].map(r => r.map(c).join(';')).join('\r\n');
}
function _izvCsv() {
  const rows = _izvFiltrirano();
  if (!rows.length) { showToast('Nema podataka za izvještaj'); return; }
  _izvFajl('Ucinak_' + _izvMode + '_' + _izvRangeOf(_izvMode, _izvAnchor).od + '.csv', 'text/csv', _izvCsvTekst(rows), 'Učinak projektanata');
}
function _izvExport() {
  const rows = _izvFiltrirano();
  if (!rows.length) { showToast('Nema podataka za izvještaj'); return; }
  const r = _izvRangeOf(_izvMode, _izvAnchor), s = _izvSazmi(rows), isAdm = !!sbProfile?.is_admin, nCols = isAdm ? 4 : 3;
  const km = x => x ? _izvFmtKm(x) : '—', ha = x => x ? _izvFmtHa(x) : '—';
  const osobe = s.osobe.map(o => `<tr><td>${_esc(o.ime)}</td>${isAdm ? '<td>' + _esc(o.sum) + '</td>' : ''}<td class="r">${o.dani.size}</td><td class="r">${km(o.vl)}</td><td class="r">${ha(o.doz)}</td></tr>`).join('')
    + `<tr class="tot"><td>Ukupno</td>${isAdm ? '<td></td>' : ''}<td class="r">${s.dani.length}</td><td class="r">${km(s.vl)}</td><td class="r">${ha(s.doz)}</td></tr>`;
  const zbirno = (naslov, l, sa) => `<h2>${naslov}</h2><table><thead><tr><th>${sa}</th><th>Projektanti</th><th class="r">Dana</th><th class="r">Vlaka</th><th class="r">Doznaka</th></tr></thead><tbody>${l.map(g => `<tr><td>${_esc(g.k.replace('|', ' · '))}</td><td>${[...g.ko].map(_esc).join(', ')}</td><td class="r">${g.dani.size}</td><td class="r">${km(g.vl)}</td><td class="r">${ha(g.doz)}</td></tr>`).join('')}</tbody></table>`;
  const sumarije = isAdm && !_izvSum && !_izvOsoba ? _izvGrupa(rows, x => x.sumarija || '—') : [], bez = _izvOsoba ? [] : _izvBezRada(rows), pr = _izvPrijeIsto();
  const razlika = (a, b, f) => pr && b > 0 ? `<div class="il">${_izvRazlika(a, b, f, pr.naziv).replace(/<\/?i[^>]*>/g, '')}</div>` : '';
  const dani = s.dani.slice().reverse().map(d => `<tr class="dan"><td colspan="${nCols}">${_izvDanPuni(d.datum)}</td></tr>` + d.st.map(e =>
    `<tr><td>${_esc(e.ime_prezime)}</td><td>${e.vrsta === 'vlaka' ? _izvFmtKm(e.vrijednost) + ' vlaka' : 'doznaka ' + _izvFmtHa(e.vrijednost)}</td><td>${_esc(e.odjel || '—')}</td>${isAdm ? '<td>' + _esc(e.sumarija || '—') + '</td>' : ''}</tr>`).join('')).join('');
  const html = `<!DOCTYPE html><html lang="bs"><head><meta charset="UTF-8"><title>Izvještaj — ${_esc(r.label)}</title><style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;color:#111;background:#fff;padding:14mm 16mm}
h1{font-size:15pt;margin-bottom:2px}.sub{font-size:9.5pt;color:#555;margin-bottom:14px}
h2{font-size:11.5pt;margin:18px 0 6px;padding-bottom:3px;border-bottom:2px solid #1e3a5f;color:#1e3a5f}
.info{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:5px 24px;margin-bottom:16px;background:#f5f7fa;border-radius:6px;padding:10px 14px}
.il{font-size:9pt;color:#555}.iv{font-weight:bold;font-size:10.5pt}
table{width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:8px}
thead th{background:#1e3a5f;color:#fff;padding:5px 8px;text-align:left;font-weight:600}thead th.r{text-align:right}
tbody td{padding:4px 8px;border-bottom:1px solid #e5e7eb;vertical-align:top}tbody td.r{text-align:right}
.dan td{background:#eef2ff;font-weight:bold;padding-top:8px;break-after:avoid}tr{break-inside:avoid}
.tot td{font-weight:bold;border-top:2px solid #1e3a5f;background:#eef2ff}
.bez{font-size:9.5pt;margin:4px 0}
.footer{margin-top:22px;font-size:8.5pt;color:#666;border-top:1px solid #d1d5db;padding-top:7px;display:flex;justify-content:space-between;gap:12px}
@media print{body{padding:8mm 10mm}}
</style></head><body>
<h1>ŠPD Unsko-sanske šume — Izvještaj aktivnosti</h1>
<div class="sub">Generisano: ${_fmtDateTime(new Date().toISOString())}</div>
<div class="info"><div><div class="il">Period</div><div class="iv">${_esc(r.label)}</div></div><div><div class="il">Obuhvat</div><div class="iv">${_esc(_izvOpseg())}</div></div><div><div class="il">Ukupno vlaka</div><div class="iv">${_izvFmtKm(s.vl)}</div>${razlika(s.vl, pr?.vl, _izvFmtKm)}</div><div><div class="il">Ukupno doznaka</div><div class="iv">${_izvFmtHa(s.doz)}</div>${razlika(s.doz, pr?.doz, _izvFmtHa)}</div></div>
<h2>Po projektantu</h2><table><thead><tr><th>Projektant</th>${isAdm ? '<th>Šumarija</th>' : ''}<th class="r">Dana</th><th class="r">Vlaka</th><th class="r">Doznaka</th></tr></thead><tbody>${osobe}</tbody></table>
${bez.length ? `<p class="bez"><b>Bez poslanog rada:</b> ${bez.map(x => _esc(x.ime) + (isAdm && !_izvSum ? ' (' + _esc(x.sum) + ')' : '')).join(', ')}</p>` : ''}
${sumarije.length > 1 ? zbirno('Po šumariji', sumarije, 'Šumarija') : ''}
${zbirno('Po odjelu', _izvGrupa(rows, r => _izvOdjelTxt(r.odjel) + (isAdm && !_izvSum ? '|' + (r.sumarija || '—') : '')), 'Odjel')}
<h2>Po danu</h2><table><thead><tr><th>Projektant</th><th>Aktivnost</th><th>Odjel/projekat</th>${isAdm ? '<th>Šumarija</th>' : ''}</tr></thead><tbody>${dani}</tbody></table>
<div class="footer"><span>ŠPD Unsko-sanske šume d.o.o. Bihać — Traktorske vlake</span><span>${_esc(_izvOpseg())} · ${_esc(r.label)}</span></div>
</body></html>`;
  _openOrDownloadReport(html, 'Izvjestaj_' + _izvMode + '_' + r.od);
}

// Tekstualni fajl: APK → sistemsko dijeljenje, preglednik → preuzimanje
function _izvFajl(ime, tip, sadrzaj, naslov) {
  try {
    if (window.AndroidShare?.shareFile) {
      const b = new TextEncoder().encode(sadrzaj); let s = '';
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      AndroidShare.shareFile(ime, 'data:' + tip + ';base64,' + btoa(s), naslov, naslov);
      return;
    }
    const url = URL.createObjectURL(new Blob([sadrzaj], { type: tip })), a = document.createElement('a');
    a.href = url; a.download = ime; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { showToast('⚠ Izvještaj nije uspio: ' + (e.message || 'nepoznato')); }
}

// ── PREGLED IZVJEŠTAJA ──────────────────────────────────────────────────────
// APK nema drugi prozor (window.open vraća null), pa se izvještaj ranije samo preuzimao
// kao .html. Sad se prikazuje u aplikaciji (shadow DOM: stil izvještaja ne dira aplikaciju
// i obrnuto) i štampa istim mostom kao karta. body.rep-on ostaje dok je pregled otvoren:
// Android priprema stranice tek kad se otvori sistemski prozor, ne u trenutku poziva.
let _repIme = '', _repHtml = '';
function _openOrDownloadReport(html, baseName) {
  _repZatvori();
  _repHtml = html;
  _repIme = String(baseName || 'izvjestaj').replace(/[^\w\-]+/g, '_').slice(0, 48) + '_' + fmtDateShort(new Date().toISOString()).replace(/\./g, '-');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script').forEach(x => x.remove());
  const stil = [...doc.querySelectorAll('style')].map(x => { const t = x.textContent; x.remove(); return t; }).join('\n').replace(/(^|[\s,{}])body(?=\s*[,{])/g, '$1.rep-tijelo');
  const ov = document.createElement('div');
  ov.id = 'rep-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Pregled izvještaja');
  ov.innerHTML = `<div class="rep-h"><b>${_escHtml(doc.title || 'Izvještaj')}</b><button type="button" aria-label="Zatvori izvještaj" onclick="_repNazad()"><svg class="ic"><use href="#ic-zatvori"/></svg></button></div><div class="rep-list"><div class="rep-papir"></div></div><div class="rep-dno"><button type="button" onclick="_repPodijeli()">Podijeli fajl</button><button type="button" class="g" onclick="_repStampaj()"><svg class="ic"><use href="#ic-stampaj"/></svg> Štampaj / PDF</button></div>`;
  const sh = ov.querySelector('.rep-papir').attachShadow({ mode: 'open' }), tijelo = document.createElement('div');
  tijelo.className = 'rep-tijelo'; tijelo.append(...doc.body.childNodes);
  const st = document.createElement('style');
  st.textContent = stil + '\n@media screen and (max-width:700px){.rep-tijelo{padding:16px 12px!important}.info{grid-template-columns:1fr 1fr!important}table{font-size:8.5pt!important}th,td{padding:4px 5px!important;overflow-wrap:anywhere}}';
  sh.append(st, tijelo);
  document.body.appendChild(ov);
  document.body.classList.add('rep-on');
  try { history.pushState({ rep: 1 }, ''); } catch (e) {}
}
function _repZatvori() {
  document.getElementById('rep-ov')?.remove();
  document.getElementById('rep-page')?.remove();
  document.body.classList.remove('rep-on');
}
function _repNazad() { if (history.state?.rep) { try { history.back(); return; } catch (e) {} } _repZatvori(); }
window.addEventListener('popstate', () => { if (document.getElementById('rep-ov')) _repZatvori(); });
function _repPodijeli() { _izvFajl(_repIme + '.html', 'text/html', _repHtml, 'Izvještaj'); }
function _repStampaj() {
  // Pravila @page iz shadow DOM-a ne važe za dokument
  if (!document.getElementById('rep-page')) { const s = document.createElement('style'); s.id = 'rep-page'; s.textContent = '@page{size:A4 portrait;margin:10mm}'; document.head.appendChild(s); }
  try {
    if (window.AndroidPrint?.print) AndroidPrint.print(_repIme, 'A4P'); else window.print();
  } catch (e) { showToast('⚠ Štampanje nije uspjelo: ' + (e?.message || e)); }
}
