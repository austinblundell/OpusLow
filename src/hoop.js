import * as THREE from 'three';
import { COURT } from './court.js';

// Builds a hoop assembly for one end. `sign` = +1 or -1 (which baseline).
// Returns { group, rimCenter (Vector3), rimRadius, rimTube, backboard (Box3-ish info), net }.
export function buildHoop(sign) {
  const group = new THREE.Group();

  const halfL = COURT.length / 2;
  const baselineX = sign * halfL;
  const rimX = sign * (halfL - COURT.rimFromBaseline);
  const rimY = COURT.rimHeight;
  const rimR = COURT.rimRadius;
  const tube = 0.018;

  // --- Support pole behind baseline ---
  const poleX = baselineX + sign * 1.2;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.5, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, rimY + 0.9, 24), poleMat);
  pole.position.set(poleX, (rimY + 0.9) / 2, 0);
  pole.castShadow = true;
  group.add(pole);

  // padded base
  const padMat = new THREE.MeshStandardMaterial({ color: 0x0d47a1, roughness: 0.8 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 1.5), padMat);
  pad.position.set(poleX, 0.55, 0);
  pad.castShadow = true;
  group.add(pad);

  // arm from pole to backboard
  const armLen = Math.abs(poleX - baselineX) + 0.35;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.12, 0.12), poleMat);
  arm.position.set((poleX + baselineX) / 2 - sign * 0.1, rimY + 0.55, 0);
  arm.castShadow = true;
  group.add(arm);

  // --- Backboard ---
  const bbW = 1.83, bbH = 1.07, bbT = 0.05;
  const bbX = baselineX - sign * 0.15;
  const bbY = rimY + 0.3;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe3ff, transparent: true, opacity: 0.28,
    roughness: 0.05, metalness: 0, transmission: 0.6,
    clearcoat: 1, side: THREE.DoubleSide,
  });
  const backboard = new THREE.Mesh(new THREE.BoxGeometry(bbT, bbH, bbW), glassMat);
  backboard.position.set(bbX, bbY, 0);
  group.add(backboard);

  // backboard frame
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4, metalness: 0.3 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(bbT * 1.1, bbH + 0.06, bbW + 0.06), frameMat);
  frame.position.copy(backboard.position);
  frame.position.x -= sign * 0.002;
  const frameHole = new THREE.Mesh(new THREE.BoxGeometry(bbT * 2, bbH - 0.12, bbW - 0.12),
    new THREE.MeshBasicMaterial({ color: 0x000000 }));
  // Instead of CSG, just draw the shooter's square with thin boxes.
  group.add(frame);
  frameHole.visible = false;

  // inner glass (covers the hole so board looks solid but translucent)
  // (frame is solid white; overlay glass slightly in front to keep transparency look)
  const innerGlass = new THREE.Mesh(new THREE.BoxGeometry(bbT * 0.4, bbH - 0.08, bbW - 0.08), glassMat);
  innerGlass.position.copy(backboard.position);
  innerGlass.position.x += sign * 0.03;
  group.add(innerGlass);

  // shooter's square (red outline)
  const sqMat = new THREE.MeshBasicMaterial({ color: 0xd32f2f });
  const sqW = 0.59, sqH = 0.45, sqT = 0.015;
  const sqX = bbX + sign * 0.028;
  const sqCY = rimY + 0.12;
  const bars = [
    [0, sqH / 2, sqW, sqT],   // top
    [0, -sqH / 2, sqW, sqT],  // bottom
    [-sqW / 2, 0, sqT, sqH],  // left
    [sqW / 2, 0, sqT, sqH],   // right
  ];
  for (const [dz, dy, w, h] of bars) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.01, h, w), sqMat);
    bar.position.set(sqX, sqCY + dy, dz);
    group.add(bar);
  }

  // --- Rim ---
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.35, metalness: 0.85 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, tube, 20, 48), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(rimX, rimY, 0);
  rim.castShadow = true;
  group.add(rim);

  // connector plate rim -> backboard
  const conn = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bbX - (rimX + sign * rimR)) + 0.05, 0.05, 0.14), rimMat);
  conn.position.set((bbX + rimX + sign * rimR) / 2, rimY, 0);
  group.add(conn);

  // --- Net ---
  const net = buildNet(rimX, rimY, rimR);
  group.add(net);

  return {
    group,
    rimCenter: new THREE.Vector3(rimX, rimY, 0),
    rimRadius: rimR,
    rimTube: tube,
    backboard: {
      x: bbX, y: bbY, z: 0,
      halfT: bbT / 2, halfH: bbH / 2, halfW: bbW / 2,
      normalSign: -sign, // board faces toward court centre
    },
    net,
  };
}

function buildNet(rimX, rimY, rimR) {
  const group = new THREE.Group();
  const segments = 12;
  const depth = 0.45;
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });

  const topR = rimR * 0.95;
  const botR = rimR * 0.55;
  const rings = 4;

  // vertical strands
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const pts = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings;
      const radius = topR * (1 - t) + botR * t;
      const wobble = Math.sin(a * 3) * 0.01 * t;
      pts.push(new THREE.Vector3(
        rimX + Math.cos(a) * (radius + wobble),
        rimY - t * depth,
        Math.sin(a) * (radius + wobble)
      ));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  // horizontal rings
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const radius = topR * (1 - t) + botR * t;
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(rimX + Math.cos(a) * radius, rimY - t * depth, Math.sin(a) * radius));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  return group;
}
