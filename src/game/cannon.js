// «Kanon 3D» — fartsfylt 10-baners 3D-kanonduell bygget med Three.js!
// - Beveg deg på 10 tydelige 3D-baner (0..9) med ← / → (eller A / D / mobilknapper / sveip).
// - Skyt glødende 3D-kanonkuler med Space (eller ↑ / Enter / Skyt-knapp), 0,65 sek ladetid.
// - 3 ødeleggbare 3D deknings-objekter midt på banen: Kasse (3 HP), Steinmur (5 HP), Tønne (3 HP).
// - Speilet perspektiv i ekte 3D-multiplayer slik at begge ser motstanderen fra sin egen side!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

export const CANNON_LANES = 10;
const LANE_WIDTH = 1.5;
const ARENA_WIDTH = CANNON_LANES * LANE_WIDTH; // 15.0
const ARENA_DEPTH = 22.0;
const MY_Z = 9.0;
const OPP_Z = -9.0;
const FIRE_COOLDOWN_SEC = 0.65;
const MAX_HP = 3;
const BALL_SPEED = 20.5; // 3D-enheter per sekund (ca. 0,88 sek fra ende til ende)
const MOVE_ACCEL = 72.0;
const MOVE_MAX_SPEED = 11.8;
const MOVE_FRICTION = 16.0;
const MIN_X = (0 - (CANNON_LANES - 1) / 2) * LANE_WIDTH; // -6.75
const MAX_X = ((CANNON_LANES - 1) - (CANNON_LANES - 1) / 2) * LANE_WIDTH; // +6.75

// Balansert maks-innsats mot Robot-kapteinen (enklere enn ekte spillere!)
export function getBotMaxBet(level = 1) {
  const lvl = Math.max(1, Number(level || 1));
  if (lvl >= 12) return 60;
  if (lvl >= 8) return 40;
  if (lvl >= 5) return 25;
  return 15;
}

export function getNextBotBetTier(level = 1) {
  const lvl = Math.max(1, Number(level || 1));
  if (lvl < 5) return { level: 5, maxBet: 25 };
  if (lvl < 8) return { level: 8, maxBet: 40 };
  if (lvl < 12) return { level: 12, maxBet: 60 };
  return null;
}

function laneToX(laneFloat) {
  return (laneFloat - (CANNON_LANES - 1) / 2) * LANE_WIDTH;
}

function clampX(x) {
  return Math.max(MIN_X, Math.min(MAX_X, Number(x) || 0));
}

function xToNearestLane(x) {
  return Math.max(0, Math.min(CANNON_LANES - 1, Math.round(x / LANE_WIDTH + (CANNON_LANES - 1) / 2)));
}

function createInitialObstacles() {
  return [
    { id: 'obs-left', lane: 1, widthLanes: 2, z: 0.25, hp: 3, maxHp: 3, kind: 'crate', label: 'Kasse' },
    { id: 'obs-mid', lane: 4, widthLanes: 2, z: 0.0, hp: 5, maxHp: 5, kind: 'stone', label: 'Steinmur' },
    { id: 'obs-right', lane: 7, widthLanes: 2, z: 0.25, hp: 3, maxHp: 3, kind: 'barrel', label: 'Tønne' },
  ];
}

function makeMat(color, roughness = 0.72, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function makeNumberSprite(numStr, active = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);

  ctx.fillStyle = active ? '#2563eb' : 'rgba(15, 23, 42, 0.58)';
  ctx.beginPath();
  ctx.arc(48, 48, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = active ? '#fde047' : 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = active ? 8 : 5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 48, 51);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(0.86, 0.86, 1);
  return { sprite, canvas, ctx, texture };
}

function updateNumberSprite(entry, numStr, active) {
  const { ctx, texture } = entry;
  ctx.clearRect(0, 0, 96, 96);
  ctx.fillStyle = active ? '#2563eb' : 'rgba(15, 23, 42, 0.58)';
  ctx.beginPath();
  ctx.arc(48, 48, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = active ? '#fde047' : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = active ? 8 : 5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 48, 51);
  texture.needsUpdate = true;
}

function makeHpBarSprite(hp, maxHp) {
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 46;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(1.85, 0.47, 1);
  const entry = { sprite, canvas, ctx, texture };
  updateHpBarSprite(entry, hp, maxHp);
  return entry;
}

function updateHpBarSprite(entry, hp, maxHp) {
  const { ctx, texture } = entry;
  ctx.clearRect(0, 0, 180, 46);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.roundRect(10, 6, 160, 34, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const totalW = 138;
  const gap = 5;
  const segW = (totalW - gap * (maxHp - 1)) / maxHp;
  for (let i = 0; i < maxHp; i += 1) {
    ctx.fillStyle = i < hp ? (hp === 1 ? '#f97316' : '#fde047') : 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(21 + i * (segW + gap), 13, segW, 20, 6);
    ctx.fill();
  }
  texture.needsUpdate = true;
}

function createGunnerMesh(appearanceRaw, teamColorHex) {
  const app = appearanceRaw ? normalizeAppearance(appearanceRaw) : null;
  const g = new THREE.Group();

  const shirtHex = app ? getClothingHex(app.clothingColor) : teamColorHex;
  const skinHex = app ? getSkinHex(app.skinTone) : 0xf2c6a0;
  const hatHex = app ? getHatHex(app.hatColor) : teamColorHex;

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.72, 8),
    makeMat(shirtHex)
  );
  torso.position.y = 0.52;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    makeMat(skinHex)
  );
  head.position.y = 1.08;
  head.castShadow = true;
  g.add(head);

  // Hjelm / hatt
  const showHat = app ? app.hat !== 'none' : true;
  if (showHat) {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.4, 0.08, 10),
      makeMat(hatHex)
    );
    brim.position.y = 1.28;
    g.add(brim);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.27, 0.24, 10),
      makeMat(hatHex)
    );
    crown.position.y = 1.42;
    g.add(crown);
  }

  return g;
}

