const {catalog}=require('./catalog');
const {checkPrerequisites}=require('./evaluate-prerequisites');
const labels={
  '1A':'Written Communication','1B':'Critical Thinking','1C':'Oral Communication','2':'Mathematics / Quantitative Reasoning',
  '3A':'Arts','3B':'Humanities','5A':'Physical Science','5B':'Biological Science','5C':'Science Laboratory','6':'Ethnic Studies',
  'UD-2/5':'Upper-Division Mathematics / Science','UD-3':'Upper-Division Arts / Humanities','UD-4':'Upper-Division Social / Behavioral Sciences',
  'US-HISTORY':'U.S. History','US-CONSTITUTION':'U.S. Constitution','CA-GOVERNMENT':'California Government',
  'DI':'Diversity and Inclusiveness','G':'Global Perspectives','WI':'Two Writing-Intensive Courses',
  'upper-WI':'Upper-Division Writing-Intensive Course',
  'upper-major':'Upper-Division Major Units','residency':'CSUSB Residency','upper-residency':'Upper-Division CSUSB Residency',
  'major-residency':'Major Residency','ge-residency':'General Education Residency'
};
function name(r) {
  const [kind,code]=r.id.split(':');
  if(kind==='ge')return labels[code]||r.title;
  if(kind==='designation')return labels[code]||r.title;
  if(kind==='area4')return `${code}: ${catalog[code].displayTitle||catalog[code].title}`;
  if(kind==='major'&&catalog[code])return `${code}: ${catalog[code].displayTitle||catalog[code].title}`;
  if(kind==='university')return code==='total'?'Minimum Degree Units':labels[code]||r.title;
  return String(r.title).replace(/\s+[–—]\s+/g,': ');
}
function expected(r,includePlanned) {
  if(r.statusCode==='E'||r.statusCode==='C')return r.statusCode;
  return includePlanned&&r.planned>0&&r.projectedMet?'P':r.statusCode;
}
function recommendations(result) {
  const rows=new Map();
  for(const r of result.requirements.filter(r=>!r.projectedMet&&r.statusCode!=='E')) {
    for(const code of r.candidates) {
      if(result.courses.some(c=>c.courseCode===code)||result.planAssessments.some(c=>c.courseCode===code))continue;
      if(!rows.has(code))rows.set(code,{courseCode:code,courseTitle:catalog[code].displayTitle||catalog[code].title,units:catalog[code].units,satisfies:[]});
      rows.get(code).satisfies.push(r.id.startsWith('area4:')?'General Education History / Government':name(r));
    }
  }
  return [...rows.values()].map(r=>{
    let year=Number(result.scenarioTerm.slice(0,4)),season=Number(result.scenarioTerm.slice(-1))<4?'Fall':'Spring';if(season==='Spring')year++;
    if(catalog[r.courseCode].terms&&!catalog[r.courseCode].terms.includes(season)){season=season==='Fall'?'Spring':'Fall';if(season==='Spring')year++;}
    return {...r,satisfies:[...new Set(r.satisfies)],eligibility:checkPrerequisites(r.courseCode,result.courses,`${year}${season==='Spring'?2:4}`)};
  });
}
module.exports={name,expected,recommendations};
