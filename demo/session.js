const jwt = require('jsonwebtoken');
const SESSION_SECONDS = 30 * 60;
const issuer = 'mypaws-demo';
const audience = 'mypaws-demo-browser';

function signDemoSession(user, secret) {
  return jwt.sign({ userId: user.id, sessionVersion: user.sessionVersion, demo: true }, secret,
    { algorithm: 'HS256', issuer, audience, expiresIn: SESSION_SECONDS });
}

function verifyDemoSession(token, secret) {
  return jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience, maxAge: SESSION_SECONDS });
}

module.exports = { signDemoSession, verifyDemoSession, SESSION_SECONDS };
