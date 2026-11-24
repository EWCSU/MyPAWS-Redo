const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { randomBytes } = require('node:crypto');
const { harness } = require('./helpers/demoHttp');
const { identities } = require('../demo/fixture');
const { getDemoRuntime, configureDemoRuntime } = require('../demo/runtime');
const { signDemoSession } = require('../demo/session');
const { createHash } = require('node:crypto');

test('demo runtime defaults off and refuses solo targets, missing or shared signing secrets', () => {
  const env = { DATABASE_URL: 'unchanged', DIRECT_URL: 'unchanged' };
  assert.equal(configureDemoRuntime(env), null);
  assert.equal(env.DATABASE_URL, 'unchanged');
  const good = { DEMO_ENABLED: 'true', DEMO_DATABASE_URL: 'postgresql://unused:unused@localhost:5432/mypaws_redo_demo',
    DEMO_JWT_SECRET: randomBytes(32).toString('hex'), JWT_SECRET: randomBytes(32).toString('hex') };
  for (const patch of [{ DEMO_JWT_SECRET: '' }, { DEMO_JWT_SECRET: good.JWT_SECRET },
    { DEMO_DATABASE_URL: good.DEMO_DATABASE_URL.replace('mypaws_redo_demo', 'mypaws_redo_solo') }]) {
    assert.throws(() => getDemoRuntime({ ...good, ...patch }));
  }
  configureDemoRuntime(good);
  assert.equal(good.DATABASE_URL, good.DEMO_DATABASE_URL);
  assert.equal(good.DIRECT_URL, good.DEMO_DATABASE_URL);
});

