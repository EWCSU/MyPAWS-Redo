const { catalog,normalizeCode } = require('./catalog');
const { ordinal } = require('./terms');
const defaultPolicy = require('./rules/demo-policy');
const source = 'https://catalog.csusb.edu/coursesaz/cse/';
// Owner-supplied conditions plus the previously reviewed semester conditions.
// Missing entries remain unverified; this is deliberately not an exhaustive catalog.
const prerequisites = {
  'CSE 5700':{all:[['CSE 2020'],['CSE 2130']]},'CSE 5720':{all:[['CSE 2020']]},
  'ES 1000':{all:[],verifiedNone:true},'ES 2200':{all:[],verifiedNone:true},
  'HIST 1460':{all:[],verifiedNone:true},'PSCI 2030':{all:[],verifiedNone:true},
  'CAL 3300':{all:[],verifiedNone:true,upperGE:true},'MUS 3670':{all:[],verifiedNone:true,upperGE:true},
  'SSCI 3000':{all:[],verifiedNone:true,upperGE:true},'SSCI 3001':{all:[],verifiedNone:true,upperGE:true},
  'MATH 2320':{all:[['MATH 2220','C-'],['MATH 2310','C-']]},
  'CSE 2020':{all:[['CSE 2010','C'],['MATH 2372']]},
  'CSE 2130':{all:[['CSE 2010']]},'CSE 3100':{all:[['CSE 2010'],['MATH 2372']]},
  'CSE 4010':{all:[['CSE 3100'],['CSE 2130']]},'CSE 4100':{all:[['CSE 2020']]},
  'CSE 4310':{all:[['CSE 2020'],['MATH 2310']]},'CSE 4550':{all:[['CSE 2020']]},
  'CSE 4600':{all:[['CSE 2020'],['CSE 2130']]},'CSE 5160':{all:[['CSE 2020'],['MATH 2265']]},
  'CSE 5010':{any:[['CSE 5000'],['@instructor-consent']]},'CSE 5150':{all:[['CSE 4310']]},
  'CSE 5120':{all:[['CSE 2020']]},'CSE 5140':{all:[['CSE 2020'],['MATH 2210']]},
  'CSE 4200':{all:[['CSE 2020'],['MATH 2310']]},'CSE 4560':{all:[['CSE 3100'],['CSE 2130']]},
  'CSE 4610':{all:[['CSE 4600']]},'CSE 5100':{all:[['CSE 4010']]},'CSE 5200':{all:[['CSE 4200']]},
  'CSE 5250':{all:[['CSE 4010']]},'CSE 5000':{all:[['CSE 2020']]},'CSE 4880':{standing:true},
  'PHYS 2500':{all:[['MATH 2210']]},
  // The current physics listings disagree about first-year corequisites. Keep
  // 2500L unverified until that policy is reconciled; do not invent a rule.
  'PHYS 2510':{all:[['MATH 2220'],['PHYS 2500']]},
  'PHYS 2510L':{all:[['MATH 2220'],['PHYS 2500'],['PHYS 2500L'],['PHYS 2510',null,'corequisite']]},
  'MATH 2220':{all:[['MATH 2210','C-']]},
  'MATH 2210':{unverified:'Placement or approved preparation must be verified; this limited demo does not establish it.'},
  'CSE 2010':{unverified:'Prior programming preparation or instructor consent must be verified.'}
};
function checkPrerequisites(code, courses, targetTerm, policy=defaultPolicy, visiting=[]) {
  code=normalizeCode(code); ordinal(targetTerm);
  const prefix=code.split(' ')[0].toLowerCase();
  const courseSource=`https://catalog.csusb.edu/coursesaz/${prefix}/`;
  const rule=prerequisites[code];
  const unknown=message=>({status:'unknown',eligibility:'unverified',message,source:courseSource,requirements:[],operator:'all'});
  if (!rule || rule.unverified || visiting.includes(code)) return unknown(rule?.unverified || 'Prerequisites have not been verified in the limited demo catalog.');
  const requirements=[];
  const season={1:'Winter',2:'Spring',3:'Summer',4:'Fall'}[String(targetTerm).slice(-1)];
  const availability={available:!catalog[code]?.terms||catalog[code].terms.includes(season),terms:catalog[code]?.terms||null};
  const acceptablePlanned=c=>{const nested=checkPrerequisites(c.courseCode,courses,c.termCode,policy,[...visiting,code]);return ['satisfied','pending'].includes(nested.eligibility)&&nested.availability?.available!==false;};
  if(rule.upperGE) {
    const earlier=[...new Map(courses.filter(c=>ordinal(c.termCode)<ordinal(targetTerm)).map(c=>[normalizeCode(c.courseCode),c])).values()];
    const eligible=earlier.filter(c=>policy.earnedGrades.includes(c.grade)||c.grade==='RG'||(c.grade==='PL'&&acceptablePlanned(c)));
    const earned=eligible.filter(c=>policy.earnedGrades.includes(c.grade)).reduce((n,c)=>n+Number(c.credits),0);
    const projected=eligible.reduce((n,c)=>n+Number(c.credits),0);
    requirements.push({courseCode:'60 units before this semester',kind:'standing',satisfied:earned>=60,
      eligibility:earned>=60?'satisfied':projected>=60?'pending':'missing'});
    // The supported CSCI rules exempt critical thinking (GE 1B). Remaining
    // foundation areas still must precede upper GE, not occur concurrently.
    for(const tag of ['1A','1C','2']) {
      const rows=eligible.filter(c=>catalog[normalizeCode(c.courseCode)]?.tags.includes(tag));
      const met=rows.some(c=>policy.earnedGrades.includes(c.grade));
      requirements.push({courseCode:{'1A':'Written Communication','1C':'Oral Communication','2':'Mathematics / Quantitative Reasoning'}[tag],
        kind:'foundation',satisfied:met,eligibility:met?'satisfied':rows.length?'pending':'missing'});
    }
  }
  if (rule.standing) {
    const earlier=[...new Map(courses.filter(c=>ordinal(c.termCode)<ordinal(targetTerm)).map(c=>[normalizeCode(c.courseCode),c])).values()];
    const earned=earlier.filter(c=>policy.earnedGrades.includes(c.grade)).reduce((n,c)=>n+Number(c.credits),0);
    const conditional=earlier.filter(c=>c.grade==='RG'||(c.grade==='PL'&&acceptablePlanned(c))).reduce((n,c)=>n+Number(c.credits),0);
    requirements.push({courseCode:'Senior standing',satisfied:earned>=policy.seniorUnits,inProgress:earned<policy.seniorUnits&&earned+conditional>=policy.seniorUnits,
      eligibility:earned>=policy.seniorUnits?'satisfied':earned+conditional>=policy.seniorUnits?'pending':'missing',minimumGrade:null,
      message:`Senior standing requires ${policy.seniorUnits} earned units before the target term.`,source:'https://www.csusb.edu/registrar/registration/class-level'});
  } else for (const [required,minimumGrade,kind] of rule.all||rule.any) {
    if (required.startsWith('@')) {
      requirements.push({courseCode:'Instructor consent',minimumGrade:null,satisfied:false,inProgress:false,eligibility:'unverified',condition:'instructor-consent'});
      continue;
    }
    const row=courses.find(c=>normalizeCode(c.courseCode)===required &&
      (kind==='corequisite'?ordinal(c.termCode)<=ordinal(targetTerm):ordinal(c.termCode)<ordinal(targetTerm)));
    let eligibility='missing';
    if (row) {
      if (['RG','PL'].includes(row.grade)) {
        eligibility='pending';
        if (row.grade==='PL') {
          const nested=checkPrerequisites(required,courses,row.termCode,policy,[...visiting,code]);
          if (!['satisfied','pending'].includes(nested.eligibility)) eligibility=nested.eligibility;
          if(nested.availability?.available===false)eligibility='missing';
        }
      } else if (minimumGrade) {
        eligibility=policy.gradePoints[row.grade]===undefined?'unverified':policy.gradePoints[row.grade]>=policy.gradePoints[minimumGrade]?'satisfied':'missing';
      } else eligibility=policy.earnedGrades.includes(row.grade)?'satisfied':row.grade==='F'?'missing':'unverified';
    }
    requirements.push({courseCode:required,minimumGrade:minimumGrade||null,kind:kind||'prerequisite',
      satisfied:eligibility==='satisfied',inProgress:eligibility==='pending',planned:row?.grade==='PL',eligibility});
  }
  const states=requirements.map(r=>r.eligibility);
  const eligibility=rule.any
    ? (states.includes('satisfied')?'satisfied':states.includes('pending')?'pending':states.includes('unverified')?'unverified':'missing')
    : (states.includes('missing')?'missing':states.includes('unverified')?'unverified':states.includes('pending')?'pending':'satisfied');
  return { eligibility,status:{satisfied:'recorded-prerequisites-met',pending:'conditional',missing:'needs-review',unverified:'unknown'}[eligibility],
    operator:rule.any?'any':'all',requirements,availability,verifiedNoCoursePrerequisites:!!rule.verifiedNone,source:courseSource,catalogYear:'2026–2027',
    message:{satisfied:'Recorded coursework meets the listed conditions; enrollment and offerings still require verification.',
      pending:'Conditionally eligible for a later term if the in-progress or earlier planned prerequisites are completed successfully.',
      missing:'Missing prerequisites or standing before the selected term.',
      unverified:'Consent, placement, grade policy, or prerequisite rules need verification; eligibility is not confirmed.'}[eligibility] };
}
module.exports={checkPrerequisites,prerequisites};
