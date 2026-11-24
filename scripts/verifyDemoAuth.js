// Full-server integration checks. Only the isolated demo DB is ever supplied.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const { readConfig } = require('../demo/config');
const { identities, buildFixture, buildFixtures, passwordKey } = require('../demo/fixture');

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== '--apply') throw new Error('Use --apply to allow temporary synthetic records and demo session revocation.');
  const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '../.env.demo.local')));
  const config = readConfig(env, { write: true });
  const target = new URL(config.url);
  if (target.hostname !== 'localhost' || (target.port || '5432') !== '5432' || target.username !== 'mypaws_demo_owner') {
    throw new Error('Authentication integration checks require the approved local demo target and role.');
  }
  process.env.RUST_LOG = 'info';
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasources: { db: { url: config.url } } });
  const regularSecret = randomBytes(32).toString('hex');
  const demoSecret = randomBytes(32).toString('hex');
  let child;
  const sentinelStudent = randomUUID(), sentinelAdmin = randomUUID(), sentinelRecord = randomUUID(), sentinelAudit = randomUUID();
  let inserted = false;
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const stopping = new Promise(resolve => child.once('exit', resolve));
    child.kill();
    await stopping;
    child = null;
  }
  async function start(enabled) {
    child = fork(path.join(__dirname, '../server.js'), [], {
      cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      env: { ...process.env, DATABASE_URL: config.url, DIRECT_URL: config.url, DEMO_DATABASE_URL: config.url,
        DEMO_ENABLED: String(enabled), DEMO_PRESENTATION_ENABLED: 'false', DEMO_JWT_SECRET: demoSecret, JWT_SECRET: regularSecret,
        EMAIL_USER: '', EMAIL_PASS: '', NODE_ENV: 'production', PORT: '0', APP_BASE_URL: '', RUST_LOG: 'info' }
    });
    // Consume logs without exposing any accidental connection/error details.
    child.stdout.on('data', () => {});
    child.stderr.on('data', () => {});
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Demo server startup timed out.')), 20000);
      child.once('exit', () => { clearTimeout(timer); reject(new Error('Demo server failed to start; sensitive logs withheld.')); });
      child.on('message', message => {
        if (message.type === 'ready') { clearTimeout(timer); resolve(message.port); }
      });
    });
    return async (url, { body, cookie, method = body ? 'POST' : 'GET' } = {}) => {
      const response = await fetch(`http://127.0.0.1:${port}${url}`, {
        method, signal: AbortSignal.timeout(10000),
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined
      });
      return { status: response.status, headers: response.headers, cookie:response.headers.getSetCookie().find(c=>c.startsWith('token=')&&!c.startsWith('token=;'))?.split(';')[0], cookies:response.headers.getSetCookie().map(c=>c.split(';')[0]),
        body: await response.json().catch(() => null) };
    };
  }
  try {
    const [db] = await prisma.$queryRaw`SELECT current_database() AS database`;
    assert.equal(db.database, 'mypaws_redo_demo');
    const beforeUsers = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    assert.equal(beforeUsers.length, 3);
    let request = await start(true);
    const login = async role => {const pending=await request('/api/demo/login',{body:{email:identities[role].email,password:config.passwords[passwordKey(identities[role])]}});if(pending.status!==200)return pending;return request('/api/demo/verify-code',{cookie:pending.cookies.find(c=>c.startsWith('demo_pending=')),body:{code:pending.body.demoCode}});};
    const student = await login('student'), admin = await login('admin');
    assert.equal(student.status, 200);
    assert.equal(admin.status, 200);
    assert.match(student.headers.get('set-cookie'), /Secure/i);
    assert.match(student.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(student.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.equal((await request('/api/auth/me', { cookie: student.cookie })).body.user.role, 'STUDENT');
    assert.equal((await request('/api/auth/me', { cookie: admin.cookie })).body.user.role, 'ADMIN');
    for (const url of ['/api/student/me', '/api/student/audit-summary', '/api/student/audit-details',
      '/api/student/academic-progress', '/api/student/coursework', '/api/student/remaining-course-options', '/api/mycaps']) {
      assert.equal((await request(url, { cookie: student.cookie })).status, 200, url);
      assert.equal((await request(url, { cookie: admin.cookie })).status, 403, url);
      assert.equal((await request(url)).status, 401, url);
    }
    assert.equal((await request('/api/demo/login', { body: { email: identities.student.email, password: 'wrong' } })).status, 401);
    assert.equal((await request('/api/auth/login', { body: { email: identities.student.email, password: config.passwords.STUDENT } })).status, 401);
    assert.equal((await request('/api/auth/forgot-password', { body: { email: identities.admin.email } })).status, 200);
    await prisma.$transaction(async tx => {
      await tx.user.create({ data: { id: sentinelStudent, email: `fictional-student-${sentinelStudent}@demo.invalid`,
        passwordHash: beforeUsers[0].passwordHash, role: 'STUDENT' } });
      await tx.user.create({ data: { id: sentinelAdmin, email: `fictional-admin-${sentinelAdmin}@demo.invalid`,
        passwordHash: beforeUsers[0].passwordHash, role: 'ADMIN' } });
      await tx.studentRecord.create({ data: { id: sentinelRecord, studentNumber: `DEMO-SENTINEL-${sentinelRecord}`,
        name: 'Fictional isolation sentinel', userId: sentinelStudent } });
      await tx.degreeAudit.create({ data: { id: sentinelAudit, studentRecordId: sentinelRecord,
        programCode: 'DEMO-SENTINEL', programTitle: 'Fictional isolation sentinel', runDate: new Date() } });
    });
    inserted = true;
    const overview = await request('/api/admin/overview', { cookie: admin.cookie });
    assert.equal(overview.status, 200);
    assert.deepEqual(overview.body.overview, { studentAccounts: 2, adminAccounts: 1, studentRecords: 2 });
    const accounts = await request('/api/admin/accounts', { cookie: admin.cookie });
    assert.equal(accounts.status, 200);
    assert.equal(accounts.body.accounts.length, 2);
    assert.equal(accounts.body.accounts[0].id, identities.student.id);
    assert.equal((await request(`/api/student/audit-details?auditId=${sentinelAudit}`, { cookie: student.cookie })).status, 404);
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      assert.equal((await request(`/api/admin/accounts/${sentinelStudent}/unlock`, { cookie: admin.cookie, method })).status, 403);
      assert.equal((await request(`/api/admin/accounts/${identities.student.id}/unlock`, { cookie: admin.cookie, method })).status, 403);
    }
    assert.equal((await request('/api/admin/export', { cookie: admin.cookie })).status, 403);
    assert.equal((await request('/api/admin/accounts', { cookie: student.cookie })).status, 403);
    const studentUser = beforeUsers.find(u => u.id === identities.student.id);
    const expired = jwt.sign({ userId: studentUser.id, sessionVersion: studentUser.sessionVersion, demo: true }, demoSecret,
      { algorithm: 'HS256', issuer: 'mypaws-demo', audience: 'mypaws-demo-browser', expiresIn: -1 });
    const downgrade = jwt.sign({ userId: identities.admin.id, sessionVersion: beforeUsers.find(u => u.id === identities.admin.id).sessionVersion }, regularSecret);
    for (const token of [expired, downgrade]) assert.equal((await request('/api/auth/me', { cookie: `token=${token}` })).status, 401);
    assert.deepEqual(await prisma.user.findMany({ where: { id: { in: beforeUsers.map(u => u.id) } }, orderBy: { id: 'asc' } }), beforeUsers);
    await prisma.user.update({ where: { id: identities.student.id }, data: { sessionVersion: { increment: 1 } } });
    assert.equal((await request('/api/auth/me', { cookie: student.cookie })).status, 401);
    const logout = await request('/api/auth/logout', { method: 'POST', cookie: admin.cookie });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /token=;/);
    await stop();
    await prisma.$transaction(async tx => {
      await tx.degreeAudit.delete({ where: { id: sentinelAudit } });
      await tx.studentRecord.delete({ where: { id: sentinelRecord } });
      await tx.user.deleteMany({ where: { id: { in: [sentinelStudent, sentinelAdmin] } } });
    });
    inserted = false;
    request = await start(false);
    assert.equal((await request('/api/demo/login', { body: { email: identities.admin.email, password: config.passwords.ADMIN } })).status, 404);
    assert.equal((await request('/api/auth/me', { cookie: admin.cookie })).status, 401);
    assert.equal(await prisma.user.count(), 3);
    assert.equal(await prisma.studentRecord.count(), 2);
    assert.equal(await prisma.degreeAudit.count(), 2);
    assert.equal(await prisma.plannedCourse.count(), buildFixtures().reduce((n, f) => n + f.plan.courses.length, 0));
    console.log('PASS: full-server demo student/admin login, secure cookies, all student APIs, admin isolation with fictional sentinels, denied mutations, expired/revoked/downgraded sessions, logout, and disabled mode.');
    console.log('No regular email credentials used. Sentinels removed; only demo student session version advanced.');
  } finally {
    await stop();
    if (inserted) await prisma.$transaction(async tx => {
      await tx.degreeAudit.deleteMany({ where: { id: sentinelAudit } });
      await tx.studentRecord.deleteMany({ where: { id: sentinelRecord } });
      await tx.user.deleteMany({ where: { id: { in: [sentinelStudent, sentinelAdmin] } } });
    });
    await prisma.$disconnect();
  }
}

main().catch(error => {
  if (error.name?.startsWith('Prisma')) console.error(`Demo auth validation failed (${error.code || error.name}); sensitive details withheld.`);
  else console.error(error.message);
  process.exitCode = 1;
});
