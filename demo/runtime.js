const { readConfig } = require('./config');
const { identities, buildFixtures } = require('./fixture');

function getDemoRuntime(env = process.env) {
  if (env.DEMO_ENABLED !== 'true') return null;
  const config = readConfig({ DEMO_DATABASE_URL: env.DEMO_DATABASE_URL });
  const database = new URL(config.url);
  if (!database.searchParams.has('connection_limit')) database.searchParams.set('connection_limit', '2');
  config.url = database.toString();
  if (typeof env.DEMO_JWT_SECRET !== 'string' || Buffer.byteLength(env.DEMO_JWT_SECRET) < 32 ||
      env.DEMO_JWT_SECRET === env.JWT_SECRET) {
    throw new Error('Enabled demo requires a separate DEMO_JWT_SECRET of at least 32 bytes.');
  }
  return { ...config, secret: env.DEMO_JWT_SECRET };
}

// Must run before any application route instantiates Prisma. In demo mode ALL
// application clients use the isolated database, even if .env names the solo DB.
function configureDemoRuntime(env = process.env) {
  const config = getDemoRuntime(env);
  if (config) {
    env.DEMO_DATABASE_URL = config.url;
    env.DATABASE_URL = config.url;
    env.DIRECT_URL = config.url;
    if (env.RENDER_EXTERNAL_URL) {
      env.APP_BASE_URL ||= env.RENDER_EXTERNAL_URL;
      env.CLIENT_ORIGIN ||= env.RENDER_EXTERNAL_URL;
    }
  }
  return config;
}

function isDemoIdentity(user) {
  return Object.values(identities).some(identity => user?.id === identity.id ||
    (typeof user?.email === 'string' && user.email.toLowerCase() === identity.email));
}

function matchesDemoUser(user) {
  const identity = Object.values(identities).find(identity => identity.id === user?.id);
  if (!identity || user.email !== identity.email || user.role !== identity.role) return false;
  const fixture = buildFixtures().find(f => f.student.userId === user.id);
  if (identity.role === 'STUDENT') return !!fixture && user.studentRecord?.id === fixture.student.id &&
    user.studentRecord.studentNumber === fixture.student.studentNumber;
  return !user.studentRecord;
}

async function assertDemoDatabase(prisma) {
  const [target] = await prisma.$queryRaw`SELECT current_database() AS database, current_schema() AS schema`;
  if (target.database !== 'mypaws_redo_demo' || target.schema !== 'public') {
    throw new Error('Demo application connected to an unexpected database or schema.');
  }
  const { assertOwnership } = require('./setup');
  await assertOwnership(prisma, buildFixtures());
  for (const identity of Object.values(identities)) {
    const user = await prisma.user.findUnique({ where: { id: identity.id }, include: { studentRecord: true } });
    if (!matchesDemoUser(user)) throw new Error('Demo accounts are missing or have unexpected ownership.');
  }
}

module.exports = { getDemoRuntime, configureDemoRuntime, isDemoIdentity, matchesDemoUser, assertDemoDatabase };
