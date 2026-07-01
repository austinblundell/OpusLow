import * as THREE from 'three';

export const BALL_RADIUS = 0.1213; // ~24.3cm diameter (size 7)

function makeBallTexture() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');

  // base orange with subtle radial shading
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#e8752a');
  g.addColorStop(0.5, '#d9621d');
  g.addColorStop(1, '#c4531a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // pebbled texture speckle
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * s, y = Math.random() * s;
    ctx.fillStyle = `rgba(90,40,10,${Math.random() * 0.10})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // seams (black) — texture is equirectangular on the sphere
  ctx.strokeStyle = '#161311';
  ctx.lineWidth = s * 0.012;
  ctx.lineCap = 'round';

  // vertical seam (a meridian) at u=0.25 and u=0.75
  for (const u of [0.25, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(u * s, 0);
    ctx.lineTo(u * s, s);
    ctx.stroke();
  }
  // horizontal seam (equator)
  ctx.beginPath();
  ctx.moveTo(0, s * 0.5);
  ctx.lineTo(s, s * 0.5);
  ctx.stroke();
  // two curved seams
  for (const off of [0, 0.5]) {
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const y = s * (0.5 + 0.32 * Math.sin((u + off) * Math.PI * 2));
      if (i === 0) ctx.moveTo(u * s, y); else ctx.lineTo(u * s, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class Ball {
  constructor() {
    const geo = new THREE.SphereGeometry(BALL_RADIUS, 48, 32);
    const mat = new THREE.MeshStandardMaterial({
      map: makeBallTexture(),
      roughness: 0.62,
      metalness: 0.0,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.held = true;
    this.scored = false;
    this.touchedRim = false;
    this.touchedBoard = false;
    this.lastY = 0;
    this._q = new THREE.Quaternion();
  }

  setHeld(p) {
    this.held = true;
    this.pos.copy(p);
    this.vel.set(0, 0, 0);
    this.angVel.set(0, 0, 0);
    this.scored = false;
    this.mesh.position.copy(p);
  }

  launch(velocity, spin) {
    this.held = false;
    this.vel.copy(velocity);
    this.angVel.copy(spin || new THREE.Vector3());
    this.scored = false;
    this.touchedRim = false;
    this.touchedBoard = false;
    this.lastY = this.pos.y;
  }

  // Fixed-step physics integration with collisions against provided colliders.
  step(dt, world) {
    if (this.held) return;

    const G = 9.81;
    this.lastY = this.pos.y;

    // integrate
    this.vel.y -= G * dt;
    this.pos.addScaledVector(this.vel, dt);

    // --- floor ---
    if (this.pos.y < BALL_RADIUS) {
      this.pos.y = BALL_RADIUS;
      if (this.vel.y < 0) this.vel.y = -this.vel.y * 0.62;
      this.vel.x *= 0.8;
      this.vel.z *= 0.8;
      if (Math.abs(this.vel.y) < 0.6) this.vel.y = 0;
    }

    // --- walls / out-of-bounds soft bounds ---
    const L = world.bounds.x, W = world.bounds.z;
    if (Math.abs(this.pos.x) > L - BALL_RADIUS) {
      this.pos.x = Math.sign(this.pos.x) * (L - BALL_RADIUS);
      this.vel.x *= -0.5;
    }
    if (Math.abs(this.pos.z) > W - BALL_RADIUS) {
      this.pos.z = Math.sign(this.pos.z) * (W - BALL_RADIUS);
      this.vel.z *= -0.5;
    }

    // --- hoops ---
    for (const hoop of world.hoops) {
      this._collideBackboard(hoop.backboard);
      this._collideRim(hoop.rimCenter, hoop.rimRadius, hoop.rimTube);
    }

    // spin -> visual rotation, also derive some magnus-free roll
    const angle = this.angVel.length() * dt;
    if (angle > 1e-6) {
      this._q.setFromAxisAngle(this.angVel.clone().normalize(), angle);
      this.mesh.quaternion.premultiply(this._q);
    }
    this.angVel.multiplyScalar(0.995);

    this.mesh.position.copy(this.pos);
  }

  _collideBackboard(bb) {
    // sphere vs axis-aligned box (thin in X)
    const dx = this.pos.x - bb.x;
    const dy = this.pos.y - bb.y;
    const dz = this.pos.z - bb.z;
    const cx = THREE.MathUtils.clamp(dx, -bb.halfT, bb.halfT);
    const cy = THREE.MathUtils.clamp(dy, -bb.halfH, bb.halfH);
    const cz = THREE.MathUtils.clamp(dz, -bb.halfW, bb.halfW);
    const nx = dx - cx, ny = dy - cy, nz = dz - cz;
    const d2 = nx * nx + ny * ny + nz * nz;
    if (d2 < BALL_RADIUS * BALL_RADIUS && d2 > 1e-9) {
      const d = Math.sqrt(d2);
      const inv = 1 / d;
      const n = new THREE.Vector3(nx * inv, ny * inv, nz * inv);
      this.pos.addScaledVector(n, BALL_RADIUS - d);
      this.touchedBoard = true;
      const vn = this.vel.dot(n);
      if (vn < 0) this.vel.addScaledVector(n, -vn * 1.55); // restitution ~0.55
    }
  }

  _collideRim(center, R, tube) {
    // nearest point on the rim circle (in XZ plane at center.y)
    const dx = this.pos.x - center.x;
    const dz = this.pos.z - center.z;
    const horiz = Math.hypot(dx, dz);
    if (horiz < 1e-6) return;
    const ringX = center.x + (dx / horiz) * R;
    const ringZ = center.z + (dz / horiz) * R;
    const toBall = new THREE.Vector3(
      this.pos.x - ringX,
      this.pos.y - center.y,
      this.pos.z - ringZ
    );
    const d = toBall.length();
    const minD = BALL_RADIUS + tube;
    if (d < minD && d > 1e-6) {
      this.touchedRim = true;
      const n = toBall.multiplyScalar(1 / d);
      this.pos.addScaledVector(n, minD - d);
      const vn = this.vel.dot(n);
      if (vn < 0) {
        this.vel.addScaledVector(n, -vn * 1.6); // restitution ~0.6
        this.vel.multiplyScalar(0.86);          // energy loss
      }
    }
  }
}