test('both demo identities receive scoped expiring HTTP-only sessions with no mail or account writes', async t => {
  const h = await harness(t);
  for (const role of ['student', 'student2', 'admin']) {
    const result = await h.login(role);
    assert.equal(result.status, 200);
    assert.equal(result.body.user.role, identities[role].role);
    assert.match(result.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(result.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.match(result.headers.get('cache-control'), /no-store/);
    const token = jwt.decode(result.cookie.slice('token='.length));
    assert.equal(token.demo, true);
    assert.equal(token.exp - token.iat, 1800);
    assert.equal((await h.request('/api/auth/me', { cookie: result.cookie })).status, 200);
  }
  assert.equal(h.calls.updates, 0);
  assert.equal(h.calls.mail.length, 0);
});

test('runtime credential publication is opt-in and returns only verified synthetic login codes', async t => {
  const h = await harness(t);
  const names = ['DEMO_PUBLISH_CREDENTIALS', 'DEMO_STUDENT_PASSWORD', 'DEMO_STUDENT2_PASSWORD', 'DEMO_ADMIN_PASSWORD'];
  const before = Object.fromEntries(names.map(name => [name, process.env[name]]));
  t.after(() => names.forEach(name => { if (before[name] === undefined) delete process.env[name]; else process.env[name] = before[name]; }));
  delete process.env.DEMO_PUBLISH_CREDENTIALS;
  let result = await h.request('/api/demo/config');
  assert.ok(result.body.accounts.every(account => !('password' in account)));
  process.env.DEMO_PUBLISH_CREDENTIALS = 'true';
  process.env.DEMO_STUDENT_PASSWORD = h.password; process.env.DEMO_STUDENT2_PASSWORD = h.password; process.env.DEMO_ADMIN_PASSWORD = h.password;
  result = await h.request('/api/demo/config');
  assert.equal(result.status, 200);
  assert.equal(result.body.accounts.length, 3);
  assert.ok(result.body.accounts.every(account => account.password === h.password));
  assert.ok(!JSON.stringify(result.body).includes(h.config.secret));
  process.env.DEMO_ADMIN_PASSWORD = 'incorrect';
  assert.equal((await h.request('/api/demo/config')).status, 503);
});

test('invalid credentials and input fail; disabled login and existing demo sessions are rejected', async t => {
  const h = await harness(t);
  for (const body of [{ email: identities.student.email, password: 'wrong' },
    { email: 'regular@fictional.invalid', password: h.password }, { email: {}, password: [] },
    { email: identities.student.email, password: '' }]) {
    assert.equal((await h.request('/api/demo/login', { body })).status, 401);
  }
  const valid = await h.login();
  h.setEnabled(false);
  assert.equal((await h.login()).status, 404);
  assert.equal((await h.request('/api/auth/me', { cookie: valid.cookie })).status, 401);
});

test('expired, revoked, tampered, wrong-key, and downgraded demo sessions fail', async t => {
  const h = await harness(t);
  const claims = { userId: identities.student.id, sessionVersion: 0, demo: true };
  const expired = jwt.sign(claims, h.config.secret, { algorithm: 'HS256', issuer: 'mypaws-demo',
    audience: 'mypaws-demo-browser', expiresIn: -1 });
  const downgrade = jwt.sign({ userId: identities.admin.id, sessionVersion: 0 }, process.env.JWT_SECRET);
  const wrongKey = signDemoSession({ id: identities.student.id, sessionVersion: 0 }, process.env.JWT_SECRET);
  const valid = (await h.login()).cookie;
  for (const token of [expired, downgrade, wrongKey, valid.slice(6) + 'x']) {
    assert.equal((await h.request('/api/auth/me', { cookie: `token=${token}` })).status, 401);
  }
  h.state[0].sessionVersion++;
  assert.equal((await h.request('/api/auth/me', { cookie: valid })).status, 401);
});

test('both demo students must retain their own record links', async t => {
  const h = await harness(t);
  const first = h.state.find(u => u.id === identities.student.id);
  const second = h.state.find(u => u.id === identities.student2.id);
  second.studentRecord = first.studentRecord;
  assert.equal((await h.login('student2')).status, 401);
  assert.equal((await h.login('student')).status, 200);
});

test('normal authentication still requires a single-use emailed code, with demo enabled or disabled', async t => {
  const h = await harness(t);
  for (const enabled of [true, false]) {
    h.setEnabled(enabled);
    const regular = h.state.find(u => u.id === 'fictional-regular-user');
    const login = await h.request('/api/auth/login', { body: { email: regular.email, password: h.password } });
    assert.equal(login.status, 200);
    assert.equal(login.body.requiresVerification, true);
    assert.equal(login.cookie, undefined);
    assert.ok(login.cookies.some(c=>c.startsWith('regular_verification=')));
    const code = h.calls.mail.at(-1)[1];
    assert.equal((await h.request('/api/auth/verify-code', { body: { email: regular.email, code: '000000' } })).status, 401);
    const verified = await h.request('/api/auth/verify-code', { body: { email: regular.email, code } });
    assert.equal(verified.status, 200);
    assert.notEqual(jwt.decode(verified.cookie.slice(6)).demo, true);
    assert.equal((await h.request('/api/auth/me', { cookie: verified.cookie })).status, 200);
    assert.equal((await h.request('/api/auth/verify-code', { body: { email: regular.email, code } })).status, 401);
  }
});

test('reserved accounts cannot use regular login, verification, or password recovery', async t => {
  const h = await harness(t);
  for (const role of ['student', 'student2', 'admin']) {
    const email = identities[role].email;
    assert.equal((await h.request('/api/auth/login', { body: { email, password: h.password } })).status, 401);
    assert.equal((await h.request('/api/auth/verify-code', { body: { email, code: '123456' } })).status, 401);
    assert.equal((await h.request('/api/auth/forgot-password', { body: { email } })).status, 200);
  }
  assert.equal(h.calls.mail.length, 0);
  assert.equal(h.calls.updates, 0);
});

test('even an existing reset token cannot change a reserved demo password', async t => {
  const h = await harness(t);
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('hex');
  for (const user of h.state.filter(u => u.id !== 'fictional-regular-user')) {
    user.passwordResetTokenHash = hash;
    user.passwordResetExpires = new Date(Date.now() + 60000);
  }
  assert.equal((await h.request('/api/auth/reset-password', { body: { token, password: h.password } })).status, 400);
  assert.equal(h.calls.updates, 0);
});

test('regular wrong-password lockout and password recovery remain active', async t => {
  const h = await harness(t);
  const regular = h.state.find(u => u.id === 'fictional-regular-user');
  for (let i = 0; i < 5; i++) {
    assert.equal((await h.request('/api/auth/login', { body: { email: regular.email, password: 'wrong' } })).status, 401);
  }
  assert.equal((await h.request('/api/auth/login', { body: { email: regular.email, password: h.password } })).status, 423);
  assert.equal(h.calls.mail.length, 0);
  const forgot = await h.request('/api/auth/forgot-password', { body: { email: regular.email } });
  assert.equal(forgot.status, 200);
  assert.equal(h.calls.mail.length, 1);
  const resetToken = h.calls.mail[0][1];
  assert.equal((await h.request('/api/auth/reset-password', { body: { token: resetToken, password: h.password } })).status, 200);
  assert.equal(regular.lockedUntil, null);
  assert.equal(regular.sessionVersion, 1);
});

test('cross-origin demo login is denied and login rate limiting is separate', async t => {
  const h = await harness(t);
  assert.equal((await h.request('/api/demo/login', { body: { email: identities.student.email, password: h.password },
    headers: { Origin: 'https://untrusted.invalid' } })).status, 403);
  for (let i = 0; i < 59; i++) await h.request('/api/demo/login', { body: { email: 'unknown@invalid', password: 'wrong' } });
  assert.equal((await h.login()).status, 429);
  assert.equal((await h.request('/api/auth/login', { body: { email: 'regular@fictional.invalid', password: h.password } })).status, 200);
});
