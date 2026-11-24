const DATABASE_NAME = 'mypaws_redo_demo';

function readConfig(env = process.env, { write = false } = {}) {
  if (!env.DEMO_DATABASE_URL) throw new Error('Set DEMO_DATABASE_URL explicitly; DATABASE_URL is never used.');
  let url;
  try { url = new URL(env.DEMO_DATABASE_URL); } catch { throw new Error('Invalid DEMO_DATABASE_URL.'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      decodeURIComponent(url.pathname.slice(1)) !== DATABASE_NAME ||
      (url.searchParams.get('schema') || 'public') !== 'public') {
    throw new Error(`Demo target must be PostgreSQL database ${DATABASE_NAME}, schema public.`);
  }
  for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
    if (!env[key]) continue;
    let regular;
    try { regular = new URL(env[key]); } catch { throw new Error(`Invalid ${key}; cannot establish isolation.`); }
    if (decodeURIComponent(regular.pathname.slice(1)) === DATABASE_NAME) {
      throw new Error('Demo database must not also be configured as the regular database.');
    }
  }
  if (write && env.DEMO_DATABASE_WRITE_APPROVED !== DATABASE_NAME) {
    throw new Error(`Database writes require DEMO_DATABASE_WRITE_APPROVED=${DATABASE_NAME}.`);
  }
  const passwords = {};
  if (write) for (const role of ['STUDENT', 'STUDENT2', 'ADMIN']) {
    const password = env[`DEMO_${role}_PASSWORD`];
    if (typeof password !== 'string' || password.length < 16 || Buffer.byteLength(password) > 72 ||
        !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      throw new Error(`DEMO_${role}_PASSWORD must have at least 16 characters, at most 72 UTF-8 bytes, a letter, and a number.`);
    }
    passwords[role] = password;
  }
  return {
    url: env.DEMO_DATABASE_URL, passwords,
    target: { host: url.hostname, port: url.port || '5432', database: DATABASE_NAME, schema: 'public' }
  };
}

module.exports = { DATABASE_NAME, readConfig };
