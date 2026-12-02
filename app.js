'use strict';

const companyDialog = document.querySelector('.company-dialog');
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
  if (activeCompany && !companyDialog.open && !event.target.closest('.project-company')) closeCompanyNote();
}

document.addEventListener('pointerdown', closeCompanyNoteOutside);
document.addEventListener('focusin', closeCompanyNoteOutside);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || companyDialog.open || !activeCompany) return;
  const summary = activeCompany.contains(document.activeElement) ? activeCompany.querySelector('summary') : null;
  closeCompanyNote();
  summary?.focus({ preventScroll: true });
});

if (typeof companyDialog.showModal === 'function') {
  const title = companyDialog.querySelector('#company-dialog-title');
  const content = companyDialog.querySelector('.company-dialog-content');
  let opener;
  document.querySelectorAll('[data-company-profile]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const profile = document.getElementById(link.hash.slice(1));
      openCompanyNote(link.closest('.project-company'), true);
      opener = link;
      title.textContent = profile.querySelector('h3').textContent;
      content.replaceChildren(profile.querySelector('.company-profile-content').cloneNode(true));
      companyDialog.showModal();
      content.scrollTop = 0;
    });
  });
  companyDialog.addEventListener('close', () => opener.focus({ preventScroll: true }));
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');

function setupCarousel(carousel) {
  const stage = carousel.querySelector('.floor-stage');
  const picker = carousel.querySelector('select');
  const controls = picker ? [...picker.options] : [...carousel.querySelectorAll('input[type="radio"]')];
  const views = controls.map(control => document.getElementById(picker ? control.value : control.getAttribute('aria-controls')));
  const status = carousel.querySelector('[role="status"]');
  const autoplays = carousel.hasAttribute('data-autoplay');
  let current = Math.max(0, picker ? picker.selectedIndex : controls.findIndex(control => control.checked));
  let transition;
  let pending;
  let autoplayStopped = false;
  let autoplayTimer;
  let visible = !('IntersectionObserver' in window);

  views.forEach((view, index) => {
    view.classList.toggle('is-active', index === current);
    view.inert = index !== current;
  });
  carousel.classList.add(picker ? 'site-plans--enhanced' : 'floor-plans--enhanced');

  function updateSelection() {
    if (picker) picker.selectedIndex = current;
    else controls[current].checked = true;
  }

  function show(index, direction, announce) {
    if (transition) {
      pending = { index, direction, announce };
      updateSelection();
      return;
    }
    if (index === current) return;
    const outgoing = views[current];
    const incoming = views[index];
    outgoing.classList.remove('is-active');
    outgoing.inert = true;
    incoming.classList.add('is-active');
    incoming.inert = false;
    current = index;
    updateSelection();
    if (announce) status.textContent = picker ? controls[index].textContent : controls[index].getAttribute('aria-label');
    if (motion.matches || !incoming.animate) return;

    outgoing.classList.add('is-leaving');
    const timing = { duration: 420, easing: 'cubic-bezier(.2, .65, .2, 1)', fill: 'both' };
    const leave = outgoing.animate(
      { transform: ['translateX(0)', 'translateX(' + (-direction * 100) + '%)'] },
      timing
    );
    transition = incoming.animate(
      { transform: ['translateX(' + (direction * 100) + '%)', 'translateX(0)'] },
      timing
    );
    transition.onfinish = () => {
      outgoing.classList.remove('is-leaving');
      leave.cancel();
      transition.cancel();
      transition = undefined;
      if (!pending) return;
      const next = pending;
      pending = undefined;
      show(next.index, next.direction, next.announce);
    };
  }

  function stopAutoplay() {
    autoplayStopped = true;
    clearTimeout(autoplayTimer);
  }

  function select(index, direction) {
    stopAutoplay();
    show(index, direction, true);
  }

  function adjacent(index, step) {
    return (index + step + controls.length) % controls.length;
  }

  carousel.querySelectorAll('[data-carousel-step]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const step = Number(button.dataset.carouselStep);
      select(adjacent(pending?.index ?? current, step), step);
    });
  });

  motion.addEventListener('change', event => {
    if (event.matches) transition?.finish();
  });

  if (picker) {
    picker.closest('.site-plan-picker').hidden = false;
    picker.addEventListener('change', () => select(picker.selectedIndex, picker.selectedIndex > current ? 1 : -1));
  } else {
    controls.forEach((control, index) => {
      control.addEventListener('click', () => select(index, index > current ? 1 : -1));
      control.addEventListener('keydown', event => {
        let next;
        let direction;
        switch (event.key) {
          case 'ArrowLeft':
          case 'ArrowUp':
            direction = -1;
            next = adjacent(index, direction);
            break;
          case 'ArrowRight':
          case 'ArrowDown':
            direction = 1;
            next = adjacent(index, direction);
            break;
          case 'Home':
            next = 0;
            direction = -1;
            break;
          case 'End':
            next = controls.length - 1;
            direction = 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        select(next, direction);
        controls[next].focus({ preventScroll: true });
      });
    });
  }

  if (!autoplays) return;

  function scheduleAutoplay() {
    clearTimeout(autoplayTimer);
    if (autoplayStopped || motion.matches || !visible || document.hidden || carousel.matches(':focus-within')) return;
    autoplayTimer = setTimeout(() => {
      show(adjacent(current, 1), 1, false);
      scheduleAutoplay();
    }, 6000);
  }

  carousel.addEventListener('click', event => {
    if (event.target.closest('[data-plan-title]')) stopAutoplay();
  });
  carousel.addEventListener('focusin', scheduleAutoplay);
  carousel.addEventListener('focusout', () => queueMicrotask(scheduleAutoplay));
  motion.addEventListener('change', scheduleAutoplay);
  document.addEventListener('visibilitychange', scheduleAutoplay);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleAutoplay();
    });
    observer.observe(stage);
  }
  scheduleAutoplay();
}

document.querySelectorAll('[data-carousel]').forEach(setupCarousel);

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

  document.querySelectorAll('[data-plan-title]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      planOpener = link;
      planTitle.textContent = link.dataset.planTitle;
      const sitePlan = Boolean(link.closest('.site-plans'));
      planNote.hidden = sitePlan;
      planDialog.classList.toggle('is-site-plan', sitePlan);
      planImage.alt = link.dataset.planTitle;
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
