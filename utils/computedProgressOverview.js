// Adapter for Brenda Aguilar's chart contract (team/admin_Login 125ea2f).
// Evaluate only the canonical standard audit; browser plans are never inputs.
const {requirementGroup}=require('./progressOverview');
const {displayProgramTitle}=require('../academic/present-audit');
function computedOverview(result) {
  if(result.includePlanned) throw new Error('Progress charts require a standard audit.');
  const empty=()=>({completed:0,inProgress:0,needsAttention:0,needsReview:0});
  const sections={...empty(),total:0},groups=new Map(),unitsBySection=[];
  let coursesApprox=0;
  for(const r of result.requirements.filter(r=>r.status!=='exempt')) {
    const key={completed:'completed','in-progress':'inProgress',remaining:'needsAttention'}[r.status]||'needsReview';
    sections[key]++;sections.total++;
    const name=requirementGroup(r);if(!groups.has(name))groups.set(name,{name,...empty()});groups.get(name)[key]++;
    if(key==='needsAttention') {
      if(r.measure==='units'&&r.actualRemaining>0)unitsBySection.push({title:r.title,units:r.actualRemaining,group:name});
      if(r.measure==='courses')coursesApprox+=r.actualRemaining||0;
    }
  }
  const attempts=new Map();for(const c of result.courses){if(!attempts.has(c.courseCode))attempts.set(c.courseCode,[]);attempts.get(c.courseCode).push(c);}
  const courses={passed:0,inProgress:0,failedOnly:0,other:0,total:attempts.size,repeated:0,inProgressUnits:result.metrics.inProgressUnits};
  for(const rows of attempts.values()) {
    if(rows.length>1)courses.repeated++;
    const states=rows.map(c=>c.state);courses[states.includes('completed')?'passed':states.includes('in-progress')?'inProgress':states.includes('failed')?'failedOnly':'other']++;
  }
  const m=result.metrics;
  return {program:displayProgramTitle,auditDate:null,reviewed:null,sections,groups:[...groups.values()],
    units:{required:m.requiredUnits,recorded:m.earnedUnits,needed:m.actualRemainingUnits,inProgress:m.inProgressUnits,recordedLabel:'Earned units',note:'Earned units exclude enrolled and planned coursework.'},
    gpas:[['overallGpa','overall','Overall GPA'],['csusbGpa','csusb','CSUSB GPA'],['majorGpa','major','Major GPA']].map(([source,key,label])=>({key,label,...m[source],required:2})),courses,
    needed:{unfulfilledSections:sections.needsAttention,coursesApprox:coursesApprox||null,unitsBySection:unitsBySection.sort((a,b)=>b.units-a.units).slice(0,8)},
    notes:['Requirement sections overlap; these charts are not a graduation percentage.','Enrolled and planned courses never change earned units or actual GPA.']};
}
module.exports={computedOverview};
