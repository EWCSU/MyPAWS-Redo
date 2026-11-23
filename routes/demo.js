const express = require('express');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const { PrismaClient } = require('@prisma/client');
const { identities } = require('../demo/fixture');
const { getDemoRuntime, matchesDemoUser } = require('../demo/runtime');
const { signDemoSession, SESSION_SECONDS } = require('../demo/session');

const router = express.Router();
const prisma = new PrismaClient();
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!getDemoRuntime()) return res.status(404).json({ error: 'Not found.' });
  next();
});
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60,
  message: { error: 'Too many demo login attempts. Please try again later.' } });

router.get('/config', async (req, res) => {
  try {
    const accounts = [];
    for (const identity of Object.values(identities)) {
      const account = { email: identity.email, role: identity.role };
      // These optional passwords are intentionally PUBLIC demo access codes.
      // Never return database credentials or signing secrets.
      if (process.env.DEMO_PUBLISH_CREDENTIALS === 'true') {
        const password = process.env[`DEMO_${identity.role}_PASSWORD`];
        const user = await prisma.user.findUnique({ where: { id: identity.id }, include: { studentRecord: true } });
        if (typeof password !== 'string' || !matchesDemoUser(user) || !await bcrypt.compare(password, user.passwordHash)) {
          return res.status(503).json({ error: 'Demo credentials are not configured correctly.' });
        }
        account.password = password;
      }
      accounts.push(account);
    }
    return res.json({ accounts, fictional: true });
  } catch { return res.status(503).json({ error: 'Demo access is temporarily unavailable.' }); }
});

router.post('/login', loginLimiter, async (req, res) => {
  const fail = () => res.status(401).json({ error: 'Invalid demo credentials.' });
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !password ||
      Buffer.byteLength(password) > 72) return fail();
  const normalized = email.trim().toLowerCase();
  const identity = Object.values(identities).find(account => account.email === normalized);
  if (!identity) return fail();
  // Cross-origin browsers must not be able to log a visitor into a shared
  // account. Requests without Origin remain usable by CLI/API clients.
  const origin = req.get('origin');
  const expected = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== new URL(expected).origin) return res.status(403).json({ error: 'Origin not allowed.' });
  try {
    const user = await prisma.user.findUnique({ where: { id: identity.id }, include: { studentRecord: true } });
    if (!matchesDemoUser(user) || !await bcrypt.compare(password, user.passwordHash)) return fail();
    const config = getDemoRuntime();
    res.cookie('token', signDemoSession(user, config.secret), {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
      path: '/', maxAge: SESSION_SECONDS * 1000
    });
    return res.json({ user: { id: user.id, email: user.email, role: user.role }, demo: true,
      expiresIn: SESSION_SECONDS });
  } catch {
    console.error('Demo login failed.');
    return res.status(500).json({ error: 'Unable to sign in to the demo.' });
  }
});

module.exports = router;
