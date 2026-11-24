const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildLegacyFixture: buildFixture, buildFixtures, identities } = require('../demo/fixture');
const { points } = require('../demo/students');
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

for (const fixture of buildFixtures()) {
  test(`${fixture.label}: weighted grades, credits, source decisions, chronology and plan reconcile`, () => {
    const rows = fixture.audit.requirements;
    const subs = rows.flatMap(r => r.subrequirements);
    const courses = subs.flatMap(s => s.courses);
    const graded = courses.filter(c => c.grade !== 'RG');
    const sum = list => list.reduce((total, course) => total + Number(course.credits), 0);
    assert.equal(subs.length, 39);
    assert.equal(new Set(courses.map(c => c.courseCode)).size, courses.length);
    assert.equal(sum(graded), fixture.totals.completed);
    assert.equal(sum(courses.filter(c => c.grade === 'RG')), fixture.totals.inProgress);
    assert.equal(fixture.totals.completed + fixture.totals.inProgress + fixture.totals.remaining, 120);
    assert.equal(subs.reduce((n, s) => n + Number(s.sourceData.REQHRS), 0), 120);
    assert.equal(subs.reduce((n, s) => n + Number(s.sourceData.NEEDHRS), 0), fixture.totals.remaining);
    for (const r of rows.filter(r => r.subrequirements.length)) {
      assert.equal(r.satisfiedCode, r.subrequirements.some(s => s.satisfiedCode === 'N') ? 'N' : r.subrequirements.some(s => s.satisfiedCode === 'I') ? 'I' : 'C');
      for (const sub of r.subrequirements) {
        assert.equal(sub.courses.length, sub.satisfiedCode === 'N' ? 0 : 1);
        if (sub.satisfiedCode === 'I') assert.ok(sub.courses.every(c => c.grade === 'RG' && c.inProgressCode === 'I'));
      }
    }
    for (const req of rows.filter(r => r.sourceData.GOTGPA !== undefined)) {
      const ledger = req.sourceName === 'CSCI-AVE' ? rows.filter(r => r.sourceData.CATEGORY === 'MAJOR')
        .flatMap(r => r.subrequirements.flatMap(s => s.courses)).filter(c => c.grade !== 'RG') : graded;
      const expected = ledger.reduce((n, c) => n + Number(c.credits) * points[c.grade], 0) / sum(ledger);
      assert.equal(auditGpa(req.sourceData).value, expected);
      assert.equal(Number(req.sourceData.GOTGPAHRS), sum(ledger));
    }
    const outstanding = remainingRequirements(fixture.audit).flatMap(r => r.subrequirements).filter(s => s.status === 'unfulfilled');
    assert.deepEqual(fixture.plan.courses.map(c => c.courseCode).sort(), outstanding.flatMap(s => s.aCodedCoursePatterns).sort());
    const loads = new Map();
    for (const course of graded) loads.set(course.termCode, (loads.get(course.termCode) || 0) + Number(course.credits));
    assert.ok([...loads.values()].every(credits => credits <= 19));
    const planLoads = new Map();
    for (const c of fixture.plan.courses) {
      const sub = subs.find(s => s.allowableCourseRules.some(rule => rule.coursePattern === c.courseCode));
      const term = `${c.year}-${c.term}`;
      planLoads.set(term, (planLoads.get(term) || 0) + Number(sub.sourceData.REQHRS));
    }
    assert.ok([...planLoads.values()].every(credits => credits <= 16));
    for (const [course, prerequisite] of [['CSE 2020', 'CSE 2010'], ['CSE 4010', 'CSE 3100'], ['PHYS 2510', 'PHYS 2500']]) {
      const c = graded.find(c => c.courseCode === course), p = graded.find(c => c.courseCode === prerequisite);
      if (c) { assert.ok(p); assert.ok(p.termCode < c.termCode); }
    }
  });
}
test('v2 students have distinct graph IDs and meaningfully different academic stages', () => {
  const [near, early] = buildFixtures();
  assert.deepEqual([near.totals.completed, near.totals.inProgress, near.totals.remaining], [108, 9, 3]);
  assert.deepEqual([early.totals.completed, early.totals.inProgress, early.totals.remaining], [33, 13, 74]);
  assert.ok(new Set(early.plan.courses.map(c => `${c.term} ${c.year}`)).size >= 4);
  assert.ok(early.audit.requirements.filter(r => r.satisfiedCode === 'I').length >= 2);
  const ids = [];
  for (const f of [near, early]) {
    ids.push(f.student.id, f.audit.id, f.plan.id, ...f.plan.courses.map(c => c.id));
    for (const r of f.audit.requirements) {
      ids.push(r.id);
      for (const s of r.subrequirements) ids.push(s.id, ...s.courses.map(c => c.id), ...s.allowableCourseRules.map(c => c.id));
    }
  }
  assert.equal(new Set(ids).size, ids.length);
});
