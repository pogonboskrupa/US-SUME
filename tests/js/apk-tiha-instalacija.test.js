// Instalacija APK-a kroz PackageInstaller sesiju (v5.0.3). Java se kompajlira samo u CI-ju,
// pa ovaj test čuva strukturu izvora: zahtjev za tihu instalaciju + rezerva na potvrdu.
const assert = require('assert');
const fs = require('fs');
const java = fs.readFileSync(__dirname + '/../../android/app/src/main/java/ba/spd/uss/vlake/MainActivity.java', 'utf8');
const gradle = fs.readFileSync(__dirname + '/../../android/app/build.gradle', 'utf8');
const manifest = fs.readFileSync(__dirname + '/../../android/app/src/main/AndroidManifest.xml', 'utf8');
let ok = 0;
const t = (ime, f) => { f(); ok++; };
t('sesija: MODE_FULL_INSTALL, openWrite, fsync, commit', () => {
  for (const s of ['MODE_FULL_INSTALL', 'createSession', 'openWrite', 'session.fsync', 'session.commit']) assert.ok(java.includes(s), s);
});
t('Android 12+: setRequireUserAction(USER_ACTION_NOT_REQUIRED) iza provjere SDK_INT >= 31', () => {
  const m = java.match(/SDK_INT >= 31\)\s*\{\s*params\.setRequireUserAction\(PackageInstaller\.SessionParams\.USER_ACTION_NOT_REQUIRED\)/);
  assert.ok(m);
});
t('rezerva: STATUS_PENDING_USER_ACTION pokreće EXTRA_INTENT sa FLAG_ACTIVITY_NEW_TASK', () => {
  assert.ok(java.includes('STATUS_PENDING_USER_ACTION'));
  assert.ok(/EXTRA_INTENT/.test(java));
  assert.ok(/potvrda\.addFlags\(Intent\.FLAG_ACTIVITY_NEW_TASK\)/.test(java));
});
t('rezerva na ACTION_VIEW ako sesija ne uspije', () => {
  assert.ok(/instalirajSesijom\(apk, ver\)[\s\S]{0,200}catch[\s\S]{0,400}ACTION_VIEW/.test(java));
});
t('targetSdk >= 31 i REQUEST_INSTALL_PACKAGES', () => {
  assert.ok(+gradle.match(/targetSdk\s+(\d+)/)[1] >= 31);
  assert.ok(manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES'));
});
console.log(ok + ' prošlo, 0 palo');
