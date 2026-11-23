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
    section.querySelectorAll('[data-demo-role]').forEach(button => {
      button.addEventListener('click', () => {
        const account = accounts.find(item => item.role === button.dataset.demoRole);
        if (!account) return;
        window.pawsDemoSelection = account.role;
        email.value = account.email;
        email.readOnly = true;
        password.value = account.password || '';
        document.getElementById('loginForm').hidden = false;
        document.getElementById('codeForm').hidden = true;
        document.querySelector('.forgot-password-link').hidden = true;
        document.getElementById('message').textContent = '';
        section.querySelectorAll('[data-demo-role]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        document.getElementById('demoInstructions').textContent = account.password
          ? `${button.textContent} selected. Shared credentials are filled in; select Login.`
          : `${button.textContent} selected. Enter the shared password supplied by your instructor.`;
        normal.hidden = false;
        (account.password ? document.querySelector('#loginForm button[type=submit]') : password).focus();
      });
    });
    normal.addEventListener('click', () => {
      window.pawsDemoSelection = null;
      email.readOnly = false;
      email.value = ''; password.value = '';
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
