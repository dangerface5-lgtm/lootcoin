// «Gokart 3D» — fartsfylt 3D gokart-duell i Three.js!
// - Ekte svingete Grand Prix-kystbane med S-kurve, hårnål, sjikane og rask målrettstrekke!
// - Rød/hvite curbs, gule svingpiler (chevron), boost-pads, mynter og kjegler.
// - 2 runder (~22–28 sek) med smooth chase-kamera, 3-2-1-KJØR og turbo-boost!
// - Støtter både 🤖 Robot-fører og ekte 3D-multiplayer mot andre spillere.

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

export const KART_LAPS = 2;
const TRACK_WIDTH = 9.4;
const TRACK_HALF_W = TRACK_WIDTH * 0.5;
const MAX_OFFSET = TRACK_HALF_W - 1.05;
const KART_BASE_SPEED = 20.5;
const KART_GAS_SPEED = 25.5;
const KART_BRAKE_SPEED = 10.5;
const KART_BOOST_SPEED = 34.5;
const KART_SLOW_MULT = 0.62;
const KART_STEER_SPEED = 9.0;
const BOOST_DURATION = 1.15;
const SLOW_DURATION = 0.65;
const COUNTDOWN_SECONDS = 3.2;

// Grand Prix-bane med ekte svinger: rettstrekke, S-kurve, nordøst hårnål, rask baksiden og sjikane!
const TRACK_WAYPOINTS = [
  new THREE.Vector3(0, 0, 22),     // Start/Mål rettstrekke (kjører østover +X)
  new THREE.Vector3(18, 0, 22),    // Enden av rettstrekken
  new THREE.Vector3(31, 0, 14),    // Sving 1: bred venstre/nordover
  new THREE.Vector3(24, 0, 0),     // S-kurve inn
  new THREE.Vector3(35, 0, -14),   // S-kurve ut mot øst
  new THREE.Vector3(20, 0, -27),   // Nordøst hårnål!
  new THREE.Vector3(4, 0, -16),    // Rask indre sving
  new THREE.Vector3(-10, 0, -28),  // Nordvest sving
  new THREE.Vector3(-28, 0, -19),  // Lang ytre venstresving
  new THREE.Vector3(-19, 0, -4),   // Sjikane inn
  new THREE.Vector3(-33, 0, 9),    // Sjikane ut
  new THREE.Vector3(-19, 0, 22),   // Siste sving ut på målrettstrekken!
];

