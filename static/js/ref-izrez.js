/* Referentna karta: ocrtavanje odjela na učitanoj slici (v7.2.6). Slika preko cijelog ekrana: jedan prst stavlja ili
   vuče ugao, dva prsta uvećavaju. Slika se ne reže; pamti se samo oblik, pa se izbor uvijek može promijeniti.
   Vlake idu i van odjela, do kamionskog puta (v7.2.9): oko ocrtanog odjela ostaje pojas papira, ili se ocrta šire područje. */
globalThis.RefIzrez = (() => {
  'use strict';
  let e = null;
  const OKO = [[0, 'Bez papira oko'], [100, '100 m'], [200, '200 m'], [300, '300 m'], [500, '500 m'], [-1, 'Cijeli papir']];
  /* → { t, sirok, oko }: t = niz [x,y] u pikselima slike ([] = cijela slika), oko = metara papira oko odjela; null = bez promjene */
  function otvori({ img, w, h, tacke, naslov, sirok, oko }) {
    if (e) return Promise.resolve(null);
    return new Promise(ok => {
      let t = (tacke || []).map(p => [...p]), ist = [], v = { s: 1, x: 0, y: 0 }, min = .05, g = null; const prsti = new Map(), prije = document.activeElement;
      const mis = matchMedia('(hover:hover) and (pointer:fine)').matches;
      e = document.createElement('div'); e.id = 'rk-izrez'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Ocrtaj odjel na slici');
      e.innerHTML = `<div class="rki-h"><b>Ocrtaj odjel</b><span></span><button type="button" class="rk-close" aria-label="Zatvori ocrtavanje"><svg class="ic"><use href="#ic-zatvori"/></svg></button></div>
        <div class="rki-p"><svg aria-hidden="true"></svg><canvas hidden></canvas></div>
        <div class="rki-d"><div class="rki-v" role="group" aria-label="Šta ocrtavaš"><button type="button" data-v="">Granica odjela</button><button type="button" data-v="1">Šire, do puta</button></div><label class="rki-o"><span>Vidi se i papir oko odjela</span><select>${OKO.map(o => `<option value="${o[0]}"${o[0] === oko ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label><p aria-live="polite"></p><div class="rk-tr"><button type="button" data-a="vrati">↶ Vrati</button><button type="button" data-a="sve">Cijela slika</button><button type="button" data-a="ok" class="g">Gotovo</button></div></div>`;
      document.body.appendChild(e);
      const P = e.querySelector('.rki-p'), S = e.querySelector('svg:not(.ic)'), C = e.querySelector('canvas'), dug = a => e.querySelector(`[data-a=${a}]`), I = new Image(); I.src = img.src; I.alt = ''; I.draggable = false; I.style.width = w + 'px'; P.prepend(I);
      e.querySelector('.rki-h span').textContent = naslov || '';
      const ekr = p => [p[0] * v.s + v.x, p[1] * v.s + v.y], sl = p => [(p[0] - v.x) / v.s, (p[1] - v.y) / v.s], ogr = p => [Math.max(0, Math.min(w, p[0])), Math.max(0, Math.min(h, p[1]))];
      const mj = x => { const r = P.getBoundingClientRect(); return [(x.clientX - r.left) * P.clientWidth / r.width, (x.clientY - r.top) * P.clientHeight / r.height]; };
      function crtaj() {
        I.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`; const q = t.map(ekr), W = P.clientWidth, V = P.clientHeight, s = q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1));
        S.innerHTML = (q.length > 2 ? `<path class="z" d="M-9 -9H${W + 9}V${V + 9}H-9ZM${s.join('L')}Z"/><path class="k" d="M${s.at(-1)}L${s[0]}"/>` : '') + (q.length > 1 ? `<path class="o" d="M${s.join('L')}"/><path class="l" d="M${s.join('L')}"/>` : '') + q.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${g?.i === i ? 11 : 8}"/>`).join('');
        e.querySelector('.rki-d p').textContent = t.length < 3 ? (t.length ? 'Još ' + (3 - t.length) + (t.length === 1 ? ' ugla' : ' ugao') + ' najmanje. ' : sirok ? 'Ocrtaj sve što treba vidjeti, i vlake do puta. ' : 'Dodirni uglove odjela redom ukrug. ') + (mis ? 'Točkić uvećava sliku, desno dugme je pomjera.' : 'Dva prsta uvećavaju sliku.') : 'Uglova: ' + t.length + '. Ugao se povlači, a dodir na liniju dodaje novi.';
        e.querySelector('.rki-h b').textContent = sirok ? 'Ocrtaj područje' : 'Ocrtaj odjel'; e.querySelector('.rki-o').hidden = !!sirok; e.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', !!b.dataset.v === !!sirok));
        dug('vrati').disabled = !ist.length; dug('ok').disabled = t.length < 3;
      }
      function lupa(p) {
        C.hidden = !p; if (!p) return; const d = 132, dpr = Math.min(2, devicePixelRatio || 1), x = C.getContext('2d'), Q = Math.max(v.s * 2.5, .6), c = sl(p); if (C.width !== d * dpr) C.width = C.height = d * dpr;
        C.style.left = (p[0] > P.clientWidth / 2 ? 10 : P.clientWidth - d - 18) + 'px'; C.style.top = '10px';
        x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#0f1a2e'; x.fillRect(0, 0, d, d); x.save(); x.translate(d / 2, d / 2); x.scale(Q, Q); x.translate(-c[0], -c[1]); x.drawImage(I, 0, 0, w, h);
        if (t.length > 1) { x.beginPath(); t.forEach((a, i) => i ? x.lineTo(...a) : x.moveTo(...a)); x.strokeStyle = 'rgba(234,88,12,.8)'; x.lineWidth = 2 / Q; x.stroke(); } x.restore();
        for (const [b, l] of [['#fff', 4], ['#ea580c', 2]]) { x.beginPath(); x.moveTo(d / 2 - 15, d / 2); x.lineTo(d / 2 + 15, d / 2); x.moveTo(d / 2, d / 2 - 15); x.lineTo(d / 2, d / 2 + 15); x.strokeStyle = b; x.lineWidth = l; x.stroke(); }
      }
      function uklopi() { const W = P.clientWidth, V = P.clientHeight; min = Math.min(W / w, V / h) * .95; v = { s: min, x: (W - w * min) / 2, y: (V - h * min) / 2 }; crtaj(); }
      const zum = (p, f) => { const s = Math.max(min * .8, Math.min(6, v.s * f)), c = sl(p); v = { s, x: p[0] - c[0] * s, y: p[1] - c[1] * s }; };
      const pazi = () => { const m = 60; v.x = Math.max(m - w * v.s, Math.min(P.clientWidth - m, v.x)); v.y = Math.max(m - h * v.s, Math.min(P.clientHeight - m, v.y)); };
      function dolje(x) {
        if (x.pointerType === 'mouse' && x.button === 1) return; x.preventDefault(); P.setPointerCapture(x.pointerId); const p = mj(x); prsti.set(x.pointerId, p);
        if (prsti.size > 1 || x.button === 2) { if (g?.i != null) { t = g.t0; lupa(null); } g = { slika: true }; crtaj(); return; }
        const q = t.map(ekr), t0 = t.map(a => [...a]); let i = -1, d0 = 24; q.forEach((a, j) => { const d = Math.hypot(a[0] - p[0], a[1] - p[1]); if (d < d0) { d0 = d; i = j; } });
        let pom = [0, 0]; if (i >= 0) pom = [q[i][0] - p[0], q[i][1] - p[1]];
        else {
          let na = t.length; if (t.length > 2) { let d1 = 16; q.forEach((a, j) => { const b = q[(j + 1) % q.length], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, f = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)), d = Math.hypot(a[0] + (b[0] - a[0]) * f - p[0], a[1] + (b[1] - a[1]) * f - p[1]); if (d < d1) { d1 = d; na = j + 1; } }); }
          t.splice(na, 0, ogr(sl(p))); i = na;
        }
        g = { i, t0, pom, id: x.pointerId }; crtaj(); lupa(ekr(t[i]));
      }
      function mice(x) {
        if (!prsti.has(x.pointerId) || !g) return; const a = prsti.get(x.pointerId), p = mj(x);
        if (g.slika) {
          const d = [...prsti].find(([id]) => id !== x.pointerId)?.[1]; prsti.set(x.pointerId, p);
          if (d) { const l0 = Math.hypot(a[0] - d[0], a[1] - d[1]), l1 = Math.hypot(p[0] - d[0], p[1] - d[1]); if (l0 > 4 && l1 > 4) zum([(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], l1 / l0); v.x += (p[0] - a[0]) / 2; v.y += (p[1] - a[1]) / 2; } else { v.x += p[0] - a[0]; v.y += p[1] - a[1]; }
          pazi(); crtaj(); return;
        }
        prsti.set(x.pointerId, p); if (x.pointerId !== g.id) return; t[g.i] = ogr(sl([p[0] + g.pom[0], p[1] + g.pom[1]])); crtaj(); lupa(ekr(t[g.i]));
      }
      function gore(x) {
        if (!prsti.delete(x.pointerId) || !g) return;
        if (g.slika) { if (!prsti.size) g = null; return; }
        if (x.type === 'pointercancel') t = g.t0; else if (JSON.stringify(g.t0) !== JSON.stringify(t)) ist.push(g.t0); g = null; lupa(null); crtaj();
      }
      P.addEventListener('pointerdown', dolje); P.addEventListener('pointermove', mice); P.addEventListener('pointerup', gore); P.addEventListener('pointercancel', gore); P.addEventListener('contextmenu', x => x.preventDefault());
      P.addEventListener('wheel', x => { x.preventDefault(); zum(mj(x), Math.exp(-Math.max(-480, Math.min(480, x.deltaY)) * .002)); pazi(); crtaj(); }, { passive: false });
      const tipka = x => { if (x.key === 'Escape') { x.stopImmediatePropagation(); x.preventDefault(); kraj(null); } else if (x.key === 'Backspace' || x.key === 'Delete' || (x.ctrlKey && x.key === 'z')) { x.stopImmediatePropagation(); x.preventDefault(); nazad(); } };
      const nazad = () => { if (ist.length && !g) { t = ist.pop(); crtaj(); } };
      function kraj(r) { const o = +e.querySelector('select').value; removeEventListener('keydown', tipka, true); removeEventListener('resize', uklopi); e.remove(); e = null; prije?.focus?.({ preventScroll: true }); ok(r && { t: r, sirok: !!sirok && r.length > 0, oko: o }); }
      addEventListener('keydown', tipka, true); addEventListener('resize', uklopi);
      e.querySelector('.rk-close').onclick = () => kraj(null); dug('vrati').onclick = nazad; e.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { sirok = !!b.dataset.v; uklopi(); }); dug('sve').onclick = () => kraj([]); dug('ok').onclick = () => kraj(t); uklopi(); dug('sve').focus({ preventScroll: true });
    });
  }
  return { otvori, otvoren: () => !!e };
})();
