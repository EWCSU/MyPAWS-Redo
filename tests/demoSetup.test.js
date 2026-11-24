const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');
const { readConfig, DATABASE_NAME } = require('../demo/config');
const { setupDemo, nestedAudit } = require('../demo/setup');
const { identities, buildFixture, buildLegacyFixture } = require('../demo/fixture');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

function config() {
  return { url: `postgresql://unused:unused@localhost:5432/${DATABASE_NAME}?schema=public`,
    approved: DATABASE_NAME, passwords: { STUDENT: `Student9${randomBytes(12).toString('hex')}`,
      STUDENT2: `Earlier9${randomBytes(12).toString('hex')}`, ADMIN: `Admin9${randomBytes(12).toString('hex')}` } };
}
function matches(row, where) {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(w => matches(row, w));
    if (value && typeof value === 'object') {
      if ('notIn' in value) return !value.notIn.includes(row[key]);
      if ('not' in value) return row[key] !== value.not;
    }
    return row[key] === value;
  });
}
// Transactional orchestration double; intentionally not a PostgreSQL emulator.
function database({ name = DATABASE_NAME, failCreate = false } = {}) {
  const db = { state: { user: [], studentRecord: [], degreeAudit: [], academicPlan: [] }, transactions: 0 };
  db.$transaction = async fn => {
    db.transactions++;
    const next = structuredClone(db.state);
    const tx = { $queryRaw: async strings => strings.join('').includes('current_database') ?
      [{ database: name, schema: 'public' }] : [] };
    for (const model of Object.keys(next)) {
      const find = where => next[model].filter(row => matches(row, where));
      tx[model] = {
        count: async ({ where }) => find(where).length,
        findMany: async ({ where }) => structuredClone(find(where)),
        findUnique: async ({ where }) => structuredClone(find(where)[0] || null),
        create: async ({ data }) => {
          if (failCreate && model === 'degreeAudit') throw new Error('Injected failure');
          next[model].push(structuredClone(data));
          return data;
        },
        upsert: async ({ where, create, update }) => {
          let row = find(where)[0];
          if (!row) { row = structuredClone(create); row.sessionVersion ??= 0; next[model].push(row); }
          else for (const [key, value] of Object.entries(update)) {
            row[key] = value && typeof value === 'object' && 'increment' in value ? row[key] + value.increment : value;
          }
          return row;
        },
        update: async ({ where, data }) => {
          const row = find(where)[0];
          for (const [key, value] of Object.entries(data)) row[key] = value?.increment ? row[key] + value.increment : value;
          return row;
        },
        deleteMany: async ({ where }) => { next[model] = next[model].filter(row => !matches(row, where)); }
      };
    }
    const result = await fn(tx);
    db.state = next;
    return result;
  };
  return db;
}

test('configuration rejects solo URLs, missing approval, schema changes, and regular-target overlap', () => {
  const cfg = config();
  const env = { DEMO_DATABASE_URL: cfg.url, DEMO_DATABASE_WRITE_APPROVED: DATABASE_NAME,
    DEMO_STUDENT_PASSWORD: cfg.passwords.STUDENT, DEMO_STUDENT2_PASSWORD: cfg.passwords.STUDENT2, DEMO_ADMIN_PASSWORD: cfg.passwords.ADMIN };
  assert.equal(readConfig(env, { write: true }).target.database, DATABASE_NAME);
  for (const patch of [ { DEMO_DATABASE_URL: undefined },
    { DEMO_DATABASE_URL: cfg.url.replace(DATABASE_NAME, 'mypaws_redo_solo') },
    { DEMO_DATABASE_URL: cfg.url.replace('schema=public', 'schema=private') },
    { DEMO_DATABASE_WRITE_APPROVED: '' }, { DEMO_STUDENT_PASSWORD: '' },
    { DEMO_STUDENT_PASSWORD: 'Student9' + 'x'.repeat(73) },
    { DATABASE_URL: cfg.url }, { DIRECT_URL: cfg.url } ]) {
    assert.throws(() => readConfig({ ...env, ...patch }, { write: true }));
  }
});

test('CLI preview succeeds with an unreachable target without credentials or a database connection', () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, '../scripts/setupDemo.js')], {
    encoding: 'utf8', env: { ...process.env, DATABASE_URL: '', DIRECT_URL: '',
      DEMO_DATABASE_URL: `postgresql://preview:private-placeholder@127.0.0.1:1/${DATABASE_NAME}?schema=public`,
      DEMO_STUDENT_PASSWORD: '', DEMO_ADMIN_PASSWORD: '', DEMO_DATABASE_WRITE_APPROVED: '' }
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /No database connection or writes/);
  assert.ok(!result.stdout.includes('private-placeholder'));
  assert.ok(!result.stdout.includes('postgresql://'));
});

test('setup twice retains exactly three accounts, two students/audits/plans, hashes, and plan edits', async () => {
  const db = database(), cfg = config();
  await setupDemo(db, cfg);
  const hash = db.state.user[0].passwordHash;
  assert.notEqual(hash, cfg.passwords.STUDENT);
  assert.ok(await bcrypt.compare(cfg.passwords.STUDENT, hash));
  assert.equal(bcrypt.getRounds(hash), 12);
  db.state.academicPlan[0].courses.create[0].notes = 'Visitor edit';
  await setupDemo(db, cfg);
  assert.deepEqual(Object.values(db.state).map(rows => rows.length), [3, 2, 2, 2]);
  assert.equal(db.state.user[0].passwordHash, hash);
  assert.equal(db.state.academicPlan[0].courses.create[0].notes, 'Visitor edit');
  const reqs = db.state.degreeAudit[0].requirements.create;
  assert.equal(reqs.length, 23);
  assert.equal(reqs.flatMap(r => r.subrequirements.create).length, 39);
});

