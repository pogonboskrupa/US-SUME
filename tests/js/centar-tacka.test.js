// Tačka centra karte ne smije se pomjerati kad se pokaže oznaka udaljenosti (#mcd-dist):
// kao flex-dijete povećavala je kontejner pa je translate(-50%,-50%) dizao tačku ~12 px.
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(require('path').join(__dirname, '../../index.html'), 'utf8');
const blok = html.match(/#mcd-dist \{[\s\S]*?\n\}/)[0];
assert(/position:\s*absolute/.test(blok), '#mcd-dist mora biti position:absolute (izvan toka kontejnera)');
assert(/top:\s*100%/.test(blok), '#mcd-dist ide ispod tačke');
console.log('✓ centar-tacka: oznaka udaljenosti ne pomjera tačku');
