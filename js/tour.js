// PLAY: the works one after another on the whole screen, until the visitor takes over

import { clipUrl } from './clips.js';

const root = document.documentElement;
const tour = document.querySelector('.tour');
const caption = tour.querySelector('b');
const progress = tour.querySelector('i');

const SECONDS = 4.6;
const BOSSES = [3, 5, 9];
const MAX_CROP = 0.2;
const PORTRAIT_ROWS = 3;

const source = video => ({
  origin: video,
  src: video.getAttribute('src'),
  poster: video.dataset.poster,
  ratio: video.width / video.height,
  whole: Boolean(video.closest('[data-whole]')),
});

const chunk = (list, size) => list.length ? [list.slice(0, size), ...chunk(list.slice(size), size)] : [];

function slidesOf(element, portrait) {
  let title = element.previousElementSibling;
  while (title.tagName !== 'H3') title = title.previousElementSibling;
  const clips = (element.matches('video') ? [element] : [...element.querySelectorAll('video')]).map(source);
  const slide = part => ({ title, clips: part, seconds: Number(part[0].origin.dataset.linger) || SECONDS });
  if (clips[0].origin.id === 'boss') {
    return BOSSES.map(n => slide([{ ...clips[0], src: clipUrl(`boss-${n}`), poster: `media/boss-${n}.webp` }]));
  }
  if (portrait) return chunk(clips, PORTRAIT_ROWS).map(slide);
  return element.matches('.wall') ? [slide(clips)] : clips.map(clip => slide([clip]));
}

// a clip fills its cell; what cropping can't hide is covered by its own blurred poster
function fit(cell, { ratio, whole }) {
  const { clientWidth: width, clientHeight: height } = cell;
  const contain = Math.min(width / ratio, height);
  const cover = Math.max(width / ratio, height);
  const size = whole ? contain : Math.min(cover, contain / (1 - MAX_CROP));
  const [backdrop, video] = cell.children;
  backdrop.hidden = size >= cover; // the blur is not free
  video.style.width = `${Math.ceil(size * ratio)}px`;
  video.style.height = `${Math.ceil(size)}px`;
}

function build({ clips }) {
  const element = document.createElement('div');
  element.className = 'slide';
  element.dataset.count = clips.length;
  for (const clip of clips) {
    const cell = document.createElement('div');
    const backdrop = document.createElement('img');
    const video = document.createElement('video');
    backdrop.src = video.poster = clip.poster;
    backdrop.alt = '';
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto', src: clip.src });
    cell.append(backdrop, video);
    element.append(cell);
  }
  tour.prepend(element);
  clips.forEach((clip, i) => fit(element.children[i], clip));
  return element;
}

function discard(element) {
  element?.querySelectorAll('video').forEach(video => {
    video.removeAttribute('src');
    video.load();
  });
  element?.remove();
}

let slides = [];
let index = 0;
let time = 0;
let last = 0;
let request = 0;
let current = null;
let upcoming = null;

// the caption appears with a new section and gets out of the way
function announce(text) {
  if (caption.textContent === text) return;
  caption.textContent = text;
  caption.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }],
    { duration: 3000, fill: 'forwards' },
  );
}

function show(next) {
  const previous = [...tour.querySelectorAll('.slide.shown')];
  if (upcoming?.index !== next) {
    discard(upcoming?.element);
    upcoming = { index: next, element: build(slides[next]) };
  }
  current = upcoming.element;
  upcoming = null;
  index = next;
  time = 0;
  tour.insertBefore(current, caption);
  current.getBoundingClientRect(); // so that the fade starts from zero
  current.classList.add('shown');
  current.querySelectorAll('video').forEach(video => video.play().catch(() => {}));
  announce(slides[next].title.textContent);
  // the old slide stays underneath until the new one covers it, so there is no dip to black
  current.addEventListener('transitionend', () => {
    previous.forEach(discard);
    if (current && index === next && next + 1 < slides.length) {
      upcoming = { index: next + 1, element: build(slides[next + 1]) };
    }
  }, { once: true });
}

function tick(now) {
  request = requestAnimationFrame(tick);
  time += Math.min(0.1, (now - last) / 1000);
  last = now;
  const { seconds } = slides[index];
  progress.style.transform = `scaleX(${(index + Math.min(1, time / seconds)) / slides.length})`;
  if (time < seconds) return;
  if (index + 1 < slides.length) show(index + 1);
  else stop();
}

function start() {
  if (current) return;
  const portrait = innerHeight > innerWidth;
  slides = [...document.querySelectorAll('.works > :not(h2, h3, .picks)')].flatMap(element => slidesOf(element, portrait));
  root.classList.add('touring');
  document.activeElement.blur();
  last = performance.now();
  show(0);
  request = requestAnimationFrame(tick);
}

// the page comes back at the work that was on screen
function stop() {
  if (!current) return;
  cancelAnimationFrame(request);
  const { origin } = slides[index].clips[0];
  root.classList.remove('touring');
  tour.querySelectorAll('.slide').forEach(discard);
  current = upcoming = null;
  caption.textContent = '';
  dispatchEvent(new Event('resize')); // the hero was hidden and may have missed one
  origin.scrollIntoView({ block: 'center', behavior: 'instant' });
}

document.querySelector('.play').addEventListener('click', start);
tour.addEventListener('click', stop);
addEventListener('wheel', stop, { passive: true });
addEventListener('touchmove', stop, { passive: true });

addEventListener('keydown', e => {
  if (!current || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step) {
    if (slides[index + step]) show(index + step);
  } else if (e.key === 'Escape' || e.key === ' ' || e.key === 'Tab') {
    e.preventDefault();
    stop();
  }
});

addEventListener('resize', () => {
  for (const [element, i] of [[current, index], [upcoming?.element, index + 1]]) {
    if (element) slides[i].clips.forEach((clip, k) => fit(element.children[k], clip));
  }
});