test('explicit reset restores plan and clears demo challenges while revoking sessions', async () => {
  const db = database(), cfg = config();
  await setupDemo(db, cfg);
  db.state.academicPlan[0].courses.create = [];
  db.state.user[0].twoFactorCode = 'old challenge';
  const updated = config();
  await setupDemo(db, updated, { reset: true });
  assert.equal(db.state.academicPlan[0].courses.create.length, 1);
  assert.equal(db.state.user[0].sessionVersion, 1);
  assert.equal(db.state.user[0].twoFactorCode, null);
  assert.ok(await bcrypt.compare(updated.passwords.STUDENT, db.state.user[0].passwordHash));
  assert.equal(db.state.degreeAudit.length, 2);
});

test('unexpected records, identity collisions, and wrong connected database fail without writes', async () => {
  for (const scenario of ['mixed', 'identity', 'ownership', 'wrong']) {
    const db = database({ name: scenario === 'wrong' ? 'mypaws_redo_solo' : DATABASE_NAME });
    if (scenario === 'mixed') db.state.user.push({ id: 'unrelated', email: 'sentinel@invalid', role: 'STUDENT' });
    if (scenario === 'identity') db.state.user.push({ ...identities.admin, role: 'STUDENT' });
    if (scenario === 'ownership') db.state.studentRecord.push({ ...buildFixture().student, userId: 'unrelated' });
    const before = structuredClone(db.state);
    await assert.rejects(setupDemo(db, config()));
    assert.deepEqual(db.state, before);
  }
});

test('transaction failure rolls back accounts and graph; approval is checked before connecting', async () => {
  const db = database({ failCreate: true });
  await assert.rejects(setupDemo(db, config()), /Injected failure/);
  assert.deepEqual(Object.values(db.state).map(rows => rows.length), [0, 0, 0, 0]);
  const cfg = config();
  cfg.approved = '';
  const fresh = database();
  await assert.rejects(setupDemo(fresh, cfg), /writes require/);
  assert.equal(fresh.transactions, 0);
});

test('v1 upgrade requires explicit approval, preserves existing passwords, and is repeatable', async () => {
  const db = database(), cfg = config(), legacy = buildLegacyFixture();
  const passwordHash = await bcrypt.hash(cfg.passwords.STUDENT, 12);
  db.state.user.push({ ...identities.student, passwordHash, sessionVersion: 4 });
  db.state.user.push({ ...identities.admin, passwordHash, sessionVersion: 2 });
  db.state.studentRecord.push(legacy.student);
  db.state.degreeAudit.push(nestedAudit(legacy));
  db.state.academicPlan.push({ id: legacy.plan.id, studentRecordId: legacy.student.id, courses: { create: legacy.plan.courses } });
  const before = structuredClone(db.state);
  await assert.rejects(setupDemo(db, cfg));
  assert.deepEqual(db.state, before);
  await setupDemo(db, cfg, { upgrade: true });
  assert.equal(db.state.user.find(u => u.id === identities.student.id).passwordHash, passwordHash);
  assert.equal(db.state.user.find(u => u.id === identities.admin.id).passwordHash, passwordHash);
  assert.equal(db.state.user.find(u => u.id === identities.student.id).sessionVersion, 5);
  assert.equal(db.state.studentRecord[0].name, 'Alex Demo');
  assert.deepEqual(Object.values(db.state).map(rows => rows.length), [3, 2, 2, 2]);
  const upgraded = structuredClone(db.state);
  await setupDemo(db, cfg, { upgrade: true });
  assert.deepEqual(db.state, upgraded);
});

test('upgrade refuses altered legacy academic data and rolls back completely', async () => {
  const db = database(), legacy = buildLegacyFixture();
  db.state.studentRecord.push(legacy.student);
  const audit = nestedAudit(legacy);
  audit.requirements.create[0].sourceData.NEEDHRS = '999';
  db.state.degreeAudit.push(audit);
  const before = structuredClone(db.state);
  await assert.rejects(setupDemo(db, config(), { upgrade: true }), /differs from the known synthetic fixture/);
  assert.deepEqual(db.state, before);
});

test('failure while replacing the legacy graph preserves its records and account hashes', async () => {
  const db = database({ failCreate: true }), legacy = buildLegacyFixture(), cfg = config();
  db.state.user.push({ ...identities.student, passwordHash: 'existing-hash-sentinel', sessionVersion: 3 });
  db.state.user.push({ ...identities.admin, passwordHash: 'admin-hash-sentinel', sessionVersion: 2 });
  db.state.studentRecord.push(legacy.student);
  db.state.degreeAudit.push(nestedAudit(legacy));
  db.state.academicPlan.push({ id: legacy.plan.id, studentRecordId: legacy.student.id, courses: { create: legacy.plan.courses } });
  const before = structuredClone(db.state);
  await assert.rejects(setupDemo(db, cfg, { upgrade: true }), /Injected failure/);
  assert.deepEqual(db.state, before);
});
