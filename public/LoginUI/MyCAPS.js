
const $ = id => document.getElementById(id);
let editingCourseId = null;
let plannedCatalog = {};

const termOrder = {
  Winter: 0,
  Spring: 1,
  Summer: 2,
  Fall: 3
};

function makeElement(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function apiRequest(url, options = {}) {
  const demoResult = await window.demoPlanner.request(url, options);
  if (demoResult) return demoResult;
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...options
  });

  if (response.status === 401) {
    window.location.replace("/LoginUI/Main.html");
    throw new Error("Please log in again.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function cancelEditing() {
  editingCourseId = null;

  $("planForm").reset();
  $("saveButton").textContent = "Add to My Plan";
  $("cancelEditButton").hidden = true;
  $("message").textContent = "";
}

function startEditing(course) {
  editingCourseId = course.id;

  $("courseCode").value = course.courseCode;
  $("courseTitle").value = course.courseTitle || "";
  $("term").value = course.term;
  $("year").value = course.year;
  $("notes").value = course.notes || "";

  $("saveButton").textContent = "Save Changes";
  $("cancelEditButton").hidden = false;

  $("message").textContent =
    `Editing ${course.courseCode}`;

  $("planForm").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  $("courseCode").focus({
    preventScroll: true
  });
}

function renderPlan(courses) {
  const container = $("plannedCourses");
  container.replaceChildren();

  $("courseCount").textContent =
    `${courses.length} planned course(s)`;

  if (!courses.length) {
    container.appendChild(makeElement(
      "p",
      "No courses planned yet.",
      "muted"
    ));
    return;
  }

  const sorted = [...courses].sort((a, b) =>
    a.year - b.year ||
    (termOrder[a.term] ?? 9) -
    (termOrder[b.term] ?? 9) ||
    a.courseCode.localeCompare(b.courseCode)
  );

  const semesters = new Map();

  for (const course of sorted) {
    const semester = `${course.term} ${course.year}`;

    if (!semesters.has(semester)) {
      semesters.set(semester, []);
    }

    semesters.get(semester).push(course);
  }

  for (const [semester, items] of semesters) {
    const card = makeElement("div", "", "term-card"); card.dataset.season=items[0].term;
    const credits=items.map(c=>plannedCatalog[c.courseCode.replace(/\s/g,'')]?.units);
    card.appendChild(makeElement("h3", semester + (credits.every(v=>typeof v==='number') ? " (" + credits.reduce((a,b)=>a+b,0) + " units)" : "")));

    for (const course of items) {
      const row = makeElement("div", "", "planned-course");

      row.appendChild(makeElement(
        "strong",
        course.courseCode +
          (course.courseTitle
            ? ": " + course.courseTitle
            : "")
      ));


const units=plannedCatalog[course.courseCode.replace(/\s/g,'')]?.units;
if(units)row.appendChild(makeElement('span',units+' '+(units===1?'unit':'units'),'course-units'));
if (course.notes) {
  row.appendChild(makeElement(
    "p",
    course.notes,
    "muted"
  ));
}
const editButton = document.createElement("button");

editButton.type = "button";
editButton.className = "edit-course";
setActionIcon(editButton, "Edit", course.courseCode);

editButton.addEventListener("click", () => {
  startEditing(course);
});

row.appendChild(editButton);
const removeButton = document.createElement("button");
removeButton.type = "button";
removeButton.className = "remove-course";
setActionIcon(removeButton, "Remove", course.courseCode);

removeButton.addEventListener("click", async () => {
  const confirmed = confirm(
    `Remove ${course.courseCode} from ` +
    `${course.term} ${course.year}?`
  );

  if (!confirmed) return;

  removeButton.disabled = true;

  try {
    await apiRequest(
      `/api/mycaps/courses/${encodeURIComponent(course.id)}`,
      { method: "DELETE" }
    );

    await loadPlan();

    $("message").textContent =
      "Course removed. Run What-If Audit to see the changes.";

  } catch (error) {
    $("message").textContent = error.message;
    removeButton.disabled = false;
  }
});

row.appendChild(removeButton);
card.appendChild(row);

    }

    container.appendChild(card);
  }
}

async function loadPlan() {
  const data = await apiRequest("/api/mycaps");

  const courses = Array.isArray(data.plan?.courses)
    ? data.plan.courses
    : [];

  renderPlan(courses);
  const preview = $('previewResult');
  if (preview) preview.textContent = '';
}

$("planForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("saveButton");
  button.disabled = true;
  $("message").textContent = "Saving course...";

  try {
    const course = {
      courseCode: $("courseCode").value.trim(),
      courseTitle: $("courseTitle").value.trim(),
      term: $("term").value,
      year: Number($("year").value),
      notes: $("notes").value.trim()
    };


const isEditing = editingCourseId !== null;

const url = isEditing
  ? `/api/mycaps/courses/${encodeURIComponent(editingCourseId)}`
  : "/api/mycaps/courses";

await apiRequest(url, {
  method: isEditing ? "PUT" : "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify(course)
});

cancelEditing();
await loadPlan();

$("message").textContent = isEditing
  ? "Course updated. Run What-If Audit to see the changes."
  : "Course added. Run What-If Audit to see the changes.";


  } catch (error) {
    console.error(error);
    $("message").textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
$("cancelEditButton").addEventListener(
  "click",
  cancelEditing
);

function prefillPlannedCourse() {
  const params = new URLSearchParams(
    window.location.search
  );

  const courseCode = params.get("courseCode");

  if (!courseCode) return;

  const normalized = courseCode
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");

  if (!/^[A-Z]{2,5}\s*\d{4}[A-Z]?$/.test(normalized)) {
    return;
  }

  $("courseCode").value = normalized;

  $("message").textContent =
    "Course code added from your degree audit. " +
    "Choose a semester and review the course before saving. " +
    "Eligibility has not been verified.";
}

prefillPlannedCourse();

window.pawsAccountSession.then(account => {
  if (!account?.demo) return;
  loadSuggestedPlan().catch(error => { $('suggestedSummary').textContent=error.message; });
  $('demoPreview').hidden = false;
  $('previewPlan').addEventListener('click', async () => {
    try {
      const { plan } = await apiRequest('/api/mycaps');
      const { audit } = await apiRequest('/api/mycaps/preview', {method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({includePlanned:true,plans:plan.courses})});
      const m = audit.metrics;
      $('previewResult').textContent = `Completed Units: ${m.earnedUnits} units · Enrolled: ${m.inProgressUnits} · Planned: ${m.plannedUnits} · Projected Total Units: ${m.projectedUnits} · Units Remaining After Your Plan: ${m.projectedRemainingUnits}. Overall GPA: ${m.overallGpa.value?.toFixed(3) ?? 'Unavailable'}.`;
      for (const assessment of audit.planAssessments) {
        const line = document.createElement('p');
        line.textContent = `${assessment.courseCode}: ${shortCondition(assessment.eligibility)}`;
        $('previewResult').appendChild(line);
      }
    } catch(error) { $('previewResult').textContent = error.message; }
  });
  const reset = $('resetDemoPlan'); reset.hidden = false;
  reset.addEventListener('click', async () => {
    if (!confirm('Remove all courses from your plan?')) return;
    try { await window.demoPlanner.reset(); cancelEditing(); await loadPlan(); $('message').textContent = 'Your plan is empty.'; }
    catch (error) { $('message').textContent = error.message; }
  });
});

loadPlan().catch(error => {
  console.error(error);
  $("courseCount").textContent =
    "Unable to load academic plan.";
});

function shortCondition(check) {
  if(check.eligibility==='satisfied')return 'Prerequisites met';
  const pending=check.requirements.filter(r=>check.operator==='any'&&check.eligibility==='pending'?r.eligibility==='pending':!r.satisfied).map(r=>r.courseCode==='Senior standing'?'90 units before this semester':r.courseCode+(r.kind==='corequisite'?' (corequisite)':r.minimumGrade?` (${r.minimumGrade} or better)`:''));
  return check.eligibility==='unverified'?'Prerequisites need confirmation':
    `${check.eligibility==='pending'?'Complete':'Needs'} ${pending.join(', ')||'prerequisite review'}`;
}
let suggestion;
function allSuggested() { return suggestion.semesters.flatMap(s=>s.courses); }
async function addSuggested(courses) {
  const {added}=await window.demoPlanner.addCourses(courses);
  await loadPlan();
  $('suggestionMessage').textContent=added?`${added} course${added===1?'':'s'} added to MyCAPS.`:'These courses are already in your plan.';
}
async function loadSuggestedPlan() {
  $('suggestedPlan').hidden=false;
  const data=await apiRequest('/api/mycaps/suggested-plan');suggestion=data.suggestion;plannedCatalog=data.catalog||{};await loadPlan();
  for(const course of allSuggested())course.choices=[{courseCode:course.courseCode,courseTitle:course.courseTitle,units:course.units,condition:course.condition},...course.alternatives];
  renderSuggested();
  $('addSuggestedPlan').disabled=allSuggested().length===0;
  $('addSuggestedPlan').addEventListener('click',()=>addSuggested(allSuggested()).catch(e=>{$('suggestionMessage').textContent=e.message;}));
}
function renderSuggested() {
  $('suggestedSummary').textContent=suggestion.complete?
    `Estimated completion: ${suggestion.estimatedCompletionTerm} · ${suggestion.metrics.projectedUnits} projected units.`:
    `${suggestion.metrics.projectedUnits} Projected Total Units. Review Still Needed below.`;
  const enrolled=$('suggestedEnrolled');enrolled.replaceChildren();
  enrolled.appendChild(makeElement('h3',`Currently enrolled · ${{1:'Winter',2:'Spring',3:'Summer',4:'Fall'}[suggestion.currentTerm.slice(-1)]} ${suggestion.currentTerm.slice(0,4)} · ${suggestion.enrolled.reduce((n,c)=>n+c.credits,0)} units`));
  const enrolledList=makeElement('p',suggestion.enrolled.map(c=>`${c.courseCode}: ${c.courseTitle} (${c.credits} units)`).join(' · '));enrolled.appendChild(enrolledList);
  const container=$('suggestedSemesters');container.replaceChildren();
  for(const semester of suggestion.semesters) {
    const section=document.createElement('section');section.className='suggested-semester';section.dataset.season=semester.term;
    section.appendChild(makeElement('h3',`${semester.term} ${semester.year} (${semester.courses.reduce((n,c)=>n+c.units,0)} units)`));
    const wrap=document.createElement('div');wrap.className='table-wrap';
    const table=document.createElement('table'),head=document.createElement('thead'),header=document.createElement('tr');
    for(const text of ['Course','Units','Prerequisites','']) {const th=makeElement('th',text);th.scope='col';header.appendChild(th);}
    head.appendChild(header);table.appendChild(head);const body=document.createElement('tbody');
    for(const course of semester.courses) {
      const row=document.createElement('tr'),description=document.createElement('td');
      description.appendChild(makeElement('span',`${course.courseCode}: ${course.courseTitle}`));
      if(course.alternatives.length) {
        const select=document.createElement('select');select.setAttribute('aria-label',`Alternative for ${course.courseCode}`);
        const choices=course.choices;
        for(const option of choices){const el=document.createElement('option');el.value=option.courseCode;el.textContent=`${option.courseCode}: ${option.courseTitle} (${option.units} units)`;select.appendChild(el);}
        select.value=course.courseCode;
        select.addEventListener('change',async()=>{
          const next=choices.find(c=>c.courseCode===select.value);
          if(allSuggested().some(c=>c!==course&&c.courseCode===next.courseCode)){select.value=course.courseCode;$('suggestionMessage').textContent='That course is already suggested in another semester.';return;}
          Object.assign(course,{courseCode:next.courseCode,courseTitle:next.courseTitle,units:next.units,condition:next.condition});
          try {
            const {audit}=await apiRequest('/api/mycaps/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({includePlanned:true,plans:allSuggested()})});
            suggestion.metrics=audit.metrics;suggestion.complete=audit.eligibility.projectedEligible;
            suggestion.blockers=audit.requirements.filter(r=>!r.projectedMet).map(r=>({title:r.title,remaining:r.projectedRemaining,measure:r.measure,options:[],reason:'Review the course selection and prerequisites.'}));
            renderSuggested();
          }catch(error){$('suggestionMessage').textContent=error.message;}
        });description.appendChild(select);
      }
      row.append(description,makeElement('td',String(course.units)),makeElement('td',course.condition));
      const actions=document.createElement('td'),add=makeElement('button','Add course');add.type='button';add.setAttribute('aria-label',`Add ${course.courseCode}`);
      add.addEventListener('click',()=>addSuggested([course]).catch(e=>{$('suggestionMessage').textContent=e.message;}));actions.appendChild(add);row.appendChild(actions);body.appendChild(row);
    }
    table.appendChild(body);wrap.appendChild(table);section.appendChild(wrap);
    const add=makeElement('button','Add semester');add.type='button';add.setAttribute('aria-label',`Add ${semester.term} ${semester.year} semester`);
    add.addEventListener('click',()=>addSuggested(semester.courses).catch(e=>{$('suggestionMessage').textContent=e.message;}));section.appendChild(add);container.appendChild(section);
  }
  $('suggestedBlockers').hidden=suggestion.blockers.length===0;
  const remaining=$('suggestedRemaining');remaining.replaceChildren();
  for(const blocker of suggestion.blockers) {
    remaining.appendChild(makeElement('p',`${blocker.title}${blocker.remaining?`: ${blocker.remaining} ${blocker.measure} needed`:''}. ${blocker.options.length?blocker.options.map(c=>`${c.courseCode}: ${c.condition}`).join('; '):blocker.reason}`));
  }
}

function setActionIcon(button,action,code) {
  button.classList.add('planner-icon');button.setAttribute('aria-label',action+' '+code);button.title=action+' '+code;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',action==='Edit'?'M4 16L16 4l4 4L8 20H4z M14 6l4 4':'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7');svg.append(path);button.append(svg);
}
