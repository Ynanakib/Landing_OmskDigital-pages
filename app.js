'use strict';

let activeCompany;
let companyPinned = false;

function closeCompanyNote() {
  if (!activeCompany) return;
  activeCompany.open = false;
  activeCompany.classList.remove('note-above');
  activeCompany = undefined;
  companyPinned = false;
}

function openCompanyNote(company, pinned) {
  if (activeCompany !== company) {
    closeCompanyNote();
    activeCompany = company;
    company.open = true;
    const note = company.querySelector('.project-company-note').getBoundingClientRect();
    const companyTop = company.getBoundingClientRect().top;
    company.classList.toggle('note-above', note.bottom > innerHeight && companyTop >= note.height);
  }
  companyPinned = pinned;
}

document.querySelectorAll('.project-company').forEach(company => {
  company.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !companyPinned) openCompanyNote(company, false);
  });
  company.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && activeCompany === company && !companyPinned) closeCompanyNote();
  });
  company.querySelector('summary').addEventListener('click', event => {
    event.preventDefault();
    if (activeCompany === company && companyPinned) closeCompanyNote();
    else openCompanyNote(company, true);
  });
});

function closeCompanyNoteOutside(event) {
  if (activeCompany && !event.target.closest('.project-company')) closeCompanyNote();
}

document.addEventListener('pointerdown', closeCompanyNoteOutside);
document.addEventListener('focusin', closeCompanyNoteOutside);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeCompanyNote();
});

const floorPlans = document.querySelector('.floor-plans');
const floors = [...floorPlans.querySelectorAll('input[name="floor"]')];
const floorViews = floors.map(floor => document.getElementById(floor.getAttribute('aria-controls')));
const floorStatus = floorPlans.querySelector('.floor-status');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let currentFloor = floors.findIndex(floor => floor.checked);
let transition;
let pendingFloor;
let autoplayStopped = false;
let autoplayTimer;
let carouselVisible = !('IntersectionObserver' in window);

floorViews.forEach((view, index) => {
  view.classList.toggle('is-active', index === currentFloor);
  view.inert = index !== currentFloor;
});
floorPlans.classList.add('floor-plans--enhanced');

function showFloor(index, direction) {
  if (transition) {
    pendingFloor = { index, direction };
    floors[currentFloor].checked = true;
    return;
  }
  if (index === currentFloor) return;

  const outgoing = floorViews[currentFloor];
  const incoming = floorViews[index];
  outgoing.classList.remove('is-active');
  outgoing.inert = true;
  incoming.classList.add('is-active');
  incoming.inert = false;
  currentFloor = index;
  floors[index].checked = true;
  if (autoplayStopped) floorStatus.textContent = floors[index].getAttribute('aria-label');

  if (motion.matches || !incoming.animate) return;

  outgoing.classList.add('is-leaving');
  const timing = { duration: 420, easing: 'cubic-bezier(.2, .65, .2, 1)', fill: 'both' };
  const leave = outgoing.animate(
    { transform: ['translateX(0)', `translateX(${-direction * 100}%)`] },
    timing
  );
  transition = incoming.animate(
    { transform: [`translateX(${direction * 100}%)`, 'translateX(0)'] },
    timing
  );
  transition.onfinish = () => {
    outgoing.classList.remove('is-leaving');
    leave.cancel();
    transition.cancel();
    transition = undefined;
    if (!pendingFloor) return;
    const next = pendingFloor;
    pendingFloor = undefined;
    showFloor(next.index, next.direction);
  };
}

function stopAutoplay() {
  autoplayStopped = true;
  clearTimeout(autoplayTimer);
}

function selectFloor(index, direction) {
  stopAutoplay();
  showFloor(index, direction);
}

function adjacentFloor(index, step) {
  return (index + step + floors.length) % floors.length;
}

function scheduleAutoplay() {
  clearTimeout(autoplayTimer);
  if (autoplayStopped || motion.matches || !carouselVisible || document.hidden || floorPlans.matches(':focus-within')) return;

  autoplayTimer = setTimeout(() => {
    showFloor(adjacentFloor(currentFloor, 1), 1);
    scheduleAutoplay();
  }, 6000);
}

floorPlans.querySelectorAll('[data-floor-step]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => {
    const step = Number(button.dataset.floorStep);
    const selected = pendingFloor?.index ?? currentFloor;
    selectFloor(adjacentFloor(selected, step), step);
  });
});

floors.forEach((floor, index) => {
  floor.addEventListener('click', () => selectFloor(index, index > currentFloor ? 1 : -1));
  floor.addEventListener('keydown', event => {
    let next;
    let direction;
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        direction = -1;
        next = adjacentFloor(index, direction);
        break;
      case 'ArrowRight':
      case 'ArrowDown':
        direction = 1;
        next = adjacentFloor(index, direction);
        break;
      case 'Home':
        next = 0;
        direction = -1;
        break;
      case 'End':
        next = floors.length - 1;
        direction = 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectFloor(next, direction);
    floors[next].focus({ preventScroll: true });
  });
});

motion.addEventListener('change', event => {
  if (event.matches) transition?.finish();
  scheduleAutoplay();
});
document.addEventListener('visibilitychange', scheduleAutoplay);
floorPlans.addEventListener('focusin', scheduleAutoplay);
floorPlans.addEventListener('focusout', () => queueMicrotask(scheduleAutoplay));

if ('IntersectionObserver' in window) {
  const carouselObserver = new IntersectionObserver(([entry]) => {
    carouselVisible = entry.isIntersecting;
    scheduleAutoplay();
  });
  carouselObserver.observe(floorPlans.querySelector('.floor-stage'));
}
scheduleAutoplay();

const planDialog = document.querySelector('.plan-dialog');
if (typeof planDialog.showModal === 'function') {
  const planTitle = planDialog.querySelector('#plan-dialog-title');
  const planNote = planDialog.querySelector('.plan-dialog-note');
  const planScroll = planDialog.querySelector('.plan-dialog-scroll');
  const planZoom = planDialog.querySelector('[data-plan-zoom]');
  const planImage = new Image();
  let planOpener;

  function setPlanZoom(zoomed) {
    planZoom.setAttribute('aria-pressed', String(zoomed));
    planScroll.classList.toggle('is-zoomed', zoomed);
    if (!zoomed) planScroll.scrollTo(0, 0);
  }

  floorPlans.querySelectorAll('[data-plan-title]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      stopAutoplay();
      planOpener = link;
      planTitle.textContent = link.dataset.planTitle;
      const generalPlan = link.closest('.floor-view--site');
      planNote.hidden = Boolean(generalPlan);
      planImage.alt = generalPlan ? generalPlan.querySelector('.plan-image').alt : link.dataset.planTitle;
      planImage.src = link.href;
      planScroll.append(planImage);
      planDialog.showModal();
      setPlanZoom(false);
    });
  });
  planZoom.addEventListener('click', () => setPlanZoom(planZoom.getAttribute('aria-pressed') === 'false'));
  planDialog.addEventListener('close', () => planOpener.focus({ preventScroll: true }));
}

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
