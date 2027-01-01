// Vraćanje rezervne kopije koju pravi _exportFieldRecovery (glavni.js): JSON { version:1, uid, values }.
// Samo DODAJE ono čega na telefonu nema; postojeći zapis se nikad ne prepisuje. Ništa se ne šalje na server.
function _kopijaId(r) {
  // Vlaka: broj u odjelu, ne ID — ista vlaka prije i poslije slanja ima različit ID.
  if (r.nm && Array.isArray(r.pts)) return r.nm + '::' + (r.projekt_id || r.projektId || '');
  return String(r._qid || r.id || r.uuid || (r.type ? r.type + '::' + JSON.stringify(r.payload)
    : r.ts != null && r.la != null ? r.ts + '::' + r.la + '::' + r.lo : JSON.stringify(r)));
}
function _kopijaSpoji(ima, stize) {
  const ids = new Set(ima.map(_kopijaId));
  const novo = stize.filter(r => { if (!r || typeof r !== 'object') return false; const k = _kopijaId(r); if (ids.has(k)) return false; ids.add(k); return true; });
  return { svi: ima.concat(novo), novo: novo.length };
}
function _kopijaCitaj(tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch (e) { throw new Error('Fajl nije rezervna kopija ili je oštećen'); }
  if (!d || d.version !== 1 || !d.values || typeof d.values !== 'object') throw new Error('Fajl nije rezervna kopija ove aplikacije');
  if (d.uid !== sbUser?.id) throw new Error('Kopija pripada drugom korisniku');
  return d.values;
}
// Vraća { izmjene: Map(ključ → tekst), broj: {...} } — čisto poređenje, bez upisa.
function _kopijaPlan(v) {
  const niz = t => { try { const a = JSON.parse(t || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const izmjene = new Map(), broj = {};
  const spoji = (kljuc, ime, stize = niz(v[kljuc])) => {
    const s = _kopijaSpoji(niz(localStorage.getItem(kljuc)), stize);
    if (s.novo) { izmjene.set(kljuc, JSON.stringify(s.svi)); broj[ime] = (broj[ime] || 0) + s.novo; }
  };
  const dobra = r => r && Array.isArray(r.pts) && r.pts.every(p => p && Number.isFinite(p.la) && Number.isFinite(p.lo));
  spoji(LOCAL_VLAKE_KEY, 'vlaka', niz(v[LOCAL_VLAKE_KEY]).filter(dobra));
  spoji(_TRAG_REG_KEY, 'tragova');
  spoji(_MSR_REG_KEY, 'mjerenja');
  spoji(_TACKE_KEY, 'tačaka');
  spoji(_FOTO_KEY, 'slika (bez pune veličine)');
  spoji(_GUIDE_ROUTES_KEY, 'ruta');
  spoji(_OL.QUEUE, 'stavki za slanje');
  // Projekti su omotani u {ts, data}: bez njih vraćena vlaka ne bi imala svoj odjel.
  const pr = t => { try { const o = JSON.parse(t || 'null'); return Array.isArray(o?.data) ? o.data : []; } catch (e) { return []; } };
  for (const [k, ime] of [[_OL.PROJEKTI, 'projekata'], [_OL.DOZ_ODJELI, 'odjela doznake']]) {
    const p = _kopijaSpoji(pr(localStorage.getItem(k)), pr(v[k]));
    if (k && p.novo) { izmjene.set(k, JSON.stringify({ ts: Date.now(), data: p.svi })); broj[ime] = p.novo; }
  }
  if (v.tvlake_log && !localStorage.getItem('tvlake_log')) { izmjene.set('tvlake_log', v.tvlake_log); broj['dnevnik'] = 1; }
  return { izmjene, broj };
}
function _kopijaUpisi(izmjene) {
  const prije = new Map([...izmjene.keys()].map(k => [k, localStorage.getItem(k)]));
  try { for (const [k, t] of izmjene) localStorage.setItem(k, t); }
  catch (e) {
    for (const k of prije.keys()) localStorage.removeItem(k);          // prvo oslobodi, da se staro sigurno vrati
    for (const [k, t] of prije) if (t !== null) localStorage.setItem(k, t);
    throw new Error('Nema dovoljno memorije — ništa nije promijenjeno');
  }
}
async function vratiKopiju(file) {
  if (!file) return;
  try {
    if (recOn || _tragOn || _dozGpsOn) throw new Error('Prvo završi snimanje');
    const v = _kopijaCitaj(await file.text()), uid = sbUser.id, { izmjene, broj } = _kopijaPlan(v);
    const gps = v.fieldStore && !v.fieldStore.error ? v.fieldStore : null, nGps = (gps?.points || []).length;
    const opis = Object.entries(broj).map(([ime, n]) => ime === 'dnevnik' ? 'dnevnik rada' : ime + ': ' + n);
    if (nGps) opis.push('GPS tačaka doznake: ' + nGps);
    if (!opis.length) { showToast('Sve iz kopije je već na telefonu'); return; }
    if (!await _dlgConfirm('Nedostaje na telefonu i biće vraćeno —\n' + opis.join('\n') + '\n\nPostojeći zapisi se ne mijenjaju. Aplikacija se poslije toga ponovo otvara.', { title: 'Vrati rezervnu kopiju', okLabel: 'Vrati' })) return;
    if (sbUser?.id !== uid) throw new Error('Nalog je promijenjen');
    if (nGps || gps?.pending?.length) await FieldStore.importOwner(uid, gps);
    _kopijaUpisi(izmjene);
    location.reload();
  } catch (e) { showToast('⚠ Kopija nije vraćena: ' + (e.message || e)); }
}
function vratiKopijuIzaberi() {
  // bez accept: Android izbornik zna zasivjeti .json fajl
  const i = document.createElement('input'); i.type = 'file';
  i.onchange = () => vratiKopiju(i.files[0]);
  i.click();
}
