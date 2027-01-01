// «Gokart 3D» — ekte manuell 3D-styring på en bred, lettkjørt bane med myke svinger!
// - Du MÅ svinge selv med ← / → (eller A / D / mobilknapper)! Slipper du rattet, kjører bilen rett frem!
// - Lange rettstrekker og myke, vide svinger (null krappe hårnåler eller brå sjikaner).
// - Myk gressbrems og sikkerhetskant hindrer at du sitter fast eller kjører av øya.
// - 2 runder med boost-pads, bonusmynter, kjegler, ⚡ Turbo (Space) og ekte multiplayer!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

export const KART_LAPS = 2;
const TRACK_WIDTH = 12.2;
const TRACK_HALF_W = TRACK_WIDTH * 0.5;
const OFFROAD_THRESHOLD = TRACK_HALF_W + 0.3;
const BARRIER_DIST = TRACK_HALF_W + 3.0;
const KART_BASE_SPEED = 18.0;
const KART_GAS_SPEED = 23.0;
const KART_BRAKE_SPEED = 8.5;
const KART_BOOST_SPEED = 31.5;
const KART_SLOW_MULT = 0.62;
const KART_OFFROAD_MULT = 0.72;
const KART_TURN_SPEED = 2.05; // rad/s — lett og presis manuell styring!
const BOOST_DURATION = 1.1;
const SLOW_DURATION = 0.6;
const COUNTDOWN_SECONDS = 3.2;

// Bred, oversiktlig bane med lange rettstrekker og myke, vide svinger!
const TRACK_WAYPOINTS = [
  new THREE.Vector3(0, 0, 21),     // Lang, fin start-/målrettstrekke
  new THREE.Vector3(24, 0, 21),    // Rettstrekke østover
  new THREE.Vector3(38, 0, 8),     // Myk, bred sving mot nord
  new THREE.Vector3(36, 0, -14),   // Lang øst-strekke
  new THREE.Vector3(18, 0, -24),   // Myk nordøst-sving
  new THREE.Vector3(-18, 0, -24),  // Lang, rask bakstrekke
  new THREE.Vector3(-37, 0, -12),  // Myk vest-sving
  new THREE.Vector3(-34, 0, 14),   // Myk siste sving ut mot målrettstrekken!
];

const TRACK_CURVE = new THREE.CatmullRomCurve3(TRACK_WAYPOINTS, true, 'catmullrom', 0.48);
const TRACK_LENGTH = TRACK_CURVE.getLength();
const TABLE_N = 360;
const TRACK_TABLE = [];
for (let i = 0; i < TABLE_N; i += 1) {
  const u = i / TABLE_N;
  const pt = TRACK_CURVE.getPointAt(u);
  const tan = TRACK_CURVE.getTangentAt(u).normalize();
  const nx = -tan.z;
  const nz = tan.x;
  TRACK_TABLE.push({
    cx: pt.x,
    cz: pt.z,
    tx: tan.x,
    tz: tan.z,
    nx,
    nz,
    yaw: Math.atan2(tan.x, tan.z),
  });
}

export function sampleTrackPoint(u, lateralOffset = 0) {
  const wrapped = ((u % 1) + 1) % 1;
  const f = wrapped * TABLE_N;
  const i0 = Math.floor(f) % TABLE_N;
  const i1 = (i0 + 1) % TABLE_N;
  const t = f - Math.floor(f);
  const p0 = TRACK_TABLE[i0];
  const p1 = TRACK_TABLE[i1];

  const cx = p0.cx + (p1.cx - p0.cx) * t;
  const cz = p0.cz + (p1.cz - p0.cz) * t;
  let tx = p0.tx + (p1.tx - p0.tx) * t;
  let tz = p0.tz + (p1.tz - p0.tz) * t;
  const tLen = Math.hypot(tx, tz) || 1;
  tx /= tLen;
  tz /= tLen;
  const nx = -tz;
  const nz = tx;

  return {
    x: cx + nx * lateralOffset,
    z: cz + nz * lateralOffset,
    cx,
    cz,
    tx,
    tz,
    nx,
    nz,
    yaw: Math.atan2(tx, tz),
  };
}

