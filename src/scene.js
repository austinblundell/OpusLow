import * as THREE from 'three';
import { COURT } from './court.js';

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.Fog(0x05070c, 40, 90);
  return scene;
}

export function addLighting(scene) {
  const hemi = new THREE.HemisphereLight(0xbcd3ff, 0x20242e, 0.55);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(ambient);

  // Key arena light with shadows
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(6, 22, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  const s = 20;
  key.shadow.camera.left = -s;
  key.shadow.camera.right = s;
  key.shadow.camera.top = s;
  key.shadow.camera.bottom = -s;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xcad8ff, 0.5);
  fill.position.set(-12, 16, -8);
  scene.add(fill);

  // ceiling spot rig — four warm spots over the court
  const rig = new THREE.Group();
  for (const x of [-COURT.length / 4, COURT.length / 4]) {
    for (const z of [-COURT.width / 4, COURT.width / 4]) {
      const spot = new THREE.SpotLight(0xfff2dd, 90, 40, Math.PI / 5, 0.5, 1.4);
      spot.position.set(x, 16, z);
      spot.target.position.set(x, 0, z);
      rig.add(spot, spot.target);
    }
  }
  scene.add(rig);

  return { key };
}

// Simple stadium: raised stands + dark roof + LED ribbon glow.
export function buildArena(scene) {
  const group = new THREE.Group();
  const L = COURT.length, W = COURT.width;
  const apronX = L / 2 + 3;
  const apronZ = W / 2 + 3;

  // Sub-floor apron (dark surround) around the court
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(L + 24, W + 24),
    new THREE.MeshStandardMaterial({ color: 0x0b0e15, roughness: 0.9 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.01;
  apron.receiveShadow = true;
  group.add(apron);

  // Bleacher blocks on four sides (tiered boxes)
  const standMat = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.85 });
  const seatColors = [0x2a3a63, 0x7a1f28, 0x244b2e];
  function bleacher(width, depth, x, z, rotY) {
    const b = new THREE.Group();
    const tiers = 8;
    for (let i = 0; i < tiers; i++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.5, depth / tiers),
        standMat
      );
      step.position.set(0, 0.6 + i * 0.55, -(apronZ - z ? 0 : 0) - i * (depth / tiers) - depth / 2 + (depth / tiers) / 2);
      step.position.z = -(i * (depth / tiers)) - 0.5;
      step.position.y = 0.6 + i * 0.55;
      b.add(step);
      // colored seat strip (crowd suggestion)
      const seats = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.35, 0.12),
        new THREE.MeshStandardMaterial({ color: seatColors[i % seatColors.length], roughness: 0.7 })
      );
      seats.position.set(0, 0.9 + i * 0.55, step.position.z + (depth / tiers) / 2);
      b.add(seats);
    }
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    return b;
  }

  group.add(bleacher(L + 6, 9, 0, apronZ + 0.5, 0));
  group.add(bleacher(L + 6, 9, 0, -apronZ - 0.5, Math.PI));
  group.add(bleacher(W + 6, 9, apronX + 0.5, 0, -Math.PI / 2));
  group.add(bleacher(W + 6, 9, -apronX - 0.5, 0, Math.PI / 2));

  // Roof
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(L + 30, 0.5, W + 30),
    new THREE.MeshStandardMaterial({ color: 0x090b11, roughness: 1 })
  );
  roof.position.y = 20;
  group.add(roof);

  // LED ribbon (emissive strip) around upper edge
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xff7a1a, emissiveIntensity: 1.4,
  });
  const ribbonH = 14;
  const ribbons = [
    [L + 20, 0.6, 0, apronZ + 5, 0],
    [L + 20, 0.6, 0, -apronZ - 5, 0],
  ];
  for (const [w, h, x, z] of ribbons) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), ribbonMat);
    r.position.set(x, ribbonH, z);
    group.add(r);
  }

  scene.add(group);
  return group;
}
