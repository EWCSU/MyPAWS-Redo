// Read-only local startup. Never migrate, seed, reset, or load the solo DB URL.
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const dotenv=require('dotenv');
const {localTarget}=require('./updateDemoAcademics');
const env=dotenv.parse(fs.readFileSync(path.resolve(__dirname,'../.env.demo.local')));
const config=localTarget(env);
const {localPresentation}=require('../demo/localPresentation');
const previewPort=process.env.PORT||'3002';
Object.assign(process.env,env,localPresentation(path.resolve(__dirname,'..')),{DATABASE_URL:config.url,DIRECT_URL:config.url,DEMO_ENABLED:'true',
  DEMO_PUBLISH_CREDENTIALS:'true',DEMO_JWT_SECRET:randomBytes(32).toString('hex'),JWT_SECRET:randomBytes(32).toString('hex'),
  NODE_ENV:'development',PORT:previewPort,APP_BASE_URL:`http://localhost:${previewPort}`,CLIENT_ORIGIN:`http://localhost:${previewPort}`,RUST_LOG:'info'});
console.log('Local preview: isolated localhost:5432/mypaws_redo_demo. No setup or migration is run.');
require('../server').startServer().catch(()=>{console.error('Local demo failed to start. Check database availability and port.');process.exitCode=1;});
