// 💥 Bomberman 2D — Klassisk rett-ovenfra retro arkade-arena (kun ekte spillere eller alene!)
// - Ortografisk 2D-visning rett ovenfra med eksakte LootBuds-karakterer (ingen dyr/hest inne).
// - Kongeblått rutenett, skråstilte smaragdgrønne fastblokker, knallrøde murstein med hvit mørtel,
//   blanke svarte bomber med gnistrende lunte og hvit-gule kjedereaksjons-eksplosjoner!
// - Startrekkevidde: 1 rute i hver retning (1 firkant mindre enn tidligere!).
// - Dør du, mister du gull (mynter) — trykk Space for å starte på nytt på en ANNEN plass!
// - INGEN boter! Spill multiplayer med opptil 8 ekte spillere, eller alene til alle de røde blokkene er borte!

import * as THREE from 'three';
import { buildCharacterVisual } from './characterMesh.js?v=72';

export const GRID_W = 15;
export const GRID_H = 15;
const TILE = 1.44;
const OFFSET_X = -((GRID_W - 1) * TILE) / 2;
const OFFSET_Z = -((GRID_H - 1) * TILE) / 2;

const EMPTY = 0;
const WALL = 1;
const CRATE = 2;

const FUSE_SEC = 3.25;                                              // Lengre lunte så du har god tid!
const SPAWN_INVULN_SEC = 6.0;                                       // 2s vent + 3.25s lunte + 0.52s flamme + margin!
const RESPAWN_INVULN_SEC = Math.round(FUSE_SEC * 2 * 100) / 100 + 3; // +3 sek ekstra (~9,50 sek ved respawn!)
const SHIELD_PICKUP_SEC = Math.round(FUSE_SEC * 3 * 100) / 100 + 3;  // +3 sek ekstra (~12,75 sek fra gullskjold!)
const RESPAWN_WAIT_SEC = 5.0;                                       // 5 sek ventetid før respawn etter død!
const MAX_SPEED_LEVEL = 2;                                            // Maks 2 vinger per spiller!
const SPEED_TABLE = [3.05, 3.90, 4.50];                             // Start + 2 vinger (roligere toppfart!)
const FLAME_GRACE_BASE = 0.14;                                      // Kort, skarp toleranse i flammen!
const FLAME_SEC = 0.52;

// 8 faste start-/respawnplasser: 1 i hvert hjørne og 1 midt mellom hjørnene (kompakte 3-ruters soner!)
// Start/respawn-bomber har range: 1 (bomberuten + 1 rute ut = 2 ruter rekkevidde!).
const SPAWN_SLOTS = [
  { col: 0, row: 0, safe: [[0, 0], [1, 0], [0, 1]] },     // Øverst venstre
  { col: 14, row: 14, safe: [[14, 14], [13, 14], [14, 13]] }, // Nederst høyre
  { col: 14, row: 0, safe: [[14, 0], [13, 0], [14, 1]] }, // Øverst høyre
  { col: 0, row: 14, safe: [[0, 14], [1, 14], [0, 13]] }, // Nederst venstre
  { col: 7, row: 0, safe: [[6, 0], [7, 0], [8, 0]] },     // Midt oppe
  { col: 7, row: 14, safe: [[6, 14], [7, 14], [8, 14]] }, // Midt nede
  { col: 0, row: 7, safe: [[0, 6], [0, 7], [0, 8]] },     // Midt venstre
  { col: 14, row: 7, safe: [[14, 6], [14, 7], [14, 8]] }, // Midt høyre
];

// Runde 1: Klassisk utgangspunkt for ekstra grønne blokker (varieres litt hver runde)
const ROUND1_EXTRA_WALLS = [
  [5, 0], [12, 1], [8, 4], [5, 6], [4, 7],
  [7, 8], [10, 8], [7, 10], [9, 10], [13, 10],
  [13, 12], [11, 14],
];

// Alle 8 kant-korridorer mellom startplassene:
// Hver skal ALLTID ha minst 2 røde blokker mot motstanderen (evt. 1 grønn, lavere sjanse)!
const EDGE_GUARD_SEGMENTS = [
  [[3, 0], [4, 0], [5, 0]],     // Øverst: venstre <-> midt
  [[9, 0], [10, 0], [11, 0]],   // Øverst: midt <-> høyre
  [[3, 14], [4, 14], [5, 14]],  // Nederst: venstre <-> midt
  [[9, 14], [10, 14], [11, 14]],// Nederst: midt <-> høyre
  [[0, 3], [0, 4], [0, 5]],     // Venstre: topp <-> midt
  [[0, 9], [0, 10], [0, 11]],   // Venstre: midt <-> bunn
  [[14, 3], [14, 4], [14, 5]],  // Høyre: topp <-> midt
  [[14, 9], [14, 10], [14, 11]],// Høyre: midt <-> bunn
];

// Indre utgangskorridorer fra de 4 midt-plassene og de 4 hjørnene (ingen åpne hull!)
const INNER_GUARD_PAIRS = [
  [[6, 2], [6, 3]], [[8, 2], [8, 3]],       // Midt oppe -> ned
  [[6, 12], [6, 11]], [[8, 12], [8, 11]],   // Midt nede -> opp
  [[2, 6], [3, 6]], [[2, 8], [3, 8]],       // Midt venstre -> høyre
  [[12, 6], [11, 6]], [[12, 8], [11, 8]],   // Midt høyre -> venstre
  [[2, 1], [2, 2]], [[1, 2], [2, 2]],       // Øverst venstre hjørne
  [[12, 1], [12, 2]], [[13, 2], [12, 2]],   // Øverst høyre hjørne
  [[2, 13], [2, 12]], [[1, 12], [2, 12]],   // Nederst venstre hjørne
  [[12, 13], [12, 12]], [[13, 12], [12, 12]], // Nederst høyre hjørne
];

function gridToWorld(col, row) {
  return { x: OFFSET_X + col * TILE, z: OFFSET_Z + row * TILE };
}

function worldToGrid(x, z) {
  return {
    col: Math.max(0, Math.min(GRID_W - 1, Math.round((x - OFFSET_X) / TILE))),
    row: Math.max(0, Math.min(GRID_H - 1, Math.round((z - OFFSET_Z) / TILE))),
  };
}

function createRng(seed) {
  let a = (Number(seed) || 987654321) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMat(color, roughness = 0.82, metalness = 0.05, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    ...extra,
  });
}

function makeFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Ren, skarp kongeblå flis uten kornet støy
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#0718bd');
  grad.addColorStop(1, '#041098');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(0, 0, 72, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeStyle = 'rgba(80, 110, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 240, 240);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBrickTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Skarp, ren murstein med tynn lys mørtel (ingen kornet støy!)
  ctx.fillStyle = '#eceff1';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 4;
  const bh = 256 / rows;
  const bw = 128;
  for (let r = 0; r < rows; r += 1) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < 256 + bw; x += bw) {
      const bx = x + off + 4;
      const by = r * bh + 4;
      const w = bw - 8;
      const h = bh - 8;
      const grad = ctx.createLinearGradient(bx, by, bx, by + h);
      if ((r + Math.floor((x + bw) / bw)) % 2 === 0) {
        grad.addColorStop(0, '#dc3220');
        grad.addColorStop(1, '#b61e10');
      } else {
        grad.addColorStop(0, '#cc2a18');
        grad.addColorStop(1, '#a91b0d');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = 'rgba(255, 200, 185, 0.36)';
      ctx.fillRect(bx, by, w, 5);
      ctx.fillStyle = 'rgba(70, 6, 0, 0.32)';
      ctx.fillRect(bx, by + h - 5, w, 5);
    }
  }
  ctx.strokeStyle = 'rgba(65, 12, 8, 0.6)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGreenBlockTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Skarp, ren smaragdgrønn blokk med tydelig 3D-fas (ingen kornet støy!)
  ctx.fillStyle = '#2fa63b';
  ctx.fillRect(0, 0, 256, 256);

  const bevel = 28;
  ctx.fillStyle = '#7bf084';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(256, 0); ctx.lineTo(256 - bevel, bevel); ctx.lineTo(bevel, bevel);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5ee068';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(bevel, bevel); ctx.lineTo(bevel, 256 - bevel); ctx.lineTo(0, 256);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#187826';
  ctx.beginPath();
  ctx.moveTo(256, 0); ctx.lineTo(256, 256); ctx.lineTo(256 - bevel, 256 - bevel); ctx.lineTo(256 - bevel, bevel);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f5c1c';
  ctx.beginPath();
  ctx.moveTo(0, 256); ctx.lineTo(bevel, 256 - bevel); ctx.lineTo(256 - bevel, 256 - bevel); ctx.lineTo(256, 256);
  ctx.closePath(); ctx.fill();

  const innerGrad = ctx.createLinearGradient(bevel, bevel, 256 - bevel, 256 - bevel);
  innerGrad.addColorStop(0, '#3ac248');
  innerGrad.addColorStop(1, '#269433');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(bevel, bevel, 256 - bevel * 2, 256 - bevel * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(bevel + 2, bevel + 2, 256 - bevel * 2 - 4, 256 - bevel * 2 - 4);

  ctx.strokeStyle = '#0b4214';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeFlameBeamTexture(axis = 'h') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = axis === 'h'
    ? ctx.createLinearGradient(0, 0, 0, 128)
    : axis === 'v'
      ? ctx.createLinearGradient(0, 0, 128, 0)
      : ctx.createRadialGradient(64, 64, 14, 64, 64, 64);
  if (axis === 'c') {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#ffffff');
    grad.addColorStop(0.8, '#fef08a');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  } else {
    grad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    grad.addColorStop(0.14, '#fde047');
    grad.addColorStop(0.26, '#fef08a');
    grad.addColorStop(0.36, '#ffffff');
    grad.addColorStop(0.64, '#ffffff');
    grad.addColorStop(0.74, '#fef08a');
    grad.addColorStop(0.86, '#fde047');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePowerUpTileTexture(icon, bgHex, borderHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(10, 10, 108, 108, 24);
  ctx.fill();
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 64, 68);
  return new THREE.CanvasTexture(c);
}

function makeLabelSprite(text, bgColor = '#1e293b') {
  const label = String(text || '').slice(0, 14) || 'Spiller';
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  let fs = 58;
  ctx.font = `900 ${fs}px system-ui, -apple-system, sans-serif`;
  while (ctx.measureText(label).width > 420 && fs > 34) {
    fs -= 2;
    ctx.font = `900 ${fs}px system-ui, -apple-system, sans-serif`;
  }
  const tw = ctx.measureText(label).width;
  const pw = Math.max(180, Math.min(492, tw + 72));
  const px = (c.width - pw) / 2;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(px, 14, pw, 98, 28);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.strokeText(label, c.width / 2, 65);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, c.width / 2, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }));
  sp.renderOrder = 99;
  sp.scale.set(2.55, 0.64, 1);
  return sp;
}

function createExactAvatar(appearance = {}, equipped = {}, tagText = '', tagColor = '#1e293b') {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.2;
  root.add(shadow);

  // Lysende gullring når spilleren er udødelig ved start / respawn
  const shieldRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.7, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
  );
  shieldRing.rotation.x = -Math.PI / 2;
  shieldRing.position.y = 0.28;
  shieldRing.visible = false;
  root.add(shieldRing);

  // Ingen hest eller dyr inne i Bomberman-arenaen!
  // Vinklet rett mot 2D-kameraet ovenfra så hele LootBuds-karakteren synes klart i ruten sin!
  const safeEq = equipped && equipped.feet === 'horse' ? { ...equipped, feet: 'none' } : (equipped || {});
  const visual = buildCharacterVisual(appearance || {}, safeEq);
  visual.bodyGroup.scale.setScalar(0.66);
  visual.bodyGroup.rotation.x = -Math.PI * 0.48;
  visual.bodyGroup.position.set(0, 1.35, 0.28);
  root.add(visual.bodyGroup);

  if (tagText) {
    const tag = makeLabelSprite(tagText, tagColor);
    tag.position.set(0, 2.4, -0.88);
    root.add(tag);
  }
  const bodyMats = [];
  visual.bodyGroup.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!bodyMats.includes(m)) {
          // Sett transparent ÉN gang ved opprettelse så blinking aldri rekompilerer WebGL-shadere!
          m.transparent = true;
          m.opacity = 1;
          bodyMats.push(m);
        }
      });
    }
  });
  return { root, body: visual.bodyGroup, leftLeg: visual.leftLeg, rightLeg: visual.rightLeg, shieldRing, bodyMats, lastOp: 1 };
}

function buildMiniPalm(x, z, sc = 1) {
  const g = new THREE.Group();
  g.position.set(x, -0.3, z);
  g.scale.setScalar(sc);
  const trunkMat = makeMat(0x8c5a2b, 0.9);
  const leafMat = makeMat(0x16a34a, 0.72);
  let tx = 0;
  for (let i = 0; i < 4; i += 1) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.18 - i * 0.02, 0.24 - i * 0.02, 1.15, 6), trunkMat);
    seg.position.set(tx, 0.55 + i * 1.0, 0);
    seg.rotation.z = -0.14;
    g.add(seg);
    tx += 0.14;
  }
  const crown = new THREE.Group();
  crown.position.set(tx, 4.1, 0);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.3, 5), leafMat);
    f.scale.set(0.65, 1.0, 0.25);
    f.rotation.z = Math.PI * 0.72;
    f.rotation.y = a;
    f.position.set(Math.cos(a) * 0.92, -0.22, Math.sin(a) * 0.92);
    crown.add(f);
  }
  g.add(crown);
  return { group: g, crown };
}

