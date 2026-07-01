import * as THREE from 'three';
import { COURT, buildCourt } from './court.js';
import { buildHoop } from './hoop.js';
import { Ball, BALL_RADIUS } from './ball.js';
import { createRenderer, createScene, addLighting, buildArena } from './scene.js';
import { Input } from './controls.js';

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
const app = document.getElementById('app');
const renderer = createRenderer();
app.appendChild(renderer.domElement);

const scene = createScene();
addLighting(scene);
buildArena(scene);
scene.add(buildCourt());

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);

// Hoops at both ends. Player shoots at the +X hoop.
const hoopPos = buildHoop(1);
const hoopNeg = buildHoop(-1);
scene.add(hoopPos.group, hoopNeg.group);
const targetHoop = hoopPos;

const world = {
  bounds: new THREE.Vector3(COURT.length / 2 + 1.5, 0, COURT.width / 2 + 1.5),
  hoops: [hoopPos, hoopNeg],
};

// ---------------------------------------------------------------------------
// Player avatar (simple stylised figure)
// ---------------------------------------------------------------------------
const player = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.7 });
const jersey = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 });
const shorts = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.7 });

const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 6, 12), jersey);
torso.position.y = 1.15; torso.castShadow = true; player.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), skin);
head.position.y = 1.62; head.castShadow = true; player.add(head);
const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.3, 6, 12), shorts);
hips.position.y = 0.72; hips.castShadow = true; player.add(hips);
for (const sx of [-1, 1]) {
  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.6, 6, 10), skin);
  leg.position.set(sx * 0.11, 0.35, 0); leg.castShadow = true; player.add(leg);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.5, 6, 10), skin);
  arm.position.set(sx * 0.32, 1.2, 0); arm.castShadow = true; player.add(arm);
}
scene.add(player);

const playerPos = new THREE.Vector3(-4, 0, 1.5);
const RELEASE_HEIGHT = 2.05;

// ---------------------------------------------------------------------------
// Ball
// ---------------------------------------------------------------------------
const ball = new Ball();
scene.add(ball.mesh);

// Trajectory preview line
const trajGeo = new THREE.BufferGeometry();
const TRAJ_POINTS = 40;
trajGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAJ_POINTS * 3), 3));
const trajLine = new THREE.Line(trajGeo, new THREE.LineDashedMaterial({
  color: 0xffd23f, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.8,
}));
scene.add(trajLine);

// ---------------------------------------------------------------------------
// Input & game state
// ---------------------------------------------------------------------------
const input = new Input(renderer.domElement);

const state = {
  score: 0,
  streak: 0,
  power: 0,
  cameraMode: 0,      // 0 = shooter, 1 = broadcast
  shotClock: 24,
  shotDistance: 0,
  awaitingReset: 0,   // seconds until auto reset (>0 means ball in flight resolved)
  ballLive: false,
};

const forward = new THREE.Vector3();      // horizontal dir player -> rim
const releasePoint = new THREE.Vector3();

function computeForward() {
  forward.set(targetHoop.rimCenter.x - playerPos.x, 0, targetHoop.rimCenter.z - playerPos.z).normalize();
}

function computeReleasePoint() {
  releasePoint.copy(playerPos).addScaledVector(forward, 0.28);
  releasePoint.y = RELEASE_HEIGHT;
}

// Build the launch velocity from current aim + power.
function aimVelocity() {
  const yawOffset = input.mouseX * THREE.MathUtils.degToRad(14);
  const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(52, 33, (input.mouseY + 1) / 2));
  const dir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yawOffset);
  const speed = THREE.MathUtils.lerp(6.2, 13.5, state.power);
  const up = new THREE.Vector3(0, 1, 0);
  const v = dir.multiplyScalar(Math.cos(pitch)).add(up.multiplyScalar(Math.sin(pitch)));
  return v.multiplyScalar(speed);
}

function updateTrajectory() {
  const v = aimVelocity();
  const p = releasePoint.clone();
  const g = 9.81;
  const dt = 0.05;
  const arr = trajGeo.attributes.position.array;
  for (let i = 0; i < TRAJ_POINTS; i++) {
    arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z;
    v.y -= g * dt;
    p.addScaledVector(v, dt);
    if (p.y < BALL_RADIUS) { // clamp remaining to floor
      for (let j = i + 1; j < TRAJ_POINTS; j++) {
        arr[j * 3] = p.x; arr[j * 3 + 1] = BALL_RADIUS; arr[j * 3 + 2] = p.z;
      }
      break;
    }
  }
  trajGeo.attributes.position.needsUpdate = true;
  trajLine.computeLineDistances();
}

function shoot() {
  const v = aimVelocity();
  ball.pos.copy(releasePoint);
  // backspin around the axis perpendicular to travel (right-hand rule)
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize();
  ball.launch(v, right.multiplyScalar(-16));
  state.shotDistance = releasePoint.distanceTo(targetHoop.rimCenter);
  state.ballLive = true;
  state.awaitingReset = 0;
}

function resetBall() {
  computeForward();
  computeReleasePoint();
  ball.setHeld(releasePoint);
  state.ballLive = false;
  state.awaitingReset = 0;
  state.shotClock = 24;
}

// ---------------------------------------------------------------------------
// HUD helpers
// ---------------------------------------------------------------------------
const el = {
  score: document.getElementById('score'),
  streak: document.getElementById('streak'),
  clock: document.getElementById('shot-clock'),
  powerWrap: document.getElementById('power-wrap'),
  powerFill: document.getElementById('power-fill'),
  message: document.getElementById('message'),
};

