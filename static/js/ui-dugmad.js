// Izgledi dugmadi na karti: karte, omiljene, preglednik oznaka, i uz njih strelica i + / − da sve liči
// na jednu cjelinu (v6.8.2, dorađeno u v6.8.3).
// Jedna definicija daje i CSS za kartu i sličicu u EDITORU. Crtež ide kao pozadina ::before,
// pa sadržaj dugmeta (koji setLayer prepisuje) ostaje kakav jeste.
(function (g) {
  'use strict';
  const uri = (tijelo) => 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40' width='40' height='40' preserveAspectRatio='xMidYMid slice'>" + tijelo + '</svg>').replace(/'/g, '%27');
  const SAT = "<rect width='40' height='40' fill='#2f4a2a'/><path d='M0 0H18L14 9L6 14L0 12Z' fill='#48693a'/><path d='M22 0H40V15L30 17L24 10Z' fill='#1f3a22'/><path d='M0 22L10 19L17 27L12 40H0Z' fill='#8a7a4e'/><path d='M3 27l9-3 4 5-10 5z' fill='#a8935c'/><path d='M24 24L40 20V40H20Z' fill='#3c5c30'/><circle cx='31' cy='31' r='5' fill='#24401f'/><circle cx='11' cy='8' r='4' fill='#2b4a26'/><path d='M-2 17C9 12 15 22 23 19S34 6 42 8' fill='none' stroke='#3b7ea8' stroke-width='3.4'/><path d='M14 42C18 30 28 30 27 21S34 12 42 13' fill='none' stroke='#e8ddc0' stroke-width='1.6'/>";
  const TOPO = "<rect width='40' height='40' fill='#f1ead6'/><path d='M0 0H17C19 9 10 15 0 13Z' fill='#b9d99a'/><path d='M40 17C30 16 23 27 27 40H40Z' fill='#b9d99a'/><g fill='none' stroke='#b7804a' stroke-width='.9'><path d='M4 34C6 24 18 22 21 29S14 40 9 40'/><path d='M0 30C3 17 24 15 27 28S21 40 20 42'/><path d='M0 23C8 8 33 9 33 28'/><path d='M24 0C27 9 36 11 40 9'/></g><path d='M-2 17C9 12 15 22 23 19S34 6 42 8' fill='none' stroke='#3d8fd1' stroke-width='2.8'/><path d='M12 -2C16 10 30 12 30 22S36 34 42 34' fill='none' stroke='#fff' stroke-width='4'/><path d='M12 -2C16 10 30 12 30 22S36 34 42 34' fill='none' stroke='#d9483b' stroke-width='2'/>";
  const u = (s, x) => "<svg x='" + x + "' y='" + x + "' width='27' height='27' viewBox='0 0 40 40'>" + s + "</svg>";
  const okvir = (x, b) => "<rect x='" + x + "' y='" + x + "' width='27' height='27' fill='none' stroke='#fff' stroke-width='" + b + "'/>";
  // Slika: dvije karte jedna preko druge sa zvijezdom; list sa poligonom, linijom i pribadačom.
  const OMILJENE = "<rect width='40' height='40' fill='#3b2f12'/><g transform='translate(1 0)'>" + u(SAT, 3) + okvir(3, 1) + u(TOPO, 9) + okvir(9, 1.4) + '</g>' +
    "<path d='M29 22l3 6 6.6 1-4.8 4.6 1.1 6.5-5.9-3.1-5.9 3.1 1.1-6.5-4.8-4.6 6.6-1z' fill='#ffd447' stroke='#3b2f12' stroke-width='1.6' stroke-linejoin='round'/>";
  const OZNAKE = "<rect width='40' height='40' fill='#f6f3ea'/><path d='M0 13H40M0 27H40M13 0V40M27 0V40' stroke='#dcd6c4' stroke-width='.8'/>" +
    "<path d='M5 24L13 15L23 20L20 33L8 34Z' fill='#60a5fa' fill-opacity='.4' stroke='#2563eb' stroke-width='1.8' stroke-linejoin='round'/>" +
    "<path d='M2 8C10 14 18 2 26 9S30 26 39 30' fill='none' stroke='#f97316' stroke-width='2.6' stroke-linecap='round'/>" +
    "<path d='M30 8c-4 0-6.6 3-6.6 6.4C23.4 19 30 26 30 26s6.6-7 6.6-11.6C36.6 11 34 8 30 8z' fill='#dc2626' stroke='#fff' stroke-width='1.4'/><circle cx='30' cy='14.5' r='2.4' fill='#fff'/>";
  const SLOJEVI = "<g transform='translate(25 25)'><rect width='15' height='15' rx='4' fill='#0b1220' opacity='.82'/><path d='M7.5 3L12.5 5.8L7.5 8.6L2.5 5.8ZM2.8 8.4L7.5 11L12.2 8.4' fill='none' stroke='#fff' stroke-width='1.3' stroke-linejoin='round'/></g>";
  // Crtane ikone u dva tona: `c` je boja, `v` svjetliji vrh, `r` boja podloge (urezane linije i rupe).
  const G = (v, c) => "<defs><linearGradient id='g' x1='0' y1='0' x2='.4' y2='1'><stop offset='0' stop-color='" + v + "'/><stop offset='1' stop-color='" + c + "'/></linearGradient></defs>";
  const karta = (c, v, r) => G(v, c) + "<g stroke-linejoin='round' stroke-width='2.4'><path d='M5 11.5L14.5 7V29L5 33.5Z' fill='url(#g)' stroke='url(#g)'/><path d='M14.5 7L25.5 11.5V33.5L14.5 29Z' fill='" + c + "' stroke='" + c + "' opacity='.72'/><path d='M25.5 11.5L35 7V29L25.5 33.5Z' fill='url(#g)' stroke='url(#g)'/></g>" +
    "<path d='M9 26.5C12.5 21 17 25.5 20 21.5S25.5 16 31 14' fill='none' stroke='" + r + "' stroke-width='2.3' stroke-linecap='round' stroke-dasharray='3.4 3'/>";
  const zvijezda = (c, v) => G(v, c) + "<path d='M20 5.2l4.5 9.1 10 1.5-7.2 7.1 1.7 10-9-4.7-9 4.7 1.7-10-7.2-7.1 10-1.5z' fill='url(#g)' stroke='url(#g)' stroke-width='3.4' stroke-linejoin='round'/><path d='M20 9.5l-3 6.1-6.6 1' fill='none' stroke='#fff' stroke-opacity='.55' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'/>";
  const oznake = (c, v, r, linija) => G(v, c) + "<path d='M4.5 33.5C10 36.5 13 29.5 18.5 32.5S29 35.5 35.5 31' fill='none' stroke='" + linija + "' stroke-width='3' stroke-linecap='round'/><circle cx='6' cy='33.8' r='3' fill='" + linija + "'/>" +
    "<path d='M22 3.5c-5.4 0-9.4 4-9.4 9.1C12.6 19.4 22 28.6 22 28.6s9.4-9.2 9.4-16C31.4 7.5 27.4 3.5 22 3.5z' fill='url(#g)'/><circle cx='22' cy='12.8' r='3.7' fill='" + r + "'/>";

  const IDS = ['layer-switch-btn', 'map-fav-btn', 'oznake-btn'];
  const tri = (w, h, okviri, crtezi, vel) => IDS.map((id, i) => ({ id, w, h, box: okviri[i], art: uri(crtezi[i]), vel }));
  const jedna = (bg, rub, radius) => 'background:' + bg + ';border:' + rub + ';border-radius:' + radius;
  const slicica = 'inset:-3px;border:2px solid #fff;border-radius:13px;box-shadow:0 2px 8px rgba(0,0,0,.45)';
  const TAMNA = 'linear-gradient(180deg,#24344b,#121c2c)', PADA = '0 1px 2px rgba(0,0,0,.45),0 5px 14px rgba(0,0,0,.35)', SJAJ = ',inset 0 1px 0 rgba(255,255,255,.18)';
  const U_BOJI = [karta('#2dd4bf', '#99f6e4', '#132033'), zvijezda('#f5b301', '#ffe68a'), oznake('#ef4444', '#fca5a5', '#fff', '#fb923c')];

  // okvir: podloga strelice i + / −; znak: boja njihovog crteža; w: širina strelice (ista kao ostala dugmad).
  const STILOVI = {
    slicice: { naziv: 'Sličice', opis: 'slika govori šta otvara', okvir: jedna('#fffdf7', '2px solid #fff', '13px'), znak: '#1f2937', sjena: PADA, w: 40, siri: 3, dugmad: [
      { id: IDS[0], w: 40, h: 40, art: uri(TOPO + SLOJEVI), karta: true },   // sličica karte/satelita ostaje živa
      { id: IDS[1], w: 40, h: 40, art: uri(OMILJENE), ram: slicica },
      { id: IDS[2], w: 40, h: 40, art: uri(OZNAKE), ram: slicica }] },
    traka: { naziv: 'Jedna traka', opis: 'sve u jednom panelu', spojeno: true, panel: jedna(TAMNA, '1px solid rgba(255,255,255,.28)', '16px'), okvir: jedna(TAMNA, '1px solid rgba(255,255,255,.28)', '16px'), znak: '#e2e8f0', sjena: PADA + SJAJ, w: 46,
      dugmad: tri(46, 46, Array(3).fill('background:transparent;border:0;border-radius:0'), U_BOJI, '29px') },
    natpis: { naziv: 'S natpisom', opis: 'ispod crteža piše šta je', natpisi: ['Karte', 'Omiljene', 'Oznake'], okvir: jedna(TAMNA, '1px solid rgba(255,255,255,.3)', '14px'), znak: '#e2e8f0', sjena: PADA + SJAJ, w: 54,
      dugmad: tri(54, 52, Array(3).fill(jedna(TAMNA, '1px solid rgba(255,255,255,.3)', '14px')), U_BOJI, '29px') },
    krugovi: { naziv: 'Krugovi u boji', opis: 'svako dugme svoja boja', okvir: jedna('linear-gradient(180deg,#47566b,#1f2a3a)', '2px solid #fff', '23px'), znak: '#fff', sjena: PADA, w: 46,
      dugmad: tri(46, 46, [['#17a394', '#0b5f58'], ['#e08a12', '#9a4a06'], ['#e0533d', '#a51d1d']].map(c => jedna('linear-gradient(180deg,' + c[0] + ',' + c[1] + ')', '2px solid #fff', '50%')),
        [karta('#fff', '#fff', '#0b5f58'), zvijezda('#fff3cf', '#fff'), oznake('#fff', '#fff', '#a51d1d', '#ffd9cf')], '27px') },
    svijetle: { naziv: 'Za sunce', opis: 'svijetlo, najčitljivije vani', okvir: jedna('linear-gradient(180deg,#fff,#efe7d6)', '2px solid #17212e', '13px'), znak: '#17212e', sjena: PADA, w: 46,
      dugmad: tri(46, 46, Array(3).fill(jedna('linear-gradient(180deg,#fff,#efe7d6)', '2px solid #17212e', '13px')), [karta('#0f766e', '#14a898', '#fff'), zvijezda('#b45309', '#f0a020'), oznake('#b91c1c', '#ef4444', '#fff', '#1d4ed8')], '31px') },
    zlato: { naziv: 'Crno zlato', opis: 'crno sa zlatnim rubom', okvir: jedna('linear-gradient(180deg,#2a2824,#0b0b0c)', '2px solid #d8b45a', '14px'), znak: '#f0cf74', sjena: PADA + ',inset 0 1px 0 rgba(240,207,116,.35)', w: 46,
      dugmad: tri(46, 46, Array(3).fill(jedna('linear-gradient(180deg,#2a2824,#0b0b0c)', '2px solid #d8b45a', '14px')), [karta('#d8a93c', '#fbe6a2', '#15130e'), zvijezda('#d8a93c', '#fbe6a2'), oznake('#d8a93c', '#fbe6a2', '#15130e', '#a8842f')], '29px') },
  };

  // Stilovi su crtani na 46 px; na karti se prikazuju umanjeni na veličinu starih dugmadi (40 px).
  const MJERA = .87;

  const vazno = (css) => css.split(';').filter(Boolean).map((d) => d + '!important').join(';');

  // T = prefiks teme, X = tri :not(#id) kojima EDITOR pobjeđuje postojeća pravila.
  function css(T, X, stil) {
    const s = STILOVI[stil]; if (!s) return [];
    const B = T + ' #map-ctrl-bar' + X, D = B + ' #map-layer-btns > button#', STRELICA = D + 'tb-btn', ZUM = B + ' > #map-zoom-btns';
    const blok = 'backdrop-filter:none!important;-webkit-backdrop-filter:none!important', sjena = 'box-shadow:' + s.sjena + '!important';
    const r = [
      ZUM + '{' + vazno(s.okvir) + ';overflow:hidden!important;' + blok + ';' + sjena + '}',
      ZUM + ' button{background:transparent!important;text-shadow:none!important;color:' + s.znak + '!important}',
      STRELICA + '{box-sizing:border-box!important;width:' + s.w + 'px!important;color:' + s.znak + '!important;text-shadow:none!important;' + blok + ';' +
        (s.spojeno ? 'height:36px!important;background:transparent!important;border:0!important;box-shadow:none!important' : vazno(s.okvir) + ';height:' + (s.siri ? 40 : 38) + 'px!important;' + sjena) + '}',
      ZUM + ' .ic,' + STRELICA + ' .ic{filter:none!important;color:' + s.znak + '!important}',
      // Pritisak: dugme blago utone, da se vidi da je dodir primljen.
      B + ' #map-layer-btns > button:active{transform:scale(.92)!important;filter:brightness(.88)!important}',
    ];
    if (s.spojeno) r.push(B + ' #map-layer-btns{gap:0!important;' + vazno(s.panel) + ';' + sjena + ';overflow:hidden!important}', B + ' #map-layer-btns #sync-status-dot{align-self:center!important;margin:7px auto 8px!important}');
    s.dugmad.forEach((d, i) => {
      const sel = D + d.id;
      r.push(sel + '{position:relative!important;box-sizing:border-box!important;width:' + d.w + 'px!important;height:' + d.h + 'px!important;padding:0!important;' + blok + (d.box ? ';' + vazno(d.box) + ';' + (s.spojeno ? 'box-shadow:inset 0 1px 0 rgba(255,255,255,.16)!important' : sjena) : '') + '}');
      r.push(sel + '>*{display:none!important}');
      if (d.karta) return;
      const slika = d.ram ? "background:url('" + d.art + "') center/cover no-repeat" : "background:url('" + d.art + "') " + (s.natpisi ? 'center 5px' : 'center') + '/' + d.vel + ' no-repeat';
      r.push(sel + "::before{content:''!important;position:absolute!important;box-sizing:border-box!important;" + vazno(d.ram || 'inset:0;border:0;border-radius:0;box-shadow:none') + ';' + slika + '!important}');
      if (s.natpisi) r.push(sel + "::after{content:'" + s.natpisi[i] + "';position:absolute;left:0;right:0;bottom:4px;font:700 10px/1.1 system-ui;letter-spacing:-.1px;color:#fff;text-align:center;text-shadow:none}");
    });
    return r;
  }

  // Umanjeni prikaz za EDITOR: cijela kolona sa strelicom, na komadu karte.
  function mini(stil) {
    const s = STILOVI[stil]; if (!s) return '';
    const m = (n) => Math.round(n * .74) + 'px';
    const dug = s.dugmad.map((d, i) => {
      const okv = d.box || 'background:#fff;border:2px solid #fff;border-radius:10px';
      return '<i style="' + okv + (s.spojeno ? ';box-shadow:inset 0 1px 0 rgba(255,255,255,.16)' : '') + ';width:' + m(d.w + (d.box ? 0 : 6)) + ';height:' + m(d.h + (d.box ? 0 : 6)) + "\"><b style=\"background:url('" + d.art + "') " + (s.natpisi ? 'center 3px' : 'center') + '/' + (d.vel ? m(parseInt(d.vel, 10)) : 'cover') + ' no-repeat">' + (s.natpisi ? '<u>' + s.natpisi[i] + '</u>' : '') + '</b></i>';
    }).join('');
    const strelica = '<i style="' + (s.spojeno ? 'background:transparent' : s.okvir) + ';width:' + m(s.w + (s.siri ? 6 : 0)) + ';height:' + m(s.spojeno ? 36 : 38) + '"><svg viewBox="0 0 24 24" style="stroke:' + s.znak + '"><polyline points="6 15 12 9 18 15"/></svg></i>';
    return '<span class="uie-mapa uie-dk" style="background-image:linear-gradient(rgba(246,247,240,.5),rgba(246,247,240,.5)),url(\'' + uri(TOPO) + '\')">' + (s.spojeno ? '<span class="uie-dk-panel" style="' + s.panel + '">' + strelica + dug + '</span>' : strelica + dug) + '</span>';
  }

  g.UiDugmad = { STILOVI, MJERA, css, mini };
  if (typeof module !== 'undefined') module.exports = g.UiDugmad;
})(typeof window !== 'undefined' ? window : globalThis);
