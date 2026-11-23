const { test } = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/demoHttp');
const { identities } = require('../demo/fixture');

test('demo admin overview and list exclude unrelated synthetic sentinel accounts and records', async t => {
  const h = await harness(t);
  const admin = await h.login('admin');
  const overview = await h.request('/api/admin/overview', { cookie: admin.cookie });
  assert.equal(overview.status, 200);
  assert.deepEqual(overview.body.overview, { studentAccounts: 1, adminAccounts: 1, studentRecords: 1 });
  const accounts = await h.request('/api/admin/accounts', { cookie: admin.cookie });
  assert.equal(accounts.status, 200);
  assert.equal(accounts.body.totalAccounts, 1);
  assert.equal(accounts.body.accounts[0].email, identities.student.email);
  assert.ok(!JSON.stringify(accounts.body).includes('regular@fictional.invalid'));
});

test('backend denies all demo admin writes and unknown reads without modifying accounts', async t => {
  const h = await harness(t);
  const cookie = (await h.login('admin')).cookie;
  h.state[0].lockedUntil = new Date(Date.now() + 60000);
  const before = structuredClone(h.state);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const url of [`/api/admin/accounts/${identities.student.id}/unlock`, '/api/admin/accounts', '/api/admin/overview']) {
      assert.equal((await h.request(url, { cookie, method })).status, 403);
    }
  }
  for (const url of ['/api/admin/export', '/api/admin/users', '/api/admin/accounts/unrelated']) {
    assert.equal((await h.request(url, { cookie })).status, 403);
  }
  assert.deepEqual(h.state, before);
  assert.equal(h.calls.updates, 0);
});

test('student and unauthenticated sessions cannot read admin endpoints; identity changes invalidate sessions', async t => {
  const h = await harness(t);
  assert.equal((await h.request('/api/admin/accounts')).status, 401);
  const cookie = (await h.login()).cookie;
  assert.equal((await h.request('/api/admin/accounts', { cookie })).status, 403);
  const admin = (await h.login('admin')).cookie;
  h.state.find(u => u.id === identities.admin.id).role = 'STUDENT';
  assert.equal((await h.request('/api/admin/accounts', { cookie: admin })).status, 401);
});
