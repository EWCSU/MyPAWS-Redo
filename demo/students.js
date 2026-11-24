// Independent fictional ledgers, not copied/anonymized student exports.
// Major titles/credits modeled on the public CSUSB CS-BS catalog; GE buckets
// and planning are illustrative. No catalog equivalency/approval is asserted.
const lower = [
  ['CSE 2010', 'Computer Science I', 4, 0], ['MATH 2372', 'Discrete Mathematics', 3, 0],
  ['MATH 2210', 'Calculus I', 4, 0], ['CSE 2020', 'Computer Science II', 4, 1],
  ['MATH 2220', 'Calculus II', 4, 1], ['PHYS 2500', 'General Physics I', 4, 1],
  ['PHYS 2500L', 'General Physics I Lab', 1, 1], ['CSE 2130', 'Machine Organization', 3, 2],
  ['MATH 2265', 'Statistics with Applications', 3, 2], ['MATH 2310', 'Applied Linear Algebra', 4, 2],
  ['PHYS 2510', 'General Physics II', 4, 2], ['PHYS 2510L', 'General Physics II Lab', 1, 2]
];
const upper = [
  ['CSE 3100', 'Digital Logic', 4, 2], ['CSE 4010', 'Contemporary Computer Architecture', 4, 3],
  ['CSE 4100', 'Computer Networking and Security', 3, 3], ['CSE 4310', 'Algorithm Analysis', 3, 3],
  ['CSE 4550', 'Software Engineering', 3, 6], ['CSE 4600', 'Operating Systems', 3, 4],
  ['CSE 4880', 'Ethics Senior Seminar', 3, 6], ['CSE 5000', 'Formal Languages and Automata Theory', 3, 4],
  ['CSE 5120', 'Introduction to Artificial Intelligence', 3, 5], ['CSE 5250', 'Parallel Algorithms and Programming', 3, 5],
  ['CSE 5700', 'Compilers', 3, 6], ['CSE 5720', 'Database Systems', 3, 7]
];
// Illustrative elective subjects; applicability and offerings need advising.
const electives = [
  ['CSE 4050', 'Web Application Development', 3, 3], ['CSE 4200', 'Computer Graphics', 3, 4],
  ['CSE 4400', 'Game Design', 3, 5], ['CSE 4500', 'Platform Computing', 3, 5]
];
const general = [
  ['ENG 1100', 'Written Communication', 3, 0], ['COMM 1000', 'Oral Communication', 3, 0],
  ['ART 1200', 'Arts Appreciation', 3, 1], ['HUM 1100', 'Humanities', 3, 1],
  ['HIST 2000', 'United States History', 3, 0], ['PSCI 2030', 'Government', 3, 1],
  ['ES 1000', 'Ethnic Studies', 3, 2], ['HUM 3000', 'Upper-division Humanities', 3, 3],
  ['ANTH 3000', 'Global Perspectives', 3, 4]
];
const points = { A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2 };
// Authored study schedules, not a course-selection/recommendation engine.
const nearTerms = [
  ['20232', ['CSE 1250']],
  ['20234', ['ENG 1100', 'MATH 2372', 'MATH 2210', 'CSE 2010', 'KINE 1000']],
  ['20242', ['COMM 1000', 'MATH 2220', 'PHYS 2500', 'PHYS 2500L', 'ART 1200', 'CSE 2020']],
  ['20244', ['CSE 2130', 'MATH 2310', 'PHYS 2510', 'PHYS 2510L', 'CSE 4050', 'CSE 4400']],
  ['20252', ['CSE 3100', 'MATH 2265', 'CSE 4100', 'HUM 1100', 'HIST 2000', 'CSE 4200']],
  ['20254', ['CSE 4010', 'CSE 4310', 'CSE 4600', 'CSE 5000', 'PSCI 2030', 'ES 1000']],
  ['20262', ['CSE 5120', 'CSE 5250', 'CSE 4500', 'HUM 3000', 'ANTH 3000']]
];
const earlyPlan = [
  ['Spring', 2027, ['CSE 2130', 'MATH 2310', 'PHYS 2510', 'PHYS 2510L', 'ES 1000']],
  ['Fall', 2027, ['MATH 2265', 'CSE 3100', 'CSE 4100', 'CSE 4050', 'HUM 3000']],
  ['Spring', 2028, ['CSE 4010', 'CSE 4310', 'CSE 4600', 'ANTH 3000']],
  ['Fall', 2028, ['CSE 4550', 'CSE 5000', 'CSE 5120', 'CSE 4200', 'CSE 4400']],
  ['Spring', 2029, ['CSE 4880', 'CSE 5250', 'CSE 5700', 'CSE 5720', 'CSE 4500']]
];

