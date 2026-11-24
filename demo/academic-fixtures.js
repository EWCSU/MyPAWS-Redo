const { buildFixtures,id }=require('./fixture');
const { transcripts }=require('../academic/transcripts');
const { evaluate }=require('../academic/evaluate');
const { programTitle }=require('../academic/present-audit');
const VERSION='SYNTHETIC-CSCI-V3';
function buildAcademicFixtures() {
  return buildFixtures().map(f=>{
    const {totals:historicalTotals,...profile}=f;
    const result=evaluate(transcripts[f.key]);
    const requirements=result.requirements.map((r,i)=>({
      id:id(`v3:${f.key}:${r.id}`),sourceRtabx:String(i+1).padStart(3,'0'),sourceName:r.id,title:r.title,satisfiedCode:r.statusCode,
      sourceData:{version:VERSION,category:r.category,REQHRS:r.required,GOTHRS:r.earned,IPHRS:r.inProgress,NEEDHRS:r.projectedRemaining},
      subrequirements:[{id:id(`v3:${f.key}:${r.id}:sub`),sourceStabx:'001',sourceSubreqId:r.id,title:r.title,satisfiedCode:r.statusCode,
        sourceData:{version:VERSION},
        courses:r.courses.map((c,j)=>({id:id(`v3:${f.key}:${r.id}:${c.courseCode}`),sourceIntSeqNo:String(j+1),
          courseCode:c.courseCode,courseTitle:c.courseTitle,termCode:c.termCode,grade:c.grade,credits:String(c.credits),inProgressCode:c.inProgressCode,
          sourceData:{fictional:true}})),
        allowableCourseRules:r.candidates.map((code,j)=>({id:id(`v3:${f.key}:${r.id}:option:${code}`),sourceIntSeqNo:String(j+1),coursePattern:code,ruleType:'A',sourceData:{fictional:true}}))}]
    }));
    return {...profile,version:3,student:{...f.student,programCode:'CSCI',programTitle},
      audit:{...f.audit,programCode:'CSCI',programTitle,sourceJobId:VERSION,sourceAuditSequence:`${VERSION}:${f.key}`,
        runDate:new Date('2026-11-23T00:00:00Z'),requirements},plan:{...f.plan,courses:[]},metrics:result.metrics};
  });
}
module.exports={buildAcademicFixtures,VERSION};
