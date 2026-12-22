import { createScene } from './scene.js';

const canvas = document.getElementById('scene');
const RED_SECONDS = 2.2;
const SLOW_FRAME = 1 / 40;
const MIN_FRAME_MS = 11; // fast monitors skip every other frame
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const smooth = x => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};

async function start() {
  const scene = await createScene(canvas);
  document.documentElement.classList.add('has-scene');

  if (reducedMotion) {
    const draw = () => scene.render(4);
    draw();
    addEventListener('resize', () => { scene.resize(); draw(); });
    return;
  }

  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let time = 0;
  let last = 0;
  let request = 0;
  let redStart = -Infinity;
  let hovered = false;
  let glow = 0;
  let frames = 0;
  let frameSum = 0;
  let adapting = true;

  // weak machines get a smaller picture instead of a slideshow
  function adapt(delta) {
    frameSum += delta;
    if (++frames < 45) return;
    if (frameSum / frames > SLOW_FRAME) adapting = scene.lowerQuality();
    frames = frameSum = 0;
  }

  function tick(now) {
    request = requestAnimationFrame(tick);
    if (now - last < MIN_FRAME_MS) return;
    const delta = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    time += delta;
    last = now;
    if (adapting && time > 1) adapt(delta);
    look.x += (pointer.x - look.x) * 0.04;
    look.y += (pointer.y - look.y) * 0.04;
    glow += (hovered * 0.22 - glow) * 0.08;
    const red = time - redStart;
    const active = red < RED_SECONDS;
    scene.render(time, {
      delta,
      red: Math.max(glow, active ? smooth(red / 0.35) * smooth((RED_SECONDS - red) / 0.6) : 0),
      lookX: look.x + (active ? 0.45 * Math.sin(red / RED_SECONDS * Math.PI) ** 2 : 0),
      lookY: look.y,
      scroll: Math.min(scrollY / innerHeight, 1),
      fade: Math.min(1, time / 1.2),
    });
  }

  addEventListener('resize', scene.resize);
  canvas.parentElement.addEventListener('click', e => {
    if (e.target.closest('button') || !scene.hitsMan(e.clientX, e.clientY)) return;
    if (time - redStart > RED_SECONDS) redStart = time;
  });
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    hovered = e.target === canvas && scene.hitsMan(e.clientX, e.clientY);
    canvas.style.cursor = hovered ? 'pointer' : '';
    pointer.x = e.clientX / innerWidth - 0.5;
    pointer.y = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(request);
    if (!entry.isIntersecting) return;
    last = performance.now();
    request = requestAnimationFrame(tick);
  }).observe(canvas);
}

// without WebGL the page keeps the plain heading and the gradient
start().catch(error => console.warn('Hero scene is off:', error));
