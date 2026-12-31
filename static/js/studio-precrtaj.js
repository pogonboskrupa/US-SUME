// Studio „Nacrtaj vlake”: precrtavanje vlaka sa referentne (papirne) karte, prstom ili mišem (v7.2.7).
// Potez ide istim putem kao slobodna ruka (StudioD.potez), pa ga Poništi vraća odjednom.
'use strict';
(function (root) {
  let ukl = false, karta = null, radim = false, kliz = null;
  const prsti = new Set(); let gesta = null;
  const esc = s => _escHtml(String(s)), nadji = () => RefKarta.karte().find(k => k.id === karta && k.vis) || null;
  const crta = () => ukl && _vsdOn && _vsdPen && !_vsdLagerMod;

  function html() {
    if (!_vsdOn) return '';
    const k = ukl && nadji();
    if (!k) return `<button type="button" class="vsd-b vsd-pre-b" onclick="StudioP.pali()" title="Vuci po liniji vlake na papirnoj karti">🗺 Precrtaj s referentne karte</button>`;
    return `<div class="vsd-pre"><div><b>Precrtavanje</b><small>${_vsdPen ? (root.matchMedia('(pointer:coarse)').matches ? 'Vuci prstom po liniji. Dva prsta pomjeraju kartu.' : 'Vuci mišem po liniji. Srednje dugme pomjera kartu.') : '＋ Nova, krak ili Nastavi, pa vuci po papiru.'}</small></div>
      <button type="button" class="vsd-b" onclick="StudioP.ugasi()">Ugasi</button>
      <label>Papir <input type="range" min="10" max="100" value="${k.opa}" oninput="RefKarta.opa('${esc(k.id)}',this.value)" aria-label="Providnost papira"></label></div>`;
  }
  async function pali() {
    if (radim || !_vsdOn) return; radim = true;
    try {
      const { karta: k, ima } = await RefKarta.zaPrecrtavanje(); if (!_vsdOn) return;
      if (!k) {
        const t = ima ? 'Referentna karta „' + ima.naziv + '” još nije namještena na teren, pa bi vlake bile na pogrešnom mjestu.' : 'Prvo učitaj sliku papirne karte sa ucrtanim vlakama.';
        if (!await _dlgConfirm(t + ' Poslije se vrati u Nacrtaj vlake.', { title: 'Precrtavanje s papira', okLabel: ima ? 'Namjesti kartu' : 'Učitaj kartu' }) || !_vsdOn) return;
        vlakeStudioClose(); if (ima) RefKarta.poravnaj(ima.id); else openRefKartaPanel(); return;
      }
      const v = RefKarta.projekti(k);
      if (v.akt && !v.dobar && !await _dlgConfirm('Papir „' + k.naziv + '” je za odjel ' + k.odjel + ', a crtaš u projekat ' + RefKarta.nazivProj(v.akt) + '. Precrtati ipak u njega?', { title: 'Drugi odjel', okLabel: 'Precrtaj' })) return;
      if (!_vsdOn) return;
      await RefKarta.spremi(k.id); if (!_vsdOn || !k.vis) return;
      karta = k.id; ukl = true; document.body.classList.add('vsd-precrt'); root.StudioD?.nacin('prava');
      _vsdRender(); if (_vsdSel === null) await _vsdNova();
    } finally { radim = false; }
  }
  function ugasi() { if (!ukl) return; otkazi(); ukl = false; karta = null; document.body.classList.remove('vsd-precrt'); if (_vsdOn) _vsdRender(); }

  // ── Potez ──
  const naKarti = e => e.target.closest?.('#map') && !e.target.closest('button,input,a,label,.leaflet-control,.leaflet-popup,.vsd-h,.vsd-m');
  function mjesto(e) { const r = map.getContainer().getBoundingClientRect(), s = map.getSize(); return L.point((e.clientX - r.left) * s.x / r.width, (e.clientY - r.top) * s.y / r.height); }
  function otkazi() { if (gesta) { gesta = null; StudioD.potez.otkazi(); } RefKarta.lupa(null); document.body.classList.remove('vsd-vuce'); }
  function dolje(e) {
    if (!crta() || _vsdPitam || !naKarti(e)) return;
    if (e.pointerType === 'mouse') { if (e.button === 1) { e.preventDefault(); kliz = { id: e.pointerId, p: mjesto(e) }; return; } if (e.button || e.shiftKey) return; }
    else { prsti.add(e.pointerId); if (prsti.size > 1) { otkazi(); return; } }   // drugi prst: karta se pomjera i zumira, započeti potez se odbacuje
    const p = mjesto(e); gesta = { id: e.pointerId, dodir: e.pointerType !== 'mouse', t: [p] }; StudioD.potez.od(map.containerPointToLatLng(p), p);
  }
  function mice(e) {
    if (kliz && e.pointerId === kliz.id) { const p = mjesto(e), d = kliz.p.subtract(p); if (d.x || d.y) map.panBy(d, { animate: false }); kliz.p = p; return; }
    if (!gesta || e.pointerId !== gesta.id) return; if (!crta()) { otkazi(); return; }
    e.preventDefault(); const p = mjesto(e);
    if (StudioD.potez.do(map.containerPointToLatLng(p), p)) { document.body.classList.add('vsd-vuce'); gesta.t.push(p); if (gesta.dodir) RefKarta.lupa(p, gesta.t); }
  }
  function gore(e) {
    prsti.delete(e.pointerId); if (kliz && e.pointerId === kliz.id) { kliz = null; return; }
    if (!gesta || e.pointerId !== gesta.id) return;
    if (e.type === 'pointercancel') { otkazi(); return; }
    gesta = null; RefKarta.lupa(null); document.body.classList.remove('vsd-vuce'); StudioD.potez.kraj();
  }
  document.addEventListener('pointerdown', dolje, true); document.addEventListener('pointermove', mice, { capture: true, passive: false });
  document.addEventListener('pointerup', gore, true); document.addEventListener('pointercancel', gore, true);

  root.StudioP = { html, pali, ugasi, crta, prebaci: () => ukl ? ugasi() : pali(), provjeri: () => { if (ukl && !nadji()) ugasi(); }, kraj: () => { ugasi(); prsti.clear(); kliz = null; } };
})(window);
