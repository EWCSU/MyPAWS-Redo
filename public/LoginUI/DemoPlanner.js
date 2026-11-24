(() => {
  const key = 'mypaws-demo-plan-v3';
  async function account() {
    const initial = await window.pawsAccountSession;
    if (!initial) throw new Error('Unable to verify your account. Please sign in again.');
    if (!initial.demo) return null;
    const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    if (response.status === 401) { location.replace('/LoginUI/Main.html'); throw new Error('Please log in again.'); }
    const current = await response.json();
    if (!response.ok || !current.demo || current.user.id !== initial.user.id || current.user.role !== 'STUDENT') {
      throw new Error('Demo student access only.');
    }
    return current.user;
  }
  function save(user, courses) {
    try { sessionStorage.setItem(key, JSON.stringify({ version: 1, userId: user.id, courses })); }
    catch { throw new Error('Browser session storage is unavailable. Your plan was not saved.'); }
  }
  async function read(user) {
    let stored;
    try { stored = JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch { stored = null; }
    if (stored?.version === 1 && stored.userId === user.id && Array.isArray(stored.courses)) return stored.courses;
    const response = await fetch('/api/mycaps', { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to load the starting demo plan.');
    const data = await response.json();
    const courses = data.plan.courses;
    save(user, courses);
    return courses;
  }
  function validate(data) {
    const courseCode = typeof data.courseCode === 'string' ? data.courseCode.trim().toUpperCase().replace(/\s+/g, ' ') : '';
    const term = ['Spring', 'Summer', 'Fall', 'Winter'].find(t => t.toLowerCase() === String(data.term).trim().toLowerCase());
    if (!courseCode || courseCode.length > 30 || !/^[A-Z0-9][A-Z0-9 -]*$/.test(courseCode) || !term ||
        !Number.isInteger(data.year) || data.year < 2020 || data.year > 2100 ||
        (data.courseTitle != null && (typeof data.courseTitle !== 'string' || data.courseTitle.length > 200)) ||
        (data.notes != null && (typeof data.notes !== 'string' || data.notes.length > 500))) throw new Error('Enter a valid course code, semester, year, title, and notes.');
    return { courseCode, term, year: data.year, courseTitle: data.courseTitle?.trim() || null, notes: data.notes?.trim() || null };
  }
  window.demoPlanner = {
    async addCourses(additions) {
      const user=await account();
      if(!user)throw new Error('Suggested planning is unavailable for this account.');
      if(!Array.isArray(additions)||additions.length>100)throw new Error('Too many planned courses.');
      const courses=await read(user),known=new Set(courses.map(c=>c.courseCode.replace(/\s/g,'')));
      const accepted=[];
      for(const input of additions) {
        const data=validate(input),code=data.courseCode.replace(/\s/g,'');
        if(known.has(code))continue;
        known.add(code);accepted.push({id:crypto.randomUUID(),...data});
      }
      if(courses.length+accepted.length>100)throw new Error('Keep your plan within 100 courses.');
      save(user,[...courses,...accepted]);
      return {added:accepted.length};
    },
    async request(url, options = {}) {
      if (!/^\/api\/mycaps(?:\/|$)/.test(url) || ['/api/mycaps/preview','/api/mycaps/suggested-plan'].includes(url)) return null;
      const user = await account();
      if (!user) return null;
      const courses = await read(user);
      const method = options.method || 'GET';
      if (method === 'GET' && ['/api/mycaps', '/api/mycaps/'].includes(url)) return { plan: { courses } };
      const id = decodeURIComponent(url.split('/')[4] || '');
      const index = courses.findIndex(course => course.id === id);
      if (method === 'DELETE') {
        if (index < 0) throw new Error('Planned course not found.');
        courses.splice(index, 1);
      } else if (['POST', 'PUT'].includes(method)) {
        const data = validate(JSON.parse(options.body));
        if (method === 'PUT' && index < 0) throw new Error('Planned course not found.');
        if (courses.some(c => c.id !== id && c.courseCode.replace(/\s/g,'') === data.courseCode.replace(/\s/g,''))) throw new Error('This course is already planned.');
        if (method === 'POST') courses.push({ id: crypto.randomUUID(), ...data });
        else courses[index] = { id, ...data };
      } else throw new Error('Unsupported demo planner action.');
      save(user, courses);
      return { message: 'Demo plan saved in this browser session.' };
    },
    async reset() {
      const user = await account();
      if (!user) return;
      sessionStorage.removeItem(key);
      await read(user);
    }
  };
})();
