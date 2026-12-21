const fs = require('fs');
const css = fs.readFileSync(__dirname + '/../../static/css/field-design.css', 'utf8');
let n = 0;
function t(ime, f) { f(); n++; console.log('ok ' + ime); }
const ima = s => { if (!css.includes(s)) throw new Error('fali: ' + s); };
t('slova gornje trake su svijetlo zlatna (noćna tema)', () => { ima('#tab-bar .tab-btn{color:#f6dc8a!important}'); });
t('Snimi trag narandžasta, Slika plava, Tačka ljubičasta', () => { ima('#ab-loc-trag{background:#c2410c!important'); ima('#ab-loc-foto{background:#0369a1!important'); ima('#ab-loc-tacka{background:#6d28d9!important'); });
t('prekidači imaju UKLJ/ISKLJ stanje (prekidač + isprekidan okvir kad je isključeno)', () => { ima('.abp-donji .abp-chip::after'); ima('.abp-chip.on::after'); ima('.abp-hb:not(.prati):not(.centrirano)'); });
t('dnevna tema nije dirnuta bez kontrasta', () => { if (/data-field-theme=day\]\s+#tab-bar\s+\.tab-btn\{color:#f6dc8a/.test(css)) throw new Error('zlatna u dnevnoj temi'); });
console.log(n + ' testova prošlo');
