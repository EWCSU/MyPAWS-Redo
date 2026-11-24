const {test}=require('node:test');
const assert=require('node:assert/strict');
const {suggestPlan}=require('../academic/suggest-plan');
const {evaluate}=require('../academic/evaluate');
const {transcripts}=require('../academic/transcripts');
const {catalog}=require('../academic/catalog');
const {termCode}=require('../academic/terms');
const {checkPrerequisites}=require('../academic/evaluate-prerequisites');
const {harness}=require('./helpers/demoHttp');

test('Alex receives one elective with complete conditional coverage and unchanged actual metrics',()=>{
  const input=structuredClone(transcripts.student),before=structuredClone(input),s=suggestPlan(input);
  assert.deepEqual(input,before);assert.equal(s.complete,true);assert.equal(s.estimatedCompletionTerm,'Fall 2027');
  assert.equal(s.semesters.length,1);assert.equal(s.semesters[0].units,3);assert.equal(s.semesters[0].courses[0].courseCode,'CSE 5010');
  assert.equal(s.metrics.projectedUnits,120);assert.equal(s.metrics.earnedUnits,108);assert.equal(s.metrics.overallGpa.value,387/108);
  assert.equal(s.eligibility.academicEligible,false);assert.equal(s.eligibility.projectedEligible,true);
  assert.equal(evaluate(input).metrics.projectedUnits,117);
  assert.ok(s.semesters[0].courses[0].alternatives.some(c=>c.units===3));
});
test('Jordan receives deterministic ordered semesters with bounded workloads and complete verified coverage',()=>{
  const a=suggestPlan(transcripts.student2),b=suggestPlan(transcripts.student2);
  assert.deepEqual(a,b);assert.ok(a.semesters.length>=3);assert.equal(a.metrics.earnedUnits,33);assert.equal(a.metrics.overallGpa.value,113/33);
  assert.equal(a.complete,true);assert.ok(a.estimatedCompletionTerm);assert.deepEqual(a.blockers,[]);assert.equal(a.metrics.projectedUnits,120);
  const all=a.semesters.flatMap(s=>s.courses);assert.equal(new Set(all.map(c=>c.courseCode)).size,all.length);
  const evaluated=evaluate(transcripts.student2,{includePlanned:true,plans:all});assert.deepEqual(evaluated.metrics,a.metrics);
  for(const id of ['ge:5A','ge:5C','ge:UD-2/5','designation:WI','designation:upper-WI','major:ai','major:electives'])assert.equal(evaluated.requirements.find(r=>r.id===id).projectedMet,true,id);
  assert.equal(evaluated.allocations.ai.length,1);assert.equal(evaluated.allocations.electives.reduce((n,c)=>n+c.credits,0),12);
  for(const s of a.semesters) {
    assert.ok(s.units>0&&s.units<=16);assert.equal(s.units,s.courses.reduce((n,c)=>n+c.units,0));
    for(const c of s.courses)assert.ok(['satisfied','pending'].includes(checkPrerequisites(c.courseCode,[...evaluated.courses,...evaluated.planAssessments],termCode(c.term,c.year)).eligibility));
  }
  const physics=a.semesters.find(s=>s.courses.some(c=>c.courseCode==='PHYS 2510L'));assert.ok(physics.courses.some(c=>c.courseCode==='PHYS 2510'));
  assert.match(physics.courses.find(c=>c.courseCode==='PHYS 2510L').condition,/corequisite/);
  const senior=all.find(c=>c.courseCode==='CSE 4880');
  const beforeSenior=all.filter(c=>termCode(c.term,c.year)<termCode(senior.term,senior.year)).reduce((n,c)=>n+c.units,46);
  assert.ok(beforeSenior>=90);
  const architecture=all.find(c=>c.courseCode==='CSE 4010'),logic=all.find(c=>c.courseCode==='CSE 3100');
  assert.ok(termCode(logic.term,logic.year)<termCode(architecture.term,architecture.year));
  for(const r of evaluated.requirements.filter(r=>!r.projectedMet))assert.ok(a.blockers.some(b=>b.id===r.id));
});
test('alternatives retain requirement coverage and elective exclusivity; missing catalog cannot claim completion',()=>{
  const plan=suggestPlan(transcripts.student),course=plan.semesters[0].courses[0];
  for(const alternative of course.alternatives) {
    const r=evaluate(transcripts.student,{includePlanned:true,plans:[{...course,courseCode:alternative.courseCode}]});
    assert.equal(r.eligibility.projectedEligible,true);assert.equal(new Set(r.allocations.allocated.map(c=>c.courseCode)).size,r.allocations.allocated.length);
  }
  const restricted=Object.fromEntries(Object.entries(catalog).filter(([k])=>!catalog[k].elective));
  const blocked=suggestPlan(transcripts.student,{catalog:restricted});assert.equal(blocked.complete,false);assert.equal(blocked.estimatedCompletionTerm,null);assert.ok(blocked.blockers.length);
  const seasonal={...catalog,'CSE 5010':{...catalog['CSE 5010'],terms:['Spring']}};
  const s=suggestPlan(transcripts.student,{catalog:seasonal});
  assert.ok(s.semesters.every(term=>term.courses.every(c=>c.courseCode!=='CSE 5010'||term.term==='Spring')));
});
test('suggestions respect student sessions, remain separate from empty personal plans and deny writes/admin',async t=>{
  const h=await harness(t);
  assert.equal((await h.request('/api/mycaps/suggested-plan')).status,401);
  for(const key of ['student','student2']) {
    const cookie=(await h.login(key)).cookie;
    const s=await h.request('/api/mycaps/suggested-plan',{cookie});assert.equal(s.status,200);assert.equal(s.body.suggestion.metrics.earnedUnits,key==='student'?108:33);
    assert.deepEqual((await h.request('/api/mycaps',{cookie})).body.plan.courses,[]);
    assert.equal((await h.request('/api/mycaps/suggested-plan',{cookie,body:{plans:[]}})).status,403);
  }
  const cookie=(await h.login('admin')).cookie;assert.equal((await h.request('/api/mycaps/suggested-plan',{cookie})).status,403);
  assert.equal(h.calls.updates,0);
});
