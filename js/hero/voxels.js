import * as THREE from '../../vendor/three.module.min.js';

export function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function seededRandom(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

const cube = new THREE.BoxGeometry(1, 1, 1);

// blocks: { at: [x, y, z], size: [w, h, d], color, turn?: [x, y, z] }
export function voxels(blocks) {
  const mesh = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial(), blocks.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  blocks.forEach((block, i) => {
    dummy.position.fromArray(block.at);
    dummy.scale.fromArray(block.size);
    dummy.rotation.set(...(block.turn || [0, 0, 0]));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.set(block.color).multiplyScalar(0.8 + hash(i, block.at[1]) * 0.4));
  });

  mesh.frustumCulled = false;
  return mesh;
}

export function lines(points, color, opacity = 1) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p)));
  const material = new THREE.LineBasicMaterial({ color, opacity, transparent: opacity < 1 });
  return new THREE.LineSegments(geometry, material);
}
