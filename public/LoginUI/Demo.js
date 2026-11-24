(() => {
  const section = document.getElementById('demoAccess');
  if (!section) return;
  fetch('/api/demo/config', { cache: 'no-store', credentials: 'same-origin' }).then(async response => {
    if (response.status === 404) return;
    if (!response.ok) throw new Error('Demo access is temporarily unavailable.');
    const { accounts } = await response.json();
    section.hidden = false;
    const email = document.getElementById('email');
    const password = document.getElementById('password');
    const normal = document.getElementById('normalLogin');
    const students = accounts.filter(account => account.role === 'STUDENT');
    function select(account) {
      window.pawsDemoSelection = account.email;
      email.value = ''; email.readOnly = false; password.value = '';
      document.getElementById('loginForm').hidden = false;
      document.getElementById('codeForm').hidden = true;
      document.querySelector('.forgot-password-link').hidden = true;
      document.getElementById('message').textContent = '';
      document.getElementById('demoCredentials').hidden = false;
      document.getElementById('demoEmail').textContent = account.email;
      document.getElementById('demoPassword').textContent = account.password || 'Ask your instructor for the shared password';
      document.getElementById('demoInstructions').textContent = `${account.label} selected. Enter the displayed credentials to sign in.`;
      normal.hidden = false; email.focus();
    }
    section.querySelectorAll('[data-demo-role]').forEach(button => {
      button.addEventListener('click', () => {
        const student = button.dataset.demoRole === 'STUDENT';
        const account = student ? students[Number(button.dataset.demoIndex)] : accounts.find(item => item.role === 'ADMIN');
        if (!account) return;
        section.querySelectorAll('[data-demo-role]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        select(account);
      });
    });
    normal.addEventListener('click', () => {
      window.pawsDemoSelection = null;
      email.readOnly = false;
      email.value = ''; password.value = '';
      document.getElementById('demoCredentials').hidden = true;
      document.querySelector('.forgot-password-link').hidden = false;
      section.querySelectorAll('[data-demo-role]').forEach(button => button.setAttribute('aria-pressed', 'false'));
      document.getElementById('demoInstructions').textContent = 'Regular accounts still require email verification.';
      normal.hidden = true; email.focus();
    });
  }).catch(error => {
    section.hidden = false;
    document.getElementById('demoInstructions').textContent = error.message;
    section.querySelectorAll('button').forEach(button => { button.disabled = true; });
  });
})();
