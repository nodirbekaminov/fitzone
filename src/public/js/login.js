document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    const password = document.getElementById(button.getAttribute('aria-controls'));
    const icon = button.querySelector('i');
    if (!password) return;

    button.addEventListener('click', () => {
      const visible = password.type === 'password';
      password.type = visible ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} password`);
      if (icon) icon.className = `fas ${visible ? 'fa-eye-slash' : 'fa-eye'}`;
    });
  });
});
