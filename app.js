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

const wideTeam = matchMedia('(min-width: 651px)');
document.querySelectorAll('.project-company').forEach(company => {
  company.addEventListener('pointerenter', event => {
    if (wideTeam.matches && event.pointerType === 'mouse' && !companyPinned) openCompanyNote(company, false);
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

  function syncArrowBounds() {
    const activeView = views[current];
    const image = activeView?.querySelector('img');
    if (!image || !stage) return;
    const stageRect = stage.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const top = imageRect.top - stageRect.top;
    stage.querySelectorAll('[data-carousel-step]').forEach(button => {
      button.style.setProperty('--floor-arrow-top', `${top}px`);
      button.style.setProperty('--floor-arrow-height', `${imageRect.height}px`);
    });
  }

  views.forEach((view, index) => {
    view.classList.toggle('is-active', index === current);
    view.inert = index !== current;
  });
  carousel.classList.add(picker ? 'site-plans--enhanced' : 'floor-plans--enhanced');
  views.forEach(view => view.querySelector('img')?.addEventListener('load', syncArrowBounds));
  window.addEventListener('resize', syncArrowBounds, { passive: true });
  requestAnimationFrame(syncArrowBounds);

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
    syncArrowBounds();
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

const historySlider = document.querySelector('.history-slider');
if (historySlider) {
  const track = historySlider.querySelector('.history-steps');
  const slides = [...track.children];
  const mobile = matchMedia('(max-width: 950px)');
  let current = 0;
  let wheelLocked = false;
  let wheelTimer;

  function updateCurrent(index) {
    current = Math.max(0, Math.min(index, slides.length - 1));
  }

  function showHistory(index, behavior = motion.matches ? 'auto' : 'smooth') {
    updateCurrent(index);
    track.scrollTo({ left: slides[current].offsetLeft, behavior });
  }

  function syncFromScroll() {
    if (!mobile.matches || !track.clientWidth) return;
    const nearest = slides.reduce((best, slide, index) => {
      const distance = Math.abs(slide.offsetLeft - track.scrollLeft);
      return distance < best.distance ? { distance, index } : best;
    }, { distance: Infinity, index: current });
    updateCurrent(nearest.index);
  }

  track.addEventListener('scroll', () => requestAnimationFrame(syncFromScroll), { passive: true });
  track.addEventListener('wheel', event => {
    if (!mobile.matches || wheelLocked || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const direction = event.deltaY > 0 ? 1 : -1;
    const next = Math.max(0, Math.min(current + direction, slides.length - 1));
    if (next === current) return;
    event.preventDefault();
    wheelLocked = true;
    showHistory(next);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelLocked = false; }, 450);
  }, { passive: false });

  track.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = current + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = current - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = slides.length - 1;
    else return;
    event.preventDefault();
    showHistory(next);
  });

  mobile.addEventListener('change', () => {
    if (!mobile.matches) updateCurrent(0);
    else showHistory(current, 'auto');
  });
}

// One fullscreen viewer for floor plans and site-plan sheets.
function setupPlanViewer(dialog) {
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const viewport = dialog.querySelector('.plan-viewer-viewport');
  const image = new Image();
  const pointers = new Map();
  let opener;
  let fit;
  let scale;
  let x;
  let y;

  image.className = 'media-frame';
  image.draggable = false;
  viewport.append(image);

  function clamp(value, min, max) {
    return Math.max(min, Math.min(value, max));
  }

  function render() {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const halfWidth = Math.max(width, image.width * scale) / 2;
    const halfHeight = Math.max(height, image.height * scale) / 2;
    x = clamp(x, width - halfWidth, halfWidth);
    y = clamp(y, height - halfHeight, halfHeight);
    image.style.transform = `translate(${x}px, ${y}px) scale(${scale}) translate(-50%, -50%)`;
  }

  function reset() {
    fit = Math.min(viewport.clientWidth / image.width, viewport.clientHeight / image.height);
    scale = fit;
    x = viewport.clientWidth / 2;
    y = viewport.clientHeight / 2;
    render();
  }

  function zoom(factor, from, to = from) {
    const next = clamp(scale * factor, fit, fit * 8);
    const change = next / scale;
    x = to.x + (x - from.x) * change;
    y = to.y + (y - from.y) * change;
    scale = next;
    render();
  }

  function position(event) {
    const { left, top } = viewport.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  }

  function midpoint(first, second) {
    return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
  }

  document.querySelectorAll('[data-plan-title]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      const thumbnail = link.closest('article').querySelector('img');
      image.width = Number(thumbnail.getAttribute('width'));
      image.height = Number(thumbnail.getAttribute('height'));
      image.alt = link.dataset.planTitle;
      image.src = link.href;
      dialog.setAttribute('aria-label', image.alt);
      dialog.showModal();
      reset();
    });
  });

  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1);
    zoom(Math.exp(-clamp(pixels, -240, 240) * .0035), position(event));
  }, { passive: false });

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    pointers.set(event.pointerId, position(event));
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const current = position(event);
    pointers.set(event.pointerId, current);

    if (pointers.size === 1) {
      x += current.x - previous.x;
      y += current.y - previous.y;
      render();
      return;
    }

    const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
    const previousDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
    const distance = Math.hypot(current.x - other.x, current.y - other.y);
    zoom(Math.max(distance, 1) / Math.max(previousDistance, 1), midpoint(previous, other), midpoint(current, other));
  });

  viewport.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));

  const panDirections = new Map([
    ['ArrowLeft', [60, 0]],
    ['ArrowRight', [-60, 0]],
    ['ArrowUp', [0, 60]],
    ['ArrowDown', [0, -60]],
  ]);
  viewport.addEventListener('keydown', event => {
    const direction = panDirections.get(event.key);
    if (direction) {
      x += direction[0];
      y += direction[1];
      render();
    } else if (event.key === '0') {
      reset();
    } else if (['+', '=', '-'].includes(event.key)) {
      zoom(event.key === '-' ? 1 / 1.25 : 1.25, { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 });
    } else {
      return;
    }
    event.preventDefault();
  });

  window.addEventListener('resize', () => {
    if (dialog.open) reset();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    pointers.clear();
    opener.focus({ preventScroll: true });
  });
}

setupPlanViewer(document.querySelector('.plan-viewer'));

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