function buildStudentFixtures(id, identities) {
  return ['student', 'student2'].map(key => {
    const near = key === 'student';
    const tag = near ? '' : 'student2:';
    const stable = value => id(tag + value);
    const groups = [
      ...general.map((row, index) => [`DEMO-GE-${index + 1}`, `General education: ${row[1]}`, 'GE', [row]]),
      ['CSCILDSEM', 'Lower-division foundations', 'MAJOR', lower.slice(0, 3)],
      ['DEMO-LD-PROGRAMMING', 'Programming and calculus sequence', 'MAJOR', lower.slice(3, 5)],
      ['DEMO-LD-SCIENCE', 'First physics lecture and laboratory', 'MAJOR', lower.slice(5, 7)],
      ['DEMO-LD-SUPPORT', 'Remaining lower-division major coursework', 'MAJOR', lower.slice(7)],
      ...Array.from({ length: 4 }, (_, index) => [`DEMO-CS-CORE-${index + 1}`, ['Computer systems', 'Software and algorithms', 'Theory and intelligent systems', 'Senior coursework'][index], 'MAJOR', upper.slice(index * 3, index * 3 + 3)]),
      ['CSCIELECT', 'Computer Science electives', 'MAJOR', electives],
      ['DEMO-FREE', 'Additional coursework', 'ELECTIVES', [
        ['CSE 1250', 'Introduction to Programming', 3, -1], ['KINE 1000', 'Physical Activity (illustrative)', 1, 0]
      ]]
    ];
    let gradedIndex = 0;
    function status(row) {
      if (near) return ['CSE 4550', 'CSE 4880', 'CSE 5700'].includes(row[0]) ? 'I' : row[0] === 'CSE 5720' ? 'N' : 'C';
      if (['CSE 2020', 'MATH 2220', 'PHYS 2500', 'PHYS 2500L'].includes(row[0])) return 'I';
      return (general.slice(0, 6).some(r => r[0] === row[0]) ||
        ['CSE 2010', 'MATH 2372', 'MATH 2210', 'CSE 1250', 'KINE 1000'].includes(row[0])) ? 'C' : 'N';
    }
    function term(row) {
      if (status(row) === 'I') return '20264';
      if (row[3] < 0) return near ? '20232' : '20252';
      if (near) return nearTerms.find(([, codes]) => codes.includes(row[0]))[0];
      return ['COMM 1000', 'ART 1200', 'HUM 1100', 'PSCI 2030'].includes(row[0]) ? '20262' : '20254';
    }
    const requirements = groups.map(([name, title, category, rows], index) => {
      const subrequirements = rows.map((row, subIndex) => {
        const [code, courseTitle, credits, stage] = row;
        const state = status(row);
        const grade = state === 'C' ? (near ? ['A', 'B+', 'A-', 'B', 'A'] : ['B', 'C+', 'A-', 'B+', 'B-'])[gradedIndex++ % 5] : 'RG';
        return { id: stable(`v2:sub:${code}`), sourceStabx: String(subIndex + 1).padStart(3, '0'),
          sourceSubreqId: `DEMO-V2:${key}:${code}`, title: courseTitle, satisfiedCode: state,
          sourceData: { STITLE: courseTitle, REQHRS: String(credits), GOTHRS: state === 'N' ? '0' : String(credits),
            NEEDHRS: state === 'N' ? String(credits) : '0', NEEDCT: state === 'N' ? '1' : '0' },
          courses: state === 'N' ? [] : [{ id: stable(`v2:course:${code}`), sourceIntSeqNo: '1',
            courseCode: code, courseTitle, credits: String(credits), grade, termCode: term(row), inProgressCode: state === 'I' ? 'I' : null }],
          allowableCourseRules: state === 'N' ? [{ id: stable(`v2:rule:${code}`), sourceIntSeqNo: '1',
            coursePattern: code, ruleType: 'A', sourceData: { COURSE: code, AR_TYPE: 'A' } }] : [],
          _planStage: stage };
      });
      const required = rows.reduce((n, row) => n + row[2], 0);
      const missing = subrequirements.reduce((n, sub) => n + Number(sub.sourceData.NEEDHRS), 0);
      return { id: stable(`v2:req:${name}`), sourceRtabx: String(index + 10).padStart(2, '0'), sourceName: name, title,
        satisfiedCode: missing ? 'N' : subrequirements.some(s => s.satisfiedCode === 'I') ? 'I' : 'C',
        sourceData: { CATEGORY: category, LABEL: title, REQHRS: String(required), GOTHRS: String(required - missing), NEEDHRS: String(missing) }, subrequirements };
    });
    const courses = requirements.flatMap(r => r.subrequirements.flatMap(s => s.courses));
    const graded = courses.filter(c => c.grade !== 'RG');
    const sum = list => list.reduce((n, c) => n + Number(c.credits), 0);
    function metrics(list) {
      const hours = sum(list);
      const quality = list.reduce((n, c) => n + Number(c.credits) * points[c.grade], 0);
      return { GOTGPA: String(quality / hours), GOTGPAHRS: String(hours), REQGPA: '2' };
    }
    const major = requirements.filter(r => r.sourceData.CATEGORY === 'MAJOR')
      .flatMap(r => r.subrequirements.flatMap(s => s.courses)).filter(c => c.grade !== 'RG');
    const totals = { required: 120, completed: sum(graded), inProgress: sum(courses.filter(c => c.grade === 'RG')),
      remaining: 120 - sum(courses), gpa: Number(metrics(graded).GOTGPA) };
    function summary(code, category, name, sourceData, state) {
      return { id: stable(`v2:summary:${code}`), sourceRtabx: code, sourceName: name, title: category,
        satisfiedCode: state, sourceData: { CATEGORY: category, ...sourceData }, subrequirements: [] };
    }
    requirements.unshift(
      summary('01', 'CUM UNITS & GPA', 'DEMO-UNITS', { REQHRS: '120', GOTHRS: String(sum(courses)), NEEDHRS: String(totals.remaining) }, 'N'),
      summary('02', 'CUM 2.0 GPA', 'DEMO-GPA', metrics(graded), 'C'),
      summary('03', 'CSUSB GPA', 'DEMO-CSUSB-GPA', metrics(graded), 'C'),
      summary('04', 'MAJOR', 'CSCI-AVE', metrics(major), 'C')
    );
    const remaining = requirements.flatMap(r => r.subrequirements).filter(s => s.satisfiedCode === 'N');
    const plan = remaining.map(s => {
      const code = s.allowableCourseRules[0].coursePattern;
      const schedule = near ? ['Spring', 2027] : earlyPlan.find(([, , codes]) => codes.includes(code));
      return { id: stable(`v2:planned:${s.id}`), courseCode: s.allowableCourseRules[0].coursePattern, courseTitle: s.title,
        term: schedule[0], year: schedule[1],
        notes: 'Fictional plan; verify prerequisites, offerings, and degree applicability with an advisor.' };
    });
    for (const req of requirements) for (const sub of req.subrequirements) delete sub._planStage;
    return { key, label: near ? 'Student 1 — Near Graduation' : 'Student 2 — Earlier in the Degree',
      version: 2,
      student: { id: stable('student-record'), studentNumber: near ? 'DEMO-CS-0001' : 'DEMO-CS-0002',
        name: near ? 'Alex Demo' : 'Jordan Demo', programCode: 'CSCI-BS', programTitle: 'Computer Science-BS', userId: identities[key].id },
      audit: { id: stable('audit'), sourceAuditSequence: `MYPAWS-DEMO-CS-V2-${near ? 'NEAR' : 'EARLY'}`,
        sourceJobId: 'SYNTHETIC-DEMO-V2', programCode: 'CSCI-BS', programTitle: 'Computer Science-BS',
        runDate: new Date('2026-11-01T00:00:00Z'), requirements },
      plan: { id: stable('plan'), courses: plan }, totals };
  });
}
module.exports = { buildStudentFixtures, points };
