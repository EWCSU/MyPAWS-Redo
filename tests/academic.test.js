const {test}=require('node:test');
const assert=require('node:assert/strict');
const {evaluate}=require('../academic/evaluate');
const {transcripts}=require('../academic/transcripts');
const {catalog}=require('../academic/catalog');
const {checkPrerequisites}=require('../academic/evaluate-prerequisites');
const policy=require('../academic/rules/demo-policy');
const {present,remaining}=require('../academic/present-audit');
const {buildAcademicFixtures}=require('../demo/academic-fixtures');
const {localTarget}=require('../scripts/updateDemoAcademics');
const copy=k=>structuredClone(transcripts[k]);
const req=(r,id)=>r.requirements.find(r=>r.id===id);
for(const [key,expected] of Object.entries({student:[108,9,117,12,3,387/108,276/77,77,9,3],student2:[33,13,46,87,74,113/33,80/24,24,10,55]})) {
  test(`${key}: independently verified transcript units and weighted GPA`,()=>{
    const original=copy(key),r=evaluate(original),m=r.metrics;
    assert.deepEqual([m.earnedUnits,m.inProgressUnits,m.projectedUnits,m.actualRemainingUnits,m.projectedRemainingUnits,m.overallGpa.value,m.majorGpa.value,m.earnedMajorUnits,m.inProgressMajorUnits,m.projectedRemainingMajorUnits],expected);
    assert.equal(m.csusbGpa.value,m.overallGpa.value);assert.deepEqual(original,transcripts[key]);assert.deepEqual(r.warnings,[]);
    assert.equal(r.eligibility.academicEligible,false);
  });
}
test('requirements, GE cross counting, exemptions, designations and university thresholds',()=>{
  const a=evaluate(copy('student')),j=evaluate(copy('student2'));
  for(const code of ['ge:1A','ge:1C','ge:2','ge:3A','ge:3B','ge:5A','ge:5C','ge:6','ge:UD-3','major:ai','designation:US-HISTORY','designation:CA-GOVERNMENT']) assert.equal(req(a,code).status,'completed',code);
  for(const code of ['ge:UD-2/5','designation:WI','designation:upper-WI'])assert.equal(req(a,code).status,'in-progress',code);
  assert.equal(req(a,'major:electives').earned,9);assert.equal(req(a,'major:electives').projectedRemaining,3);
  for(const code of ['ge:1B','ge:5B','ge:additional-social'])assert.equal(req(a,code).status,'exempt');
  assert.equal(req(j,'ge:3B').status,'in-progress');assert.equal(req(j,'designation:DI').status,'in-progress');
  assert.equal(req(j,'designation:WI').earned,0);assert.equal(req(j,'designation:WI').inProgress,1);assert.equal(req(j,'designation:G').status,'completed');
  assert.equal(req(j,'major:ai').status,'remaining');assert.equal(req(j,'designation:US-HISTORY').status,'remaining');
  assert.equal(req(a,'university:upper-major').status,'completed');assert.equal(req(j,'university:upper-major').status,'remaining');
  const relaxed=evaluate(copy('student2'),{policy:{...policy,requireArea4:false,requireUD4:false}});
  assert.equal(req(relaxed,'area4:HIST 1460').status,'exempt');assert.equal(req(relaxed,'ge:UD-4').status,'exempt');
});
test('unique unit counting and no repeated/ambiguous attempts',()=>{
  const a=copy('student');a.courses.push({...a.courses[0]});assert.equal(evaluate(a).metrics.earnedUnits,108);
  a.courses.push({...a.courses[0],grade:'B'});assert.throws(()=>evaluate(a),/Repeated/);
  assert.equal(catalog['CSE 4550'].units,3);assert.equal(catalog['CSE 4010'].units,4);
});
test('AI alternatives and elective allocation never reuse mandatory or selected AI',()=>{
  for(const alternative of ['CSE 5120','CSE 5140']) {
    const a=copy('student');a.courses.find(c=>c.courseCode==='CSE 5160').courseCode=alternative;
    const r=evaluate(a);assert.equal(r.allocations.ai[0].courseCode,alternative);
    assert.equal(r.metrics.earnedUnits,108);assert.equal(r.metrics.earnedMajorUnits,77);
  }
  const r=evaluate(copy('student'));
  const ids=r.allocations.allocated.map(c=>c.courseCode);assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(r.allocations.electives.map(c=>c.courseCode).sort(),['CSE 4200','CSE 4610','CSE 5100']);
  assert.ok(!req(r,'major:electives').candidates.includes('CSE 5160'));
  const extra=copy('student');extra.courses.push({courseCode:'CSE 5120',credits:3,grade:'A',termCode:'20264',institution:'CSUSB'});
  const alternative=evaluate(extra);assert.equal(alternative.allocations.ai.length,1);assert.equal(req(alternative,'major:electives').earned,12);
});
test('CSE 5010 addition/removal changes projected units only; planned coverage is not completion',()=>{
  const plan={courseCode:'CSE 5010',term:'Fall',year:2027};
  const a=evaluate(copy('student')),p=evaluate(copy('student'),{includePlanned:true,plans:[plan]});
  assert.equal(p.metrics.projectedUnits,120);assert.equal(p.metrics.earnedUnits,108);assert.deepEqual(p.metrics.overallGpa,a.metrics.overallGpa);
  assert.equal(p.metrics.projectedRemainingMajorUnits,0);assert.equal(req(p,'major:electives').status,'remaining');
  assert.equal(p.eligibility.academicEligible,false);assert.equal(p.eligibility.projectedEligible,true);
  assert.equal(evaluate(copy('student'),{includePlanned:false,plans:[plan]}).metrics.projectedUnits,117);
  assert.equal(evaluate(copy('student'),{includePlanned:true,plans:[]}).metrics.projectedUnits,117);
});
test('term-aware conditional prerequisites, missing rules, consent, minimum grades and corequisites',()=>{
  const j=copy('student2');
  for(const code of ['CSE 4310','CSE 4600','CSE 5160']) {
    assert.equal(checkPrerequisites(code,j.courses,'20272').eligibility,'pending');
    assert.equal(checkPrerequisites(code,j.courses,'20264').eligibility,'missing');
  }
  assert.equal(checkPrerequisites('CSE 5010',j.courses,'20272').eligibility,'unverified');
  assert.equal(checkPrerequisites('CSE 5700',j.courses,'20272').eligibility,'pending');
  assert.equal(checkPrerequisites('MATH 2210',[], '20272').eligibility,'unverified');
  const c=[...j.courses,{courseCode:'PHYS 2510',termCode:'20272',grade:'RG',credits:4}];
  assert.equal(checkPrerequisites('PHYS 2510L',c,'20272').eligibility,'pending');
  assert.equal(checkPrerequisites('CSE 2020',[{courseCode:'CSE 2010',termCode:'20254',grade:'D'},{courseCode:'MATH 2372',termCode:'20254',grade:'B'}],'20272').eligibility,'missing');
  assert.throws(()=>evaluate(j,{includePlanned:true,plans:[{courseCode:'CSE 4310',term:'Fall',year:2026}]}),/after/);
  assert.throws(()=>evaluate(j,{includePlanned:true,plans:[{courseCode:'PRIVATE 1234',term:'Fall',year:2027}]}),/catalog/);
});
test('senior standing, blocked planned courses and forward chains',()=>{
  const a=copy('student'),j=copy('student2');
  assert.equal(checkPrerequisites('CSE 4880',a.courses,'20274').eligibility,'satisfied');
  assert.equal(checkPrerequisites('CSE 4880',j.courses,'20272').eligibility,'missing');
  const senior=copy('student');senior.courses.slice(0,6).forEach(c=>c.grade='RG');
  assert.equal(checkPrerequisites('CSE 4880',senior.courses,'20274').eligibility,'pending');
  const p=evaluate(j,{includePlanned:true,plans:[{courseCode:'CSE 4880',term:'Spring',year:2027}]});
  assert.equal(p.metrics.plannedUnits,3);assert.equal(p.metrics.eligiblePlannedUnits,0);assert.equal(p.metrics.projectedUnits,46);
  const chain=evaluate(j,{includePlanned:true,plans:[{courseCode:'CSE 4310',term:'Spring',year:2027},{courseCode:'CSE 5150',term:'Fall',year:2027}]});
  assert.equal(chain.planAssessments[1].eligibility.eligibility,'pending');assert.equal(chain.metrics.eligiblePlannedUnits,6);
  const coreq=evaluate(j,{includePlanned:true,plans:[{courseCode:'PHYS 2510',term:'Spring',year:2027},{courseCode:'PHYS 2510L',term:'Spring',year:2027}]});
  assert.equal(coreq.planAssessments[1].eligibility.eligibility,'pending');assert.equal(coreq.metrics.eligiblePlannedUnits,5);
});
test('two lower-division WI courses do not satisfy the separate upper-division writing requirement',()=>{
  const a=copy('student');a.courses=a.courses.filter(c=>c.courseCode!=='CSE 4880');
  a.courses.push({courseCode:'PHIL 1011',credits:3,grade:'A',termCode:'20264',institution:'CSUSB'});
  const r=evaluate(a);assert.equal(req(r,'designation:WI').status,'completed');assert.equal(req(r,'designation:upper-WI').status,'remaining');
  assert.equal(r.eligibility.academicEligible,false);
});
test('120 earned units cannot override unmet degree requirements; failed/unknown grades do not earn units',()=>{
  const a=copy('student');a.courses.filter(c=>c.grade==='RG').forEach(c=>{c.grade='A';c.inProgressCode=null;});
  a.courses.push({courseCode:'ART 1200',credits:3,grade:'A',termCode:'20272',institution:'CSUSB'});
  const r=evaluate(a);assert.equal(r.metrics.earnedUnits,120);assert.equal(r.eligibility.academicEligible,false);assert.equal(req(r,'major:electives').status,'remaining');
  a.courses[0].grade='F';const f=evaluate(a);assert.equal(f.metrics.earnedUnits,116);assert.equal(f.metrics.overallGpa.hours,120);
  a.courses[0].grade='ZZ';const u=evaluate(a);assert.equal(u.metrics.overallGpa.value,null);assert.ok(u.warnings.length);assert.equal(u.eligibility.academicEligible,false);
});
test('compatibility adapters, empty planners, local database guard',()=>{
  for(const f of buildAcademicFixtures()) {
    assert.equal(f.version,3);assert.equal(f.totals,undefined);
    assert.equal(f.plan.courses.length,0);assert.equal(f.student.programCode,'CSCI');
    const r=evaluate(copy(f.key)),a=present(r,f.audit.id),rem=remaining(r,f.audit.id);
    assert.equal(a.presentationVersion,2);assert.ok(a.requirements.every(r=>r.sourceRtabx&&r.subrequirements.length));
    assert.ok(rem.requirements.every(r=>!['C','E'].includes(r.statusCode)));
    assert.equal(a.progress.recordedUnits,r.metrics.earnedUnits);
  }
  for(const target of ['postgresql://mypaws_demo_owner:x@localhost:5432/mypaws_redo_solo','postgresql://mypaws_demo_owner:x@remote:5432/mypaws_redo_demo']) assert.throws(()=>localTarget({DEMO_DATABASE_URL:target}));
});