export function createBombermanGame3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x00007a);

  const camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 120);
  camera.up.set(0, 0, -1);
  camera.position.set(0, 32, 0);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x0c4a1d, 1.48);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbe6, 1.38);
  sun.position.set(12, 28, 14);
  scene.add(sun);

  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  const floorTex = makeFloorTexture();
  const brickTex = makeBrickTexture();
  const greenBlockTex = makeGreenBlockTexture();
  // MeshBasicMaterial på det flate 2D-brettet gir lik skarphet uten tung 3D-lysregning på 225+ ruter!
  const backdropMat = new THREE.MeshBasicMaterial({ color: 0x00007a });
  const floorMatA = new THREE.MeshBasicMaterial({ map: floorTex, color: 0xffffff });
  const floorMatB = new THREE.MeshBasicMaterial({ map: floorTex, color: 0xf4f6ff });
  const wallMat = new THREE.MeshBasicMaterial({ map: greenBlockTex, color: 0xf0faf0 });
  const wallCapMat = new THREE.MeshBasicMaterial({ map: greenBlockTex, color: 0xffffff });
  const crateMat = new THREE.MeshBasicMaterial({ map: brickTex, color: 0xffffff });
  const bombMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.18, metalness: 0.68 });
  const bombShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
  const bombFuseMat = new THREE.MeshBasicMaterial({ color: 0x9ca3af });
  const bombSparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const puRingMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
  // Delte geometrier så bomber, flammer, blokker og power-ups aldri allokerer nye GPU-buffere under spilling!
  const backdropGeo = new THREE.PlaneGeometry(180, 150);
  const floorGeo = new THREE.BoxGeometry(TILE, 0.24, TILE);
  const pillarGeo = new THREE.BoxGeometry(TILE * 0.96, 1.18, TILE * 0.96);
  const capGeo = new THREE.BoxGeometry(TILE * 0.94, 0.1, TILE * 0.94);
  const brickGeo = new THREE.BoxGeometry(TILE * 0.95, 1.14, TILE * 0.95);
  const bombSphereGeo = new THREE.SphereGeometry(0.54, 16, 14);
  const bombShineGeo = new THREE.CircleGeometry(0.16, 10);
  const bombCapGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.16, 8);
  const bombFuseGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.22, 6);
  const bombSparkGeo = new THREE.OctahedronGeometry(0.18, 0);
  const flameBeamGeo = new THREE.PlaneGeometry(TILE * 1.06, TILE * 1.06);
  const puRingGeo = new THREE.RingGeometry(0.42, 0.56, 16);
  const puPlaneGeo = new THREE.PlaneGeometry(TILE * 0.88, TILE * 0.88);
  const _tmpMat4 = new THREE.Matrix4();
  const _hideMat4 = new THREE.Matrix4().makeScale(0, 0, 0);
  let brickInst = null;
  let lastSentX = NaN;
  let lastSentZ = NaN;
  let camShaking = false;
  const puTextures = {
    bomb: makePowerUpTileTexture('💣', '#0284c7', '#e0f2fe'),
    flame: makePowerUpTileTexture('🔥', '#ea580c', '#ffedd5'),
    speed: makePowerUpTileTexture('⚡', '#16a34a', '#dcfce7'),
    coins: makePowerUpTileTexture('🪙', '#ca8a04', '#fef9c3'),
  };
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const sparkMats = new Map();

  function getSparkMat(color) {
    let m = sparkMats.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color });
      sparkMats.set(color, m);
    }
    return m;
  }

  let debris = [];
  function spawnBurst(x, y, z, color, count = 10) {
    const mat = getSparkMat(color);
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.2;
      debris.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 3.0 + Math.random() * 4.0,
        vz: Math.sin(a) * spd,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  let running = false;
  let rafId = null;
  let bombClockTimer = null;
  let lastTime = 0;
  let elapsed = 0;
  let shakeTimer = 0;
  let lastSyncAt = 0;
  let lastHudAt = 0;
  let matchEnded = false;

  let grid = [];
  let crateMeshes = new Map(); // "c,r" -> mesh
  let powerUps = new Map();    // "c,r" -> { type, mesh, col, row }
  let powerUpPlan = new Map(); // "c,r" -> type
  let bombs = [];              // { id, col, row, ownerId, range, fuse, mesh, passThrough:Set }
  let flames = [];             // { col, row, timer, mesh, ownerId }
  let actors = [];             // { id, name, isLocal, isRemote, slotIdx, x, z, col, row, alive, maxBombs, range, speedLevel, activeBombs, kills, avatar }
  let palms = [];
  let torchFlames = [];
  let moveX = 0;
  let moveZ = 0;
  let spaceHeld = false;
  let spaceHoldTime = 0;
  let autoDropCooldown = 0;
  let localActor = null;
  let nextBombSeq = 0;
  let matchTotalPlayers = 1;
  let initialBrickCount = 0;
  let currentRound = 1;
  let currentSeed = 0;
  let currentSlotConfigs = [];
  let roundTransitionTimer = null;
  let totalBricksClearedAllRounds = 0;
  let waitingRespawn = false;
  let respawnCooldown = 0;
  let lastDeathPos = { col: 0, row: 1 };

  function key(c, r) {
    return `${c},${r}`;
  }

  function removeCrateAt(k) {
    const idx = crateMeshes.get(k);
    if (idx === undefined) return false;
    crateMeshes.delete(k);
    if (brickInst) {
      brickInst.setMatrixAt(idx, _hideMat4);
      brickInst.instanceMatrix.needsUpdate = true;
    }
    return true;
  }

  function clearArena() {
    if (roundTransitionTimer) {
      clearTimeout(roundTransitionTimer);
      roundTransitionTimer = null;
    }
    while (arenaGroup.children.length > 0) {
      arenaGroup.remove(arenaGroup.children[0]);
    }
    for (const d of debris) scene.remove(d.mesh);
    debris = [];
    brickInst = null;
    lastSentX = NaN;
    lastSentZ = NaN;
    crateMeshes.clear();
    powerUps.clear();
    powerUpPlan.clear();
    bombs = [];
    flames = [];
    actors = [];
    palms = [];
    torchFlames = [];
    localActor = null;
    matchEnded = false;
    waitingRespawn = false;
    respawnCooldown = 0;
    initialBrickCount = 0;
  }

  function isSafeSpawnTile(c, r) {
    for (const s of SPAWN_SLOTS) {
      if (s.safe.some(([sc, sr]) => sc === c && sr === r)) return true;
    }
    return false;
  }

  function buildArena(seed, slotConfigs, roundNum = 1, carryStats = null) {
    clearArena();
    currentSeed = seed;
    currentRound = roundNum;
    currentSlotConfigs = slotConfigs;
    const rng = createRng(seed);
    matchTotalPlayers = slotConfigs.length;

    // Dyp kongeblå bakgrunn — ingen solid ytre grønn mur!
    const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
    backdrop.rotation.x = -Math.PI / 2;
    backdrop.position.set(0, -1.25, 0);
    arenaGroup.add(backdrop);

    // Bygg selve 15×15 rutenettet med InstancedMesh (~5 draw calls i stedet for ~500!)
    grid = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(EMPTY));

    const usedSlots = slotConfigs.map((cfg) => SPAWN_SLOTS[cfg.slotIdx % SPAWN_SLOTS.length]);

    // Ekstra grønne uknuselige blokker:
    // Beholder det klassiske 7×7-mønsteret, men varierer de ekstra grønne blokkene
    // tilfeldig fra runde til runde. Samtidig sikres ALLE 8 startplasser med
    // minst 2 røde blokker mot motstanderne (eventuelt 1 grønn blokk med lavere sjanse)!
    const extraWallSet = new Set();
    const guardReserved = new Set();
    for (const seg of EDGE_GUARD_SEGMENTS) {
      for (const [gc, gr] of seg) guardReserved.add(key(gc, gr));
    }
    for (const pair of INNER_GUARD_PAIRS) {
      for (const [gc, gr] of pair) guardReserved.add(key(gc, gr));
    }

    const targetExtra = 10 + Math.floor(rng() * 5); // 10–14 ekstra blokker i selve arenaen
    const shuffledClassic = ROUND1_EXTRA_WALLS.slice().sort(() => rng() - 0.5);
    for (const [bc, br] of shuffledClassic) {
      if (extraWallSet.size >= Math.floor(targetExtra * 0.55)) break;
      const dc = Math.floor(rng() * 3) - 1;
      const dr = Math.floor(rng() * 3) - 1;
      const wc = Math.max(0, Math.min(GRID_W - 1, bc + dc));
      const wr = Math.max(0, Math.min(GRID_H - 1, br + dr));
      const isRegular = wr % 2 === 1 && wc % 2 === 1;
      if (isRegular || isSafeSpawnTile(wc, wr) || guardReserved.has(key(wc, wr))) continue;
      if (SPAWN_SLOTS.some((s) => Math.abs(s.col - wc) + Math.abs(s.row - wr) <= 2)) continue;
      extraWallSet.add(key(wc, wr));
    }
    let tries = 0;
    while (extraWallSet.size < targetExtra && tries < 400) {
      tries += 1;
      const wc = Math.floor(rng() * GRID_W);
      const wr = Math.floor(rng() * GRID_H);
      const isRegular = wr % 2 === 1 && wc % 2 === 1;
      if (isRegular || isSafeSpawnTile(wc, wr) || guardReserved.has(key(wc, wr))) continue;
      if (SPAWN_SLOTS.some((s) => Math.abs(s.col - wc) + Math.abs(s.row - wr) <= 2)) continue;
      extraWallSet.add(key(wc, wr));
    }

    // Legg til vaktblokker i hver korridor mot motstanderne:
    // som regel 2+ røde blokker, eller ~20% sjanse for 1 grønn blokk!
    for (const [, mid] of EDGE_GUARD_SEGMENTS) {
      if (rng() < 0.22) {
        extraWallSet.add(key(mid[0], mid[1]));
      }
    }
    for (const [, outer] of INNER_GUARD_PAIRS) {
      if (rng() < 0.16 && !isSafeSpawnTile(outer[0], outer[1])) {
        extraWallSet.add(key(outer[0], outer[1]));
      }
    }

    const floorAPositions = [];
    const floorBPositions = [];
    const wallPositions = [];
    const brickEntries = [];

    for (let r = 0; r < GRID_H; r += 1) {
      for (let c = 0; c < GRID_W; c += 1) {
        const pos = gridToWorld(c, r);
        if ((r + c) % 2 === 0) floorAPositions.push(pos);
        else floorBPositions.push(pos);

        const k = key(c, r);
        const isPillar = r % 2 === 1 && c % 2 === 1;
        if (isPillar || extraWallSet.has(k)) {
          grid[r][c] = WALL;
          wallPositions.push(pos);
          continue;
        }

        if (isSafeSpawnTile(c, r)) continue;

        grid[r][c] = CRATE;
        brickEntries.push({ k, pos });

        // Mer bomber enn blad og vinger, og litt færre skjold (ingen mynter på brettet!)
        const roll = rng();
        if (roll < 0.15) powerUpPlan.set(k, 'bomb');
        else if (roll < 0.25) powerUpPlan.set(k, 'flame');
        else if (roll < 0.33) powerUpPlan.set(k, 'speed');
        else if (roll < 0.37) powerUpPlan.set(k, 'shield');
      }
    }

    const floorAInst = new THREE.InstancedMesh(floorGeo, floorMatA, floorAPositions.length);
    floorAInst.frustumCulled = false;
    floorAPositions.forEach((p, idx) => {
      _tmpMat4.makeTranslation(p.x, -0.12, p.z);
      floorAInst.setMatrixAt(idx, _tmpMat4);
    });
    floorAInst.instanceMatrix.needsUpdate = true;

    const floorBInst = new THREE.InstancedMesh(floorGeo, floorMatB, floorBPositions.length);
    floorBInst.frustumCulled = false;
    floorBPositions.forEach((p, idx) => {
      _tmpMat4.makeTranslation(p.x, -0.12, p.z);
      floorBInst.setMatrixAt(idx, _tmpMat4);
    });
    floorBInst.instanceMatrix.needsUpdate = true;
    arenaGroup.add(floorAInst, floorBInst);

    if (wallPositions.length > 0) {
      const pillarInst = new THREE.InstancedMesh(pillarGeo, wallMat, wallPositions.length);
      const capInst = new THREE.InstancedMesh(capGeo, wallCapMat, wallPositions.length);
      pillarInst.frustumCulled = false;
      capInst.frustumCulled = false;
      wallPositions.forEach((p, idx) => {
        _tmpMat4.makeTranslation(p.x, 0.59, p.z);
        pillarInst.setMatrixAt(idx, _tmpMat4);
        _tmpMat4.makeTranslation(p.x, 1.21, p.z);
        capInst.setMatrixAt(idx, _tmpMat4);
      });
      pillarInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      arenaGroup.add(pillarInst, capInst);
    }

    if (brickEntries.length > 0) {
      brickInst = new THREE.InstancedMesh(brickGeo, crateMat, brickEntries.length);
      brickInst.frustumCulled = false;
      brickEntries.forEach(({ k, pos }, idx) => {
        _tmpMat4.makeTranslation(pos.x, 0.57, pos.z);
        brickInst.setMatrixAt(idx, _tmpMat4);
        crateMeshes.set(k, idx);
      });
      brickInst.instanceMatrix.needsUpdate = true;
      arenaGroup.add(brickInst);
    }

    // BFS-sjekk fra alle 8 startplasser: fjern enhver rød murstein som er stengt inne bak grønne blokker!
    const reachable = new Set();
    const queue = [];
    for (const s of SPAWN_SLOTS) {
      if (grid[s.row][s.col] !== WALL) {
        const sk = key(s.col, s.row);
        if (!reachable.has(sk)) {
          reachable.add(sk);
          queue.push([s.col, s.row]);
        }
      }
    }
    const bfsDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length > 0) {
      const [cc, rr] = queue.shift();
      for (const [dc, dr] of bfsDirs) {
        const nc = cc + dc;
        const nr = rr + dr;
        if (nc < 0 || nc >= GRID_W || nr < 0 || nr >= GRID_H) continue;
        if (grid[nr][nc] === WALL) continue;
        const nk = key(nc, nr);
        if (!reachable.has(nk)) {
          reachable.add(nk);
          queue.push([nc, nr]);
        }
      }
    }
    for (let r = 0; r < GRID_H; r += 1) {
      for (let c = 0; c < GRID_W; c += 1) {
        if (grid[r][c] === CRATE) {
          const rk = key(c, r);
          if (!reachable.has(rk)) {
            grid[r][c] = EMPTY;
            removeCrateAt(rk);
            powerUpPlan.delete(rk);
          }
        }
      }
    }

    initialBrickCount = crateMeshes.size;

    // Spawn alle ekte spillere (1 for alene-modus, 2–8 for multiplayer — ingen boter!)
    slotConfigs.forEach((cfg) => {
      const slot = SPAWN_SLOTS[cfg.slotIdx % SPAWN_SLOTS.length];
      const pos = gridToWorld(slot.col, slot.row);
      const tagCol = cfg.isLocal ? '#15803d' : '#0e7490';
      const avatar = createExactAvatar(cfg.appearance, cfg.equipped, cfg.name, tagCol);
      avatar.root.position.set(pos.x, 0, pos.z);
      arenaGroup.add(avatar.root);
      const prev = carryStats && carryStats.get(cfg.id);

      const actor = {
        id: cfg.id,
        name: cfg.name,
        isLocal: Boolean(cfg.isLocal),
        isRemote: Boolean(cfg.isRemote),
        slotIdx: cfg.slotIdx,
        x: pos.x,
        z: pos.z,
        visX: pos.x,
        visZ: pos.z,
        targetX: pos.x,
        targetZ: pos.z,
        col: slot.col,
        row: slot.row,
        alive: true,
        maxBombs: prev ? prev.maxBombs : 1,
        range: prev ? prev.range : 1,
        speedLevel: prev ? prev.speedLevel : 0,
        activeBombs: 0,
        kills: prev ? prev.kills : 0,
        invulnTimer: SPAWN_INVULN_SEC,
        flameExposure: 0,
        avatar,
      };
      actors.push(actor);
      if (actor.isLocal) localActor = actor;
    });
  }

  function makePowerUpSpriteTex(type) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 160, 160);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (type === 'bomb') {
      // Eksakt gullbombe som på bildet: blank gyllen kule, lys toppglans, gullkrage, lunte og gnist
      const grad = ctx.createRadialGradient(64, 72, 12, 80, 92, 54);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, '#fef08a');
      grad.addColorStop(0.7, '#facc15');
      grad.addColorStop(1, '#ca8a04');
      // Hals/krage
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#6b4f0b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(66, 30, 28, 22, 5);
      ctx.fill();
      ctx.stroke();
      // Lunte + gnist
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(86, 32);
      ctx.quadraticCurveTo(106, 14, 118, 24);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(118, 24, 9, 0, Math.PI * 2);
      ctx.fill();
      // Kule
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#6b4f0b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(80, 94, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hvit refleks oppe til venstre
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(61, 74, 14, 9, -0.65, 0, Math.PI * 2);
      ctx.fill();
      // Lys nedre kantrefleks
      ctx.strokeStyle = 'rgba(255,255,220,0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(80, 94, 38, 0.35, 1.9);
      ctx.stroke();
    } else if (type === 'speed') {
      // Eksakt gullvinge som på bildet: buet gyllen vinge opp mot høyre med fjærstriper
      const grad = ctx.createLinearGradient(22, 128, 138, 34);
      grad.addColorStop(0, '#eab308');
      grad.addColorStop(0.45, '#fde047');
      grad.addColorStop(1, '#ffffff');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#6b4f0b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(22, 126);
      ctx.quadraticCurveTo(32, 46, 138, 30);
      ctx.quadraticCurveTo(118, 66, 86, 76);
      ctx.quadraticCurveTo(114, 80, 128, 86);
      ctx.quadraticCurveTo(100, 104, 68, 104);
      ctx.quadraticCurveTo(92, 114, 104, 120);
      ctx.quadraticCurveTo(68, 132, 22, 126);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fjærlinjer i hvitt & varmt gull
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(34, 106);
      ctx.quadraticCurveTo(66, 62, 120, 44);
      ctx.stroke();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(36, 114);
      ctx.quadraticCurveTo(72, 86, 104, 84);
      ctx.moveTo(38, 121);
      ctx.quadraticCurveTo(64, 108, 88, 108);
      ctx.stroke();
    } else if (type === 'flame') {
      // Eksakt gullblad som på bildet: spisst diagonalt todelt blad med klar hvit midtribb
      ctx.strokeStyle = '#6b4f0b';
      ctx.lineWidth = 6;
      // Lys øvre/venstre halvdel
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(132, 26);
      ctx.quadraticCurveTo(44, 34, 28, 132);
      ctx.lineTo(132, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dypere gyllen nedre/høyre halvdel
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(132, 26);
      ctx.quadraticCurveTo(124, 116, 28, 132);
      ctx.lineTo(132, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hvit midtribb
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(126, 32);
      ctx.lineTo(34, 126);
      ctx.stroke();
    } else {
      // Gullskjold i samme skarpe gullstil
      const grad = ctx.createLinearGradient(30, 24, 130, 140);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, '#fef08a');
      grad.addColorStop(0.75, '#facc15');
      grad.addColorStop(1, '#ca8a04');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#6b4f0b';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(80, 18);
      ctx.lineTo(130, 38);
      ctx.quadraticCurveTo(130, 108, 80, 142);
      ctx.quadraticCurveTo(30, 108, 30, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(80, 38);
      ctx.lineTo(80, 120);
      ctx.moveTo(50, 74);
      ctx.lineTo(110, 74);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const powerUpSpriteTextures = {
    bomb: makePowerUpSpriteTex('bomb'),
    flame: makePowerUpSpriteTex('flame'),
    speed: makePowerUpSpriteTex('speed'),
    shield: makePowerUpSpriteTex('shield'),
  };

  function makeGoldenPowerUpMesh(type) {
    const tex = powerUpSpriteTextures[type] || powerUpSpriteTextures.bomb;
    const plane = new THREE.Mesh(
      puPlaneGeo,
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05 })
    );
    return plane;
  }

  function spawnPowerUp(col, row, type) {
    const k = key(col, row);
    if (powerUps.has(k)) return;
    const pos = gridToWorld(col, row);
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    const ring = new THREE.Mesh(puRingGeo, puRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const core = makeGoldenPowerUpMesh(type);
    // Vend gullfigurene rett opp mot 2D-kameraet ovenfra så de ser sylskarpe ut!
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.8;
    g.add(ring, core);
    arenaGroup.add(g);
    powerUps.set(k, {
      type,
      mesh: g,
      core,
      col,
      row,
      // Skjoldet varer bare i 10 sekunder på banen og blinker de siste 3 sekundene!
      life: type === 'shield' ? 10.0 : null,
    });
  }

  function getBombAt(col, row) {
    return bombs.find((b) => b.col === col && b.row === row) || null;
  }

  function isTileBlockedFor(actor, col, row) {
    if (col < 0 || col >= GRID_W || row < 0 || row >= GRID_H) return true;
    if (grid[row][col] !== EMPTY) return true;
    const b = getBombAt(col, row);
    if (b && !b.passThrough.has(actor.id)) return true;
    return false;
  }

  function dropBomb(actorId, forcedCol = null, forcedRow = null, forcedId = null, fromNetwork = false, forcedExplodeAt = null) {
    const actor = actors.find((a) => a.id === actorId);
    if (!actor || !actor.alive) return false;
    if (!fromNetwork && actor.activeBombs >= actor.maxBombs) return false;

    const col = forcedCol !== null ? forcedCol : worldToGrid(actor.x, actor.z).col;
    const row = forcedRow !== null ? forcedRow : worldToGrid(actor.x, actor.z).row;
    if (grid[row][col] !== EMPTY || getBombAt(col, row)) return false;

    const pos = gridToWorld(col, row);
    const bg = new THREE.Group();
    bg.position.set(pos.x, 0, pos.z);
    const sphere = new THREE.Mesh(bombSphereGeo, bombMat);
    sphere.position.y = 0.62;
    const shine = new THREE.Mesh(bombShineGeo, bombShineMat);
    shine.rotation.x = -Math.PI / 2;
    shine.position.set(-0.18, 1.17, -0.14);
    const fuseGroup = new THREE.Group();
    fuseGroup.rotation.x = -Math.PI / 2;
    fuseGroup.position.set(0, 1.05, 0);
    const cap = new THREE.Mesh(bombCapGeo, bombMat);
    cap.position.set(0, 0.44, 0);
    const fuse = new THREE.Mesh(bombFuseGeo, bombFuseMat);
    fuse.position.set(0.08, 0.56, 0);
    fuse.rotation.z = -0.5;
    const spark = new THREE.Mesh(bombSparkGeo, bombSparkMat);
    spark.position.set(0.16, 0.66, 0);
    fuseGroup.add(cap, fuse, spark);
    bg.add(sphere, shine, fuseGroup);
    arenaGroup.add(bg);

    const passThrough = new Set();
    actors.forEach((a) => {
      if (a.alive && Math.hypot(a.x - pos.x, a.z - pos.z) < TILE * 0.72) {
        passThrough.add(a.id);
      }
    });

    const bombId = forcedId || `${actor.id}-b-${nextBombSeq++}`;
    const explodeAt = Number(forcedExplodeAt) > 0 ? Number(forcedExplodeAt) : (Date.now() + Math.round(FUSE_SEC * 1000));
    actor.activeBombs += 1;
    bombs.push({
      id: bombId,
      col,
      row,
      ownerId: actor.id,
      range: actor.range,
      fuse: Math.max(0, (explodeAt - Date.now()) / 1000),
      explodeAt,
      mesh: bg,
      sphere,
      spark,
      passThrough,
    });

    if (actor.isLocal && !fromNetwork && callbacks.onBomb) {
      callbacks.onBomb({ id: bombId, col, row, range: actor.range, explodeAt });
    }
    return true;
  }

  const flameBeamMats = {
    h: new THREE.MeshBasicMaterial({ map: makeFlameBeamTexture('h'), transparent: true, depthWrite: false }),
    v: new THREE.MeshBasicMaterial({ map: makeFlameBeamTexture('v'), transparent: true, depthWrite: false }),
    c: new THREE.MeshBasicMaterial({ map: makeFlameBeamTexture('c'), transparent: true, depthWrite: false }),
  };

  function addFlameTile(col, row, ownerId, range = 1, step = 0, axis = 'c') {
    const pos = gridToWorld(col, row);
    const fg = new THREE.Group();
    fg.position.set(pos.x, 0, pos.z);
    // Sømløs hvit-gul laserstråle (akkurat som på referansebildet!)
    const beam = new THREE.Mesh(
      flameBeamGeo,
      flameBeamMats[axis] || flameBeamMats.c
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.y = 1.28;
    fg.add(beam);
    arenaGroup.add(fg);
    flames.push({ col, row, timer: FLAME_SEC, endAt: Date.now() + Math.round(FLAME_SEC * 1000), mesh: fg, ownerId, range, step });
  }

  function burnPowerUpAt(col, row) {
    const k = key(col, row);
    const pu = powerUps.get(k);
    if (!pu) return;
    arenaGroup.remove(pu.mesh);
    powerUps.delete(k);
    const pp = gridToWorld(col, row);
    spawnBurst(pp.x, 0.55, pp.z, 0xfef08a, 8);
  }

  function detonateBomb(bomb) {
    const idx = bombs.indexOf(bomb);
    if (idx === -1) return;
    bombs.splice(idx, 1);
    arenaGroup.remove(bomb.mesh);

    const owner = actors.find((a) => a.id === bomb.ownerId);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    const wp = gridToWorld(bomb.col, bomb.row);
    spawnBurst(wp.x, 0.65, wp.z, 0xfef08a, 10);
    spawnBurst(wp.x, 0.9, wp.z, 0xffffff, 7);
    shakeTimer = Math.max(shakeTimer, 0.22);
    if (callbacks.onExplode) callbacks.onExplode();

    burnPowerUpAt(bomb.col, bomb.row);
    addFlameTile(bomb.col, bomb.row, bomb.ownerId, bomb.range, 0, 'c');

    const dirs = [[1, 0, 'h'], [-1, 0, 'h'], [0, 1, 'v'], [0, -1, 'v']];
    for (const [dc, dr, axis] of dirs) {
      for (let step = 1; step <= bomb.range; step += 1) {
        const nc = bomb.col + dc * step;
        const nr = bomb.row + dr * step;
        if (nc < 0 || nc >= GRID_W || nr < 0 || nr >= GRID_H) break;
        if (grid[nr][nc] === WALL) break;

        // Kjedereaksjon — litt raskere smell mellom bombene! (synkronisert med absolutt klokketid!)
        const hitBomb = getBombAt(nc, nr);
        if (hitBomb) {
          const chainAt = Date.now() + 180;
          if (chainAt < hitBomb.explodeAt) {
            hitBomb.explodeAt = chainAt;
            hitBomb.fuse = Math.min(hitBomb.fuse, 0.18);
          }
        }

        if (grid[nr][nc] === CRATE) {
          grid[nr][nc] = EMPTY;
          const k = key(nc, nr);
          removeCrateAt(k);
          const cp = gridToWorld(nc, nr);
          spawnBurst(cp.x, 0.6, cp.z, 0xc82b18, 9);
          spawnBurst(cp.x, 0.75, cp.z, 0xffffff, 5);
          addFlameTile(nc, nr, bomb.ownerId, bomb.range, step, axis);
          const pType = powerUpPlan.get(k);
          if (pType) {
            powerUpPlan.delete(k);
            spawnPowerUp(nc, nr, pType);
          }
          break;
        }
        burnPowerUpAt(nc, nr);
        addFlameTile(nc, nr, bomb.ownerId, bomb.range, step, axis);
      }
    }
  }

  function killActor(victim, killerId) {
    if (!victim || !victim.alive || victim.invulnTimer > 0) return;
    victim.alive = false;
    const deathCell = worldToGrid(victim.x, victim.z);
    if (victim.isLocal) {
      lastDeathPos = { col: deathCell.col, row: deathCell.row };
      waitingRespawn = true;
      respawnCooldown = RESPAWN_WAIT_SEC;
    }
    spawnBurst(victim.x, 0.9, victim.z, 0xf43f5e, 14);
    spawnBurst(victim.x, 1.2, victim.z, 0xfde047, 10);
    victim.avatar.root.visible = false;

    const killer = actors.find((a) => a.id === killerId);
    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      if (callbacks.onKill) {
        callbacks.onKill({ killerId: killer.id, killerName: killer.name, victimId: victim.id, victimName: victim.name, isLocalKill: killer.isLocal });
      }
    } else if (callbacks.onEliminated) {
      callbacks.onEliminated({ victimId: victim.id, victimName: victim.name, isLocal: victim.isLocal });
    }

    if (victim.isLocal && callbacks.onLocalDeath) {
      callbacks.onLocalDeath();
    }
  }

  function findRespawnSlot(avoidCol, avoidRow) {
    const isDanger = (c, r) =>
      bombs.some((b) => Math.abs(b.col - c) <= b.range + 1 && Math.abs(b.row - r) <= b.range + 1) ||
      flames.some((f) => f.col === c && f.row === r);

    // Velg kun blant de 8 faste spawn-plassene (4 hjørner + 4 midtpunkt), langt unna forrige dødsplass!
    const candidates = SPAWN_SLOTS
      .map((s, idx) => ({
        slot: s,
        idx,
        dist: Math.abs(s.col - avoidCol) + Math.abs(s.row - avoidRow),
        safeNow: s.safe.every(([sc, sr]) => !isDanger(sc, sr)),
      }))
      .filter((item) => item.dist >= 5);

    const safeFar = candidates.filter((item) => item.safeNow).sort((a, b) => b.dist - a.dist);
    if (safeFar.length > 0) {
      const pool = safeFar.slice(0, Math.min(5, safeFar.length));
      return pool[Math.floor(Math.random() * pool.length)].slot;
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.dist - a.dist);
      return candidates[0].slot;
    }

    const fallback = SPAWN_SLOTS
      .map((s) => ({ slot: s, dist: Math.abs(s.col - avoidCol) + Math.abs(s.row - avoidRow) }))
      .sort((a, b) => b.dist - a.dist)[0];
    return fallback.slot;
  }

  function clearSafePocket(slot) {
    for (const [c, r] of slot.safe) {
      if (c < 0 || c >= GRID_W || r < 0 || r >= GRID_H) continue;
      if (grid[r][c] === CRATE) {
        grid[r][c] = EMPTY;
        removeCrateAt(key(c, r));
      }
    }
  }

  function respawnLocal() {
    if (!localActor || !waitingRespawn || respawnCooldown > 0 || matchEnded) return false;
    const slot = findRespawnSlot(lastDeathPos.col, lastDeathPos.row);
    clearSafePocket(slot);
    const pos = gridToWorld(slot.col, slot.row);
    localActor.x = pos.x;
    localActor.z = pos.z;
    localActor.visX = pos.x;
    localActor.visZ = pos.z;
    localActor.col = slot.col;
    localActor.row = slot.row;
    localActor.alive = true;
    localActor.maxBombs = 1;
    localActor.range = 1;
    localActor.speedLevel = 0;
    localActor.activeBombs = 0;
    localActor.invulnTimer = RESPAWN_INVULN_SEC;
    localActor.flameExposure = 0;
    localActor.avatar.root.position.set(pos.x, 0, pos.z);
    localActor.avatar.root.visible = true;
    waitingRespawn = false;
    spawnBurst(pos.x, 0.9, pos.z, 0xfef08a, 10);
    if (callbacks.onRespawn) {
      callbacks.onRespawn({ x: pos.x, z: pos.z, col: slot.col, row: slot.row });
    }
    return true;
  }

  function respawnRemote(actorId, x, z) {
    const a = actors.find((item) => item.id === actorId);
    if (!a || a.isLocal) return;
    a.x = Number(x) || a.x;
    a.z = Number(z) || a.z;
    a.targetX = a.x;
    a.targetZ = a.z;
    a.alive = true;
    a.invulnTimer = RESPAWN_INVULN_SEC;
    a.avatar.root.position.set(a.x, 0, a.z);
    a.avatar.root.visible = true;
  }

  function removeActor(actorId) {
    const victim = actors.find((a) => a.id === actorId);
    if (!victim || !victim.alive || victim.isLocal) return;
    victim.alive = false;
    victim.avatar.root.visible = false;
    checkMatchEnd();
  }

  function advanceToNextRound() {
    if (matchEnded || roundTransitionTimer) return;
    const clearedRound = currentRound;
    const nextRound = currentRound + 1;
    totalBricksClearedAllRounds += initialBrickCount;
    const carryStats = new Map();
    actors.forEach((a) => {
      // Ny runde = start helt uten oppgraderinger igjen (beholder kun kills!)
      carryStats.set(a.id, {
        maxBombs: 1,
        range: 1,
        speedLevel: 0,
        kills: a.kills,
      });
    });
    if (callbacks.onRoundClear) {
      callbacks.onRoundClear({
        clearedRound,
        nextRound,
        bricksCleared: initialBrickCount,
      });
    }
    const nextSeed = ((currentSeed * 1664525 + 1013904223 + nextRound * 97) >>> 0);
    const savedConfigs = currentSlotConfigs;
    roundTransitionTimer = setTimeout(() => {
      roundTransitionTimer = null;
      if (!running || matchEnded) return;
      buildArena(nextSeed, savedConfigs, nextRound, carryStats);
    }, 1800);
  }

  function checkMatchEnd() {
    if (matchEnded) return;
    if (crateMeshes.size === 0 && !roundTransitionTimer) {
      advanceToNextRound();
    }
  }

  function moveActorSmooth(actor, dx, dz, dt) {
    const rawX = Math.sign(dx);
    const rawZ = Math.sign(dz);
    if (rawX === 0 && rawZ === 0) {
      actor.avatar.leftLeg.rotation.x *= 0.84;
      actor.avatar.rightLeg.rotation.x *= 0.84;
      return;
    }

    const speed = SPEED_TABLE[Math.min(SPEED_TABLE.length - 1, actor.speedLevel)] ?? 2.35;
    let stepDist = speed * dt;
    const curCell = worldToGrid(actor.x, actor.z);
    const curCenter = gridToWorld(curCell.col, curCell.row);
    const EPS = 0.008;

    let effX = rawX;
    let effZ = rawZ;
    let cornerDance = false;

    if (rawX !== 0 && rawZ !== 0) {
      const canX = !isTileBlockedFor(actor, curCell.col + rawX, curCell.row);
      const canZ = !isTileBlockedFor(actor, curCell.col, curCell.row + rawZ);
      if (canX && canZ) {
        // Ekte hjørnekryss: still deg helt rett på ruten og dans til én pil slippes!
        cornerDance = true;
      } else if (canX && !canZ) {
        effZ = 0;
      } else if (canZ && !canX) {
        effX = 0;
      } else {
        effX = 0;
        effZ = 0;
      }
    }

    let nextX = actor.x;
    let nextZ = actor.z;

    if (cornerDance) {
      // Sentrér helt rett på hjørnet (én akse av gangen så du aldri går diagonalt!)
      const offX = curCenter.x - actor.x;
      const offZ = curCenter.z - actor.z;
      if (Math.abs(offX) > EPS && Math.abs(offX) >= Math.abs(offZ)) {
        nextX = actor.x + Math.sign(offX) * Math.min(Math.abs(offX), stepDist);
      } else if (Math.abs(offZ) > EPS) {
        nextZ = actor.z + Math.sign(offZ) * Math.min(Math.abs(offZ), stepDist);
      } else {
        nextX = curCenter.x;
        nextZ = curCenter.z;
      }
    } else if (effX !== 0) {
      // 100 % på rett horisontal linje: rett først inn på radsenteret, deretter kun langs X!
      const offZ = curCenter.z - actor.z;
      const aheadBlocked = isTileBlockedFor(actor, curCell.col + effX, curCell.row);
      if (Math.abs(offZ) > EPS) {
        if (!aheadBlocked || Math.abs(actor.x - curCenter.x) > EPS) {
          const moveZ = Math.min(Math.abs(offZ), stepDist);
          nextZ = actor.z + Math.sign(offZ) * moveZ;
          if (Math.abs(curCenter.z - nextZ) <= EPS) {
            nextZ = curCenter.z;
            stepDist -= moveZ;
          } else {
            stepDist = 0;
          }
        } else {
          stepDist = 0;
        }
      } else {
        nextZ = curCenter.z;
      }
      if (stepDist > 0) {
        const targetX = actor.x + effX * stepDist;
        if (aheadBlocked) {
          if ((effX > 0 && targetX > curCenter.x) || (effX < 0 && targetX < curCenter.x)) {
            nextX = curCenter.x;
          } else {
            nextX = targetX;
          }
        } else {
          nextX = targetX;
        }
      }
    } else if (effZ !== 0) {
      // 100 % på rett vertikal linje: rett først inn på kolonnesenteret, deretter kun langs Z!
      const offX = curCenter.x - actor.x;
      const aheadBlocked = isTileBlockedFor(actor, curCell.col, curCell.row + effZ);
      if (Math.abs(offX) > EPS) {
        if (!aheadBlocked || Math.abs(actor.z - curCenter.z) > EPS) {
          const moveX = Math.min(Math.abs(offX), stepDist);
          nextX = actor.x + Math.sign(offX) * moveX;
          if (Math.abs(curCenter.x - nextX) <= EPS) {
            nextX = curCenter.x;
            stepDist -= moveX;
          } else {
            stepDist = 0;
          }
        } else {
          stepDist = 0;
        }
      } else {
        nextX = curCenter.x;
      }
      if (stepDist > 0) {
        const targetZ = actor.z + effZ * stepDist;
        if (aheadBlocked) {
          if ((effZ > 0 && targetZ > curCenter.z) || (effZ < 0 && targetZ < curCenter.z)) {
            nextZ = curCenter.z;
          } else {
            nextZ = targetZ;
          }
        } else {
          nextZ = targetZ;
        }
      }
    }

    actor.x = Math.max(OFFSET_X, Math.min(OFFSET_X + (GRID_W - 1) * TILE, nextX));
    actor.z = Math.max(OFFSET_Z, Math.min(OFFSET_Z + (GRID_H - 1) * TILE, nextZ));
    const finalCell = worldToGrid(actor.x, actor.z);
    if (isTileBlockedFor(actor, finalCell.col, finalCell.row)) {
      actor.x = curCenter.x;
      actor.z = curCenter.z;
    }

    if (cornerDance) {
      const danceX = Math.sin(elapsed * 30) * 0.08;
      const danceZ = -Math.abs(Math.sin(elapsed * 30)) * 0.065;
      actor.avatar.root.position.set(actor.x + danceX, 0, actor.z + danceZ);
      actor.avatar.body.rotation.y = Math.sin(elapsed * 22) * 0.45;
      actor.avatar.body.rotation.z = Math.sin(elapsed * 30) * 0.2;
      const dLeg = elapsed * 26;
      actor.avatar.leftLeg.rotation.x = Math.sin(dLeg) * 0.65;
      actor.avatar.rightLeg.rotation.x = -Math.sin(dLeg) * 0.65;
    } else {
      // Nøyaktig posisjon på rutenettet — ingen kutting i hjørner eller forsinket glid!
      actor.avatar.root.position.set(actor.x, 0, actor.z);
      actor.avatar.body.rotation.y = effX * 0.26;
      actor.avatar.body.rotation.z = -effX * 0.06;
      const moving = Math.abs(actor.x - curCenter.x) > 0.001 || Math.abs(actor.z - curCenter.z) > 0.001 || effX !== 0 || effZ !== 0;
      if (moving) {
        const walk = elapsed * (12 + actor.speedLevel * 2);
        actor.avatar.leftLeg.rotation.x = Math.sin(walk) * 0.52;
        actor.avatar.rightLeg.rotation.x = -Math.sin(walk) * 0.52;
      }
    }

    // Oppdater bomb walk-off passThrough
    for (const b of bombs) {
      if (b.passThrough.has(actor.id)) {
        const bp = gridToWorld(b.col, b.row);
        if (Math.hypot(actor.x - bp.x, actor.z - bp.z) > TILE * 0.8) {
          b.passThrough.delete(actor.id);
        }
      }
    }

    // Power-up sjekk!
    const cell = worldToGrid(actor.x, actor.z);
    actor.col = cell.col;
    actor.row = cell.row;
    const k = key(cell.col, cell.row);
    const pu = powerUps.get(k);
    if (pu) {
      arenaGroup.remove(pu.mesh);
      powerUps.delete(k);
      if (pu.type === 'bomb') actor.maxBombs += 1;
      else if (pu.type === 'flame') actor.range += 1;
      else if (pu.type === 'speed') actor.speedLevel = Math.min(MAX_SPEED_LEVEL, actor.speedLevel + 1);
      else if (pu.type === 'shield') actor.invulnTimer = Math.max(actor.invulnTimer, SHIELD_PICKUP_SEC);
      spawnBurst(actor.x, 0.7, actor.z, 0xfef08a, 12);
      if (actor.isLocal && callbacks.onPowerUp) {
        callbacks.onPowerUp(pu.type);
      }
    }
  }

  function setRemoteActorPos(actorId, x, z) {
    const a = actors.find((item) => item.id === actorId);
    if (!a || !a.alive || a.isLocal) return;
    a.targetX = Number(x) || a.x;
    a.targetZ = Number(z) || a.z;
  }

  function setMovement(dx, dz) {
    moveX = dx;
    moveZ = dz;
  }

  function resize() {
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    const aspect = w / h;
    const boardSpan = GRID_W * TILE + 1.4;
    const halfHBase = boardSpan / 2;
    const halfW = Math.max(halfHBase * aspect, boardSpan / 2);
    const halfH = halfW / aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (!lastTime) {
      lastTime = now;
      renderer.render(scene, camera);
      return;
    }
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = rawDt > 0 ? Math.min(rawDt, 0.05) : 0;
    elapsed += dt;

    if (localActor && localActor.alive && !waitingRespawn && !matchEnded) {
      moveActorSmooth(localActor, moveX, moveZ, dt);
      if (autoDropCooldown > 0) autoDropCooldown = Math.max(0, autoDropCooldown - dt);
      if (spaceHeld) {
        spaceHoldTime += dt;
        // Litt mindre sensitiv auto-slipp: hold i minst 0,22s og vent 0,30s mellom automatiske bomber!
        if (spaceHoldTime >= 0.22 && autoDropCooldown <= 0) {
          if (dropBomb(localActor.id)) {
            autoDropCooldown = 0.3;
          }
        }
      } else {
        spaceHoldTime = 0;
      }
      if (callbacks.onMove && matchTotalPlayers > 1 && now - lastSyncAt >= 85) {
        if (Number.isNaN(lastSentX) || Math.hypot(localActor.x - lastSentX, localActor.z - lastSentZ) > 0.005) {
          lastSyncAt = now;
          lastSentX = localActor.x;
          lastSentZ = localActor.z;
          callbacks.onMove(localActor.x, localActor.z);
        }
      }
    }

    if (waitingRespawn && respawnCooldown > 0) {
      respawnCooldown = Math.max(0, respawnCooldown - dt);
    }

    for (const a of actors) {
      if (!a.alive) continue;
      if (a.invulnTimer > 0) {
        a.invulnTimer = Math.max(0, a.invulnTimer - dt);
        const blinkRate = a.invulnTimer < 1.2 ? 6 : 3.5;
        const blinkDim = Math.floor(elapsed * blinkRate) % 2 === 1;
        a.avatar.shieldRing.visible = a.invulnTimer > 0;
        if (a.avatar.shieldRing.visible) {
          const sp = 1 + Math.sin(elapsed * 4.5) * 0.08;
          a.avatar.shieldRing.scale.setScalar(sp);
          a.avatar.shieldRing.material.opacity = blinkDim ? 0.35 : 0.88;
        }
        // Karakteren forblir synlig hele tiden — blinker bare mellom 100 % og 50 % gjennomsiktig (ingen shader-hakking!)
        a.avatar.root.visible = true;
        const desiredOp = blinkDim ? 0.5 : 1.0;
        if (a.avatar.lastOp !== desiredOp) {
          a.avatar.lastOp = desiredOp;
          for (const m of a.avatar.bodyMats) {
            m.opacity = desiredOp;
          }
        }
      } else {
        a.avatar.shieldRing.visible = false;
        a.avatar.root.visible = true;
        if (a.avatar.lastOp !== 1.0) {
          a.avatar.lastOp = 1.0;
          for (const m of a.avatar.bodyMats) {
            m.opacity = 1.0;
          }
        }
      }
      if (a.isRemote) {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        if (Math.hypot(dx, dz) > 0.05) {
          a.x += dx * Math.min(1, dt * 12);
          a.z += dz * Math.min(1, dt * 12);
          a.avatar.root.position.set(a.x, 0, a.z);
          const dirLen = Math.hypot(dx, dz) || 1;
          a.avatar.body.rotation.y = (dx / dirLen) * 0.28;
        }
      }
    }

    // Oppdater bomber & eksplosjoner via absolutt klokketid (eksploderer også hvis fanen er i bakgrunnen!)
    const wallNow = Date.now();
    for (let i = bombs.length - 1; i >= 0; i -= 1) {
      const b = bombs[i];
      b.fuse = (b.explodeAt - wallNow) / 1000;
      const urgency = 1 + Math.max(0, FUSE_SEC - b.fuse) * 3.5;
      const pulse = 1 + Math.sin(elapsed * 8 * urgency) * 0.1;
      b.sphere.scale.setScalar(pulse);
      b.spark.scale.setScalar(0.85 + Math.sin(elapsed * 26) * 0.25);
      if (b.fuse <= 0) detonateBomb(b);
    }

    // Oppdater flammer & sjekk kills via absolutt klokketid
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      const f = flames[i];
      f.timer = (f.endAt - wallNow) / 1000;
      if (f.timer <= 0) {
        arenaGroup.remove(f.mesh);
        flames.splice(i, 1);
        continue;
      }
      f.mesh.scale.set(1, Math.max(0.2, f.timer / FLAME_SEC), 1);
    }

    if (!matchEnded) {
      for (const a of actors) {
        if (!a.alive) continue;
        if (a.invulnTimer > 0) {
          a.flameExposure = 0;
          continue;
        }
        const ag = worldToGrid(a.x, a.z);
        const hittingFlame = flames.find((f) => f.col === ag.col && f.row === ag.row);
        if (hittingFlame) {
          a.flameExposure = (a.flameExposure || 0) + dt;
          const beamBonus = Math.max(0, ((hittingFlame.range || 1) - 1) * 0.02 + (hittingFlame.step || 0) * 0.015);
          const graceNeeded = Math.min(0.28, FLAME_GRACE_BASE + beamBonus);
          if (a.flameExposure >= graceNeeded) {
            a.flameExposure = 0;
            killActor(a, hittingFlame.ownerId);
          }
        } else if (a.flameExposure > 0) {
          a.flameExposure = Math.max(0, a.flameExposure - dt * 2.5);
        }
      }
    }

    // Animer gull-power-ups flatt mot 2D-kameraet ovenfra (skjold forsvinner etter 10s, blinker siste 3s!)
    for (const [pk, pu] of Array.from(powerUps.entries())) {
      if (pu.life !== null && pu.life !== undefined) {
        pu.life -= dt;
        if (pu.life <= 0) {
          arenaGroup.remove(pu.mesh);
          powerUps.delete(pk);
          continue;
        }
        pu.mesh.visible = pu.life > 3.0 || Math.floor(elapsed * 6) % 2 === 0;
      }
      pu.core.rotation.z = Math.sin(elapsed * 2.4 + pu.col) * 0.14;
      const pulse = 1 + Math.sin(elapsed * 4.5 + pu.col) * 0.06;
      pu.core.scale.setScalar(pulse);
    }
    for (const p of palms) p.crown.rotation.z = Math.sin(elapsed * 1.4 + p.group.position.x) * 0.05;
    for (const t of torchFlames) t.mesh.scale.set(1, 0.88 + Math.sin(elapsed * 14 + t.phase) * 0.16, 1);

    for (let i = debris.length - 1; i >= 0; i -= 1) {
      const d = debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        scene.remove(d.mesh);
        debris.splice(i, 1);
        continue;
      }
      d.vy -= 14 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.scale.setScalar(Math.max(0.05, d.life * 1.4));
    }

    // Micro camera shake på eksplosjon (kun oppdater kamera når det faktisk rister!)
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      const sx = (Math.random() - 0.5) * 0.35;
      const sz = (Math.random() - 0.5) * 0.35;
      camera.position.set(sx, 32, sz);
      camera.lookAt(sx, 0, sz);
      camShaking = true;
    } else if (camShaking) {
      camShaking = false;
      camera.position.set(0, 32, 0);
      camera.lookAt(0, 0, 0);
    }

    if (!matchEnded && crateMeshes.size === 0 && !roundTransitionTimer) {
      checkMatchEnd();
    }

    if (callbacks.onHud && now - lastHudAt >= 120) {
      lastHudAt = now;
      const aliveCount = actors.filter((a) => a.alive).length;
      callbacks.onHud({
        mode: matchTotalPlayers <= 1 ? 'solo' : 'multiplayer',
        round: currentRound,
        waitingRespawn,
        respawnWaitSec: waitingRespawn ? Math.max(0, respawnCooldown) : 0,
        aliveCount,
        totalPlayers: matchTotalPlayers,
        bricksLeft: crateMeshes.size,
        totalBricks: initialBrickCount,
        kills: localActor ? localActor.kills : 0,
        maxBombs: localActor ? localActor.maxBombs : 1,
        range: localActor ? localActor.range : 1,
        speed: localActor ? localActor.speedLevel : 0,
        shieldSec: localActor && localActor.alive ? Math.max(0, localActor.invulnTimer) : 0,
        players: actors.map((a) => ({
          id: a.id,
          name: a.name,
          kills: a.kills,
          alive: a.alive,
          isLocal: a.isLocal,
        })),
      });
    }

    renderer.render(scene, camera);
  }

  function checkBackgroundTimers() {
    if (!running || document.visibilityState === 'visible') return;
    const wallNow = Date.now();
    for (let i = bombs.length - 1; i >= 0; i -= 1) {
      if (wallNow >= bombs[i].explodeAt) {
        detonateBomb(bombs[i]);
      }
    }
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      if (wallNow >= flames[i].endAt) {
        arenaGroup.remove(flames[i].mesh);
        flames.splice(i, 1);
      }
    }
  }

  function start({ seed = Date.now(), slotConfigs = [] } = {}) {
    totalBricksClearedAllRounds = 0;
    buildArena(seed, slotConfigs, 1, null);
    if (!running) {
      running = true;
      resize();
      renderer.compile(scene, camera);
      lastTime = 0;
      rafId = requestAnimationFrame(loop);
    }
    if (!bombClockTimer) {
      // Kjører selv om fanen er minimert / i bakgrunnen så bomber alltid går av til riktig tid!
      bombClockTimer = setInterval(checkBackgroundTimers, 180);
    }
  }

  function stop() {
    running = false;
    moveX = 0;
    moveZ = 0;
    spaceHeld = false;
    spaceHoldTime = 0;
    autoDropCooldown = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (bombClockTimer) {
      clearInterval(bombClockTimer);
      bombClockTimer = null;
    }
    clearArena();
  }

  return {
    start,
    stop,
    setMovement,
    setSpaceHeld: (held) => {
      const next = Boolean(held);
      if (next && !spaceHeld) {
        spaceHoldTime = 0;
      } else if (!next) {
        spaceHoldTime = 0;
      }
      spaceHeld = next;
    },
    dropLocalBomb: () => (localActor && !waitingRespawn ? dropBomb(localActor.id) : false),
    dropRemoteBomb: (ownerId, col, row, bombId, explodeAt = null) => dropBomb(ownerId, col, row, bombId, true, explodeAt),
    respawnLocal,
    respawnRemote,
    isWaitingRespawn: () => waitingRespawn,
    getRespawnWaitSec: () => (waitingRespawn ? Math.max(0, respawnCooldown) : 0),
    setRemoteActorPos,
    removeActor,
    isRunning: () => running,
  };
}
