console.log('Basic frontend javascript file');

document.addEventListener(
  'error',
  (event) => {
    const image = event.target;
    if (
      image?.tagName !== 'IMG' ||
      !image.dataset.fallback ||
      image.dataset.fallbackUsed
    )
      return;

    image.dataset.fallbackUsed = 'true';
    image.src = image.dataset.fallback;
  },
  true
);

document.addEventListener('DOMContentLoaded', () => {
  let themeToggle = document.getElementById('theme-toggle');

  if (!themeToggle) {
    themeToggle = document.createElement('button');
    themeToggle.id = 'theme-toggle';
    themeToggle.type = 'button';
  }

  const pageHeader = document.querySelector('.dashboard-header-right');
  themeToggle.classList.add('theme-toggle');
  if (pageHeader) {
    themeToggle.classList.remove('theme-toggle-floating');
    if (pageHeader.firstElementChild !== themeToggle)
      pageHeader.prepend(themeToggle);
  } else {
    themeToggle.classList.add('theme-toggle-floating');
    if (themeToggle.parentElement !== document.body)
      document.body.append(themeToggle);
  }

  const themeIcon =
    themeToggle.querySelector('i') || document.createElement('i');
  themeIcon.classList.add('fas');
  themeIcon.setAttribute('aria-hidden', 'true');
  if (!themeIcon.parentElement) themeToggle.append(themeIcon);

  const syncThemeControl = () => {
    const isDark = document.documentElement.dataset.fzTheme !== 'light';
    themeIcon.classList.toggle('fa-moon', isDark);
    themeIcon.classList.toggle('fa-sun', !isDark);
    const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('aria-pressed', String(!isDark));
    themeToggle.title = label;
  };

  syncThemeControl();
  themeToggle.addEventListener('click', () => {
    const nextTheme =
      document.documentElement.dataset.fzTheme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.fzTheme = nextTheme;
    try {
      localStorage.setItem('fitzone-theme', nextTheme);
    } catch (error) {
      // Keep the selected mode for this page if browser storage is unavailable.
    }
    syncThemeControl();
  });
});
