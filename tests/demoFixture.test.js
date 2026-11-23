const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildFixture, identities } = require('../demo/fixture');
const { organizeAudit, remainingRequirements } = require('../utils/auditLogic');
const { auditGpa } = require('../utils/auditGpa');
const { checkPrerequisites } = require('../utils/prerequisites');

test('fictional course ledger reconciles units, source statuses, and all reported GPAs', () => {
  const f = buildFixture();
  const subs = f.audit.requirements.flatMap(r => r.subrequirements);
  const courses = subs.flatMap(s => s.courses);
  assert.equal(subs.length, 40);
  assert.equal(new Set(courses.map(c => c.courseCode)).size, courses.length);
  const completed = courses.filter(c => c.grade !== 'RG');
  const registered = courses.filter(c => c.grade === 'RG');
  const sum = list => list.reduce((n, c) => n + Number(c.credits), 0);
  assert.equal(sum(completed), 72);
  assert.equal(sum(registered), 15);
  assert.equal(subs.filter(s => s.satisfiedCode === 'N').length * 3, 33);
  for (const sub of subs) {
    if (sub.satisfiedCode === 'C') assert.ok(sub.courses.every(c => ['A', 'B'].includes(c.grade) && !c.inProgressCode));
    if (sub.satisfiedCode === 'I') assert.ok(sub.courses.every(c => c.grade === 'RG' && c.inProgressCode === 'I'));
    if (sub.satisfiedCode === 'N') assert.equal(sub.courses.length, 0);
  }
  for (const req of f.audit.requirements.filter(r => r.subrequirements.length)) {
    const expected = req.subrequirements.some(s => s.satisfiedCode === 'N') ? 'N' :
      req.subrequirements.some(s => s.satisfiedCode === 'I') ? 'I' : 'C';
    assert.equal(req.satisfiedCode, expected);
    assert.equal(Number(req.sourceData.REQHRS), Number(req.sourceData.GOTHRS) + Number(req.sourceData.NEEDHRS));
  }
  const units = f.audit.requirements.find(r => r.sourceData.CATEGORY === 'CUM UNITS & GPA').sourceData;
  assert.equal(Number(units.GOTHRS), sum(courses));
  assert.equal(Number(units.REQHRS), sum(courses) + Number(units.NEEDHRS));
  const points = { A: 4, B: 3 };
  const major = f.audit.requirements.filter(r => r.sourceData.CATEGORY === 'MAJOR')
    .flatMap(r => r.subrequirements.flatMap(s => s.courses)).filter(c => c.grade !== 'RG');
  for (const req of f.audit.requirements.filter(r => r.sourceData.GOTGPA !== undefined)) {
    const ledger = req.sourceName === 'CSCI-AVE' ? major : completed;
    const gpa = ledger.reduce((n, c) => n + Number(c.credits) * points[c.grade], 0) / sum(ledger);
    assert.equal(Number(req.sourceData.GOTGPAHRS), sum(ledger));
    assert.equal(auditGpa(req.sourceData).value, gpa);
    assert.equal(gpa, 3.5);
  }
});

test('existing audit utilities expose completed, registered, remaining, and exclusion behavior unchanged', () => {
  const f = buildFixture();
  const organized = organizeAudit(f.audit);
  assert.deepEqual(new Set(organized.requirements.flatMap(r => [r.status, ...r.subrequirements.map(s => s.status)])),
    new Set(['completed', 'in-progress', 'unfulfilled']));
  const remaining = remainingRequirements(f.audit);
  const pending = remaining.flatMap(r => r.subrequirements);
  assert.equal(pending.filter(s => s.status === 'in-progress').length, 5);
  assert.equal(pending.filter(s => s.status === 'unfulfilled').length, 11);
  const elective = pending.find(s => s.title === 'Artificial intelligence');
  assert.deepEqual(elective.aCodedCoursePatterns, ['CSE 4400']);
  assert.deepEqual(elective.rCodedCoursePatterns, ['CSE 3100']);
  assert.deepEqual(f.plan.courses.map(c => c.courseCode).sort(),
    pending.filter(s => s.status === 'unfulfilled').flatMap(s => s.aCodedCoursePatterns).sort());
  const courses = f.audit.requirements.flatMap(r => r.subrequirements.flatMap(s => s.courses));
  for (const code of ['CSE 4010', 'CSE 4050', 'CSE 4550', 'CSE 4030', 'CSE 4200', 'CSE 4400', 'CSE 4600']) {
    assert.equal(checkPrerequisites(code, courses).status, 'recorded-prerequisites-met');
  }
});

test('fixture is deterministic and all nested identifiers are unique', () => {
  const f = buildFixture();
  assert.deepEqual(f, buildFixture());
  const ids = [identities.student.id, identities.admin.id, f.student.id, f.audit.id, f.plan.id,
    ...f.plan.courses.map(c => c.id)];
  for (const r of f.audit.requirements) {
    ids.push(r.id);
    for (const s of r.subrequirements) ids.push(s.id, ...s.courses.map(c => c.id), ...s.allowableCourseRules.map(c => c.id));
  }
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.values(identities).every(u => u.email.endsWith('@mypaws-demo.invalid')));
});
