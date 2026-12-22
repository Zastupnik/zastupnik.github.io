import * as THREE from '../../vendor/three.module.min.js';

const CLOTH = '#4a4050';
const HOOD = '#584c5e';
const SLEEVE = '#564a5c';
const JEANS = '#5b5a6b';
const BOOT = '#6b4735';
const SOLE = '#241719';
const HAIR = '#3a2a22';
const HAIR_LIGHT = '#4b372c';
const SKIN = '#d39a7c';
const SKIN_DARK = '#b67d62';

// letters used in the pixel maps, '.' is the base colour
const PALETTE = {
  h: HAIR, H: HAIR_LIGHT, s: SKIN, S: SKIN_DARK,
  d: '#7d4c3e', e: '#2a3b46', w: '#f1e6dc', b: '#94654f', o: '#a86f57',
};

const HEAD = {
  side: ['hHhhHhhH', 'hhHhhhHh', 'HhhhHhhh', 'hhHhhSss', 'ShhSoSss', 'SSSSoSss', 'SSSSSbbb', 'dSSSSbbb'],
  back: ['hHhhHhhh', 'hhhHhhHh', 'HhhhhHhh', 'hhHhhhhH', 'hhhhHhhh', 'ShhHhhhS', 'SShhhhSS', 'dSSSSSSd'],
  front: ['hhHhhHhh', 'HhhhHhhH', 'hssssssh', 'shhsshhs', 'sweSSews', 'ssSssSss', 'sbbddbbs', 'bbbbbbbb'],
  top: ['hHhhHhhh', 'hhHhhHhH', 'HhhHhhhh', 'hhHhhhHh', 'hHhhHhhh', 'hhhHhhHh', 'HhHhhHhh', 'hhhhHhhH'],
};

const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mirror = map => map && map.map(row => [...row].reverse().join(''));
const flat = () => 1;

// lighter at the top, darker at the hem and the side edges
function clothShade(x, y) {
  const edge = x < 0.06 || x > 0.94 ? 0.84 : 1;
  if (y < 0.13) return 1.22 * edge;
  if (y > 0.86) return 0.62 * edge;
  return (1.02 - 0.16 * y) * edge;
}

function joint(parent, position, rotation = [0, 0, 0]) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.set(...rotation);
  parent.add(group);
  return group;
}

// One unit is one skin pixel. He looks along +Z.
export function createCharacter(random) {
  function paint(w, h, base, map, shade) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const color = toRgb(PALETTE[map?.[y]?.[x]] || base);
        const light = (0.93 + random() * 0.14) * shade(x / Math.max(1, w - 1), y / Math.max(1, h - 1));
        ctx.fillStyle = `rgb(${color.map(v => Math.min(255, Math.floor(v * light)))})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshLambertMaterial({ map: texture });
  }

  function box(parent, color, [w, h, d], position, maps = {}, shade = clothShade) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
      paint(d, h, color, mirror(maps.side), shade),
      paint(d, h, color, maps.side, shade),
      paint(w, d, color, maps.top, shade),
      paint(w, d, color, null, shade),
      paint(w, h, color, maps.front, shade),
      paint(w, h, color, maps.back, shade),
    ]);
    mesh.position.set(...position);
    parent.add(mesh);
  }

  const man = new THREE.Group();
  man.scale.setScalar(0.17);
  man.rotation.y = 0.92;

  const torso = joint(man, [0, 4.4, -0.6], [0.36, 0, 0]);
  box(torso, CLOTH, [8.6, 12, 5], [0, 6, 0]);
  box(torso, HOOD, [9, 1.8, 5.4], [0, 0.9, 0]);
  box(torso, HOOD, [8.2, 3, 3.4], [0, 11.6, -1.7]);
  box(torso, CLOTH, [6.6, 2.2, 2.2], [0, 12.8, -2.9]);

  const head = joint(torso, [0, 12.2, 0.9], [-0.34, -0.12, 0]);
  box(head, SKIN_DARK, [5, 2, 5], [0, -0.2, -0.2]);
  box(head, SKIN, [8, 8, 8], [0, 4, 0], HEAD, flat);
  box(head, HAIR, [8.4, 1.5, 7.2], [0, 7.8, -0.5], { top: HEAD.top }, flat);
  box(head, HAIR, [3, 1.1, 1.6], [-1.8, 7.7, 3.7], {}, flat);
  box(head, HAIR_LIGHT, [2.4, 0.9, 1.4], [1.6, 7.9, 3.5], {}, flat);
  box(head, SKIN, [1.5, 1.8, 0.8], [0, 3.4, 4.3], {}, flat);

  const cigarette = joint(head, [1.1, 1.6, 4], [0.16, 0.42, 0]);
  const paper = color => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 });
  const coal = new THREE.MeshBasicMaterial({ color: '#ff6a2a' });
  for (const [material, width, length, z] of [
    [paper('#c07a35'), 0.8, 1.2, 0.5],
    [paper('#f4ebe4'), 0.76, 3.2, 2.7],
    [coal, 0.8, 0.7, 4.6],
  ]) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(width, width, length), material);
    part.position.z = z;
    cigarette.add(part);
  }
  const ember = new THREE.PointLight('#ff6a2a', 1, 2.4, 1.8);
  ember.position.set(0, 0.9, 5);
  cigarette.add(ember);

  // the rubble he sits on
  box(man, '#33262c', [11, 3.2, 9], [0, 1.4, -1.6]);
  box(man, '#2a1f25', [8, 1.6, 6], [1, 0.6, -7]);

  for (const side of [-1, 1]) {
    const lean = side < 0 ? [0.3, 0.7] : [-0.5, -0.7];

    const leg = joint(man, [side * 2.25, 5.4, 1.2], [-0.6, side * 0.05, 0]);
    box(leg, JEANS, [4.3, 4.5, 11], [0, 0, 4.4]);
    const shin = joint(leg, [0, 0, 9.2], [0.66, 0, 0]);
    box(shin, JEANS, [4.1, 8.6, 4.2], [0, -3.4, 0]);
    box(shin, BOOT, [4.5, 3.4, 4.8], [0, -7.4, 0.1]);
    box(shin, BOOT, [4.62, 2.1, 7.6], [0, -8.9, 1.5]);
    box(shin, SOLE, [4.7, 0.7, 7.9], [0, -10.2, 1.6]);

    const arm = joint(man, [side * 5.8, 12.7, 3], [0.15, -side * 0.1, 0]);
    box(arm, SLEEVE, [3.9, 4.1, 8.4], [0, 0, 2.9]);
    box(arm, SLEEVE, [4.1, 4.3, 3], [0, 0, -0.9]);
    const forearm = joint(man, [side * 4.8, 11.8 + lean[0], 9.6 + lean[1]], [0, side * 0.1, 0]);
    box(forearm, SLEEVE, [8.4, 3.7, 3.8], [-side * 2.6, 0, 0]);
    box(forearm, SKIN, [2.4, 2.7, 3], [-side * 7.6, -0.1, 0], {}, flat);
  }

  return {
    object: man,
    cigarette,
    update(time) {
      const drag = Math.max(0, Math.sin(time * 0.75)) ** 6;
      torso.scale.y = 1 + Math.sin(time * 1.5) * 0.008;
      head.rotation.x = -0.34 - drag * 0.06;
      coal.color.setRGB(1.1 + drag * 0.9, 0.22 + drag * 0.4, 0.05 + drag * 0.08);
      ember.intensity = 0.5 + drag * 1.6 + Math.sin(time * 11) * 0.08;
    },
  };
}
