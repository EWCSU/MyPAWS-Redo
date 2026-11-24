const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {harness}=require('./helpers/demoHttp');
const {identities}=require('../demo/fixture');
const {ChallengeStore}=require('../demo/verification');
const presentation=require('../demo/presentation');
const pending=r=>r.cookies.find(c=>c.startsWith('demo_pending='));
test('public verification is mandatory, server-generated, six-digit, single use and sends no mail',async t=>{
  const h=await harness(t);
  for(const key of ['student','student2','admin']) {
    const first=await h.begin(key);assert.equal(first.status,200);assert.equal(first.body.requiresVerification,true);
    assert.match(first.body.demoCode,/^\d{6}$/);assert.equal(first.body.user,undefined);assert.equal(first.cookie,undefined);
    const cookie=pending(first);assert.ok(cookie);assert.equal((await h.request('/api/auth/me',{cookie})).status,401);
    const verified=await h.request('/api/demo/verify-code',{cookie,body:{code:first.body.demoCode}});
    assert.equal(verified.status,200);assert.equal(verified.body.user.id,identities[key].id);
    assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:first.body.demoCode}})).status,401);
  }
  assert.equal(h.calls.mail.length,0);assert.equal(h.calls.updates,0);
});
test('wrong, expired, cross-browser and revoked challenges fail',async t=>{
  const h=await harness(t),a=await h.begin(),b=await h.begin();
  const cookie=pending(a);
  // Distinct opaque challenge tokens also separate visitors sharing one account.
  assert.notEqual(cookie,pending(b));
  assert.equal((await h.request('/api/demo/verify-code',{body:{code:a.body.demoCode}})).status,401);
  assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:'000000'}})).status,401);
  h.advanceTime(600001);
  assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:a.body.demoCode}})).status,401);
  const c=await h.begin();h.state.find(u=>u.id===identities.student.id).sessionVersion++;
  assert.equal((await h.request('/api/demo/verify-code',{cookie:pending(c),body:{code:c.body.demoCode}})).status,401);
});
test('resend replaces the code and cookie, respects cooldown, and does not reset failures',async t=>{
  const h=await harness(t),a=await h.begin(),cookie=pending(a);
  assert.equal((await h.request('/api/demo/resend-code',{cookie,body:{}})).status,429);
  assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:'000000'}})).status,401);
  h.advanceTime(60001);
  const b=await h.request('/api/demo/resend-code',{cookie,body:{}});assert.equal(b.status,200);assert.notEqual(b.body.demoCode,a.body.demoCode);
  assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:a.body.demoCode}})).status,401);
  assert.equal((await h.request('/api/demo/verify-code',{cookie:pending(b),body:{code:a.body.demoCode}})).status,401);
  assert.equal(h.challenges.get(pending(b).split('=')[1]).attempts,2);
  assert.equal((await h.request('/api/demo/verify-code',{cookie:pending(b),body:{code:b.body.demoCode}})).status,200);
});
test('five failed codes invalidate a challenge and the verification endpoint is rate limited',async t=>{
  const h=await harness(t),a=await h.begin(),cookie=pending(a);
  for(let i=0;i<5;i++)assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:'000000'}})).status,401);
  assert.equal((await h.request('/api/demo/verify-code',{cookie,body:{code:a.body.demoCode}})).status,401);
  h.advanceTime(60001);assert.equal((await h.request('/api/demo/resend-code',{cookie,body:{}})).status,401);
  for(let i=0;i<4;i++)await h.request('/api/demo/verify-code',{body:{code:'000000'}});
  assert.equal((await h.request('/api/demo/verify-code',{body:{code:'000000'}})).status,429);
});
test('concurrent verification consumes a code only once',async t=>{
  const h=await harness(t),a=await h.begin();
  const replies=await Promise.all([1,2].map(()=>h.request('/api/demo/verify-code',{cookie:pending(a),body:{code:a.body.demoCode}})));
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,401]);
});
test('presentation is disabled by default and public credentials cannot trigger email delivery',async t=>{
  const h=await harness(t),key=randomBytes(32).toString('hex'),email='presenter@fictional.invalid';
  assert.equal(presentation.getPresentationConfig({}),null);
  assert.equal((await h.request('/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':key}})).status,403);
  h.setPresentation({key,email});
  assert.equal((await h.request('/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':'wrong'}})).status,403);
  const publicLogin=await h.begin();assert.equal(publicLogin.body.delivery,'screen');assert.equal(h.calls.mail.length,0);
  const authorization=await h.request('/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':key}});
  const cookie=authorization.cookies.find(c=>c.startsWith('demo_presentation='));assert.ok(cookie);
  assert.equal((await h.request('/api/auth/me',{cookie:'token='+cookie.split('=')[1]})).status,401);
  assert.equal((await h.begin('student2',cookie)).status,403);
  const privateLogin=await h.begin('student',cookie);assert.equal(privateLogin.status,200);assert.equal(privateLogin.body.delivery,'email');
  assert.equal(privateLogin.body.demoCode,undefined);assert.equal(privateLogin.cookie,undefined);
  assert.equal(h.calls.mail.length,1);assert.equal(h.calls.mail[0][0],email);
  assert.equal(JSON.stringify(privateLogin.body).includes(email),false);assert.equal(JSON.stringify(authorization.body).includes(email),false);
  const config=await h.request('/api/demo/config');assert.equal(JSON.stringify(config.body).includes(email),false);assert.equal(JSON.stringify(config.body).includes(key),false);
  assert.equal((await h.request('/api/auth/me',{cookie:pending(privateLogin)})).status,401);
  assert.equal((await h.request('/api/demo/verify-code',{cookie:pending(privateLogin),body:{code:h.calls.mail[0][1]}})).status,200);
  assert.equal(h.calls.updates,0);
});
test('disabling private mode revokes pending presentation verification without exposing a code',async t=>{
  const h=await harness(t),key=randomBytes(32).toString('hex');h.setPresentation({key,email:'presenter@fictional.invalid'});
  const grant=await h.request('/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':key}});
  const cookie=grant.cookies.find(c=>c.startsWith('demo_presentation=')),login=await h.begin('student',cookie);
  h.setPresentation(null);
  assert.equal((await h.request('/api/demo/verify-code',{cookie:pending(login),body:{code:h.calls.mail[0][1]}})).status,401);
  assert.equal((await h.request('/api/demo/resend-code',{cookie:pending(login)+'; '+cookie,body:{}})).status,403);
});
test('presentation delivery failure fails closed without a displayed code or authenticated session',async t=>{
  const h=await harness(t),key=randomBytes(32).toString('hex');h.setPresentation({key,email:'presenter@fictional.invalid'});h.setMailFailure(true);
  const authorization=await h.request('/api/demo/presentation-authorize',{method:'POST',headers:{'X-Presentation-Key':key}});
  const result=await h.begin('student',authorization.cookies.find(c=>c.startsWith('demo_presentation=')));
  assert.equal(result.status,503);assert.equal(result.body.demoCode,undefined);assert.equal(result.cookie,undefined);
  assert.equal(result.cookies.some(c=>c.startsWith('demo_pending=')&&!c.startsWith('demo_pending=;')),false);
  assert.equal(h.challenges.entries.size,0);assert.equal(h.calls.updates,0);
});
test('regular verification stays private and resend requires a valid password-authorized pending grant',async t=>{
  const h=await harness(t),email='regular@fictional.invalid';
  assert.equal((await h.request('/api/auth/resend-code',{body:{email}})).status,401);
  const login=await h.request('/api/auth/login',{body:{email,password:h.password}});
  assert.equal(login.body.demoCode,undefined);assert.equal(JSON.stringify(login.body).includes(h.calls.mail[0][1]),false);
  const cookie=login.cookies.find(c=>c.startsWith('regular_verification='));
  assert.equal((await h.request('/api/auth/me',{cookie:'token='+cookie.split('=')[1]})).status,401);
  assert.equal((await h.request('/api/auth/resend-code',{cookie,body:{}})).status,429);
  assert.equal(h.calls.mail.length,1);
  const old=h.calls.mail[0][1];h.advanceTime(60001);
  const resend=await h.request('/api/auth/resend-code',{cookie,body:{}});assert.equal(resend.status,200);assert.equal(resend.body.demoCode,undefined);
  assert.equal(h.calls.mail.length,2);
  assert.equal((await h.request('/api/auth/verify-code',{body:{email,code:old}})).status,401);
  const code=h.calls.mail[1][1];
  const verified=await Promise.all([1,2].map(()=>h.request('/api/auth/verify-code',{body:{email,code}})));
  assert.deepEqual(verified.map(r=>r.status).sort(),[200,401]);
});
test('challenge storage is bounded and never stores the plaintext code',async()=>{
  const store=new ChallengeStore({capacity:1}),user={id:'synthetic',sessionVersion:0};
  const a=await store.issue(user,'public');assert.notEqual(a.row.hash,a.code);assert.equal(Object.hasOwn(a.row,'code'),false);
  await assert.rejects(store.issue(user,'public'));
  const another=new ChallengeStore({capacity:1}),results=await Promise.allSettled([another.issue(user,'public'),another.issue(user,'public')]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  const key=randomBytes(32).toString('hex');assert.throws(()=>presentation.getPresentationConfig({DEMO_PRESENTATION_ENABLED:'true',DEMO_PRESENTATION_ACCESS_KEY:key,DEMO_STUDENT_PASSWORD:key,DEMO_PRESENTATION_EMAIL:'presenter@fictional.invalid',EMAIL_USER:'sender@fictional.invalid',EMAIL_PASS:'test-only'}));
});
