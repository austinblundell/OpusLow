import * as THREE from 'three';

// Court dimensions in metres (NBA regulation-ish, scaled 1:1).
export const COURT = {
  length: 28.65,   // baseline to baseline (X axis)
  width: 15.24,    // sideline to sideline (Z axis)
  lineColor: '#f3f0e6',
  rimHeight: 3.05,
  rimRadius: 0.2286,
  rimFromBaseline: 1.575, // centre of rim from baseline
  threePointRadius: 7.24,
  threePointStraight: 6.70,
  keyWidth: 4.88,
  keyLength: 5.79,
  restBallLine: 6.4,
};

// Build a high-res canvas texture of a hardwood floor with painted markings.
function makeCourtTexture() {
  const px = 2048;
  const py = Math.round(px * (COURT.width / COURT.length));
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = py;
  const ctx = canvas.getContext('2d');

  const mx = px / COURT.length; // metres -> px scale X
  const mz = py / COURT.width;
  const cx = px / 2;
  const cz = py / 2;
  const toX = (x) => cx + x * mx;
  const toZ = (z) => cz + z * mz;

  // --- Hardwood planks ---
  const base = ctx.createLinearGradient(0, 0, 0, py);
  base.addColorStop(0, '#c98a4b');
  base.addColorStop(0.5, '#d59a58');
  base.addColorStop(1, '#c07f42');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, px, py);

  // plank rows running along the length of the court
  const plankH = py / 46;
  for (let i = 0; i < 46; i++) {
    const y = i * plankH;
    const shade = 0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1);
    ctx.fillStyle = `rgba(${120 + shade * 40 | 0}, ${80 + shade * 35 | 0}, ${40 + shade * 25 | 0}, 0.18)`;
    ctx.fillRect(0, y, px, plankH);
    // plank seam
    ctx.strokeStyle = 'rgba(60,35,15,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(px, y);
    ctx.stroke();
    // wood grain streaks
    for (let g = 0; g < 60; g++) {
      const gx = Math.random() * px;
      const gw = 20 + Math.random() * 120;
      ctx.strokeStyle = `rgba(90,55,25,${0.04 + Math.random() * 0.06})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, y + Math.random() * plankH);
      ctx.lineTo(gx + gw, y + Math.random() * plankH);
      ctx.stroke();
    }
  }

  // --- Painted markings ---
  ctx.strokeStyle = COURT.lineColor;
  ctx.fillStyle = COURT.lineColor;
  ctx.lineWidth = Math.max(3, mx * 0.05);
  ctx.lineJoin = 'round';

  const halfL = COURT.length / 2;
  const halfW = COURT.width / 2;
  const inset = 0.9; // out-of-bounds margin painted inside canvas edge

  // boundary
  ctx.strokeRect(toX(-halfL + inset), toZ(-halfW + inset),
    (COURT.length - inset * 2) * mx, (COURT.width - inset * 2) * mz);

  // half-court line
  ctx.beginPath();
  ctx.moveTo(toX(0), toZ(-halfW + inset));
  ctx.lineTo(toX(0), toZ(halfW - inset));
  ctx.stroke();

  // centre circle
  ctx.beginPath();
  ctx.arc(toX(0), toZ(0), 1.8 * mx, 0, Math.PI * 2);
  ctx.stroke();

  // per-basket markings on both ends
  for (const sign of [-1, 1]) {
    const baseX = sign * (halfL - inset);              // baseline
    const rimX = sign * (halfL - COURT.rimFromBaseline); // rim centre
    const keyFar = sign * (halfL - inset - COURT.keyLength);

    // the key / paint (filled)
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#204a86';
    const kx = Math.min(baseX, keyFar);
    ctx.fillRect(toX(kx), toZ(-COURT.keyWidth / 2),
      Math.abs(keyFar - baseX) * mx, COURT.keyWidth * mz);
    ctx.restore();
    ctx.fillStyle = COURT.lineColor;

    // key outline
    ctx.strokeRect(toX(kx), toZ(-COURT.keyWidth / 2),
      Math.abs(keyFar - baseX) * mx, COURT.keyWidth * mz);

    // free-throw circle
    ctx.beginPath();
    ctx.arc(toX(keyFar), toZ(0), 1.8 * mx, 0, Math.PI * 2);
    ctx.stroke();

    // three-point line: two straight segments + arc around rim
    const zStraight = COURT.threePointStraight / 2;
    const arcR = COURT.threePointRadius;
    // straight portions run from baseline to where arc begins
    const dx = Math.sqrt(Math.max(0, arcR * arcR - zStraight * zStraight));
    const arcStartX = rimX - sign * dx;
    ctx.beginPath();
    ctx.moveTo(toX(baseX), toZ(-zStraight));
    ctx.lineTo(toX(arcStartX), toZ(-zStraight));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX(baseX), toZ(zStraight));
    ctx.lineTo(toX(arcStartX), toZ(zStraight));
    ctx.stroke();
    // arc
    const a0 = Math.atan2(-zStraight, arcStartX - rimX);
    const a1 = Math.atan2(zStraight, arcStartX - rimX);
    ctx.beginPath();
    ctx.arc(toX(rimX), toZ(0), arcR * mx,
      sign > 0 ? a0 : a1 + Math.PI, sign > 0 ? a1 : a0 + Math.PI, sign < 0);
    ctx.stroke();

    // restricted-area semicircle under rim
    ctx.beginPath();
    ctx.arc(toX(rimX), toZ(0), 1.25 * mx,
      -Math.PI / 2, Math.PI / 2, sign < 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildCourt() {
  const group = new THREE.Group();

  const tex = makeCourtTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.0,
    envMapIntensity: 0.5,
  });
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.length, COURT.width),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // glossy clear coat plane just above for reflection sheen
  const gloss = new THREE.Mesh(
    new THREE.PlaneGeometry(COURT.length, COURT.width),
    new THREE.MeshPhysicalMaterial({
      transparent: true, opacity: 0.06, roughness: 0.08,
      metalness: 0, clearcoat: 1, color: 0xffffff,
    })
  );
  gloss.rotation.x = -Math.PI / 2;
  gloss.position.y = 0.002;
  group.add(gloss);

  return group;
}
