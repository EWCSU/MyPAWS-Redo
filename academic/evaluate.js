const { catalog,normalizeCode } = require('./catalog');
const rulesDefault=require('./rules/csci-2026-27-v1');
const policyDefault=require('./rules/demo-policy');
const { ordinal,termCode }=require('./terms');
const { allocateMajor }=require('./allocate-major');
const { checkPrerequisites }=require('./evaluate-prerequisites');

function evaluate(transcript,{plans=[],includePlanned=false,rules=rulesDefault,policy=policyDefault}={}) {
  if (!['CSCI','CSCI-BS'].includes(transcript.programCode)) throw new Error('Only the fixed CSCI demo program is supported.');
  if (!Array.isArray(plans)||plans.length>100) throw new Error('At most 100 planned courses are supported.');
  const warnings=[], seen=new Map();
  const actual=[];
  for (const input of transcript.courses) {
    const code=normalizeCode(input.courseCode), entry=catalog[code];
    if (!entry || Number(input.credits)!==entry.units || input.institution!=='CSUSB') throw new Error('Unsupported transcript course, units, or institution.');
    ordinal(input.termCode);
    if (ordinal(input.termCode)>ordinal(transcript.asOfTerm)) throw new Error('Transcript course is after its scenario term.');
    const row={...input,courseCode:code,courseTitle:entry.title,credits:entry.units};
    const previous=seen.get(code);
    if (previous) {
      if (previous.termCode!==row.termCode||previous.grade!==row.grade) throw new Error('Repeated or conflicting attempts are outside this demo scope.');
      continue;
    }
    seen.set(code,row);
    row.state=row.grade==='RG'?'in-progress':policy.earnedGrades.includes(row.grade)?'completed':row.grade==='F'?'failed':'unverified';
    if (row.state==='unverified') warnings.push(`${code}: grade eligibility requires review.`);
    actual.push(row);
  }
  const planned=[], planSeen=new Set();
  for (const input of includePlanned?plans:[]) {
    const code=normalizeCode(input.courseCode), entry=catalog[code];
    const target=termCode(input.term,input.year);
    if (!entry) throw new Error('Course is outside the limited demo catalog.');
    if (seen.has(code) || planSeen.has(code)) { warnings.push(`${code}: already recorded or planned; no duplicate units counted.`); continue; }
    if (ordinal(target)<=ordinal(transcript.asOfTerm)) throw new Error('Planned courses must be after this fictional scenario term.');
    planSeen.add(code);
    planned.push({courseCode:code,courseTitle:entry.title,credits:entry.units,grade:'PL',state:'planned',termCode:target,institution:'CSUSB',inProgressCode:null});
  }
  const planAssessments=planned.map(c=>{
    const check=checkPrerequisites(c.courseCode,[...actual,...planned],c.termCode,policy);
    if(check.availability?.available===false) return {...c,eligibility:{...check,eligibility:'missing',status:'needs-review',message:`Plan ${c.courseCode} in ${check.availability.terms.join(' or ')}.`,requirements:[...check.requirements,{courseCode:check.availability.terms.join(' or ')+' semester',kind:'availability',satisfied:false,eligibility:'missing'}]}};
    return {...c,eligibility:check};
  });
  const eligiblePlanned=planAssessments.filter(c=>['satisfied','pending'].includes(c.eligibility.eligibility));
  for (const row of planAssessments) if (!eligiblePlanned.includes(row)) warnings.push(`${row.courseCode}: ${row.eligibility.message}`);
  const all=[...actual,...eligiblePlanned], completed=actual.filter(c=>c.state==='completed'), enrolled=actual.filter(c=>c.state==='in-progress');
  const sum=list=>list.reduce((n,c)=>n+c.credits,0);
  function gpa(list) {
    const graded=list.filter(c=>c.grade!=='RG'&&c.grade!=='PL');
    if (!graded.length || graded.some(c=>policy.gradePoints[c.grade]===undefined)) return {value:null,hours:0,qualityPoints:0};
    const hours=sum(graded),qualityPoints=graded.reduce((n,c)=>n+c.credits*policy.gradePoints[c.grade],0);
    return {value:qualityPoints/hours,hours,qualityPoints};
  }
  const allocations=allocateMajor(all.filter(c=>c.state!=='completed'||policy.majorEligibleGrades.includes(c.grade)),rules);
  const majorCompleted=allocations.allocated.filter(c=>c.state==='completed'), majorEnrolled=allocations.allocated.filter(c=>c.state==='in-progress');
  const metrics={requiredUnits:rules.totalUnits,earnedUnits:sum(completed),inProgressUnits:sum(enrolled),
    plannedUnits:sum(planned),eligiblePlannedUnits:sum(eligiblePlanned),projectedUnits:sum(completed)+sum(enrolled)+sum(eligiblePlanned),
    earnedMajorUnits:sum(majorCompleted),inProgressMajorUnits:sum(majorEnrolled),
    projectedMajorUnits:sum(allocations.allocated),
    overallGpa:gpa(actual),csusbGpa:gpa(actual.filter(c=>c.institution==='CSUSB')),majorGpa:gpa(actual.filter(c=>catalog[c.courseCode].major))};
  metrics.actualRemainingUnits=Math.max(0,rules.totalUnits-metrics.earnedUnits);
  metrics.projectedRemainingUnits=Math.max(0,rules.totalUnits-metrics.projectedUnits);
  metrics.actualRemainingMajorUnits=Math.max(0,rules.majorUnits-metrics.earnedMajorUnits);
  metrics.projectedRemainingMajorUnits=Math.max(0,rules.majorUnits-metrics.projectedMajorUnits);
  const requirements=[];
  function requirement(id,title,category,list,needed,{exempt=false,provisional=false,candidates=[],measure='units'}={}) {
    const count=rows=>measure==='units'?sum(rows):rows.length;
    const earned=count(list.filter(c=>c.state==='completed')),registered=count(list.filter(c=>c.state==='in-progress')),planned=count(list.filter(c=>c.state==='planned'));
    const status=exempt?'exempt':earned>=needed?'completed':earned+registered>=needed?'in-progress':'remaining';
    const projectedMet=exempt||earned+registered+planned>=needed;
    const result={id,title,category,status,statusCode:{completed:'C','in-progress':'I',remaining:'N',exempt:'E'}[status],
      earned,inProgress:registered,planned,required:needed,actualRemaining:exempt?0:Math.max(0,needed-earned),
      projectedRemaining:exempt?0:Math.max(0,needed-earned-registered-planned),projectedMet,provisional,measure,courses:list,candidates};
    requirements.push(result); return result;
  }
  const majorRows=all.filter(c=>allocations.allocated.includes(c));
  for (const [group,codes] of [['lower',rules.lower],['upper',rules.upper]]) for (const code of codes) {
    requirement(`major:${code}`,catalog[code].title,'MAJOR',majorRows.filter(c=>c.courseCode===code),catalog[code].units,{candidates:[code]});
  }
  requirement('major:ai','AI selection — complete one course','MAJOR',allocations.ai,3,{candidates:rules.ai.filter(c=>!seen.has(c))});
  const used=new Set(allocations.allocated.map(c=>c.courseCode));
  requirement('major:electives','Upper-division major electives','MAJOR',allocations.electives,rules.electiveUnits,
    {candidates:Object.values(catalog).filter(c=>c.elective&&!used.has(c.code)&&!seen.has(c.code)).map(c=>c.code)});
  const tagged=tag=>all.filter(c=>catalog[c.courseCode].tags.includes(tag));
  for (const tag of rules.ge) requirement(`ge:${tag}`,`GE ${tag}`,'GENERAL EDUC',tagged(tag),1,
    {measure:'courses',candidates:Object.values(catalog).filter(c=>c.tags.includes(tag)&&!seen.has(c.code)).map(c=>c.code)});
  for (const tag of ['1B','5B']) requirement(`ge:${tag}`,`GE ${tag}`,'GENERAL EDUC',[],0,{exempt:true});
  for (const code of ['HIST 1460','PSCI 2030']) requirement(`area4:${code}`,`Area 4 — ${catalog[code].title}`,'GENERAL EDUC',all.filter(c=>c.courseCode===code),1,
    {exempt:!policy.requireArea4,provisional:true,measure:'courses',candidates:[code].filter(c=>!seen.has(c))});
  requirement('ge:additional-social','Additional lower-division Social/Behavioral Science','GENERAL EDUC',[],1,{exempt:policy.exemptAdditionalLowerSocial,provisional:true,measure:'courses'});
  requirement('ge:UD-4','GE UD-4','GENERAL EDUC',tagged('UD-4'),1,{exempt:!policy.requireUD4,provisional:true,measure:'courses',
    candidates:Object.values(catalog).filter(c=>c.tags.includes('UD-4')&&!seen.has(c.code)).map(c=>c.code)});
  for (const tag of [...rules.institutions,'DI','G','WI']) requirement(`designation:${tag}`,{WI:'Two distinct Writing Intensive courses',DI:'Diversity and Inclusiveness',G:'Global Perspectives'}[tag]||tag,
    'DESIGNATION',tagged(tag),tag==='WI'?2:1,{measure:'courses',candidates:Object.values(catalog).filter(c=>c.tags.includes(tag)&&!seen.has(c.code)).map(c=>c.code)});
  requirement('designation:upper-WI','At least one upper-division Writing Intensive course','DESIGNATION',tagged('WI').filter(c=>catalog[c.courseCode].upperDivision),1,
    {measure:'courses',candidates:Object.values(catalog).filter(c=>c.tags.includes('WI')&&c.upperDivision&&!seen.has(c.code)).map(c=>c.code)});
  requirement('university:total','120 earned degree units','CUM UNITS & GPA',all.filter(c=>['completed','in-progress','planned'].includes(c.state)),rules.totalUnits);
  for (const [id,value] of rules.university) {
    const list=id==='upper-major'?majorRows.filter(c=>catalog[c.courseCode].upperDivision):id==='major-residency'?majorRows:
      id==='upper-residency'?all.filter(c=>catalog[c.courseCode].upperDivision):id==='ge-residency'?all.filter(c=>catalog[c.courseCode].tags.some(t=>[...rules.ge,'4','UD-4'].includes(t))):all;
    requirement(`university:${id}`,`${id.replaceAll('-',' ')} — ${value} earned units`,'MIN '+id.toUpperCase(),list.filter(c=>c.institution==='CSUSB'&&['completed','in-progress','planned'].includes(c.state)),value);
  }
  for (const [key,label] of [['overallGpa','Overall GPA'],['csusbGpa','CSUSB GPA'],['majorGpa','Major GPA']]) {
    const value=metrics[key].value,met=value!==null&&value>=2;
    requirements.push({id:`gpa:${key}`,title:`${label} — minimum 2.0`,category:'GPA',status:met?'completed':'remaining',statusCode:met?'C':'N',
      earned:value,required:2,inProgress:0,planned:0,actualRemaining:met?0:null,projectedRemaining:met?0:null,projectedMet:met,
      measure:'gpa',courses:[],candidates:[],provisional:false});
  }
  const academicEligible=requirements.every(r=>['completed','exempt'].includes(r.status))&&warnings.length===0;
  const projectedEligible=requirements.every(r=>r.projectedMet)&&warnings.length===0;
  return {ruleset:rules.id,programCode:'CSCI',name:transcript.name,scenarioTerm:transcript.asOfTerm,metrics,requirements,
    courses:actual,planAssessments,includePlanned,allocations,warnings,policyNote:policy.provisional,
    eligibility:{academicEligible,projectedEligible,administrativeApproval:false,
      note:'Projected coverage is conditional on successful coursework and current GPA; it is not graduation or enrollment approval.'}};
}
module.exports={evaluate};
