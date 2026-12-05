const {test}=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/demoHttp');
const {computedOverview}=require('../utils/computedProgressOverview');
const {evaluate}=require('../academic/evaluate');
const {transcripts}=require('../academic/transcripts');
const {buildFixtures}=require('../demo/fixture');
test('progress overview preserves both academic baselines, ownership, authorization and plan independence',async t=>{
  const h=await harness(t),fixtures=buildFixtures();
  assert.equal((await h.request('/api/progress/overview')).status,401);
  assert.equal((await h.request('/api/progress/overview',{cookie:(await h.login('admin')).cookie})).status,403);
  for(const [i,key] of ['student','student2'].entries()) {
    const cookie=(await h.login(key)).cookie;
    const before=await h.request('/api/progress/overview',{cookie});assert.equal(before.status,200);
    assert.equal(before.headers.get('cache-control'),'no-store');
    assert.equal(before.body.overview.units.recorded,i?33:108);assert.equal(before.body.overview.units.inProgress,i?13:9);
    const g=before.body.overview.gpas;assert.equal(g.find(g=>g.key==='overall').value.toFixed(3),i?'3.424':'3.583');assert.equal(g.find(g=>g.key==='major').value.toFixed(3),i?'3.333':'3.584');
    assert.equal((await h.request('/api/progress/overview?auditId='+fixtures[1-i].audit.id,{cookie})).status,404);
    assert.equal((await h.request('/api/progress/overview?auditId='+fixtures[i].audit.id,{cookie})).status,200);
    await h.request('/api/mycaps/preview',{cookie,body:{includePlanned:true,plans:[]}});
    assert.deepEqual((await h.request('/api/progress/overview',{cookie})).body,before.body);
    const standard=evaluate(transcripts[key]);assert.equal(before.body.overview.sections.total,standard.requirements.filter(r=>r.status!=='exempt').length);
    assert.throws(()=>computedOverview(evaluate(transcripts[key],{includePlanned:true,plans:[]})),/standard audit/);
  }
  assert.equal(h.calls.updates,0);
});

test('imported progress endpoint scopes audit reads to authenticated record and preserves response contract',async t=>{
  const express=require('express'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
  const file=path.resolve('routes/progress.js'),original=createRequire(file),queries=[];
  const audit={id:'owned-audit',sourceAuditSequence:'1',programCode:'TEST',programTitle:'Imported',requirements:[]};
  const db={user:{findUnique:async()=>({role:'STUDENT',studentRecord:{id:'own-record'}})},degreeAudit:{findFirst:async query=>{queries.push(query);return query.where.id==='foreign'?null:audit;}}};
  const module={exports:{}};vm.compileFunction(fs.readFileSync(file,'utf8'),['require','module','exports'])(name=>name==='@prisma/client'?{PrismaClient:function(){return db;}}:name==='../middleware/requireAuth'?(req,res,next)=>{req.userId='own-user';next();}:original(name),module,module.exports);
  const app=express();app.use('/api/progress',module.exports);const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const url='http://127.0.0.1:'+server.address().port+'/api/progress/overview';
  const response=await fetch(url);assert.equal(response.status,200);const body=await response.json();assert.equal(body.auditId,audit.id);assert.equal(body.overview.sections.total,0);assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal((await fetch(url+'?auditId=foreign')).status,404);assert.equal(queries[0].where.studentRecordId,'own-record');assert.deepEqual(queries[1].where,{studentRecordId:'own-record',id:'foreign'});
});
test('local launcher honors selected port even when the local environment specifies another port',()=>{
  const vm=require('node:vm'),fs=require('node:fs');const env={PORT:'3003'},module={exports:{}};let started=false;
  const mocks={'node:fs':{readFileSync:()=>''},'node:path':require('node:path'),'node:crypto':require('node:crypto'),dotenv:{parse:()=>({PORT:'3002'})},'./updateDemoAcademics':{localTarget:()=>({url:'postgresql://isolated.invalid/test'})},'../demo/localPresentation':{localPresentation:()=>({})},'../server':{startServer:()=>{started=true;return Promise.resolve();}}};
  vm.runInNewContext(fs.readFileSync(require('node:path').resolve('scripts/startLocalDemo.js'),'utf8'),{require:name=>mocks[name],process:{env},__dirname:'scripts',console:{log(){},error(){}}});
  assert.equal(started,true);assert.equal(env.PORT,'3003');assert.equal(env.APP_BASE_URL,'http://localhost:3003');assert.equal(env.CLIENT_ORIGIN,'http://localhost:3003');
});
