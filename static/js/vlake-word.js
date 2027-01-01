// "Dužina traktorskih vlaka" kao Word fajl, po obrascu firme (static/doc/vlake-obrazac.docx).
// Obrazac je zip bez kompresije, pa se čita i sastavlja bez biblioteke i bez interneta. U njemu su {{oznake}}:
// BLOK = jedan spisak (sve vlake ili jedna transportna zona, zasebna strana), PRVI/RED = red tabele.
'use strict';
(function (root) {
  const KLJUC = 'tvlake_transportne_zone_v1', RIM = ['I', 'II', 'III'], MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const $ = id => document.getElementById(id);
  let st = null;

  const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const popuni = (t, o) => t.replace(/\{\{([A-Z]+)\}\}/g, (m, k) => k in o ? xml(o[k]) : m);
  function dio(t, ime) {
    const a = t.indexOf('{{' + ime + '}}'), b = t.indexOf('{{/' + ime + '}}'), n = ime.length + 4;
    if (a < 0 || b < a) throw new Error('obrazac nema dio ' + ime);
    return [t.slice(0, a), t.slice(a + n, b), t.slice(b + n + 1)];
  }
  // zone: [{ zona:'I', redovi:[{nm, m}] }]; bez `zona` je jedan spisak bez naslova zone → word/document.xml. Čista funkcija.
  function dokument(t, zone) {
    const [prije, blok, poslije] = dio(t, 'BLOK');
    const strane = zone.map(z => {
      let [a, prvi, ost] = dio(blok, 'PRVI');
      if (!z.zona) { const o = a.indexOf('{{ZONA}}'), od = Math.max(a.lastIndexOf('<w:p>', o), a.lastIndexOf('<w:p ', o)); a = a.slice(0, od) + a.slice(a.indexOf('</w:p>', o) + 6); }
      const [b, red, c] = dio(ost, 'RED'), uk = z.redovi.reduce((s, r) => s + r.m, 0);
      const redovi = z.redovi.map((r, i) => popuni(i ? red : prvi, { RB: i + 1, VLAKA: r.nm, M: r.m })).join('');
      return popuni(a, { ZONA: z.zona }) + redovi + b + popuni(c, { UKUPNO: uk, PROSJEK: Math.round(uk / z.redovi.length) });
    });
    return prije + strane.join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>') + poslije;
  }
  function raspakuj(u) {
    const d = new DataView(u.buffer, u.byteOffset, u.byteLength), out = []; let o = 0;
    while (o + 30 < u.length && d.getUint32(o, true) === 0x04034b50) {
      if (d.getUint16(o + 8, true) !== 0) throw new Error('obrazac je kompresovan');
      const n = d.getUint32(o + 18, true), ni = d.getUint16(o + 26, true), x = d.getUint16(o + 28, true), p = o + 30 + ni + x;
      out.push({ name: new TextDecoder().decode(u.subarray(o + 30, o + 30 + ni)), data: u.slice(p, p + n) }); o = p + n;
    }
    return out;
  }
  async function napravi(podaci) {
    const r = await fetch('static/doc/vlake-obrazac.docx'); if (!r.ok) throw new Error('obrazac nije dostupan');
    const f = raspakuj(new Uint8Array(await r.arrayBuffer())), tx = d => new TextDecoder().decode(d), bin = s => new TextEncoder().encode(s);
    for (const x of f) {
      if (x.name === 'word/document.xml') x.data = bin(dokument(tx(x.data), podaci.zone));
      else if (x.name === 'word/header1.xml') x.data = bin(popuni(tx(x.data), { ODJEL: podaci.odjel, GJ: podaci.gj }));
    }
    return _zipStore(f);
  }

  // ── Podaci ─────────────────────────────────────────────────────────────────
  const citaj = () => { try { const o = JSON.parse(localStorage.getItem(KLJUC) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  // Krak je u zoni svoje vlake dok mu se ne izabere druga (npr. izlazi na drugi put).
  function zona(nm) {
    for (let n = String(nm); n; n = n.includes('.') ? n.slice(0, n.lastIndexOf('.')) : '') if (RIM.includes(st.zone[n])) return st.zone[n];
    return 'I';
  }
  function redovi(pid) {
    const sve = _projektVlakeRows(pid).filter(r => (r.pts || []).length >= 2);
    return _vlakeStablo(sve).map(({ r, d }) => { const l = _vlDoLagera(r, sve); return { nm: r.nm || '?', d, svoj: l.svoj, uz: l.uz, m: Math.round(l.uk) }; });
  }
  const poZonama = () => RIM.map(z => ({ zona: z, redovi: st.red.filter(r => zona(r.nm) === z) })).filter(z => z.redovi.length);
  // Zone su izbor: bez njih je sve jedan spisak. Projekat kojem su zone već određene ostaje na zonama.
  const imaZone = () => st.zone._po ?? Object.keys(st.zone).length > 0;
  const spiskovi = () => imaZone() ? poZonama() : [{ redovi: st.red }];

  // ── Prozor ─────────────────────────────────────────────────────────────────
  function otvori(pid) {
    const p = (_projekti || []).find(x => x.id === pid); if (!p) { showToast('Projekat nije pronađen'); return; }
    const red = redovi(pid); if (!red.length) { showToast('Projekat još nema vlaka'); return; }
    st = { pid, red, zone: { ...(citaj()[pid] || {}) }, odjel: String(p.odjel || '').replace(/^odjel\s*/i, ''), gj: String(p.gj || '').replace(/^g\.?\s*j\.?\s*/i, '') };
    zatvori(true);
    const e = document.createElement('div'); e.id = 'vw-bg'; e.className = 'vw-bg';
    e.innerHTML = `<div class="vw" role="dialog" aria-modal="true" aria-label="Dužina vlaka, Word"><div class="vw-h"><div><b>Dužina traktorskih vlaka</b><small>Word fajl po obrascu projekta</small></div><button type="button" class="vw-x" onclick="VlakeWord.zatvori()" aria-label="Zatvori">✕</button></div>
      <div class="vw-p"><label>Odjel<input id="vw-odjel" maxlength="30" value="${_escHtml(st.odjel)}"></label><label>Gosp. jedinica<input id="vw-gj" maxlength="60" value="${_escHtml(st.gj)}"></label></div>
      <div class="vw-n" role="group" aria-label="Kako se računa"><button type="button" data-n="0" onclick="VlakeWord.nacin(false)">Bez zona<small>sve vlake zajedno</small></button><button type="button" data-n="1" onclick="VlakeWord.nacin(true)">Transportne zone<small>odvojen spisak za svaku</small></button></div>
      <div class="vw-l" id="vw-l"></div><div class="vw-u" id="vw-u"></div>
      <div class="vw-b">${root.AndroidShare?.shareFile ? '<button type="button" class="vw-s" onclick="VlakeWord.izvezi(true)">Pošalji</button>' : ''}<button type="button" class="vw-g" onclick="VlakeWord.izvezi(false)">Sačuvaj Word</button></div></div>`;
    e.addEventListener('click', x => { if (x.target === e) zatvori(); });
    e.addEventListener('keydown', x => { x.stopPropagation(); if (x.key === 'Escape') zatvori(); });
    document.body.appendChild(e); crtaj();
  }
  function zatvori(samo) { $('vw-bg')?.remove(); if (!samo) st = null; }
  function crtaj() {
    const l = $('vw-l'), sk = l.scrollTop, po = imaZone();
    l.classList.toggle('po-zonama', po); document.querySelectorAll('.vw-n button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.n === '1') === po)));
    l.innerHTML = st.red.map((r, i) => `<div class="vw-r${r.d ? ' k' : ''}" style="--d:${Math.min(r.d, 3)}"><b>${_escHtml(r.nm)}</b><span>${r.uz ? Math.round(r.svoj) + ' + ' + Math.round(r.uz) : ''}</span><strong>${r.m} m</strong>${po ? `<span class="vw-z" role="group" aria-label="Transportna zona za ${_escHtml(r.nm)}">${RIM.map(z => `<button type="button" aria-pressed="${zona(r.nm) === z}" onclick="VlakeWord.zona(${i},'${z}')">${z}</button>`).join('')}</span>` : ''}</div>`).join('');
    l.scrollTop = sk;
    $('vw-u').innerHTML = spiskovi().map(z => { const u = z.redovi.reduce((s, r) => s + r.m, 0); return `<div><b>${z.zona ? 'Zona ' + z.zona : 'Ukupno'}</b> ${u} m · vlaka i krakova ${z.redovi.length} · STDP ${Math.round(u / z.redovi.length)} m</div>`; }).join('');
  }
  function postaviZonu(i, z) {
    const nm = st.red[i].nm; st.zone[nm] = z;
    if (!st.red[i].d) for (const k of Object.keys(st.zone)) if (k.startsWith(nm + '.') && st.zone[k] === z) delete st.zone[k];
    zapamti();
  }
  function nacin(po) { st.zone._po = !!po; zapamti(); }
  function zapamti() {
    try { const o = citaj(); o[st.pid] = st.zone; localStorage.setItem(KLJUC, JSON.stringify(o)); } catch (e) {}
    crtaj();
  }
  async function izvezi(posalji) {
    const odjel = $('vw-odjel').value.trim(), gj = $('vw-gj').value.trim();
    if (!odjel) { $('vw-odjel').focus(); showToast('Upiši odjel, stoji u zaglavlju'); return; }
    const ime = 'Duzina_vlaka_' + odjel.replace(/[^\p{L}\p{N}-]+/gu, '_') + '.docx';
    try {
      const u = await napravi({ odjel, gj, zone: spiskovi() });
      if (posalji) { root.AndroidShare.shareFile(ime, 'data:' + MIME + ';base64,' + _bajtiUBase64(u), 'Dužina vlaka, odjel ' + odjel, ''); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: MIME })); a.download = ime; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    } catch (e) { showToast('⚠ Word fajl nije napravljen: ' + (e?.message || e)); }
  }
  root.VlakeWord = { otvori, zatvori, zona: postaviZonu, nacin, izvezi, napravi, dokument, raspakuj };
})(window);
