const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {liveDemo}=require('./helpers/liveDemo');
const {identities}=require('../demo/fixture');
const {suggestPlan}=require('../academic/suggest-plan');
const {transcripts}=require('../academic/transcripts');

test('student pages and suggested-plan interactions in Chrome', {timeout:180000},async t=>{
  const service=await liveDemo(t);
  const {chromium}=require('playwright-core');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  t.after(()=>browser.close());const errors=[];
  const artifacts=path.resolve('dist/student-refinement');fs.mkdirSync(artifacts,{recursive:true});
  for(const key of ['student','student2']) {
    const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(service.url+'/LoginUI/Main.html');
    await page.getByRole('button',{name:key==='student'?'Alex':'Jordan',exact:true}).click();
    await page.getByLabel('Email',{exact:true}).fill(await page.locator('#demoEmail').innerText());
    await page.getByLabel('Password',{exact:true}).fill(await page.locator('#demoPassword').innerText());
    await page.getByRole('button',{name:'Sign In',exact:true}).click();
    await page.getByRole('heading',{name:'Verify Your Identity',exact:true}).waitFor();
    assert.equal(await page.getByLabel('Verification Code',{exact:true}).inputValue(),'');
    await page.getByLabel('Verification Code',{exact:true}).fill(await page.locator('#demoVerificationCode').innerText());
    await page.getByRole('button',{name:'Verify & Continue',exact:true}).click();await page.waitForURL('**/StudentDashboard.html');
    await page.locator('.dashboard-bar').waitFor();
    assert.match(await page.locator('#nextSteps').innerText(),key==='student'?/approaching graduation.*3 more major elective/:/next semester/);
    await page.getByRole('link',{name:'View Suggested Graduation Plan'}).click();
    await page.locator('#suggestedSemesters tbody tr').first().waitFor();
    const suggestion=suggestPlan(transcripts[key]),total=suggestion.semesters.flatMap(s=>s.courses).length;
    assert.equal(await page.locator('.planned-course').count(),0);
    assert.match(await page.locator('#suggestedSummary').innerText(),key==='student'?/Fall 2027.*120 projected/:/Spring 2029.*120 projected/);
    if(key==='student') {
      const alternatives=page.getByLabel('Alternative for CSE 5010');
      const option=await alternatives.locator('option').filter({hasText:'(3 units)'}).nth(1).getAttribute('value');await alternatives.selectOption(option);
      await page.waitForFunction(code=>document.querySelector('#suggestedSemesters tbody tr').textContent.includes(code),option);
      await page.waitForTimeout(100);
    }
    const firstAdd=page.locator('#suggestedSemesters').getByRole('button',{name:/^Add CSE|^Add PHYS/}).first();
    await firstAdd.click();await page.waitForFunction(()=>document.querySelectorAll('.planned-course').length===1);
    const icon=page.locator('.planned-course .planner-icon').first();
    const target=await icon.boundingBox();assert.ok(target.width>=44&&target.height>=44);
    assert.equal(await icon.getAttribute('title'),await icon.getAttribute('aria-label'));
    await icon.focus();await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(()=>document.activeElement.matches('button')&&getComputedStyle(document.activeElement).outlineStyle!=='none'));

    await firstAdd.click();assert.equal(await page.locator('.planned-course').count(),1);
    const first=suggestion.semesters[0];
    await page.getByRole('button',{name:`Add ${first.term} ${first.year} semester`,exact:true}).click();
    await page.waitForFunction(n=>document.querySelectorAll('.planned-course').length===n,first.courses.length);
    await page.getByRole('button',{name:'Add entire plan to MyCAPS',exact:true}).click();
    await page.waitForFunction(n=>document.querySelectorAll('.planned-course').length===n,total);
    await page.getByRole('button',{name:'Add entire plan to MyCAPS',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('suggestionMessage').textContent.includes('already'));
    assert.equal(await page.locator('.planned-course').count(),total);
    await page.getByRole('button',{name:'Evaluate my plan',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('previewResult').textContent.includes('Completed Units:'));
    assert.match(await page.locator('#previewResult').innerText(),key==='student'?/Completed Units: 108.*Projected Total Units: 120/:/Completed Units: 33/);
    assert.equal((await (await context.request.get(service.url+'/api/mycaps')).json()).plan.courses.length,0);
    await page.getByRole('link',{name:'Run What-If Audit',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('summaryNote').textContent==='Your plan covers all academic requirements.');
    assert.equal(await page.locator('main.whatif-report').count(),1);
    assert.equal(await page.getByRole('heading',{name:'What-If Degree Audit',exact:true}).count(),1);
    assert.ok(Number(await page.locator('#plannedCount').innerText())>0);
    assert.ok(await page.locator('.chart-planned').count()>0);
    assert.equal(await page.locator('.not-applicable').getAttribute('open'),null);
    assert.equal(await page.locator('#exemptCount').isVisible(),false);
    assert.match(await page.locator('#academicDetailsValues').innerText(),/Projected Total Units\s+120/);
    await page.screenshot({path:path.join(artifacts,key+'-what-if.png'),fullPage:true});
    await page.goto(service.url+'/LoginUI/DegreeAudit.html');
    await page.waitForFunction(()=>document.getElementById('academicDetailsValues').textContent.includes('Completed Units'));
    assert.equal(await page.locator('main.whatif-report').count(),0);
    assert.match(await page.locator('#academicDetailsValues').innerText(),new RegExp('Projected Total Units\\s+'+(key==='student'?'117':'46')));
    await page.goto(service.url+'/LoginUI/MyCAPS.html');
    await page.waitForFunction(n=>document.querySelectorAll('.planned-course').length===n,total);

    const clone=await browser.newContext();await clone.addCookies(await context.cookies());const other=await clone.newPage();
    await other.goto(service.url+'/LoginUI/MyCAPS.html');await other.locator('#suggestedSemesters tbody tr').first().waitFor();
    assert.equal(await other.locator('.planned-course').count(),0);await clone.close();
    const row=page.locator('.planned-course').first();await row.getByRole('button',{name:/^Edit /}).click();
    await page.getByLabel('Year',{exact:true}).fill('2030');await page.getByRole('button',{name:'Save Changes',exact:true}).click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.term-card')].some(c=>c.textContent.includes('2030')));
    page.once('dialog',d=>d.accept());await page.locator('.planned-course').first().getByRole('button',{name:/^Remove /}).click();
    await page.waitForFunction(n=>document.querySelectorAll('.planned-course').length===n,total-1);
    await page.getByRole('link',{name:'Run What-If Audit',exact:true}).click();
    await page.waitForFunction(()=>document.getElementById('summaryNote').textContent==='Your plan still needs the following requirements.');
    await page.goto(service.url+'/LoginUI/MyCAPS.html');
    await page.waitForFunction(n=>document.querySelectorAll('.planned-course').length===n,total-1);

    page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reset my plan',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('.planned-course').length===0);
    for(const file of ['StudentDashboard','DegreeAudit','RunDegreeAudit','RemainingRequirements','Coursework','MyCAPS','Settings','Comments']) {
      await page.goto(service.url+'/LoginUI/'+file+'.html');
      await page.waitForLoadState('networkidle');
      assert.doesNotMatch(await page.locator('body').innerText(),/fictional|synthetic|canonical|ruleset|prototype|official PAWS|cross.verif|source rules|source patterns|temporary evaluation/i,file);
    }
    await page.goto(service.url+'/LoginUI/MyCAPS.html');await page.locator('#suggestedSemesters tbody tr').first().waitFor();
    await page.screenshot({path:path.join(artifacts,key+'-mycaps.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:path.join(artifacts,key+'-mobile.png'),fullPage:true});
    await page.getByRole('button',{name:'Log out',exact:true}).click();await page.waitForURL('**/Main.html');await context.close();
  }
  assert.deepEqual(errors,[]);
});