function findNearestTrackInfo(x, z, hintIdx = -1) {
  let bestIdx = 0;
  let bestDistSq = Infinity;
  if (hintIdx >= 0) {
    // Søk i et bredt vindu rundt forrige posisjon (raskt + stabilt!)
    for (let d = -45; d <= 45; d += 1) {
      const idx = (hintIdx + d + TABLE_N) % TABLE_N;
      const p = TRACK_TABLE[idx];
      const dx = x - p.cx;
      const dz = z - p.cz;
      const ds = dx * dx + dz * dz;
      if (ds < bestDistSq) {
        bestDistSq = ds;
        bestIdx = idx;
      }
    }
  } else {
    for (let idx = 0; idx < TABLE_N; idx += 1) {
      const p = TRACK_TABLE[idx];
      const dx = x - p.cx;
      const dz = z - p.cz;
      const ds = dx * dx + dz * dz;
      if (ds < bestDistSq) {
        bestDistSq = ds;
        bestIdx = idx;
      }
    }
  }
  const tp = TRACK_TABLE[bestIdx];
  const dist = Math.sqrt(bestDistSq);
  const signedOffset = (x - tp.cx) * tp.nx + (z - tp.cz) * tp.nz;
  return { idx: bestIdx, u: bestIdx / TABLE_N, dist, signedOffset, tp };
}

function getCurvatureAt(idx) {
  const a = TRACK_TABLE[(idx - 8 + TABLE_N) % TABLE_N];
  const b = TRACK_TABLE[(idx + 8) % TABLE_N];
  return a.tx * b.tz - a.tz * b.tx;
}

function makeMat(color, roughness = 0.72, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function createDriverKart(bodyColor, appearance = null, isBot = false) {
  const root = new THREE.Group();
  const bodyMat = makeMat(bodyColor, 0.35, 0.3);
  const darkMat = makeMat(0x1e293b, 0.65, 0.2);
  const metalMat = makeMat(0xcbd5e1, 0.3, 0.7);
  const wheelMat = makeMat(0x111827, 0.85, 0.05);
  const rimMat = makeMat(0xfde047, 0.35, 0.6);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.32, 2.25), bodyMat);
  chassis.position.set(0, 0.36, 0);
  root.add(chassis);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.26, 0.62), bodyMat);
  nose.position.set(0, 0.34, 1.24);
  root.add(nose);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 0.22), darkMat);
  frontBumper.position.set(0, 0.24, 1.5);
  root.add(frontBumper);

  const podMat = makeMat(0xffffff, 0.55);
  for (const sx of [-0.76, 0.76]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.25), podMat);
    pod.position.set(sx, 0.34, 0.02);
    root.add(pod);
  }

  const spoilerStandL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.16), darkMat);
  spoilerStandL.position.set(-0.46, 0.72, -0.96);
  const spoilerStandR = spoilerStandL.clone();
  spoilerStandR.position.x = 0.46;
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.38), bodyMat);
  spoilerWing.position.set(0, 0.94, -1.0);
  root.add(spoilerStandL, spoilerStandR, spoilerWing);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const flameL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 6), flameMat);
  flameL.rotation.x = -Math.PI / 2;
  flameL.position.set(-0.34, 0.42, -1.48);
  const flameR = flameL.clone();
  flameR.position.x = 0.34;
  flameL.visible = false;
  flameR.visible = false;
  root.add(flameL, flameR);

  for (const ex of [-0.34, 0.34]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.4, 7), metalMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.42, -1.18);
    root.add(pipe);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.3, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz, isFront] of [
    [-0.86, 0.78, true],
    [0.86, 0.78, true],
    [-0.9, -0.74, false],
    [0.9, -0.74, false],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.32, wz);
    const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
    const rMesh = new THREE.Mesh(rimGeo, rimMat);
    pivot.add(wMesh, rMesh);
    root.add(pivot);
    wheels.push({ pivot, wMesh, rMesh, isFront });
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.2), darkMat);
  seat.position.set(0, 0.62, -0.44);
  const steeringPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.44, 6), metalMat);
  steeringPost.rotation.x = -0.5;
  steeringPost.position.set(0, 0.66, 0.48);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 12), darkMat);
  steeringWheel.position.set(0, 0.84, 0.36);
  steeringWheel.rotation.x = -0.35;
  root.add(seat, steeringPost, steeringWheel);

  const driverGroup = new THREE.Group();
  if (isBot) {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.4), makeMat(0x475569));
    torso.position.set(0, 0.84, -0.14);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.42), makeMat(0x94a3b8));
    head.position.set(0, 1.32, -0.12);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    visor.position.set(0, 1.32, 0.1);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 5), metalMat);
    antenna.position.set(0, 1.66, -0.12);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    tip.position.set(0, 1.84, -0.12);
    driverGroup.add(torso, head, visor, antenna, tip);
  } else {
    const app = normalizeAppearance(appearance || {});
    const shirtHex = getClothingHex(app.clothingColor);
    const skinHex = getSkinHex(app.skinTone);
    const hatHex = getHatHex(app.hatColor);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.38), makeMat(shirtHex));
    torso.position.set(0, 0.84, -0.14);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.46, 0.46), makeMat(skinHex));
    head.position.set(0, 1.32, -0.12);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), makeMat(hatHex));
    helmet.position.set(0, 1.44, -0.12);
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), darkMat);
    eyes.position.set(0, 1.32, 0.12);
    driverGroup.add(torso, head, helmet, eyes);
  }
  root.add(driverGroup);

  return { root, wheels, steeringWheel, flameL, flameR, driverGroup };
}

