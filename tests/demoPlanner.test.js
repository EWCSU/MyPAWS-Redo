const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { randomUUID } = require('node:crypto');
const { buildFixture, identities } = require('../demo/fixture');
const { harness } = require('./helpers/demoHttp');

function browser() {
  const data = new Map();
  const user = { ...identities.student };
  const context = { window: { pawsAccountSession: Promise.resolve({ user, demo: true }) }, crypto: { randomUUID },
    sessionStorage: { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) },
    location: { replace: target => { context.redirect = target; } },
    fetch: async url => ({ ok: true, status: 200, json: async () => url === '/api/auth/me'
      ? { user, demo: true } : { plan: structuredClone(buildFixture().plan) } }) };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/LoginUI/DemoPlanner.js'), 'utf8'), context);
  return { context, planner: context.window.demoPlanner };
}

test('browser plans support create, edit, delete, reset and isolation without database writes', async () => {
  const a = browser(), b = browser();
  assert.equal((await a.planner.request('/api/mycaps')).plan.courses.length, 11);
  const body = JSON.stringify({ courseCode: 'demo 1234', term: 'Fall', year: 2028, notes: 'Synthetic note' });
  await a.planner.request('/api/mycaps/courses', { method: 'POST', body });
  let courses = (await a.planner.request('/api/mycaps')).plan.courses;
  assert.equal(courses.length, 12);
  assert.equal((await b.planner.request('/api/mycaps')).plan.courses.length, 11);
  await assert.rejects(a.planner.request('/api/mycaps/courses', { method: 'POST', body }), /already planned/);
  const id = courses.find(c => c.courseCode === 'DEMO 1234').id;
  await a.planner.request(`/api/mycaps/courses/${id}`, { method: 'PUT', body: body.replace('Fall', 'Spring') });
  assert.equal((await a.planner.request('/api/mycaps')).plan.courses.find(c => c.id === id).term, 'Spring');
  await a.planner.request(`/api/mycaps/courses/${id}`, { method: 'DELETE' });
  assert.equal((await a.planner.request('/api/mycaps')).plan.courses.length, 11);
  await a.planner.request('/api/mycaps/courses', { method: 'POST', body });
  await a.planner.reset();
  assert.equal((await a.planner.request('/api/mycaps')).plan.courses.length, 11);
});

test('planner refuses invalid input and expired sessions; regular accounts retain server APIs', async () => {
  const b = browser();
  await assert.rejects(b.planner.request('/api/mycaps/courses', { method: 'POST', body: JSON.stringify({ courseCode: '<script>' }) }), /valid course/);
  b.context.fetch = async () => ({ status: 401, ok: false });
  await assert.rejects(b.planner.request('/api/mycaps'), /log in/);
  assert.equal(b.context.redirect, '/LoginUI/Main.html');
  const regular = browser(); regular.context.window.pawsAccountSession = Promise.resolve({ user: {}, demo: false });
  assert.equal(await regular.planner.request('/api/mycaps/courses', { method: 'POST', body: '{}' }), null);
});

test('server rejects direct demo MyCAPS mutations independently of the browser', async t => {
  const h = await harness(t);
  const cookie = (await h.login()).cookie;
  for (const method of ['POST', 'PUT', 'DELETE']) {
    assert.equal((await h.request('/api/mycaps/courses/another-users-course', { cookie, method })).status, 403);
  }
  assert.equal(h.calls.updates, 0);
});
