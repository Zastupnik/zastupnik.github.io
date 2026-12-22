import { clipUrl } from './clips.js';
import { texts } from './texts.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bossButtons = [...document.querySelectorAll('[data-boss]')];
let language = 'en';

const t = key => texts[language][key];

// language

const menu = document.querySelector('.lang');
const menuToggle = menu.querySelector('.lang-current');
const menuItems = [...menu.querySelectorAll('[data-lang]')];

// localStorage throws when the browser blocks site data
function savedLanguage() {
  try { return localStorage.getItem('lang'); } catch { return null; }
}

function saveLanguage() {
  try { localStorage.setItem('lang', language); } catch {}
}

function setLanguage(code) {
  language = texts[code] ? code : 'en';
  document.documentElement.lang = language;
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tLabel)));
  bossButtons.forEach((button, i) => button.setAttribute('aria-label', `${t('bosses')} ${i + 1}`));
  menuItems.forEach(item => {
    const selected = item.dataset.lang === language;
    item.setAttribute('aria-pressed', selected);
    if (selected) menuToggle.firstElementChild.textContent = item.textContent;
  });
}

const isMenuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';
const openMenu = open => menuToggle.setAttribute('aria-expanded', open);

menuToggle.addEventListener('click', () => openMenu(!isMenuOpen()));

menuItems.forEach(item => item.addEventListener('click', () => {
  setLanguage(item.dataset.lang);
  saveLanguage();
  openMenu(false);
  menuToggle.focus();
}));

document.addEventListener('pointerdown', e => {
  if (!menu.contains(e.target)) openMenu(false);
});

menu.addEventListener('focusout', e => {
  if (e.relatedTarget && !menu.contains(e.relatedTarget)) openMenu(false);
});

menu.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    openMenu(false);
    menuToggle.focus();
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    openMenu(true);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const index = menuItems.indexOf(document.activeElement);
    const next = index < 0 && step < 0 ? menuItems.length - 1 : index + step;
    menuItems.at(next % menuItems.length).focus();
  }
});

setLanguage(savedLanguage());

// copy the Discord name

document.querySelectorAll('[data-copy]').forEach(button => {
  const label = button.querySelector('[data-t="copy"]');
  let timer;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('zastupnik');
      label.textContent = t('copied');
    } catch {
      label.textContent = 'zastupnik';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = t('copy'); }, 1600);
  });
});

// videos: posters load shortly before they scroll in, playback only on screen

const videos = document.querySelectorAll('video');

function play(video) {
  if (!reducedMotion) video.play().catch(() => {});
}

const posterObserver = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.poster = target.dataset.poster;
    posterObserver.unobserve(target);
  }
}, { rootMargin: '1200px' });

// starting a clip costs a frame or two, so new ones wait until the scrolling stops
const waiting = new Set();
let settled = 0;

function playWaiting() {
  waiting.forEach(play);
  waiting.clear();
}

function waitForRest() {
  clearTimeout(settled);
  settled = setTimeout(playWaiting, 140);
}

addEventListener('scroll', waitForRest, { passive: true });

const playObserver = new IntersectionObserver(entries => {
  for (const { target, intersectionRatio } of entries) {
    if (intersectionRatio >= 0.25) {
      if (target.paused) waiting.add(target);
    } else {
      waiting.delete(target);
      target.pause();
    }
  }
  waitForRest();
}, { threshold: [0, 0.25] });

videos.forEach(video => {
  video.controls = reducedMotion;
  posterObserver.observe(video);
  playObserver.observe(video);
});

// keep the grid clips out of step with each other
document.querySelectorAll('.wall').forEach(wall => {
  wall.querySelectorAll('video').forEach((video, i) => {
    video.addEventListener('loadedmetadata', () => {
      video.currentTime = (4.5 + i * 1.5) % video.duration;
    }, { once: true });
  });
});

// bosses

const bossVideo = document.getElementById('boss');

bossButtons.forEach(button => button.addEventListener('click', () => {
  bossButtons.forEach(other => other.setAttribute('aria-pressed', other === button));
  const name = `boss-${button.dataset.boss}`;
  bossVideo.dataset.poster = bossVideo.poster = `media/${name}.webp`;
  bossVideo.src = clipUrl(name);
  play(bossVideo);
}));
