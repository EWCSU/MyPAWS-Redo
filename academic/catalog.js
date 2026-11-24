// Limited teaching catalog supplied by the project owner; not a university catalog.
const lower = [
  ['CSE 2010',4],['CSE 2020',4],['CSE 2130',3],['MATH 2210',4],['MATH 2220',4],
  ['MATH 2265',3],['MATH 2310',4],['MATH 2372',3],['PHYS 2500',4],['PHYS 2500L',1],['PHYS 2510',4],['PHYS 2510L',1]
];
const upper = [['CSE 3100',4],['CSE 4010',4],['CSE 4100',3],['CSE 4310',3],['CSE 4550',3],
  ['CSE 4600',3],['CSE 4880',3],['CSE 5000',3],['CSE 5250',3],['CSE 5700',3],['CSE 5720',3]];
const ai = ['CSE 5120','CSE 5140','CSE 5160'];
const electives = [['CSE 4200',3],['CSE 4560',4],['CSE 4610',3],['CSE 5010',3],['CSE 5100',3],['CSE 5150',3],['CSE 5200',3]];
const ge = [
  ['ENG 1070A',3,['1A']],['ENG 1060A',3,['1A']],['COMM 1006',3,['1C']],
  ['MUS 1800',3,['3A','G']],['ART 1200',3,['3A','G']],['COMM 1020',3,['3A','DI']],
  ['ENG 1210',3,['3B','DI','WI']],['PHIL 1011',3,['3B','WI']],
  ['HIST 1460',3,['4','DI','US-HISTORY','US-CONSTITUTION']],
  ['PSCI 2030',3,['4','US-CONSTITUTION','CA-GOVERNMENT']],['ES 1000',3,['6']],['ES 2200',3,['6','DI']],
  ['CAL 3300',3,['UD-3','DI','G']],['MUS 3670',3,['UD-3','WI']],
  ['SSCI 3000',3,['UD-4','DI','G']],['SSCI 3001',3,['UD-4','DI','G','WI']],['MATH 2320',4,[]]
];
const titles = {
  'CSE 2010':'Computer Science I','CSE 2020':'Computer Science II','CSE 2130':'Machine Organization',
  'CSE 3100':'Digital Logic','CSE 4010':'Contemporary Computer Architecture','CSE 4100':'Computer Networking and Security',
  'CSE 4310':'Algorithm Analysis','CSE 4550':'Software Engineering','CSE 4600':'Operating Systems',
  'CSE 4880':'Ethics Senior Seminar','CSE 5000':'Formal Languages and Automata Theory','CSE 5250':'Parallel Algorithms and Programming',
  'CSE 5700':'Compilers','CSE 5720':'Database Systems','CSE 5120':'Artificial Intelligence','CSE 5140':'Computational Intelligence',
  'CSE 5160':'Machine Learning','CSE 4200':'Computer Graphics','CSE 4560':'Embedded Systems','CSE 4610':'Advanced Operating Systems',
  'CSE 5010':'Theory of Computation','CSE 5100':'Advanced Computer Architecture','CSE 5150':'Automated Reasoning','CSE 5200':'Advanced Computer Graphics',
  'MATH 2210':'Calculus I','MATH 2220':'Calculus II','MATH 2265':'Statistics with Applications','MATH 2310':'Applied Linear Algebra',
  'MATH 2372':'Discrete Mathematics','PHYS 2500':'General Physics I','PHYS 2500L':'General Physics I Lab',
  'PHYS 2510':'General Physics II','PHYS 2510L':'General Physics II Lab','ENG 1070A':'English Communication',
  'ENG 1060A':'English Communication','COMM 1006':'Oral Communication','ENG 1210':'Humanities and Writing',
  'HIST 1460':'U.S. History and Constitution','PSCI 2030':'California Government','ES 1000':'Ethnic Studies',
  'SSCI 3000':'Upper-division Social Science','MATH 2320':'Additional Mathematics'
};
const catalog = Object.fromEntries([
  ...lower.map(([code,units])=>[code,{units,major:true,group:'lower',tags:[]}]),
  ...upper.map(([code,units])=>[code,{units,major:true,group:'upper',tags:[]}]),
  ...ai.map(code=>[code,{units:3,major:true,group:'ai',elective:true,tags:[]}]),
  ...electives.map(([code,units])=>[code,{units,major:true,group:'elective',elective:true,tags:[]}]),
  ...ge.map(([code,units,tags])=>[code,{units,major:false,group:'ge',tags}])
].map(([code, entry])=>[code,{...entry,code,title:titles[code]||code,upperDivision:Number(code.match(/\d{4}/)[0])>=3000}]));
for (const [code,tags] of Object.entries({'MATH 2210':['2'],'PHYS 2500':['5A'],'PHYS 2500L':['5C'],'CSE 4880':['UD-2/5','WI']})) catalog[code].tags = tags;
const normalizeCode = value => String(value || '').trim().toUpperCase().replace(/^([A-Z]+)\s*(\d)/,'$1 $2').replace(/\s+/g,' ');
// Planning metadata only; transcript titles/units and stored academic records
// remain unchanged. Seasons are roadmap guidance, not live class availability.
const planningTitles={
  'HIST 1460':'History of the United States: Pre-Colonization to Present',
  'PSCI 2030':'Government of the United States','ES 1000':'Introduction to Ethnic Studies',
  'ES 2200':'Women of Color Feminisms','CAL 3300':'Arts and Ideas in a Changing Global World',
  'MUS 3670':'Music in Video Games','SSCI 3000':'Global Issues and Perspectives',
  'SSCI 3001':'Global Issues and Perspectives','MATH 2320':'Multivariable Calculus'
};
for(const [code,title] of Object.entries(planningTitles))catalog[code].displayTitle=title;
for(const [code,terms] of Object.entries({
  'CSE 3100':['Spring'],'CSE 4310':['Spring'],'CSE 4010':['Fall'],
  'CSE 4550':['Fall'],'CSE 4600':['Fall'],'CSE 5000':['Spring'],
  'CSE 5120':['Spring'],'CSE 5140':['Spring'],'CSE 5160':['Spring'],
  'CSE 5700':['Fall'],'CSE 5720':['Fall'],'CSE 4880':['Spring'],'CSE 5250':['Spring']
}))catalog[code].terms=terms;
module.exports = { catalog, lower, upper, ai, electives, normalizeCode };
