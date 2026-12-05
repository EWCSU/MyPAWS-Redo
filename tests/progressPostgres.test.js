const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{fork}=require('node:child_process'),{randomBytes,randomUUID}=require('node:crypto');
const jwt=require('jsonwebtoken');

test('PostgreSQL imported progress applies exact-run reviews, deduplicates attempts and enforces ownership', {skip:!process.env.INTEGRATION_POSTGRES_ENV,timeout:60000}, async t=>{
  const env=require('dotenv').parse(fs.readFileSync(process.env.INTEGRATION_POSTGRES_ENV));
  const target=new URL(env.DEMO_DATABASE_URL);
  assert.equal(target.hostname,'127.0.0.1');assert.equal(target.port,'55433');assert.equal(target.username,'integration_owner');assert.equal(target.pathname,'/mypaws_redo_demo');
  target.pathname='/mypaws_progress_test';process.env.RUST_LOG='info';
  const {PrismaClient}=require('@prisma/client');const db=new PrismaClient({datasources:{db:{url:target.toString()}}});t.after(()=>db.$disconnect());
  const runtime=path.resolve('dist/progress-postgres-runtime');fs.mkdirSync(runtime,{recursive:true});
  const manifest=require(path.resolve('dist/demo-release/manifest.json'));
  for(const file of manifest.files){const dest=path.join(runtime,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join('dist/demo-release',file),dest);}
  const suffix=randomUUID(),sequence='SYNTHETIC-REVIEW-'+suffix,program='TEST',users=[];
  for(let i=0;i<2;i++) {
    const user=await db.user.create({data:{email:'progress-'+i+'-'+suffix+'@fictional.invalid',passwordHash:'unused-fixture-hash',role:'STUDENT',studentRecord:{create:{studentNumber:'TEST-'+i+'-'+suffix,name:'Fictional Progress '+i,programCode:program}}},include:{studentRecord:true}});users.push(user);
  }
  const row=(code,name,category,extra={})=>({sourceRtabx:code,sourceName:name,title:name,satisfiedCode:'N',sourceData:{CATEGORY:category,...extra}});
  const course=(seq,code,grade,ip='')=>({sourceIntSeqNo:seq,courseCode:code,grade,inProgressCode:ip,credits:'3',termCode:'20264'});
  const requirements=[row('01','CUM','CUM UNITS & GPA',{REQHRS:'120',GOTHRS:'9',NEEDHRS:'111'}),row('02','GPA','CUM 2.0 GPA',{GOTGPA:'1.0',GOTGPAHRS:'3',REQGPA:'2'}),row('03','MAJ','MAJOR')];
  for(const [i,r] of requirements.entries())r.subrequirements={create:[{sourceStabx:'01',title:'Synthetic',satisfiedCode:'N',sourceData:{},courses:{create:[course('1','TEST 100','A'),course('2','TEST 200','RG','I')]}}]};
  const audit=await db.degreeAudit.create({data:{studentRecordId:users[0].studentRecord.id,sourceAuditSequence:sequence,programCode:program,programTitle:'Fictional Review Test',runDate:new Date(),requirements:{create:requirements}}});
  const foreign=await db.degreeAudit.create({data:{studentRecordId:users[1].studentRecord.id,sourceAuditSequence:sequence+'-foreign',programCode:program,programTitle:'Fictional Other',runDate:new Date()}});
  fs.mkdirSync(path.join(runtime,'private-data'),{recursive:true});fs.writeFileSync(path.join(runtime,'private-data/audit-reviews.json'),JSON.stringify([{sourceAuditSequence:sequence,programCode:program,date:'2026-12-04',description:'Fictional test review',requirements:{GPA:{satisfiedCode:'C',explanation:'Fictional corrected source GPA',metrics:{GOTGPA:'3.5',GOTGPAHRS:'3'}}}}]));
  const secret=randomBytes(32).toString('hex');const child=fork(path.join(runtime,'server.js'),[],{cwd:runtime,stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,DATABASE_URL:target.toString(),DIRECT_URL:target.toString(),DEMO_ENABLED:'false',JWT_SECRET:secret,NODE_ENV:'development',PORT:'0',EMAIL_USER:'',EMAIL_PASS:'',RUST_LOG:'info'}});
  child.stdout.on('data',()=>{});child.stderr.on('data',()=>{});t.after(async()=>{if(child.exitCode===null){const done=new Promise(resolve=>child.once('exit',resolve));child.kill();await done;}});
  const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('PostgreSQL test startup timed out')),30000);child.once('exit',()=>{clearTimeout(timer);reject(Error('PostgreSQL test startup failed'));});child.on('message',m=>{if(m.type==='ready'){clearTimeout(timer);resolve(m.port);}});});
  const base='http://127.0.0.1:'+port,cookie='token='+jwt.sign({userId:users[0].id,sessionVersion:0},secret,{expiresIn:'5m'});
  const get=async path=>fetch(base+path,{headers:{Cookie:cookie}});
  const response=await get('/api/progress/overview');assert.equal(response.status,200);const {overview}=await response.json();
  assert.equal(overview.reviewed.date,'2026-12-04');assert.equal(overview.gpas.find(g=>g.key==='overall').value,3.5);
  assert.equal(overview.courses.total,2);assert.equal(overview.courses.passed,1);assert.equal(overview.courses.inProgress,1);assert.equal(overview.units.inProgress,3);
  assert.equal((await get('/api/progress/overview?auditId='+foreign.id)).status,404);
  const progress=await (await get('/api/student/academic-progress')).json();assert.equal(progress.progress.cumulativeGPA,3.5);
  assert.equal((await db.degreeRequirement.findFirst({where:{degreeAuditId:audit.id,sourceName:'GPA'}})).sourceData.GOTGPA,'1.0');
  assert.equal((await fetch(base+'/api/progress/overview')).status,401);
});

