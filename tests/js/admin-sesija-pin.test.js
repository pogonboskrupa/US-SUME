const assert = require('assert');
const { izvor } = require('./_izvor');
const src = izvor();
const i = src.indexOf('async function _sesijaPinom');
const j = src.indexOf('async function adminLoadUsers');
assert(i > 0 && j > i, 'funkcija postoji');
const body = src.slice(i, j);
function make(o) {
  const calls = { prompt: 0, signin: [] };
  const sb = {
    rpc: async () => ({ data: 'a@b.c' }),
    auth: {
      getSession: async () => o.sesija || ({ data: { session: null }, error: null }),
      signInWithPassword: async ({ password }) => { calls.signin.push(password); return { data: { user: o.ok === password ? { id: o.uid || 'u1' } : null }, error: o.ok === password ? null : { message: 'x' } }; },
      getUser: async () => ({ data: { user: { id: o.uid || 'u1' } } })
    }
  };
  const ctx = {
    sb, sbProfile: { ime: 'A', prezime: 'B' }, sbUser: { id: 'u1', _cachedStub: true },
    _withTimeout: p => p, _mrezaSila: () => {}, _isNetworkErr: e => /fetch/.test(e.message || ''), sbLoadProfile: async () => {}, _escHtml: x => x, _loadSavedUser: () => o.saved || null,
    _upgradeToOnlineSession: async () => {}, showToast: () => {},
    _dlgPrompt: async () => { calls.prompt++; return o.pins.shift(); }
  };
  const f = new Function(...Object.keys(ctx), body + '; return {f:_sesijaPinom, st:()=>sbUser};')(...Object.values(ctx));
  return { ...f, calls };
}
(async () => {
  let t = make({ ok: '123400', saved: { pin: '1234' }, pins: [] });
  assert.strictEqual(await t.f(true), true); assert.strictEqual(t.calls.prompt, 0, 'zapamćeni PIN bez pitanja');
  t = make({ ok: '123400', pins: ['1234'] });
  assert.strictEqual(await t.f(true), true); assert.strictEqual(t.calls.prompt, 1); assert.ok(!t.st()._cachedStub);
  t = make({ ok: '123400', pins: ['1', '2', '3'] });
  assert.strictEqual(await t.f(true), false); assert.strictEqual(t.calls.prompt, 3);
  t = make({ ok: '123400', pins: ['1234'], uid: 'drugi' });
  assert.strictEqual(await t.f(true), false, 'tuđi nalog se ne prihvata');
  t = make({ ok: '123400', pins: [] });
  assert.strictEqual(await t.f(true) , false, 'otkazan dijalog');
  // Prijava se obnovila sama (samo je trajalo): PIN se ne traži
  t = make({ ok: '123400', pins: ['1234'], sesija: { data: { session: { user: { id: 'u1' } } } } });
  assert.strictEqual(await t.f(true), true); assert.strictEqual(t.calls.prompt, 0); assert.ok(!t.st()._cachedStub);
  // Prijava drugog naloga na uređaju ne prolazi kao moja
  t = make({ ok: 'x', pins: [], sesija: { data: { session: { user: { id: 'drugi' } } } } });
  assert.strictEqual(await t.f(true), false);
  console.log('admin-sesija-pin: 7 ok');
})().catch(e => { console.error(e); process.exit(1); });
