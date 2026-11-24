const bcrypt = require('bcrypt');
const { DATABASE_NAME } = require('./config');
const { identities, buildFixtures, buildLegacyFixture, passwordKey } = require('./fixture');

function auditSignature(audit) {
  const rows = value => Array.isArray(value) ? value : value?.create || [];
  const pick = (row, keys) => Object.fromEntries(keys.map(key => [key, row[key] ?? null]));
  const sorted = list => list.sort((a, b) => a.id.localeCompare(b.id));
  const graph = sorted(rows(audit.requirements).map(req => ({
    ...pick(req, ['id', 'sourceRtabx', 'sourceName', 'title', 'satisfiedCode', 'sourceData']),
    subrequirements: sorted(rows(req.subrequirements).map(sub => ({
      ...pick(sub, ['id', 'sourceStabx', 'sourceSubreqId', 'title', 'satisfiedCode', 'sourceData']),
      courses: sorted(rows(sub.courses).map(c => ({ ...pick(c, ['id', 'sourceIntSeqNo', 'courseCode', 'courseTitle', 'termCode', 'grade', 'inProgressCode', 'sourceData']), credits: Number(c.credits) }))),
      allowableCourseRules: sorted(rows(sub.allowableCourseRules).map(rule => pick(rule, ['id', 'sourceIntSeqNo', 'coursePattern', 'ruleType', 'sourceData'])))
    })))
  })));
  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
    return value;
  }
  return JSON.stringify(canonical(graph));
}

