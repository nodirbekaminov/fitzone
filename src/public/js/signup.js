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

  const input = document.querySelector('.member-image');
  const imagePreview = document.querySelector('.upload-img-frame');
  const fileName = document.querySelector('.upload-name');
  const form = document.querySelector('.signup-container form');
  const password = document.querySelector('.member-password');
  const confirmPassword = document.querySelector('.confirm-password');

  input?.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    if (fileName) fileName.value = file.name;
    if (imagePreview) imagePreview.src = URL.createObjectURL(file);
  });

  form?.addEventListener('submit', (event) => {
    if (password?.value !== confirmPassword?.value) {
      event.preventDefault();
      confirmPassword?.setCustomValidity('Passwords do not match.');
      confirmPassword?.reportValidity();
      confirmPassword?.focus();
      return;
    }
    confirmPassword?.setCustomValidity('');
  });

  confirmPassword?.addEventListener('input', () => confirmPassword.setCustomValidity(''));
});
