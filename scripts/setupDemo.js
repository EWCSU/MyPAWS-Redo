// Deliberately does not load .env or fall back to the application's DATABASE_URL.
const { readConfig } = require('../demo/config');
const { buildFixtures } = require('../demo/fixture');

async function main({ reset = false } = {}) {
  const apply = process.argv.includes('--apply');
  const upgrade = process.argv.includes('--upgrade-v2');
  if (process.argv.slice(2).some(arg => !['--apply', '--upgrade-v2'].includes(arg))) throw new Error('Only --apply and --upgrade-v2 are supported.');
  const config = readConfig(process.env, { write: apply });
  console.log(JSON.stringify({ target: config.target, action: reset ? 'reset' : 'setup', apply,
    totals: buildFixtures().map(f => ({ student: f.label, ...f.totals })) }, null, 2));
  if (!apply) {
    console.log('Preview only. No database connection or writes. Existing schema must be provisioned separately after approval.');
    return;
  }
  process.env.RUST_LOG = 'info';
  const { PrismaClient } = require('@prisma/client');
  const { setupDemo } = require('../demo/setup');
  const prisma = new PrismaClient({ datasources: { db: { url: config.url } } });
  try {
    console.log(JSON.stringify(await setupDemo(prisma,
      { ...config, approved: process.env.DEMO_DATABASE_WRITE_APPROVED }, { reset, upgrade }), null, 2));
  } finally { await prisma.$disconnect(); }
}

function report(error) {
  // Prisma errors may contain connection strings or submitted values.
  if (error.name?.startsWith('Prisma')) console.error('Demo setup failed; check the isolated database and existing schema. Credentials were not logged.');
  else console.error(error.message);
  process.exitCode = 1;
}
if (require.main === module) main().catch(report);
module.exports = { main, report };
