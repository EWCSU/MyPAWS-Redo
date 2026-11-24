// Explicitly opt-in integration checks. Writes ONLY to the approved demo DB.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');
const bcrypt = require('bcrypt');
const { readConfig } = require('../demo/config');
const { identities, buildFixture, passwordKey } = require('../demo/fixture');
const { setupDemo, assertOwnership } = require('../demo/setup');
const { organizeAudit, remainingRequirements } = require('../utils/auditLogic');
const { auditGpa } = require('../utils/auditGpa');

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== '--apply') throw new Error('Integration checks require --apply; they reset only demo data.');
  const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '../.env.demo.local')));
  const config = { ...readConfig(env, { write: true }), approved: env.DEMO_DATABASE_WRITE_APPROVED };
  const target = new URL(config.url);
  if (target.hostname !== 'localhost' || (target.port || '5432') !== '5432' || target.username !== 'mypaws_demo_owner') {
    throw new Error('Local integration checks require the approved local demo target and role.');
  }
  process.env.RUST_LOG = 'info';
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasources: { db: { url: config.url } } });
  const fixture = buildFixture();
  const models = ['user', 'studentRecord', 'degreeAudit', 'degreeRequirement', 'degreeSubrequirement',
    'auditCourse', 'allowedCourseRule', 'academicPlan', 'plannedCourse'];
  const counts = async () => Object.fromEntries(await Promise.all(models.map(async m => [m, await prisma[m].count()])));
  try {
    const [connection] = await prisma.$queryRaw`SELECT current_database() AS database, current_user AS role`;
    assert.equal(connection.database, 'mypaws_redo_demo');
    assert.equal(connection.role, 'mypaws_demo_owner');
    const [role] = await prisma.$queryRaw`SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    assert.ok(Object.values(role).every(value => value === false));
    const migrations = await prisma.$queryRaw`SELECT count(*)::int AS count FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    assert.equal(migrations[0].count, 8);
    await setupDemo(prisma, config);
    const firstCounts = await counts();
    assert.deepEqual(firstCounts, { user: 3, studentRecord: 2, degreeAudit: 2, degreeRequirement: 46,
      degreeSubrequirement: 78, auditCourse: 53, allowedCourseRule: 25, academicPlan: 2, plannedCourse: 25 });
    const beforeUsers = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    await setupDemo(prisma, config);
    await Promise.all([setupDemo(prisma, config), setupDemo(prisma, config)]);
    assert.deepEqual(await counts(), firstCounts);
    assert.deepEqual(await prisma.user.findMany({ orderBy: { id: 'asc' } }), beforeUsers);
    for (const identity of Object.values(identities)) {
      const user = await prisma.user.findUnique({ where: { id: identity.id } });
      assert.equal(user.role, identity.role);
      assert.equal(bcrypt.getRounds(user.passwordHash), 12);
      assert.ok(await bcrypt.compare(config.passwords[passwordKey(identity)], user.passwordHash));
    }
    const audit = await prisma.degreeAudit.findUnique({ where: { id: fixture.audit.id }, include: {
      requirements: { include: { subrequirements: { include: { courses: true, allowableCourseRules: true } } } }
    } });
    assert.equal(organizeAudit(audit).requirements.length, 23);
    const remaining = remainingRequirements(audit).flatMap(r => r.subrequirements);
    assert.equal(remaining.filter(s => s.status === 'in-progress').length, 3);
    assert.equal(remaining.filter(s => s.status === 'unfulfilled').length, 1);
    for (const req of audit.requirements.filter(r => r.sourceData.GOTGPA !== undefined)) {
      assert.equal(auditGpa(req.sourceData).value, Number(req.sourceData.GOTGPA));
    }
    const course = await prisma.plannedCourse.findUnique({ where: { id: fixture.plan.courses[0].id } });
    await prisma.plannedCourse.update({ where: { id: course.id }, data: { notes: 'Temporary demo verification edit' } });
    await setupDemo(prisma, config);
    assert.equal((await prisma.plannedCourse.findUnique({ where: { id: course.id } })).notes, 'Temporary demo verification edit');
    await assert.rejects(prisma.plannedCourse.create({ data: { academicPlanId: fixture.plan.id,
      courseCode: course.courseCode, term: course.term, year: course.year } }), error => error.code === 'P2002');
    // Inject a failure after reset has deleted both graphs. PostgreSQL must roll
    // back the deletes and authentication changes, not merely retain row counts.
    const beforeAudit = await prisma.degreeAudit.findUnique({ where: { id: fixture.audit.id } });
    const beforeResetUsers = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    const failing = { $transaction: (fn, options) => prisma.$transaction(tx => fn(new Proxy(tx, {
      get(object, key) {
        if (key === 'degreeAudit') return new Proxy(object.degreeAudit, {
          get(model, method) { return method === 'create' ? async () => { throw new Error('Injected reset failure'); } : model[method]; }
        });
        return object[key];
      }
    })), options) };
    await assert.rejects(setupDemo(failing, config, { reset: true }), /Injected reset failure/);
    assert.deepEqual(await counts(), firstCounts);
    assert.deepEqual(await prisma.degreeAudit.findUnique({ where: { id: fixture.audit.id } }), beforeAudit);
    assert.deepEqual(await prisma.user.findMany({ orderBy: { id: 'asc' } }), beforeResetUsers);
    assert.equal((await prisma.plannedCourse.findUnique({ where: { id: course.id } })).notes, 'Temporary demo verification edit');
    // A non-demo sentinel exists only inside a transaction that must roll back.
    await assert.rejects(prisma.$transaction(async tx => {
      await tx.user.create({ data: { id: 'demo-test-sentinel', email: 'sentinel@demo.invalid',
        passwordHash: beforeUsers[0].passwordHash, role: 'STUDENT' } });
      await assertOwnership(tx, fixture);
    }), /Unexpected records/);
    assert.equal(await prisma.user.count({ where: { id: 'demo-test-sentinel' } }), 0);
    await setupDemo(prisma, config, { reset: true });
    assert.deepEqual(await counts(), firstCounts);
    assert.equal((await prisma.plannedCourse.findUnique({ where: { id: course.id } })).notes, fixture.plan.courses[0].notes);
    const afterUsers = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    for (let i = 0; i < afterUsers.length; i++) assert.equal(afterUsers[i].sessionVersion, beforeResetUsers[i].sessionVersion + 1);
    console.log('PASS: target/role, eight migrations, row counts, bcrypt, sequential/concurrent idempotency, audit utilities, planner persistence/uniqueness, rollback, collision refusal, and reset.');
    console.log(JSON.stringify(await counts()));
  } finally { await prisma.$disconnect(); }

  // Read permission metadata only. No student rows or solo writes are requested.
  const permissionCheck = spawnSync(process.env.PSQL_EXECUTABLE || 'C:/Program Files/PostgreSQL/16/bin/psql.exe',
    ['-X', '-w', '-v', 'ON_ERROR_STOP=1', '-At'], {
      encoding: 'utf8', timeout: 10000,
      input: `SELECT COALESCE(bool_or(has_table_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')),false)
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','f');`,
      env: { ...process.env, PGHOST: 'localhost', PGPORT: '5432', PGDATABASE: 'mypaws_redo_solo',
        PGUSER: decodeURIComponent(target.username), PGPASSWORD: decodeURIComponent(target.password), PGCONNECT_TIMEOUT: '5' }
    });
  // PostgreSQL may allow a metadata-only connection through PUBLIC CONNECT;
  // table privileges must still be absent. A rejected connection is also safe.
  if (permissionCheck.status === 0) {
    assert.equal(permissionCheck.stdout.trim(), 'f', 'Demo role unexpectedly has solo table privileges');
    console.log('PASS: demo role has no privileges on solo public tables (metadata-only verification).');
  } else if (/permission denied for database/.test(permissionCheck.stderr || '')) {
    console.log('PASS: demo role cannot connect to the solo database.');
  } else throw new Error('Could not verify demo role isolation; no sensitive query output was logged.');
}

main().catch(error => {
  if (error.name?.startsWith('Prisma')) console.error(`Live demo verification failed (${error.code || error.name}); connection details withheld.`);
  else console.error(error.message);
  process.exitCode = 1;
});