test('PostgreSQL V3 snapshots match canonical records and deduplicate actual academic totals', {skip:!process.env.INTEGRATION_POSTGRES_ENV,timeout:30000}, async t=>{
  const env=require('dotenv').parse(fs.readFileSync(process.env.INTEGRATION_POSTGRES_ENV));const target=new URL(env.DEMO_DATABASE_URL);
  assert.equal(target.hostname,'127.0.0.1');assert.equal(target.port,'55433');assert.equal(target.username,'integration_owner');assert.equal(target.pathname,'/mypaws_redo_demo');process.env.RUST_LOG='info';
  const {PrismaClient}=require('@prisma/client'),db=new PrismaClient({datasources:{db:{url:target.toString()}}});t.after(()=>db.$disconnect());
  const {buildAcademicFixtures,VERSION}=require('../demo/academic-fixtures'),{academicSignature}=require('../scripts/updateDemoAcademics');
  const graph={requirements:{include:{subrequirements:{include:{courses:true,allowableCourseRules:true}}}}};
  for(const [i,f] of buildAcademicFixtures().entries()) {
    const audit=await db.degreeAudit.findUnique({where:{id:f.audit.id},include:graph});assert.equal(audit.sourceJobId,VERSION);assert.equal(academicSignature(audit),academicSignature(f.audit));
    const attempts=new Map();for(const r of audit.requirements)for(const s of r.subrequirements)for(const c of s.courses)attempts.set(JSON.stringify([c.courseCode,c.termCode,c.grade,c.inProgressCode]),c);
    const rows=[...attempts.values()],completed=rows.filter(c=>/^[ABCD][+-]?$/.test(c.grade)),enrolled=rows.filter(c=>c.grade==='RG'&&c.inProgressCode==='I');
    assert.equal(completed.reduce((n,c)=>n+Number(c.credits),0),i?33:108);assert.equal(enrolled.reduce((n,c)=>n+Number(c.credits),0),i?13:9);
    const points={A:4,'A-':3.7,'B+':3.3,B:3,'B-':2.7,'C+':2.3,C:2,'C-':1.7,'D+':1.3,D:1,'D-':0.7,F:0};
    const graded=rows.filter(c=>Object.hasOwn(points,c.grade)),gpa=list=>(list.reduce((n,c)=>n+Number(c.credits)*points[c.grade],0)/list.reduce((n,c)=>n+Number(c.credits),0)).toFixed(3);
    assert.equal(gpa(graded),i?'3.424':'3.583');const {catalog}=require('../academic/catalog');assert.equal(gpa(graded.filter(c=>catalog[c.courseCode]?.major)),i?'3.333':'3.584');
    assert.equal((await db.plannedCourse.count({where:{academicPlanId:f.plan.id}})),0);
  }
});
