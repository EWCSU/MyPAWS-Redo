const seasons = { Winter:1,Spring:2,Summer:3,Fall:4 };
function termCode(term, year) {
  if (!Object.hasOwn(seasons,term) || !Number.isInteger(year) || year<2020 || year>2100) throw new Error('Invalid planning term.');
  return `${year}${seasons[term]}`;
}
function ordinal(code) {
  if (!/^\d{4}[1-4]$/.test(String(code))) throw new Error('Invalid academic term code.');
  return Number(code);
}
module.exports = { termCode, ordinal };
