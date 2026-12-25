// Više aplikacija dijeli domenu pogonboskrupa.github.io; `id` se računa od korijena domene, ne od foldera.
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const m = JSON.parse(fs.readFileSync(path.join(__dirname, '../../manifest.json'), 'utf8'));
assert.equal(new URL(m.id, 'https://pogonboskrupa.github.io').pathname, '/US-SUME/', 'vlastiti ID aplikacije');
console.log('manifest-id-679: ok');
