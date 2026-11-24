const {test}=require('node:test');
const assert=require('node:assert/strict');
const {update,academicSignature}=require('../scripts/updateDemoAcademics');
const {buildFixtures,identities}=require('../demo/fixture');
function database({fail=false,name='mypaws_redo_demo'}={}) {
  const fixtures=buildFixtures(),db={state:{user:Object.values(identities).map(u=>({...u,passwordHash:'unchanged synthetic test hash'})),
    studentRecord:fixtures.map(f=>f.student),degreeAudit:fixtures.map(f=>({...f.audit,studentRecordId:f.student.id})),
    academicPlan:fixtures.map(f=>({...f.plan,studentRecordId:f.student.id}))}};
  const matches=(row,where={})=>Object.entries(where).every(([k,v])=>k==='OR'?v.some(w=>matches(row,w)):v?.notIn?!v.notIn.includes(row[k]):row[k]===v);
  const unwrap=value=>Array.isArray(value)?value.map(unwrap):value&&typeof value==='object'&&!(value instanceof Date)?
    Object.keys(value).length===1&&value.create?unwrap(value.create):Object.fromEntries(Object.entries(value).map(([k,v])=>[k,unwrap(v)])):value;
  db.$transaction=async fn=>{
    const next=structuredClone(db.state),tx={$queryRaw:async strings=>strings.join('').includes('current_database')?[{database:name,schema:'public'}]:[]};
    for(const model of Object.keys(next))tx[model]={
      count:async({where}={})=>next[model].filter(r=>matches(r,where)).length,
      findMany:async({where}={})=>structuredClone(next[model].filter(r=>matches(r,where))),
      findUnique:async({where})=>structuredClone(next[model].find(r=>matches(r,where))||null),
      delete:async({where})=>{next[model]=next[model].filter(r=>!matches(r,where));},
      update:async({where,data})=>Object.assign(next[model].find(r=>matches(r,where)),data),
      create:async({data})=>{if(fail&&model==='degreeAudit')throw Error('Injected academic failure');const row=unwrap(data);if(model==='academicPlan')row.courses??=[];next[model].push(row);}
    };
    const result=await fn(tx);db.state=next;return result;
  };
  return db;
}
test('academic update is transactional, idempotent, and preserves all three account records',async()=>{
  const db=database(),accounts=structuredClone(db.state.user);
  assert.equal((await update(db)).action,'inspection only');assert.equal(db.state.academicPlan[0].courses.length,1);
  assert.equal((await update(db,{apply:true})).action,'updated');
  const current=structuredClone(db.state);
  assert.deepEqual(db.state.user,accounts);assert.deepEqual(db.state.academicPlan.map(p=>p.courses.length),[0,0]);
  assert.deepEqual(Object.values(db.state).map(rows=>rows.length),[3,2,2,2]);
  assert.equal((await update(db,{apply:true})).action,'already current');assert.deepEqual(db.state,current);
});
test('academic update refuses drift, unexpected ownership/target, and rolls back failures',async()=>{
  for(const options of [{fail:true},{name:'mypaws_redo_solo'}]) {
    const db=database(options),before=structuredClone(db.state);
    await assert.rejects(update(db,{apply:true}));assert.deepEqual(db.state,before);
  }
  const rollback=database(),before=structuredClone(rollback.state);
  await assert.rejects(update(rollback,{apply:true,rollback:true}),{verifiedRollback:true});assert.deepEqual(rollback.state,before);
  const altered=database();altered.state.degreeAudit[0].requirements[0].title='Unexpected edit';
  const drift=structuredClone(altered.state);await assert.rejects(update(altered,{apply:true}),/differs/);assert.deepEqual(altered.state,drift);
  const foreign=database();foreign.state.studentRecord.push({id:'unexpected'});await assert.rejects(update(foreign,{apply:true}),/Unexpected records/);
});
test('snapshot comparison tolerates only final-digit GPA serialization, not changed academic values',()=>{
  const a={requirements:[{id:'gpa',sourceData:{category:'GPA',GOTHRS:387/108},subrequirements:[]}]};
  const b=structuredClone(a);b.requirements[0].sourceData.GOTHRS=3.583333333333333;
  assert.equal(academicSignature(a),academicSignature(b));b.requirements[0].sourceData.GOTHRS=3.58;
  assert.notEqual(academicSignature(a),academicSignature(b));
});
