const {test}=require('node:test');
const assert=require('node:assert/strict');
const {evaluate}=require('../academic/evaluate');
const {transcripts}=require('../academic/transcripts');
const {suggestPlan}=require('../academic/suggest-plan');
const {present,remaining}=require('../academic/present-audit');
const {checkPrerequisites}=require('../academic/evaluate-prerequisites');
const {harness}=require('./helpers/demoHttp');
test('verified no-course-prerequisite rules differ from unknown rules and upper GE conditions',()=>{
  for(const code of ['ES 1000','ES 2200','HIST 1460','PSCI 2030']) {
    const r=checkPrerequisites(code,[],'20272');assert.equal(r.eligibility,'satisfied');assert.equal(r.verifiedNoCoursePrerequisites,true);
  }
  assert.equal(checkPrerequisites('PHYS 2500L',[],'20272').eligibility,'unverified');
  for(const code of ['CAL 3300','MUS 3670','SSCI 3000','SSCI 3001']) {
    assert.equal(checkPrerequisites(code,transcripts.student2.courses,'20272').eligibility,'missing');
    const s=suggestPlan(transcripts.student2),plans=s.semesters.flatMap(s=>s.courses),r=evaluate(transcripts.student2,{includePlanned:true,plans});
    assert.equal(checkPrerequisites(code,[...r.courses,...r.planAssessments],'20294').eligibility,'pending');
    assert.equal(checkPrerequisites(code,r.courses.filter(c=>c.courseCode!=='ENG 1070A'),'20294').eligibility,'missing');
  }
});
test('complete Jordan plan respects roadmap seasons, prerequisites, upper GE and degree coverage',()=>{
  const s=suggestPlan(transcripts.student2);assert.equal(s.complete,true);assert.equal(s.metrics.projectedUnits,120);
  assert.equal(s.metrics.earnedUnits,33);assert.equal(s.metrics.overallGpa.value,113/33);
  const plans=s.semesters.flatMap(s=>s.courses);assert.equal(plans.find(c=>c.courseCode==='CSE 5700').term,'Fall');
  const r=evaluate(transcripts.student2,{includePlanned:true,plans});assert.equal(r.eligibility.projectedEligible,true);assert.deepEqual(r.warnings,[]);
  const invalid=plans.map(c=>c.courseCode==='CSE 5700'?{...c,term:'Spring',year:2028}:c);
  const bad=evaluate(transcripts.student2,{includePlanned:true,plans:invalid});assert.equal(bad.eligibility.projectedEligible,false);
  assert.equal(bad.planAssessments.find(c=>c.courseCode==='CSE 5700').eligibility.eligibility,'missing');
  assert.equal(bad.metrics.projectedUnits,117);
  const duplicate=evaluate(transcripts.student2,{includePlanned:true,plans:[...plans,plans[0]]});
  assert.equal(duplicate.metrics.projectedUnits,120);assert.equal(duplicate.eligibility.projectedEligible,false);assert.ok(duplicate.warnings.some(w=>w.includes('duplicate')));
});
test('requirement-level projected statuses and exemption counts preserve standard decisions',()=>{
  for(const key of ['student','student2']) {
    const standard=evaluate(transcripts[key]),s=suggestPlan(transcripts[key]);
    const result=evaluate(transcripts[key],{includePlanned:true,plans:s.semesters.flatMap(s=>s.courses)});
    const report=present(result,'owned'),base=present(standard,'owned');
    assert.ok(report.requirements.some(r=>r.expectedStatusCode==='P'));
    assert.equal(report.requirementCounts.E,undefined);assert.equal(Object.values(report.requirementCounts).reduce((a,b)=>a+b,0),report.requirements.filter(r=>r.statusCode!=='E').length);
    for(const r of report.requirements)assert.equal(r.statusCode,base.requirements.find(b=>b.id===r.id).statusCode);
    assert.deepEqual(result.metrics.overallGpa,standard.metrics.overallGpa);assert.equal(result.metrics.earnedUnits,standard.metrics.earnedUnits);
    assert.ok(!remaining(standard,'owned').requirements.some(r=>r.statusCode==='E'));
  }
});
test('consolidated recommendations use readable names and list history once',()=>{
  const r=remaining(evaluate(transcripts.student2),'owned');
  const history=r.recommendations.filter(c=>c.courseCode==='HIST 1460');assert.equal(history.length,1);
  assert.ok(history[0].satisfies.includes('U.S. History'));assert.ok(history[0].satisfies.includes('U.S. Constitution'));
  assert.ok(r.requirements.every(c=>!/^US-HISTORY|^US-CONSTITUTION|^CA-GOVERNMENT|^GE UD-/.test(c.title)));
});
test('What-If is ephemeral, recomputes edits/removal, and does not replace standard owned audit',async t=>{
  const h=await harness(t);
  for(const key of ['student','student2']) {
    const cookie=(await h.login(key)).cookie,s=suggestPlan(transcripts[key]),plans=s.semesters.flatMap(s=>s.courses);
    const baseline=(await h.request('/api/student/audit-details',{cookie})).body.audit;
    const run=async input=>(await h.request('/api/student/run-audit',{cookie,body:{includePlanned:true,plans:input}}));
    const report=(await run(plans)).body.audit;assert.equal(report.eligibility.projectedEligible,true);assert.equal(report.metrics.projectedUnits,120);
    const removed=(await run(plans.slice(1))).body.audit;assert.equal(removed.eligibility.projectedEligible,false);
    const standard=(await h.request('/api/student/audit-details',{cookie})).body.audit;assert.deepEqual(standard.metrics,baseline.metrics);assert.equal(standard.includePlanned,false);
    assert.equal(standard.requirements.some(r=>r.expectedStatusCode==='P'),false);
  }
  assert.equal(h.calls.updates,0);
});