let msgTimer = 0;
function showMessage(text, color) {
  el.message.textContent = text;
  el.message.style.color = color || '#fff';
  el.message.classList.add('show');
  msgTimer = 1.4;
}

function onScore() {
  const pts = state.shotDistance > COURT.threePointRadius - 0.3 ? 3 : 2;
  state.score += pts;
  state.streak += 1;
  const swish = !ball.touchedRim && !ball.touchedBoard;
  el.score.textContent = state.score;
  el.streak.textContent = state.streak;
  if (swish) showMessage('SWISH!', '#38d16a');
  else if (ball.touchedBoard && ball.touchedRim) showMessage('BANK!', '#ffd23f');
  else showMessage(pts === 3 ? 'THREE!' : 'SCORE!', '#ff7a1a');
  ball.scored = true; // mark handled
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
const camTarget = new THREE.Vector3();
const camDesired = new THREE.Vector3();

function updateCamera(dt) {
  if (state.cameraMode === 0) {
    // Behind the shooter, looking toward the hoop
    camDesired.copy(playerPos)
      .addScaledVector(forward, -4.2)
      .add(new THREE.Vector3(0, 2.6, 0));
    camTarget.copy(playerPos).addScaledVector(forward, 6).add(new THREE.Vector3(0, 1.8, 0));
    if (state.ballLive) camTarget.lerp(ball.pos, 0.35);
  } else {
    // Broadcast sideline
    camDesired.set(0, 9, COURT.width / 2 + 9);
    camTarget.copy(targetHoop.rimCenter).multiplyScalar(0.6);
    camTarget.y = 2;
  }
  const k = 1 - Math.pow(0.0015, dt);
  camera.position.lerp(camDesired, k);
  const look = camera.userData.look || (camera.userData.look = new THREE.Vector3());
  look.lerp(camTarget, k);
  camera.lookAt(look);
}

// ---------------------------------------------------------------------------
// Movement
// ---------------------------------------------------------------------------
function updateMovement(dt) {
  if (state.ballLive) return; // can only move while holding the ball
  const speed = 5 * dt;
  const move = new THREE.Vector3();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), forward).normalize();
  if (input.keys.has('w')) move.addScaledVector(forward, 1);
  if (input.keys.has('s')) move.addScaledVector(forward, -1);
  if (input.keys.has('a')) move.addScaledVector(right, 1);
  if (input.keys.has('d')) move.addScaledVector(right, -1);
  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(speed);
    playerPos.add(move);
    const lim = world.bounds;
    playerPos.x = THREE.MathUtils.clamp(playerPos.x, -lim.x + 1, targetHoop.rimCenter.x - 1);
    playerPos.z = THREE.MathUtils.clamp(playerPos.z, -lim.z + 1, lim.z - 1);
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
resetBall();
document.getElementById('loading').classList.add('hidden');

const clock = new THREE.Clock();
const FIXED = 1 / 120;
let accumulator = 0;

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);

  // input events
  if (input.consumeReset()) resetBall();
  if (input.consumeCameraToggle()) state.cameraMode = (state.cameraMode + 1) % 2;

  updateMovement(dt);
  computeForward();
  computeReleasePoint();

  // face the player toward the hoop
  player.position.copy(playerPos);
  player.rotation.y = Math.atan2(forward.x, forward.z);

  // charge power
  if (!state.ballLive && input.charging) {
    state.power = Math.min(1, state.power + dt / 1.05);
  }
  el.powerWrap.classList.toggle('active', !state.ballLive && (input.charging || state.power > 0.01));
  el.powerFill.style.width = `${state.power * 100}%`;

  // release
  if (!state.ballLive && input.consumeRelease() && state.power > 0.02) {
    shoot();
    state.power = 0;
  } else if (!input.charging && !state.ballLive && !input.releaseRequested) {
    state.power = Math.max(0, state.power - dt * 0.5);
  }

  // ball held -> follow release point
  if (!state.ballLive) {
    ball.setHeld(releasePoint);
    trajLine.visible = true;
    updateTrajectory();
  } else {
    trajLine.visible = false;
  }

  // physics substeps
  if (state.ballLive) {
    accumulator += dt;
    while (accumulator >= FIXED) {
      ball.step(FIXED, world);
      accumulator -= FIXED;
      // scoring: crossed rim plane downward inside the ring
      if (!ball.scored && ball.vel.y < 0) {
        const rc = targetHoop.rimCenter;
        if (ball.lastY >= rc.y && ball.pos.y < rc.y) {
          const hd = Math.hypot(ball.pos.x - rc.x, ball.pos.z - rc.z);
          if (hd < targetHoop.rimRadius * 0.92) onScore();
        }
      }
    }

    // shot clock
    state.shotClock -= dt;

    // settle / resolve
    const speed = ball.vel.length();
    const settled = ball.pos.y <= BALL_RADIUS + 0.02 && speed < 0.8;
    if (ball.scored) {
      state.awaitingReset += dt;
      if (state.awaitingReset > 1.1) resetBall();
    } else if (settled) {
      state.awaitingReset += dt;
      if (state.awaitingReset > 0.8) { state.streak = 0; el.streak.textContent = 0; resetBall(); }
    }
  }

  // shot clock display + expiry
  if (state.shotClock <= 0) {
    state.shotClock = 24;
    state.streak = 0; el.streak.textContent = 0;
    resetBall();
  }
  const secs = Math.ceil(state.shotClock);
  el.clock.textContent = secs;
  el.clock.classList.toggle('warn', secs <= 5);

  // message fade
  if (msgTimer > 0) {
    msgTimer -= dt;
    if (msgTimer <= 0) el.message.classList.remove('show');
  }

  updateCamera(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
