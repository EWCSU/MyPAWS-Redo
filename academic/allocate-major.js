const { catalog } = require('./catalog');
function allocateMajor(courses, rules) {
  const rank = {completed:0,'in-progress':1,planned:2,unverified:3,failed:4};
  const ordered = [...courses].filter(c=>c.state!=='unverified'&&c.state!=='failed')
    .sort((a,b)=>rank[a.state]-rank[b.state] || a.termCode.localeCompare(b.termCode) || a.courseCode.localeCompare(b.courseCode));
  const required = new Set([...rules.lower,...rules.upper]);
  const ai = ordered.find(c=>rules.ai.includes(c.courseCode));
  const allocated = ordered.filter(c=>required.has(c.courseCode));
  if (ai) allocated.push(ai);
  const electives = [];
  for (const course of ordered) {
    if (!catalog[course.courseCode].elective || course===ai || electives.reduce((n,c)=>n+c.credits,0)>=rules.electiveUnits) continue;
    electives.push(course); allocated.push(course);
  }
  return { allocated,ai:ai?[ai]:[],electives };
}
module.exports = { allocateMajor };
