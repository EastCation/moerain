'use strict';

function setupMenu(header) {
  const toggle = header.querySelector('.menu-toggle');
  const menu = header.querySelector('.site-menu');
  if (!toggle || !menu) return;

  toggle.hidden = false;
  const close = () => toggle.setAttribute('aria-expanded', 'false');

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
  });

  menu.addEventListener('click', event => {
    if (event.target.closest('a')) close();
  });

  header.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    close();
    toggle.focus();
  });

  document.addEventListener('click', event => {
    if (!header.contains(event.target)) close();
  });
}

function setupCarousel(carousel) {
  const controls = carousel.querySelector('.carousel-controls');
  if (!controls) return;

  const slides = Array.from(carousel.querySelectorAll('.carousel-slide'));
  const dots = Array.from(controls.querySelectorAll('.carousel-dots button'));
  const rotation = controls.querySelector('.carousel-toggle');
  const status = controls.querySelector('.carousel-status');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const interval = Number(carousel.dataset.interval);
  let current = 0;
  let playing = Boolean(rotation) && !motion.matches;
  let hovering = false;
  let focused = false;
  let timer;

  function schedule() {
    window.clearTimeout(timer);
    if (playing && !hovering && !focused && !document.hidden) {
      timer = window.setTimeout(() => show(current + 1), interval);
    }
  }

  function show(index, announce = false) {
    const next = (index + slides.length) % slides.length;
    if (next !== current) {
      slides[current].hidden = true;
      dots[current].removeAttribute('aria-current');
      current = next;
      slides[current].hidden = false;
      dots[current].setAttribute('aria-current', 'true');
      if (announce) status.textContent = `${current + 1} / ${slides.length}`;
    }
    schedule();
  }

  function updateRotation() {
    rotation.setAttribute('aria-label', playing ? rotation.dataset.pause : rotation.dataset.play);
    rotation.toggleAttribute('data-playing', playing);
    schedule();
  }

  controls.hidden = false;
  controls.querySelector('.carousel-prev').addEventListener('click', () => show(current - 1, true));
  controls.querySelector('.carousel-next').addEventListener('click', () => show(current + 1, true));
  dots.forEach((dot, index) => dot.addEventListener('click', () => show(index, true)));

  controls.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1), true);
  });

  if (!rotation) return;

  rotation.addEventListener('click', () => {
    playing = !playing;
    updateRotation();
  });

  carousel.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovering = true;
    schedule();
  });
  carousel.addEventListener('pointerleave', () => {
    hovering = false;
    schedule();
  });
  carousel.addEventListener('focusin', () => {
    focused = true;
    schedule();
  });
  carousel.addEventListener('focusout', event => {
    focused = carousel.contains(event.relatedTarget);
    schedule();
  });
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', event => {
    if (!event.matches) return;
    playing = false;
    updateRotation();
  });
  updateRotation();
}

const header = document.querySelector('.site-header');
if (header) setupMenu(header);
document.querySelectorAll('.carousel').forEach(setupCarousel);
