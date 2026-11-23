const bcrypt = require('bcrypt');
const { DATABASE_NAME } = require('./config');
const { identities, buildFixture } = require('./fixture');

async function assertOwnership(tx, fixture) {
  // A demo database is exclusively synthetic. Refuse a mixed or unexpected database.
  const unexpected = await Promise.all([
    tx.user.count({ where: { id: { notIn: [identities.student.id, identities.admin.id] } } }),
    tx.studentRecord.count({ where: { id: { not: fixture.student.id } } }),
    tx.degreeAudit.count({ where: { id: { not: fixture.audit.id } } }),
    tx.academicPlan.count({ where: { id: { not: fixture.plan.id } } })
  ]);
  if (unexpected.some(Boolean)) throw new Error('Unexpected records in demo database; no changes made.');
  for (const identity of Object.values(identities)) {
    const candidates = await tx.user.findMany({ where: { OR: [{ id: identity.id }, { email: identity.email }] } });
    if (candidates.some(u => u.id !== identity.id || u.email !== identity.email || u.role !== identity.role)) {
      throw new Error('Demo account identity collision; no changes made.');
    }
  }
  const students = await tx.studentRecord.findMany({ where: { OR: [
    { id: fixture.student.id }, { studentNumber: fixture.student.studentNumber }, { userId: identities.student.id }
  ] } });
  if (students.some(s => s.id !== fixture.student.id || s.studentNumber !== fixture.student.studentNumber ||
      s.userId !== identities.student.id || s.name !== fixture.student.name)) {
    throw new Error('Demo student ownership mismatch; no changes made.');
  }
  const audits = await tx.degreeAudit.findMany({ where: { OR: [
    { id: fixture.audit.id }, { sourceAuditSequence: fixture.audit.sourceAuditSequence }
  ] } });
  if (audits.some(a => a.id !== fixture.audit.id || a.sourceAuditSequence !== fixture.audit.sourceAuditSequence ||
      a.studentRecordId !== fixture.student.id || a.sourceJobId !== 'SYNTHETIC-DEMO')) {
    throw new Error('Demo audit ownership mismatch; no changes made.');
  }
  const plans = await tx.academicPlan.findMany({ where: { OR: [
    { id: fixture.plan.id }, { studentRecordId: fixture.student.id }
  ] } });
  if (plans.some(p => p.id !== fixture.plan.id || p.studentRecordId !== fixture.student.id)) {
    throw new Error('Demo plan ownership mismatch; no changes made.');
  }
}

function nestedAudit(fixture) {
  const { requirements, ...audit } = fixture.audit;
  return { ...audit, studentRecordId: fixture.student.id, requirements: { create: requirements.map(r => {
    const { subrequirements, ...requirement } = r;
    return { ...requirement, subrequirements: { create: subrequirements.map(s => {
      const { courses, allowableCourseRules, ...sub } = s;
      return { ...sub, courses: { create: courses }, allowableCourseRules: { create: allowableCourseRules } };
    }) } };
  }) } };
}

async function setupDemo(prisma, config, { reset = false } = {}) {
  // Validate even if this module is called without the CLI.
  const { readConfig } = require('./config');
  readConfig({ DEMO_DATABASE_URL: config.url, DEMO_DATABASE_WRITE_APPROVED: config.approved,
    DEMO_STUDENT_PASSWORD: config.passwords.STUDENT, DEMO_ADMIN_PASSWORD: config.passwords.ADMIN }, { write: true });
  const fixture = buildFixture();
  const hashes = {};
  for (const identity of Object.values(identities)) hashes[identity.role] = await bcrypt.hash(config.passwords[identity.role], 12);
  return prisma.$transaction(async tx => {
    const [target] = await tx.$queryRaw`SELECT current_database() AS database, current_schema() AS schema`;
    if (target.database !== DATABASE_NAME || target.schema !== 'public') throw new Error('Connected database/schema differs from approved demo target.');
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(73190426)::text`;
    await assertOwnership(tx, fixture);
    for (const identity of Object.values(identities)) {
      await tx.user.upsert({ where: { id: identity.id },
        create: { ...identity, passwordHash: hashes[identity.role] },
        update: reset ? { passwordHash: hashes[identity.role], failedLoginAttempts: 0, lockedUntil: null,
          twoFactorCode: null, twoFactorExpires: null, passwordResetTokenHash: null,
          passwordResetExpires: null, sessionVersion: { increment: 1 } } : {} });
    }
    await tx.studentRecord.upsert({ where: { id: fixture.student.id }, create: fixture.student, update: {} });
    if (reset) {
      await tx.academicPlan.deleteMany({ where: { id: fixture.plan.id, studentRecordId: fixture.student.id } });
      await tx.degreeAudit.deleteMany({ where: { id: fixture.audit.id, studentRecordId: fixture.student.id,
        sourceAuditSequence: fixture.audit.sourceAuditSequence } });
    }
    if (!await tx.degreeAudit.findUnique({ where: { id: fixture.audit.id } })) {
      await tx.degreeAudit.create({ data: nestedAudit(fixture) });
    }
    if (!await tx.academicPlan.findUnique({ where: { id: fixture.plan.id } })) {
      await tx.academicPlan.create({ data: { id: fixture.plan.id, studentRecordId: fixture.student.id,
        courses: { create: fixture.plan.courses } } });
    }
    return { status: reset ? 'reset' : 'ready', accounts: Object.values(identities).map(u => ({ email: u.email, role: u.role })),
      totals: fixture.totals };
  }, { maxWait: 10000, timeout: 30000 });
}

module.exports = { setupDemo, assertOwnership, nestedAudit };
