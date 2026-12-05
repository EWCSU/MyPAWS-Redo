require('dotenv').config();
// Prisma's binary engine detects readiness from its INFO startup message.
// A parent process's RUST_LOG=warn suppresses that message and hangs queries.
process.env.RUST_LOG = 'info';
const { configureDemoRuntime, assertDemoDatabase } = require('./demo/runtime');
const demoConfig = configureDemoRuntime();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth');

const app = express();
if (demoConfig && process.env.DEMO_TRUST_PROXY_HOPS) {
  if (!/^[1-5]$/.test(process.env.DEMO_TRUST_PROXY_HOPS)) throw new Error('Invalid demo proxy hop count.');
  app.set('trust proxy', Number(process.env.DEMO_TRUST_PROXY_HOPS));
}
const studentRoutes = require("./routes/student");
const mycapsRoutes = require("./routes/mycaps");
const adminRoutes = require("./routes/admin");

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
  }));
app.use(express.json());
app.use(cookieParser());
app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (demoConfig) {
    try { await healthPrisma.$queryRaw`SELECT 1`; }
    catch { return res.status(503).json({ status: 'database-unavailable' }); }
  }
  res.json({ status: 'running', auditPresentationVersion: 2 });
});
const healthPrisma = demoConfig ? new (require('@prisma/client').PrismaClient)() : null;

// Disable public account registration
app.post('/api/auth/register', (req, res) => {
    return res.status(403).json({
        error: 'Public registration is disabled.'
    });
});
app.use('/api/auth', authRoutes);
app.use('/api/demo', require('./routes/demo'));
app.use("/api/student", studentRoutes);
app.use("/api/progress", require("./routes/progress"));
app.use("/api/mycaps", mycapsRoutes);
app.use("/api/admin", adminRoutes);
app.use(express.static('public'));

app.get('/', (req, res) => {
  res.redirect('/LoginUI/Main.html');
});
async function startServer() {
  if (demoConfig) {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    try { await assertDemoDatabase(prisma); } finally { await prisma.$disconnect(); }
  }
  const PORT = process.env.PORT || 3000;
  const server = app.listen(PORT, (error) => {
    if (error) return;
    console.log(`Server listening on http://localhost:${server.address().port}`);
    if (process.send) process.send({ type: 'ready', port: server.address().port });
  });
  server.on('error', () => { console.error('Server failed to listen.'); process.exitCode = 1; });
  return server;
}
if (require.main === module) startServer().catch(() => {
  console.error('Server startup failed. Check database availability and demo configuration.');
  process.exit(1);
});
module.exports = { app, startServer };
