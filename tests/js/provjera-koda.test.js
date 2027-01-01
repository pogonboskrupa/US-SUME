'use strict';
// Cijeli kod kroz parser: nema mrtvih funkcija, nedeklarisanih imena ni elemenata koji ne postoje.
const { spawnSync } = require('node:child_process'), path = require('node:path');
for (const f of ['provjera-koda.cjs', 'ostrva.cjs']) {
  const r = spawnSync(process.execPath, [path.join(__dirname, '../perf', f)], { encoding: 'utf8' });
  console.log(r.stdout); if (r.stderr) console.error(r.stderr);
  if (r.status) process.exitCode = r.status;
}
