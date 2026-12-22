import * as THREE from '../../vendor/three.module.min.js';
import { hash, lines, voxels } from './voxels.js';

const TAU = Math.PI * 2;

function coolingTower(height, waist, ruin, phase) {
  const step = 0.85;
  const blocks = [];
  const rebar = [];
  const radius = y => waist * Math.sqrt(1 + ((y - height * 0.74) / (height * 0.46)) ** 2);
  const brokenTop = angle =>
    height - ruin * (0.5 + 0.5 * Math.sin(angle + phase)) ** 2 - hash(Math.round(angle * 9), 3) * ruin * 0.3;

  for (let y = 0; y < height; y += step) {
    const r = radius(y);
    const count = Math.floor(TAU * r / step);
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU;
      const left = brokenTop(angle) - y;
      if (left < 0 || (left < 2.5 && hash(i, y) > 0.72)) continue;
      if (y < 2.2 && Math.floor(angle * 9) % 2) continue; // gaps between the legs
      blocks.push({
        at: [Math.cos(angle) * r, y + step / 2, Math.sin(angle) * r],
        size: [step * 1.08, step * 1.02, step * 1.08],
        color: y % 5 < step ? '#4b3a42' : '#5c4851',
        turn: [0, -angle, 0],
      });
    }
  }

  const r = radius(height);
  for (let i = 0; i < 40; i++) {
    const angle = i / 40 * TAU;
    const next = (i + 1) / 40 * TAU;
    const from = brokenTop(angle) - 0.6;
    if (height - from < 1.2) continue;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    rebar.push([x, from, z], [x, height + hash(i, 1) * 1.2, z]);
    for (let y = Math.ceil(from); y < height; y += 1.1) {
      if (hash(i, y) > 0.25) rebar.push([x, y, z], [Math.cos(next) * r, y, Math.sin(next) * r]);
    }
  }

  return new THREE.Group().add(voxels(blocks), lines(rebar, '#0c0709'));
}

export function createTowers() {
  const left = coolingTower(24, 7.2, 7, 2.4);
  const right = coolingTower(29, 8.2, 9, 4.4);
  left.position.set(-7, 0, -4);
  right.position.set(15, 0, 3);
  return new THREE.Group().add(left, right);
}

export function createBridge() {
  const dark = '#1c1217';
  const blocks = [];
  const add = (at, size, color = dark) => blocks.push({ at, size, color });

  for (let i = 0; i < 13; i++) {
    const x = i * 4.6;
    add([x, 3.2, -0.8], [0.55, 6.4, 0.55]);
    add([x, 3.2, 0.9], [0.55, 6.4, 0.55]);
    add([x, 3.4, 0], [0.3, 0.3, 2]);
    if (hash(i, 9) > 0.35) add([x + 2.3, 7.4, 0], [4.7, 0.28, 2.4], '#2a1b21');
    add([x + 2.3, 6.5, 0], [4.7, 0.6, 2.6], '#22161b');
    add([x, 7.5, 1.1], [0.16, 1.9, 0.16]);
    add([x + 2.3, 8.4, 1.1], [4.7, 0.13, 0.13]);
    if (i % 4 === 2) {
      add([x + 1, 9.4, 0], [3, 4, 2.6], '#24171c');
      add([x + 1, 11.7, 0], [3.5, 0.4, 3]);
    }
  }
  return voxels(blocks);
}

