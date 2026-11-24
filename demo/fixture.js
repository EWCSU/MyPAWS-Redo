// Entirely invented teaching fixture. Course labels resemble a CS curriculum;
// credit allocations and requirements are illustrative, not a CSUSB catalog.
// Never read private-data or derive this fixture from student exports.
const { createHash } = require('node:crypto');
function id(key) {
  const hex = createHash('sha256').update(`mypaws-fictional-demo-v1:${key}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
const identities = {
  student: { id: id('student-user'), email: 'student@mypaws-demo.invalid', role: 'STUDENT' },
  student2: { id: id('student2-user'), email: 'student2@mypaws-demo.invalid', role: 'STUDENT' },
  admin: { id: id('admin-user'), email: 'admin@mypaws-demo.invalid', role: 'ADMIN' }
};
const points = { A: 4, B: 3 };

function buildLegacyFixture() {
  const groups = [
    ['GE', 'General education (illustrative)', 'GE', [
      ['ENG 1100', 'Written communication'], ['COMM 1000', 'Oral communication'],
      ['PHIL 1000', 'Critical thinking'], ['ART 1200', 'Arts appreciation'],
      ['HUM 1100', 'Humanities'], ['HIST 1400', 'World history'],
      ['BIOL 1000', 'Life science'], ['PHYS 1000', 'Physical science'],
      ['PSYC 1100', 'Psychology'], ['SOC 1000', 'Sociology'],
      ['HIST 2000', 'United States history'], ['PSCI 2030', 'Government'],
      ['ENG 3000', 'Advanced writing', 'I'], ['ANTH 3000', 'Global perspectives', 'I'],
      ['PHIL 3000', 'Ethics', 'N'], ['SOC 3000', 'Diversity and society', 'N']
    ]],
    ['CSCILDSEM', 'Lower-division Computer Science', 'MAJOR', [
      ['CSE 2010', 'Computer science I'], ['MATH 2372', 'Discrete mathematics'],
      ['MATH 2210', 'Calculus I'], ['MATH 2220', 'Calculus II'],
      ['CSE 2020', 'Computer science II'], ['CSE 2130', 'Machine organization'],
      ['MATH 2310', 'Linear algebra'], ['CSE 2500', 'Programming practice']
    ]],
    ['CSCIUDSEM', 'Upper-division Computer Science', 'MAJOR', [
      ['CSE 3100', 'Data structures'], ['CSE 3350', 'Algorithms'],
      ['CSE 3300', 'Programming languages'], ['CSE 3400', 'Software design'],
      ['CSE 4010', 'Operating systems', 'I'], ['CSE 4050', 'Database systems', 'I'],
      ['CSE 4550', 'Software engineering', 'I'], ['CSE 4030', 'Computer architecture', 'N'],
      ['CSE 4200', 'Networking', 'N'], ['CSE 4900', 'Senior project', 'N']
    ]],
    ['CSCIELECT', 'Computer Science electives', 'MAJOR', [
      ['CSE 4400', 'Artificial intelligence', 'N'], ['CSE 4600', 'Security', 'N']
    ]],
    ['DEMO-FREE', 'Free electives', 'ELECTIVES', [
      ['MUS 1000', 'Music appreciation', 'N'], ['THEA 1000', 'Theater appreciation', 'N'],
      ['KINE 1000', 'Wellness', 'N'], ['LANG 1000', 'Language exploration', 'N']
    ]]
  ];
  let completedIndex = 0;
  const requirements = groups.map(([name, title, category, rows], groupIndex) => {
    const subrequirements = rows.map(([code, courseTitle, status = 'C'], index) => {
      const key = `${name}:${code}`;
      const course = status === 'N' ? [] : [{
        id: id(`course:${key}`), sourceIntSeqNo: '1', courseCode: code, courseTitle,
        credits: '3.00000', grade: status === 'I' ? 'RG' : (++completedIndex % 2 ? 'A' : 'B'),
        termCode: status === 'I' ? '20264' : `202${Math.min(5, 3 + Math.floor((completedIndex - 1) / 8))}4`,
        inProgressCode: status === 'I' ? 'I' : null
      }];
      return {
        id: id(`sub:${key}`), sourceStabx: String(index + 1).padStart(3, '0'),
        sourceSubreqId: `DEMO:${key}`, title: courseTitle, satisfiedCode: status,
        sourceData: { STITLE: courseTitle, REQHRS: '3', GOTHRS: status === 'N' ? '0' : '3',
          NEEDHRS: status === 'N' ? '3' : '0', NEEDCT: status === 'N' ? '1' : '0' },
        courses: course,
        allowableCourseRules: status === 'N' ? [{ id: id(`rule:${key}`), sourceIntSeqNo: '1',
          coursePattern: code, ruleType: 'A', sourceData: { COURSE: code, AR_TYPE: 'A' } }] : []
      };
    });
    const outstanding = subrequirements.filter(s => s.satisfiedCode === 'N').length;
    const pending = subrequirements.some(s => s.satisfiedCode === 'I');
    return { id: id(`req:${name}`), sourceRtabx: String(groupIndex + 10).padStart(2, '0'),
      sourceName: name, title, satisfiedCode: outstanding ? 'N' : pending ? 'I' : 'C',
      sourceData: { CATEGORY: category, LABEL: title, REQHRS: String(rows.length * 3),
        GOTHRS: String((rows.length - outstanding) * 3), NEEDHRS: String(outstanding * 3) }, subrequirements };
  });
  // Demonstrate exact NOT FROM handling without excluding the outstanding course.
  const elective = requirements.find(r => r.sourceName === 'CSCIELECT').subrequirements[0];
  elective.allowableCourseRules.push({ id: id('excluded-rule'), sourceIntSeqNo: '2',
    coursePattern: 'CSE 3100', ruleType: 'R', sourceData: { COURSE: 'CSE 3100', AR_TYPE: 'R' } });
  const allCourses = requirements.flatMap(r => r.subrequirements.flatMap(s => s.courses));
  const graded = allCourses.filter(c => c.grade !== 'RG');
  const major = requirements.filter(r => r.sourceData.CATEGORY === 'MAJOR')
    .flatMap(r => r.subrequirements.flatMap(s => s.courses)).filter(c => c.grade !== 'RG');
  function gpa(courses) {
    const hours = courses.reduce((sum, c) => sum + Number(c.credits), 0);
    const qualityPoints = courses.reduce((sum, c) => sum + Number(c.credits) * points[c.grade], 0);
    return { GOTGPA: String(qualityPoints / hours), GOTGPAHRS: String(hours), REQGPA: '2' };
  }
  function summary(key, category, sourceName, sourceData, status) {
    return { id: id(`summary:${key}`), sourceRtabx: key, sourceName, title: category,
      satisfiedCode: status, sourceData: { CATEGORY: category, ...sourceData }, subrequirements: [] };
  }
  requirements.unshift(
    summary('01', 'CUM UNITS & GPA', 'DEMO-UNITS', { REQHRS: '120', GOTHRS: '87', NEEDHRS: '33' }, 'N'),
    summary('02', 'CUM 2.0 GPA', 'DEMO-GPA', gpa(graded), 'C'),
    summary('03', 'CSUSB GPA', 'DEMO-CSUSB-GPA', gpa(graded), 'C'),
    summary('04', 'MAJOR', 'CSCI-AVE', gpa(major), 'C')
  );
  const remaining = requirements.flatMap(r => r.subrequirements).filter(s => s.satisfiedCode === 'N');
  const planCourses = remaining.map((s, index) => ({
    id: id(`plan:${s.id}`), courseCode: s.allowableCourseRules[0].coursePattern, courseTitle: s.title,
    term: index < 5 ? 'Spring' : 'Fall', year: 2027,
    notes: 'Fictional demonstration plan; course availability and degree applicability are not verified.'
  }));
  return {
    student: { id: id('student-record'), studentNumber: 'DEMO-CS-0001', name: 'Demo Student',
      programCode: 'CSCI-BS', programTitle: 'Computer Science-BS', userId: identities.student.id },
    audit: { id: id('audit'), sourceAuditSequence: 'MYPAWS-DEMO-CS-V1', sourceJobId: 'SYNTHETIC-DEMO',
      programCode: 'CSCI-BS', programTitle: 'Computer Science-BS', runDate: new Date('2026-11-01T00:00:00Z'), requirements },
    plan: { id: id('plan'), courses: planCourses },
    totals: { required: 120, completed: 72, inProgress: 15, remaining: 33, gpa: 3.5 }
  };
}
function buildFixtures() { return require('./students').buildStudentFixtures(id, identities); }
function buildFixture(key = 'student') {
  const fixture = buildFixtures().find(f => f.key === key);
  if (!fixture) throw new Error('Unknown fictional student.');
  return fixture;
}
function passwordKey(identity) { return identity.id === identities.student2.id ? 'STUDENT2' : identity.role; }
module.exports = { id, identities, buildFixture, buildFixtures, buildLegacyFixture, passwordKey };
