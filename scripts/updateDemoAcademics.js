// Local-only, credential-preserving academic update. Default: inspect without writes.
const fs=require('node:fs');
const path=require('node:path');
const dotenv=require('dotenv');
const { readConfig }=require('../demo/config');
const { buildFixtures }=require('../demo/fixture');
const { buildAcademicFixtures,VERSION }=require('../demo/academic-fixtures');
const { assertOwnership,auditSignature,nestedAudit }=require('../demo/setup');
const graph={requirements:{include:{subrequirements:{include:{courses:true,allowableCourseRules:true}}}}};
function academicSignature(audit) {
  // Prisma's JSON engine rounds the final binary-float digit on persistence.
  // Normalize only snapshot GPA summaries, not transcript grades, units, or
  // evaluator arithmetic. Other graph fields still require exact equality.
  const normalized={...audit,requirements:audit.requirements.map(r=>r.sourceData?.category==='GPA'?
    {...r,sourceData:{...r.sourceData,GOTHRS:Number(Number(r.sourceData.GOTHRS).toFixed(12))}}:r)};
  return auditSignature(normalized);
}
function localTarget(env) {
  const config=readConfig(env),url=new URL(config.url);
  if(!['localhost','127.0.0.1'].includes(url.hostname)||(url.port||'5432')!=='5432'||url.pathname!=='/mypaws_redo_demo'||
    url.username!=='mypaws_demo_owner') throw new Error('Academic update requires the isolated local mypaws_redo_demo database owned by mypaws_demo_owner.');
  return config;
}
async function update(prisma,{apply=false,rollback=false}={}) {
  return prisma.$transaction(async tx=>{
    const [target]=await tx.$queryRaw`SELECT current_database() AS database,current_schema() AS schema`;
    if(target.database!=='mypaws_redo_demo'||target.schema!=='public') throw new Error('Unexpected database/schema; refusing update.');
    if(apply) await tx.$queryRaw`SELECT pg_advisory_xact_lock(73190426)::text`;
    await assertOwnership(tx);
    const old=buildFixtures(),next=buildAcademicFixtures();
    const accounts=await tx.user.findMany({orderBy:{id:'asc'}});
    if(accounts.length!==3) throw new Error('Expected exactly the existing three demo accounts.');
    const work=[];
    for(let i=0;i<next.length;i++) {
      const existing=await tx.degreeAudit.findUnique({where:{id:old[i].audit.id},include:graph});
      if(!existing) throw new Error('Expected owned demo audit is missing.');
      const expected=existing.sourceJobId===VERSION?next[i]:old[i];
      if(existing.sourceAuditSequence!==expected.audit.sourceAuditSequence||existing.programCode!==expected.audit.programCode||
        existing.programTitle!==expected.audit.programTitle||
        (existing.sourceJobId===VERSION?academicSignature(existing)!==academicSignature(expected.audit):auditSignature(existing)!==auditSignature(expected.audit))) throw new Error('Academic graph differs from the known fictional fixture; refusing replacement.');
      const plan=await tx.academicPlan.findUnique({where:{id:old[i].plan.id},include:{courses:true}});
      const student=await tx.studentRecord.findUnique({where:{id:old[i].student.id}});
      if(!plan||plan.studentRecordId!==old[i].student.id||!student||student.programCode!==expected.student.programCode||student.programTitle!==expected.student.programTitle) throw new Error('Missing or changed demo plan/student metadata.');
      const pick=rows=>JSON.stringify(rows.map(c=>[c.id,c.courseCode,c.courseTitle,c.term,c.year,c.notes??null]).sort((a,b)=>a[0].localeCompare(b[0])));
      if(pick(plan.courses)!==pick(expected.plan.courses)) throw new Error('Stored plan differs from its owned starting fixture; refusing replacement.');
      if(existing.sourceJobId!==VERSION) work.push(next[i]);
    }
    if(apply) for(const f of work) {
      await tx.degreeAudit.delete({where:{id:f.audit.id}});
      await tx.academicPlan.delete({where:{id:f.plan.id}});
      await tx.studentRecord.update({where:{id:f.student.id},data:{programCode:'CSCI',programTitle:f.student.programTitle}});
      await tx.degreeAudit.create({data:nestedAudit(f)});
      await tx.academicPlan.create({data:{id:f.plan.id,studentRecordId:f.student.id}});
    }
    if(JSON.stringify(accounts)!==JSON.stringify(await tx.user.findMany({orderBy:{id:'asc'}}))) throw new Error('Account records changed; rolling back.');
    if(rollback) throw Object.assign(new Error('Rollback verification completed; no changes retained.'),{verifiedRollback:true});
    return {database:target.database,action:apply?(work.length?'updated':'already current'):'inspection only',academicUpdates:work.map(f=>f.label),accountsPreserved:true};
  },{maxWait:10000,timeout:30000});
}
async function main() {
  const env=dotenv.parse(fs.readFileSync(path.resolve(__dirname,'../.env.demo.local'))),config=localTarget(env);
  // Set both before instantiating Prisma; never load the ordinary solo .env.
  const url=new URL(config.url);url.searchParams.set('connection_limit','2');url.searchParams.set('connect_timeout','5');
  process.env.DATABASE_URL=url.toString();process.env.DIRECT_URL=url.toString();process.env.RUST_LOG='info';
  const {PrismaClient}=require('@prisma/client');const prisma=new PrismaClient({datasources:{db:{url:url.toString()}}});
  console.log('Verified URL target: localhost:5432/mypaws_redo_demo; sole purpose: owned synthetic academic records.');
  try {console.log(await update(prisma,{apply:process.argv.includes('--apply'),rollback:process.argv.includes('--rollback')}));}
  catch(error){if(error.verifiedRollback)console.log(error.message);else throw error;}
  finally{await prisma.$disconnect();}
}
if(require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={localTarget,update,academicSignature};
