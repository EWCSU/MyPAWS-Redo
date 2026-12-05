// Load production handlers with an in-memory database and captured mail only.
// No Prisma engine, PostgreSQL connection, or external email is used here.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const { randomBytes } = require('node:crypto');
const { identities, buildFixtures } = require('../../demo/fixture');
const runtime = require('../../demo/runtime');
const {ChallengeStore}=require('../../demo/verification');
const presentationModule=require('../../demo/presentation');

const password = `Synthetic9${randomBytes(16).toString('hex')}`;
const hash = bcrypt.hash(password, 12);

function load(relative, mocks) {
  const file = path.join(process.env.INTEGRATION_RELEASE_ROOT || path.join(__dirname,'../..'), relative);
  const original = createRequire(file);
  const module = { exports: {} };
  vm.compileFunction(fs.readFileSync(file, 'utf8'), ['require', 'module', 'exports', '__dirname', '__filename'],
    { filename: file })(name => Object.hasOwn(mocks, name) ? mocks[name] : original(name), module, module.exports, path.dirname(file), file);
  return module.exports;
}

function matches(row, where = {}) {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return value.some(w => matches(row, w));
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('notIn' in value) return !value.notIn.includes(row[key]);
      if ('gt' in value) return row[key] > value.gt;
      if ('is' in value) return row[key] && matches(row[key], value.is);
    }
    return row[key] === value;
  });
}

async function harness(t, {port=0,publishCredentials=false}={}) {
  if(publishCredentials) {
    const keys=['DEMO_PUBLISH_CREDENTIALS','DEMO_STUDENT_PASSWORD','DEMO_STUDENT2_PASSWORD','DEMO_ADMIN_PASSWORD'];
    const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
    process.env.DEMO_PUBLISH_CREDENTIALS='true';for(const k of keys.slice(1))process.env[k]=password;
    t.after(()=>{for(const k of keys)if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];});
  }
  const oldSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  t.after(() => { if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret; });
  const state = Object.values(identities).map(identity => ({ ...identity, passwordHash: null,
    failedLoginAttempts: 0, lockedUntil: null, sessionVersion: 0,
    studentRecord: buildFixtures().find(f => f.student.userId === identity.id)?.student || null,
    createdAt: new Date('2026-01-01T00:00:00Z') }));
  state.push({ id: 'fictional-regular-user', email: 'regular@fictional.invalid', role: 'STUDENT',
    sessionVersion: 0, failedLoginAttempts: 0, lockedUntil: null, studentRecord: { id: 'fictional-other-record' } });
  for (const user of state) user.passwordHash = await hash;
  const calls = { updates: 0, mail: [] };
  const db = { user: {
    findUnique: async ({ where }) => structuredClone(state.find(u => matches(u, where)) || null),
    count: async ({ where }) => state.filter(u => matches(u, where)).length,
    findMany: async ({ where }) => state.filter(u => matches(u, where)),
    update: async ({ where, data }) => {
      calls.updates++;
      const user = state.find(u => matches(u, where));
      for (const [key, value] of Object.entries(data)) user[key] = value?.increment ? user[key] + value.increment : value;
      return user;
    },
    updateMany: async ({ where, data }) => {
      const users = state.filter(u => matches(u, where));
      for (const user of users) await db.user.update({ where: { id: user.id }, data });
      return { count: users.length };
    }
  }, studentRecord: { count: async ({ where } = {}) => state.map(u => u.studentRecord).filter(s => s && matches(s, where)).length } };
  let enabled = true;
  let clock=Date.now(),presentationConfig=null,failMail=false;
  const challenges=new ChallengeStore({now:()=>clock});
  const config = { secret: randomBytes(32).toString('hex') };
  const mockedRuntime = { ...runtime, getDemoRuntime: () => enabled ? config : null };
  const prismaMock = { PrismaClient: function () { return db; } };
  const authMiddleware = load('middleware/requireAuth.js', { '@prisma/client': prismaMock, '../demo/runtime': mockedRuntime });
  const mocks = { '../utils/verificationPolicy':{...require('../../utils/verificationPolicy'),now:()=>clock}, '../demo/verification':{ChallengeStore:function(){return challenges;}}, '../demo/presentation':{...presentationModule,getPresentationConfig:()=>presentationConfig}, '@prisma/client': prismaMock, '../middleware/requireAuth': authMiddleware, '../demo/runtime': mockedRuntime,
    '../utils/mailer': { sendVerificationCode: async (...args) => {calls.mail.push(args);if(failMail)throw Error('Injected mail failure');},
      sendPasswordResetLink: async (...args) => calls.mail.push(args) } };
  const app = express();
  app.use(express.json(), cookieParser());
  app.use('/api/demo', load('routes/demo.js', mocks));
  app.use('/api/auth', load('routes/auth.js', mocks));
  app.use('/api/admin', load('routes/admin.js', mocks));
  app.use('/api/mycaps', load('routes/mycaps.js', mocks));
  app.use('/api/student', load('routes/student.js', mocks));
  app.use('/api/progress', load('routes/progress.js', mocks));
  app.use(express.static(path.join(process.env.INTEGRATION_RELEASE_ROOT || path.join(__dirname,'../..'),'public')));
  const server = await new Promise(resolve => {
    const listener = app.listen(port, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  async function request(url, { body, cookie, method = body ? 'POST' : 'GET', headers = {} } = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
      method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, headers: response.headers, cookie: response.headers.getSetCookie().find(c=>c.startsWith('token=')&&!c.startsWith('token=;'))?.split(';')[0],
      body: await response.json().catch(() => null), cookies:response.headers.getSetCookie().map(c=>c.split(';')[0]) };
  }
  const begin = async (role='student',cookie) => request('/api/demo/login',{body:{email:identities[role].email,password},cookie});
  const login = async (role='student') => {const pending=await begin(role);if(pending.status!==200)return pending;return request('/api/demo/verify-code',{cookie:pending.cookies.find(c=>c.startsWith('demo_pending=')),body:{code:pending.body.demoCode}});};
  return { url:`http://127.0.0.1:${server.address().port}`, state, calls, config, request, login, begin, challenges, advanceTime:ms=>{clock+=ms;}, setPresentation:config=>{presentationConfig=config;}, setMailFailure:value=>{failMail=value;}, password, setEnabled: value => { enabled = value; } };
}

module.exports = { harness };