function createCannonUnit(teamColorHex, facingDir, appearance = null) {
  // facingDir: -1 = skyter mot -Z (deg), +1 = skyter mot +Z (motstander)
  const root = new THREE.Group();

  // Base-plattform med lagfarge
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 1.0, 0.14, 16),
    makeMat(teamColorHex, 0.5, 0.15)
  );
  basePlate.position.y = 0.07;
  basePlate.receiveShadow = true;
  root.add(basePlate);

  // Bevegelig vogn + løp for rekyl!
  const carriage = new THREE.Group();
  root.add(carriage);

  const woodMat = makeMat(0x7c4319, 0.75);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 1.35), woodMat);
  body.position.set(0, 0.48, 0);
  body.castShadow = true;
  carriage.add(body);

  // 4 eikehjul
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = makeMat(0x3f2008, 0.8);
  const rimMat = makeMat(0xfacc15, 0.35, 0.55);
  const wheelCoords = [
    [-0.56, 0.34, -0.38],
    [0.56, 0.34, -0.38],
    [-0.56, 0.34, 0.38],
    [0.56, 0.34, 0.38],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    carriage.add(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 8).rotateZ(Math.PI / 2), rimMat);
    hub.position.set(wx, wy, wz);
    carriage.add(hub);
  }

  // Kanonløp
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.34,
    metalness: 0.65,
    flatShading: true,
  });
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.36, 1.85, 14),
    barrelMat
  );
  barrel.rotation.x = facingDir < 0 ? -Math.PI / 2 + 0.14 : Math.PI / 2 - 0.14;
  barrel.position.set(0, 0.88, facingDir * 0.45);
  barrel.castShadow = true;
  carriage.add(barrel);

  // Messingring ved munningen og midten
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.78,
  });
  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 16), bandMat);
  muzzleRing.position.set(0, 1.0, facingDir * 1.3);
  carriage.add(muzzleRing);

  const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), bandMat);
  midRing.position.set(0, 0.87, facingDir * 0.32);
  carriage.add(midRing);

  // Lagbanner på baksiden
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.36, 0.1),
    makeMat(teamColorHex, 0.45)
  );
  banner.position.set(0, 0.56, -facingDir * 0.7);
  carriage.add(banner);

  // Munningsglimt (skjult til man skyter)
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
  );
  flash.position.set(0, 1.04, facingDir * 1.62);
  flash.visible = false;
  carriage.add(flash);

  // Kanonér (karakteren din bak kanonen!)
  const gunner = createGunnerMesh(appearance, teamColorHex);
  gunner.position.set(0, 0.05, -facingDir * 1.25);
  root.add(gunner);

  return {
    root,
    carriage,
    barrelMat,
    basePlate,
    flash,
    gunner,
    facingDir,
  };
}

function createObstacle3D(o) {
  const root = new THREE.Group();
  const centerLane = o.lane + (o.widthLanes - 1) / 2;
  const cx = laneToX(centerLane);
  root.position.set(cx, 0, o.z);

  const body = new THREE.Group();
  root.add(body);

  const totalW = o.widthLanes * LANE_WIDTH - 0.18; // ~2.82
  const damageMats = [];

  if (o.kind === 'crate') {
    const crateMat = makeMat(0xb4692c, 0.78);
    const frameMat = makeMat(0x6e3d16, 0.8);
    damageMats.push(crateMat, frameMat);

    for (const sx of [-0.68, 0.68]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.35, 1.25), crateMat);
      box.position.set(sx, 0.68, 0);
      box.castShadow = true;
      box.receiveShadow = true;
      body.add(box);

      // Diagonal planke-kryss
      for (const ang of [0.76, -0.76]) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 1.31), frameMat);
        plank.position.set(sx, 0.68, 0);
        plank.rotation.z = ang;
        body.add(plank);
      }

      // Liten toppkasse
      const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.86), frameMat);
      topBox.position.set(sx * 0.75, 1.61, sx > 0 ? -0.05 : 0.08);
      topBox.rotation.y = sx > 0 ? 0.18 : -0.15;
      topBox.castShadow = true;
      body.add(topBox);
    }
  } else if (o.kind === 'stone') {
    const stoneMat = makeMat(0x8896a6, 0.85);
    const darkStoneMat = makeMat(0x64748b, 0.88);
    damageMats.push(stoneMat, darkStoneMat);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(totalW, 1.65, 1.35), stoneMat);
    wall.position.y = 0.825;
    wall.castShadow = true;
    wall.receiveShadow = true;
    body.add(wall);

    // Sokkel
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.16, 0.3, 1.54), darkStoneMat);
    plinth.position.y = 0.15;
    body.add(plinth);

    // 3 tindehakk / crenellations på toppen av steinmuren
    for (const mx of [-0.96, 0, 0.96]) {
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.52, 1.15), darkStoneMat);
      merlon.position.set(mx, 1.91, 0);
      merlon.castShadow = true;
      body.add(merlon);
    }
  } else {
    // 3 store eiketønner med jernbånd
    const barrelMat = makeMat(0x9a5520, 0.72);
    const hoopMat = makeMat(0x334155, 0.4, 0.65);
    damageMats.push(barrelMat);

    const positions = [
      [-0.86, 0, 0.12],
      [0, 0, -0.12],
      [0.86, 0, 0.12],
    ];
    for (const [bx, , bz] of positions) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.44, 1.52, 12), barrelMat);
      cyl.position.set(bx, 0.76, bz);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      body.add(cyl);

      for (const hy of [0.32, 0.76, 1.2]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.465, 0.04, 6, 14), hoopMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(bx, hy, bz);
        body.add(hoop);
      }
    }
    // Liggende tønne på toppen
    const topBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.12, 12), barrelMat);
    topBarrel.rotation.z = Math.PI / 2;
    topBarrel.position.set(0, 1.82, 0);
    topBarrel.castShadow = true;
    body.add(topBarrel);
  }

  const hpBar = makeHpBarSprite(o.hp, o.maxHp);
  hpBar.sprite.position.set(0, 2.75, 0);
  root.add(hpBar.sprite);

  return { root, body, damageMats, hpBar, baseColors: damageMats.map((m) => m.color.getHex()) };
}

