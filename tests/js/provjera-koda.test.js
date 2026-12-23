'use strict';
// Cijeli kod kroz parser: nema mrtvih funkcija, nedeklarisanih imena ni elemenata koji ne postoje.
const { spawnSync } = require('node:child_process'), path = require('node:path');
const r = spawnSync(process.execPath, [path.join(__dirname, '../perf/provjera-koda.cjs')], { encoding: 'utf8' });
console.log(r.stdout); if (r.stderr) console.error(r.stderr);
process.exitCode = r.status;
