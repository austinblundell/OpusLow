import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

/* ------------------------------------------------------------------ *
 *  DMG-01 — 1989 Nintendo Game Boy, 3D viewer
 *  Hand-built model using Three.js primitives + extruded shapes.
 *  All dimensions are in millimetres (scaled to scene units 1:1000).
 * ------------------------------------------------------------------ */

const MM = 0.001; // 1 mm -> scene units
// Real DMG-01 footprint: ~90 x 148 x 32 mm
const W = 90 * MM;
const H = 148 * MM;
const D = 32 * MM;

// ---- Authentic DMG colour palette --------------------------------
const COL = {
  shell: 0x9a99a0, // the iconic "dirty" grey
  shellDark: 0x6f6e76,
  bezel: 0x4f4f57, // dark window surround
  screen: 0x6f7a32, // pea-green LCD background tint (handled by texture)
  glass: 0x2c3328,
  dpad: 0x18181c,
  ab: 0x8e2750, // magenta / maroon A-B buttons
  startSel: 0x6a6a72,
  text: 0x2a2a30,
  accentBlue: 0x2b2f86,
  accentRed: 0xb0223a,
};

// ------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = null;

const camera = new THREE.PerspectiveCamera(
  35,
  window.innerWidth / window.innerHeight,
  0.001,
  100
);
camera.position.set(0.02, 0.0, 0.33);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById("app").appendChild(renderer.domElement);

// ---- Lighting ----------------------------------------------------
const hemi = new THREE.HemisphereLight(0xffffff, 0x444450, 0.55);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(0.15, 0.25, 0.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.01;
keyLight.shadow.camera.far = 1;
keyLight.shadow.camera.left = -0.15;
keyLight.shadow.camera.right = 0.15;
keyLight.shadow.camera.top = 0.15;
keyLight.shadow.camera.bottom = -0.15;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xaab4ff, 0.6);
fillLight.position.set(-0.2, 0.05, 0.1);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
rimLight.position.set(-0.1, 0.1, -0.25);
scene.add(rimLight);

// ---- Ground shadow catcher --------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShadowMaterial({ opacity: 0.28 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -H / 2 - 0.012;
ground.receiveShadow = true;
scene.add(ground);

// ---- The Game Boy --------------------------------------------------
const gameboy = new THREE.Group();
scene.add(gameboy);

/* Build a rounded-rectangle Shape with the DMG's signature
 * large curve on the bottom-right corner. */
function dmgShape(w, h, r, bigR) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  // bottom edge -> bottom-right big curve
  s.lineTo(x + w - bigR, y);
  s.quadraticCurveTo(x + w, y, x + w, y + bigR);
  // right edge
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  // top edge
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  // left edge
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// --- Main shell (front half) -------------------------------------
const shellMat = new THREE.MeshStandardMaterial({
  color: COL.shell,
  roughness: 0.62,
  metalness: 0.0,
});
const shellMatDark = new THREE.MeshStandardMaterial({
  color: COL.shellDark,
  roughness: 0.7,
  metalness: 0.0,
});

const shellShape = dmgShape(W, H, 4 * MM, 22 * MM);
const bodyGeo = new THREE.ExtrudeGeometry(shellShape, {
  depth: D,
  bevelEnabled: true,
  bevelThickness: 1.2 * MM,
  bevelSize: 1.2 * MM,
  bevelSegments: 4,
  curveSegments: 24,
});
bodyGeo.center();
const body = new THREE.Mesh(bodyGeo, shellMat);
body.castShadow = true;
body.receiveShadow = true;
gameboy.add(body);

// front face plane location (z+)
const FRONT_Z = D / 2 + 1.2 * MM;

/* ---------- Screen bezel (dark recessed window) ---------- */
// The DMG screen surround sits in the upper area, slightly left-biased.
const bezelW = 64 * MM;
const bezelH = 56 * MM;
const bezelY = H / 2 - 38 * MM; // toward the top

const bezelShape = dmgShape(bezelW, bezelH, 5 * MM, 5 * MM);
const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
  depth: 3 * MM,
  bevelEnabled: true,
  bevelThickness: 0.6 * MM,
  bevelSize: 0.8 * MM,
  bevelSegments: 3,
  curveSegments: 16,
});
bezelGeo.center();
const bezelMat = new THREE.MeshStandardMaterial({
  color: COL.bezel,
  roughness: 0.45,
  metalness: 0.05,
});
const bezel = new THREE.Mesh(bezelGeo, bezelMat);
bezel.position.set(0, bezelY, FRONT_Z - 0.5 * MM);
bezel.castShadow = true;
gameboy.add(bezel);

