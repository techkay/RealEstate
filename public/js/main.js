// Navigation
document.addEventListener('DOMContentLoaded', () => {
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  // Scroll effect for navbar
  if (navbar) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    });
  }

  // Mobile menu toggle
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      navToggle.classList.toggle('active');
      navMenu.classList.toggle('active');
      document.body.classList.toggle('no-scroll');
    });

    // Close menu when clicking outside
    document.addEventListener('click', (e) => {
      if (!navMenu.contains(e.target) && !navToggle.contains(e.target) && navMenu.classList.contains('active')) {
        navToggle.classList.remove('active');
        navMenu.classList.remove('active');
        document.body.classList.remove('no-scroll');
      }
    });
  }

  // Properties Filter Toggle (Mobile)
  const filterToggle = document.getElementById('filterToggle');
  const filtersSidebar = document.getElementById('filtersSidebar');
  const filtersClose = document.getElementById('filtersClose');

  if (filterToggle && filtersSidebar) {
    filterToggle.addEventListener('click', () => {
      filtersSidebar.classList.add('open');
      document.body.classList.add('no-scroll');
    });
  }

  if (filtersClose && filtersSidebar) {
    filtersClose.addEventListener('click', () => {
      filtersSidebar.classList.remove('open');
      document.body.classList.remove('no-scroll');
    });
  }

  // Image Gallery (Property Detail)
  const mainImage = document.getElementById('mainImage');
  const thumbs = document.querySelectorAll('.gallery-thumbs img');

  if (mainImage && thumbs.length > 0) {
    thumbs.forEach(thumb => {
      thumb.addEventListener('click', function() {
        // Remove active class from all
        thumbs.forEach(t => t.classList.remove('active'));
        // Add active class to clicked
        this.classList.add('active');
        // Update main image source
        mainImage.src = this.src;
      });
    });
  }
});
