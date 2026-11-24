(() => {
  const $ = id => document.getElementById(id);
  async function get(url) {
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if ([401, 403].includes(response.status)) { location.replace('/LoginUI/Main.html'); throw new Error('Please sign in again.'); }
    if (!response.ok) throw new Error('Some academic information is unavailable. Please reload or open your full audit.');
    return response.json();
  }
  get('/api/student/me').then(({ student }) => {
    $('studentName').textContent = student.name || 'Student';
    $('programTitle').textContent = student.programTitle || 'Degree program unavailable';
  }).catch(error => { $('message').textContent = error.message; });
  get('/api/student/academic-progress').then(({ progress }) => {
    $('cumulativeGPA').textContent = typeof progress.cumulativeGPA === 'number' ? progress.cumulativeGPA.toFixed(3) : 'Unavailable';
    $('gpaNote').textContent = progress.gpaExplanations?.cumulativeGPA || 'From your latest audit';
  }).catch(error => { $('cumulativeGPA').textContent = 'Unavailable'; $('message').textContent = error.message; });
  get('/api/student/audit-summary').then(({ audit }) => {
    const rows = (audit.requirements || []).filter(r=>r.statusCode!=='E');
    const statuses = [
      ['C', 'Completed', '#377b65'], ['I', 'In Progress', '#a66b12'],
      ['N', 'Remaining', '#ae3d46'], ['other', 'Needs verification', '#8292a6']
    ];
    const container = $('degreeProgressChart'); container.replaceChildren();
    if (!rows.length) { container.textContent = 'No requirement status records available.'; return; }
    const bar = document.createElement('div'); bar.className = 'dashboard-bar'; bar.setAttribute('aria-hidden', 'true');
    const legend = document.createElement('div'); legend.className = 'dashboard-legend';
    for (const [code, label, color] of statuses) {
      const count = rows.filter(row => code === 'other' ? !['C', 'I', 'N', 'E'].includes(row.statusCode) : row.statusCode === code).length;
      if (!count) continue;
      const segment = document.createElement('div'); segment.style.flex = String(count); segment.style.background = color;
      bar.appendChild(segment);
      const item = document.createElement('span'); const dot = document.createElement('i'); dot.style.background = color;
      dot.setAttribute('aria-hidden', 'true'); item.append(dot, document.createTextNode(`${count} ${label.toLowerCase()}`)); legend.appendChild(item);
    }
    container.append(bar, legend);
    const pending = rows.filter(row => row.statusCode === 'I').length;
    const missing = rows.filter(row => row.statusCode === 'N').length;
    $('nextSteps').textContent = missing
      ? 'Review the sections marked needs attention, then use MyCAPS to organize upcoming coursework. Finish any courses currently in progress.'
      : pending ? 'Finish your in-progress coursework and review your full audit with an advisor.'
      : 'Review your full audit with an advisor to confirm its requirements and any remaining conditions.';
    if (audit.metrics) {
      const m=audit.metrics;
      const outstanding=rows.filter(r=>r.statusCode!=='E'&&!r.projectedMet);
      const elective=outstanding.find(r=>r.id==='major:electives');
      const near=m.projectedRemainingUnits<=3 && elective && outstanding.every(r=>['major:electives','university:total'].includes(r.id));
      $('nextSteps').textContent=near
        ? `You’re approaching graduation. Complete your enrolled coursework and plan ${elective.projectedRemaining} more major elective units.`
        : 'Plan your next semester around your remaining requirements and prerequisite courses.';
    }
  }).catch(error => { $('degreeProgressChart').textContent = 'Requirement overview unavailable.'; $('message').textContent = error.message; });
})();