/* ---------- The LCD screen (static game image) ---------- */
// DMG visible LCD is ~47 x 43 mm (160x144 px, but framed).
const lcdW = 47 * MM;
const lcdH = 43 * MM;
const screenTexture = makeGameScreenTexture();
const lcdMat = new THREE.MeshStandardMaterial({
  map: screenTexture,
  emissive: 0xffffff,
  emissiveMap: screenTexture,
  emissiveIntensity: 0.85,
  roughness: 0.4,
  metalness: 0.0,
});
const lcd = new THREE.Mesh(new THREE.PlaneGeometry(lcdW, lcdH), lcdMat);
lcd.position.set(0, bezelY + 1.5 * MM, FRONT_Z + 2.0 * MM);
gameboy.add(lcd);

// Glossy glass cover over the LCD
const glass = new THREE.Mesh(
  new THREE.PlaneGeometry(bezelW - 6 * MM, bezelH - 14 * MM),
  new THREE.MeshPhysicalMaterial({
    color: 0x556b2f,
    roughness: 0.12,
    metalness: 0.0,
    transmission: 0.0,
    transparent: true,
    opacity: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  })
);
glass.position.set(0, bezelY + 1.5 * MM, FRONT_Z + 2.6 * MM);
gameboy.add(glass);

/* ---------- Bezel printed text + power indicator ---------- */
const bezelLabel = makeBezelLabelTexture();
const bezelLabelMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(bezelW - 2 * MM, bezelH - 2 * MM),
  new THREE.MeshBasicMaterial({
    map: bezelLabel,
    transparent: true,
    depthWrite: false,
  })
);
bezelLabelMesh.position.set(0, bezelY, FRONT_Z + 2.3 * MM);
gameboy.add(bezelLabelMesh);

// Red power LED (lit, since screen is on)
const led = new THREE.Mesh(
  new THREE.CircleGeometry(1.4 * MM, 24),
  new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2222,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  })
);
led.position.set(-bezelW / 2 + 6 * MM, bezelY - 8 * MM, FRONT_Z + 1.0 * MM);
gameboy.add(led);
const ledGlow = new THREE.PointLight(0xff3333, 0.05, 0.03);
ledGlow.position.copy(led.position).setZ(FRONT_Z + 4 * MM);
gameboy.add(ledGlow);

/* ---------- Nintendo / GAME BOY logo strip ---------- */
const logoTex = makeLogoTexture();
const logo = new THREE.Mesh(
  new THREE.PlaneGeometry(56 * MM, 12 * MM),
  new THREE.MeshBasicMaterial({
    map: logoTex,
    transparent: true,
    depthWrite: false,
  })
);
logo.position.set(0, bezelY - bezelH / 2 - 7 * MM, FRONT_Z + 0.6 * MM);
gameboy.add(logo);

/* ---------- D-Pad ---------- */
const dpad = makeDpad();
dpad.position.set(-26 * MM, -40 * MM, FRONT_Z);
gameboy.add(dpad);

/* ---------- A / B buttons ---------- */
const abMat = new THREE.MeshStandardMaterial({
  color: COL.ab,
  roughness: 0.4,
  metalness: 0.0,
});
function roundButton(r, h) {
  const g = new THREE.CylinderGeometry(r, r * 0.95, h, 32);
  const m = new THREE.Mesh(g, abMat);
  m.rotation.x = Math.PI / 2;
  m.castShadow = true;
  return m;
}
const btnA = roundButton(5.2 * MM, 4 * MM);
btnA.position.set(30 * MM, -36 * MM, FRONT_Z + 1 * MM);
gameboy.add(btnA);
const btnB = roundButton(5.2 * MM, 4 * MM);
btnB.position.set(17 * MM, -42 * MM, FRONT_Z + 1 * MM);
gameboy.add(btnB);

// A / B labels
gameboy.add(makeLetterLabel("A", 31.5 * MM, -28 * MM));
gameboy.add(makeLetterLabel("B", 18.5 * MM, -34 * MM));

