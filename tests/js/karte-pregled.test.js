// v5.0.12: "Karte na jednom mjestu" — zaglavlje kaže šta je prikazano, tabovi bez inline stilova, brzina prikaza kratkih opcija.
const fs = require('fs'), assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor(), css = fs.readFileSync(__dirname + '/../../static/css/field-design.css', 'utf8');
const sheet = src.slice(src.indexOf('<div id="layer-sheet">'), src.indexOf('<!-- Tab: Instalirane karte -->'));
const tabs = sheet.slice(sheet.indexOf('id="ls-tabs"'), sheet.indexOf('id="ls-pane-offline"'));
assert(!/style="/.test(tabs), 'tabovi nemaju inline stilove (svi isti okvir)');
assert((tabs.match(/<button/g) || []).length === 4 && (tabs.match(/role="tab"/g) || []).length === 4);
const fn = src.match(/function _lsPrikazanoSync[\s\S]*?\n}\n/)[0];
function okolina(html, sqlLayers) {
  const el = {}, mk = id => (el[id] = { id, hidden: false, textContent: '', classList: { toggle(c, on) { this.on = on; } }, querySelector: s => (s === 'span' ? el.span : null) });
  mk('ls-prikazano'); el.span = { textContent: '' }; mk('ls-aktivna-off'); mk('ls-aktivna-off-ime');
  const opt = html && { childNodes: [{ nodeType: 3, textContent: html.ime }], querySelector: () => ({ textContent: html.izvor }) };
  const document = { getElementById: id => el[id], querySelector: () => opt || null };
  const f = new Function('document', '_sqlLayers', fn + '; return _lsPrikazanoSync;')(document, sqlLayers || []);
  return { f, el };
}
let o = okolina({ ime: 'Topo', izvor: 'OpenTopoMap' });
o.f('⛰ Topo');
assert.strictEqual(o.el.span.textContent, 'Prikazano: Topo · OpenTopoMap');
assert.strictEqual(o.el['ls-aktivna-off'].hidden, true);
o = okolina(null, [{ name: 'Odjel 105' }, { name: 'Krupa' }]);
o.f('_sqlite_1');
assert.strictEqual(o.el.span.textContent, 'Prikazano: Krupa');
assert.strictEqual(o.el['ls-aktivna-off'].hidden, false);
assert.strictEqual(o.el['ls-aktivna-off-ime'].textContent, 'Krupa');
o = okolina(null);
o.f('');
assert.strictEqual(o.el.span.textContent, 'Podloge i slojevi', 'bez prikazane karte ostaje opći podnaslov');
assert(!/Automatski \(prati trzanje\)|Lagani — za slabiji/.test(sheet), 'kratke opcije brzine prikaza');
assert(/html\[data-field-theme=day\] \.ls-ao-go/.test(css) && /html #ls-tabs button\[aria-selected=true\]/.test(css));
console.log('karte-pregled OK');
