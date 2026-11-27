'use strict';

const floorPlans = document.querySelector('.floor-plans');
const floors = [...floorPlans.querySelectorAll('input[name="floor"]')];
const floorStatus = floorPlans.querySelector('.floor-status');

if (CSS.supports('selector(:has(*))')) {
  floorPlans.querySelectorAll('[data-floor-step]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const current = floors.findIndex(floor => floor.checked);
      const next = (current + Number(button.dataset.floorStep) + floors.length) % floors.length;
      floors[next].checked = true;
      floorStatus.textContent = 'Показан ' + floors[next].labels[0].textContent.trim();
    });
  });
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');

if (!motion.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      target.classList.remove('reveal-pending');
      target.classList.add('revealed');
      observer.unobserve(target);
    });
  }, { threshold: 0.12 });

  const sections = document.querySelectorAll('[data-reveal]');
  sections.forEach(section => {
    if (section.getBoundingClientRect().top < window.innerHeight) return;
    section.classList.add('reveal-pending');
    observer.observe(section);
  });

  motion.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    sections.forEach(section => section.classList.remove('reveal-pending'));
  });
}
