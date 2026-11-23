const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const { liveDemo } = require('./helpers/liveDemo');

test('complete browser demo: both roles, academic pages, planner isolation/reset and restrictions', { timeout: 180000 }, async t => {
  const service = await liveDemo(t);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
  const browser = await chromium.launch({ headless: true,
    ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } :
      process.platform === 'win32' ? { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' } : { channel: 'chrome' }) });
  t.after(() => browser.close());
  const errors = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  async function login(target, role) {
    await target.goto(service.url + '/LoginUI/Main.html');
    await target.getByRole('button', { name: `${role} Demo`, exact: true }).click();
    await target.getByRole('button', { name: 'Login', exact: true }).click();
    await target.waitForURL(`**/${role === 'Admin' ? 'AdminDashboard' : 'StudentDashboard'}.html`);
  }
  await page.goto(service.url + '/LoginUI/Main.html');
  await page.getByRole('button', { name: 'Student Demo', exact: true }).click();
  await page.getByLabel('Password', { exact: true }).fill('wrong-demo-password');
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('message').textContent.includes('Invalid demo credentials'));
  await login(page, 'Student');
  await page.locator('#studentName').filter({ hasText: 'Demo Student' }).waitFor();
  await page.waitForFunction(() => document.getElementById('cumulativeGPA').textContent === '3.500');
  assert.match(await page.locator('.demo-notice').innerText(), /pending cross-verification/);
  for (const [file, locator] of [
    ['DegreeAudit.html', '#requirements details'], ['Coursework.html', 'main'],
    ['RemainingRequirements.html', 'main'], ['Settings.html', '#largeText']
  ]) {
    await page.goto(service.url + '/LoginUI/' + file);
    await page.locator(locator).first().waitFor();
    if (file === 'Coursework.html') await page.getByText('CSE 2010', { exact: false }).first().waitFor();
    if (file === 'RemainingRequirements.html') {
      await page.locator('details.requirement > summary').filter({ hasText: 'Computer Science electives' }).click();
      await page.getByText('Artificial intelligence', { exact: true }).click();
    }
  }
  await page.goto(service.url + '/LoginUI/MyCAPS.html');
  await page.waitForFunction(() => document.querySelectorAll('.planned-course').length === 11);
  const second = await browser.newContext();
  const other = await second.newPage();
  await login(other, 'Student');
  await other.goto(service.url + '/LoginUI/MyCAPS.html');
  await other.waitForFunction(() => document.querySelectorAll('.planned-course').length === 11);
  await page.getByLabel('Course Code', { exact: true }).fill('DEMO 1234');
  await page.getByLabel('Course Title (optional)').fill('Fictional browser test course');
  await page.getByLabel('Semester', { exact: true }).selectOption('Fall');
  await page.getByLabel('Year', { exact: true }).fill('2028');
  await page.getByRole('button', { name: 'Add to My Plan' }).click();
  const row = page.locator('.planned-course').filter({ hasText: 'DEMO 1234' });
  await row.waitFor();
  await page.reload(); await row.waitFor();
  assert.equal(await other.locator('.planned-course').filter({ hasText: 'DEMO 1234' }).count(), 0);
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Semester', { exact: true }).selectOption('Spring');
  await page.getByRole('button', { name: 'Save Changes', exact: true }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.term-card')].some(card => card.textContent.includes('Spring 2028') && card.textContent.includes('DEMO 1234')));
  page.once('dialog', dialog => dialog.accept());
  await row.getByRole('button', { name: 'Remove', exact: true }).click();
  await row.waitFor({ state: 'detached' });
  await page.locator('.planned-course').first().getByRole('button', { name: 'Remove', exact: true }).click({ trial: true });
  page.once('dialog', dialog => dialog.accept());
  await page.locator('.planned-course').first().getByRole('button', { name: 'Remove', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.planned-course').length === 10);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Reset demo plan' }).click();
  await page.waitForFunction(() => document.querySelectorAll('.planned-course').length === 11);
  const blocked = await context.request.post(service.url + '/api/mycaps/courses', { data: { courseCode: 'DEMO 9999', term: 'Fall', year: 2028 } });
  assert.equal(blocked.status(), 403);
  assert.equal((await context.request.get(service.url + '/api/admin/accounts')).status(), 403);
  const artifacts = path.resolve('dist/demo-smoke'); fs.mkdirSync(artifacts, { recursive: true });
  await page.screenshot({ path: path.join(artifacts, 'student-planner.png'), fullPage: true });
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.waitForURL('**/Main.html');
  assert.equal((await context.request.get(service.url + '/api/auth/me')).status(), 401);
  await login(page, 'Admin');
  await page.locator('#accountsTableBody tr').waitFor();
  assert.equal(await page.locator('#accountsTableBody tr').count(), 1);
  assert.match(await page.locator('#demoAdminNotice').innerText(), /Read-only/);
  assert.equal(await page.getByRole('button', { name: 'Unlock Account' }).count(), 0);
  const accounts = await (await context.request.get(service.url + '/api/admin/accounts')).json();
  assert.equal((await context.request.post(service.url + `/api/admin/accounts/${accounts.accounts[0].id}/unlock`)).status(), 403);
  await page.screenshot({ path: path.join(artifacts, 'admin-dashboard.png'), fullPage: true });
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.waitForURL('**/Main.html');
  assert.equal((await context.request.get(service.url + '/api/auth/me')).status(), 401);
  if (service.secret) {
    const cookie = (await second.cookies()).find(item => item.name === 'token');
    const claims = jwt.decode(cookie.value);
    const expired = jwt.sign({ userId: claims.userId, sessionVersion: claims.sessionVersion, demo: true }, service.secret,
      { issuer: 'mypaws-demo', audience: 'mypaws-demo-browser', expiresIn: -1 });
    await second.addCookies([{ ...cookie, value: expired }]);
  } else {
    // Public tests cannot forge tokens without a signing secret. A stale cookie
    // exercises browser rejection; cryptographic expiry is covered locally.
    await second.addCookies([{ name: 'token', value: 'expired-invalid-demo-session', url: service.url }]);
  }
  await other.goto(service.url + '/LoginUI/StudentDashboard.html');
  await other.waitForURL('**/Main.html');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Student Demo', exact: true }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.screenshot({ path: path.join(artifacts, 'mobile-login.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await second.close(); await context.close();
});
