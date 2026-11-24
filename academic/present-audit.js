// Compatibility presentation only. Canonical transcripts never come from this output.
const { checkPrerequisites } = require('./evaluate-prerequisites');
const view=require('./student-presentation');
const programTitle = 'Computer Science, B.S. — CSCI 2026–2027';
const displayText=value=>String(value).replace(/\s+[–—]\s+/g,': ');
function progress(result) {
  const m=result.metrics;
  return { programTitle:displayText(programTitle), auditDate:new Date().toISOString(), ...m,
    cumulativeGPA:m.overallGpa.value,csusbGPA:m.csusbGpa.value,majorGPA:m.majorGpa.value,
    recordedUnits:m.earnedUnits,remainingUnits:m.actualRemainingUnits,
    gpaExplanations:{cumulativeGPA:'Completed graded coursework'} };
}
function reasons(r) {
  const lines=r.status==='exempt'?['Not required for your program.']:
    r.measure==='gpa'?[`Current GPA: ${r.earned===null?'unavailable':r.earned.toFixed(3)}; minimum ${r.required.toFixed(1)}.`]:
    [`${r.earned} of ${r.required} ${r.measure==='courses'?(r.required===1?'course':'courses'):(r.required===1?'unit':'units')} completed${r.inProgress?`; ${r.inProgress} enrolled`:''}${r.planned?`; ${r.planned} planned`:''}.`];
  if(r.projectedRemaining>0)lines.push(`${r.projectedRemaining} ${r.measure==='courses'?(r.projectedRemaining===1?'course':'courses'):(r.projectedRemaining===1?'unit':'units')} still needed after enrolled${r.planned?' and planned':''} coursework.`);
  return lines;
}
function present(result,auditId) {
  const title=r=>displayText(view.name(r));
  const requirements=result.requirements.map((r,index)=>({
    ...r,sourceRtabx:String(index+1).padStart(3,'0'),sourceName:r.id,title:title(r),displayTitle:title(r),
    academic:true,satisfiedCode:r.statusCode,expectedStatusCode:view.expected(r,result.includePlanned),reasons:reasons(r),
    subrequirements:[{...r,sourceStabx:'001',displayTitle:r.title,satisfiedCode:r.statusCode,reasons:reasons(r)}]
  }));
  return {id:auditId,programCode:'CSCI',programTitle:displayText(programTitle),runDate:new Date().toISOString(),presentationVersion:2,
    ruleset:result.ruleset,scenarioTerm:result.scenarioTerm,requirements,metrics:result.metrics,
    progress:progress(result),eligibility:result.eligibility,warnings:result.warnings,policyNote:result.policyNote,
    includePlanned:result.includePlanned,planAssessments:result.planAssessments,
    recommendations:view.recommendations(result),
    stillNeeded:result.requirements.filter(r=>r.statusCode!=='E'&&!r.projectedMet).map(r=>({title:title(r),remaining:r.projectedRemaining,measure:r.measure})),
    requirementCounts:result.requirements.filter(r=>r.statusCode!=='E').reduce((counts,r)=>{const code=view.expected(r,result.includePlanned);counts[code]=(counts[code]||0)+1;return counts;},{})};
}
function remaining(result,auditId) {
  const audit=present(result,auditId);
  const target=String(Number(result.scenarioTerm.slice(0,4))+1)+'2';
  const requirements=audit.requirements.filter(r=>!['C','E'].includes(r.statusCode)).map(r=>({
    ...r,requirementCode:r.sourceRtabx,subrequirements:r.subrequirements.map(s=>({
      ...s,aCodedCoursePatterns:s.candidates,rCodedCoursePatterns:[],otherPatternCount:0,
      courseEligibility:Object.fromEntries(s.candidates.map(code=>[code,checkPrerequisites(code,result.courses,target)]))
    }))
  }));
  return {programTitle:displayText(programTitle),auditDate:audit.runDate,ruleset:result.ruleset,requirementCount:requirements.length,requirements,
    recommendations:view.recommendations(result),note:result.policyNote};
}
module.exports={present,progress,remaining,programTitle,displayProgramTitle:displayText(programTitle)};