/* ---------- Start / Select buttons ---------- */
const ssMat = new THREE.MeshStandardMaterial({
  color: COL.startSel,
  roughness: 0.55,
});
function pill() {
  const g = new RoundedBoxGeometry(10 * MM, 3.4 * MM, 2.2 * MM, 4, 1 * MM);
  const m = new THREE.Mesh(g, ssMat);
  m.rotation.z = -0.32; // angled like the real thing
  m.castShadow = true;
  return m;
}
const select = pill();
select.position.set(-10 * MM, -62 * MM, FRONT_Z + 0.4 * MM);
gameboy.add(select);
const start = pill();
start.position.set(7 * MM, -62 * MM, FRONT_Z + 0.4 * MM);
gameboy.add(start);
gameboy.add(makeLetterLabel("SELECT", -10 * MM, -67 * MM, 4 * MM));
gameboy.add(makeLetterLabel("START", 7 * MM, -67 * MM, 4 * MM));

/* ---------- Speaker grille (bottom-right, diagonal dots) ---------- */
const speaker = makeSpeaker();
speaker.position.set(28 * MM, -58 * MM, FRONT_Z - 0.3 * MM);
speaker.rotation.z = -Math.PI / 4;
gameboy.add(speaker);

/* ---------- Power switch (top, slider) ---------- */
const powerGroove = new THREE.Mesh(
  new RoundedBoxGeometry(16 * MM, 5 * MM, 2 * MM, 3, 1 * MM),
  shellMatDark
);
powerGroove.position.set(-W / 2 + 14 * MM, H / 2 - 3 * MM, FRONT_Z - 1 * MM);
gameboy.add(powerGroove);
const powerSlider = new THREE.Mesh(
  new RoundedBoxGeometry(5 * MM, 4 * MM, 3 * MM, 2, 1 * MM),
  new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.5 })
);
// slider pushed to the right = ON
powerSlider.position.set(-W / 2 + 17 * MM, H / 2 - 3 * MM, FRONT_Z + 0.5 * MM);
gameboy.add(powerSlider);
gameboy.add(makeLetterLabel("◄OFF·ON►", -W / 2 + 14 * MM, H / 2 - 7.5 * MM, 3 * MM));

/* ---------- Volume wheel (right side) ---------- */
const volume = new THREE.Mesh(
  new THREE.CylinderGeometry(6 * MM, 6 * MM, 5 * MM, 24),
  new THREE.MeshStandardMaterial({ color: 0x55555c, roughness: 0.5 })
);
volume.rotation.z = Math.PI / 2;
volume.position.set(W / 2 - 1 * MM, H / 2 - 30 * MM, 0);
gameboy.add(volume);

/* ---------- Contrast wheel (left side) ---------- */
const contrast = volume.clone();
contrast.position.set(-W / 2 + 1 * MM, H / 2 - 30 * MM, 0);
gameboy.add(contrast);

/* ---------- Cartridge ridge & detail on back ---------- */
const backPlate = new THREE.Mesh(
  new THREE.PlaneGeometry(W - 8 * MM, H - 8 * MM),
  new THREE.MeshStandardMaterial({ color: COL.shellDark, roughness: 0.75 })
);
backPlate.position.set(0, 0, -D / 2 - 1.3 * MM);
backPlate.rotation.y = Math.PI;
gameboy.add(backPlate);

// Battery cover suggestion on back
const battCover = new THREE.Mesh(
  new RoundedBoxGeometry(40 * MM, 30 * MM, 2 * MM, 3, 1.5 * MM),
  shellMat
);
battCover.position.set(0, -30 * MM, -D / 2 - 1 * MM);
gameboy.add(battCover);

/* ---------- Embossed model label bottom ---------- */
gameboy.add(makeLetterLabel("DMG-01", 0, -H / 2 + 5 * MM, 3.4 * MM, 0x55555c));

// Tilt slightly forward so the face reads as "up"
gameboy.rotation.x = -0.05;

/* ================================================================= *
 *  Texture / sub-mesh builder functions
 * ================================================================= */

