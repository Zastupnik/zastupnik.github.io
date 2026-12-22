import * as THREE from '../../vendor/three.module.min.js';
import { createCharacter } from './character.js';
import { createBridge, createLedge, createPylon, createTowers, createWall, createWasteland } from './scenery.js';
import { motionFragment, skyFragment, skyVertex, tapeFragment, tapeVertex } from './shaders.js';
import { seededRandom } from './voxels.js';
import { createRain, createSmoke } from './weather.js';

const NAME_FONT = '"Press Start 2P"';
const CAMERA_Z = 15;

function createSky() {
  const uniforms = { time: { value: 0 }, aspect: { value: 1 }, horizon: { value: 0.36 }, sun: { value: 0.6 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: skyVertex, fragmentShader: skyFragment, depthTest: false, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { object: mesh, uniforms };
}

async function createName() {
  await Promise.race([
    document.fonts.load(`80px ${NAME_FONT}`),
    new Promise(resolve => setTimeout(resolve, 2500)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.font = `220px ${NAME_FONT}, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText('ZASTUPNIK', 1024, 140, 2020);

  const map = new THREE.CanvasTexture(canvas);
  map.magFilter = THREE.NearestFilter;
  map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.125), new THREE.MeshBasicMaterial({
    map, color: new THREE.Color(1.05, 0.8, 0.74), transparent: true, fog: false, depthWrite: false, depthTest: false,
  }));
  mesh.renderOrder = 20;
  return mesh;
}

function createScreenPass(uniforms, fragmentShader) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: tapeVertex, fragmentShader, depthTest: false,
  }));
  quad.frustumCulled = false;
  return { uniforms, scene: new THREE.Scene().add(quad), camera: new THREE.Camera() };
}

function createTape() {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
  const uniforms = {
    frame: { value: target.texture },
    motion: { value: null },
    red: { value: 0 },
    time: { value: 0 },
    size: { value: new THREE.Vector2() },
    fade: { value: 1 },
  };
  return { target, ...createScreenPass(uniforms, tapeFragment) };
}

// feeds the red mode, does nothing the rest of the time
function createMotion(frame) {
  const options = { type: THREE.HalfFloatType, depthBuffer: false };
  let [current, previous] = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, options));
  const pass = createScreenPass({
    frame: { value: frame },
    previous: { value: null },
    rate: { value: 1 },
    decay: { value: 1 },
    reset: { value: 1 },
  }, motionFragment);
  let running = false;

  return {
    resize(width, height) {
      current.setSize(width, height);
      previous.setSize(width, height);
      running = false;
    },
    stop() {
      running = false;
    },
    update(renderer, delta) {
      [current, previous] = [previous, current];
      pass.uniforms.previous.value = previous.texture;
      pass.uniforms.rate.value = THREE.MathUtils.clamp(1 / (60 * delta), 0.5, 4);
      pass.uniforms.decay.value = 0.5 ** (delta / 0.3);
      pass.uniforms.reset.value = running ? 0 : 1;
      running = true;
      renderer.setRenderTarget(current);
      renderer.render(pass.scene, pass.camera);
      return current.texture;
    },
  };
}

function pointLight(color, intensity, distance, decay, position) {
  const light = new THREE.PointLight(color, intensity, distance, decay);
  light.position.set(...position);
  return light;
}

function directionalLight(color, intensity, position) {
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(...position);
  return light;
}

export async function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the tape shader applies gamma itself
  const random = seededRandom(7);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#2a1a22', 26, 125);

  const sky = createSky();
  const towers = createTowers();
  const bridge = createBridge();
  const pylon = createPylon();
  const wall = createWall();
  const wasteland = createWasteland(random);
  const man = createCharacter(random);
  const smoke = createSmoke();
  const rain = createRain(random);
  const name = await createName();
  const tape = createTape();
  const motion = createMotion(tape.target.texture);

  const front = new THREE.Group().add(
    wall, createLedge(), man.object, smoke.object,
    pointLight('#ff6236', 70, 14, 1.6, [4.2, 5.4, -3]),
    pointLight('#e6cfcb', 82, 16, 1.7, [3.4, 4.6, 6]),
  );
  scene.add(
    sky.object, towers, bridge, pylon, wasteland, front, rain.object, name,
    new THREE.HemisphereLight('#75566a', '#130b10', 1.25),
    directionalLight('#ff5a2c', 2.6, [12, 7, -30]),
    directionalLight('#8c86b8', 0.75, [-14, 16, 20]),
  );

  let quality = 1;

  function resize() {
    if (!canvas.clientWidth) return; // hidden while PLAY runs
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5) * (width > 1500 ? 0.8 : 1) * quality;
    const pixels = [Math.round(width * scale), Math.round(height * scale)];
    renderer.setSize(...pixels, false);
    tape.target.setSize(...pixels);
    motion.resize(...pixels);
    tape.uniforms.size.value.set(width, height);

    const narrow = width / height < 0.95;
    camera.aspect = width / height;
    camera.fov = narrow ? 48 : 36;
    camera.updateProjectionMatrix();
    sky.uniforms.aspect.value = camera.aspect;
    sky.uniforms.sun.value = narrow ? 0.55 : 0.6;

    // positions follow the visible half width at each depth
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const half = z => (CAMERA_Z - z) * tan * camera.aspect;
    front.position.x = -half(0) * (narrow ? 0.42 : 0.56);
    man.object.position.set(narrow ? 0.1 : 0.6, 0, 0.1);
    wall.position.x = narrow ? -1.5 : 2.3 - half(0) * 0.44;
    towers.position.set(half(-62) * (narrow ? 0.22 : 0.42), -1, -62);
    towers.scale.setScalar(narrow ? 0.78 : 0.76);
    bridge.position.set(narrow ? -2 : half(-34) * 0.02, -0.8, -34);
    bridge.rotation.y = -0.13;
    pylon.position.set(half(-46) * (narrow ? -0.55 : -0.12), -0.6, -46);
    name.position.set(narrow ? 0 : half(-100) * 0.06, narrow ? 41 : 32.5, -100);
    name.scale.setScalar(half(-100) * 2 * (narrow ? 0.9 : 0.74));
  }

  const tip = new THREE.Vector3();
  const horizon = new THREE.Vector3();

  function render(time, { lookX = 0, lookY = 0, scroll = 0, fade = 1, red = 0, delta = 1 / 60 } = {}) {
    camera.position.set(lookX * 1.5, 3.7 - lookY * 0.6 + scroll * 2.5, CAMERA_Z);
    camera.lookAt(lookX * 0.4, 4.35 + scroll * 1.2, -20);
    camera.updateMatrixWorld();

    sky.uniforms.horizon.value = horizon.set(0, 0, -300).project(camera).y * 0.5 + 0.5;
    sky.uniforms.time.value = time;
    tape.uniforms.time.value = time % 600;
    tape.uniforms.fade.value = fade;
    tape.uniforms.red.value = red;

    man.update(time);
    man.cigarette.localToWorld(tip.set(0, 0.5, 4.8));
    smoke.update(time, front.worldToLocal(tip));
    rain.update(time);

    renderer.setRenderTarget(tape.target);
    renderer.render(scene, camera);
    if (red > 0) tape.uniforms.motion.value = motion.update(renderer, delta);
    else motion.stop();
    renderer.setRenderTarget(null);
    renderer.render(tape.scene, tape.camera);
  }

  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector2();

  function hitsMan(x, y) {
    const box = canvas.getBoundingClientRect();
    point.set((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2);
    raycaster.setFromCamera(point, camera);
    return raycaster.intersectObject(man.object).length > 0;
  }

  // returns false once the picture is already at its smallest
  function lowerQuality() {
    if (quality <= 0.55) return false;
    quality -= 0.2;
    resize();
    return true;
  }

  resize();
  return { resize, render, lowerQuality, hitsMan };
}
