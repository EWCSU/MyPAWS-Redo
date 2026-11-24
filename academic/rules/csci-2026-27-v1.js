const { lower, upper, ai } = require('../catalog');
module.exports = Object.freeze({ id:'csci-2026-27-demo-v1', programCode:'CSCI', catalogYear:'2026–2027',
  totalUnits:120, majorUnits:89, electiveUnits:12, lower:lower.map(c=>c[0]), upper:upper.map(c=>c[0]), ai,
  ge:['1A','1C','2','3A','3B','5A','5C','6','UD-2/5','UD-3'],
  institutions:['US-HISTORY','US-CONSTITUTION','CA-GOVERNMENT'],
  university:[['upper-major',27],['residency',30],['upper-residency',24],['major-residency',12],['ge-residency',9]]
});
