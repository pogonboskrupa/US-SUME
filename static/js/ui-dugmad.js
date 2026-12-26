// Izgledi tri dugmeta desno na karti (karte, omiljene, preglednik oznaka), v6.8.2.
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
  // Crtane ikone u boji koju zada izgled.
  const karta = (c) => "<path d='M6 11l9-4 10 4 9-4v22l-9 4-10-4-9 4z' fill='" + c + "' fill-opacity='.25' stroke='" + c + "' stroke-width='2.6' stroke-linejoin='round'/><path d='M15 7v22M25 11v22' stroke='" + c + "' stroke-width='2'/>";
  const zvijezda = (c) => "<path d='M20 5l4.4 9.2 10 1.3-7.3 7 1.9 9.9-9-4.9-9 4.9 1.9-9.9-7.3-7 10-1.3z' fill='" + c + "' stroke='" + c + "' stroke-width='2' stroke-linejoin='round'/>";
  const trasa = (c, p, rupa) => "<path d='M7 31l8-9 9 5 9-11' fill='none' stroke='" + c + "' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/><circle cx='7' cy='31' r='3' fill='" + c + "'/><circle cx='15' cy='22' r='3' fill='" + c + "'/><circle cx='24' cy='27' r='3' fill='" + c + "'/><path d='M31 4c-4 0-6.5 3-6.5 6.3C24.5 15 31 21 31 21s6.5-6 6.5-10.7C37.5 7 35 4 31 4z' fill='" + p + "'/><circle cx='31' cy='10.5' r='2.3' fill='" + rupa + "'/>";

  const IDS = ['layer-switch-btn', 'map-fav-btn', 'oznake-btn'];
  const tri = (w, h, okviri, umjetnost, vel) => IDS.map((id, i) => ({ id, w, h, box: okviri[i], art: uri(umjetnost[i]), vel }));
  const crtane = (boje, p, rupa) => [karta(boje[0]), zvijezda(boje[1]), trasa(boje[2], p, rupa)];
  const jedna = (bg, rub, radius) => 'background:' + bg + ';border:' + rub + ';border-radius:' + radius;
  const tamna = 'rgba(13,22,36,.92)', linija = '1px solid rgba(255,255,255,.22)';
  const PUNA = (radius, dodatak) => 'background:' + tamna + ';border:0;border-radius:' + radius + (dodatak || '');
  const slicica = 'inset:-3px;border:2px solid #fff;border-radius:13px;box-shadow:0 2px 8px rgba(0,0,0,.45)';

  const STILOVI = {
    slicice: { naziv: 'Sličice', opis: 'slika govori šta otvara', dugmad: [
      { id: IDS[0], w: 40, h: 40, art: uri(TOPO + SLOJEVI), karta: true },   // sličica karte/satelita ostaje živa
      { id: IDS[1], w: 40, h: 40, art: uri(OMILJENE), ram: slicica },
      { id: IDS[2], w: 40, h: 40, art: uri(OZNAKE), ram: slicica }] },
    traka: { naziv: 'Jedna traka', opis: 'uski panel, najmanje karte', spojeno: true,
      dugmad: tri(44, 46, [PUNA('14px 14px 0 0'), PUNA('0', ';border-top:' + linija), PUNA('0 0 14px 14px', ';border-top:' + linija)], crtane(['#5eead4', '#ffd447', '#fb923c'], '#f87171', '#111827'), '28px') },
    natpis: { naziv: 'S natpisom', opis: 'ispod ikone piše šta je', natpisi: ['Karte', 'Omiljene', 'Oznake'],
      dugmad: tri(52, 52, Array(3).fill(jedna(tamna, '1px solid rgba(255,255,255,.3)', '14px')), crtane(['#5eead4', '#ffd447', '#fb923c'], '#f87171', '#111827'), '27px') },
    krugovi: { naziv: 'Krugovi u boji', opis: 'svako dugme svoja boja',
      dugmad: tri(46, 46, ['#0f766e', '#b45309', '#c2410c'].map((c) => jedna(c, '2px solid #fff', '50%')), crtane(['#ffffff', '#ffffff', '#ffffff'], '#ffffff', '#c2410c'), '28px') },
    svijetle: { naziv: 'Za sunce', opis: 'svijetle pločice, tamni rub',
      dugmad: tri(44, 44, Array(3).fill(jedna('#fffaf0', '2px solid #17212e', '12px')), crtane(['#0f766e', '#b45309', '#b91c1c'], '#b91c1c', '#fffaf0'), '30px') },
    zlato: { naziv: 'Crno zlato', opis: 'crno sa zlatnim rubom',
      dugmad: tri(44, 44, Array(3).fill(jedna('#0b0b0c', '2px solid #d8b45a', '14px')), crtane(['#f0cf74', '#f0cf74', '#f0cf74'], '#f0cf74', '#0b0b0c'), '29px') },
  };

  const vazno = (css) => css.split(';').filter(Boolean).map((d) => d + '!important').join(';');

  // T = prefiks teme, X = tri :not(#id) kojima EDITOR pobjeđuje postojeća pravila.
  function css(T, X, stil) {
    const s = STILOVI[stil]; if (!s) return [];
    const B = T + ' #map-ctrl-bar' + X;
    const r = [];
    if (s.spojeno) r.push(B + ' #map-layer-btns{gap:0!important}', B + ' #tb-btn{margin-bottom:8px!important}');
    s.dugmad.forEach((d, i) => {
      const sel = B + ' #map-layer-btns > button#' + d.id;
      r.push(sel + '{position:relative!important;width:' + d.w + 'px!important;height:' + d.h + 'px!important;padding:0!important' + (d.box ? ';' + vazno(d.box) + ';box-shadow:' + (s.spojeno ? 'none' : '0 3px 9px rgba(0,0,0,.4)') + '!important' : '') + '}');
      r.push(sel + '>*{display:none!important}');
      if (d.karta) return;
      const slika = d.ram ? "background:url('" + d.art + "') center/cover no-repeat" : "background:url('" + d.art + "') " + (s.natpisi ? 'center 5px' : 'center') + '/' + d.vel + ' no-repeat';
      r.push(sel + "::before{content:''!important;position:absolute!important;box-sizing:border-box!important;" + vazno(d.ram || 'inset:0;border:0;border-radius:0;box-shadow:none') + ';' + slika + '!important}');
      if (s.natpisi) r.push(sel + "::after{content:'" + s.natpisi[i] + "';position:absolute;left:0;right:0;bottom:4px;font:700 9.5px/1.1 system-ui;color:#fff;text-align:center;text-shadow:none}");
    });
    return r;
  }

  // Umanjeni prikaz za EDITOR.
  function mini(stil) {
    const s = STILOVI[stil]; if (!s) return '';
    return '<span class="uie-mapa uie-dk"' + (s.spojeno ? ' data-spojeno' : '') + '>' + s.dugmad.map((d, i) => {
      const okv = d.box || 'background:#fff;border:2px solid #fff;border-radius:11px';
      const vel = d.vel ? Math.round(parseInt(d.vel, 10) * .8) + 'px' : 'cover';
      return '<i style="' + okv + ";width:" + Math.round(d.w * .8) + 'px;height:' + Math.round(d.h * .8) + "px\"><b style=\"background:url('" + d.art + "') " + (s.natpisi ? 'center 3px' : 'center') + '/' + vel + ' no-repeat">' + (s.natpisi ? '<u>' + s.natpisi[i] + '</u>' : '') + '</b></i>';
    }).join('') + '</span>';
  }

  g.UiDugmad = { STILOVI, css, mini };
  if (typeof module !== 'undefined') module.exports = g.UiDugmad;
})(typeof window !== 'undefined' ? window : globalThis);