// --- D-pad cross --------------------------------------------------
function makeDpad() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: COL.dpad,
    roughness: 0.5,
    metalness: 0.0,
  });
  const armL = 16 * MM;
  const armW = 6 * MM;
  const t = 3 * MM;
  const v = new THREE.Mesh(new RoundedBoxGeometry(armW, armL, t, 2, 1 * MM), mat);
  const h = new THREE.Mesh(new RoundedBoxGeometry(armL, armW, t, 2, 1 * MM), mat);
  v.castShadow = h.castShadow = true;
  g.add(v, h);
  // subtle center dimple
  const center = new THREE.Mesh(
    new THREE.CircleGeometry(2.2 * MM, 24),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.6 })
  );
  center.position.z = t / 2 + 0.01 * MM;
  g.add(center);
  return g;
}

// --- Speaker grille -----------------------------------------------
function makeSpeaker() {
  const g = new THREE.Group();
  const holeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2c31,
    roughness: 0.8,
  });
  const rows = 6;
  const cols = 6;
  const spacing = 3 * MM;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      // make it roughly circular cluster
      const dx = (j - (cols - 1) / 2) * spacing;
      const dy = (i - (rows - 1) / 2) * spacing;
      if (Math.hypot(dx, dy) > 8.5 * MM) continue;
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9 * MM, 0.9 * MM, 2 * MM, 12),
        holeMat
      );
      hole.rotation.x = Math.PI / 2;
      hole.position.set(dx, dy, 0);
      g.add(hole);
    }
  }
  return g;
}

// --- Small text labels on a transparent plane ---------------------
function makeLetterLabel(text, x, y, size = 5 * MM, color = 0x33333a) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#" + color.toString(16).padStart(6, "0");
  ctx.font = "bold 64px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const aspect = c.width / c.height;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size * aspect, size),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.position.set(x, y, FRONT_Z + 0.5 * MM);
  return mesh;
}

// --- "Nintendo GAME BOY" logo ------------------------------------
function makeLogoTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  // "Nintendo" cursive-ish (approximation)
  ctx.fillStyle = "#2a2a30";
  ctx.font = "italic bold 84px Georgia, serif";
  ctx.textBaseline = "middle";
  ctx.fillText("Nintendo", 30, 70);
  // GAME BOY blocky
  ctx.font = "900 96px Arial Black, Arial";
  ctx.fillStyle = "#2a2a30";
  ctx.fillText("GAME BOY", 30, 165);
  // small TM
  ctx.font = "bold 34px Arial";
  ctx.fillText("™", 760, 130);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Bezel printed text "DOT MATRIX WITH STEREO SOUND" -----------
function makeBezelLabelTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 900;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  // The "DOT MATRIX WITH STEREO SOUND" runs just under the LCD.
  ctx.fillStyle = "#c9c9d2";
  ctx.font = "italic bold 30px Arial";
  ctx.textAlign = "center";
  ctx.fillText("DOT MATRIX WITH STEREO SOUND", c.width / 2, 770);
  // decorative blue->red stripe (Game Boy bezel accent)
  const grd = ctx.createLinearGradient(300, 0, 720, 0);
  grd.addColorStop(0, "#2b2f86");
  grd.addColorStop(1, "#b0223a");
  ctx.fillStyle = grd;
  ctx.fillRect(300, 815, 420, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ================================================================= *
 *  The static "game being played" screen
 *  Rendered in the classic 4-shade DMG green palette.
 *  Scene: a Super-Mario-Land-style platformer frame.
 * ================================================================= */
function makeGameScreenTexture() {
  const PX = 160;
  const PY = 144;
  const scale = 4;
  const c = document.createElement("canvas");
  c.width = PX * scale;
  c.height = PY * scale;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  // DMG 4-tone green palette (lightest -> darkest)
  const P = ["#9bbc0f", "#8bac0f", "#306230", "#0f380f"];
  const px = (x, y, w, h, tone) => {
    ctx.fillStyle = P[tone];
    ctx.fillRect(x * scale, y * scale, w * scale, h * scale);
  };

  // sky
  px(0, 0, PX, PY, 0);

  // far clouds (tone 1)
  const cloud = (cx, cy) => {
    px(cx, cy, 14, 4, 1);
    px(cx + 3, cy - 3, 8, 4, 1);
    px(cx - 3, cy + 1, 4, 3, 1);
  };
  cloud(20, 18);
  cloud(95, 28);
  cloud(130, 14);

  // distant hills (tone 1)
  for (let x = 0; x < PX; x++) {
    const hy = Math.round(8 * Math.sin(x / 18) + 8 * Math.cos(x / 7));
    px(x, 92 + hy, 1, 40, 1);
  }

  // ground band (tone 2) with top crust (tone 3)
  px(0, 116, PX, 4, 3);
  px(0, 120, PX, PY - 120, 2);
  // brick texture on ground
  for (let y = 122; y < PY; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 4); x < PX; x += 8) {
      px(x, y, 1, 4, 3);
    }
  }

  // a couple of pipes (tone 3 body, tone 0 highlight)
  const pipe = (x, h) => {
    px(x, 116 - h, 16, h, 3);
    px(x - 1, 116 - h, 18, 5, 3);
    px(x + 1, 116 - h + 1, 3, 3, 1);
  };
  pipe(112, 22);
  pipe(40, 14);

  // floating brick blocks (tone 3 outline, tone 1 fill) with a "?" block
  const block = (x, y, q) => {
    px(x, y, 12, 12, 3);
    px(x + 1, y + 1, 10, 10, 1);
    if (q) {
      px(x + 5, y + 3, 2, 4, 3);
      px(x + 5, y + 8, 2, 2, 3);
    }
  };
  block(60, 64, false);
  block(72, 64, true);
  block(84, 64, false);

  // ---- The hero sprite (Mario-ish), tone 3 + tone 0 ----
  const hx = 30;
  const hy = 96;
  // hat
  px(hx + 2, hy, 8, 3, 3);
  px(hx + 1, hy + 3, 10, 2, 3);
  // face
  px(hx + 3, hy + 5, 7, 5, 1);
  px(hx + 7, hy + 6, 2, 2, 3); // eye
  px(hx + 9, hy + 7, 2, 3, 3); // nose/mustache
  // body / overalls
  px(hx + 2, hy + 10, 10, 6, 3);
  px(hx + 4, hy + 11, 6, 4, 1);
  // arms
  px(hx, hy + 11, 2, 4, 3);
  px(hx + 12, hy + 11, 2, 4, 3);
  // legs
  px(hx + 3, hy + 16, 3, 4, 3);
  px(hx + 8, hy + 16, 3, 4, 3);

  // ---- a little enemy (Goomba-ish) ----
  const ex = 96;
  const ey = 108;
  px(ex, ey, 10, 6, 3);
  px(ex + 1, ey + 1, 8, 3, 1);
  px(ex + 2, ey + 2, 2, 2, 3);
  px(ex + 6, ey + 2, 2, 2, 3);
  px(ex, ey + 6, 3, 2, 3);
  px(ex + 7, ey + 6, 3, 2, 3);

  // ---- a coin ----
  px(54, 80, 4, 6, 3);
  px(55, 81, 2, 4, 1);

  // ---- HUD text (score / coins / world / time) ----
  ctx.fillStyle = P[3];
  ctx.font = `${7 * scale}px monospace`;
  ctx.textBaseline = "top";
  ctx.fillText("MARIO", 6 * scale, 5 * scale);
  ctx.fillText("000350", 6 * scale, 13 * scale);
  ctx.fillText("x05", 70 * scale, 5 * scale);
  ctx.fillText("WORLD", 108 * scale, 5 * scale);
  ctx.fillText("1-1", 116 * scale, 13 * scale);
  ctx.fillText("TIME", 138 * scale, 5 * scale);
  ctx.fillText("287", 140 * scale, 13 * scale);

  // subtle scanline / LCD pixel-grid shading
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = "#0f380f";
  for (let y = 0; y < c.height; y += scale) {
    ctx.fillRect(0, y, c.width, 1);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/* ================================================================= *
 *  Controls + render loop
 * ================================================================= */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.9;
controls.minDistance = 0.1;
controls.maxDistance = 0.6;
controls.target.set(0, 0, 0);
controls.update();

// gentle auto-spin until the user interacts
let autoSpin = true;
controls.addEventListener("start", () => (autoSpin = false));

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  if (autoSpin) gameboy.rotation.y += 0.0035;
  controls.update();
  renderer.render(scene, camera);
}
animate();

// hide loader once first frame is up
requestAnimationFrame(() => {
  const l = document.getElementById("loader");
  if (l) {
    l.classList.add("hidden");
    setTimeout(() => l.remove(), 700);
  }
});
