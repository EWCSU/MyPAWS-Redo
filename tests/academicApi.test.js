const {test}=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/demoHttp');
const {buildFixtures}=require('../demo/fixture');

test('both students use compatible computed APIs, own records and empty plans',async t=>{
  const h=await harness(t),fixtures=buildFixtures();
  for(const [index,f] of fixtures.entries()) {
    const cookie=(await h.login(f.key)).cookie;
    const me=await h.request('/api/student/me',{cookie});assert.equal(me.body.student.name,f.student.name);
    assert.equal(me.body.student.programCode,'CSCI');
    const summary=await h.request('/api/student/audit-summary',{cookie});assert.equal(summary.body.audit.id,f.audit.id);
    const progress=await h.request('/api/student/academic-progress',{cookie});
    assert.equal(progress.body.progress.earnedUnits,index?33:108);
    const work=await h.request('/api/student/coursework',{cookie});assert.equal(work.body.counts.inProgress,index?4:3);
    assert.equal(work.body.counts.total,work.body.coursework.letterGraded.length+work.body.coursework.inProgress.length);
    const options=await h.request('/api/student/remaining-course-options',{cookie});assert.equal(options.status,200);
    assert.ok(options.body.requirements.every(r=>!['C','E'].includes(r.statusCode)));
    const plan=await h.request('/api/mycaps',{cookie});assert.deepEqual(plan.body.plan.courses,[]);
    assert.equal((await h.request('/api/student/audit-details?auditId='+fixtures[1-index].audit.id,{cookie})).status,404);
  }
  assert.equal(h.calls.updates,0);
});
test('run-audit and planner preview are ephemeral, validated, owner-scoped, and reversible',async t=>{
  const h=await harness(t),cookie=(await h.login()).cookie;
  const body={includePlanned:true,plans:[{courseCode:'CSE 5010',term:'Fall',year:2027}]};
  for(const path of ['/api/student/run-audit','/api/mycaps/preview']) {
    const r=await h.request(path,{cookie,body});assert.equal(r.status,200);
    assert.equal(r.body.audit.metrics.projectedUnits,120);assert.equal(r.body.audit.metrics.earnedUnits,108);
    assert.equal(r.body.audit.metrics.overallGpa.value,387/108);
    assert.equal((await h.request(path,{cookie,body:{includePlanned:true,plans:[]}})).body.audit.metrics.projectedUnits,117);
    assert.equal((await h.request(path,{cookie,body:{...body,userId:buildFixtures()[1].student.userId}})).status,400);
    assert.equal((await h.request(path,{cookie,body:{includePlanned:'yes'}})).status,400);
    assert.equal((await h.request(path,{cookie,body:{includePlanned:true,plans:[{courseCode:'CSE 5010',term:'Fall',year:2026}]}})).status,400);
  }
  assert.equal((await h.request('/api/student/academic-progress',{cookie})).body.progress.projectedUnits,117);
  assert.deepEqual((await h.request('/api/mycaps',{cookie})).body.plan.courses,[]);
  assert.equal(h.calls.updates,0);
});
test('Jordan conditional eligibility, authorization, expired sessions and mutation restrictions',async t=>{
  const h=await harness(t),cookie=(await h.login('student2')).cookie;
  const response=await h.request('/api/mycaps/preview',{cookie,body:{includePlanned:true,plans:['CSE 4310','CSE 4600','CSE 5160'].map(courseCode=>({courseCode,term:courseCode==='CSE 4600'?'Fall':'Spring',year:2027}))}});
  assert.equal(response.status,200);assert.ok(response.body.audit.planAssessments.every(c=>c.eligibility.eligibility==='pending'));
  for(const path of ['/api/student/run-audit','/api/mycaps/preview']) {
    assert.equal((await h.request(path,{body:{includePlanned:false}})).status,401);
    assert.equal((await h.request(path,{cookie:(await h.login('admin')).cookie,body:{includePlanned:false}})).status,403);
  }
  for(const path of ['/api/mycaps/courses','/api/mycaps/unknown','/api/student/coursework'])assert.equal((await h.request(path,{cookie,body:{}})).status,403);
  h.state.find(u=>u.id===buildFixtures()[1].student.userId).sessionVersion++;
  assert.equal((await h.request('/api/student/run-audit',{cookie,body:{}})).status,401);
  assert.equal(h.calls.updates,0);
});