async function assertOwnership(tx, fixtures = buildFixtures(), { allowLegacy = false } = {}) {
  fixtures = Array.isArray(fixtures) ? fixtures : buildFixtures();
  // A demo database is exclusively synthetic. Refuse a mixed or unexpected database.
  const unexpected = await Promise.all([
    tx.user.count({ where: { id: { notIn: Object.values(identities).map(u => u.id) } } }),
    tx.studentRecord.count({ where: { id: { notIn: fixtures.map(f => f.student.id) } } }),
    tx.degreeAudit.count({ where: { id: { notIn: fixtures.map(f => f.audit.id) } } }),
    tx.academicPlan.count({ where: { id: { notIn: fixtures.map(f => f.plan.id) } } })
  ]);
  if (unexpected.some(Boolean)) throw new Error('Unexpected records in demo database; no changes made.');
  for (const identity of Object.values(identities)) {
    const candidates = await tx.user.findMany({ where: { OR: [{ id: identity.id }, { email: identity.email }] } });
    if (candidates.some(u => u.id !== identity.id || u.email !== identity.email || u.role !== identity.role)) {
      throw new Error('Demo account identity collision; no changes made.');
    }
  }
  for (const fixture of fixtures) {
  const legacy = allowLegacy && fixture.key === 'student' ? buildLegacyFixture() : null;
  const students = await tx.studentRecord.findMany({ where: { OR: [
    { id: fixture.student.id }, { studentNumber: fixture.student.studentNumber }, { userId: fixture.student.userId }
  ] } });
  if (students.some(s => s.id !== fixture.student.id || s.studentNumber !== fixture.student.studentNumber ||
      s.userId !== fixture.student.userId || ![fixture.student.name, legacy?.student.name].includes(s.name))) {
    throw new Error('Demo student ownership mismatch; no changes made.');
  }
  const audits = await tx.degreeAudit.findMany({ where: { OR: [
    { id: fixture.audit.id }, { sourceAuditSequence: fixture.audit.sourceAuditSequence }
  ] } });
  const academicSequence = `SYNTHETIC-CSCI-V3:${fixture.key}`;
  if (audits.some(a => a.id !== fixture.audit.id || a.studentRecordId !== fixture.student.id ||
      !((a.sourceAuditSequence === academicSequence && a.sourceJobId === 'SYNTHETIC-CSCI-V3' && a.programCode === 'CSCI') ||
        (a.sourceAuditSequence === fixture.audit.sourceAuditSequence && a.sourceJobId === 'SYNTHETIC-DEMO-V2') ||
        (legacy && a.sourceAuditSequence === legacy.audit.sourceAuditSequence && a.sourceJobId === legacy.audit.sourceJobId)))) {
    throw new Error('Demo audit ownership mismatch; no changes made.');
  }
  if (legacy && audits.some(a => a.sourceAuditSequence === legacy.audit.sourceAuditSequence)) {
    const existing = await tx.degreeAudit.findUnique({ where: { id: legacy.audit.id }, include: {
      requirements: { include: { subrequirements: { include: { courses: true, allowableCourseRules: true } } } }
    } });
    if (existing.programCode !== legacy.audit.programCode || existing.programTitle !== legacy.audit.programTitle ||
        auditSignature(existing) !== auditSignature(legacy.audit)) {
      throw new Error('Legacy demo audit differs from the known synthetic fixture; refusing automatic upgrade.');
    }
  }
  const plans = await tx.academicPlan.findMany({ where: { OR: [
    { id: fixture.plan.id }, { studentRecordId: fixture.student.id }
  ] } });
  if (plans.some(p => p.id !== fixture.plan.id || p.studentRecordId !== fixture.student.id)) {
    throw new Error('Demo plan ownership mismatch; no changes made.');
  }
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

async function setupDemo(prisma, config, { reset = false, upgrade = false } = {}) {
  // Validate even if this module is called without the CLI.
  const { readConfig } = require('./config');
  readConfig({ DEMO_DATABASE_URL: config.url, DEMO_DATABASE_WRITE_APPROVED: config.approved,
    DEMO_STUDENT_PASSWORD: config.passwords.STUDENT, DEMO_STUDENT2_PASSWORD: config.passwords.STUDENT2,
    DEMO_ADMIN_PASSWORD: config.passwords.ADMIN }, { write: true });
  const fixtures = buildFixtures();
  const hashes = {};
  for (const identity of Object.values(identities)) hashes[identity.id] = await bcrypt.hash(config.passwords[passwordKey(identity)], 12);
  return prisma.$transaction(async tx => {
    const [target] = await tx.$queryRaw`SELECT current_database() AS database, current_schema() AS schema`;
    if (target.database !== DATABASE_NAME || target.schema !== 'public') throw new Error('Connected database/schema differs from approved demo target.');
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(73190426)::text`;
    await assertOwnership(tx, fixtures, { allowLegacy: upgrade });
    // An academic V3 database must never be reset back to historical V2 fixtures.
    if (reset && await tx.degreeAudit.count({ where: { sourceJobId: 'SYNTHETIC-CSCI-V3' } })) {
      throw new Error('Academic V3 data requires the credential-preserving academic updater, not demo:reset.');
    }
    for (const identity of Object.values(identities)) {
      await tx.user.upsert({ where: { id: identity.id },
        create: { ...identity, passwordHash: hashes[identity.id] },
        update: reset ? { passwordHash: hashes[identity.id], failedLoginAttempts: 0, lockedUntil: null,
          twoFactorCode: null, twoFactorExpires: null, passwordResetTokenHash: null,
          passwordResetExpires: null, sessionVersion: { increment: 1 } } : {} });
    }
    for (const fixture of fixtures) {
    const existing = await tx.degreeAudit.findUnique({ where: { id: fixture.audit.id } });
    const upgrading = upgrade && existing?.sourceAuditSequence === buildLegacyFixture().audit.sourceAuditSequence;
    await tx.studentRecord.upsert({ where: { id: fixture.student.id }, create: fixture.student,
      update: upgrading ? { name: fixture.student.name } : {} });
    if (reset || upgrading) {
      await tx.academicPlan.deleteMany({ where: { id: fixture.plan.id, studentRecordId: fixture.student.id } });
      await tx.degreeAudit.deleteMany({ where: { id: fixture.audit.id, studentRecordId: fixture.student.id,
        sourceAuditSequence: upgrading ? existing.sourceAuditSequence : fixture.audit.sourceAuditSequence } });
      if (upgrading) await tx.user.update({ where: { id: fixture.student.userId }, data: { sessionVersion: { increment: 1 } } });
    }
    if (!await tx.degreeAudit.findUnique({ where: { id: fixture.audit.id } })) {
      await tx.degreeAudit.create({ data: nestedAudit(fixture) });
    }
    if (!await tx.academicPlan.findUnique({ where: { id: fixture.plan.id } })) {
      await tx.academicPlan.create({ data: { id: fixture.plan.id, studentRecordId: fixture.student.id,
        courses: { create: fixture.plan.courses } } });
    }
    }
    return { status: reset ? 'reset' : 'ready', accounts: Object.values(identities).map(u => ({ email: u.email, role: u.role })),
      totals: fixtures.map(f => ({ student: f.label, ...f.totals })) };
  }, { maxWait: 10000, timeout: 30000 });
}

module.exports = { setupDemo, assertOwnership, nestedAudit, auditSignature };
