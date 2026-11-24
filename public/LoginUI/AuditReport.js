(() => {
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const labels={C:'Completed',I:'In Progress',P:'Planned',N:'Remaining',E:'Not Applicable'};
  const classes={C:'satisfied',I:'pending',P:'planned',N:'not-satisfied',E:'exempt'};
  const code=r=>r.expectedStatusCode||r.statusCode;
  function requirement(r) {
    const details=el('details',undefined,'requirement '+classes[code(r)]),summary=el('summary');
    summary.append(el('span',r.displayTitle||r.title),el('span',labels[code(r)]||'Review Needed','status '+classes[code(r)]));details.append(summary);
    for(const reason of r.reasons||[])details.append(el('p',reason));
    for(const c of r.courses||[]) {
      const planned=c.grade==='PL',enrolled=c.grade==='RG';
      const row=el('div',undefined,'course'+(planned?' planned-course-record':''));
      row.append(el('strong',c.courseCode+': '+c.courseTitle));
      row.append(el('p',`${c.credits} ${Number(c.credits)===1?'unit':'units'} · ${planned?'Planned':enrolled?'In Progress':c.grade}`,'muted'));
      details.append(row);
    }
    return details;
  }
  function render(audit) {
    const whatIf=audit.includePlanned,main=document.querySelector('main');main.classList.toggle('whatif-report',whatIf);
    main.querySelector('h1').textContent=whatIf?'What-If Degree Audit':'My Degree Audit';
    const tools=main.querySelector('.portal-tools');
    const back=el('a',whatIf?'Adjust MyCAPS Plan':'Plan Remaining Courses');back.href=whatIf?'MyCAPS.html':'RemainingRequirements.html';tools.append(back);
    if(whatIf) {
      const note=el('p','This audit shows your expected academic progress if you successfully complete your enrolled and planned courses.','whatif-explanation');
      tools.after(note);
    }
    document.getElementById('programTitle').textContent=audit.programTitle;
    document.getElementById('programTitle').parentElement.classList.add('report-header');
    const seasons={1:'Winter',2:'Spring',3:'Summer',4:'Fall'};
    document.getElementById('auditDate').textContent=`As of ${seasons[audit.scenarioTerm.slice(-1)]} ${audit.scenarioTerm.slice(0,4)}`;
    const requirements=audit.requirements.filter(r=>r.academic&&r.statusCode!=='E');
    document.getElementById('requirementCount').textContent=`${requirements.length} applicable requirements`;
    const legend=document.querySelector('.portal-legend');legend.replaceChildren();
    for(const c of whatIf?['C','I','P','N']:['C','I','N'])legend.append(el('span',labels[c],'status '+classes[c]));
    const counts={C:0,I:0,P:0,N:0};for(const r of requirements)counts[code(r)]=(counts[code(r)]||0)+1;
    for(const [id,c] of [['satisfiedCount','C'],['pendingCount','I'],['notSatisfiedCount','N']])document.getElementById(id).textContent=counts[c];
    document.getElementById('notSatisfiedCount').previousElementSibling.textContent='Remaining';
    document.getElementById('unverifiedCount').parentElement.hidden=true;
    document.getElementById('exemptCount').textContent='0';document.getElementById('exemptCount').parentElement.hidden=true;
    if(whatIf) {const stat=el('div',undefined,'summary-stat');stat.append(el('span','Planned'),el('strong',String(counts.P)));stat.lastChild.id='plannedCount';document.querySelector('.summary-grid').append(stat);}
    document.getElementById('summaryNote').textContent=whatIf?
      audit.eligibility.projectedEligible?'Your plan covers all academic requirements.':'Your plan still needs the following requirements.':
      'Review remaining requirements, then use MyCAPS to plan your next courses.';
    const summary=document.getElementById('summaryNote');
    if(whatIf&&!audit.eligibility.projectedEligible) {
      const list=el('ul');
      for(const r of audit.stillNeeded)list.append(el('li',`${r.title}${r.remaining?`: ${r.remaining} ${r.measure==='courses'?(r.remaining===1?'course':'courses'):'units'} needed`:''}`));
      for(const c of audit.planAssessments.filter(c=>!['satisfied','pending'].includes(c.eligibility.eligibility)))list.append(el('li',`${c.courseCode}: ${c.eligibility.eligibility==='unverified'?'Confirm prerequisites':'Check semester and prerequisite order'}`));
      for(const warning of audit.warnings.filter(w=>w.includes('duplicate')))list.append(el('li',warning));
      summary.after(list);
    }
    const info=document.getElementById('academicDetails');info.dataset.loaded='true';info.open=true;
    info.querySelector('summary').textContent='GPA and Units';info.querySelector('.muted').hidden=true;
    renderAcademicDetails(audit.progress);
    const container=document.getElementById('requirements');container.replaceChildren();
    const groups=new Map();for(const r of requirements){const group=getRequirementGroup(r);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(r);}
    for(const [name,rows] of groups) {
      container.append(el('h3',name));
      const chart=el('div',undefined,'section-chart');chart.setAttribute('role','img');
      chart.setAttribute('aria-label',name+': '+['C','I','P','N'].map(c=>`${rows.filter(r=>code(r)===c).length} ${labels[c]}`).join(', '));
      for(const [c,cls] of [['C','chart-complete'],['I','chart-progress'],['P','chart-planned'],['N','chart-needed']]){
        const count=rows.filter(r=>code(r)===c).length;if(count){const segment=el('span',undefined,cls);segment.style.flexGrow=count;chart.append(segment);}
      }
      container.append(chart);for(const r of rows)container.append(requirement(r));
    }
    const exempt=audit.requirements.filter(r=>r.statusCode==='E');
    if(exempt.length){const section=el('details',undefined,'not-applicable');section.append(el('summary','Requirements Not Applicable to Your Major'));for(const r of exempt)section.append(el('p',r.title));container.append(section);}
  }
  window.auditReport={render};
})();