const TRACK_CURVE = new THREE.CatmullRomCurve3(TRACK_WAYPOINTS, true, 'catmullrom', 0.45);
const TRACK_LENGTH = TRACK_CURVE.getLength();
const TABLE_N = 400;
const TRACK_TABLE = [];
for (let i = 0; i < TABLE_N; i += 1) {
  const u = i / TABLE_N;
  const pt = TRACK_CURVE.getPointAt(u);
  const tan = TRACK_CURVE.getTangentAt(u).normalize();
  // Høyre normal sett ovenfra når man ser fremover along (tx, 0, tz)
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

// Beregner hvor krapp svingen er ved hvert punkt (for å sette opp gule svingpiler automatisk!)
function getCurvatureAt(idx) {
  const a = TRACK_TABLE[(idx - 6 + TABLE_N) % TABLE_N];
  const b = TRACK_TABLE[(idx + 6) % TABLE_N];
  // Kryssprodukt y-komponent (tx1*tz2 - tz1*tx2) viser styrke og retning (venstre/høyre)!
  return a.tx * b.tz - a.tz * b.tx;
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

function buildTrackGeometry(innerOffset, outerOffset, yLevel, segments = 220) {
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
    // Winding order oppover (+Y) så asfalten alltid er synlig ovenfra!
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurbRibbonGeometry(innerOffset, outerOffset, yLevel, segments = 220) {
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
  scene.fog = new THREE.Fog(0xd8f1ff, 62, 155);

  const camera = new THREE.PerspectiveCamera(58, 16 / 10, 0.1, 210);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  // Solrik belysning
  scene.add(new THREE.HemisphereLight(0xffffff, 0x56a84c, 1.35));
  const sun = new THREE.DirectionalLight(0xfff4cf, 1.35);
  sun.position.set(35, 48, 28);
  scene.add(sun);

  // Hav og stor gressøy rundt hele svingebanen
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

  // Asfaltbane (silkemyk 220-segments Grand Prix-sløyfe!)
  const roadMat = makeMat(0x334155, 0.88, 0.04);
  const roadGeo = buildTrackGeometry(-TRACK_HALF_W, TRACK_HALF_W, 0.02, 220);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  scene.add(roadMesh);

  // Rød/hvite curbs som sømløse bånd langs hele indre & ytre kant (null kryssende klosser i krappe svinger!)
  const curbRibbonMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.04,
  });
  const leftCurbMesh = new THREE.Mesh(
    buildCurbRibbonGeometry(-TRACK_HALF_W - 0.65, -TRACK_HALF_W + 0.08, 0.042, 220),
    curbRibbonMat
  );
  const rightCurbMesh = new THREE.Mesh(
    buildCurbRibbonGeometry(TRACK_HALF_W - 0.08, TRACK_HALF_W + 0.65, 0.042, 220),
    curbRibbonMat
  );
  scene.add(leftCurbMesh, rightCurbMesh);

  // Hvite midtlinje-streker
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72 });
  const dashGeo = new THREE.PlaneGeometry(0.24, 1.45);
  dashGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 72; i += 1) {
    const p = sampleTrackPoint(i / 72, 0);
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.position.set(p.x, 0.04, p.z);
    dash.rotation.y = p.yaw;
    scene.add(dash);
  }

  // Automatiske gule svingpiler (chevron) på yttersiden av krappe svinger!
  const chevLeftMat = new THREE.MeshBasicMaterial({ map: makeChevronTexture(true), side: THREE.DoubleSide });
  const chevRightMat = new THREE.MeshBasicMaterial({ map: makeChevronTexture(false), side: THREE.DoubleSide });
  const chevGeo = new THREE.PlaneGeometry(2.6, 1.25);
  const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 5);
  const postMat = makeMat(0x475569);
  for (let i = 0; i < TABLE_N; i += 12) {
    const curv = getCurvatureAt(i);
    if (Math.abs(curv) < 0.26) continue;
    const isRightTurn = curv > 0;
    const outsideOffset = isRightTurn ? -(TRACK_HALF_W + 1.45) : (TRACK_HALF_W + 1.45);
    const p = sampleTrackPoint(i / TABLE_N, outsideOffset);
    const sg = new THREE.Group();
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.8;
    const board = new THREE.Mesh(chevGeo, isRightTurn ? chevRightMat : chevLeftMat);
    board.position.y = 1.65;
    sg.add(post, board);
    sg.position.set(p.x, 0, p.z);
    // Vend skiltet mot førerne som kommer inn i svingen!
    sg.rotation.y = p.yaw + Math.PI;
    scene.add(sg);
  }

  // Start / Mål-portal med rød-gul-grønn startlys!
  const startP = sampleTrackPoint(0, 0);
  const bannerTex = makeStartBannerTexture();
  const archGroup = new THREE.Group();
  archGroup.position.set(startP.cx, 0, startP.cz);
  archGroup.rotation.y = startP.yaw;

  const pillarMat = makeMat(0xf8fafc, 0.55);
  for (const px of [-TRACK_HALF_W - 0.85, TRACK_HALF_W + 0.85]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5.4, 0.7), pillarMat);
    pil.position.set(px, 2.7, 0);
    archGroup.add(pil);
  }
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(TRACK_WIDTH + 2.4, 1.6, 0.36),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  banner.position.set(0, 5.0, 0);
  archGroup.add(banner);

  const checkLine = new THREE.Mesh(
    new THREE.PlaneGeometry(TRACK_WIDTH, 1.35),
    new THREE.MeshBasicMaterial({ map: bannerTex })
  );
  checkLine.rotation.x = -Math.PI / 2;
  checkLine.position.set(0, 0.045, 0);
  archGroup.add(checkLine);

  const raceLightMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: 0x334155 }));
  raceLightMats.forEach((lm, idx) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lm);
    bulb.position.set((idx - 1) * 0.9, 3.85, 0.32);
    archGroup.add(bulb);
  });
  scene.add(archGroup);

  // Enkle trær spredt rundt øya uten å stå i banen!
  const treeTrunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 1.8, 6);
  const treeTrunkMat = makeMat(0x7c4d2b);
  const treeCrownGeo = new THREE.ConeGeometry(1.75, 3.8, 6);
  const treeCrownMat = makeMat(0x2f9e44);
  for (let i = 0; i < 20; i += 1) {
    const u = (i + 0.4) / 20;
    const p = sampleTrackPoint(u, i % 2 === 0 ? TRACK_HALF_W + 6.4 : -TRACK_HALF_W - 6.2);
    // Hopp over hvis et tre havner for nær en annen sving!
    let tooClose = false;
    for (let k = 0; k < TABLE_N; k += 8) {
      const tp = TRACK_TABLE[k];
      if (Math.hypot(p.x - tp.cx, p.z - tp.cz) < TRACK_HALF_W + 3.0) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    const tree = new THREE.Group();
    const tr = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
    tr.position.y = 0.9;
    const cr = new THREE.Mesh(treeCrownGeo, treeCrownMat);
    cr.position.y = 3.15;
    tree.add(tr, cr);
    tree.position.set(p.x, 0, p.z);
    scene.add(tree);
  }

  // Publikumstribune midt på den store indre plenen!
  const standGroup = new THREE.Group();
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(11, 1.7, 4.4), makeMat(0xfef3c7));
  standBase.position.y = 0.85;
  const standRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.36, 4.8), makeMat(0xea580c));
  standRoof.position.y = 3.9;
  standGroup.add(standBase, standRoof);
  for (const px of [-5.0, 5.0]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 0.28), pillarMat);
    post.position.set(px, 1.95, 1.85);
    standGroup.add(post);
  }
  const fanColors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x4ade80, 0xa78bfa];
  for (let i = 0; i < 14; i += 1) {
    const fan = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.38), makeMat(fanColors[i % fanColors.length]));
    fan.position.set(-4.6 + i * 0.72, 2.0, 0.6);
    standGroup.add(fan);
  }
  standGroup.position.set(2, 0, 2);
  scene.add(standGroup);

  // Boost-pads på rettstrekke og utganger av svinger!
  const boostPadPositions = [
    { u: 0.08, offset: -1.4 },
    { u: 0.27, offset: 1.5 },
    { u: 0.45, offset: -1.5 },
    { u: 0.64, offset: 1.4 },
    { u: 0.82, offset: -1.2 },
    { u: 0.94, offset: 1.5 },
  ];
  const boostPadGeo = new THREE.PlaneGeometry(2.2, 3.4);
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

  // Myke kjegler plassert på innsiden/yttersiden av svinger
  const coneGeo = new THREE.ConeGeometry(0.48, 1.05, 8);
  const coneMat = makeMat(0xf97316, 0.65);
  const coneDefs = [
    { u: 0.17, offset: 2.2 },
    { u: 0.34, offset: -2.1 },
    { u: 0.51, offset: 2.0 },
    { u: 0.69, offset: -2.2 },
    { u: 0.87, offset: 2.1 },
  ];
  const cones = coneDefs.map((cd) => {
    const p = sampleTrackPoint(cd.u, cd.offset);
    const mesh = new THREE.Mesh(coneGeo, coneMat);
    mesh.position.set(p.x, 0.52, p.z);
    scene.add(mesh);
    return { ...cd, x: p.x, z: p.z, mesh, cooldown: 0 };
  });

  // Bonusmynter langs idealsporet gjennom svingene!
  const coinGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.14, 12);
  coinGeo.rotateZ(Math.PI / 2);
  const coinMat = makeMat(0xfacc15, 0.25, 0.75);
  const coinDefs = [
    { u: 0.05, offset: 0.0 },
    { u: 0.21, offset: -1.6 },
    { u: 0.31, offset: 0.6 },
    { u: 0.41, offset: 1.8 },
    { u: 0.56, offset: -1.2 },
    { u: 0.61, offset: 1.5 },
    { u: 0.75, offset: -1.5 },
    { u: 0.89, offset: 0.5 },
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

  // Delte partikler for boost-gnister!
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

  // Spillertilstand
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

  let myU = 0;
  let myOffset = -1.9;
  let mySpeed = KART_BASE_SPEED;
  let myLap = 1;
  let myTotalU = 0;
  let myBoostTimer = 0;
  let mySlowTimer = 0;
  let myBoostReady = 1.0;
  let myCoinsCollected = 0;
  let mySteerVisual = 0;

  let oppU = 0;
  let oppOffset = 1.9;
  let oppTotalU = 0;
  let oppTargetTotalU = 0;
  let oppTargetOffset = 1.9;
  let botSpeedBias = 0;
  let botLaneTimer = 0;
  let botTargetOffset = 1.9;
  let lastSyncSentAt = 0;

  let steerInput = 0;
  let gasInput = 0;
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

  function setOpponentProgress({ totalU = 0, offset = 1.9 } = {}) {
    oppTargetTotalU = Math.max(0, Number(totalU) || 0);
    oppTargetOffset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, Number(offset) || 0));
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
              : '';
    callbacks.onHudUpdate({
      lap: Math.min(KART_LAPS, myLap),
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

      let targetSpeed = gasInput > 0 ? KART_GAS_SPEED : gasInput < 0 ? KART_BRAKE_SPEED : KART_BASE_SPEED;
      if (myBoostTimer > 0) targetSpeed = KART_BOOST_SPEED;
      if (mySlowTimer > 0) targetSpeed *= KART_SLOW_MULT;
      mySpeed += (targetSpeed - mySpeed) * Math.min(1, dt * 6.5);

      const steerDir = steerInput;
      myOffset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, myOffset + steerDir * KART_STEER_SPEED * dt));
      mySteerVisual += (steerDir - mySteerVisual) * Math.min(1, dt * 12);

      const du = (mySpeed * dt) / TRACK_LENGTH;
      myTotalU += du;
      myU = myTotalU % 1;
      myLap = Math.floor(myTotalU) + 1;

      const myPos = sampleTrackPoint(myU, myOffset);

      for (const bp of boostPads) {
        if (Math.hypot(myPos.x - bp.x, myPos.z - bp.z) < 2.35) {
          if (myBoostTimer < 0.7) {
            myBoostTimer = BOOST_DURATION;
            spawnSpark(myPos.x, 0.5, myPos.z, 0x22d3ee, 8);
            if (callbacks.onBoost) callbacks.onBoost();
          }
        }
      }

      for (const cn of cones) {
        if (cn.cooldown > 0) cn.cooldown = Math.max(0, cn.cooldown - dt);
        if (cn.cooldown <= 0 && Math.hypot(myPos.x - cn.x, myPos.z - cn.z) < 1.35) {
          cn.cooldown = 1.6;
          if (myBoostTimer <= 0) {
            mySlowTimer = SLOW_DURATION;
            spawnSpark(cn.x, 0.7, cn.z, 0xf97316, 6);
            if (callbacks.onBump) callbacks.onBump();
          }
        }
      }

      for (const co of coins) {
        if (co.collected) continue;
        co.mesh.rotation.y += dt * 3.2;
        if (Math.hypot(myPos.x - co.x, myPos.z - co.z) < 1.95) {
          co.collected = true;
          co.mesh.visible = false;
          myCoinsCollected += 2;
          spawnSpark(co.x, 0.85, co.z, 0xfacc15, 7);
          if (callbacks.onCoin) callbacks.onCoin(2);
        }
      }

      myKart.root.position.set(myPos.x, mySlowTimer > 0 ? Math.abs(Math.sin(raceElapsed * 28)) * 0.08 : 0, myPos.z);
      myKart.root.rotation.y = myPos.yaw - mySteerVisual * 0.16;
      myKart.steeringWheel.rotation.z = -mySteerVisual * 0.55;
      myKart.flameL.visible = myBoostTimer > 0;
      myKart.flameR.visible = myBoostTimer > 0;
      for (const w of myKart.wheels) {
        if (w.isFront) w.pivot.rotation.y = -mySteerVisual * 0.34;
        w.wMesh.rotation.x += mySpeed * dt * 0.9;
      }
      if (myBoostTimer > 0 && Math.random() < 0.55) {
        spawnSpark(myPos.x, 0.35, myPos.z, 0x38bdf8, 1);
      }

      if (mode === 'multiplayer' && callbacks.onProgressSync && now - lastSyncSentAt >= 68) {
        lastSyncSentAt = now;
        callbacks.onProgressSync({ totalU: myTotalU, offset: myOffset });
      }

      if (mode === 'bot') {
        botLaneTimer -= dt;
        if (botLaneTimer <= 0) {
          botLaneTimer = 1.5 + Math.random() * 1.4;
          botTargetOffset = -2.8 + Math.random() * 5.6;
          const gap = myTotalU - oppTotalU;
          botSpeedBias = Math.max(-2.6, Math.min(3.2, gap * 22));
        }
        const botSpeed = KART_BASE_SPEED + 1.2 + botSpeedBias;
        oppTotalU += (botSpeed * dt) / TRACK_LENGTH;
        oppOffset += (botTargetOffset - oppOffset) * Math.min(1, dt * 2.6);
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

    // Mykt chase-kamera som svinger tight med bilen så neste kurve alltid er tydelig!
    const curPos = sampleTrackPoint(myU, myOffset);
    const camDist = myBoostTimer > 0 ? 8.6 : 7.2;
    const desiredCamX = curPos.x - curPos.tx * camDist;
    const desiredCamZ = curPos.z - curPos.tz * camDist;
    const desiredCamY = myBoostTimer > 0 ? 4.6 : 4.2;
    camera.position.x += (desiredCamX - camera.position.x) * Math.min(1, dt * 9.5);
    camera.position.y += (desiredCamY - camera.position.y) * Math.min(1, dt * 9.5);
    camera.position.z += (desiredCamZ - camera.position.z) * Math.min(1, dt * 9.5);
    camera.lookAt(curPos.x + curPos.tx * 5.6, 1.0, curPos.z + curPos.tz * 5.6);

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

    myU = 0;
    myOffset = -1.9;
    myTotalU = 0;
    myLap = 1;
    mySpeed = KART_BASE_SPEED;
    myBoostTimer = 0;
    mySlowTimer = 0;
    myBoostReady = 1.0;
    myCoinsCollected = 0;
    mySteerVisual = 0;

    oppU = 0;
    oppOffset = 1.9;
    oppTotalU = 0;
    oppTargetTotalU = 0;
    oppTargetOffset = 1.9;
    botSpeedBias = 0;
    botLaneTimer = 1.2;
    botTargetOffset = 1.9;

    const myStart = sampleTrackPoint(0, myOffset);
    const oppStart = sampleTrackPoint(0, oppOffset);
    myKart.root.position.set(myStart.x, 0, myStart.z);
    myKart.root.rotation.y = myStart.yaw;
    oppKart.root.position.set(oppStart.x, 0, oppStart.z);
    oppKart.root.rotation.y = oppStart.yaw;
    scene.add(myKart.root, oppKart.root);

    resetCoins();
    for (const cn of cones) cn.cooldown = 0;

    camera.position.set(myStart.x - myStart.tx * 7.6, 4.4, myStart.z - myStart.tz * 7.6);
    camera.lookAt(myStart.x + myStart.tx * 5.6, 1.0, myStart.z + myStart.tz * 5.6);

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
