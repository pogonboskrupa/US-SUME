// Ispravljanje vlaka kolega u svom projektu (v6.7.8). Smije vlasnik projekta i admin; zapis i metri ostaju autoru.
// Dok je Studio otvoren, vlake kolega stoje među mojim (vlake[]) sa oznakom _tudja, pa svi alati rade isto.
// Van Studija su samo pregled. Upis nikad ne ide putem mojih vlaka, nego kroz operaciju uredi_vlaku.
'use strict';
(function (root) {
  const POLJA = ['nm', 'br', 'kr', 'strana', 'lager', 'lager_pt', 'na_putu', 'pts'];
  let drzim = null;   // { uid, pid, l: [{ v, e, kljuc }] }
  const projekat = id => (_projekti || []).find(p => p.id === id);
  function smije(p) {
    if (typeof p === 'string') p = projekat(p);
    return !!(p && sbUser && sbProfile && !isSpdField() && (p.korisnik_id === sbUser.id || sbProfile.is_admin));
  }
  // Adminu su ovdje i njegove vlastite vlake: nadzorni nalog nema „moje“ vlake.
  const kolegine = pid => Object.entries(kolegeVlakeMap || {}).filter(([, e]) => e.projektId === pid && e.sbId && e.pts?.length > 1);
  const ima = pid => smije(pid) && (kolegine(pid).length > 0 || !!drzim && drzim.pid === pid && drzim.l.length > 0);
  const drzi = id => !!drzim && drzim.l.some(x => x.v.sbId === id);
  const polja = v => ({ nm: v.nm, br: v.br, kr: v.kr, ...(v._tudja.strana ? { strana: v.strana || null } : {}), lager: v.lager || null, lager_pt: v.lagerPt || null, na_putu: !!v.naPutu, pts: v.pts });

  function uzmi(pid) {
    if (drzim) vrati(true);
    if (!smije(pid)) return;
    const l = [];
    for (const [kljuc, e] of kolegine(pid)) {
      _removeVlakaMapLayers(e); delete kolegeVlakeMap[kljuc];
      const nm = e.nm || kljuc.split('::').slice(1).join('::'), dio = nm.split('.');
      const i = _vsdKreiraj(nm, e.br ?? (parseInt(dio[0].replace(/\D/g, ''), 10) || 0), e.kr ?? dio.length - 1, e.strana || null, e.color || getBojaVlake(), -1), v = vlake[i];
      Object.assign(v, { sbId: e.sbId, rev: e.rev ?? null, projektId: pid, projektantIme: e.ime || 'Kolega', lager: e.lager || '', lagerPt: e.lagerPt || null, naPutu: !!e.na_putu, pts: e.pts.map(p => ({ ...p })) });
      delete v.junctionOnParent;
      v._tudja = { uid: e.korisnikId, ime: e.ime || 'Kolega', strana: 'strana' in e };
      v._tudja.zadnje = JSON.stringify(polja(v));
      v.poly.setLatLngs(v.pts.map(p => [p.la, p.lo]));
      l.push({ v, e, kljuc });
    }
    drzim = { uid: sbUser.id, pid, l };
    l.forEach(x => updateVlakaLabel(vlake.indexOf(x.v)));
  }

  // Kraj uređivanja: vlake kolega se vraćaju u pregled sa zadnjim izgledom.
  function vrati(tiho) {
    const d = drzim; if (!d) return; drzim = null;
    const isti = sbUser?.id === d.uid, akt = actI !== null ? vlake[actI] : null;
    for (const { v, e } of d.l) {
      const i = vlake.indexOf(v); if (i < 0) continue;
      if (isti) snimi(v);
      // Moj krak na koleginoj vlaci: matična više nije među mojim vlakama.
      vlake.forEach(x => { if (!x._tudja && x.kr > 0 && _parentOf(x) === i) delete x.junctionOnParent; });
      _removeVlakaMapLayers(v); vlake.splice(i, 1); _vlakaTajmeriPomjeri(i);
      if (!isti || _aktivniProjektId !== d.pid) continue;
      Object.assign(e, { nm: v.nm, br: v.br, kr: v.kr, strana: v.strana, lager: v.lager, lagerPt: v.lagerPt, na_putu: v.naPutu, pts: v.pts, rev: v.rev });
      e.poly.setLatLngs(v.pts.map(p => [p.la, p.lo])); e.labels = _placeLabelMarkers(v.pts, v.nm, 498); e.labels.forEach(m => kolegeLabels.push(m));
      kolegeVlakeMap[v._tudja.uid + '::' + v.nm] = e;
    }
    actI = akt && vlake.includes(akt) ? vlake.indexOf(akt) : null;
    if (!isti) return;
    rndList(); updProjStats(); _updVlakeMapVisibility();
    if (!tiho) sbLoadKolegeVlake();
  }

  // Izmjena ide u red za slanje samo kad se nešto stvarno promijenilo. false = nije sačuvano.
  function snimi(v) {
    if (!sbUser || !v._tudja || v.pts.length < 2) return;
    const p = polja(v), s = JSON.stringify(p);
    if (s === v._tudja.zadnje) return;
    if (!_OL.enqueue({ type: 'uredi_vlaku', payload: { ...JSON.parse(s), id: v.sbId, projekt_id: v.projektId, autor: v._tudja.ime }, knownRev: v.rev ?? null })) return false;
    v._tudja.zadnje = s;
  }

  // Moje neposlane ispravke preko redova sa servera ili iz keša.
  function preklopi(rows) {
    if (!rows?.length) return rows || [];
    const q = _lsJsonMemo(_OL.QUEUE), op = new Map((Array.isArray(q) ? q : []).filter(o => o.type === 'uredi_vlaku' && (!o._uid || o._uid === sbUser?.id)).map(o => [o.payload.id, o]));
    if (!op.size) return rows;
    return rows.map(r => { const o = r.id && op.get(r.id); if (!o) return r; const n = { ...r }; POLJA.forEach(k => { if (k in o.payload) n[k] = o.payload[k]; }); return n; });
  }

  // ── Slanje ─────────────────────────────────────────────────────────────────
  async function posalji(op) {
    const p = {}; POLJA.forEach(k => { if (k in op.payload) p[k] = op.payload[k]; });
    const id = op.payload.id, ko = op.payload.autor || 'Kolega';
    const red = () => sb.from('vlake').select('id,rev,updated_at,' + POLJA.join(',')).eq('id', id).maybeSingle();
    const upis = rev => sb.rpc('uredi_vlaku_projekta', { p_id: id, p_rev: rev, p });
    // Autor ju je u međuvremenu obrisao: ispravka nema šta da mijenja, a server to javlja kao da nemam pravo.
    const nestala = () => { showToast(ko + ' je obrisao/la vlaku ' + p.nm + '. Tvoja ispravka zato nije poslana.'); return null; };
    let r = op.knownRev == null ? { data: { konflikt: true } } : await upis(op.knownRev);
    if (!r.error && r.data?.konflikt) {
      const s = await red(); if (s.error) return s.error;
      if (!s.data) return nestala();
      // Izgubljen odgovor: na serveru je već ova ili moja ranija verzija.
      const ista = x => { const y = {}; POLJA.forEach(k => { if (k in x) y[k] = x[k]; }); return _vlakaIstiSadrzaj(y, s.data); };
      if (ista(p)) r = { data: s.data };
      else if ((op._prevPayloads || []).some(ista)) r = await upis(s.data.rev);
      else return { code: 'LOCAL_CONFLICT', message: ko + ' ima noviju verziju vlake ' + p.nm + ' na serveru. Odbaci ovu ispravku pa je uredi ponovo.' };
    }
    if (r.error?.code === '42501' && !/Nemaš pristup/.test(r.error.message || '')) { const s = await red(); if (!s.error && !s.data) return nestala(); }
    if (r.error) return r.error.code === 'PGRST202' ? { code: 'PGRST202', message: 'Na serveru još nije uključeno ispravljanje vlaka kolega (20261228_uredi_vlaku_projekta.sql)' } : r.error;
    if (!r.data || r.data.rev == null || r.data.konflikt) return { code: 'NO_CONFIRMATION', message: 'Server nije potvrdio ispravku vlake' };
    if (sbUser?.id === op._uid || !op._uid) potvrdjeno(op, p, r.data);
    return null;
  }
  function potvrdjeno(op, p, s) {
    const id = op.payload.id, n = { rev: s.rev, updated_at: s.updated_at };
    for (const x of [...Object.values(kolegeVlakeMap || {}).filter(e => e.sbId === id), ...(drzim?.l || []).filter(y => y.v.sbId === id).map(y => y.v)]) x.rev = s.rev;
    try {
      const q = _OL.loadQueue(true); let dalje = false;
      q.forEach(o => { if (o.type === 'uredi_vlaku' && o.payload.id === id && o._qid !== op._qid) { o.knownRev = s.rev; dalje = true; } });
      if (dalje) localStorage.setItem(_OL.QUEUE, JSON.stringify(q));
      const all = JSON.parse(localStorage.getItem(_KVC_KEY) || '{}'), kes = all[op.payload.projekt_id] || {};
      for (const [k, r] of Object.entries(kes)) if (r.id === id) { delete kes[k]; kes[r.korisnik_id + '::' + p.nm] = { ...r, ...p, ...n }; localStorage.setItem(_KVC_KEY, JSON.stringify(all)); break; }
    } catch (e) { console.warn('Keš vlaka kolega nije osvježen', e); }
  }

  // Iz prozora vlake, sa karte i iz tabele: otvori Studio na toj vlaci.
  function otvori(id) {
    if (recOn || _tragOn) { showToast('Prvo završi snimanje'); return; }
    closeVlakaPopup(); vlakeStudioUredi(null, id);
  }
  root.TudjeVlake = { smije, ima, drzi, uzmi, vrati, snimi, preklopi, posalji, otvori, aktivno: () => !!drzim };
})(window);
