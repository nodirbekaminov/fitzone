console.log('FitZone Admin Dashboard frontend javascript file');

document.addEventListener('DOMContentLoaded', () => {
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
