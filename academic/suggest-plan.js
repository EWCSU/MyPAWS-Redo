const { evaluate } = require('./evaluate');
const { catalog: defaultCatalog } = require('./catalog');
const { checkPrerequisites, prerequisites } = require('./evaluate-prerequisites');
const { termCode } = require('./terms');
const {name:requirementName}=require('./student-presentation');

function nextTerm(code) {
  const year=Number(String(code).slice(0,4)), season=Number(String(code).slice(-1));
  return season<4?{term:'Fall',year}:{term:'Spring',year:year+1};
}
function condition(check) {
  if(check.eligibility==='satisfied') return 'Prerequisites met';
  if(check.eligibility==='unverified') return 'Confirm prerequisites with an advisor';
  const pending=check.requirements.filter(r=>check.operator==='any'&&check.eligibility==='pending'?r.eligibility==='pending':!r.satisfied).map(r=>r.courseCode==='Senior standing'?'90 units before this semester':r.courseCode+(r.kind==='corequisite'?' (corequisite)':r.minimumGrade?` (${r.minimumGrade} or better)`:''));
  return `${check.eligibility==='pending'?'Complete':'Needs'} ${pending.join(', ')||'prerequisite review'}`;
}

// Bounded deterministic greedy planning. Every accepted bundle is checked by
// the existing evaluator; the planner cannot award credit or override eligibility.
function suggestPlan(transcript,{catalog=defaultCatalog,maxSemesters=12,maxUnits=16}={}) {
  const baseline=evaluate(transcript),plans=[],semesters=[];
  const used=new Set(baseline.courses.map(c=>c.courseCode));
  let result=baseline,target=nextTerm(transcript.asOfTerm);
  const available=(code,term)=>!catalog[code].terms || catalog[code].terms.includes(term);
  const rulesFor=code=>prerequisites[code];
  function rank(code,reqs) {
    const unlocks=reqs.filter(r=>r.id.startsWith('major:')&&!['major:ai','major:electives'].includes(r.id)).reduce((n,r)=>n+(r.candidates||[]).filter(c=>
      [...(rulesFor(c)?.all||[]),...(rulesFor(c)?.any||[])].some(([p,k,kind])=>p===code&&kind!=='corequisite')).length,0);
    const types=reqs.filter(r=>r.candidates.includes(code)).map(r=>r.id);
    const group=catalog[code].group;
    const priority=unlocks?0:group==='lower'?1:group==='upper'?2:types.includes('major:ai')?3:
      types.some(id=>id.startsWith('ge:')||id.startsWith('area4:')||id.startsWith('designation:'))?4:types.includes('major:electives')?5:6;
    const overlaps=types.filter(id=>!id.startsWith('university:')).length;
    return [priority,-unlocks,-overlaps,catalog[code].units,code];
  }
  function compare(a,b) {for(let i=0;i<a.length;i++){if(a[i]!==b[i])return typeof a[i]==='string'?a[i].localeCompare(b[i]):a[i]-b[i];}return 0;}
  for(let iteration=0;iteration<maxSemesters&&!result.eligibility.projectedEligible;iteration++) {
    const courses=[],code=termCode(target.term,target.year);
    let units=0,changed=true;
    while(changed) {
      changed=false;
      if(result.eligibility.projectedEligible)break;
      const unmet=result.requirements.filter(r=>!r.projectedMet);
      const options=[...new Set(unmet.flatMap(r=>r.candidates))].filter(c=>catalog[c]&&!used.has(c));
      // Free electives are useful only after the remaining course requirements
      // are covered; do not fill a blocked plan with unrelated extra courses.
      if(unmet.every(r=>r.id==='university:total')) options.push(...Object.keys(catalog).filter(c=>!used.has(c)));
      options.sort((a,b)=>unmet.every(r=>r.id==='university:total')?
        Math.abs(catalog[a].units-result.metrics.projectedRemainingUnits)-Math.abs(catalog[b].units-result.metrics.projectedRemainingUnits)||Number(catalog[a].major)-Number(catalog[b].major)||compare(rank(a,unmet),rank(b,unmet)):
        compare(rank(a,unmet),rank(b,unmet)));
      for(const courseCode of options) {
        const bundle=[courseCode];
        for(const [prereq,,kind] of rulesFor(courseCode)?.all||[]) if(kind==='corequisite'&&!used.has(prereq))bundle.unshift(prereq);
        const unique=[...new Set(bundle)].filter(c=>!used.has(c));
        if(unique.some(c=>!catalog[c]||!available(c,target.term)))continue;
        const count=unique.reduce((n,c)=>n+catalog[c].units,0);
        if(units+count>maxUnits)continue;
        const additions=unique.map(c=>({courseCode:c,term:target.term,year:target.year}));
        const candidate=evaluate(transcript,{includePlanned:true,plans:[...plans,...additions]});
        const assessments=candidate.planAssessments.filter(c=>unique.includes(c.courseCode));
        if(assessments.length!==unique.length||assessments.some(c=>!['satisfied','pending'].includes(c.eligibility.eligibility)))continue;
        for(const row of assessments) {
          const item={courseCode:row.courseCode,courseTitle:catalog[row.courseCode].displayTitle||catalog[row.courseCode].title,units:catalog[row.courseCode].units,
            term:target.term,year:target.year,condition:condition(row.eligibility),eligibility:row.eligibility.eligibility};
          courses.push(item);used.add(row.courseCode);
        }
        plans.push(...additions);units+=count;result=candidate;changed=true;break;
      }
    }
    if(courses.length)semesters.push({...target,termCode:code,units,courses,projectedUnits:result.metrics.projectedUnits});
    target=nextTerm(code);
  }
  const last=semesters.at(-1);
  const future=last?nextTerm(last.termCode):nextTerm(transcript.asOfTerm);
  const targetCode=termCode(future.term,future.year);
  const blockers=result.requirements.filter(r=>!r.projectedMet).map(r=>({
    id:r.id,title:requirementName(r),remaining:r.projectedRemaining,measure:r.measure,
    options:r.candidates.filter(c=>catalog[c]&&!used.has(c)).map(courseCode=>({courseCode,
      condition:condition(checkPrerequisites(courseCode,[...result.courses,...result.planAssessments],targetCode))})),
    reason:r.candidates.length?'Confirm the listed course prerequisites before planning this requirement.':
      r.id==='university:total'?'Additional earned units are needed.':'Review this requirement with an advisor.'
  }));
  // Alternatives are evaluated as replacements, not extra credit or assumed
  // equivalencies. Only candidates covering every previously covered requirement
  // without reducing projected units qualify.
  for(const semester of semesters) for(const row of semester.courses) {
    row.alternatives=[];
    const related=baseline.requirements.filter(r=>r.candidates.includes(row.courseCode));
    const choices=[...new Set(related.flatMap(r=>r.candidates))].filter(c=>catalog[c]&&!used.has(c)&&available(c,row.term));
    for(const option of choices.sort()) {
      const replacement=plans.map(p=>p.courseCode===row.courseCode?{...p,courseCode:option}:p);
      const trial=evaluate(transcript,{includePlanned:true,plans:replacement});
      const assessment=trial.planAssessments.find(p=>p.courseCode===option);
      if(!assessment||!['satisfied','pending'].includes(assessment.eligibility.eligibility)||trial.warnings.length||
        trial.metrics.projectedUnits<result.metrics.projectedUnits||semester.units-row.units+catalog[option].units>maxUnits||
        result.requirements.some((r,i)=>r.projectedMet&&!trial.requirements[i].projectedMet))continue;
      row.alternatives.push({courseCode:option,courseTitle:catalog[option].displayTitle||catalog[option].title,units:catalog[option].units,condition:condition(assessment.eligibility)});
    }
  }
  return {currentTerm:transcript.asOfTerm,enrolled:baseline.courses.filter(c=>c.state==='in-progress'),
    semesters,complete:result.eligibility.projectedEligible,
    estimatedCompletionTerm:result.eligibility.projectedEligible&&last?`${last.term} ${last.year}`:null,
    metrics:result.metrics,eligibility:result.eligibility,blockers,
    note:'Semester placement assumes course availability. Enrolled and planned courses require successful completion.'};
}
module.exports={suggestPlan,nextTerm,condition};
