// Explicit, one-email LOCAL test. Never print recipient, key, code or SMTP errors.
const fs=require('node:fs');
const path=require('node:path');
const {fork}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const dotenv=require('dotenv');
const {localTarget}=require('./updateDemoAcademics');
const {localPresentation}=require('../demo/localPresentation');
const {identities}=require('../demo/fixture');
async function main() {
  if(!process.argv.includes('--send-one'))throw Error('Run with --send-one to authorize one local presentation email.');
  const root=path.resolve(__dirname,'..'),env=dotenv.parse(fs.readFileSync(path.join(root,'.env.demo.local'))),target=localTarget(env);
  const mail=localPresentation(root);
  if(!mail.EMAIL_USER||!mail.EMAIL_PASS)throw Error('Local Gmail settings are missing.');
  const key=mail.DEMO_PRESENTATION_ACCESS_KEY||randomBytes(32).toString('hex');
  const child=fork(path.join(root,'server.js'),[],{cwd:root,stdio:['ignore','ignore','ignore','ipc'],env:{...process.env,...env,...mail,
    DEMO_PRESENTATION_ENABLED:'true',DEMO_PRESENTATION_USE_SENDER:mail.DEMO_PRESENTATION_EMAIL?'false':'true',DEMO_PRESENTATION_ACCESS_KEY:key,
    DEMO_ENABLED:'true',DEMO_JWT_SECRET:randomBytes(32).toString('hex'),JWT_SECRET:randomBytes(32).toString('hex'),
    DATABASE_URL:target.url,DIRECT_URL:target.url,PORT:'0',APP_BASE_URL:'',CLIENT_ORIGIN:'',NODE_ENV:'development',RUST_LOG:'info'}});
  try {
    const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Local startup timeout.')),30000);child.once('exit',()=>{clearTimeout(timer);reject(Error('Local startup failed.'));});child.on('message',m=>{if(m.type==='ready'){clearTimeout(timer);resolve(m.port);}});});
    const base=`http://127.0.0.1:${port}`;
    const authorize=await fetch(base+'/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':key}});
    if(!authorize.ok)throw Error('Private presentation authorization failed.');
    const cookie=authorize.headers.getSetCookie().find(c=>c.startsWith('demo_presentation='))?.split(';')[0];
    const response=await fetch(base+'/api/demo/login',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify({email:identities.student.email,password:env.DEMO_STUDENT_PASSWORD})});
    const result=await response.json();
    if(!response.ok||result.delivery!=='email'||result.demoCode||result.user)throw Error('Presentation mail delivery was not accepted.');
    console.log('One Alex presentation verification email accepted by Gmail SMTP. No code or recipient was exposed; inbox receipt is not independently verified. No authenticated session was issued.');
  } finally {if(child.exitCode===null)child.kill();}
}
main().catch(()=>{console.error('Presentation email test failed. Sensitive details withheld; check Gmail configuration locally.');process.exitCode=1;});
