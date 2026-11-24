// Read-only preflight; does not import regular .env or reveal academic records.
const { readConfig } = require('../demo/config');
const { buildFixtures, buildLegacyFixture } = require('../demo/fixture');
const { assertOwnership } = require('../demo/setup');
async function main() {
  const config = readConfig(process.env);
  process.env.RUST_LOG = 'info';
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasources: { db: { url: config.url } } });
  try {
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [target] = await tx.$queryRaw`SELECT current_database() AS database, current_schema() AS schema`;
      if (target.database !== 'mypaws_redo_demo' || target.schema !== 'public') throw new Error('Unexpected target.');
      await assertOwnership(tx, buildFixtures(), { allowLegacy: true });
      const old = await tx.degreeAudit.findUnique({ where: { id: buildLegacyFixture().audit.id } });
      const academic = old?.sourceJobId === 'SYNTHETIC-CSCI-V3';
      console.log(JSON.stringify({ target: config.target, compatible: true,
        version: academic ? 'v3' : old?.sourceAuditSequence === buildLegacyFixture().audit.sourceAuditSequence ? 'v1' : 'v2',
        counts: { users: await tx.user.count(), students: await tx.studentRecord.count(), audits: await tx.degreeAudit.count() },
        nextStep: academic ? 'Run updateHostedAcademics.js without --apply to verify exact current graphs.' :
          'If v1, complete the guarded v2 setup first. Then inspect/rehearse/apply updateHostedAcademics.js for canonical v3 academics.',
        preserves: ['Existing user identities and password hashes', 'Original solo database is never a valid target'] }, null, 2));
    });
  } finally { await prisma.$disconnect(); }
}
main().catch(() => { console.error('Demo upgrade preflight failed; no writes performed. Inspect target and synthetic ownership.'); process.exitCode = 1; });
