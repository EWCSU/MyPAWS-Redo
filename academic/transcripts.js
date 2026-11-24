const { catalog } = require('./catalog');
function make(key, name, asOfTerm, terms) {
  return { key,name,programCode:'CSCI',asOfTerm,fictional:true,
    courses:terms.flatMap(([termCode,relativeTerm,grade,codes])=>codes.map(code=>({
      courseCode:code,courseTitle:catalog[code].title,credits:catalog[code].units,termCode,relativeTerm,grade,
      institution:'CSUSB',inProgressCode:grade==='RG'?'I':null
    }))) };
}
const transcripts = {
  student:make('student','Alex Demo','20272',[
    ['20234','Year 1 Fall','A',['CSE 2010','MATH 2210','MATH 2372','ENG 1070A']],
    ['20242','Year 1 Spring','B',['CSE 2020','MATH 2220','COMM 1006','MUS 1800']],
    ['20244','Year 2 Fall','A',['CSE 2130','MATH 2310','PHYS 2500','PHYS 2500L','ENG 1210']],
    ['20252','Year 2 Spring','B',['CSE 3100','CSE 4310','MATH 2265','PHYS 2510','PHYS 2510L','ES 1000']],
    ['20254','Year 3 Fall','A',['CSE 4010','CSE 4550','CSE 4600','HIST 1460','PSCI 2030']],
    ['20262','Year 3 Spring','A',['CSE 4100','CSE 5000','CSE 5160','CSE 4200','CAL 3300','SSCI 3000']],
    ['20264','Year 4 Fall','B',['CSE 5720','CSE 5100','CSE 4610','MATH 2320']],
    ['20272','Year 4 Spring — enrolled','RG',['CSE 4880','CSE 5250','CSE 5700']]
  ]),
  student2:make('student2','Jordan Demo','20264',[
    ['20254','Year 1 Fall','B',['CSE 2010','MATH 2210','MATH 2372','ENG 1070A']],
    ['20262','Year 1 Spring','A',['CSE 2020','MATH 2220','COMM 1006','MUS 1800']],
    ['20263','Year 1 Summer','B',['PHYS 2500','PHYS 2500L']],
    ['20264','Year 2 Fall — enrolled','RG',['CSE 2130','MATH 2310','MATH 2265','ENG 1210']]
  ])
};
module.exports = { transcripts };