export function createPylon() {
  const arms = [[9.5, 3], [12, 4.2], [14.5, 3]];
  const frame = [];
  const wires = [];

  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    frame.push([x * 1.9, 0, z * 1.9], [x * 0.3, 15, z * 0.3]);
  }
  for (let y = 0; y < 14; y += 2) {
    const low = 1.9 - y / 15 * 1.6;
    const high = 1.9 - (y + 2) / 15 * 1.6;
    frame.push([-low, y, low], [high, y + 2, high]);
    frame.push([low, y, low], [-high, y + 2, high]);
    frame.push([-low, y, low], [low, y, low]);
  }
  for (const [y, w] of arms) {
    frame.push([-w, y, 0], [w, y, 0], [-w, y, 0], [0, y + 1.1, 0], [w, y, 0], [0, y + 1.1, 0]);
    for (const side of [-1, 1]) {
      const wire = k => [side * w + k * 62, y - Math.sin(k * Math.PI) * 3.2 + k * 2, k * 10];
      for (let i = 0; i < 16; i++) wires.push(wire(i / 16), wire((i + 1) / 16));
    }
  }
  return new THREE.Group().add(lines(frame, '#0b0608'), lines(wires, '#0b0608', 0.7));
}

export function createWasteland(random) {
  const blocks = [];
  for (let x = -44; x <= 44; x++) {
    for (let z = 0; z < 34; z++) {
      const h = 0.5 + Math.sin(x * 0.31 + z * 0.2) * 0.45 + Math.sin(x * 0.13 - z * 0.41) * 0.5 + hash(x, z) * 0.5;
      blocks.push({
        at: [x * 1.7, h / 2 - 0.9, -8 - z * 1.7],
        size: [1.72, h + 1, 1.72],
        color: hash(z, x) > 0.9 ? '#3a262b' : '#1d1317',
      });
    }
  }
  for (let i = 0; i < 46; i++) {
    blocks.push({
      at: [(random() - 0.5) * 70, 0.7, -10 - random() * 40],
      size: [0.15 + random() * 0.3, 1 + random() * 2.6, 0.15 + random() * 0.3],
      color: '#120b0e',
      turn: [0, random() * 3, (random() - 0.5) * 1.1],
    });
  }
  return voxels(blocks);
}

export function createWall() {
  const blocks = [];
  for (let y = 0; y < 17; y++) {
    const width = (y > 13 ? 6 : 3);
    for (let x = 0; x < 6; x++) {
      if (x > width + (hash(x, y) > 0.55 ? 1 : 0)) continue;
      blocks.push({
        at: [-3.1 + x * 0.62, -1 + y * 0.62, 0.3 + hash(y, x) * 0.14],
        size: [0.625, 0.625, 1.1],
        color: hash(x + 3, y) > 0.72 ? '#35262b' : '#231820',
      });
    }
  }
  for (let x = 0; x < 13; x++) {
    if (x >= 7 && hash(x, 5) <= 0.12) continue;
    blocks.push({ at: [-0.4 + x * 0.62, 9.35 + hash(x, 2) * 0.1, 0.3], size: [0.625, 0.62, 1], color: '#1b1217' });
  }
  for (let i = 0; i < 9; i++) {
    const length = 0.25 + hash(i, 8) * 0.5;
    blocks.push({ at: [0.4 + i * 0.72, 9.1 - length / 2, 0.4], size: [0.045, length, 0.045], color: '#0d0709' });
  }
  return voxels(blocks);
}

export function createLedge() {
  const blocks = [];
  for (let i = -26; i < 44; i++) {
    const cut = hash(i, 4) * 0.22;
    blocks.push({
      at: [i * 0.7, -0.45 - cut / 2, 0.1],
      size: [0.71, 0.9 - cut, 2.3],
      color: hash(i, 6) > 0.7 ? '#3a2a2f' : '#2a1d23',
    });
    if (hash(i, 11) > 0.5 && (i < -3 || i > 6)) {
      blocks.push({
        at: [i * 0.7 + 0.2, 0.06, -0.6 + hash(i, 1)],
        size: [0.22 + hash(i, 2) * 0.2, 0.16, 0.24],
        color: '#33242a',
      });
    }
  }
  for (let i = 0; i < 9; i++) {
    blocks.push({
      at: [6 + i * 1.5, 0.35, -0.5],
      size: [0.05, 0.9 + hash(i, 3), 0.05],
      color: '#120a0d',
      turn: [0, 0, (hash(i, 7) - 0.5) * 1.5],
    });
  }
  return voxels(blocks);
}