function createWatchtower(x, z, flagColorHex) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 5.2, 8), makeMat(0xcbd5e1, 0.85));
  tower.position.y = 2.2;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.25, 0.55, 8), makeMat(0x94a3b8, 0.85));
  top.position.y = 4.95;
  g.add(top);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.2, 8), makeMat(flagColorHex, 0.65));
  roof.position.y = 6.3;
  roof.castShadow = true;
  g.add(roof);

  // Flaggstang + vimpel
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 6), makeMat(0xf8fafc, 0.4));
  pole.position.y = 8.1;
  g.add(pole);

  const flag = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 0.06), makeMat(flagColorHex, 0.4));
  flag.position.set(0.58, 8.65, 0);
  g.add(flag);

  return { group: g, flag };
}

function createTree(x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, -0.3, z);
  g.scale.setScalar(scale);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.0, 7), makeMat(0x7c4821));
  trunk.position.y = 1.0;
  g.add(trunk);

  const foliage = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 7), makeMat(0x2f8f46, 0.78));
  foliage.position.y = 2.9;
  g.add(foliage);

  const foliageTop = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.1, 7), makeMat(0x3eb05a, 0.78));
  foliageTop.position.y = 4.2;
  g.add(foliageTop);

  return g;
}

export function createCannonGame(container, callbacks = {}) {
  const {
    onFire = null,
    onMove = null,
    onHitOpponent = null,
    onObstacleDamaged = null,
    onMatchEnd = null,
    onStatus = null,
  } = callbacks;

  // Lazy 3D-scene (opprettes først første gang du starter Kanon 3D)
  let scene = null;
  let camera = null;
  let renderer = null;
  let waterMesh = null;
  let myUnit = null;
  let oppUnit = null;
  let myLaneHighlight = null;
  let oppLaneHighlight = null;
  let reloadBarBg = null;
  let reloadBarFill = null;
  let numberSprites = [];
  let obstacleViews = new Map();
  let flags = [];
  let clouds = [];
  let muzzleLight = null;
  let muzzleLightTimer = 0;

  let running = false;
  let rafId = null;
  let lastTs = 0;
  let elapsed = 0;
  let mode = 'bot';
  let myName = 'Deg';
  let oppName = 'Robot-kaptein';

  let myLane = 4;
  let oppLane = 5;
  let myX = laneToX(4);
  let myVx = 0;
  let moveDir = 0; // -1 | 0 | 1 (kontinuerlig jevn glidning!)
  let dragTargetX = null; // valgfri touch-drag på mobil
  let oppX = laneToX(5);
  let oppTargetX = laneToX(5);
  let oppVx = 0;
  let lastSentX = myX;
  let lastMoveSentAt = 0;

  let myHp = MAX_HP;
  let oppHp = MAX_HP;
  let myCooldown = 0;
  let oppCooldown = 0;
  let myRecoil = 0;
  let oppRecoil = 0;
  let myHitFlash = 0;
  let oppHitFlash = 0;
  let shakeTimer = 0;

  let obstacles = createInitialObstacles();
  let balls = []; // { id, from, lane, z, speed, mesh, glow }
  let particles = []; // { mesh, vx, vy, vz, life, maxLife, gravity }
  let botDecisionTimer = 0.6;
  let botTargetX = laneToX(5);
  let matchEnded = false;
  let currentAppearance = null;

  const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  const smokeGeo = new THREE.SphereGeometry(0.22, 6, 6);
  const ballGeo = new THREE.SphereGeometry(0.36, 14, 14);
  const ringGeo = new THREE.RingGeometry(0.4, 0.6, 16);

  function resize() {
    if (!renderer || !camera || !container) return;
    const width = Math.max(300, container.clientWidth || 760);
    const height = Math.max(240, container.clientHeight || 460);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function ensureScene() {
    if (scene) return;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6ec6ff);
    scene.fog = new THREE.Fog(0xa8e0ff, 34, 86);

    camera = new THREE.PerspectiveCamera(50, 16 / 10, 0.1, 140);
    camera.position.set(0, 13.4, 22.8);
    camera.lookAt(0, 0.4, -0.5);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lys
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x3f7d4c, 1.15));
    const sun = new THREE.DirectionalLight(0xfff5d6, 1.55);
    sun.position.set(14, 24, 14);
    sun.castShadow = true;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    muzzleLight = new THREE.PointLight(0xffd54f, 0, 14);
    muzzleLight.position.set(0, 2, 0);
    scene.add(muzzleLight);

    // Glitrende turkis hav rundt duelløya
    waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0x1ca3d8,
        roughness: 0.22,
        metalness: 0.15,
        flatShading: true,
      })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -1.35;
    scene.add(waterMesh);

    // Gress- og steinplatå under arenaen
    const islandBase = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_WIDTH + 6.5, 1.6, ARENA_DEPTH + 7.5),
      makeMat(0x5ea64f, 0.85)
    );
    islandBase.position.y = -0.86;
    islandBase.receiveShadow = true;
    scene.add(islandBase);

    const sandTrim = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_WIDTH + 7.9, 0.8, ARENA_DEPTH + 8.9),
      makeMat(0xf0d69b, 0.92)
    );
    sandTrim.position.y = -1.1;
    scene.add(sandTrim);

    // Selve 10-baners 3D-arenaen med annenhver varm stein/sandstripe!
    for (let i = 0; i < CANNON_LANES; i += 1) {
      const lx = laneToX(i);
      const laneTile = new THREE.Mesh(
        new THREE.BoxGeometry(LANE_WIDTH - 0.03, 0.16, ARENA_DEPTH),
        makeMat(i % 2 === 0 ? 0xefe1b7 : 0xdecca0, 0.86)
      );
      laneTile.position.set(lx, -0.08, 0);
      laneTile.receiveShadow = true;
      scene.add(laneTile);

      // Tynn hvit skillelinje
      if (i > 0) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 0.03, ARENA_DEPTH),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 })
        );
        line.position.set(lx - LANE_WIDTH / 2, 0.015, 0);
        scene.add(line);
      }

      // Banetall 1..10 tydelig i forkant av din side
      const numSprite = makeNumberSprite(String(i + 1), i === myLane);
      numSprite.sprite.position.set(lx, 0.5, MY_Z + 2.05);
      numSprite.sprite.renderOrder = 10;
      scene.add(numSprite.sprite);
      numberSprites.push(numSprite);
    }

    // Midtlinje
    const midLine = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_WIDTH, 0.04, 0.16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
    );
    midLine.position.set(0, 0.02, 0);
    scene.add(midLine);

    // Fargede lagsoner i hver ende
    const myEndStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_WIDTH, 3.2),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22 })
    );
    myEndStrip.rotation.x = -Math.PI / 2;
    myEndStrip.position.set(0, 0.012, MY_Z);
    scene.add(myEndStrip);

    const oppEndStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_WIDTH, 3.2),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.22 })
    );
    oppEndStrip.rotation.x = -Math.PI / 2;
    oppEndStrip.position.set(0, 0.012, OPP_Z);
    scene.add(oppEndStrip);

    // Aktiv banemarkering for deg (blå) og motstander (rød)
    myLaneHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH - 0.1, ARENA_DEPTH * 0.45),
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.28 })
    );
    myLaneHighlight.rotation.x = -Math.PI / 2;
    myLaneHighlight.position.set(laneToX(myLane), 0.025, ARENA_DEPTH * 0.26);
    scene.add(myLaneHighlight);

    oppLaneHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE_WIDTH - 0.1, ARENA_DEPTH * 0.25),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.22 })
    );
    oppLaneHighlight.rotation.x = -Math.PI / 2;
    oppLaneHighlight.position.set(laneToX(oppLane), 0.025, OPP_Z + 1.2);
    scene.add(oppLaneHighlight);

    // Lave steinvegger på sidene av banen
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.95, ARENA_DEPTH + 1.2),
        makeMat(0x94a3b8, 0.8)
      );
      curb.position.set(side * (ARENA_WIDTH / 2 + 0.35), 0.42, 0);
      curb.castShadow = true;
      curb.receiveShadow = true;
      scene.add(curb);
    }

    // 4 borg-vakttårn med vimpler (blå på din side, rød på motstanderens!)
    const towers = [
      [-ARENA_WIDTH / 2 - 1.55, MY_Z + 1.4, 0x2563eb],
      [ARENA_WIDTH / 2 + 1.55, MY_Z + 1.4, 0x2563eb],
      [-ARENA_WIDTH / 2 - 1.55, OPP_Z - 1.4, 0xdc2626],
      [ARENA_WIDTH / 2 + 1.55, OPP_Z - 1.4, 0xdc2626],
    ];
    for (const [tx, tz, col] of towers) {
      const tw = createWatchtower(tx, tz, col);
      scene.add(tw.group);
      flags.push(tw.flag);
    }

    // Dekorative trær på øya utenfor banen
    const trees = [
      [-ARENA_WIDTH / 2 - 2.3, -2.5, 0.95],
      [ARENA_WIDTH / 2 + 2.4, -3.2, 1.05],
      [-ARENA_WIDTH / 2 - 2.1, 3.6, 0.82],
      [ARENA_WIDTH / 2 + 2.2, 2.8, 0.9],
      [-4.2, OPP_Z - 2.9, 0.85],
      [4.5, OPP_Z - 2.8, 0.95],
    ];
    for (const [tx, tz, sc] of trees) {
      scene.add(createTree(tx, tz, sc));
    }

    // Myke 3D-skyer i bakgrunnen
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 6; i += 1) {
      const cg = new THREE.Group();
      for (const [ox, oy, oz, r] of [
        [0, 0, 0, 1.6],
        [1.4, -0.25, 0.2, 1.2],
        [-1.3, -0.3, -0.1, 1.15],
      ]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), cloudMat);
        puff.position.set(ox, oy, oz);
        cg.add(puff);
      }
      cg.position.set(-22 + i * 9, 10 + (i % 3) * 1.6, -24 - (i % 2) * 8);
      scene.add(cg);
      clouds.push(cg);
    }

    // Liten 3D omladingsbar rett bak din kanon
    reloadBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.2),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    reloadBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    reloadBarBg.visible = false;
    reloadBarFill.visible = false;
    scene.add(reloadBarBg);
    scene.add(reloadBarFill);

    // Opprett begge kanoner
    myUnit = createCannonUnit(0x2563eb, -1, currentAppearance);
    myUnit.root.position.set(myX, 0, MY_Z);
    scene.add(myUnit.root);

    oppUnit = createCannonUnit(0xdc2626, 1, null);
    oppUnit.root.position.set(oppX, 0, OPP_Z);
    scene.add(oppUnit.root);

    window.addEventListener('resize', resize);
    resize();
  }

  function rebuildPlayerUnit() {
    if (!scene) return;
    if (myUnit) scene.remove(myUnit.root);
    myUnit = createCannonUnit(0x2563eb, -1, currentAppearance);
    myUnit.root.position.set(myX, 0, MY_Z);
    scene.add(myUnit.root);
  }

  function rebuildObstacles3D() {
    if (!scene) return;
    for (const view of obstacleViews.values()) {
      scene.remove(view.root);
    }
    obstacleViews.clear();
    for (const o of obstacles) {
      const view = createObstacle3D(o);
      scene.add(view.root);
      obstacleViews.set(o.id, view);
    }
  }

  function clearDynamicEntities() {
    if (!scene) return;
    for (const b of balls) {
      scene.remove(b.mesh);
    }
    balls = [];
    for (const p of particles) {
      scene.remove(p.mesh);
    }
    particles = [];
  }

  function updateLaneIndicators() {
    if (!numberSprites.length) return;
    for (let i = 0; i < CANNON_LANES; i += 1) {
      updateNumberSprite(numberSprites[i], String(i + 1), i === myLane);
    }
  }

  function spawnBurst3D(x, y, z, colorHex, count = 12, speed = 6.5, isSmoke = false) {
    if (!scene) return;
    const mat = isSmoke
      ? new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 })
      : makeMat(colorHex, 0.5);
    const geo = isSmoke ? smokeGeo : particleGeo;
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: isSmoke ? 1.5 + Math.random() * 2.2 : 2.8 + Math.random() * 5.2,
        vz: Math.sin(a) * spd,
        life: isSmoke ? 0.35 + Math.random() * 0.25 : 0.45 + Math.random() * 0.35,
        maxLife: isSmoke ? 0.6 : 0.8,
        gravity: isSmoke ? -1.5 : 16,
      });
    }
  }

  function spawnBall3D(from, xPos) {
    const bx = clampX(xPos);
    const group = new THREE.Group();
    const ballMat = new THREE.MeshStandardMaterial({
      color: from === 'me' ? 0x0f172a : 0x5c1a06,
      emissive: from === 'me' ? 0x0284c7 : 0xea580c,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.78,
    });
    const sphere = new THREE.Mesh(ballGeo, ballMat);
    sphere.castShadow = true;
    group.add(sphere);

    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: from === 'me' ? 0x38bdf8 : 0xfb923c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const startZ = from === 'me' ? MY_Z - 1.35 : OPP_Z + 1.35;
    group.position.set(bx, 1.05, startZ);
    scene.add(group);

    return {
      id: `${from}-${Date.now()}-${Math.random()}`,
      from,
      x: bx,
      z: startZ,
      speed: from === 'me' ? -BALL_SPEED : BALL_SPEED,
      mesh: group,
    };
  }

  function emitStatus() {
    if (typeof onStatus === 'function') {
      onStatus({
        myHp,
        oppHp,
        myName,
        oppName,
        myLane,
        oppLane,
        cooldownRatio: Math.max(0, Math.min(1, myCooldown / FIRE_COOLDOWN_SEC)),
        mode,
      });
    }
  }

  function updateObstacleVisual(o) {
    const view = obstacleViews.get(o.id);
    if (!view) return;
    if (o.hp <= 0) {
      view.root.visible = false;
      return;
    }
    view.root.visible = true;
    updateHpBarSprite(view.hpBar, o.hp, o.maxHp);
    const dmgRatio = 1 - o.hp / o.maxHp;
    view.body.scale.y = Math.max(0.58, 1 - dmgRatio * 0.28);
    view.body.rotation.z = dmgRatio * (o.id === 'obs-left' ? -0.1 : 0.1);
    view.damageMats.forEach((m, idx) => {
      const base = new THREE.Color(view.baseColors[idx]);
      base.multiplyScalar(1 - dmgRatio * 0.42);
      m.color.copy(base);
    });
  }

  function finishMatch(iWon, reason = '') {
    if (matchEnded) return;
    matchEnded = true;
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    emitStatus();
    if (typeof onMatchEnd === 'function') {
      onMatchEnd({ won: iWon, myHp, oppHp, oppName, mode, reason });
    }
  }

  function setMoveDir(dir) {
    moveDir = Math.max(-1, Math.min(1, Number(dir) || 0));
    if (moveDir !== 0) dragTargetX = null;
  }

  function setTargetX(xVal) {
    dragTargetX = clampX(xVal);
    moveDir = 0;
  }

  function setTargetNorm(normX) {
    // normX i [-1..1] fra touch-drag på mobilskjermen
    const clamped = Math.max(-1, Math.min(1, Number(normX) || 0));
    dragTargetX = clamped * MAX_X;
    moveDir = 0;
  }

  function moveLeft() {
    if (!running || matchEnded) return;
    dragTargetX = clampX(myX - LANE_WIDTH);
    myVx = Math.min(myVx, -6.5);
  }

  function moveRight() {
    if (!running || matchEnded) return;
    dragTargetX = clampX(myX + LANE_WIDTH);
    myVx = Math.max(myVx, 6.5);
  }

  function fire() {
    if (!running || matchEnded || myCooldown > 0) return false;
    myCooldown = FIRE_COOLDOWN_SEC;
    myRecoil = 1.0;
    const b = spawnBall3D('me', myX);
    balls.push(b);
    spawnBurst3D(myX, 1.05, MY_Z - 1.55, 0xfde047, 8, 5.2, false);
    spawnBurst3D(myX, 1.15, MY_Z - 1.65, 0xe2e8f0, 6, 3.2, true);
    if (muzzleLight) {
      muzzleLight.position.set(myX, 1.4, MY_Z - 1.6);
      muzzleLight.color.setHex(0xfde047);
      muzzleLight.intensity = 6;
      muzzleLightTimer = 0.1;
    }
    if (typeof onFire === 'function') onFire({ x: myX, lane: myLane });
    emitStatus();
    return true;
  }

  function fireOpponentAtX(oppOwnX) {
    if (!running || matchEnded) return;
    // Speilet bane så motstanderens venstre er vår høyre (ekte ansikt-til-ansikt 3D-duell!)
    const viewX = clampX(-Number(oppOwnX));
    oppX = viewX;
    oppTargetX = viewX;
    oppLane = xToNearestLane(viewX);
    oppRecoil = 1.0;
    oppCooldown = FIRE_COOLDOWN_SEC;
    const b = spawnBall3D('opp', viewX);
    balls.push(b);
    spawnBurst3D(viewX, 1.05, OPP_Z + 1.55, 0xfb923c, 8, 5.2, false);
    spawnBurst3D(viewX, 1.15, OPP_Z + 1.65, 0xfed7aa, 6, 3.2, true);
    if (muzzleLight) {
      muzzleLight.position.set(viewX, 1.4, OPP_Z + 1.6);
      muzzleLight.color.setHex(0xfb923c);
      muzzleLight.intensity = 5.5;
      muzzleLightTimer = 0.1;
    }
  }

  function fireOpponent(oppOwnLaneOrPayload) {
    if (oppOwnLaneOrPayload && typeof oppOwnLaneOrPayload === 'object' && Number.isFinite(oppOwnLaneOrPayload.x)) {
      fireOpponentAtX(oppOwnLaneOrPayload.x);
      return;
    }
    const laneIdx = Math.max(0, Math.min(CANNON_LANES - 1, Number(oppOwnLaneOrPayload || 0)));
    fireOpponentAtX(laneToX(laneIdx));
  }

  function setOpponentX(oppOwnX) {
    if (!Number.isFinite(Number(oppOwnX))) return;
    oppTargetX = clampX(-Number(oppOwnX));
    oppLane = xToNearestLane(oppTargetX);
  }

  function setOpponentLane(oppOwnLane) {
    const viewLane = Math.max(0, Math.min(CANNON_LANES - 1, CANNON_LANES - 1 - oppOwnLane));
    oppTargetX = laneToX(viewLane);
    oppLane = viewLane;
  }

  function applyRemoteHitOnOpponent(newOppHp) {
    oppHp = Math.max(0, Number(newOppHp));
    oppHitFlash = 1.0;
    shakeTimer = 0.22;
    spawnBurst3D(oppX, 1.2, OPP_Z, 0xef4444, 18, 7.5, false);
    spawnBurst3D(oppX, 1.3, OPP_Z, 0xfde047, 10, 6.2, false);
    emitStatus();
    if (oppHp <= 0) {
      finishMatch(true, 'Du traff alle 3 skuddene!');
    }
  }

  function applyRemoteObstacleState(obsId, hp) {
    const found = obstacles.find((o) => o.id === obsId);
    if (found) {
      const wasAlive = found.hp > 0;
      found.hp = Math.max(0, Number(hp));
      updateObstacleVisual(found);
      if (wasAlive) {
        const cx = laneToX(found.lane + (found.widthLanes - 1) / 2);
        spawnBurst3D(cx, 1.1, found.z, found.kind === 'stone' ? 0x94a3b8 : 0xb45309, found.hp === 0 ? 18 : 9, 6.5, false);
      }
    }
  }

  function updateBot(dt) {
    oppCooldown = Math.max(0, oppCooldown - dt);
    botDecisionTimer -= dt;

    // Smart Robot-kaptein: glir jevnt unna innkommende kuler i åpen sone!
    const threat = balls.find(
      (b) => b.from === 'me' && b.z < 3.5 && b.z > OPP_Z + 1.0 && Math.abs(b.x - oppX) < 1.15
    );
    if (threat) {
      const blocked = obstacles.some((o) => {
        if (o.hp <= 0) return false;
        const cx = laneToX(o.lane + (o.widthLanes - 1) / 2);
        const halfW = (o.widthLanes * LANE_WIDTH) / 2;
        return Math.abs(threat.x - cx) < halfW + 0.1;
      });
      if (!blocked) {
        botTargetX = clampX(oppX > 0 ? threat.x - 2.6 : threat.x + 2.6);
      }
    }

    if (botDecisionTimer <= 0) {
      botDecisionTimer = 0.42 + Math.random() * 0.45;
      if (!threat) {
        if (Math.random() < 0.72) {
          botTargetX = clampX(myX + (Math.random() - 0.5) * 3.0);
        } else {
          botTargetX = clampX((Math.random() * 2 - 1) * MAX_X);
        }
      }

      if (oppCooldown <= 0 && Math.abs(oppX - myX) <= 2.4 && Math.random() < 0.62) {
        fireOpponentAtX(-oppX);
      }
    }

    // Jevn glidning for Robot-kapteinen også!
    const diff = botTargetX - oppX;
    const desiredVx = Math.max(-7.8, Math.min(7.8, diff * 4.5));
    oppVx += (desiredVx - oppVx) * (1 - Math.exp(-10 * dt));
    oppX = clampX(oppX + oppVx * dt);
    oppLane = xToNearestLane(oppX);
  }

  function step(dt) {
    elapsed += dt;
    myCooldown = Math.max(0, myCooldown - dt);
    myRecoil = Math.max(0, myRecoil - dt * 4.5);
    oppRecoil = Math.max(0, oppRecoil - dt * 4.5);
    myHitFlash = Math.max(0, myHitFlash - dt * 3.5);
    oppHitFlash = Math.max(0, oppHitFlash - dt * 3.5);
    shakeTimer = Math.max(0, shakeTimer - dt);

    if (muzzleLightTimer > 0) {
      muzzleLightTimer -= dt;
      if (muzzleLight) muzzleLight.intensity = Math.max(0, muzzleLightTimer * 55);
    }

    // Silkejevn kontinuerlig bevegelse med akselerasjon og friksjon!
    if (moveDir !== 0) {
      myVx += moveDir * MOVE_ACCEL * dt;
      myVx = Math.max(-MOVE_MAX_SPEED, Math.min(MOVE_MAX_SPEED, myVx));
    } else if (dragTargetX !== null) {
      const diff = dragTargetX - myX;
      if (Math.abs(diff) < 0.05) {
        myX = dragTargetX;
        myVx = 0;
        dragTargetX = null;
      } else {
        const desiredVx = Math.max(-MOVE_MAX_SPEED, Math.min(MOVE_MAX_SPEED, diff * 12));
        myVx += (desiredVx - myVx) * (1 - Math.exp(-18 * dt));
      }
    } else {
      const decay = Math.exp(-MOVE_FRICTION * dt);
      myVx *= decay;
      if (Math.abs(myVx) < 0.04) myVx = 0;
    }

    myX = clampX(myX + myVx * dt);
    if ((myX === MIN_X && myVx < 0) || (myX === MAX_X && myVx > 0)) {
      myVx = 0;
    }

    const newLane = xToNearestLane(myX);
    if (newLane !== myLane) {
      myLane = newLane;
      updateLaneIndicators();
    }

    // Send smooth X-posisjon til motstanderen (~16–20 Hz bare når du faktisk flytter deg)
    if (mode === 'multiplayer' && typeof onMove === 'function') {
      const nowMs = performance.now();
      if (Math.abs(myX - lastSentX) > 0.04 && nowMs - lastMoveSentAt >= 55) {
        lastSentX = myX;
        lastMoveSentAt = nowMs;
        onMove({ x: myX, lane: myLane });
      }
    }

    if (mode === 'bot') {
      updateBot(dt);
    } else {
      const prevOppX = oppX;
      const smoothOpp = 1 - Math.exp(-18 * dt);
      oppX += (oppTargetX - oppX) * smoothOpp;
      oppVx = dt > 0 ? (oppX - prevOppX) / dt : 0;
      oppLane = xToNearestLane(oppX);
    }

    // Beveg og oppdater 3D-kanonene + lett krenging ved fart!
    if (myUnit) {
      myUnit.root.position.x = myX;
      myUnit.carriage.position.z = myRecoil * 0.62;
      myUnit.carriage.rotation.x = myRecoil * 0.14;
      myUnit.carriage.rotation.z = -myVx * 0.022;
      myUnit.flash.visible = myRecoil > 0.72;
      myUnit.flash.scale.setScalar(0.8 + myRecoil * 0.6);
      myUnit.barrelMat.color.setHex(myHitFlash > 0.25 ? 0xef4444 : 0x1e293b);
      myUnit.gunner.position.y = 0.05 + Math.abs(Math.sin(elapsed * 4.5)) * 0.04;
    }
    if (oppUnit) {
      oppUnit.root.position.x = oppX;
      oppUnit.carriage.position.z = -oppRecoil * 0.62;
      oppUnit.carriage.rotation.x = -oppRecoil * 0.14;
      oppUnit.carriage.rotation.z = -oppVx * 0.022;
      oppUnit.flash.visible = oppRecoil > 0.72;
      oppUnit.flash.scale.setScalar(0.8 + oppRecoil * 0.6);
      oppUnit.barrelMat.color.setHex(oppHitFlash > 0.25 ? 0xef4444 : 0x1e293b);
      oppUnit.gunner.position.y = 0.05 + Math.abs(Math.sin(elapsed * 4.5 + 1.2)) * 0.04;
    }

    if (myLaneHighlight) myLaneHighlight.position.x = myX;
    if (oppLaneHighlight) oppLaneHighlight.position.x = oppX;

    // 3D omladingsbar bak kanonen
    if (reloadBarBg && reloadBarFill) {
      const show = myCooldown > 0;
      reloadBarBg.visible = show;
      reloadBarFill.visible = show;
      if (show) {
        const ratio = Math.max(0.05, 1 - myCooldown / FIRE_COOLDOWN_SEC);
        reloadBarBg.position.set(myX, 2.25, MY_Z + 1.3);
        reloadBarBg.lookAt(camera.position);
        reloadBarFill.position.set(myX - (1 - ratio) * 0.65, 2.25, MY_Z + 1.32);
        reloadBarFill.scale.x = ratio;
        reloadBarFill.lookAt(camera.position);
      }
    }

    // Havbølger, vimpler & skyer
    if (waterMesh) {
      waterMesh.position.y = -1.35 + Math.sin(elapsed * 1.4) * 0.08;
    }
    flags.forEach((f, idx) => {
      f.rotation.y = Math.sin(elapsed * 4.2 + idx) * 0.22;
    });
    clouds.forEach((c, idx) => {
      c.position.x += dt * (0.4 + idx * 0.05);
      if (c.position.x > 30) c.position.x = -30;
    });

    // Oppdater kanonkuler + eksakte 3D X-kollisjoner!
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const b = balls[i];
      b.z += b.speed * dt;
      const bx = b.x;
      // Lett 3D-bue over banen!
      const prog = Math.max(0, Math.min(1, (MY_Z - b.z) / (MY_Z - OPP_Z)));
      const arcY = 1.05 + Math.sin(prog * Math.PI) * 1.15;
      b.mesh.position.set(bx, arcY, b.z);
      b.mesh.rotation.x += dt * 10 * (b.from === 'me' ? -1 : 1);

      if (Math.random() < 0.45) {
        spawnBurst3D(bx, arcY, b.z, b.from === 'me' ? 0xe2e8f0 : 0xfed7aa, 1, 0.8, true);
      }

      // Kollisjon med de 3 deknings-objektene
      let hitObs = null;
      for (const o of obstacles) {
        if (o.hp <= 0) continue;
        const obsCx = laneToX(o.lane + (o.widthLanes - 1) / 2);
        const obsHalfW = (o.widthLanes * LANE_WIDTH) / 2;
        if (Math.abs(bx - obsCx) < obsHalfW + 0.28 && Math.abs(b.z - o.z) < 0.95) {
          hitObs = o;
          break;
        }
      }
      if (hitObs) {
        hitObs.hp = Math.max(0, hitObs.hp - 1);
        updateObstacleVisual(hitObs);
        spawnBurst3D(
          bx,
          1.15,
          hitObs.z,
          hitObs.kind === 'stone' ? 0x94a3b8 : 0xb45309,
          hitObs.hp === 0 ? 22 : 11,
          7.0,
          false
        );
        spawnBurst3D(bx, 1.35, hitObs.z, 0xfef08a, 5, 4.0, true);
        shakeTimer = 0.12;
        scene.remove(b.mesh);
        balls.splice(i, 1);
        if (mode === 'multiplayer' && b.from === 'me' && typeof onObstacleDamaged === 'function') {
          onObstacleDamaged(hitObs.id, hitObs.hp);
        }
        continue;
      }

      // Treff på motstander (-Z)
      if (b.from === 'me' && b.z <= OPP_Z + 0.75) {
        if (Math.abs(bx - oppX) < 1.02) {
          spawnBurst3D(bx, 1.2, OPP_Z, 0xef4444, 18, 7.8, false);
          spawnBurst3D(bx, 1.3, OPP_Z, 0xfde047, 12, 6.2, false);
          oppHitFlash = 1.0;
          shakeTimer = 0.24;
          if (mode === 'bot') {
            oppHp = Math.max(0, oppHp - 1);
            emitStatus();
            if (oppHp <= 0) {
              scene.remove(b.mesh);
              balls.splice(i, 1);
              finishMatch(true, 'Du vant 3D-duellen mot Robot-kapteinen!');
              return;
            }
          }
        }
        scene.remove(b.mesh);
        balls.splice(i, 1);
        continue;
      }

      // Treff på MEG (+Z)
      if (b.from === 'opp' && b.z >= MY_Z - 0.75) {
        if (Math.abs(bx - myX) < 1.02) {
          myHp = Math.max(0, myHp - 1);
          myHitFlash = 1.0;
          shakeTimer = 0.28;
          spawnBurst3D(bx, 1.2, MY_Z, 0xef4444, 18, 7.8, false);
          spawnBurst3D(bx, 1.3, MY_Z, 0xfde047, 12, 6.2, false);
          if (mode === 'multiplayer' && typeof onHitOpponent === 'function') {
            onHitOpponent(myHp);
          }
          emitStatus();
          if (myHp <= 0) {
            scene.remove(b.mesh);
            balls.splice(i, 1);
            finishMatch(false, `${oppName} traff alle 3 skuddene!`);
            return;
          }
        }
        scene.remove(b.mesh);
        balls.splice(i, 1);
        continue;
      }

      if (b.z < OPP_Z - 4 || b.z > MY_Z + 4) {
        scene.remove(b.mesh);
        balls.splice(i, 1);
      }
    }

    // Oppdater 3D-partikler
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      const sc = Math.max(0.05, (p.life / p.maxLife) * 1.15);
      p.mesh.scale.setScalar(sc);
    }

    // Dynamisk 3D-kamera rett bak kanonen din med god oversikt over alle 10 banene
    const shakeX = shakeTimer > 0 ? Math.sin(elapsed * 60) * shakeTimer * 1.6 : 0;
    const shakeY = shakeTimer > 0 ? Math.cos(elapsed * 52) * shakeTimer * 1.1 : 0;
    camera.position.x = myX * 0.24 + shakeX;
    camera.position.y = 13.4 + shakeY;
    camera.position.z = 22.8;
    camera.lookAt(myX * 0.12, 0.4, -0.5);

    emitStatus();
    renderer.render(scene, camera);
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    step(dt);
    rafId = requestAnimationFrame(loop);
  }

  function start(opts = {}) {
    mode = opts.mode === 'multiplayer' ? 'multiplayer' : 'bot';
    myName = opts.myName || 'Deg';
    oppName = opts.oppName || (mode === 'bot' ? 'Robot-kaptein' : 'Motstander');
    currentAppearance = opts.appearance || null;

    ensureScene();
    clearDynamicEntities();
    rebuildPlayerUnit();

    myLane = 4;
    oppLane = 5;
    myX = laneToX(4);
    myVx = 0;
    moveDir = 0;
    dragTargetX = null;
    oppX = laneToX(5);
    oppTargetX = laneToX(5);
    oppVx = 0;
    lastSentX = myX;
    lastMoveSentAt = 0;
    myHp = MAX_HP;
    oppHp = MAX_HP;
    myCooldown = 0;
    oppCooldown = 0.6;
    myRecoil = 0;
    oppRecoil = 0;
    myHitFlash = 0;
    oppHitFlash = 0;
    shakeTimer = 0;
    obstacles = createInitialObstacles();
    rebuildObstacles3D();
    updateLaneIndicators();

    botDecisionTimer = 0.55;
    botTargetX = laneToX(4);
    matchEnded = false;
    running = true;
    lastTs = 0;
    resize();
    emitStatus();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    matchEnded = true;
    moveDir = 0;
    dragTargetX = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearDynamicEntities();
  }

  return {
    start,
    stop,
    setMoveDir,
    setTargetX,
    setTargetNorm,
    moveLeft,
    moveRight,
    fire,
    fireOpponent,
    fireOpponentAtX,
    setOpponentX,
    setOpponentLane,
    applyRemoteHitOnOpponent,
    applyRemoteObstacleState,
    isRunning: () => running,
  };
}
