const { evaluate }=require('../academic/evaluate');
const { transcripts }=require('../academic/transcripts');
const { present,progress,remaining,displayProgramTitle:programTitle }=require('../academic/present-audit');
const { buildFixtures }=require('../demo/fixture');
const { suggestPlan }=require('../academic/suggest-plan');
const { catalog }=require('../academic/catalog');

function context(req,res) {
  if(req.demoSession.role!=='STUDENT') {res.status(403).json({error:'Student access only.'});return null;}
  const fixture=buildFixtures().find(f=>f.student.userId===req.userId);
  if(!fixture) {res.status(403).json({error:'Unknown demo student.'});return null;}
  if(req.query.auditId && req.query.auditId!==fixture.audit.id) {res.status(404).json({error:'Audit not found.'});return null;}
  return fixture;
}
function compute(req) {
  const body=req.body||{};
  if(body.includePlanned!==undefined && typeof body.includePlanned!=='boolean') throw new Error('includePlanned must be a boolean.');
  if(Object.keys(body).some(k=>!['includePlanned','plans'].includes(k))) throw new Error('Unsupported audit input. Student identity is determined by your session.');
  return {plans:body.plans||[],includePlanned:body.includePlanned===true};
}
function studentRoutes(req,res,next) {
  if(!req.demoSession) return next();
  const fixture=context(req,res); if(!fixture) return;
  res.set('Cache-Control','no-store');
  try {
    const post=req.method==='POST'&&req.path==='/run-audit';
    if(!post && !['GET','HEAD'].includes(req.method)) return res.status(403).json({error:'Demo academic records are read-only.'});
    const result=evaluate(transcripts[fixture.key],post?compute(req):{});
    const audit=present(result,fixture.audit.id);
    if(post) return res.json({audit,progress:progress(result)});
    switch(req.path) {
      case '/me':return res.json({student:{...fixture.student,programCode:'CSCI',programTitle,degreeAudits:[{id:audit.id,programCode:'CSCI',programTitle,runDate:audit.runDate}]}});
      case '/audit-summary':case '/audit-details':return res.json({audit});
      case '/academic-progress':return res.json({progress:progress(result)});
      case '/remaining-course-options':return res.json(remaining(result,audit.id));
      case '/coursework': {
        const coursework={letterGraded:result.courses.filter(c=>['completed','failed'].includes(c.state)),
          inProgress:result.courses.filter(c=>c.state==='in-progress'),otherResults:result.courses.filter(c=>c.state==='unverified')};
        return res.json({programTitle,auditDate:audit.runDate,coursework,
          counts:{total:result.courses.length,...Object.fromEntries(Object.entries(coursework).map(([k,v])=>[k,v.length]))},
          note:'Entirely fictional coursework. Enrolled and planned courses do not earn units or GPA.'});
      }
      default:return res.status(404).json({error:'Demo academic endpoint not found.'});
    }
  } catch(error) {return res.status(400).json({error:error.message});}
}
function plannerRoutes(req,res,next) {
  if(!req.demoSession) {
    if(req.path==='/preview') return res.status(403).json({error:'Preview is available only for the fixed demo program.'});
    return next();
  }
  if(!((req.method==='POST'&&req.path==='/preview')||(['GET','HEAD'].includes(req.method)&&['/','/suggested-plan'].includes(req.path)))) return next();
  const fixture=context(req,res);if(!fixture)return;
  res.set('Cache-Control','no-store');
  if(req.path==='/suggested-plan')return res.json({suggestion:suggestPlan(transcripts[fixture.key]),
    catalog:Object.fromEntries(Object.values(catalog).map(c=>[c.code.replace(/\s/g,''),{units:c.units,title:c.displayTitle||c.title}]))});
  if(req.method!=='POST') return res.json({plan:{id:fixture.plan.id,courses:[]},note:'Fictional scenario. Start an empty plan; edits stay in this browser session.'});
  try {
    const result=evaluate(transcripts[fixture.key],compute(req));
    return res.json({audit:present(result,fixture.audit.id),progress:progress(result)});
  }catch(error){return res.status(400).json({error:error.message});}
}
module.exports={studentRoutes,plannerRoutes,context};
