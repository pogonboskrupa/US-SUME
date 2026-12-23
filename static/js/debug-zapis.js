// Zapis grešaka: učitava se PRIJE ostalog koda, da uhvati i grešku pri pokretanju. Svaka greška se pamti na
// telefonu (i poslije ponovnog otvaranja) sa mjestom u kodu, verzijom, ekranom i onim što se dešavalo prije nje.
// Dok nema greške ne piše se ništa. Prikaz: Debug → Greške; izvještaj: Debug i Meni → Dijagnostika.
const DebugZapis = (() => {
  const KLJUC = 'tvlake_greske_v1', NAJVISE = 20;
  const koraci = [], upoz = [], uSesiji = [];
  let zadnji = 0;
  const kratko = (x, n) => { const s = String(x ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  function ucitaj() { try { const a = JSON.parse(localStorage.getItem(KLJUC) || '[]'); return Array.isArray(a) ? a.filter(x => x && x.m) : []; } catch (e) { return []; } }
  function spremi(a) { try { localStorage.setItem(KLJUC, JSON.stringify(a.slice(0, NAJVISE))); } catch (e) {} }
  // „glavni.js:18077 _vlakaProcessGpsPoint“ — prvi red steka koji je naš kod, ne biblioteka
  function mjesto(stek) {
    for (const r of String(stek || '').split('\n')) {
      const m = r.match(/(?:at\s+(?:async\s+)?([\w$.<>]+)\s+\()?[^\s()]*?([\w.-]+\.(?:js|html))(?:\?[^:)]*)?:(\d+)/);
      if (m && !/\.min\.js$|^(proj4|jsQR|sql-wasm|qrcode-gen|debug-zapis)\.js$/.test(m[2])) return m[2] + ':' + m[3] + (m[1] && m[1] !== '<anonymous>' ? ' ' + m[1] : '');
    }
    return '';
  }
  function korak(t) { koraci.push([Date.now(), kratko(t, 90)]); if (koraci.length > 30) koraci.shift(); }
  function greska(vrsta, poruka, stek, gdje) {
    try {
      const m = kratko(poruka, 220) || 'nepoznata greška', g = mjesto(stek) || gdje || '';
      if (/^ResizeObserver loop/.test(m)) return;           // poruka preglednika, ne greška aplikacije
      const sad = Date.now();
      uSesiji.push({ t: Math.round(performance.now() / 1000), v: vrsta, m: m + (g ? ' @' + g : '') }); if (uSesiji.length > 20) uSesiji.shift();
      const a = ucitaj(), i = a.findIndex(x => x.m === m && x.g === g), st = i >= 0 ? a.splice(i, 1)[0] : { m, g, n: 0, prvi: sad };
      st.n++;
      // ista greška u petlji: broji se, ali na disk ide najviše svake 2 s
      if (st.n > 3 && sad - zadnji < 2000) return;
      zadnji = sad;
      st.zad = sad; st.vrsta = vrsta;
      st.ver = typeof APP_VER !== 'undefined' ? APP_VER : '';
      st.tab = typeof _activeTab !== 'undefined' ? _activeTab : '';
      st.snima = (typeof recOn !== 'undefined' && recOn) || (typeof _tragOn !== 'undefined' && _tragOn) || (typeof _dozGpsOn !== 'undefined' && _dozGpsOn) || false;
      st.stek = String(stek || '').split('\n').slice(0, 7).map(r => r.trim().replace(/https?:\/\/[^/\s]+\//g, '')).join('\n').slice(0, 700);
      st.prije = koraci.slice(-8);
      a.unshift(st); spremi(a);
    } catch (e) {}
    try { if (typeof DebugProvjere !== 'undefined') DebugProvjere.zapisStigao(); } catch (e) {}
  }
  try {
    addEventListener('error', e => { if (e.message) greska('greška', e.message, e.error && e.error.stack, e.filename ? e.filename.split('/').pop() + ':' + e.lineno : ''); });
    addEventListener('unhandledrejection', e => { const r = e.reason; greska('obećanje', r && (r.message || r), r && r.stack); });
    addEventListener('online', () => korak('veza: ima')); addEventListener('offline', () => korak('veza: nema'));
    document.addEventListener('visibilitychange', () => korak(document.hidden ? 'aplikacija u pozadini' : 'aplikacija na ekranu'));
    // Uhvaćene greške kod ispisuje u konzolu, a konzola se na telefonu ne vidi.
    for (const k of ['error', 'warn']) {
      const izvorno = console[k];
      console[k] = function (...a) {
        try { const t = kratko(a.map(x => x && x.message ? x.message : typeof x === 'object' ? '' : x).join(' '), 160); if (t) { upoz.push([Date.now(), t]); if (upoz.length > 20) upoz.shift(); korak('! ' + t); } } catch (e) {}
        return izvorno.apply(this, a);
      };
    }
  } catch (e) {}
  // Poslije učitavanja koda: poruke i prelasci ekrana su trag kojim se greška ponovi.
  function omotaj() {
    try { const t = window.showToast; if (typeof t === 'function') window.showToast = function (m) { korak('poruka: ' + m); return t.apply(this, arguments); }; } catch (e) {}
    try { const s = window.switchTab; if (typeof s === 'function') window.switchTab = function (x) { if (typeof _activeTab === 'undefined' || x !== _activeTab) korak('ekran: ' + x); return s.apply(this, arguments); }; } catch (e) {}
  }
  const sat = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '. ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
  function tekst() {
    const a = ucitaj();
    return (a.length ? a.map(x => '✗ ' + x.m + '\n  ' + (x.g || 'mjesto nepoznato') + ' · ' + x.n + '× · zadnji put ' + sat(x.zad) + ' · ' + x.ver + ' · ekran ' + (x.tab || '?') + (x.snima ? ' · u toku snimanja' : '') +
      (x.prije?.length ? '\n  prije toga: ' + x.prije.map(k => sat(k[0]).slice(7) + ' ' + k[1]).join(' → ') : '') + (x.stek ? '\n  ' + x.stek.replace(/\n/g, '\n  ') : '')).join('\n\n') : 'Nema zabilježenih grešaka.') +
      (upoz.length ? '\n\nUpozorenja od pokretanja:\n' + upoz.map(k => sat(k[0]).slice(7) + ' ' + k[1]).join('\n') : '');
  }
  return { greska, korak, omotaj, ucitaj, tekst, sat, sesija: () => uSesiji.slice(), upozorenja: () => upoz.slice(),
    obrisi(i) { const a = ucitaj(); if (i == null) a.length = 0; else a.splice(i, 1); try { a.length ? spremi(a) : localStorage.removeItem(KLJUC); } catch (e) {} }, _t: { mjesto } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = DebugZapis;