function makeNameSprite(text, bgColor = '#1e293b') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 48, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || 'Fører').slice(0, 14), 128, 33);
  const tex = new THREE.CanvasTexture(c);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(2.4, 0.6, 1);
  return { sprite, tex };
}

function makeStartBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  const sq = 24;
  for (let y = 0; y < 96; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#111827' : '#ffffff';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  ctx.fillStyle = 'rgba(234, 88, 12, 0.92)';
  ctx.beginPath();
  ctx.roundRect(112, 16, 288, 64, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOKART 3D · MÅL', 256, 49);
  return new THREE.CanvasTexture(c);
}

function makeChevronTexture(dirLeft = false) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ox of [24, 68]) {
    ctx.beginPath();
    if (dirLeft) {
      ctx.moveTo(ox + 20, 14);
      ctx.lineTo(ox, 32);
      ctx.lineTo(ox + 20, 50);
    } else {
      ctx.moveTo(ox, 14);
      ctx.lineTo(ox + 20, 32);
      ctx.lineTo(ox, 50);
    }
    ctx.stroke();
  }
  return new THREE.CanvasTexture(c);
}

function buildTrackGeometry(innerOffset, outerOffset, yLevel, segments = 180) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i += 1) {
    const u = (i % segments) / segments;
    const pIn = sampleTrackPoint(u, innerOffset);
    const pOut = sampleTrackPoint(u, outerOffset);
    positions.push(pIn.x, yLevel, pIn.z);
    positions.push(pOut.x, yLevel, pOut.z);
    const v = i / 8;
    uvs.push(0, v, 1, v);
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurbRibbonGeometry(innerOffset, outerOffset, yLevel, segments = 180) {
  const positions = [];
  const colors = [];
  const indices = [];
  const red = new THREE.Color(0xef4444);
  const white = new THREE.Color(0xf8fafc);

  for (let i = 0; i < segments; i += 1) {
    const u0 = i / segments;
    const u1 = (i + 1) / segments;
    const pIn0 = sampleTrackPoint(u0, innerOffset);
    const pOut0 = sampleTrackPoint(u0, outerOffset);
    const pIn1 = sampleTrackPoint(u1, innerOffset);
    const pOut1 = sampleTrackPoint(u1, outerOffset);
    const base = i * 4;
    positions.push(
      pIn0.x, yLevel, pIn0.z,
      pOut0.x, yLevel, pOut0.z,
      pIn1.x, yLevel, pIn1.z,
      pOut1.x, yLevel, pOut1.z
    );
    const c = (Math.floor(i / 2) % 2 === 0) ? red : white;
    for (let k = 0; k < 4; k += 1) colors.push(c.r, c.g, c.b);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createGokartGame(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7fd1f8);
  scene.fog = new THREE.Fog(0xd8f1ff, 62, 165);

  const camera = new THREE.PerspectiveCamera(58, 16 / 10, 0.1, 220);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x56a84c, 1.35));
  const sun = new THREE.DirectionalLight(0xfff4cf, 1.35);
  sun.position.set(35, 48, 28);
  scene.add(sun);

  // Hav og stor gressøy
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 340),
    makeMat(0x2eb6d9, 0.35, 0.1)
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.2;
  scene.add(sea);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(58, 63, 1.3, 42),
    makeMat(0x69bf5c, 0.92)
  );
  island.position.y = -0.66;
  scene.add(island);

  // Asfaltbane
  const roadMat = makeMat(0x334155, 0.88, 0.04);
  const roadMesh = new THREE.Mesh(
    buildTrackGeometry(-TRACK_HALF_W, TRACK_HALF_W, 0.02, 180),
    roadMat
  );
  scene.add(roadMesh);

  // Sømløse rød/hvite kantsteiner (curbs)
  const curbRibbonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.04,
  });
  scene.add(
    new THREE.Mesh(buildCurbRibbonGeometry(-TRACK_HALF_W - 0.75, -TRACK_HALF_W + 0.08, 0.042, 180), curbRibbonMat),
    new THREE.Mesh(buildCurbRibbonGeometry(TRACK_HALF_W - 0.08, TRACK_HALF_W + 0.75, 0.042, 180), curbRibbonMat)
  );

  // Hvite midtlinje-streker
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72 });
  const dashGeo = new THREE.PlaneGeometry(0.26, 1.6);
  dashGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 64; i += 1) {
    const p = sampleTrackPoint(i / 64, 0);
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(p.x, 0.04, p.z);
    dash.rotation.y = p.yaw;
    scene.add(dash);
  }

  // Gule svingpiler i de myke svingene (hjelper deg å svinge selv!)
  const chevLeftMat = new THREE.MeshBasicMaterial({ map: makeChevronTexture(true), side: THREE.DoubleSide });
  const chevRightMat = new THREE.MeshBasicMaterial({ map: makeChevronTexture(false), side: THREE.DoubleSide });
  const chevGeo = new THREE.PlaneGeometry(2.8, 1.3);
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 5);
  const postMat = makeMat(0x475569);
  for (let i = 0; i < TABLE_N; i += 18) {
    const curv = getCurvatureAt(i);
    if (Math.abs(curv) < 0.22) continue;
    const isRightTurn = curv > 0;
    const outsideOffset = isRightTurn ? -(TRACK_HALF_W + 1.8) : (TRACK_HALF_W + 1.8);
    const p = sampleTrackPoint(i / TABLE_N, outsideOffset);
    const sg = new THREE.Group();
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.8;
    const board = new THREE.Mesh(chevGeo, isRightTurn ? chevRightMat : chevLeftMat);
    board.position.y = 1.65;
    sg.add(post, board);
    sg.position.set(p.x, 0, p.z);
    sg.rotation.y = p.yaw + Math.PI;
    scene.add(sg);
  }

  // Start / Mål-portal med rød-gul-grønn startlys
  const startP = sampleTrackPoint(0, 0);
  const bannerTex = makeStartBannerTexture();
  const archGroup = new THREE.Group();
  archGroup.position.set(startP.cx, 0, startP.cz);
  archGroup.rotation.y = startP.yaw;

  const pillarMat = makeMat(0xf8fafc, 0.55);
  for (const px of [-TRACK_HALF_W - 0.9, TRACK_HALF_W + 0.9]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.5, 0.75), pillarMat);
    pil.position.set(px, 2.75, 0);
    archGroup.add(pil);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(TRACK_WIDTH + 2.5, 1.65, 0.36),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  banner.position.set(0, 5.1, 0);
  archGroup.add(banner);

  const checkLine = new THREE.Mesh(
    new THREE.PlaneGeometry(TRACK_WIDTH, 1.45),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  checkLine.rotation.x = -Math.PI / 2;
  checkLine.position.set(0, 0.045, 0);
  archGroup.add(checkLine);

  const raceLightMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0x334155 }));
  raceLightMats.forEach((lm, idx) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lm);
    bulb.position.set((idx - 1) * 0.9, 3.9, 0.32);
    archGroup.add(bulb);
  });
  scene.add(archGroup);

  // Trær rundt banen (langt unna asfalten!)
  const treeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 1.8, 6);
  const treeTrunkMat = makeMat(0x7c4d2b);
  const treeCrownGeo = new THREE.ConeGeometry(1.75, 3.8, 6);
  const treeCrownMat = makeMat(0x2f9e44);
  for (let i = 0; i < 18; i += 1) {
    const u = (i + 0.35) / 18;
    const p = sampleTrackPoint(u, i % 2 === 0 ? TRACK_HALF_W + 7.2 : -TRACK_HALF_W - 6.8);
    const info = findNearestTrackInfo(p.x, p.z);
    if (info.dist < TRACK_HALF_W + 4.4) continue;
    const tree = new THREE.Group();
    const tr = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
    tr.position.y = 0.9;
    const cr = new THREE.Mesh(treeCrownGeo, treeCrownMat);
    cr.position.y = 3.15;
    tree.add(tr, cr);
    tree.position.set(p.x, 0, p.z);
    scene.add(tree);
  }

  // Publikumstribune i midten
  const standGroup = new THREE.Group();
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(12, 1.7, 4.6), makeMat(0xfef3c7));
  standBase.position.y = 0.85;
  const standRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.36, 5.0), makeMat(0xea580c));
  standRoof.position.y = 3.9;
  standGroup.add(standBase, standRoof);
  for (const px of [-5.5, 5.5]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 0.28), pillarMat);
    post.position.set(px, 1.95, 1.95);
    standGroup.add(post);
  }
  const fanColors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x4ade80, 0xa78bfa];
  for (let i = 0; i < 15; i += 1) {
    const fan = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.38), makeMat(fanColors[i % fanColors.length]));
    fan.position.set(-5.0 + i * 0.72, 2.0, 0.6);
    standGroup.add(fan);
  }
  standGroup.position.set(0, 0, -2);
  scene.add(standGroup);

  // Boost-pads på rettstrekkene og svingutganger
  const boostPadPositions = [
    { u: 0.08, offset: -1.8 },
    { u: 0.28, offset: 1.6 },
    { u: 0.50, offset: -1.5 },
    { u: 0.72, offset: 1.7 },
    { u: 0.90, offset: -1.4 },
  ];
  const boostPadGeo = new THREE.PlaneGeometry(2.5, 3.6);
  boostPadGeo.rotateX(-Math.PI / 2);
  const boostPadMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.88 });
  const boostPads = boostPadPositions.map((bp) => {
    const p = sampleTrackPoint(bp.u, bp.offset);
    const mesh = new THREE.Mesh(boostPadGeo, boostPadMat);
    mesh.position.set(p.x, 0.055, p.z);
    mesh.rotation.y = p.yaw;
    scene.add(mesh);
    return { ...bp, x: p.x, z: p.z, mesh };
  });

  // Myke kjegler (lett å styre unna på den brede banen!)
  const coneGeo = new THREE.ConeGeometry(0.5, 1.08, 8);
  const coneMat = makeMat(0xf97316, 0.65);
  const coneDefs = [
    { u: 0.19, offset: 2.6 },
    { u: 0.42, offset: -2.4 },
    { u: 0.64, offset: 2.4 },
    { u: 0.83, offset: -2.5 },
  ];
  const cones = coneDefs.map((cd) => {
    const p = sampleTrackPoint(cd.u, cd.offset);
    const mesh = new THREE.Mesh(coneGeo, coneMat);
    mesh.position.set(p.x, 0.54, p.z);
    scene.add(mesh);
    return { ...cd, x: p.x, z: p.z, mesh, cooldown: 0 };
  });

  // Bonusmynter
  const coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 12);
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = makeMat(0xfacc15, 0.25, 0.75);
  const coinDefs = [
    { u: 0.05, offset: 0.0 },
    { u: 0.22, offset: -1.8 },
    { u: 0.36, offset: 0.5 },
    { u: 0.56, offset: 1.8 },
    { u: 0.67, offset: -1.2 },
    { u: 0.79, offset: 0.8 },
    { u: 0.93, offset: 0.4 },
  ];
  const coins = [];

  function resetCoins() {
    for (const c of coins) scene.remove(c.mesh);
    coins.length = 0;
    for (const cd of coinDefs) {
      const p = sampleTrackPoint(cd.u, cd.offset);
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.set(p.x, 0.85, p.z);
      scene.add(mesh);
      coins.push({ ...cd, x: p.x, z: p.z, mesh, collected: false });
    }
  }

  // Delte partikler
  const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  const sparkMats = new Map();
  function getSparkMat(color) {
    let m = sparkMats.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color });
      sparkMats.set(color, m);
    }
    return m;
  }
  const sparks = [];
  function spawnSpark(x, y, z, color, count = 4) {
    const mat = getSparkMat(color);
    for (let i = 0; i < count; i += 1) {
      const m = new THREE.Mesh(sparkGeo, mat);
      m.position.set(x, y, z);
      scene.add(m);
      sparks.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 2.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0.35 + Math.random() * 0.2,
      });
    }
  }

  // Spillertilstand — EKTE (x, z, yaw) manuell kjøring!
  let myKart = null;
  let oppKart = null;
  let oppNameSprite = null;
  let running = false;
  let finished = false;
  let rafId = null;
  let lastTime = 0;
  let raceElapsed = 0;
  let countdown = COUNTDOWN_SECONDS;
  let mode = 'bot';

  let myX = 0;
  let myZ = 0;
  let myYaw = 0;
  let mySpeed = KART_BASE_SPEED;
  let myTrackIdx = 0;
  let myPrevU = 0;
  let myTotalU = 0;
  let myLap = 1;
  let myWrongWay = false;
  let myBoostTimer = 0;
  let mySlowTimer = 0;
  let myBoostReady = 1.0;
  let myCoinsCollected = 0;
  let mySteerVisual = 0;

  let oppU = 0;
  let oppOffset = 2.2;
  let oppTotalU = 0;
  let oppTargetTotalU = 0;
  let oppTargetOffset = 2.2;
  let botSpeedBias = 0;
  let botLaneTimer = 0;
  let botTargetOffset = 2.2;
  let lastSyncSentAt = 0;

  let steerInput = 0; // -1 venstre, +1 høyre
  let gasInput = 0;   // -1 brems, 0 auto-cruise, +1 gass
  let boostQueued = false;

  function resize() {
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function setControls({ steer = steerInput, gas = gasInput } = {}) {
    steerInput = Math.max(-1, Math.min(1, steer));
    gasInput = Math.max(-1, Math.min(1, gas));
  }

  function triggerBoost() {
    if (!running || finished || countdown > 0) return false;
    if (myBoostReady < 1.0 || myBoostTimer > 0.1) return false;
    boostQueued = true;
    return true;
  }

  function setOpponentProgress({ totalU = 0, offset = 2.2 } = {}) {
    oppTargetTotalU = Math.max(0, Number(totalU) || 0);
    oppTargetOffset = Math.max(-TRACK_HALF_W + 1, Math.min(TRACK_HALF_W - 1, Number(offset) || 0));
  }

  function notifyHud() {
    if (!callbacks.onHudUpdate) return;
    const myRank = myTotalU >= oppTotalU ? 1 : 2;
    const countdownLabel =
      countdown > 2.1
        ? '3'
        : countdown > 1.1
          ? '2'
          : countdown > 0.1
            ? '1'
            : countdown > -0.6
              ? 'KJØR!'
              : myWrongWay
                ? '↩️ FEIL VEI!'
                : '';
    callbacks.onHudUpdate({
      lap: Math.min(KART_LAPS, Math.max(1, myLap)),
      totalLaps: KART_LAPS,
      rank: myRank,
      boostReady: myBoostReady >= 1.0,
      boostPct: Math.round(myBoostReady * 100),
      coinsCollected: myCoinsCollected,
      speedKmh: Math.round(mySpeed * 3.8),
      countdownLabel,
      racing: countdown <= 0 && !finished,
    });
  }

  function finishRace(won) {
    if (finished) return;
    finished = true;
    if (callbacks.onFinish) {
      callbacks.onFinish({
        won,
        coinsCollected: myCoinsCollected,
        timeSec: Math.round(raceElapsed * 10) / 10,
      });
    }
  }

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (countdown > -0.8) {
      countdown -= dt;
      raceLightMats[0].color.setHex(countdown <= 3.1 && countdown > 0 ? 0xef4444 : countdown <= 0 ? 0x22c55e : 0x334155);
      raceLightMats[1].color.setHex(countdown <= 2.1 && countdown > 0 ? 0xef4444 : countdown <= 0 ? 0x22c55e : 0x334155);
      raceLightMats[2].color.setHex(countdown <= 1.1 && countdown > 0 ? 0xfacc15 : countdown <= 0 ? 0x22c55e : 0x334155);
    }

    const canDrive = countdown <= 0 && !finished;
    if (canDrive) {
      raceElapsed += dt;

      myBoostReady = Math.min(1.0, myBoostReady + dt * 0.25);
      if (boostQueued) {
        boostQueued = false;
        myBoostReady = 0;
        myBoostTimer = BOOST_DURATION;
        if (callbacks.onBoost) callbacks.onBoost();
      }
      if (myBoostTimer > 0) myBoostTimer = Math.max(0, myBoostTimer - dt);
      if (mySlowTimer > 0) mySlowTimer = Math.max(0, mySlowTimer - dt);

      // Ekte manuell styring! Slipper du knappene, går bilen rett frem!
      myYaw -= steerInput * KART_TURN_SPEED * dt;
      mySteerVisual += (steerInput - mySteerVisual) * Math.min(1, dt * 12);

      const trackInfoBefore = findNearestTrackInfo(myX, myZ, myTrackIdx);
      const isOffroad = trackInfoBefore.dist > OFFROAD_THRESHOLD;

      let targetSpeed = gasInput > 0 ? KART_GAS_SPEED : gasInput < 0 ? KART_BRAKE_SPEED : KART_BASE_SPEED;
      if (myBoostTimer > 0) targetSpeed = KART_BOOST_SPEED;
      if (mySlowTimer > 0) targetSpeed *= KART_SLOW_MULT;
      else if (isOffroad && myBoostTimer <= 0) targetSpeed *= KART_OFFROAD_MULT;
      mySpeed += (targetSpeed - mySpeed) * Math.min(1, dt * 6.0);

      // Flytt rett i bilens egen kjøreretning (sin(yaw), cos(yaw))!
      myX += Math.sin(myYaw) * mySpeed * dt;
      myZ += Math.cos(myYaw) * mySpeed * dt;

      // Sjekk avstand til banen & sikkerhetskant så du ikke kjører ut i havet!
      let trackInfo = findNearestTrackInfo(myX, myZ, myTrackIdx);
      if (trackInfo.dist > BARRIER_DIST) {
        const clampedOffset = Math.sign(trackInfo.signedOffset) * BARRIER_DIST;
        myX = trackInfo.tp.cx + trackInfo.tp.nx * clampedOffset;
        myZ = trackInfo.tp.cz + trackInfo.tp.nz * clampedOffset;
        // Myk dult innover mot baneretningen hvis du skraper langs ytterkanten
        const desiredYaw = trackInfo.tp.yaw;
        let diff = desiredYaw - myYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        myYaw += diff * Math.min(1, dt * 4.5);
        mySpeed = Math.min(mySpeed, KART_BASE_SPEED * 0.85);
        trackInfo = findNearestTrackInfo(myX, myZ, myTrackIdx);
      }

      // Fremdrift & runde-telling langs banen
      myTrackIdx = trackInfo.idx;
      let du = trackInfo.u - myPrevU;
      if (du < -0.5) du += 1;
      if (du > 0.5) du -= 1;
      myTotalU = Math.max(0, myTotalU + du);
      myPrevU = trackInfo.u;
      myLap = Math.floor(myTotalU) + 1;

      const headingDot = Math.sin(myYaw) * trackInfo.tp.tx + Math.cos(myYaw) * trackInfo.tp.tz;
      myWrongWay = headingDot < -0.35;

      // Sjekk boost-pads
      for (const bp of boostPads) {
        if (Math.hypot(myX - bp.x, myZ - bp.z) < 2.65) {
          if (myBoostTimer < 0.7) {
            myBoostTimer = BOOST_DURATION;
            spawnSpark(myX, 0.5, myZ, 0x22d3ee, 8);
            if (callbacks.onBoost) callbacks.onBoost();
          }
        }
      }

      // Sjekk kjegler
      for (const cn of cones) {
        if (cn.cooldown > 0) cn.cooldown = Math.max(0, cn.cooldown - dt);
        if (cn.cooldown <= 0 && Math.hypot(myX - cn.x, myZ - cn.z) < 1.4) {
          cn.cooldown = 1.6;
          if (myBoostTimer <= 0) {
            mySlowTimer = SLOW_DURATION;
            spawnSpark(cn.x, 0.7, cn.z, 0xf97316, 6);
            if (callbacks.onBump) callbacks.onBump();
          }
        }
      }

      // Sjekk bonusmynter
      for (const co of coins) {
        if (co.collected) continue;
        co.mesh.rotation.y += dt * 3.2;
        if (Math.hypot(myX - co.x, myZ - co.z) < 2.05) {
          co.collected = true;
          co.mesh.visible = false;
          myCoinsCollected += 2;
          spawnSpark(co.x, 0.85, co.z, 0xfacc15, 7);
          if (callbacks.onCoin) callbacks.onCoin(2);
        }
      }

      const bumpY = mySlowTimer > 0
        ? Math.abs(Math.sin(raceElapsed * 28)) * 0.08
        : isOffroad
          ? Math.abs(Math.sin(raceElapsed * 22)) * 0.035
          : 0;
      myKart.root.position.set(myX, bumpY, myZ);
      myKart.root.rotation.y = myYaw;
      myKart.steeringWheel.rotation.z = -mySteerVisual * 0.55;
      myKart.flameL.visible = myBoostTimer > 0;
      myKart.flameR.visible = myBoostTimer > 0;
      for (const w of myKart.wheels) {
        if (w.isFront) w.pivot.rotation.y = -mySteerVisual * 0.34;
        w.wMesh.rotation.x += mySpeed * dt * 0.9;
      }
      if (myBoostTimer > 0 && Math.random() < 0.55) {
        spawnSpark(myX, 0.35, myZ, 0x38bdf8, 1);
      }

      if (mode === 'multiplayer' && callbacks.onProgressSync && now - lastSyncSentAt >= 68) {
        lastSyncSentAt = now;
        callbacks.onProgressSync({ totalU: myTotalU, offset: trackInfo.signedOffset });
      }

      // Robot-fører eller live motstander
      if (mode === 'bot') {
        botLaneTimer -= dt;
        if (botLaneTimer <= 0) {
          botLaneTimer = 1.6 + Math.random() * 1.4;
          botTargetOffset = -3.4 + Math.random() * 6.8;
          const gap = myTotalU - oppTotalU;
          botSpeedBias = Math.max(-2.6, Math.min(2.8, gap * 20));
        }
        const botSpeed = KART_BASE_SPEED + 0.6 + botSpeedBias;
        oppTotalU += (botSpeed * dt) / TRACK_LENGTH;
        oppOffset += (botTargetOffset - oppOffset) * Math.min(1, dt * 2.4);
      } else {
        oppTotalU += (oppTargetTotalU - oppTotalU) * Math.min(1, dt * 9);
        oppOffset += (oppTargetOffset - oppOffset) * Math.min(1, dt * 9);
      }

      oppU = oppTotalU % 1;
      const oppPos = sampleTrackPoint(oppU, oppOffset);
      oppKart.root.position.set(oppPos.x, 0, oppPos.z);
      oppKart.root.rotation.y = oppPos.yaw;
      for (const w of oppKart.wheels) w.wMesh.rotation.x += KART_BASE_SPEED * dt * 0.85;

      if (myTotalU >= KART_LAPS) {
        finishRace(true);
      } else if (mode === 'bot' && oppTotalU >= KART_LAPS) {
        finishRace(false);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        sparks.splice(i, 1);
        continue;
      }
      s.vy -= 9 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.05, s.life * 2.2));
    }

    // Chase-kamera rett bak BILENS egen retning så manuell styring føles helt ekte!
    const fx = Math.sin(myYaw);
    const fz = Math.cos(myYaw);
    const camDist = myBoostTimer > 0 ? 8.8 : 7.4;
    const desiredCamX = myX - fx * camDist;
    const desiredCamZ = myZ - fz * camDist;
    const desiredCamY = myBoostTimer > 0 ? 4.65 : 4.25;
    camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, dt * 10);
    camera.position.y += (desiredCamY - camera.position.y) * Math.min(1, dt * 10);
    camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, dt * 10);
    camera.lookAt(myX + fx * 5.8, 1.0, myZ + fz * 5.8);

    const targetFov = myBoostTimer > 0 ? 67 : 58;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();
    }

    notifyHud();
    renderer.render(scene, camera);
  }

  function start({
    mode: nextMode = 'bot',
    oppName = 'Robot-fører',
    appearance = null,
  } = {}) {
    mode = nextMode === 'multiplayer' ? 'multiplayer' : 'bot';

    if (myKart) scene.remove(myKart.root);
    if (oppKart) scene.remove(oppKart.root);
    if (oppNameSprite) {
      oppNameSprite.tex.dispose();
      oppNameSprite = null;
    }

    myKart = createDriverKart(0x2563eb, appearance, false);
    oppKart = createDriverKart(0xef4444, null, mode === 'bot');
    oppNameSprite = makeNameSprite(oppName, '#b91c1c');
    oppNameSprite.sprite.position.set(0, 2.35, 0);
    oppKart.root.add(oppNameSprite.sprite);

    const myStart = sampleTrackPoint(0, -2.2);
    const oppStart = sampleTrackPoint(0, 2.2);
    myX = myStart.x;
    myZ = myStart.z;
    myYaw = myStart.yaw;
    mySpeed = KART_BASE_SPEED;
    myTrackIdx = 0;
    myPrevU = 0;
    myTotalU = 0;
    myLap = 1;
    myWrongWay = false;
    myBoostTimer = 0;
    mySlowTimer = 0;
    myBoostReady = 1.0;
    myCoinsCollected = 0;
    mySteerVisual = 0;

    oppU = 0;
    oppOffset = 2.2;
    oppTotalU = 0;
    oppTargetTotalU = 0;
    oppTargetOffset = 2.2;
    botSpeedBias = 0;
    botLaneTimer = 1.2;
    botTargetOffset = 2.2;

    myKart.root.position.set(myX, 0, myZ);
    myKart.root.rotation.y = myYaw;
    oppKart.root.position.set(oppStart.x, 0, oppStart.z);
    oppKart.root.rotation.y = oppStart.yaw;
    scene.add(myKart.root, oppKart.root);

    resetCoins();
    for (const cn of cones) cn.cooldown = 0;

    const fx = Math.sin(myYaw);
    const fz = Math.cos(myYaw);
    camera.position.set(myX - fx * 7.8, 4.45, myZ - fz * 7.8);
    camera.lookAt(myX + fx * 5.8, 1.0, myZ + fz * 5.8);

    steerInput = 0;
    gasInput = 0;
    boostQueued = false;
    raceElapsed = 0;
    countdown = COUNTDOWN_SECONDS;
    finished = false;
    running = true;
    resize();
    renderer.render(scene, camera);
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
    notifyHud();
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    steerInput = 0;
    gasInput = 0;
  }

  return {
    start,
    stop,
    setControls,
    triggerBoost,
    setOpponentProgress,
    finishRace,
    isRunning: () => running,
  };
}
