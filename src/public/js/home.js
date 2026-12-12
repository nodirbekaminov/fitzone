console.log('FitZone Admin Dashboard frontend javascript file');

document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = themeToggle?.querySelector('i');

  const updateThemeToggle = () => {
    const isDark = document.documentElement.dataset.fzTheme !== 'light';
    if (!themeIcon) return;
    themeIcon.classList.toggle('fa-moon', isDark);
    themeIcon.classList.toggle('fa-sun', !isDark);
    const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('aria-pressed', String(!isDark));
    themeToggle.title = label;
  };

  updateThemeToggle();
  themeToggle?.addEventListener('click', () => {
    const nextTheme = document.documentElement.dataset.fzTheme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.fzTheme = nextTheme;
    try {
      localStorage.setItem('fitzone-theme', nextTheme);
    } catch (error) {
      // The current page still changes even if browser storage is unavailable.
    }
    updateThemeToggle();
  });

  // Sidebar navigation
  const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');

  navLinks.forEach((link) => {
    link.addEventListener('click', function () {
      navLinks.forEach((item) => {
        item.classList.remove('active');
      });

      this.classList.add('active');
    });
  });

});
