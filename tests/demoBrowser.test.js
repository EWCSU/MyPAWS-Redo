const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const { liveDemo } = require('./helpers/liveDemo');
const { identities } = require('../demo/fixture');
const { buildAcademicFixtures } = require('../demo/academic-fixtures');

test('three manual browser logins, minimal dashboards, own academic records, isolated plans and read-only admin', { timeout: 240000 }, async t => {
  const service = await liveDemo(t);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
  const browser = await chromium.launch({ headless: true,
    ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } :
      process.platform === 'win32' ? { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' } : { channel: 'chrome' }) });
  t.after(() => browser.close());
  const errors = [];
  const artifacts = path.resolve('dist/demo-smoke'); fs.mkdirSync(artifacts, { recursive: true });
  async function newPage() {
    const context = await browser.newContext();
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    return { context, page };
  }
  async function choose(page, key) {
    await page.goto(service.url + '/LoginUI/Main.html');
    await page.getByRole('button', { name: key === 'admin' ? 'Demo Admin' : key === 'student' ? 'Alex' : 'Jordan', exact: true }).click();
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), '');
    assert.equal(await page.getByLabel('Password', { exact: true }).inputValue(), '');
    assert.match(page.url(), /Main.html$/);
    return { email: await page.locator('#demoEmail').innerText(), password: await page.locator('#demoPassword').innerText() };
  }
  async function login(page, key) {
    let submissions = 0;
    const listen = req => { if (req.url().endsWith('/api/demo/login')) submissions++; };
    page.on('request', listen);
    const credentials = await choose(page, key);
    assert.equal(submissions, 0);
    await page.getByLabel('Email', { exact: true }).fill(credentials.email);
    await page.getByLabel('Password', { exact: true }).fill(credentials.password);
    assert.equal(submissions, 0);
    await page.getByRole('button', { name: 'Sign In', exact: true }).click();
    await page.getByRole('heading',{name:'Verify Your Identity',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Verification Code',{exact:true}).inputValue(),'');
    assert.equal((await page.request.get(service.url+'/api/auth/me')).status(),401);
    const verification=await page.locator('#demoVerificationCode').innerText();assert.match(verification,/^\d{6}$/);
    await page.screenshot({path:path.join(artifacts,key+'-verification.png'),fullPage:true});
    await page.getByLabel('Verification Code',{exact:true}).fill(verification);
    await page.getByRole('button',{name:'Verify & Continue',exact:true}).click();
    await page.waitForURL('**/' + (key === 'admin' ? 'AdminDashboard' : 'StudentDashboard') + '.html');
    assert.equal(submissions, 1); page.off('request', listen);
  }
  const first = await newPage();
  const wrong = await choose(first.page, 'student');
  await first.page.getByLabel('Email', { exact: true }).fill(wrong.email);
  await first.page.getByLabel('Password', { exact: true }).fill('wrong-demo-password');
  await first.page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await first.page.waitForFunction(() => document.getElementById('message').textContent.includes('Invalid demo credentials'));
  const second = await newPage();
  const visitors = [first, second], fixtures = buildAcademicFixtures();
  for (let index = 0; index < fixtures.length; index++) {
    const f = fixtures[index], { context, page } = visitors[index];
    await login(page, f.key);
    await page.locator('#studentName').filter({ hasText: f.student.name }).waitFor();
    await page.waitForFunction(value => document.getElementById('cumulativeGPA').textContent === value, f.metrics.overallGpa.value.toFixed(3));
    await page.locator('.dashboard-bar').waitFor();
    assert.equal(await page.locator('.dashboard-bar').count(), 1);
    assert.equal(await page.locator('#csusbGPA, #majorGPA, #auditList, #requiredUnits, #academicStanding').count(), 0);
    assert.match(await page.locator('.dashboard-note').last().innerText(), /not a graduation percentage/);
    const foreign = fixtures[1 - index];
    assert.equal((await context.request.get(service.url + '/api/student/audit-details?auditId=' + foreign.audit.id)).status(), 404);
    await page.screenshot({ path: path.join(artifacts, f.key + '-dashboard.png'), fullPage: true });
    for (const file of ['DegreeAudit.html', 'Coursework.html', 'RemainingRequirements.html', 'Settings.html']) {
      await page.goto(service.url + '/LoginUI/' + file);
      if (file === 'DegreeAudit.html') {
        await page.locator('#requirements details').first().waitFor();
        assert.equal(await page.locator('#academicDetails').getAttribute('open'), '');
        await page.waitForFunction(() => document.getElementById('academicDetailsValues').textContent.includes('CSUSB GPA'));
        assert.match(await page.locator('#academicDetailsValues').innerText(), /120/);
      }
      if (file === 'Coursework.html') await page.getByText('CSE 2010', { exact: false }).first().waitFor();
      if (file === 'RemainingRequirements.html') {
        const requirement = page.locator('details.requirement').first();
        await requirement.locator(':scope > summary').click();
        await requirement.locator('p').first().waitFor();
      }
      if (file === 'Settings.html') await page.locator('#largeText').waitFor();
    }
    await page.goto(service.url + '/LoginUI/MyCAPS.html');
    await page.waitForFunction(n => document.querySelectorAll('.planned-course').length === n, f.plan.courses.length);
  }
  const clone = await newPage(); await login(clone.page, 'student');
  await clone.page.goto(service.url + '/LoginUI/MyCAPS.html');
  await clone.page.waitForFunction(() => document.querySelectorAll('.planned-course').length === 0);
  for (let index = 0; index < visitors.length; index++) {
    const { context, page } = visitors[index], f = fixtures[index], code = index ? 'CSE 4310' : 'CSE 5010';
    await page.getByLabel('Course Code', { exact: true }).fill(code);
    await page.getByLabel('Course Title (optional)').fill('Fictional browser test');
    await page.getByLabel('Semester', { exact: true }).selectOption('Fall');
    await page.getByLabel('Year', { exact: true }).fill('2030');
    await page.getByRole('button', { name: 'Add to My Plan' }).click();
    const row = page.locator('.planned-course').filter({ hasText: code }); await row.waitFor();
    await page.reload(); await row.waitFor();
    assert.equal(await clone.page.locator('.planned-course').filter({ hasText: code }).count(), 0);
    assert.equal(await visitors[1-index].page.locator('.planned-course').filter({ hasText: code }).count(), 0);
    await row.getByRole('button', { name: /^Edit / }).click();
    await page.getByLabel('Semester', { exact: true }).selectOption('Spring');
    await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
    await page.waitForFunction(code => [...document.querySelectorAll('.term-card')].some(card => card.textContent.includes('Spring 2030') && card.textContent.includes(code)), code);
    page.once('dialog', d => d.accept()); await row.getByRole('button', { name: /^Remove / }).click();
    await row.waitFor({ state: 'detached' });
    await page.getByLabel('Course Code', { exact: true }).fill(code);
    await page.getByLabel('Semester', { exact: true }).selectOption(index ? 'Spring' : 'Fall');
    await page.getByLabel('Year', { exact: true }).fill('2027');
    await page.getByRole('button', { name: 'Add to My Plan' }).click();
    await row.waitFor();
    await page.getByRole('button', { name: 'Evaluate my plan', exact: true }).click();
    await page.waitForFunction(() => document.getElementById('previewResult').textContent.includes('Completed Units:'));
    assert.match(await page.locator('#previewResult').innerText(), index ? /Completed Units: 33.*Projected Total Units: 49/ : /Completed Units: 108.*Projected Total Units: 120/);
    if (index) assert.match(await page.locator('#previewResult').innerText(), /Complete MATH 2310/);
    await page.goto(service.url + '/LoginUI/RunDegreeAudit.html');
    await page.getByLabel('Include my planned courses').check();
    await page.getByRole('button', { name: 'Run Program', exact: true }).click();
    await page.waitForURL('**/DegreeAudit.html?**reevaluate=1**');
    await page.waitForFunction(() => document.getElementById('academicDetailsValues').textContent.includes('Completed Units'));
    const report = await page.locator('#academicDetailsValues').innerText();
    assert.match(report, index ? /Projected Total Units\s+49/ : /Projected Total Units\s+120/);
    assert.match(report, index ? /Completed Units\s+33/ : /Completed Units\s+108/);
    assert.match(report, new RegExp('Overall GPA\\s+' + f.metrics.overallGpa.value.toFixed(3).replace('.', '\\.')));
    assert.equal(await page.locator('#exemptCount').innerText(), '0');
    await page.screenshot({ path: path.join(artifacts, f.key + '-projected-audit.png'), fullPage: true });
    await page.screenshot({ path: path.join(artifacts, f.key + '-audit-top.png') });
    await page.goto(service.url + '/LoginUI/RunDegreeAudit.html');
    assert.equal(await page.getByLabel('Include my planned courses').isChecked(), false);
    await page.getByRole('button', { name: 'Run Program', exact: true }).click();
    await page.waitForURL('**/DegreeAudit.html?**includePlanned=0');
    await page.waitForFunction(value => document.getElementById('academicDetailsValues').innerText.includes('Projected Total Units\n' + value), index ? '46' : '117');

    await page.goto(service.url + '/LoginUI/MyCAPS.html');
    await row.waitFor();
    page.once('dialog', d => d.accept()); await row.getByRole('button', { name: /^Remove / }).click();
    await row.waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Evaluate my plan', exact: true }).click();
    await page.waitForFunction(value => document.getElementById('previewResult').textContent.includes(value), 'Projected Total Units: ' + (index ? 46 : 117));
    page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Reset my plan' }).click();
    await page.waitForFunction(n => document.querySelectorAll('.planned-course').length === n, 0);
    assert.equal((await context.request.post(service.url + '/api/mycaps/courses', { data: { courseCode: code, term: 'Fall', year: 2030 } })).status(), 403);
    assert.equal((await context.request.get(service.url + '/api/admin/accounts')).status(), 403);
    await page.getByRole('button', { name: 'Log out', exact: true }).click(); await page.waitForURL('**/Main.html');
    assert.equal((await context.request.get(service.url + '/api/auth/me')).status(), 401);
  }
  const admin = await newPage(); await login(admin.page, 'admin');
  await admin.page.locator('#accountsTableBody tr').first().waitFor();
  assert.equal(await admin.page.locator('#accountsTableBody tr').count(), 2);
  assert.match(await admin.page.locator('#demoAdminNotice').innerText(), /Read-only/);
  assert.equal(await admin.page.getByRole('button', { name: 'Unlock Account' }).count(), 0);
  for (const f of fixtures) assert.equal((await admin.context.request.post(service.url + '/api/admin/accounts/' + f.student.userId + '/unlock')).status(), 403);
  assert.equal((await admin.context.request.get(service.url + '/api/student/me')).status(), 403);
  await admin.page.screenshot({ path: path.join(artifacts, 'admin-dashboard.png'), fullPage: true });
  await admin.page.getByRole('button', { name: 'Log out', exact: true }).click(); await admin.page.waitForURL('**/Main.html');
  assert.equal((await admin.context.request.get(service.url + '/api/auth/me')).status(), 401);
  const cookie = (await clone.context.cookies()).find(item => item.name === 'token');
  if (service.secret) {
    const claims = jwt.decode(cookie.value);
    const expired = jwt.sign({ userId: claims.userId, sessionVersion: claims.sessionVersion, demo: true }, service.secret,
      { issuer: 'mypaws-demo', audience: 'mypaws-demo-browser', expiresIn: -1 });
    await clone.context.addCookies([{ ...cookie, value: expired }]);
  } else await clone.context.addCookies([{ name: 'token', value: 'expired-invalid-demo-session', url: service.url }]);
  await clone.page.goto(service.url + '/LoginUI/StudentDashboard.html'); await clone.page.waitForURL('**/Main.html');
  await first.page.setViewportSize({ width: 390, height: 844 });
  await first.page.getByRole('button', { name: 'Alex', exact: true }).waitFor();
  assert.ok(await first.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await first.page.screenshot({ path: path.join(artifacts, 'mobile-login.png'), fullPage: true });
  assert.deepEqual(errors, []);
});
