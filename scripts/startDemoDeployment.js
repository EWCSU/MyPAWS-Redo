// Only this entry point applies existing migrations to an explicitly approved
// hosted DEMO target. Normal `npm start` never seeds or migrates.
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { readConfig } = require('../demo/config');
const { configureDemoRuntime } = require('../demo/runtime');

async function main() {
  if (process.env.DEMO_ENABLED !== 'true') throw new Error('Deployment entry point requires explicit DEMO_ENABLED=true.');
  const config = readConfig({ ...process.env, DATABASE_URL: undefined, DIRECT_URL: undefined }, { write: true });
  configureDemoRuntime();
  const root = path.resolve(__dirname, '..');
  process.chdir(root);
  process.env.RUST_LOG = 'info';
  const result = spawnSync(process.execPath, [require.resolve('prisma'), 'migrate', 'deploy', '--schema', path.join(root, 'prisma/schema.prisma')], {
    env: process.env, encoding: 'utf8', timeout: 120000
  });
  // Never print subprocess errors, which can include connection details.
  if (result.error || result.status !== 0) throw new Error('Demo migration failed; check hosted database connectivity and migration status.');
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasources: { db: { url: config.url } } });
  try {
    const { setupDemo } = require('../demo/setup');
    await setupDemo(prisma, { ...config, approved: process.env.DEMO_DATABASE_WRITE_APPROVED },
      { upgrade: process.env.DEMO_DATA_UPGRADE_APPROVED === 'v2' });
  } finally { await prisma.$disconnect(); }
  console.log('Demo migrations and idempotent setup completed.');
  await require('../server').startServer();
}
main().catch(() => { console.error('Demo deployment startup failed. Sensitive details withheld.'); process.exit(1); });
