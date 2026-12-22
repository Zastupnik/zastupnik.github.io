import * as THREE from '../../vendor/three.module.min.js';

function puffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,.75)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

export function createSmoke() {
  const map = puffTexture();
  const count = 26;
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    group.add(new THREE.Sprite(new THREE.SpriteMaterial({
      map, color: '#b79a9c', transparent: true, opacity: 0, depthWrite: false, fog: false,
    })));
  }

  return {
    object: group,
    update(time, origin) {
      group.children.forEach((puff, i) => {
        const offset = i / count;
        const age = (time * 0.13 + offset) % 1;
        const sway = Math.sin(age * 7 + offset * 40 + time * 0.3) * age * 0.32;
        puff.position.set(origin.x + age * 0.5 + sway, origin.y + age * 3.1, origin.z);
        puff.scale.setScalar(0.05 + age * 0.95);
        puff.material.opacity = 0.55 * Math.sin(Math.min(age * 5, 1) * 1.57) * (1 - age);
      });
    },
  };
}

export function createRain(random) {
  const drops = Array.from({ length: 420 }, () => ({
    x: (random() - 0.5) * 46,
    y: random() * 24,
    z: -14 + random() * 24,
    speed: 0.7 + random() * 0.6,
  }));
  const positions = new THREE.BufferAttribute(new Float32Array(drops.length * 6), 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', positions);
  const material = new THREE.LineBasicMaterial({ color: '#a58a94', transparent: true, opacity: 0.2, fog: false });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;

  return {
    object: mesh,
    update(time) {
      drops.forEach((drop, i) => {
        const fallen = (time * 19 * drop.speed + drop.y) % 24;
        const x = drop.x - fallen * 0.16;
        positions.setXYZ(i * 2, x, 22 - fallen, drop.z);
        positions.setXYZ(i * 2 + 1, x + 0.1, 22 - fallen + 0.62 * drop.speed, drop.z);
      });
      positions.needsUpdate = true;
    },
  };
}
