const path = require('node:path');
const fs = require('node:fs');
const { fork } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const dotenv = require('dotenv');
const { readConfig } = require('../../demo/config');

async function liveDemo(t) {
  if (process.env.DEMO_SMOKE_URL) {
    const url = new URL(process.env.DEMO_SMOKE_URL);
    if (url.protocol !== 'https:') throw new Error('Public smoke tests require HTTPS.');
    return { url: url.origin };
  }
  const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '../../.env.demo.local')));
  const config = readConfig(env);
  const url = new URL(config.url);
  if (url.hostname !== 'localhost' || (url.port || '5432') !== '5432' || url.username !== 'mypaws_demo_owner') {
    throw new Error('Local browser tests require the approved local demo database.');
  }
  const secret = randomBytes(32).toString('hex');
  const entry = process.env.DEMO_TEST_RELEASE === 'true'
    ? '../../dist/demo-release/server.js' : '../../server.js';
  const child = fork(path.join(__dirname, entry), [], {
    cwd: path.join(__dirname, '../..'), stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    env: { ...process.env, ...env, DATABASE_URL: config.url, DIRECT_URL: config.url, DEMO_ENABLED: 'true',
      DEMO_PUBLISH_CREDENTIALS: 'true', DEMO_JWT_SECRET: secret, JWT_SECRET: randomBytes(32).toString('hex'),
      DEMO_PRESENTATION_ENABLED:'false', DEMO_PRESENTATION_ACCESS_KEY:'', DEMO_PRESENTATION_EMAIL:'', EMAIL_USER: '', EMAIL_PASS: '', NODE_ENV: 'development', APP_BASE_URL: '', CLIENT_ORIGIN: '', PORT: '0', RUST_LOG: 'info' }
  });
  child.stdout.on('data', () => {}); child.stderr.on('data', () => {});
  t.after(async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const stopped = new Promise(resolve => child.once('exit', resolve)); child.kill(); await stopped;
  });
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Demo server startup timed out.')), 30000);
    child.once('exit', () => { clearTimeout(timeout); reject(new Error('Demo server startup failed.')); });
    child.on('message', message => { if (message.type === 'ready') { clearTimeout(timeout); resolve(message.port); } });
  });
  return { url: `http://127.0.0.1:${port}`, secret };
}
module.exports = { liveDemo };
