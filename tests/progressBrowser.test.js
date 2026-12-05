const {test}=require('node:test');const assert=require('node:assert/strict');const path=require('node:path');const fs=require('node:fs');
const {harness}=require('./helpers/demoHttp');
const {liveDemo}=require('./helpers/liveDemo');
test('Chrome renders detailed charts for each student and preserves standard totals after planning',async t=>{
 const h=process.env.INTEGRATION_POSTGRES_ENV?await liveDemo(t):await harness(t,{publishCredentials:true});const {chromium}=require('playwright-core');
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});t.after(()=>browser.close());
 const errors=[];fs.mkdirSync('dist/progress-charts',{recursive:true});
 for(const [i,name] of ['Alex','Jordan'].entries()) {
  const ctx=await browser.newContext(),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(h.url+'/LoginUI/Main.html');await page.getByRole('button',{name,exact:true}).click();
  await page.getByLabel('Email',{exact:true}).fill(await page.locator('#demoEmail').innerText());await page.getByLabel('Password',{exact:true}).fill(await page.locator('#demoPassword').innerText());
  await page.getByRole('button',{name:'Sign In',exact:true}).click();await page.locator('#demoVerificationCode').waitFor();
  await page.getByLabel('Verification Code',{exact:true}).fill(await page.locator('#demoVerificationCode').innerText());await page.getByRole('button',{name:'Verify & Continue',exact:true}).click();await page.waitForURL('**/StudentDashboard.html');
  await page.getByText('Detailed progress charts',{exact:true}).click();const charts=page.locator('#progressCharts');await charts.getByRole('heading',{name:'Degree Progress at a Glance'}).waitFor();
  assert.ok(await charts.locator('svg').count()>=3);assert.match(await charts.innerText(),i?/3.424/:/3.583/);
  const before=await (await ctx.request.get(h.url+'/api/progress/overview')).json();
  await page.screenshot({path:path.resolve('dist/progress-charts/'+name+'.png'),fullPage:true});
  await page.goto(h.url+'/LoginUI/MyCAPS.html');await page.locator('#suggestedSemesters tbody tr').first().waitFor();await page.locator('#suggestedSemesters').getByRole('button',{name:/^Add CSE|^Add PHYS/}).first().click();
  await page.locator('.planned-course').first().waitFor();assert.deepEqual(await (await ctx.request.get(h.url+'/api/progress/overview')).json(),before);
  await page.goto(h.url+'/LoginUI/StudentDashboard.html');await page.getByText('Detailed progress charts',{exact:true}).click();await charts.getByRole('heading',{name:'Degree Progress at a Glance'}).waitFor();assert.match(await charts.innerText(),i?/3.424/:/3.583/);
  await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));await ctx.close();
 }
 assert.deepEqual(errors,[]);
});
