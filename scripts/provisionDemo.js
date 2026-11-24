// Operator-only local provisioning. Never connects to the solo database.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');
const { DATABASE_NAME } = require('../demo/config');

const root = path.resolve(__dirname, '..');
const credentialsFile = path.join(root, '.env.demo.local');
const role = 'mypaws_demo_owner';

function provision() {
  if (!process.argv.includes('--apply') || process.env.DEMO_DATABASE_WRITE_APPROVED !== DATABASE_NAME) {
    throw new Error('Provisioning requires --apply and explicit DEMO_DATABASE_WRITE_APPROVED=mypaws_redo_demo.');
  }
  // Read existing credentials into memory only; replace database with maintenance
  // database BEFORE opening a connection. Do not alter or load the regular .env.
  const local = dotenv.parse(fs.readFileSync(path.join(root, '.env')));
  const admin = new URL(local.DIRECT_URL || local.DATABASE_URL);
  if (admin.hostname !== 'localhost' || (admin.port || '5432') !== '5432' ||
      decodeURIComponent(admin.pathname.slice(1)) !== 'mypaws_redo_solo') {
    throw new Error('Expected existing local solo configuration; refusing an unexpected host or database.');
  }
  admin.pathname = '/postgres';
  const psql = process.env.PSQL_EXECUTABLE || 'C:/Program Files/PostgreSQL/16/bin/psql.exe';
  const secrets = [decodeURIComponent(admin.password)];
  const redact = value => secrets.reduce((s, secret) => secret ? s.split(secret).join('[REDACTED]') : s, String(value));
  function query(sql) {
    const result = spawnSync(psql, ['-X', '-w', '-v', 'ON_ERROR_STOP=1', '-At'], {
      input: sql, encoding: 'utf8', timeout: 15000,
      env: { ...process.env, PGHOST: 'localhost', PGPORT: '5432', PGDATABASE: 'postgres',
        PGUSER: decodeURIComponent(admin.username), PGPASSWORD: decodeURIComponent(admin.password), PGCONNECT_TIMEOUT: '5' }
    });
    if (result.error) throw new Error(`psql unavailable or timed out (${result.error.code || 'unknown'}).`);
    if (result.status !== 0) throw new Error(redact(result.stderr));
    return result.stdout.trim();
  }
  console.log('Approved target: localhost:5432/mypaws_redo_demo; maintenance connection: postgres.');
  const existing = query(`SELECT 'database' FROM pg_database WHERE datname = '${DATABASE_NAME}'
UNION ALL SELECT 'role' FROM pg_roles WHERE rolname = '${role}';`);
  if (existing || fs.existsSync(credentialsFile)) {
    throw new Error('Demo database, role, or credential file already exists; refusing to overwrite.');
  }
  const password = randomBytes(32).toString('hex');
  const studentPassword = `Student9${randomBytes(20).toString('hex')}`;
  const secondStudentPassword = 'Earlier9' + randomBytes(20).toString('hex');
  const adminPassword = `Admin9${randomBytes(20).toString('hex')}`;
  secrets.push(password, studentPassword, secondStudentPassword, adminPassword);
  const url = `postgresql://${role}:${password}@localhost:5432/${DATABASE_NAME}?schema=public`;
  // Preserve credentials before writing to PostgreSQL so partial provisioning can
  // be recovered without resetting a role. This file is ignored by .gitignore.
  fs.writeFileSync(credentialsFile, `# Local demo secrets. Do not commit or publish.\nDEMO_DATABASE_URL="${url}"\nDEMO_STUDENT_PASSWORD="${studentPassword}"\nDEMO_STUDENT2_PASSWORD="${secondStudentPassword}"\nDEMO_ADMIN_PASSWORD="${adminPassword}"\nDEMO_DATABASE_WRITE_APPROVED="${DATABASE_NAME}"\n`, { flag: 'wx', mode: 0o600 });
  query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;`);
  query(`CREATE DATABASE ${DATABASE_NAME} OWNER ${role};`);
  // Only the new demo database is changed. No solo grants or ACLs are modified.
  query(`REVOKE ALL ON DATABASE ${DATABASE_NAME} FROM PUBLIC; GRANT CONNECT, TEMPORARY ON DATABASE ${DATABASE_NAME} TO ${role};`);
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/prisma/build/index.js'),
    'migrate', 'deploy', '--schema', path.join(root, 'prisma/schema.prisma')], {
    cwd: root, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url, RUST_LOG: 'info' }
  });
  if (result.error || result.status !== 0) throw new Error(`Demo migration failed: ${redact(result.stderr || result.error?.code)}`);
  console.log(redact(result.stdout));
  console.log('Provisioned dedicated role and isolated database. Secrets saved only to ignored .env.demo.local.');
}

if (require.main === module) {
  try { provision(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
