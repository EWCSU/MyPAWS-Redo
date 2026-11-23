// Fail closed for future admin routes as well as today's unlock endpoint.
function restrictDemoAdmin(req, res, next) {
  if (!req.demoSession) return next();
  res.set('Cache-Control', 'no-store');
  if (req.demoSession.role === 'ADMIN' && ['GET', 'HEAD'].includes(req.method) &&
      /^\/(overview|accounts)\/?$/.test(req.path)) return next();
  return res.status(403).json({ error: 'Demo administrator access is read-only and limited to demo accounts.' });
}

module.exports = { restrictDemoAdmin };
