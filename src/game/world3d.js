// 3D-verdenen bygget med Three.js.
// Inneholder tre sammenhengende områder hentet fra worldConfig.js:
// Hjemmeenga, Landsbyen (med gater, hus, torg og fontene) og Krystallskogen (med bekk, bro og krystaller).

import * as THREE from 'three';
import {
  DEFAULT_APPEARANCE,
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';
import { DEFAULT_DECOR_POSITIONS } from './decorConfig.js?v=47';
import { TOWN_NPCS } from './npcConfig.js';
import {
  ARCADE_SPOT,
  BOMBER_PORTAL,
  CANNON_PORTAL,
  CASINO_SPOT,
  ESCAPE_PORTAL,
  FERRY_ISLAND,
  FERRY_MAINLAND,
  FISHING_SPOT,
  FOUNTAIN_POS,
  GATES,
  GEAR_SHOP_SPOT,
  GOKART_PORTAL,
  ISLAND_BOUNDS,
  JUNGLE_PORTAL,
  LOOT_PORTALS,
  MARKET_SPOT,
  PARK_POND,
  PLAYER_PROPERTY,
  ROADS,
  SLIDE_PORTAL,
  TOWN_HALL,
  TOWN_HALL_SPOT,
  TOWN_SIGNS,
  VILLAGE_HOUSES,
  WORLD_BOUNDS,
  ZONES,
  findNearestPortal,
  getZoneAt,
  isHiddenBehindBuilding,
  isInsideProperty,
  isNearArcade,
  isNearBomberPortal,
  isNearCannonPortal,
  isNearCasino,
  isNearEscapePortal,
  isNearFishing,
  isNearGearShop,
  isNearGokartPortal,
  isNearIslandFerry,
  isNearJunglePortal,
  isNearMainlandFerry,
  isNearMarket,
  isNearSlidePortal,
  isNearTownHall,
  isZoneUnlocked,
} from './worldConfig.js?v=75';

const PLAYER_SPEED = 7.2;
const COLLECT_DISTANCE = 2.2;

function createSoftMaterial(color, roughness = 0.85, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

// Lager et lite flytende skilt over porter/bygg — skalerer automatisk så teksten ALLTID holder seg inni rammen!
function createLabelSprite(text, bgColor = '#d96b52') {
  const label = String(text || '');
  const canvas = document.createElement('canvas');
  const measureCtx = canvas.getContext('2d');
  const height = 80;
  const padX = 28;
  const borderPad = 10;

  let fontSize = 30;
  measureCtx.font = `bold ${fontSize}px system-ui, sans-serif`;
  let measuredW = measureCtx.measureText(label).width;
  while (measuredW > 340 && fontSize > 21) {
    fontSize -= 2;
    measureCtx.font = `bold ${fontSize}px system-ui, sans-serif`;
    measuredW = measureCtx.measureText(label).width;
  }

  const width = Math.max(256, Math.min(440, Math.ceil(measuredW + (padX + borderPad) * 2)));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(borderPad, borderPad, width - borderPad * 2, height - borderPad * 2, 24);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxTextW = width - (borderPad + padX) * 2;
  ctx.fillText(label, width / 2, height / 2 + 2, maxTextW);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  const scaleX = (width / 256) * 3.1;
  sprite.scale.set(scaleX, 1.0, 1);
  return sprite;
}

// Lager en koselig lav-poly furu
function createPineTree(scale = 1, tint = 0x3d7d44) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.3, 6),
    createSoftMaterial(0x7c5333)
  );
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  group.add(trunk);

  const radii = [1.25, 0.95, 0.65];
  const heights = [1.4, 1.25, 1.05];
  const yPositions = [1.65, 2.45, 3.15];
  const base = new THREE.Color(tint);

  for (let i = 0; i < 3; i += 1) {
    const shade = base.clone().offsetHSL(0, 0, i * 0.05);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(radii[i], heights[i], 7),
      createSoftMaterial(shade.getHex())
    );
    cone.position.y = yPositions[i];
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);
  }

  group.scale.setScalar(scale);
  return group;
}

// Lager et fargerikt landsbyhus (vanlig eller stort to-etasjes!)
function createVillageHouse(wallColor, roofColor, rotationY = 0, size = 'normal') {
  const group = new THREE.Group();
  const isLarge = size === 'large';
  const w = isLarge ? 3.8 : 3.2;
  const h = isLarge ? 3.1 : 2.0;
  const d = isLarge ? 3.2 : 2.5;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.35, 0.32, d + 0.35),
    createSoftMaterial(0x959aa0)
  );
  base.position.y = 0.16;
  base.receiveShadow = true;
  group.add(base);

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    createSoftMaterial(wallColor)
  );
  walls.position.y = 0.32 + h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.78, isLarge ? 1.8 : 1.5, 4),
    createSoftMaterial(roofColor)
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.32 + h + (isLarge ? 0.85 : 0.7);
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.18, 0.12),
    createSoftMaterial(0x6b4426)
  );
  door.position.set(0, 0.9, d / 2 + 0.04);
  group.add(door);

  const winMat = new THREE.MeshBasicMaterial({ color: 0xffe48f });
  for (const rowY of isLarge ? [1.38, 2.52] : [1.38]) {
    const winL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), winMat);
    winL.position.set(-w * 0.28, rowY, d / 2 + 0.03);
    const winR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), winMat);
    winR.position.set(w * 0.28, rowY, d / 2 + 0.03);
    group.add(winL, winR);
  }

  group.rotation.y = rotationY;
  return group;
}

// Lager en liten markedsbod med stripete tak
function createMarketStall(awningColor = 0xd96b52, rotationY = 0) {
  const group = new THREE.Group();

  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.85, 1.1),
    createSoftMaterial(0x9e6f43)
  );
  counter.position.y = 0.42;
  counter.castShadow = true;
  group.add(counter);

  const postMat = createSoftMaterial(0x6e4a2a);
  for (const x of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), postMat);
    post.position.set(x, 1.0, -0.4);
    post.castShadow = true;
    group.add(post);
  }

  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.18, 1.55),
    createSoftMaterial(awningColor)
  );
  awning.position.set(0, 1.98, 0.05);
  awning.rotation.x = 0.2;
  awning.castShadow = true;
  group.add(awning);

  // Små frukt/vare-kasser på disken
  const colors = [0xe8b93a, 0xe05d4f, 0x62b557];
  for (let i = 0; i < 3; i += 1) {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.25, 0.46),
      createSoftMaterial(colors[i])
    );
    crate.position.set(-0.68 + i * 0.68, 0.98, 0.08);
    group.add(crate);
  }

  group.rotation.y = rotationY;
  return group;
}

// Lager en koselig lyktestolpe i Landsbyen
function createLampPost() {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 2.5, 6),
    createSoftMaterial(0x3a4248)
  );
  pole.position.y = 1.25;
  pole.castShadow = true;
  group.add(pole);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe48f })
  );
  glow.position.y = 2.6;
  group.add(glow);
  return group;
}

// Lager et lite rådhus med klokketårn nord i Landsbyen
function createTownHall() {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.4, 4.0),
    createSoftMaterial(0x9099a2)
  );
  base.position.y = 0.2;
  base.receiveShadow = true;
  group.add(base);

  const hall = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.8, 3.4),
    createSoftMaterial(0xf5e8cf)
  );
  hall.position.y = 1.8;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 0.5, 3.8),
    createSoftMaterial(0x3b638f)
  );
  roof.position.y = 3.4;
  roof.castShadow = true;
  group.add(roof);

  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 3.4, 2.0),
    createSoftMaterial(0xede0c5)
  );
  tower.position.y = 4.9;
  tower.castShadow = true;
  group.add(tower);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.55, 2.0, 4),
    createSoftMaterial(0x3b638f)
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 7.5;
  spire.castShadow = true;
  group.add(spire);

  // Klokkeskive foran
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8dc })
  );
  clockFace.position.set(0, 5.2, 1.02);
  group.add(clockFace);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.5, 0.16),
    createSoftMaterial(0x6b4426)
  );
  door.position.set(0, 1.15, 1.72);
  group.add(door);

  return group;
}

// Lager en liten trebenk til park og torg
function createBench(rotationY = 0) {
  const group = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.12, 0.52),
    createSoftMaterial(0x9a6b3e)
  );
  seat.position.y = 0.44;
  seat.castShadow = true;
  group.add(seat);

  const back = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.42, 0.1),
    createSoftMaterial(0x8a5e34)
  );
  back.position.set(0, 0.72, -0.21);
  back.castShadow = true;
  group.add(back);

  const legMat = createSoftMaterial(0x3a4248);
  for (const x of [-0.62, 0.62]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.42), legMat);
    leg.position.set(x, 0.22, 0);
    group.add(leg);
  }
  group.rotation.y = rotationY;
  return group;
}

// Lager en liten fontene på torget
function createFountain() {
  const group = new THREE.Group();
  const stone = createSoftMaterial(0xc6cbd1, 0.8);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.48, 12), stone);
  rim.position.y = 0.24;
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.22, 1.22, 0.36, 12),
    createSoftMaterial(0x5bb8e8, 0.25, 0.1)
  );
  pool.position.y = 0.33;
  group.add(pool);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.25, 8), stone);
  pillar.position.y = 0.85;
  pillar.castShadow = true;
  group.add(pillar);

  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x9be7ff })
  );
  top.position.y = 1.55;
  group.add(top);

  return group;
}

// Lager glødende krystallklynge til Krystallskogen
function createCrystalCluster(scale = 1, color = 0x55d8ff) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.28,
    roughness: 0.2,
    flatShading: true,
  });

  const spikes = [
    [0, 0.7, 0, 0.36, 1.4, 0, 0.1],
    [-0.36, 0.45, 0.14, 0.24, 0.95, 0.25, 0.35],
    [0.32, 0.48, -0.1, 0.22, 1.0, -0.22, -0.3],
  ];

  for (const [x, y, z, r, h, rx, rz] of spikes) {
    const spike = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), mat);
    spike.scale.set(1, h / r / 1.8, 1);
    spike.position.set(x, y, z);
    spike.rotation.set(rx, 0.3, rz);
    spike.castShadow = true;
    group.add(spike);
  }

  group.scale.setScalar(scale);
  return group;
}

// Lager en liten rød sopp med prikker
function createMushroom(scale = 1) {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.4, 6),
    createSoftMaterial(0xf5ead6)
  );
  stem.position.y = 0.2;
  group.add(stem);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.32, 8),
    createSoftMaterial(0xd94b43)
  );
  cap.position.y = 0.46;
  cap.castShadow = true;
  group.add(cap);

  group.scale.setScalar(scale);
  return group;
}

function createDecorRock(scale = 1) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.65, 0),
    createSoftMaterial(0x8e99a2, 0.92)
  );
  rock.scale.set(scale * 1.15, scale * 0.72, scale);
  rock.position.y = 0.35 * scale;
  rock.rotation.y = Math.random() * Math.PI * 2;
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

function createCloud(scale = 1) {
  const cloud = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const puffs = [
    [0, 0, 0, 1.15],
    [-1.05, -0.15, 0.1, 0.8],
    [1.1, -0.1, -0.05, 0.85],
    [0.35, 0.35, 0, 0.75],
  ];
  for (const [x, y, z, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), mat);
    puff.position.set(x, y, z);
    puff.scale.y = 0.68;
    cloud.add(puff);
  }
  cloud.scale.setScalar(scale);
  return cloud;
}

// Lager en pen, hvit chatboble som flyter over hodet på karakteren
function createChatBubbleSprite(text) {
  const cleanText = String(text || '').trim().slice(0, 90);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');

  // Del lang tekst i maks 2 linjer
  ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
  const maxWidth = 420;
  const words = cleanText.split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === 1) continue;
      break;
    }
    current = test;
  }
  if (current && lines.length < 2) {
    lines.push(current);
  }
  if (lines.length === 0) {
    lines.push('...');
  }

  // Tegn selve boblen
  const boxW = Math.min(
    476,
    Math.max(150, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 68)
  );
  const boxH = lines.length === 2 ? 112 : 76;
  const boxX = (512 - boxW) / 2;
  const boxY = 128 - boxH;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = '#2d4736';
  ctx.lineWidth = 6;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 26);
  ctx.fill();
  ctx.stroke();

  // Liten spiss ned mot hodet
  ctx.beginPath();
  ctx.moveTo(238, 125);
  ctx.lineTo(256, 158);
  ctx.lineTo(274, 125);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(238, 128);
  ctx.lineTo(256, 158);
  ctx.lineTo(274, 128);
  ctx.stroke();

  // Tekst inni boblen
  ctx.fillStyle = '#1d2d22';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (lines.length === 1) {
    ctx.fillText(lines[0], 256, boxY + boxH / 2 + 2);
  } else {
    ctx.fillText(lines[0], 256, boxY + boxH * 0.34);
    ctx.fillText(lines[1], 256, boxY + boxH * 0.7);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, opacity: 1 });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.5, 1.55, 1);
  return { sprite, texture, material };
}

// Lager en enkel, vennlig 3D-person i byen (Bakeren Mia, Smeden Tor, Gartneren Nora)
function createNpcMesh(npcDef) {
  const root = new THREE.Group();
  root.position.set(npcDef.x, 0, npcDef.z);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.4, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.11;
  root.add(ring);

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.85, 8),
    createSoftMaterial(npcDef.color)
  );
  torso.position.y = 0.75;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 10),
    createSoftMaterial(0xf2cba8)
  );
  head.position.y = 1.44;
  head.castShadow = true;
  body.add(head);

  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.34, 10),
    createSoftMaterial(npcDef.hatColor)
  );
  hat.position.y = 1.78;
  body.add(hat);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e2428 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
  eyeL.position.set(-0.11, 1.46, 0.3);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
  eyeR.position.set(0.11, 1.46, 0.3);
  body.add(eyeL, eyeR);

  const nameSprite = createLabelSprite(npcDef.name, '#2d4736');
  nameSprite.scale.set(2.8, 0.78, 1);
  nameSprite.position.y = 2.45;
  root.add(nameSprite);

  const markerAvailable = createLabelSprite('!', '#e09f1f');
  markerAvailable.scale.set(0.95, 0.95, 1);
  markerAvailable.position.y = 3.25;
  root.add(markerAvailable);

  const markerReady = createLabelSprite('?', '#2f7d4d');
  markerReady.scale.set(0.95, 0.95, 1);
  markerReady.position.y = 3.25;
  markerReady.visible = false;
  root.add(markerReady);

  return { root, body, ring, markerAvailable, markerReady, def: npcDef };
}

// Lager 3D-kjæledyr: 'cat' (Katt, nivå 10) eller 'dog' (Hund, nivå 20)
function createPetMesh(petId) {
  const root = new THREE.Group();
  const tailPivot = new THREE.Group();

  if (petId === 'cat') {
    const fur = createSoftMaterial(0xe89b54);
    const belly = createSoftMaterial(0xfff0d8);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.68), fur);
    body.position.y = 0.32;
    body.castShadow = true;
    root.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), fur);
    head.position.set(0, 0.56, 0.36);
    head.castShadow = true;
    root.add(head);

    for (const sx of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), fur);
      ear.position.set(sx, 0.78, 0.36);
      root.add(ear);
    }

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), createSoftMaterial(0xe87b8a));
    nose.position.set(0, 0.54, 0.58);
    root.add(nose);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), belly);
    chest.position.set(0, 0.3, 0.32);
    root.add(chest);

    tailPivot.position.set(0, 0.42, -0.32);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.55, 6), fur);
    tail.position.set(0, 0.22, -0.1);
    tail.rotation.x = -0.5;
    tailPivot.add(tail);
    root.add(tailPivot);
    return { root, tailPivot };
  }

  if (petId === 'dog') {
    const fur = createSoftMaterial(0xc48a4c);
    const collar = createSoftMaterial(0xd94841);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.82), fur);
    body.position.y = 0.38;
    body.castShadow = true;
    root.add(body);

    const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 10), collar);
    collarRing.position.set(0, 0.54, 0.32);
    collarRing.rotation.x = Math.PI / 2;
    root.add(collarRing);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 10), fur);
    head.position.set(0, 0.66, 0.44);
    head.castShadow = true;
    root.add(head);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), createSoftMaterial(0xe3b882));
    snout.position.set(0, 0.6, 0.66);
    root.add(snout);

    for (const sx of [-0.22, 0.22]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.18), createSoftMaterial(0x8c5a2b));
      ear.position.set(sx, 0.64, 0.4);
      root.add(ear);
    }

    tailPivot.position.set(0, 0.52, -0.4);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.48, 6), fur);
    tail.position.set(0, 0.18, -0.1);
    tail.rotation.x = -0.6;
    tailPivot.add(tail);
    root.add(tailPivot);
    return { root, tailPivot };
  }

  return null;
}

// Lager en flott 3D-hest man kan ri på (Nivå 30!) med sal, teppe, man, hale og 4 galopperende bein!
function createHorseMount() {
  const horse = new THREE.Group();
  const coat = createSoftMaterial(0x7d4826, 0.72);
  const darkMane = createSoftMaterial(0x2a1a10, 0.85);
  const cream = createSoftMaterial(0xf3e5cf, 0.82);
  const saddleMat = createSoftMaterial(0x4a2912, 0.65);
  const blanketMat = createSoftMaterial(0xc83e37, 0.75);
  const goldMat = createSoftMaterial(0xf5c542, 0.35, 0.5);

  // Kropp
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 1.62), coat);
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  horse.add(torso);

  // Rødt salteppe + brun lærsal
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.78), blanketMat);
  blanket.position.set(0, 1.12, -0.02);
  horse.add(blanket);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.62), saddleMat);
  saddle.position.set(0, 1.29, -0.02);
  horse.add(saddle);

  const stirrupL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.1), goldMat);
  stirrupL.position.set(-0.44, 0.88, -0.02);
  const stirrupR = stirrupL.clone();
  stirrupR.position.x = 0.44;
  horse.add(stirrupL, stirrupR);

  // Hals og hode
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.46), coat);
  neck.position.set(0, 1.38, 0.68);
  neck.rotation.x = 0.42;
  neck.castShadow = true;
  horse.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.22), darkMane);
  mane.position.set(0, 1.48, 0.48);
  mane.rotation.x = 0.42;
  horse.add(mane);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.72), coat);
  head.position.set(0, 1.72, 1.02);
  head.rotation.x = 0.22;
  head.castShadow = true;
  horse.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.24), cream);
  muzzle.position.set(0, 1.62, 1.34);
  horse.add(muzzle);

  for (const sx of [-0.12, 0.12]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), coat);
    ear.position.set(sx, 1.96, 0.86);
    horse.add(ear);
  }

  // Hale
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.12, -0.82);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.16), darkMane);
  tail.position.set(0, -0.3, -0.06);
  tail.rotation.x = 0.28;
  tailPivot.add(tail);
  horse.add(tailPivot);

  // 4 animerte bein + hover
  const legs = [];
  const legCoords = [
    [-0.24, 0.64, 0.56],
    [0.24, 0.64, 0.56],
    [-0.24, 0.64, -0.56],
    [0.24, 0.64, -0.56],
  ];
  for (const [lx, ly, lz] of legCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.22), coat);
    legMesh.position.y = -0.3;
    legMesh.castShadow = true;
    pivot.add(legMesh);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.24), darkMane);
    hoof.position.y = -0.58;
    pivot.add(hoof);
    horse.add(pivot);
    legs.push(pivot);
  }

  return { group: horse, legs, tailPivot };
}

// Lager mer ekte, frodig 3D-blomsterbed med tømmer-/steinkant, mørk jord, blader og mange blomster!
function createRealisticFlowerBed() {
  const g = new THREE.Group();

  // Ytre ramme av naturstein / tømmer
  const woodMat = createSoftMaterial(0x6e472b, 0.88);
  const trimMat = createSoftMaterial(0x8c5c39, 0.82);
  const soilMat = createSoftMaterial(0x3a2617, 0.96);

  // Raised timber box walls (hul kasse så jorda synes ordentlig!)
  const wLong = 3.1;
  const dShort = 1.5;
  const hWall = 0.28;
  for (const sz of [-dShort / 2 + 0.08, dShort / 2 - 0.08]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wLong, hWall, 0.16), woodMat);
    wall.position.set(0, hWall / 2, sz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
  }
  for (const sx of [-wLong / 2 + 0.08, wLong / 2 - 0.08]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.16, hWall, dShort), woodMat);
    wall.position.set(sx, hWall / 2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
  }
  // Hjørnestolper
  for (const sx of [-wLong / 2 + 0.06, wLong / 2 - 0.06]) {
    for (const sz of [-dShort / 2 + 0.06, dShort / 2 - 0.06]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.22), trimMat);
      post.position.set(sx, 0.18, sz);
      post.castShadow = true;
      g.add(post);
    }
  }

  // Avrundet mørk blomsterjord inni kassen
  const soil = new THREE.Mesh(new THREE.BoxGeometry(wLong - 0.28, 0.22, dShort - 0.28), soilMat);
  soil.position.set(0, 0.11, 0);
  soil.receiveShadow = true;
  g.add(soil);

  // Lave jordtuer for naturlig tekstur
  const moundMat = createSoftMaterial(0x472f1d, 0.96);
  for (const [mx, mz, mr] of [
    [-0.9, 0.1, 0.36],
    [0.0, -0.08, 0.42],
    [0.85, 0.06, 0.34],
  ]) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(mr, 8, 6), moundMat);
    mound.scale.set(1.2, 0.25, 0.9);
    mound.position.set(mx, 0.22, mz);
    g.add(mound);
  }

  // Bladverk og gresstuster rundt blomstene
  const stemMat = createSoftMaterial(0x2e7d32, 0.85);
  const leafDark = createSoftMaterial(0x256b29, 0.86);
  const leafLight = createSoftMaterial(0x4caf50, 0.82);

  for (let i = 0; i < 18; i += 1) {
    const ang = (i / 18) * Math.PI * 2 + 0.2;
    const rx = -1.25 + (i % 9) * 0.31 + Math.sin(i * 1.9) * 0.05;
    const rz = i < 9 ? -0.35 + Math.cos(i * 2.1) * 0.12 : 0.32 + Math.sin(i * 1.7) * 0.12;
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.28 + (i % 3) * 0.06, 0.04),
      i % 2 === 0 ? leafDark : leafLight
    );
    leaf.position.set(rx, 0.3, rz);
    leaf.rotation.set(0.35 * Math.sin(ang), ang, 0.35 * Math.cos(ang));
    g.add(leaf);
  }

  // Hjelpefunksjon for margeritt / prestekrage (hvite kronblader + gult senter)
  function addDaisy(x, z, h, petalColor = 0xffffff, centerColor = 0xffca28) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, h, 5), stemMat);
    stem.position.set(x, 0.2 + h / 2, z);
    g.add(stem);

    const head = new THREE.Group();
    head.position.set(x, 0.2 + h, z);
    head.rotation.x = 0.28;
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8), createSoftMaterial(centerColor));
    head.add(center);
    const petalMat = createSoftMaterial(petalColor, 0.72);
    for (let p = 0; p < 6; p += 1) {
      const a = (p / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.13), petalMat);
      petal.position.set(Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11);
      petal.rotation.y = a;
      head.add(petal);
    }
    g.add(head);
  }

  // Hjelpefunksjon for tulipan
  function addTulip(x, z, h, color) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, h, 5), stemMat);
    stem.position.set(x, 0.2 + h / 2, z);
    g.add(stem);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.2, 6), createSoftMaterial(color, 0.65));
    cup.position.set(x, 0.2 + h + 0.06, z);
    cup.castShadow = true;
    g.add(cup);
  }

  // Hjelpefunksjon for lavendelspir
  function addLavender(x, z, h) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h, 5), stemMat);
    stem.position.set(x, 0.2 + h / 2, z);
    g.add(stem);
    const lMat = createSoftMaterial(0x8b5cf6, 0.75);
    for (let b = 0; b < 3; b += 1) {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.058 - b * 0.008, 6, 6), lMat);
      bud.position.set(x, 0.2 + h - 0.08 + b * 0.09, z);
      g.add(bud);
    }
  }

  // Fyldig blanding av tulipaner, margeritter, lavendel og gule blomster!
  addTulip(-1.12, -0.18, 0.44, 0xe84a7f);
  addTulip(-0.78, 0.24, 0.38, 0xff6b8b);
  addTulip(0.15, -0.28, 0.48, 0xdc2626);
  addTulip(0.95, -0.24, 0.42, 0xe84a7f);
  addTulip(1.22, 0.2, 0.36, 0xf97316);

  addDaisy(-0.42, 0.22, 0.42, 0xffffff, 0xfacc15);
  addDaisy(-0.18, -0.12, 0.5, 0xfff7cc, 0xf59e0b);
  addDaisy(0.54, 0.16, 0.44, 0xffffff, 0xfacc15);
  addDaisy(0.76, 0.34, 0.34, 0xffe4ec, 0xf59e0b);

  addLavender(-1.05, 0.28, 0.52);
  addLavender(-0.56, -0.32, 0.58);
  addLavender(0.32, 0.3, 0.5);
  addLavender(1.12, -0.02, 0.55);

  // Liten søt terrakottapotte i hjørnet av blomsterbedet
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.13, 0.24, 10),
    createSoftMaterial(0xc86446, 0.8)
  );
  pot.position.set(1.62, 0.12, 0.35);
  pot.castShadow = true;
  g.add(pot);
  const potPlant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), leafLight);
  potPlant.position.set(1.62, 0.31, 0.35);
  g.add(potPlant);

  return g;
}

// Bygger selve karakterkroppen ut fra valgt hudfarge, kjønn, klær, hatt og utstyr
function buildCharacterVisual(appearanceRaw, equipped = {}) {
  const app = normalizeAppearance(appearanceRaw);
  const skinMat = createSoftMaterial(getSkinHex(app.skinTone));
  const clothMat = createSoftMaterial(getClothingHex(app.clothingColor));
  const hatMat = createSoftMaterial(getHatHex(app.hatColor));
  const pantsMat = createSoftMaterial(0x3a4654);
  const bootMat = createSoftMaterial(0x523622);
  const hairColor =
    app.skinTone === 'dark_brown' || app.skinTone === 'brown' ? 0x1f1916 : 0x5c3e26;
  const hairMat = createSoftMaterial(hairColor);
  const creamMat = createSoftMaterial(0xf5f1e6);

  const bodyGroup = new THREE.Group();
  const hasHorse = equipped.feet === 'horse';
  const hasSkateboard = !hasHorse && equipped.feet === 'skateboard';
  const hasSkates = !hasHorse && equipped.feet === 'skates';
  let horseMount = null;

  if (hasHorse) {
    horseMount = createHorseMount();
    bodyGroup.add(horseMount.group);
  } else if (hasSkateboard) {
    // Skateboard med 4 hjul under føttene!
    const boardGroup = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.08, 1.85),
      createSoftMaterial(0x289fb8)
    );
    deck.position.y = 0.16;
    deck.castShadow = true;
    boardGroup.add(deck);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.09, 1.5),
      createSoftMaterial(0xffd54f)
    );
    stripe.position.y = 0.165;
    boardGroup.add(stripe);

    const wheelMat = createSoftMaterial(0x2a2f36);
    for (const wx of [-0.32, 0.32]) {
      for (const wz of [-0.58, 0.58]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 8), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.1, wz);
        boardGroup.add(wheel);
      }
    }
    bodyGroup.add(boardGroup);
  }

  const liftY = hasHorse ? 0.96 : hasSkateboard ? 0.18 : hasSkates ? 0.08 : 0;

  // Bein og støvler
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), pantsMat);
  leftLeg.position.set(hasHorse ? -0.44 : -0.16, hasHorse ? 0.28 + liftY - 0.16 : 0.28 + liftY, hasHorse ? -0.02 : 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), pantsMat);
  rightLeg.position.set(hasHorse ? 0.44 : 0.16, hasHorse ? 0.28 + liftY - 0.16 : 0.28 + liftY, hasHorse ? -0.02 : 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const activeBootMat = hasSkates ? creamMat : bootMat;
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.34), activeBootMat);
  leftBoot.position.set(0, -0.2, 0.04);
  leftLeg.add(leftBoot);

  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.34), activeBootMat);
  rightBoot.position.set(0, -0.2, 0.04);
  rightLeg.add(rightBoot);

  if (hasSkates) {
    const skateWheelMat = createSoftMaterial(0xff6b8b);
    for (const boot of [leftBoot, rightBoot]) {
      for (const wz of [-0.1, 0.1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6), skateWheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(0, -0.09, wz);
        boot.add(w);
      }
    }
  }

  // Overkropp og klær
  const isDress = app.outfit === 'dress';
  const isSkirt = app.outfit === 'skirt';
  const isJacket = app.outfit === 'jacket';
  const isTshirt = app.outfit === 'tshirt';

  const torsoMat = isSkirt ? creamMat : clothMat;
  const topRadius = app.gender === 'female' ? 0.29 : 0.33;
  const bottomRadius = app.gender === 'female' ? 0.34 : 0.4;

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(topRadius, bottomRadius, 0.74, 8),
    torsoMat
  );
  torso.position.y = 0.84 + liftY;
  torso.castShadow = true;
  bodyGroup.add(torso);

  if (isJacket) {
    const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.1), creamMat);
    innerShirt.position.set(0, 0.84 + liftY, 0.32);
    bodyGroup.add(innerShirt);
  }

  if (isDress || isSkirt) {
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.56, 0.52, 10),
      clothMat
    );
    skirt.position.y = 0.54 + liftY;
    skirt.castShadow = true;
    bodyGroup.add(skirt);
  }

  // Rødt skjerf rundt halsen
  if (equipped.neck === 'scarf_red') {
    const scarfMat = createSoftMaterial(0xd94841);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 8, 16), scarfMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.18 + liftY;
    bodyGroup.add(ring);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.07), scarfMat);
    tail.position.set(0.16, 0.98 + liftY, 0.32);
    tail.rotation.z = -0.18;
    bodyGroup.add(tail);
  }

  // Armer og hender
  const sleeveMat = isTshirt ? skinMat : torsoMat;
  const armX = app.gender === 'female' ? 0.39 : 0.44;
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.1, 0.52, 6),
      sleeveMat
    );
    upperArm.position.set(side * armX, 0.86 + liftY, 0);
    upperArm.rotation.z = side * 0.16;
    upperArm.castShadow = true;
    bodyGroup.add(upperArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 7), skinMat);
    hand.position.set(side * (armX + 0.05), 0.56 + liftY, 0);
    bodyGroup.add(hand);
  }

  // Ryggsekk på ryggen
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.46, 0.24),
    createSoftMaterial(0xb0723c)
  );
  backpack.position.set(0, 0.88 + liftY, -0.32);
  backpack.castShadow = true;
  bodyGroup.add(backpack);

  // Hode og øyne
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), skinMat);
  head.position.y = 1.46 + liftY;
  head.castShadow = true;
  bodyGroup.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e2428 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), eyeMat);
  leftEye.position.set(-0.12, 1.48 + liftY, 0.3);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), eyeMat);
  rightEye.position.set(0.12, 1.48 + liftY, 0.3);
  bodyGroup.add(leftEye, rightEye);

  // Solbriller
  if (equipped.face === 'glasses_cool') {
    const frameMat = createSoftMaterial(0x181c22, 0.2, 0.5);
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensL.position.set(-0.13, 1.49 + liftY, 0.33);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensR.position.set(0.13, 1.49 + liftY, 0.33);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.05), frameMat);
    bridge.position.set(0, 1.5 + liftY, 0.33);
    bodyGroup.add(lensL, lensR, bridge);
  }

  // Enkelt hår basert på kjønn
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.355, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairTop.position.y = 1.48 + liftY;
  bodyGroup.add(hairTop);

  if (app.gender === 'female') {
    const longHair = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.24), hairMat);
    longHair.position.set(0, 1.24 + liftY, -0.22);
    longHair.castShadow = true;
    bodyGroup.add(longHair);
  }

  // Hatter og capser
  if (app.hat === 'explorer') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.08, 12), hatMat);
    brim.position.y = 1.69 + liftY;
    brim.castShadow = true;
    bodyGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 0.3, 10), hatMat);
    crown.position.y = 1.85 + liftY;
    crown.castShadow = true;
    bodyGroup.add(crown);
  } else if (app.hat === 'cap') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.365, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat
    );
    dome.position.y = 1.5 + liftY;
    dome.castShadow = true;
    bodyGroup.add(dome);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.32), hatMat);
    visor.position.set(0, 1.64 + liftY, 0.34);
    visor.rotation.x = 0.14;
    visor.castShadow = true;
    bodyGroup.add(visor);
  } else if (app.hat === 'beanie') {
    const knit = new THREE.Mesh(
      new THREE.SphereGeometry(0.37, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hatMat
    );
    knit.position.y = 1.52 + liftY;
    knit.castShadow = true;
    bodyGroup.add(knit);

    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), creamMat);
    pom.position.y = 1.92 + liftY;
    bodyGroup.add(pom);
  } else if (app.hat === 'sunhat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.07, 16), hatMat);
    brim.position.y = 1.69 + liftY;
    brim.castShadow = true;
    bodyGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.25, 12), hatMat);
    crown.position.y = 1.82 + liftY;
    crown.castShadow = true;
    bodyGroup.add(crown);

    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.34, 0.07, 12), creamMat);
    ribbon.position.y = 1.75 + liftY;
    bodyGroup.add(ribbon);
  }

  return { bodyGroup, leftLeg, rightLeg, hasSkateboard, hasHorse, horseMount };
}

// Lager spillerkarakteren med utskiftbart utseende, utstyr og chatboble-anker
function createPlayerCharacter(initialAppearance = DEFAULT_APPEARANCE) {
  const root = new THREE.Group();

  const shadowCircle = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x1d3b21, transparent: true, opacity: 0.25 })
  );
  shadowCircle.rotation.x = -Math.PI / 2;
  shadowCircle.position.y = 0.03;
  root.add(shadowCircle);

  let currentAppearance = initialAppearance;
  let currentEquipped = {};
  let visual = buildCharacterVisual(currentAppearance, currentEquipped);
  root.add(visual.bodyGroup);

  const playerObj = {
    root,
    get bodyGroup() {
      return visual.bodyGroup;
    },
    get leftLeg() {
      return visual.leftLeg;
    },
    get rightLeg() {
      return visual.rightLeg;
    },
    get hasSkateboard() {
      return visual.hasSkateboard;
    },
    get hasHorse() {
      return visual.hasHorse;
    },
    get horseMount() {
      return visual.horseMount;
    },
    setAppearance(appearance) {
      currentAppearance = appearance;
      root.remove(visual.bodyGroup);
      visual = buildCharacterVisual(currentAppearance, currentEquipped);
      root.add(visual.bodyGroup);
    },
    setEquipped(equipped) {
      currentEquipped = { ...equipped };
      root.remove(visual.bodyGroup);
      visual = buildCharacterVisual(currentAppearance, currentEquipped);
      root.add(visual.bodyGroup);
    },
  };

  return playerObj;
}

// Lager hytta på Hjemmeenga basert på nivå
function buildCabinMesh(level) {
  const group = new THREE.Group();

  if (level <= 1) {
    const tent = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 2.0, 4),
      createSoftMaterial(0xf4e4c1)
    );
    tent.position.y = 1.0;
    tent.rotation.y = Math.PI / 4;
    tent.castShadow = true;
    group.add(tent);

    const door = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.1, 3),
      createSoftMaterial(0x8c5a32)
    );
    door.position.set(0, 0.55, 0.85);
    group.add(door);

    const stripe = new THREE.Mesh(
      new THREE.ConeGeometry(1.42, 0.6, 4),
      createSoftMaterial(0xd96b52)
    );
    stripe.position.y = 1.4;
    stripe.rotation.y = Math.PI / 4;
    group.add(stripe);

    const fireBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 0.14, 7),
      createSoftMaterial(0x7c868e)
    );
    fireBase.position.set(1.75, 0.07, 1.0);
    group.add(fireBase);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.55, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa03b })
    );
    flame.position.set(1.75, 0.38, 1.0);
    group.add(flame);
    return group;
  }

  const width = level >= 4 ? 3.8 : level >= 3 ? 3.2 : 2.5;
  const depth = level >= 4 ? 3.0 : 2.5;
  const wallHeight = level >= 5 ? 2.8 : level >= 4 ? 2.2 : 1.7;

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.35, 0.35, depth + 0.35),
    createSoftMaterial(0x9099a2)
  );
  base.position.y = 0.175;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const wallColor = level >= 5 ? 0xdcd7cc : level >= 3 ? 0xf5ebd2 : 0xb88454;
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(width, wallHeight, depth),
    createSoftMaterial(wallColor)
  );
  walls.position.y = 0.35 + wallHeight / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const roofColor = level >= 5 ? 0x3b638f : level >= 3 ? 0xc8553d : 0x6f4b2f;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(width, depth) * 0.8, level >= 4 ? 1.8 : 1.45, 4),
    createSoftMaterial(roofColor)
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 0.35 + wallHeight + (level >= 4 ? 0.85 : 0.68);
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.15, 0.14),
    createSoftMaterial(0x694226)
  );
  door.position.set(0, 0.92, depth / 2 + 0.04);
  group.add(door);

  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffe48f });
  const leftWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.12), windowMat);
  leftWin.position.set(-width * 0.28, 1.32, depth / 2 + 0.03);
  group.add(leftWin);

  if (level >= 3) {
    const rightWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.12), windowMat);
    rightWin.position.set(width * 0.28, 1.32, depth / 2 + 0.03);
    group.add(rightWin);

    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.1, 0.45),
      createSoftMaterial(0x8a8f96)
    );
    chimney.position.set(width * 0.25, 0.35 + wallHeight + 0.9, -0.35);
    chimney.castShadow = true;
    group.add(chimney);
  }

  if (level >= 4) {
    const lanternPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6),
      createSoftMaterial(0x523622)
    );
    lanternPost.position.set(-1.35, 0.7, depth / 2 + 0.75);
    group.add(lanternPost);

    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdc73 })
    );
    lantern.position.set(-1.35, 1.45, depth / 2 + 0.75);
    group.add(lantern);
  }

  if (level >= 5) {
    for (const x of [-width / 2 - 0.1, width / 2 + 0.1]) {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.65, 3.4, 8),
        createSoftMaterial(0xc8c3b8)
      );
      tower.position.set(x, 1.7, -depth / 2 + 0.2);
      tower.castShadow = true;
      group.add(tower);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.82, 1.1, 8),
        createSoftMaterial(0x3b638f)
      );
      cap.position.set(x, 3.9, -depth / 2 + 0.2);
      cap.castShadow = true;
      group.add(cap);
    }

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
      createSoftMaterial(0x694226)
    );
    pole.position.set(0, 0.35 + wallHeight + 2.15, 0);
    group.add(pole);

    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.36, 0.05),
      createSoftMaterial(0xf2b705)
    );
    flag.position.set(0.35, 0.35 + wallHeight + 2.45, 0);
    group.add(flag);
  }

  return group;
}

// Lager en port + gjerder som stenger mellom soner til de låses opp
function createGateStructure(gateDef) {
  const group = new THREE.Group();
  group.position.set(gateDef.x, 0, 0);

  const woodMat = createSoftMaterial(0x7d5330);
  const railMat = createSoftMaterial(0x9a6a3f);

  // Trestolper og gjerder nord og sør for veien
  for (const zStart of [-9.0, -5.0, 5.2, 8.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.32), woodMat);
    post.position.set(0, 0.67, zStart);
    post.castShadow = true;
    group.add(post);
  }

  const fenceSegments = [
    [-7.0, 4.0],
    [-2.1, 3.2],
    [6.9, 3.6],
  ];
  for (const [zCenter, len] of fenceSegments) {
    for (const h of [0.5, 0.95]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, len), railMat);
      rail.position.set(0, h, zCenter);
      rail.castShadow = true;
      group.add(rail);
    }
  }

  // Portstolper rett ved veien
  for (const z of [0.4, 3.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 0.42), woodMat);
    post.position.set(0, 1.1, z);
    post.castShadow = true;
    group.add(post);
  }

  // Bevegelig portbom som svinger opp når sonen låses opp
  const barPivot = new THREE.Group();
  barPivot.position.set(0, 1.0, 0.5);
  group.add(barPivot);

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.28, 3.0),
    createSoftMaterial(0xd96b52)
  );
  bar.position.set(0, 0, 1.5);
  bar.castShadow = true;
  barPivot.add(bar);

  // Skilt over porten som viser hvilket nivå som trengs
  const sign = createLabelSprite(gateDef.label, '#c8553d');
  sign.position.set(0, 2.95, gateDef.z);
  group.add(sign);

  return { group, barPivot, sign, unlocked: false, config: gateDef };
}

// Lager en samlebar 3D-ressurs (tre, stein eller kobber)
function createResourceMesh(type) {
  const root = new THREE.Group();

  const ringColor =
    type === 'wood' ? 0xf7d060 : type === 'copper' ? 0xff9b54 : 0x8be2ff;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.84, 20),
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  const model = new THREE.Group();
  root.add(model);

  if (type === 'wood') {
    const logMat = createSoftMaterial(0x8c582e);
    const endMat = createSoftMaterial(0xdcb481);

    for (const [x, y, z] of [
      [-0.18, 0.22, 0],
      [0.18, 0.22, 0.05],
      [0, 0.48, -0.02],
    ]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.05, 7), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(x, y, z);
      log.castShadow = true;
      model.add(log);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.08, 7), endMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(x, y, z);
      model.add(cap);
    }
  } else if (type === 'copper') {
    const rockBase = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.46, 0),
      createSoftMaterial(0x5c5b61, 0.86)
    );
    rockBase.position.set(0, 0.38, 0);
    rockBase.castShadow = true;
    model.add(rockBase);

    const oreMat = new THREE.MeshStandardMaterial({
      color: 0xe37d3d,
      emissive: 0x73320d,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.55,
      flatShading: true,
    });
    for (const [x, y, z, s] of [
      [0.24, 0.62, 0.14, 0.24],
      [-0.22, 0.54, 0.18, 0.2],
      [0.02, 0.78, -0.1, 0.18],
    ]) {
      const nugget = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), oreMat);
      nugget.position.set(x, y, z);
      nugget.castShadow = true;
      model.add(nugget);
    }
  } else {
    const mainStone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.46, 0),
      createSoftMaterial(0x7c8c9e, 0.78)
    );
    mainStone.position.set(0, 0.42, 0);
    mainStone.castShadow = true;
    model.add(mainStone);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0x9be7ff,
        emissive: 0x266f8c,
        emissiveIntensity: 0.4,
        roughness: 0.25,
      })
    );
    crystal.position.set(0.24, 0.72, 0.12);
    model.add(crystal);
  }

  return { root, model, ring };
}

// Lager en gyllen skattekiste for skjulte overraskelser
function createTreasureChestMesh() {
  const root = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.9, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.105;
  root.add(ring);

  const model = new THREE.Group();
  root.add(model);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.62, 0.72),
    createSoftMaterial(0x8c4f24)
  );
  body.position.y = 0.31;
  body.castShadow = true;
  model.add(body);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.05, 8, 1, false, 0, Math.PI),
    createSoftMaterial(0xa45e2b)
  );
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.62;
  lid.castShadow = true;
  model.add(lid);

  const bandMat = createSoftMaterial(0xf2c12e, 0.35, 0.4);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.12), bandMat);
  lock.position.set(0, 0.56, 0.36);
  model.add(lock);

  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.76), bandMat);
  bandL.position.set(-0.32, 0.33, 0);
  const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.66, 0.76), bandMat);
  bandR.position.set(0.32, 0.33, 0);
  model.add(bandL, bandR);

  return { root, model, ring };
}

export function createWorld3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe6fb);
  scene.fog = new THREE.Fog(0xd8f0fc, 28, 72);

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.1,
    150
  );
  camera.position.set(0, 11.2, 16.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  // To separate verdener: hovedverdenen og en egen minigame-verden
  const overworldGroup = new THREE.Group();
  scene.add(overworldGroup);

  const minigameGroup = new THREE.Group();
  minigameGroup.visible = false;
  scene.add(minigameGroup);

  const forestRealmProps = new THREE.Group();
  const quarryRealmProps = new THREE.Group();
  minigameGroup.add(forestRealmProps, quarryRealmProps);

  // Lys
  const hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x6ba152, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d4, 1.45);
  sunLight.position.set(28, 34, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 125;
  sunLight.shadow.camera.left = -45;
  sunLight.shadow.camera.right = 122;
  sunLight.shadow.camera.top = 34;
  sunLight.shadow.camera.bottom = -34;
  scene.add(sunLight);

  // Vannflate rundt hele øya (tydelig blått hav mellom byen og Gulløya!)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(310, 240),
    createSoftMaterial(0x0ea5e9, 0.24, 0.14)
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(22, -0.46, 0);
  overworldGroup.add(water);

  // Levende hvite bølgelinjer i ferjesundet mellom Landsbyen og Gulløya (x ≈ 66..78)!
  const straitWaves = [];
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  for (let i = 0; i < 16; i += 1) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4 + (i % 3) * 0.7, 0.22), waveMat);
    w.rotation.x = -Math.PI / 2;
    const wx = 67.2 + (i % 4) * 3.1;
    const wz = -14 + Math.floor(i / 4) * 8.5 + (i % 2) * 2.2;
    w.position.set(wx, -0.41, wz);
    overworldGroup.add(w);
    straitWaves.push({ mesh: w, baseX: wx, baseZ: wz, phase: i * 0.9 });
  }

  // Hjelper for å bygge organiske, buede øyer og kystlinjer (ingen skarpe firkanter!)
  function createOrganicPlate(cx, cz, rx, rz, wobbleSeed, thickness, topY, color, roughness = 0.92, lobes = 3, amp = 0.14) {
    const pts = [];
    const steps = 28;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const wave =
        1 +
        Math.sin(a * lobes + wobbleSeed) * amp +
        Math.cos(a * (lobes + 2) - wobbleSeed * 0.7) * (amp * 0.45);
      // Shape-koordinater: (x, y) som etter rotasjon -PI/2 rundt X blir (x, 0, -y)
      pts.push(new THREE.Vector2(cx + Math.cos(a) * rx * wave, -(cz + Math.sin(a) * rz * wave)));
    }
    const shape = new THREE.Shape();
    shape.moveTo(pts[0].x, pts[0].y);
    for (let i = 0; i < pts.length; i += 1) {
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      shape.quadraticCurveTo(curr.x, curr.y, midX, midY);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 6,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, createSoftMaterial(color, roughness));
    mesh.position.y = topY - thickness;
    mesh.receiveShadow = true;
    return mesh;
  }

  // Organiske landmasser med myke kystlinjer, sandbrem og tydelig ÅPENT HAV mellom byen og Gulløya!
  const zoneLandConfigs = {
    home: { cx: 0, cz: -0.9, rx: 13.8, rz: 14.2, seed: 0.8, lobes: 3, amp: 0.08, top: 0x78be5d, sand: 0xe6d29f },
    village: { cx: 36.2, cz: 1.0, rx: 27.6, rz: 25.8, seed: 1.9, lobes: 4, amp: 0.04, top: 0x91c46d, sand: 0xe2ce9a },
    forest: { cx: -19.2, cz: 0.5, rx: 11.4, rz: 12.4, seed: 3.1, lobes: 3, amp: 0.11, top: 0x529963, sand: 0xbda87c },
    island: { cx: 94.8, cz: 0, rx: 14.8, rz: 13.8, seed: 2.3, lobes: 4, amp: 0.05, top: 0xf4d58d, sand: 0xecd086 },
  };

  // Lagrer material-referanser til fastlandet så årstider (snø på vinteren!) kan byttes live.
  // VIKTIG: Gulløya blir ALDRI vinter — den er alltid sol, varm strand og grønne palmer!
  const mainlandTopMats = {};
  const mainlandSandMats = [];
  const mainlandRoadMats = [];

  // Lager myk, realistisk snøtekstur (blåhvite bølger + subtile krystallglimt)
  function createSnowGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#edf3fa';
    ctx.fillRect(0, 0, 256, 256);

    // Myke skygge- og lysskavl-flekker som gir ekte snødybde
    for (let i = 0; i < 42; i += 1) {
      const gx = Math.random() * 256;
      const gy = Math.random() * 256;
      const gr = 18 + Math.random() * 44;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      const isHighlight = i % 2 === 0;
      grad.addColorStop(0, isHighlight ? 'rgba(255,255,255,0.65)' : 'rgba(182,204,228,0.28)');
      grad.addColorStop(1, 'rgba(237,243,250,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lette iskrystallglimt
    for (let i = 0; i < 65; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(206,225,244,0.6)';
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 256, 1.0 + Math.random() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.08, 0.08);
    return tex;
  }

  // Lager rund, luftig snøfnugg-tekstur (ingen skarpe firkantede piksler!)
  function createSnowflakeTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.38, 'rgba(244, 249, 255, 0.88)');
    grad.addColorStop(0.75, 'rgba(220, 236, 252, 0.35)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI * 2);
    ctx.fill();
    return new THREE.CanvasTexture(c);
  }

  const snowGroundTex = createSnowGroundTexture();
  const snowflakeTex = createSnowflakeTexture();

  for (const zone of ZONES) {
    const cfg = zoneLandConfigs[zone.id];
    if (!cfg) continue;

    // Myk sand-/strandkant litt utenfor gresset
    if (zone.id === 'island') {
      // Turkis lagune rundt Gulløya (litt over dyphavet for vakker overgang!)
      overworldGroup.add(createOrganicPlate(cfg.cx, cfg.cz, cfg.rx + 3.2, cfg.rz + 2.8, cfg.seed, 0.08, -0.36, 0x22d3ee, 0.25, cfg.lobes, 0.07));
    }
    const sandPlate = createOrganicPlate(cfg.cx, cfg.cz, cfg.rx + 1.25, cfg.rz + 1.15, cfg.seed + 0.25, 0.85, -0.22, cfg.sand, 0.94, cfg.lobes, cfg.amp);
    overworldGroup.add(sandPlate);
    if (zone.id !== 'island') mainlandSandMats.push(sandPlate.material);

    // Jordklippe under strandkanten
    overworldGroup.add(createOrganicPlate(cfg.cx, cfg.cz, cfg.rx + 1.65, cfg.rz + 1.5, cfg.seed + 0.1, 1.05, -0.92, 0x8a6b4d, 0.95, cfg.lobes, cfg.amp));
    // Selve toppflaten (gress / sand)
    const topPlate = createOrganicPlate(cfg.cx, cfg.cz, cfg.rx, cfg.rz, cfg.seed, 0.55, 0.0, cfg.top, 0.9, cfg.lobes, cfg.amp);
    overworldGroup.add(topPlate);
    if (zone.id !== 'island') mainlandTopMats[zone.id] = topPlate.material;
  }

  // Avrundet steintorg rundt fontenen (egen høyde y=0.052 så det aldri blinker!)
  const plazaDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.8, 32),
    createSoftMaterial(0xe3dccb, 0.94)
  );
  plazaDisc.rotation.x = -Math.PI / 2;
  plazaDisc.position.set(FOUNTAIN_POS.x, 0.052, FOUNTAIN_POS.z - 0.3);
  plazaDisc.receiveShadow = true;
  overworldGroup.add(plazaDisc);

  // To lag med myke, runde snøfnugg + naturlig vinddrift BARE over fastlandet (aldrig Gulløya!)
  function makeSnowLayer(count, size, opacity, minSpeed, maxSpeed) {
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const drifts = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = -30 + Math.random() * 94; // stopper før havet & Gulløya!
      positions[i * 3 + 1] = 0.25 + Math.random() * 20;
      positions[i * 3 + 2] = -25 + Math.random() * 50;
      speeds[i] = minSpeed + Math.random() * (maxSpeed - minSpeed);
      phases[i] = Math.random() * Math.PI * 2;
      drifts[i] = 0.3 + Math.random() * 0.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: snowflakeTex,
      color: 0xffffff,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      alphaTest: 0.02,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.visible = false;
    overworldGroup.add(points);
    return { count, geo, points, speeds, phases, drifts };
  }

  const snowLayerFar = makeSnowLayer(160, 0.36, 0.65, 1.0, 1.8);
  const snowLayerNear = makeSnowLayer(100, 0.64, 0.88, 1.7, 2.9);

  // 3D-vinterdetaljer på fastlandet: myke snøskavler & to koselige snømenn!
  const winterDecorGroup = new THREE.Group();
  winterDecorGroup.visible = false;
  overworldGroup.add(winterDecorGroup);

  const snowDriftMat = createSoftMaterial(0xf3f7fc, 0.96);
  const snowShadowMat = createSoftMaterial(0xdbe8f5, 0.96);
  for (const [dx, dz, sx, sy, sz] of [
    [-7.8, -5.2, 2.2, 0.42, 1.4],
    [7.2, -5.6, 2.0, 0.38, 1.3],
    [-4.6, 5.4, 2.4, 0.32, 1.2],
    [4.4, 6.2, 2.1, 0.3, 1.15],
    [-16.4, -7.2, 2.6, 0.44, 1.6],
    [-23.2, -2.5, 2.2, 0.4, 1.5],
    [13.0, -13.0, 2.5, 0.42, 1.4],
    [12.8, 10.6, 2.2, 0.36, 1.3],
    [25.2, -13.5, 2.3, 0.36, 1.2],
    [32.2, -13.5, 2.4, 0.38, 1.2],
    [46.8, 13.8, 2.6, 0.38, 1.4],
    [57.2, 13.4, 2.3, 0.35, 1.3],
    [60.8, -8.5, 2.2, 0.4, 1.5],
  ]) {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      sx > 2.3 ? snowDriftMat : snowShadowMat
    );
    mound.scale.set(sx, sy, sz);
    mound.position.set(dx, 0.01, dz);
    mound.receiveShadow = true;
    winterDecorGroup.add(mound);
  }

  function addSnowman(sx, sz) {
    const g = new THREE.Group();
    const sMat = createSoftMaterial(0xf8fbff, 0.92);
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), sMat);
    b1.position.y = 0.45;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), sMat);
    b2.position.y = 1.08;
    b2.castShadow = true;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 10), sMat);
    b3.position.y = 1.56;
    b3.castShadow = true;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.07, 6, 12), createSoftMaterial(0xdc2626));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.34;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), createSoftMaterial(0xf97316));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.56, 0.34);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10), createSoftMaterial(0x1e293b));
    hat.position.y = 1.88;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 10), createSoftMaterial(0x1e293b));
    brim.position.y = 1.76;
    g.add(b1, b2, b3, scarf, nose, hat, brim);
    g.position.set(sx, 0, sz);
    winterDecorGroup.add(g);
  }
  addSnowman(-6.4, -3.2);
  addSnowman(49.5, 4.2);

  let currentSeasonTheme = null;
  let activeHolidayId = null;

  // --- Egen 3D-høytidspynt i Sentrum (raketter på nyttår, juletre, påskeegg, 17. mai-flagg, sankthansbål, gresskar!) ---
  const holidayDecorGroup = new THREE.Group();
  overworldGroup.add(holidayDecorGroup);

  const fireworksRockets = [];
  const fireworksSparks = [];
  let fireworkSpawnTimer = 0.6;
  let sankthansFlames = [];
  let halloweenGhost = null;
  let may17Flags = [];
  let christmasLights = [];

  function clearHolidayDecor() {
    while (holidayDecorGroup.children.length > 0) {
      holidayDecorGroup.remove(holidayDecorGroup.children[0]);
    }
    for (const r of fireworksRockets) scene.remove(r.mesh);
    fireworksRockets.length = 0;
    for (const s of fireworksSparks) scene.remove(s.mesh);
    fireworksSparks.length = 0;
    sankthansFlames = [];
    halloweenGhost = null;
    may17Flags = [];
    christmasLights = [];
  }

  // Delte geometrier og materialer for partikler & nyttårsraketter (null GPU-lekkasje!)
  const SHARED_PARTICLE_GEO = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const SHARED_ROCKET_GEO = new THREE.CylinderGeometry(0.08, 0.14, 0.65, 6);
  const SHARED_SPARK_GEO = new THREE.SphereGeometry(0.16, 5, 5);
  const sharedBasicMats = new Map();
  function getSharedBasicMat(color) {
    let mat = sharedBasicMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      sharedBasicMats.set(color, mat);
    }
    return mat;
  }
  const tmpBgColor = new THREE.Color();
  const tmpFogColor = new THREE.Color();

  function launchSentrumFirework() {
    const colors = [0xffd43b, 0x38bdf8, 0xf472b6, 0x4ade80, 0xf97316, 0xc084fc, 0xffffff];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const startX = 28.5 + (Math.random() < 0.5 ? -3.4 : 3.4) + (Math.random() - 0.5) * 2.0;
    const startZ = 2.0 + (Math.random() - 0.5) * 2.4;
    const targetY = 7.8 + Math.random() * 4.2;

    const rocketMesh = new THREE.Mesh(SHARED_ROCKET_GEO, getSharedBasicMat(color));
    rocketMesh.position.set(startX, 0.6, startZ);
    scene.add(rocketMesh);

    fireworksRockets.push({
      mesh: rocketMesh,
      vx: (Math.random() - 0.5) * 1.4,
      vy: 8.5 + Math.random() * 3.0,
      vz: (Math.random() - 0.5) * 1.2,
      targetY,
      color,
    });
  }

  function burstFirework(x, y, z, color) {
    const secondColors = [0xffffff, 0xffd43b, color];
    const count = 16;
    for (let i = 0; i < count; i += 1) {
      const c = secondColors[i % secondColors.length];
      const spark = new THREE.Mesh(SHARED_SPARK_GEO, getSharedBasicMat(c));
      spark.position.set(x, y, z);
      scene.add(spark);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.8 + Math.random() * 3.2;
      fireworksSparks.push({
        mesh: spark,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed + 1.2,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
        life: 0.85 + Math.random() * 0.45,
        maxLife: 1.3,
      });
    }
  }

  function setHolidayDecor(holidayId) {
    if (holidayId === activeHolidayId) return;
    activeHolidayId = holidayId || null;
    clearHolidayDecor();

    if (activeHolidayId === 'newyear' || activeHolidayId === 'newyear_day') {
      // To oppskytningskasser med raketter rett ved fontenen i Sentrum!
      for (const rx of [25.0, 32.0]) {
        const crate = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.95), createSoftMaterial(0x1e293b));
        box.position.y = 0.29;
        crate.add(box);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.1, 1.02), createSoftMaterial(0xfacc15));
        rim.position.y = 0.58;
        crate.add(rim);
        const rColors = [0xef4444, 0x38bdf8, 0xfacc15];
        for (let i = 0; i < 3; i += 1) {
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 6), createSoftMaterial(rColors[i]));
          stick.position.set(-0.22 + i * 0.22, 0.92, 0);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), createSoftMaterial(0xffffff));
          cone.position.set(-0.22 + i * 0.22, 1.38, 0);
          crate.add(stick, cone);
        }
        crate.position.set(rx, 0, 2.0);
        holidayDecorGroup.add(crate);
      }
      const sign = createLabelSprite('🎆 Nyttårsraketter!', '#4338ca');
      sign.scale.set(3.2, 0.85, 1);
      sign.position.set(28.5, 3.85, 2.0);
      holidayDecorGroup.add(sign);
      fireworkSpawnTimer = 0.2;
      return;
    }

    if (activeHolidayId === 'christmas' || activeHolidayId === 'advent' || activeHolidayId === 'romjul') {
      // Stort pyntet juletre i Sentrum + gaver under treet!
      const xmas = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.1, 7), createSoftMaterial(0x6b4426));
      trunk.position.y = 0.55;
      xmas.add(trunk);
      const treeColors = [0x166534, 0x15803d, 0x16a34a];
      const radii = [1.85, 1.4, 0.95, 0.55];
      const yPos = [1.4, 2.35, 3.25, 4.0];
      for (let i = 0; i < 4; i += 1) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(radii[i], 1.55 - i * 0.12, 8), createSoftMaterial(treeColors[i % 3]));
        cone.position.y = yPos[i];
        cone.castShadow = true;
        xmas.add(cone);
      }
      const topStar = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      topStar.position.y = 4.9;
      xmas.add(topStar);
      const baubleColors = [0xef4444, 0xfacc15, 0x38bdf8, 0xf472b6];
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const level = i % 3;
        const r = 1.55 - level * 0.42;
        const mat = new THREE.MeshBasicMaterial({ color: baubleColors[i % baubleColors.length] });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 7), mat);
        bulb.position.set(Math.cos(a) * r, 1.35 + level * 0.95, Math.sin(a) * r);
        xmas.add(bulb);
        christmasLights.push(bulb);
      }
      for (const [gx, gz, gc] of [[-0.9, 1.1, 0xdc2626], [0.85, 1.0, 0x16a34a], [0.1, 1.35, 0xfacc15]]) {
        const gift = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.68), createSoftMaterial(gc));
        gift.position.set(gx, 0.26, gz);
        gift.castShadow = true;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.14), createSoftMaterial(0xffffff));
        rib.position.set(gx, 0.53, gz);
        xmas.add(gift, rib);
      }
      xmas.position.set(24.6, 0, 3.8);
      holidayDecorGroup.add(xmas);
      return;
    }

    if (activeHolidayId === 'easter' || activeHolidayId === 'fastelavn') {
      // Store fargerike påskeegg i Sentrum!
      const eggs = [
        [24.6, 3.8, 0xfde047],
        [32.4, 3.8, 0xf9a8d4],
        [26.2, 5.2, 0x7dd3fc],
        [30.8, 5.2, 0x86efac],
      ];
      for (const [ex, ez, ec] of eggs) {
        const egg = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), createSoftMaterial(ec, 0.35));
        egg.scale.set(0.88, 1.25, 0.88);
        egg.position.set(ex, 0.62, ez);
        egg.castShadow = true;
        holidayDecorGroup.add(egg);
      }
      return;
    }

    if (activeHolidayId === 'may17') {
      // Norske flaggstenger og fargerike ballonger i Sentrum!
      for (const fx of [24.2, 32.8]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), createSoftMaterial(0xf8fafc));
        pole.position.set(fx, 2.1, 3.6);
        holidayDecorGroup.add(pole);
        const flag = new THREE.Group();
        const red = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.06), createSoftMaterial(0xba0c2f));
        red.position.set(0.7, 0, 0);
        const wH = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 0.07), createSoftMaterial(0xffffff));
        wH.position.set(0.7, 0, 0);
        const wV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 0.07), createSoftMaterial(0xffffff));
        wV.position.set(0.48, 0, 0);
        const bH = new THREE.Mesh(new THREE.BoxGeometry(1.43, 0.11, 0.08), createSoftMaterial(0x00205b));
        bH.position.set(0.7, 0, 0);
        const bV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.93, 0.08), createSoftMaterial(0x00205b));
        bV.position.set(0.48, 0, 0);
        flag.add(red, wH, wV, bH, bV);
        flag.position.set(fx, 3.65, 3.6);
        holidayDecorGroup.add(flag);
        may17Flags.push(flag);
      }
      return;
    }

    if (activeHolidayId === 'sankthans') {
      // Stort sprakende Sankthansbål i Sentrum!
      const fire = new THREE.Group();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.9, 6), createSoftMaterial(0x6b4426));
        log.position.set(Math.cos(a) * 0.45, 0.72, Math.sin(a) * 0.45);
        log.rotation.z = Math.cos(a) * 0.42;
        log.rotation.x = -Math.sin(a) * 0.42;
        fire.add(log);
      }
      const flame1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.9, 7), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      flame1.position.y = 1.65;
      const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      flame2.position.y = 1.45;
      fire.add(flame1, flame2);
      sankthansFlames.push(flame1, flame2);
      fire.position.set(28.5, 0, 5.4);
      holidayDecorGroup.add(fire);
      return;
    }

    if (activeHolidayId === 'halloween') {
      // Glødende gresskar i Sentrum + snilt lite spøkelse!
      for (const [px, pz] of [[24.8, 3.8], [32.2, 3.8], [28.5, 5.2]]) {
        const p = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), createSoftMaterial(0xea580c));
        body.scale.set(1.15, 0.85, 1.15);
        body.position.y = 0.45;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.25, 5), createSoftMaterial(0x166534));
        stem.position.y = 0.94;
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const eL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), eyeMat);
        eL.position.set(-0.18, 0.52, 0.56);
        const eR = eL.clone();
        eR.position.x = 0.18;
        p.add(body, stem, eL, eR);
        p.position.set(px, 0, pz);
        holidayDecorGroup.add(p);
      }
      const ghost = new THREE.Group();
      const gBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.95, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
      const gHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
      gHead.position.y = 0.48;
      ghost.add(gBody, gHead);
      ghost.position.set(28.5, 2.5, 2.0);
      holidayDecorGroup.add(ghost);
      halloweenGhost = ghost;
    }
  }

  function setSeasonTheme(season) {
    if (!season) return;
    currentSeasonTheme = season;
    const isSnow = Boolean(season.snow);
    for (const key of ['home', 'village', 'forest']) {
      const m = mainlandTopMats[key];
      if (!m) continue;
      m.color.setHex(season[`${key}Top`]);
      m.map = isSnow ? snowGroundTex : null;
      m.roughness = isSnow ? 0.96 : 0.9;
      m.needsUpdate = true;
    }
    for (const m of mainlandSandMats) m.color.setHex(season.sandEdge);
    plazaDisc.material.color.setHex(season.plazaColor);
    propGround.material.color.setHex(isSnow ? 0xf2f7fc : season.homeTop);
    propGround.material.map = isSnow ? snowGroundTex : null;
    propGround.material.needsUpdate = true;
    for (const rm of mainlandRoadMats) {
      rm.color.setHex(isSnow ? rm.userData.winterColor : rm.userData.summerColor);
    }
    snowLayerFar.points.visible = isSnow;
    snowLayerNear.points.visible = isSnow;
    winterDecorGroup.visible = isSnow;
    if (!activeRealm) {
      scene.background = new THREE.Color(season.sky);
      scene.fog = new THREE.Fog(season.fog, 28, 72);
    }
  }

  const bushMatA = createSoftMaterial(0x4c9646);
  const bushMatB = createSoftMaterial(0x63ad54);
  for (const [bx, bz, bs] of [
    [-9.5, -5.5, 0.95], [8.5, -3.5, 0.8], [13.2, -16.5, 1.1], [12.5, 16.2, 1.05],
    [25.0, 22.0, 1.0], [32.2, 22.4, 0.9], [45.0, 22.2, 1.15], [60.5, 22.0, 0.95],
    [13.5, -20.0, 1.0], [22.0, -21.8, 1.1], [35.0, -21.5, 1.05], [52.0, -21.2, 1.0],
    [-25.8, -4.5, 1.1], [-26.2, 6.2, 1.05], [-16.0, -8.8, 0.9],
  ]) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * bs, 0), bs > 1.0 ? bushMatA : bushMatB);
    bush.position.set(bx, 0.42 * bs, bz);
    bush.scale.set(1.25, 0.72, 1.1);
    bush.castShadow = true;
    overworldGroup.add(bush);
  }

  // Små steiner langs kystkanten på Gulløya og fastlandet for et levende uttrykk
  for (const [rx, rz, rs] of [
    [79.2, -8.5, 1.2], [86.0, -12.2, 1.4], [100.5, -12.5, 1.3], [110.2, -5.0, 1.25],
    [109.6, 8.2, 1.15], [96.0, 12.6, 1.35], [82.5, 11.4, 1.1], [66.2, -14.0, 1.4],
    [66.4, 14.5, 1.3], [-29.0, 0.5, 1.5],
  ]) {
    const rock = createDecorRock(rs);
    rock.position.set(rx, -0.08, rz);
    overworldGroup.add(rock);
  }

  // Veier og gater fra worldConfig.js — tydelige lag uten blinking (Z-fighting)!
  // Lag: bakke=0 -> tomt=0.024 -> grusvei=0.044 -> torg=0.052 -> fortau=0.064 -> asfalt=0.08 -> gangsti=0.096
  for (const road of ROADS) {
    if (road.style === 'cobble') {
      const sidewalkMat = createSoftMaterial(0xe8e2d5, 0.94);
      sidewalkMat.userData.summerColor = 0xe8e2d5;
      sidewalkMat.userData.winterColor = 0xeef4fa;
      mainlandRoadMats.push(sidewalkMat);
      const sidewalk = new THREE.Mesh(
        new THREE.BoxGeometry(road.width + 0.75, 0.064, road.depth + 0.75),
        sidewalkMat
      );
      sidewalk.position.set(road.x, 0.032, road.z);
      sidewalk.receiveShadow = true;
      overworldGroup.add(sidewalk);

      const asphaltMat = createSoftMaterial(0x8e9196, 0.9);
      asphaltMat.userData.summerColor = 0x8e9196;
      asphaltMat.userData.winterColor = 0xa7b3bf;
      mainlandRoadMats.push(asphaltMat);
      const asphalt = new THREE.Mesh(
        new THREE.BoxGeometry(road.width, 0.08, road.depth),
        asphaltMat
      );
      asphalt.position.set(road.x, 0.04, road.z);
      asphalt.receiveShadow = true;
      overworldGroup.add(asphalt);
    } else {
      const isStone = road.style === 'stone';
      const color = isStone ? 0xd6d0c4 : 0xc9a977;
      const topH = isStone ? 0.096 : 0.044;
      const rMat = createSoftMaterial(color, 0.94);
      rMat.userData.summerColor = color;
      rMat.userData.winterColor = isStone ? 0xdfe7f0 : 0xc4b7a3;
      mainlandRoadMats.push(rMat);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(road.width, topH, road.depth),
        rMat
      );
      mesh.position.set(road.x, topH / 2, road.z);
      mesh.receiveShadow = true;
      overworldGroup.add(mesh);
    }
  }

  // --- Hjemmeenga pynt (god plass rundt den store tomten!) ---
  for (const [x, z, s] of [
    [-9.8, -11.6, 1.1],
    [-6.0, -12.6, 0.95],
    [6.2, -12.5, 0.95],
    [9.8, -11.4, 1.15],
    [-7.2, 8.2, 0.9],
    [7.4, 8.2, 0.95],
  ]) {
    const tree = createPineTree(s);
    tree.position.set(x, 0, z);
    overworldGroup.add(tree);
  }

  // --- Landsbyen (stor, tydelig by mot øst) ---
  for (const h of VILLAGE_HOUSES) {
    const house = createVillageHouse(h.wall, h.roof, h.rot, h.size);
    house.position.set(h.x, 0, h.z);
    overworldGroup.add(house);
  }

  // Rådhus med klokketårn øverst på Rådhusgata + glødende inngangsring for spillerforslag!
  const townHall = createTownHall();
  townHall.scale.setScalar(1.22);
  townHall.position.set(TOWN_HALL.x, 0, TOWN_HALL.z);
  overworldGroup.add(townHall);

  const townHallRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.24, 32),
    new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  townHallRing.rotation.x = -Math.PI / 2;
  townHallRing.position.set(TOWN_HALL_SPOT.x, 0.11, TOWN_HALL_SPOT.z);
  overworldGroup.add(townHallRing);

  // Hovedmarkedet på torget (klikkbart og kan åpnes med Space!)
  const mainMarketStall = createMarketStall(0x2f7d4d, 0);
  mainMarketStall.scale.setScalar(1.38);
  mainMarketStall.position.set(MARKET_SPOT.x, 0, MARKET_SPOT.z);
  overworldGroup.add(mainMarketStall);

  const marketDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.65, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  marketDisc.rotation.x = -Math.PI / 2;
  marketDisc.position.set(MARKET_SPOT.x, 0.095, MARKET_SPOT.z + 0.35);
  overworldGroup.add(marketDisc);

  const marketRing = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 2.75, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  marketRing.rotation.x = -Math.PI / 2;
  marketRing.position.set(MARKET_SPOT.x, 0.11, MARKET_SPOT.z + 0.35);
  overworldGroup.add(marketRing);

  const marketSign = createLabelSprite('⇄ Byttehandler', '#2f7d4d');
  marketSign.scale.set(3.4, 0.88, 1);
  marketSign.position.set(MARKET_SPOT.x, 3.85, MARKET_SPOT.z);
  overworldGroup.add(marketSign);

  // Kjøpesenteret ved siden av Byttehandler (gå inn for Jernvare, Klesbutikk, Dyrebutikk, Sport & Fritid!)
  const gearShopStall = new THREE.Group();
  const mallBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.24, 2.7),
    createSoftMaterial(0xe5e0d5, 0.8)
  );
  mallBase.position.y = 0.12;
  gearShopStall.add(mallBase);

  const mallWalls = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 2.45, 2.25),
    createSoftMaterial(0xf7f2fa, 0.72)
  );
  mallWalls.position.y = 1.44;
  mallWalls.castShadow = true;
  mallWalls.receiveShadow = true;
  gearShopStall.add(mallWalls);

  const mallTrim = new THREE.Mesh(
    new THREE.BoxGeometry(3.75, 0.36, 2.55),
    createSoftMaterial(0x7c3aed, 0.38, 0.18)
  );
  mallTrim.position.y = 2.75;
  gearShopStall.add(mallTrim);

  // Stripete butikktak + lys kuppel på toppen
  const awningMat1 = createSoftMaterial(0xec4899, 0.65);
  const awningMat2 = createSoftMaterial(0x0ea5e9, 0.65);
  for (let i = 0; i < 5; i += 1) {
    const stripeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.14, 0.72),
      i % 2 === 0 ? awningMat1 : awningMat2
    );
    stripeMesh.position.set(-1.36 + i * 0.68, 1.98, 1.38);
    stripeMesh.rotation.x = 0.25;
    gearShopStall.add(stripeMesh);
  }

  const skylight = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    createSoftMaterial(0xbae6fd, 0.15, 0.3)
  );
  skylight.position.y = 2.9;
  gearShopStall.add(skylight);

  // Store glassdører foran
  const mallDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.56, 0.1),
    createSoftMaterial(0x38bdf8, 0.15, 0.45)
  );
  mallDoor.position.set(0, 1.0, 1.14);
  gearShopStall.add(mallDoor);

  const mallFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 1.68, 0.06),
    createSoftMaterial(0x5b21b6, 0.4)
  );
  mallFrame.position.set(0, 1.02, 1.12);
  gearShopStall.add(mallFrame);

  // Små butikkvinduer på sidene
  const mallWinMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  for (const wx of [-1.1, 1.1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.08), mallWinMat);
    win.position.set(wx, 1.08, 1.13);
    gearShopStall.add(win);
  }

  gearShopStall.position.set(GEAR_SHOP_SPOT.x, 0, GEAR_SHOP_SPOT.z);
  overworldGroup.add(gearShopStall);

  const gearRing = new THREE.Mesh(
    new THREE.RingGeometry(2.0, 2.42, 32),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  gearRing.rotation.x = -Math.PI / 2;
  gearRing.position.set(GEAR_SHOP_SPOT.x, 0.11, GEAR_SHOP_SPOT.z + 1.0);
  overworldGroup.add(gearRing);

  const gearSign = createLabelSprite('🛍️ Kjøpesenter', '#7c3aed');
  gearSign.scale.set(3.45, 0.92, 1);
  gearSign.position.set(GEAR_SHOP_SPOT.x, 4.35, GEAR_SHOP_SPOT.z);
  overworldGroup.add(gearSign);

  // Kasinoet i Landsbyen (rød & gull paviljong med blinkende lys!)
  const casinoBuilding = new THREE.Group();
  const cBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.25, 2.8),
    createSoftMaterial(0x52182d, 0.7)
  );
  cBase.position.y = 0.125;
  casinoBuilding.add(cBase);

  const cBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.35, 2.3),
    createSoftMaterial(0x8e1b40, 0.65)
  );
  cBody.position.y = 1.42;
  cBody.castShadow = true;
  cBody.receiveShadow = true;
  casinoBuilding.add(cBody);

  const cTrim = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.34, 2.65),
    createSoftMaterial(0xffd54f, 0.25, 0.45)
  );
  cTrim.position.y = 2.68;
  casinoBuilding.add(cTrim);

  const cRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.55, 1.1, 4),
    createSoftMaterial(0x6c1433, 0.6)
  );
  cRoof.rotation.y = Math.PI / 4;
  cRoof.position.y = 3.35;
  cRoof.castShadow = true;
  casinoBuilding.add(cRoof);

  const cDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.5, 0.14),
    createSoftMaterial(0x2a0f18, 0.5)
  );
  cDoor.position.set(0, 0.98, 1.16);
  casinoBuilding.add(cDoor);

  const cDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 1.66, 0.08),
    createSoftMaterial(0xffd54f, 0.25, 0.5)
  );
  cDoorFrame.position.set(0, 1.0, 1.13);
  casinoBuilding.add(cDoorFrame);

  const casinoBulbs = [];
  for (let i = 0; i < 6; i += 1) {
    const bulbMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe066 : 0xff77c8 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
    bulb.position.set(-1.35 + i * 0.54, 2.68, 1.38);
    casinoBuilding.add(bulb);
    casinoBulbs.push(bulb);
  }

  casinoBuilding.position.set(CASINO_SPOT.x, 0, CASINO_SPOT.z);
  overworldGroup.add(casinoBuilding);

  const casinoRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.22, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd54f,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  casinoRing.rotation.x = -Math.PI / 2;
  casinoRing.position.set(CASINO_SPOT.x, 0.11, CASINO_SPOT.z + 1.0);
  overworldGroup.add(casinoRing);

  const casinoSign = createLabelSprite('🎰 Kasino', '#9e1c47');
  casinoSign.scale.set(3.1, 0.92, 1);
  casinoSign.position.set(CASINO_SPOT.x, 4.35, CASINO_SPOT.z);
  overworldGroup.add(casinoSign);

  // Spillhallen (ny bygning med 3 enkle minispill — rett overfor Kasinoet!)
  const arcadeBuilding = new THREE.Group();
  const aBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.25, 2.8),
    createSoftMaterial(0x28215c, 0.7)
  );
  aBase.position.y = 0.125;
  arcadeBuilding.add(aBase);

  const aBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.35, 2.3),
    createSoftMaterial(0x4338ca, 0.6)
  );
  aBody.position.y = 1.42;
  aBody.castShadow = true;
  aBody.receiveShadow = true;
  arcadeBuilding.add(aBody);

  const aTrim = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.34, 2.65),
    createSoftMaterial(0x38bdf8, 0.25, 0.4)
  );
  aTrim.position.y = 2.68;
  arcadeBuilding.add(aTrim);

  const aRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.55, 1.0, 4),
    createSoftMaterial(0x312e81, 0.55)
  );
  aRoof.rotation.y = Math.PI / 4;
  aRoof.position.y = 3.3;
  aRoof.castShadow = true;
  arcadeBuilding.add(aRoof);

  const aDoorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.36, 1.66, 0.08),
    createSoftMaterial(0x38bdf8, 0.25, 0.5)
  );
  aDoorFrame.position.set(0, 1.0, 1.13);
  arcadeBuilding.add(aDoorFrame);

  const aDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.5, 0.14),
    createSoftMaterial(0x161233, 0.5)
  );
  aDoor.position.set(0, 0.98, 1.16);
  arcadeBuilding.add(aDoor);

  const arcadeBulbs = [];
  for (let i = 0; i < 6; i += 1) {
    const bulbMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0x4ade80 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
    bulb.position.set(-1.35 + i * 0.54, 2.68, 1.38);
    arcadeBuilding.add(bulb);
    arcadeBulbs.push(bulb);
  }

  arcadeBuilding.position.set(ARCADE_SPOT.x, 0, ARCADE_SPOT.z);
  overworldGroup.add(arcadeBuilding);

  const arcadeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.22, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    })
  );
  arcadeRing.rotation.x = -Math.PI / 2;
  arcadeRing.position.set(ARCADE_SPOT.x, 0.11, ARCADE_SPOT.z + 1.0);
  overworldGroup.add(arcadeRing);

  const arcadeSign = createLabelSprite('🎮 Spillhallen', '#4338ca');
  arcadeSign.scale.set(3.25, 0.92, 1);
  arcadeSign.position.set(ARCADE_SPOT.x, 4.35, ARCADE_SPOT.z);
  overworldGroup.add(arcadeSign);

  if (isHiddenBehindBuilding(ARCADE_SPOT.x, ARCADE_SPOT.z)) {
    console.warn(`Spillhallen står gjemt bak et hus (${ARCADE_SPOT.x}, ${ARCADE_SPOT.z})`);
  }

  // Sikkerhetssjekk: advar hvis en NPC eller portal noen gang skulle havne gjemt bak et hus
  for (const npcDef of TOWN_NPCS) {
    if (isHiddenBehindBuilding(npcDef.x, npcDef.z)) {
      console.warn(`NPC "${npcDef.name}" står gjemt bak et hus (${npcDef.x}, ${npcDef.z})`);
    }
  }

  // Fysiske 3D loot-portaler + vannsklie-portalen + kanon-portalen!
  const lootPortals = [];
  for (const pDef of [...LOOT_PORTALS, SLIDE_PORTAL, CANNON_PORTAL, GOKART_PORTAL, ESCAPE_PORTAL, JUNGLE_PORTAL, BOMBER_PORTAL]) {
    if (isHiddenBehindBuilding(pDef.x, pDef.z)) {
      console.warn(`Portal "${pDef.name}" står gjemt bak et hus (${pDef.x}, ${pDef.z})`);
    }
    const root = new THREE.Group();

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.75, 0.22, 16),
      createSoftMaterial(0x88929b, 0.85)
    );
    plinth.position.y = 0.11;
    plinth.receiveShadow = true;
    root.add(plinth);

    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.18, 10, 24),
      createSoftMaterial(0xd9d2c5, 0.45, 0.2)
    );
    frame.position.y = 1.6;
    frame.castShadow = true;
    root.add(frame);

    const swirlMat = new THREE.MeshBasicMaterial({
      color: pDef.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(1.12, 24), swirlMat);
    swirl.position.y = 1.6;
    root.add(swirl);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.07, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 })
    );
    innerRing.position.y = 1.6;
    root.add(innerRing);

    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(1.65, 2.02, 28),
      new THREE.MeshBasicMaterial({
        color: pDef.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.11;
    root.add(groundRing);

    const sign = createLabelSprite(`${pDef.icon} ${pDef.shortName}`, pDef.mapColor);
    sign.scale.set(Math.max(2.9, sign.scale.x * 0.94), 0.82, 1);
    sign.position.y = 3.65;
    root.add(sign);

    root.position.set(pDef.x, 0, pDef.z);
    overworldGroup.add(root);
    lootPortals.push({ def: pDef, root, swirl, innerRing, groundRing });
  }

  // --- Gulløya (tropisk ferjeøy øst for Hovedgaten!) ---
  const createPalmTree = (scale = 1) => {
    const pg = new THREE.Group();
    const trunkMat = createSoftMaterial(0x9c6e3d);
    let tx = 0;
    for (let i = 0; i < 4; i += 1) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 - i * 0.015, 0.2 - i * 0.015, 0.72, 6),
        trunkMat
      );
      seg.position.set(tx, 0.36 + i * 0.65, 0);
      seg.rotation.z = -0.14 - i * 0.05;
      seg.castShadow = true;
      pg.add(seg);
      tx += 0.1 + i * 0.03;
    }
    const crownX = tx + 0.05;
    const crownY = 2.9;
    const leafMat = createSoftMaterial(0x3ca34d);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.85), leafMat);
      leaf.position.set(crownX + Math.sin(a) * 0.72, crownY - 0.15, Math.cos(a) * 0.72);
      leaf.rotation.y = a;
      leaf.rotation.x = 0.42;
      leaf.castShadow = true;
      pg.add(leaf);
    }
    const cocoMat = createSoftMaterial(0x6e4726);
    for (const [cx, cz] of [[-0.14, 0.12], [0.16, 0.08], [0, -0.16]]) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), cocoMat);
      coco.position.set(crownX + cx, crownY - 0.26, cz);
      pg.add(coco);
    }
    pg.scale.setScalar(scale);
    return pg;
  };

  // Grønn tropisk slette midt på Gulløya (organisk buet form!)
  const islandGrass = createOrganicPlate(94.5, 0, 12.8, 8.8, 1.4, 0.08, 0.03, 0x6bc45b, 0.9, 3, 0.12);
  overworldGroup.add(islandGrass);

  // Slynget sandsti fra ferjekaien bort til Skatteøya-portalen
  for (let i = 0; i < 8; i += 1) {
    const px = 80.5 + i * 2.6;
    const pz = 2.0 + Math.sin(i * 0.85) * 0.75;
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(1.75 + (i % 2) * 0.25, 18),
      createSoftMaterial(0xf7e3a6, 0.92)
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.045, pz);
    pad.receiveShadow = true;
    overworldGroup.add(pad);
  }

  // Palmer rundt Gulløya
  for (const [px, pz, ps] of [
    [83.5, -8.5, 1.05],
    [88.0, -9.2, 1.15],
    [96.5, -9.0, 1.2],
    [104.5, -8.0, 1.1],
    [106.5, 6.8, 1.18],
    [99.5, 8.8, 1.05],
    [90.5, 8.6, 1.15],
    [84.0, 7.6, 0.98],
  ]) {
    const palm = createPalmTree(ps);
    palm.position.set(px, 0, pz);
    palm.rotation.y = Math.random() * Math.PI * 2;
    overworldGroup.add(palm);
  }

  // Gyldent sol-totem og tiki-fakler på Gulløya
  const islandSign = createLabelSprite('🌴 Gulløya', '#d97706');
  islandSign.scale.set(3.8, 1.05, 1);
  islandSign.position.set(94.0, 4.9, -4.5);
  overworldGroup.add(islandSign);

  const totemBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.3, 0.6, 8),
    createSoftMaterial(0xc9b48d)
  );
  totemBase.position.set(94.0, 0.3, -4.5);
  overworldGroup.add(totemBase);

  const sunOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffd43b,
      emissive: 0xf59f00,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.5,
      flatShading: true,
    })
  );
  sunOrb.position.set(94.0, 2.0, -4.5);
  overworldGroup.add(sunOrb);

  for (const [tx, tz] of [
    [93.2, 0.2],
    [93.2, 3.8],
    [102.2, 0.2],
    [102.2, 3.8],
  ]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 1.6, 6),
      createSoftMaterial(0x6e4726)
    );
    pole.position.set(tx, 0.8, tz);
    overworldGroup.add(pole);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xffb703 })
    );
    flame.position.set(tx, 1.8, tz);
    overworldGroup.add(flame);
  }

  // --- Ferjekaier (Fastlandet & Gulløya) + animert 3D-ferje! ---
  const createFerryPier = (xCenter, zCenter, signText, signColor) => {
    const pg = new THREE.Group();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.24, 3.2),
      createSoftMaterial(0x8f6239)
    );
    deck.position.set(xCenter, 0.12, zCenter);
    deck.castShadow = true;
    deck.receiveShadow = true;
    pg.add(deck);

    const pMat = createSoftMaterial(0x5c3c22);
    for (const dx of [-2.3, 0, 2.3]) {
      for (const dz of [-1.35, 1.35]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.4, 6), pMat);
        post.position.set(xCenter + dx, -0.1, zCenter + dz);
        pg.add(post);
      }
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.18, 28),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(xCenter + (xCenter < 70 ? -2.0 : 2.0), 0.11, zCenter);
    pg.add(ring);

    const sign = createLabelSprite(signText, signColor);
    sign.scale.set(3.4, 0.9, 1);
    sign.position.set(xCenter, 3.2, zCenter - 1.5);
    pg.add(sign);

    overworldGroup.add(pg);
    return { group: pg, ring };
  };

  const ferryMainland = createFerryPier(65.4, 2.0, '⛴️ Ferje · Gulløya', '#0284c7');
  const ferryIsland = createFerryPier(78.2, 2.0, '⛴️ Ferje · Fastland', '#0284c7');

  // 3D-ferjebåt
  const ferryBoat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.68, 2.7),
    createSoftMaterial(0xf5f5f5)
  );
  hull.position.y = 0.0;
  hull.castShadow = true;
  ferryBoat.add(hull);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(4.66, 0.22, 2.76),
    createSoftMaterial(0x0284c7)
  );
  stripe.position.y = 0.08;
  ferryBoat.add(stripe);

  const boatDeck = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.14, 2.35),
    createSoftMaterial(0xc49562)
  );
  boatDeck.position.y = 0.38;
  ferryBoat.add(boatDeck);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.15, 1.45),
    createSoftMaterial(0xfffbeb)
  );
  cabin.position.set(0, 1.0, -0.78);
  cabin.castShadow = true;
  ferryBoat.add(cabin);

  const cabinRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.18, 1.65),
    createSoftMaterial(0xf59f00)
  );
  cabinRoof.position.set(0, 1.62, -0.78);
  ferryBoat.add(cabinRoof);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6),
    createSoftMaterial(0x6e4726)
  );
  mast.position.set(0, 2.35, -0.78);
  ferryBoat.add(mast);

  const ferryFlag = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.38, 0.06),
    createSoftMaterial(0xef4444)
  );
  ferryFlag.position.set(0.35, 2.85, -0.78);
  ferryBoat.add(ferryFlag);

  const FERRY_DOCK_MAINLAND_X = 67.2;
  const FERRY_DOCK_ISLAND_X = 75.4;
  ferryBoat.position.set(FERRY_DOCK_MAINLAND_X, -0.18, 2.0);
  overworldGroup.add(ferryBoat);

  // Ryddig, åpent Sentrumstorg rundt fontenen (ingen boder som blokkerer Kjøpesenteret eller Byttehandler!)
  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.55, 32),
    new THREE.MeshBasicMaterial({
      color: 0xd6cfc0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(FOUNTAIN_POS.x, 0.05, FOUNTAIN_POS.z);
  overworldGroup.add(plazaRing);

  const fountain = createFountain();
  fountain.position.set(FOUNTAIN_POS.x, 0, FOUNTAIN_POS.z);
  overworldGroup.add(fountain);

  // Byparken med koselig blå dam, benker og trær
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(PARK_POND.radius + 0.38, PARK_POND.radius + 0.45, 0.14, 24),
    createSoftMaterial(0xc6c1b4, 0.9)
  );
  pondRim.position.set(PARK_POND.x, 0.04, PARK_POND.z);
  overworldGroup.add(pondRim);

  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(PARK_POND.radius, PARK_POND.radius, 0.16, 24),
    createSoftMaterial(0x52b6e6, 0.25, 0.12)
  );
  pondWater.position.set(PARK_POND.x, 0.05, PARK_POND.z);
  overworldGroup.add(pondWater);

  // Koselig trebrygge og fiskeplass på vestsiden av parkdammen
  const fishingPier = new THREE.Group();
  const pierDeck = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.18, 2.2),
    createSoftMaterial(0x9a6b3e)
  );
  pierDeck.position.set(48.35, 0.16, PARK_POND.z);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  fishingPier.add(pierDeck);

  const postMat = createSoftMaterial(0x694226);
  for (const [px, pz] of [
    [47.35, PARK_POND.z - 0.92],
    [47.35, PARK_POND.z + 0.92],
    [49.35, PARK_POND.z - 0.92],
    [49.35, PARK_POND.z + 0.92],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.22), postMat);
    post.position.set(px, 0.36, pz);
    post.castShadow = true;
    fishingPier.add(post);
  }
  overworldGroup.add(fishingPier);

  const fishingRing = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 2.05, 28),
    new THREE.MeshBasicMaterial({
      color: 0x7ce4ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  fishingRing.rotation.x = -Math.PI / 2;
  fishingRing.position.set(FISHING_SPOT.x, 0.11, FISHING_SPOT.z);
  overworldGroup.add(fishingRing);

  const fishingSign = createLabelSprite('Fiskeplass', '#1f7ab8');
  fishingSign.scale.set(2.9, 0.85, 1);
  fishingSign.position.set(FISHING_SPOT.x, 2.25, FISHING_SPOT.z - 1.35);
  overworldGroup.add(fishingSign);

  // 3D-dupp og "NAPP!"-skilt ute i dammen (vises når man fisker)
  const bobberGroup = new THREE.Group();
  bobberGroup.position.set(51.4, 0.22, PARK_POND.z);
  bobberGroup.visible = false;

  const bobberTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    createSoftMaterial(0xe03e36, 0.4)
  );
  const bobberBottom = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    createSoftMaterial(0xffffff, 0.4)
  );
  bobberGroup.add(bobberTop, bobberBottom);
  overworldGroup.add(bobberGroup);

  const biteSprite = createLabelSprite('NAPP!', '#e03e36');
  biteSprite.scale.set(2.1, 0.72, 1);
  biteSprite.position.set(51.4, 1.55, PARK_POND.z);
  biteSprite.visible = false;
  overworldGroup.add(biteSprite);

  // Vannringer som brer seg ut rundt duppen ved kast, små napp og bitt
  const pondRippleGeo = new THREE.RingGeometry(0.28, 0.42, 24);
  const pondRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const pondRipple = new THREE.Mesh(pondRippleGeo, pondRippleMat);
  pondRipple.rotation.x = -Math.PI / 2;
  pondRipple.position.set(51.4, 0.14, PARK_POND.z);
  overworldGroup.add(pondRipple);
  let pondRippleTimer = 0;

  // Fiskesnøre mellom spilleren og duppen når snøret er ute
  const fishingLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.2, 0),
    new THREE.Vector3(51.4, 0.25, PARK_POND.z),
  ]);
  const fishingLineMat = new THREE.LineBasicMaterial({ color: 0xf8fbff, transparent: true, opacity: 0.85 });
  const fishingLine = new THREE.Line(fishingLineGeo, fishingLineMat);
  fishingLine.visible = false;
  overworldGroup.add(fishingLine);

  // 3D-fisk som spretter høyt opp av dammen når du trekker opp fangst!
  const caughtFishGroup = new THREE.Group();
  const fishBodyMat = createSoftMaterial(0x4ea8de, 0.25, 0.2);
  const fishBody = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), fishBodyMat);
  fishBody.scale.set(1.55, 0.82, 0.56);
  const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 5), fishBodyMat);
  fishTail.rotation.z = -Math.PI / 2;
  fishTail.position.set(-0.78, 0, 0);
  const fishFinTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), fishBodyMat);
  fishFinTop.position.set(0.05, 0.42, 0);
  const fishEyeMat = new THREE.MeshBasicMaterial({ color: 0x11161b });
  const fishEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), fishEyeMat);
  fishEyeL.position.set(0.48, 0.12, 0.2);
  const fishEyeR = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), fishEyeMat);
  fishEyeR.position.set(0.48, 0.12, -0.2);
  caughtFishGroup.add(fishBody, fishTail, fishFinTop, fishEyeL, fishEyeR);
  caughtFishGroup.visible = false;
  overworldGroup.add(caughtFishGroup);

  let caughtFishAnim = 0;
  let caughtFishDuration = 1.45;
  let bobberNibbleTimer = 0;

  function triggerFishingRipple(isBig = false) {
    pondRippleTimer = isBig ? 1.0 : 0.72;
    bobberNibbleTimer = isBig ? 0.5 : 0.32;
    spawnBurst(51.4, 0.35, PARK_POND.z, 0x9be7ff, isBig ? 14 : 6);
  }

  function showCaughtFish(colorHex = 0x4ea8de, isJackpot = false) {
    fishBodyMat.color.setHex(isJackpot ? 0xffd54f : colorHex);
    caughtFishGroup.visible = true;
    caughtFishGroup.position.set(51.4, 0.4, PARK_POND.z);
    caughtFishAnim = caughtFishDuration;
    triggerFishingRipple(true);
    spawnBurst(51.4, 0.85, PARK_POND.z, isJackpot ? 0xffd54f : colorHex, isJackpot ? 24 : 14);
    if (isJackpot) {
      spawnBurst(51.4, 1.8, PARK_POND.z, 0xff5ee5, 16);
      spawnBurst(51.4, 2.2, PARK_POND.z, 0x4ade80, 14);
    }
  }

  let fishingVisualMode = 'idle';
  function setFishingVisual(mode = 'idle') {
    fishingVisualMode = mode;
    bobberGroup.visible = mode !== 'idle';
    biteSprite.visible = mode === 'bite';
    fishingLine.visible = mode !== 'idle';
    if (mode === 'waiting') {
      triggerFishingRipple(false);
    } else if (mode === 'bite') {
      triggerFishingRipple(true);
    }
  }

  // Tydelige skilt for bydeler
  for (const signDef of TOWN_SIGNS) {
    const s = createLabelSprite(signDef.text, signDef.color);
    s.scale.set(3.4, 0.95, 1);
    s.position.set(signDef.x, signDef.y, signDef.z);
    overworldGroup.add(s);
  }

  // Benker symmetrisk på sørsiden av Sentrumstorget og rundt parkdammen
  for (const [bx, bz, rot] of [
    [24.2, 6.2, Math.PI / 6],
    [32.8, 6.2, -Math.PI / 6],
    [47.8, 5.6, Math.PI / 3],
    [56.2, 5.6, -Math.PI / 3],
    [47.8, 10.2, Math.PI / 1.5],
    [56.2, 10.2, -Math.PI / 1.5],
  ]) {
    const bench = createBench(rot);
    bench.position.set(bx, 0, bz);
    overworldGroup.add(bench);
  }

  // Parktrær rundt byen og i Byparken
  for (const [tx, tz, s] of [
    [47.2, 4.4, 1.05],
    [56.8, 4.4, 1.1],
    [47.2, 11.4, 1.0],
    [56.8, 11.4, 1.05],
    [16.8, -19.2, 1.0],
    [40.8, -19.2, 1.05],
    [47.2, -19.2, 0.95],
    [59.8, -19.2, 1.0],
    [40.8, 21.0, 1.0],
    [56.8, 21.0, 1.05],
  ]) {
    const tree = createPineTree(s, 0x4b944f);
    tree.position.set(tx, 0, tz);
    overworldGroup.add(tree);
  }

  // Lyktestolper langs de tydelige gatene og torget
  for (const [x, z] of [
    [22.6, -2.5],
    [34.4, -2.5],
    [22.6, 6.8],
    [34.4, 6.8],
    [16.2, 0.1],
    [16.2, 4.0],
    [42.8, 0.1],
    [42.8, 4.0],
    [57.8, 0.1],
    [57.8, 4.0],
    [26.2, -12.4],
    [30.8, -12.4],
    [16.2, -12.4],
    [42.8, -12.4],
    [16.2, 15.2],
    [42.8, 15.2],
    [57.8, 15.2],
  ]) {
    const lamp = createLampPost();
    lamp.position.set(x, 0, z);
    overworldGroup.add(lamp);
  }

  // --- Krystallskogen (vest) ---
  const brook = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.08, 21),
    createSoftMaterial(0x52b6e6, 0.25, 0.1)
  );
  brook.position.set(-13.5, 0.01, 0.5);
  overworldGroup.add(brook);

  // Liten trebro over bekken ved hovedgaten
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.22, 3.1),
    createSoftMaterial(0x9a6b3e)
  );
  bridgeDeck.position.set(-13.5, 0.16, 2.0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  overworldGroup.add(bridgeDeck);

  for (const z of [0.55, 3.45]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.16, 0.16),
      createSoftMaterial(0x734b28)
    );
    rail.position.set(-13.5, 0.8, z);
    rail.castShadow = true;
    overworldGroup.add(rail);
  }

  for (const [x, z, s] of [
    [-16.8, -6.5, 1.25],
    [-23.8, -5.0, 1.35],
    [-17.2, -2.5, 1.0],
    [-24.2, -0.5, 1.15],
    [-16.5, 7.6, 1.2],
    [-23.2, 6.8, 1.3],
    [-20.5, 8.2, 1.05],
  ]) {
    const tree = createPineTree(s, 0x2f6b4b);
    tree.position.set(x, 0, z);
    overworldGroup.add(tree);
  }

  for (const [x, z, s, c] of [
    [-20.5, -7.2, 1.2, 0x55d8ff],
    [-24.8, 3.8, 1.0, 0xbe8aff],
    [-18.0, 5.2, 0.85, 0x55d8ff],
    [-22.8, -2.2, 0.9, 0x72f2c8],
  ]) {
    const cluster = createCrystalCluster(s, c);
    cluster.position.set(x, 0, z);
    overworldGroup.add(cluster);
  }

  for (const [x, z, s] of [
    [-16.0, 4.4, 0.9],
    [-19.2, -1.8, 1.1],
    [-22.0, 4.5, 0.95],
  ]) {
    const shroom = createMushroom(s);
    shroom.position.set(x, 0, z);
    overworldGroup.add(shroom);
  }

  for (const [x, z, s] of [
    [-11.4, -5.5, 0.8],
    [11.4, -7.6, 0.8],
    [25.2, 0.8, 0.9],
    [-25.2, -8.2, 1.0],
  ]) {
    const rock = createDecorRock(s);
    rock.position.set(x, 0, z);
    overworldGroup.add(rock);
  }

  // Skyer over hele dalen
  const clouds = [];
  for (const [x, y, z, s] of [
    [-20, 12, -18, 1.4],
    [-2, 11, -22, 1.5],
    [16, 12.5, -24, 1.6],
    [32, 11.5, -20, 1.5],
    [44, 13, -22, 1.3],
  ]) {
    const c = createCloud(s);
    c.position.set(x, y, z);
    overworldGroup.add(c);
    clouds.push(c);
  }

  // Personer i byen (NPC-er med leveringsoppdrag)
  const npcs = TOWN_NPCS.map((npcDef) => {
    const npc = createNpcMesh(npcDef);
    overworldGroup.add(npc.root);
    return npc;
  });

  function setNpcStatuses(statusMap = {}) {
    for (const npc of npcs) {
      const status = statusMap[npc.def.id] || 'available';
      npc.markerAvailable.visible = status === 'available';
      npc.markerReady.visible = status === 'ready';
    }
  }

  function findNearestNpc(x, z, maxDist = 3.0) {
    let best = null;
    let bestDist = maxDist;
    for (const npc of npcs) {
      const d = Math.hypot(x - npc.def.x, z - npc.def.z);
      if (d <= bestDist) {
        bestDist = d;
        best = npc.def;
      }
    }
    return best;
  }

  // Porter mellom områdene
  const gates = GATES.map((gateDef) => {
    const gate = createGateStructure(gateDef);
    overworldGroup.add(gate.group);
    return gate;
  });

  // --- Tydelig tomtegrense rundt spillerens eiendom ---
  const propW = PLAYER_PROPERTY.maxX - PLAYER_PROPERTY.minX;
  const propD = PLAYER_PROPERTY.maxZ - PLAYER_PROPERTY.minZ;
  const propCX = (PLAYER_PROPERTY.minX + PLAYER_PROPERTY.maxX) / 2;
  const propCZ = (PLAYER_PROPERTY.minZ + PLAYER_PROPERTY.maxZ) / 2;

  const propGround = new THREE.Mesh(
    new THREE.BoxGeometry(propW, 0.024, propD),
    createSoftMaterial(0x88cc68, 0.92)
  );
  propGround.position.set(propCX, 0.012, propCZ);
  propGround.receiveShadow = true;
  overworldGroup.add(propGround);

  const propBorderMat = new THREE.MeshBasicMaterial({
    color: 0xf7e7a8,
    transparent: true,
    opacity: 0.78,
  });

  // Små kantstriper langs den nye store tomtegrensen (med åpning ved gangstien foran)
  const frontSegW = (propW - 2.6) / 2;
  const borderBars = [
    [propCX, PLAYER_PROPERTY.minZ, propW, 0.18],
    [PLAYER_PROPERTY.minX, propCZ, 0.18, propD],
    [PLAYER_PROPERTY.maxX, propCZ, 0.18, propD],
    [PLAYER_PROPERTY.minX + frontSegW / 2, PLAYER_PROPERTY.maxZ, frontSegW, 0.18],
    [PLAYER_PROPERTY.maxX - frontSegW / 2, PLAYER_PROPERTY.maxZ, frontSegW, 0.18],
  ];
  for (const [bx, bz, bw, bd] of borderBars) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, bd), propBorderMat);
    strip.position.set(bx, 0.055, bz);
    overworldGroup.add(strip);
  }

  // Hjørnestolper rundt eiendommen
  const cornerPostMat = createSoftMaterial(0x9a6a3f);
  for (const cx of [PLAYER_PROPERTY.minX, PLAYER_PROPERTY.maxX]) {
    for (const cz of [PLAYER_PROPERTY.minZ, PLAYER_PROPERTY.maxZ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), cornerPostMat);
      post.position.set(cx, 0.47, cz);
      post.castShadow = true;
      overworldGroup.add(post);
    }
  }

  let propSign = createLabelSprite('Din eiendom', '#2f7d4d');
  propSign.scale.set(3.2, 0.88, 1);
  propSign.position.set(-4.0, 1.55, PLAYER_PROPERTY.maxZ + 0.15);
  overworldGroup.add(propSign);

  function setPlotLabel(text, bgColor = '#2f7d4d') {
    overworldGroup.remove(propSign);
    propSign = createLabelSprite(text, bgColor);
    propSign.scale.set(3.4, 0.9, 1);
    propSign.position.set(-4.0, 1.55, PLAYER_PROPERTY.maxZ + 0.15);
    overworldGroup.add(propSign);
  }

  function teleportPlayer(x, z) {
    player.root.position.set(x, 0, z);
    player.root.rotation.y = Math.PI;
    if (activePet) {
      activePet.root.position.set(x - 1.4, 0, z + 1.0);
    }
    spawnBurst(x, 1.0, z, 0xffd54f, 12);
  }

  // Hytte-holder + pynt på spillerens egen tomt (alle gjenstander kan flyttes fritt!)
  const propertyDecorGroup = new THREE.Group();
  overworldGroup.add(propertyDecorGroup);

  const moveTargetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.18, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  moveTargetRing.rotation.x = -Math.PI / 2;
  moveTargetRing.position.y = 0.14;
  moveTargetRing.visible = false;
  overworldGroup.add(moveTargetRing);

  function clampToProperty(x, z) {
    return {
      x: Math.max(PLAYER_PROPERTY.minX + 1.2, Math.min(PLAYER_PROPERTY.maxX - 1.2, Number(x) || 0)),
      z: Math.max(PLAYER_PROPERTY.minZ + 1.2, Math.min(PLAYER_PROPERTY.maxZ - 0.8, Number(z) || -3.0)),
    };
  }

  function getDecorPos(id, decorPositions) {
    const custom = decorPositions && decorPositions[id];
    if (custom && Number.isFinite(Number(custom.x)) && Number.isFinite(Number(custom.z))) {
      return clampToProperty(custom.x, custom.z);
    }
    const def = DEFAULT_DECOR_POSITIONS[id] || { x: -4.0, z: -3.0 };
    return clampToProperty(def.x, def.z);
  }

  function setDecorMoveTarget(pos = null) {
    if (!pos) {
      moveTargetRing.visible = false;
      return;
    }
    const c = clampToProperty(pos.x, pos.z);
    moveTargetRing.position.set(c.x, 0.14, c.z);
    moveTargetRing.visible = true;
  }

  function pickPropertyPoint(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    if (
      hit.x < PLAYER_PROPERTY.minX - 0.6 ||
      hit.x > PLAYER_PROPERTY.maxX + 0.6 ||
      hit.z < PLAYER_PROPERTY.minZ - 0.6 ||
      hit.z > PLAYER_PROPERTY.maxZ + 0.6
    ) {
      return null;
    }
    return clampToProperty(hit.x, hit.z);
  }

  function setPropertyDecor(decorIds = [], decorPositions = {}) {
    while (propertyDecorGroup.children.length > 0) {
      propertyDecorGroup.remove(propertyDecorGroup.children[0]);
    }
    const active = new Set(decorIds);

    if (active.has('flowers')) {
      const pos = getDecorPos('flowers', decorPositions);
      const bed = createRealisticFlowerBed();
      bed.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(bed);
    }

    if (active.has('bench')) {
      const pos = getDecorPos('bench', decorPositions);
      const bench = createBench(Math.PI / 2);
      bench.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(bench);
    }

    if (active.has('lantern')) {
      const pos = getDecorPos('lantern', decorPositions);
      const lamp = createLampPost();
      lamp.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(lamp);
    }

    if (active.has('apple_tree')) {
      const pos = getDecorPos('apple_tree', decorPositions);
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.26, 1.6, 7),
        createSoftMaterial(0x7c5333)
      );
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.15, 0),
        createSoftMaterial(0x4f9e48)
      );
      crown.position.y = 2.25;
      crown.castShadow = true;
      tree.add(trunk, crown);

      const appleMat = createSoftMaterial(0xe03e36);
      for (const [ax, ay, az] of [
        [0.6, 2.2, 0.6],
        [-0.5, 2.4, 0.55],
        [0.2, 1.9, 0.85],
      ]) {
        const apple = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), appleMat);
        apple.position.set(ax, ay, az);
        tree.add(apple);
      }

      tree.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(tree);
    }

    if (active.has('lt_viking_torch')) {
      const pos = getDecorPos('lt_viking_torch', decorPositions);
      const torchGroup = new THREE.Group();
      for (const tx of [-0.95, 0.95]) {
        const torch = new THREE.Group();
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.12, 1.5, 6),
          createSoftMaterial(0x5c3c24)
        );
        post.position.y = 0.75;
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.14, 0.2, 7),
          createSoftMaterial(0x3b4048)
        );
        bowl.position.y = 1.52;
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.48, 6),
          new THREE.MeshBasicMaterial({ color: 0xffa63b })
        );
        flame.position.y = 1.84;
        torch.add(post, bowl, flame);
        torch.position.set(tx, 0, 0);
        torchGroup.add(torch);
      }
      torchGroup.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(torchGroup);
    }

    if (active.has('lt_fountain')) {
      const pos = getDecorPos('lt_fountain', decorPositions);
      const miniF = createFountain();
      miniF.scale.setScalar(0.8);
      miniF.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(miniF);
    }

    if (active.has('lt_gazebo')) {
      const pos = getDecorPos('lt_gazebo', decorPositions);
      const gazebo = new THREE.Group();
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 1.5, 0.18, 6),
        createSoftMaterial(0xd9d2c5)
      );
      floor.position.y = 0.09;
      gazebo.add(floor);

      const postMat = createSoftMaterial(0xf5f1e6);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), postMat);
        post.position.set(Math.cos(a) * 1.15, 0.9, Math.sin(a) * 1.15);
        gazebo.add(post);
      }

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.65, 0.95, 6),
        createSoftMaterial(0xc8553d)
      );
      roof.position.y = 2.1;
      roof.castShadow = true;
      gazebo.add(roof);

      gazebo.position.set(pos.x, 0, pos.z);
      propertyDecorGroup.add(gazebo);
    }
  }

  const cabinAnchor = new THREE.Group();
  cabinAnchor.position.set(0, 0, -4.6);
  overworldGroup.add(cabinAnchor);

  // --- Minigame-verden 1: Hogstskogen (varm gyllen skog) ---
  const forestGround = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 11.4, 1.2, 28),
    createSoftMaterial(0x6da64a)
  );
  forestGround.position.y = -0.6;
  forestGround.receiveShadow = true;
  forestRealmProps.add(forestGround);

  const forestDirt = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 6.8, 0.05, 24),
    createSoftMaterial(0xb99665, 0.95)
  );
  forestDirt.position.y = 0.025;
  forestDirt.receiveShadow = true;
  forestRealmProps.add(forestDirt);

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const r = 8.9 + (i % 2) * 0.6;
    const tint = i % 3 === 0 ? 0xd98a2b : i % 3 === 1 ? 0x3f7d43 : 0xc4603b;
    const tree = createPineTree(1.0 + (i % 3) * 0.16, tint);
    tree.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    forestRealmProps.add(tree);
  }

  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    const shroom = createMushroom(1.0);
    shroom.position.set(Math.cos(angle) * 7.4, 0, Math.sin(angle) * 7.4);
    forestRealmProps.add(shroom);
  }

  const forestSign = createLabelSprite('Hogstskogen', '#b86b21');
  forestSign.position.set(0, 3.0, -7.8);
  forestRealmProps.add(forestSign);

  // --- Minigame-verden 2: Gruvedalen (kjølig fjell- og krystalldal) ---
  const quarryGround = new THREE.Mesh(
    new THREE.CylinderGeometry(10.5, 11.6, 1.2, 24),
    createSoftMaterial(0x6d7782, 0.92)
  );
  quarryGround.position.y = -0.6;
  quarryGround.receiveShadow = true;
  quarryRealmProps.add(quarryGround);

  const quarryInner = new THREE.Mesh(
    new THREE.CylinderGeometry(6.6, 6.6, 0.05, 20),
    createSoftMaterial(0x88919c, 0.94)
  );
  quarryInner.position.y = 0.025;
  quarryInner.receiveShadow = true;
  quarryRealmProps.add(quarryInner);

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const r = 9.0 + (i % 2) * 0.5;
    const rock = createDecorRock(1.7 + (i % 3) * 0.4);
    rock.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    quarryRealmProps.add(rock);
  }

  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.25;
    const color = i % 2 === 0 ? 0x55d8ff : 0xc084fc;
    const crystal = createCrystalCluster(1.05, color);
    crystal.position.set(Math.cos(angle) * 7.8, 0, Math.sin(angle) * 7.8);
    quarryRealmProps.add(crystal);
  }

  const quarrySign = createLabelSprite('Gruvedalen', '#3b638f');
  quarrySign.position.set(0, 3.0, -7.8);
  quarryRealmProps.add(quarrySign);

  let cabinMesh = buildCabinMesh(1);
  cabinAnchor.add(cabinMesh);
  let currentCabinLevel = 1;
  let cabinBounce = 0;

  // Spillerkarakter
  const player = createPlayerCharacter();
  player.root.position.set(0, 0, 2.2);
  scene.add(player.root);

  // Kallenavn over egen karakter (vises automatisk når du er nær andre spillere!)
  let localNameText = 'Gjest';
  let localNameSprite = createLabelSprite(localNameText, '#2f7d4d');
  localNameSprite.scale.set(2.3, 0.62, 1);
  localNameSprite.position.set(0, 2.38, 0);
  localNameSprite.visible = false;
  player.root.add(localNameSprite);

  function setLocalDisplayName(name) {
    const clean = String(name || 'Gjest').trim().slice(0, 16) || 'Gjest';
    if (clean === localNameText) return;
    localNameText = clean;
    player.root.remove(localNameSprite);
    localNameSprite = createLabelSprite(localNameText, '#2f7d4d');
    localNameSprite.scale.set(2.3, 0.62, 1);
    localNameSprite.position.set(0, 2.38, 0);
    localNameSprite.visible = false;
    player.root.add(localNameSprite);
  }

  // Chatboble over hodet på spilleren
  let activeChatBubble = null;
  let chatBubbleTimer = 0;

  function clearChatBubble() {
    if (!activeChatBubble) return;
    player.root.remove(activeChatBubble.sprite);
    activeChatBubble.texture.dispose();
    activeChatBubble.material.dispose();
    activeChatBubble = null;
    chatBubbleTimer = 0;
  }

  function showChatBubble(text, durationSeconds = 6) {
    clearChatBubble();
    const trimmed = String(text || '').trim();
    if (!trimmed) return;

    const bubble = createChatBubbleSprite(trimmed);
    bubble.sprite.position.set(0, 2.95, 0);
    player.root.add(bubble.sprite);
    activeChatBubble = bubble;
    chatBubbleTimer = durationSeconds;
  }

  function setPlayerAppearance(appearance) {
    player.setAppearance(appearance);
  }

  let speedMultiplier = 1.0;
  let horseNameSprite = null;
  function setPlayerEquipped(equipped = {}, mult = 1.0, horseName = '') {
    speedMultiplier = mult || 1.0;
    player.setEquipped(equipped);
    if (horseNameSprite) {
      player.root.remove(horseNameSprite);
      horseNameSprite = null;
    }
    if (equipped.feet === 'horse' && horseName) {
      horseNameSprite = createLabelSprite(`🐴 ${horseName}`, '#92400e');
      horseNameSprite.scale.set(2.1, 0.56, 1);
      horseNameSprite.position.set(0, 3.35, 0);
      player.root.add(horseNameSprite);
    }
  }

  // Kjæledyr (Katt nivå 10 / Hund nivå 20) som følger etter deg i byen – med eget navn!
  let activePet = null;
  function setActivePet(petId = 'none', petName = '') {
    if (activePet) {
      scene.remove(activePet.root);
      activePet = null;
    }
    const created = createPetMesh(petId);
    if (created) {
      if (petName) {
        const tag = createLabelSprite(petName, '#0f766e');
        tag.scale.set(1.75, 0.48, 1);
        tag.position.set(0, 1.38, 0);
        created.root.add(tag);
      }
      created.root.position.set(player.root.position.x - 1.4, 0, player.root.position.z + 1.0);
      scene.add(created.root);
      activePet = created;
    }
  }

  // Stor, tydelig 3D-veiviserpil rundt spilleren + hoppende pil over riktig portal/NPC!
  let questTarget = null;
  const questArrowGroup = new THREE.Group();
  const questArrowMat = new THREE.MeshBasicMaterial({ color: 0xff5ee5 });
  const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.72), questArrowMat);
  arrowShaft.position.set(0, 0, -0.2);
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.65, 4), questArrowMat);
  arrowHead.rotation.x = Math.PI / 2;
  arrowHead.position.set(0, 0, 0.46);
  questArrowGroup.add(arrowShaft, arrowHead);
  questArrowGroup.visible = false;
  overworldGroup.add(questArrowGroup);

  const questBeaconGroup = new THREE.Group();
  const questBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff5ee5 });
  const beaconCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.82, 4), questBeaconMat);
  beaconCone.rotation.x = Math.PI;
  const beaconStem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.65, 6), questBeaconMat);
  beaconStem.position.y = 0.65;
  questBeaconGroup.add(beaconCone, beaconStem);
  questBeaconGroup.visible = false;
  overworldGroup.add(questBeaconGroup);

  function setQuestTarget(target) {
    if (!target || typeof target.x !== 'number' || typeof target.z !== 'number') {
      questTarget = null;
      questArrowGroup.visible = false;
      questBeaconGroup.visible = false;
      return;
    }
    questTarget = target;
    const c = target.color ?? 0xff5ee5;
    questArrowMat.color.setHex(c);
    questBeaconMat.color.setHex(c);
  }

  // Andre spillere i offentlige områder (multiplayer)
  const remoteAvatars = new Map();

  function removeRemoteAvatar(playerId) {
    const entry = remoteAvatars.get(playerId);
    if (!entry) return;
    if (entry.chatBubble) {
      entry.avatar.root.remove(entry.chatBubble.sprite);
      entry.chatBubble.texture.dispose();
      entry.chatBubble.material.dispose();
    }
    overworldGroup.remove(entry.avatar.root);
    remoteAvatars.delete(playerId);
  }

  function syncRemotePlayers(list = [], localPlotHostId = null) {
    const visibleIds = new Set();
    for (const p of list) {
      if (!p || !p.playerId) continue;
      if (p.inMinigame) continue;
      // Spillere på en privat tomt vises BARE for verten og andre som besøker samme tomt!
      const samePlot = Boolean(p.plotHostId && localPlotHostId && p.plotHostId === localPlotHostId);
      if (p.isOnProperty && !samePlot) continue;
      visibleIds.add(p.playerId);

      const a = p.appearance || {};
      const e = p.equipped || {};
      const appKey = p.appearanceKey || `${a.skinTone || ''}|${a.gender || ''}|${a.outfit || ''}|${a.clothingColor || ''}|${a.hat || ''}|${a.hatColor || ''}|${e.feet || ''}|${e.face || ''}|${e.neck || ''}`;
      const labelText = String(p.displayName || 'Spiller').slice(0, 16);
      let entry = remoteAvatars.get(p.playerId);

      if (!entry) {
        const avatar = createPlayerCharacter(normalizeAppearance(p.appearance));
        if (p.equipped) avatar.setEquipped(p.equipped);
        // Skru av dyre skygger på eksterne spillere for jevn ytelse med mange inne!
        avatar.root.traverse((obj) => {
          if (obj.isMesh) obj.castShadow = false;
        });
        avatar.root.position.set(p.x ?? 0, 0, p.z ?? 2.2);
        avatar.root.rotation.y = p.rotY ?? 0;

        const nameSprite = createLabelSprite(labelText, samePlot ? '#0f766e' : '#0e7490');
        nameSprite.scale.set(2.3, 0.62, 1);
        nameSprite.position.set(0, 2.38, 0);
        nameSprite.visible = samePlot;
        avatar.root.add(nameSprite);

        overworldGroup.add(avatar.root);
        entry = {
          avatar,
          nameSprite,
          labelText,
          appKey,
          onSamePlot: samePlot,
          targetX: p.x ?? 0,
          targetZ: p.z ?? 2.2,
          targetRotY: p.rotY ?? 0,
          chatBubble: null,
          chatTimer: 0,
        };
        remoteAvatars.set(p.playerId, entry);
      } else {
        entry.onSamePlot = samePlot;
        if (samePlot) entry.nameSprite.visible = true;
        entry.targetX = p.x ?? entry.targetX;
        entry.targetZ = p.z ?? entry.targetZ;
        entry.targetRotY = p.rotY ?? entry.targetRotY;
        if (entry.appKey !== appKey) {
          entry.appKey = appKey;
          entry.avatar.setAppearance(normalizeAppearance(p.appearance));
          entry.avatar.setEquipped(p.equipped || {});
          entry.avatar.root.traverse((obj) => {
            if (obj.isMesh) obj.castShadow = false;
          });
        }
        if (entry.labelText !== labelText) {
          entry.labelText = labelText;
          entry.avatar.root.remove(entry.nameSprite);
          entry.nameSprite = createLabelSprite(labelText, '#0e7490');
          entry.nameSprite.scale.set(2.3, 0.62, 1);
          entry.nameSprite.position.set(0, 2.38, 0);
          entry.avatar.root.add(entry.nameSprite);
        }
      }
    }

    for (const id of Array.from(remoteAvatars.keys())) {
      if (!visibleIds.has(id)) {
        removeRemoteAvatar(id);
      }
    }
  }

  function showRemoteChatBubble(playerId, text, durationSeconds = 6) {
    const entry = remoteAvatars.get(playerId);
    if (!entry) return;
    const trimmed = String(text || '').trim();
    if (!trimmed) return;
    if (entry.chatBubble) {
      entry.avatar.root.remove(entry.chatBubble.sprite);
      entry.chatBubble.texture.dispose();
      entry.chatBubble.material.dispose();
      entry.chatBubble = null;
    }
    const bubble = createChatBubbleSprite(trimmed);
    bubble.sprite.position.set(0, 3.08, 0);
    entry.avatar.root.add(bubble.sprite);
    entry.chatBubble = bubble;
    entry.chatTimer = durationSeconds;
  }

  // Samlebare ressurser, overraskelseskister og partikler
  const collectibles = [];
  const surprises = [];
  const particles = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const clock = new THREE.Clock();

  let moveInputX = 0;
  let moveInputZ = 0;
  let activeRealm = null; // null = hovedverdenen, 'forest' = Hogstskogen, 'quarry' = Gruvedalen
  let savedOverworldPos = { x: 0, z: 2.2 };
  let islandUnlocked = false;
  let onIsland = false;
  let ferryTrip = null; // { direction: 'toIsland'|'toMainland', progress: 0..1, duration: 3.6, onArrive }

  function setIslandUnlocked(unlocked) {
    islandUnlocked = Boolean(unlocked);
  }

  function startFerryTrip(direction = 'toIsland', onArrive = null) {
    if (ferryTrip || activeRealm) return;
    const startX = direction === 'toIsland' ? FERRY_DOCK_MAINLAND_X : FERRY_DOCK_ISLAND_X;
    const endX = direction === 'toIsland' ? FERRY_DOCK_ISLAND_X : FERRY_DOCK_MAINLAND_X;
    moveInputX = 0;
    moveInputZ = 0;
    ferryTrip = {
      direction,
      startX,
      endX,
      elapsed: 0,
      duration: 3.6,
      onArrive,
    };
    const playerOffsetX = direction === 'toIsland' ? 1.15 : -1.15;
    ferryBoat.position.x = startX;
    player.root.visible = true;
    player.bodyGroup.visible = true;
    player.root.position.set(startX + playerOffsetX, ferryBoat.position.y + 0.48, 2.62);
    player.root.rotation.y = direction === 'toIsland' ? Math.PI / 2 : -Math.PI / 2;
    if (activePet) {
      activePet.root.position.set(startX - playerOffsetX * 0.9, ferryBoat.position.y + 0.48, 2.62);
      activePet.root.rotation.y = player.root.rotation.y;
    }
    spawnBurst(startX, 0.5, 2.0, 0x9be7ff, 12);
  }

  function applySkyTheme(realm) {
    if (realm === 'forest') {
      scene.background = new THREE.Color(0xf7d9b0);
      scene.fog = new THREE.Fog(0xf0d5b4, 20, 48);
      hemiLight.color.setHex(0xfff1d6);
      hemiLight.groundColor.setHex(0x708c46);
      sunLight.color.setHex(0xffdca3);
      sunLight.intensity = 1.35;
      return;
    }

    if (realm === 'quarry') {
      scene.background = new THREE.Color(0x3f5473);
      scene.fog = new THREE.Fog(0x4a6080, 18, 46);
      hemiLight.color.setHex(0xa8c8f5);
      hemiLight.groundColor.setHex(0x47515e);
      sunLight.color.setHex(0xd6e8ff);
      sunLight.intensity = 1.15;
      return;
    }

    // Vanlig solrik hovedverden
    scene.background = new THREE.Color(0xbfe6fb);
    scene.fog = new THREE.Fog(0xd8f0fc, 28, 72);
    hemiLight.color.setHex(0xeef8ff);
    hemiLight.groundColor.setHex(0x6ba152);
    sunLight.color.setHex(0xfff1d4);
    sunLight.intensity = 1.45;
  }

  function enterMinigameWorld(realm = 'forest') {
    if (!activeRealm) {
      savedOverworldPos = {
        x: player.root.position.x,
        z: player.root.position.z,
      };
    }

    activeRealm = realm;
    overworldGroup.visible = false;
    minigameGroup.visible = true;
    forestRealmProps.visible = realm === 'forest';
    quarryRealmProps.visible = realm === 'quarry';
    for (const chest of surprises) {
      chest.root.visible = false;
    }

    applySkyTheme(realm);
    player.root.position.set(0, 0, 1.5);
    player.root.rotation.y = 0;
    spawnBurst(0, 1.0, 1.5, realm === 'forest' ? 0xf7d060 : 0x55d8ff, 14);
  }

  function exitMinigameWorld() {
    activeRealm = null;
    clearResources();
    minigameGroup.visible = false;
    overworldGroup.visible = true;
    for (const chest of surprises) {
      chest.root.visible = true;
    }

    applySkyTheme(null);
    player.root.position.set(savedOverworldPos.x, 0, savedOverworldPos.z);
    spawnBurst(savedOverworldPos.x, 1.0, savedOverworldPos.z, 0xffffff, 12);
  }

  function spawnBurst(x, y, z, color, count = 8) {
    const mat = getSharedBasicMat(color);

    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(SHARED_PARTICLE_GEO, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 2.8;
      particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 3.0 + Math.random() * 3.0,
        vz: Math.sin(angle) * speed,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  function updateGates(level, celebrate = false) {
    for (const gate of gates) {
      const shouldUnlock = level >= gate.config.requiredCabinLevel;
      if (shouldUnlock && !gate.unlocked && celebrate) {
        spawnBurst(gate.config.x, 1.5, gate.config.z, 0xf2b705, 14);
      }
      gate.unlocked = shouldUnlock;
      gate.sign.visible = !shouldUnlock;
    }
  }

  function setCabinLevel(level, celebrate = false) {
    currentCabinLevel = level;
    cabinAnchor.remove(cabinMesh);
    cabinMesh = buildCabinMesh(level);
    cabinAnchor.add(cabinMesh);
    updateGates(level, celebrate);

    if (celebrate) {
      cabinBounce = 1.0;
      spawnBurst(0, 2.0, -4.2, 0xf2b705, 16);
    }
  }

  function pickSpawnPosition() {
    if (activeRealm) {
      for (let attempt = 0; attempt < 25; attempt += 1) {
        const angle = Math.random() * Math.PI * 2;
        const r = 1.8 + Math.random() * 5.2;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        const tooCloseToOther = collectibles.some(
          (item) => Math.hypot(x - item.root.position.x, z - item.root.position.z) < 2.2
        );
        if (!tooCloseToOther) return { x, z };
      }
      return { x: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 5 };
    }

    const openZones = ZONES.filter((z) => isZoneUnlocked(z.id, currentCabinLevel));

    for (let attempt = 0; attempt < 30; attempt += 1) {
      const zone = openZones[Math.floor(Math.random() * openZones.length)];
      const x = zone.bounds.minX + 1.8 + Math.random() * (zone.bounds.maxX - zone.bounds.minX - 3.6);
      const z = zone.bounds.minZ + 2.5 + Math.random() * (zone.bounds.maxZ - zone.bounds.minZ - 5.0);

      const tooCloseToCabin = Math.hypot(x, z + 4.6) < 3.6;
      const tooCloseToFountain = Math.hypot(x - 18.5, z - 2.0) < 2.6;
      const inBrook = Math.abs(x + 13.5) < 1.8 && Math.abs(z - 2.0) > 1.3;
      const inVillageHouse =
        zone.id === 'village' && (z < -3.2 || z > 5.0) && (x < 16.5 || x > 20.5);
      const tooCloseToOther = collectibles.some(
        (item) => Math.hypot(x - item.root.position.x, z - item.root.position.z) < 2.2
      );

      if (!tooCloseToCabin && !tooCloseToFountain && !inBrook && !inVillageHouse && !tooCloseToOther) {
        return { x, z };
      }
    }

    return { x: (Math.random() - 0.5) * 6, z: 3.4 };
  }

  function spawnResource(type) {
    const { root, model, ring } = createResourceMesh(type);
    const pos = pickSpawnPosition();
    root.position.set(pos.x, 0, pos.z);
    scene.add(root);

    const entry = { type, root, model, ring, phase: Math.random() * Math.PI * 2 };
    collectibles.push(entry);
    return entry;
  }

  function removeCollectible(index) {
    const item = collectibles[index];
    if (!item) return null;
    const { x, z } = item.root.position;
    const burstColor =
      item.type === 'wood' ? 0xd9a15b : item.type === 'copper' ? 0xe37d3d : 0x8be2ff;
    spawnBurst(x, 0.7, z, burstColor, 9);
    scene.remove(item.root);
    collectibles.splice(index, 1);
    return { type: item.type };
  }

  function clearResources() {
    while (collectibles.length > 0) {
      const item = collectibles.pop();
      scene.remove(item.root);
    }
  }

  // Overraskelseskister (klargjort for steg 4)
  function setSurprises(spotList) {
    while (surprises.length > 0) {
      const item = surprises.pop();
      scene.remove(item.root);
    }
    for (const spot of spotList) {
      const { root, model, ring } = createTreasureChestMesh();
      root.position.set(spot.x, 0, spot.z);
      root.visible = !activeRealm;
      scene.add(root);
      surprises.push({ ...spot, root, model, ring, phase: Math.random() * Math.PI * 2 });
    }
  }

  function collectNearestSurprise() {
    let bestIdx = -1;
    let bestDist = Infinity;

    for (let i = 0; i < surprises.length; i += 1) {
      const s = surprises[i];
      const dist = Math.hypot(
        player.root.position.x - s.root.position.x,
        player.root.position.z - s.root.position.z
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0 && bestDist <= COLLECT_DISTANCE + 0.3) {
      const found = surprises[bestIdx];
      spawnBurst(found.x, 0.9, found.z, 0xffd54f, 16);
      scene.remove(found.root);
      surprises.splice(bestIdx, 1);
      return found;
    }
    return null;
  }

  function setMovement(dx, dz) {
    moveInputX = dx;
    moveInputZ = dz;
  }

  function findNearestCollectibleIndex() {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < collectibles.length; i += 1) {
      const item = collectibles[i];
      const dist = Math.hypot(
        player.root.position.x - item.root.position.x,
        player.root.position.z - item.root.position.z
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return { index: bestIdx, distance: bestDist };
  }

  function collectNearestResource() {
    const { index, distance } = findNearestCollectibleIndex();
    if (index >= 0 && distance <= COLLECT_DISTANCE) {
      return removeCollectible(index);
    }
    return null;
  }

  function handlePointerClick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    for (let i = 0; i < surprises.length; i += 1) {
      const hits = raycaster.intersectObject(surprises[i].root, true);
      if (hits.length > 0) {
        const s = surprises[i];
        const dist = Math.hypot(player.root.position.x - s.x, player.root.position.z - s.z);
        if (dist <= 9.0) {
          spawnBurst(s.x, 0.9, s.z, 0xffd54f, 16);
          scene.remove(s.root);
          surprises.splice(i, 1);
          return { surprise: s };
        }
      }
    }

    // Sjekk om spilleren klikket på Byttemarkedet eller fiskeplassen
    if (!activeRealm && isZoneUnlocked('village', currentCabinLevel)) {
      const marketHits = raycaster.intersectObject(mainMarketStall, true);
      if (marketHits.length > 0) {
        return { market: true };
      }

      const fishHits = raycaster.intersectObject(fishingPier, true);
      if (fishHits.length > 0) {
        return { fishing: true };
      }

      const gearHits = raycaster.intersectObject(gearShopStall, true);
      if (gearHits.length > 0) {
        return { gearShop: true };
      }

      const casinoHits = raycaster.intersectObject(casinoBuilding, true);
      if (casinoHits.length > 0) {
        return { casino: true };
      }

      const arcadeHits = raycaster.intersectObject(arcadeBuilding, true);
      if (arcadeHits.length > 0) {
        return { arcade: true };
      }

      const thHits = raycaster.intersectObject(townHall, true);
      if (thHits.length > 0) {
        return { townHall: true };
      }

      for (const npc of npcs) {
        const npcHits = raycaster.intersectObject(npc.root, true);
        if (npcHits.length > 0) {
          return { npc: npc.def };
        }
      }
    }

    if (!activeRealm) {
      const mHits = raycaster.intersectObject(ferryMainland.group, true);
      if (mHits.length > 0) {
        return { ferry: 'mainland' };
      }
      const iHits = raycaster.intersectObject(ferryIsland.group, true);
      if (iHits.length > 0) {
        return { ferry: 'island' };
      }

      for (const portal of lootPortals) {
        const portalOpen =
          portal.def.zoneId === 'island'
            ? islandUnlocked && onIsland
            : isZoneUnlocked(portal.def.zoneId, currentCabinLevel);
        if (!portalOpen) continue;
        const pHits = raycaster.intersectObject(portal.root, true);
        if (pHits.length > 0) {
          if (portal.def.kind === 'slide') return { slidePortal: portal.def };
          if (portal.def.kind === 'cannon') return { cannonPortal: portal.def };
          if (portal.def.kind === 'gokart') return { gokartPortal: portal.def };
          if (portal.def.kind === 'escape') return { escapePortal: portal.def };
          if (portal.def.kind === 'jungle') return { junglePortal: portal.def };
          if (portal.def.kind === 'bomber') return { bomberPortal: portal.def };
          return { portal: portal.def };
        }
      }
    }

    for (let i = 0; i < collectibles.length; i += 1) {
      const hits = raycaster.intersectObject(collectibles[i].root, true);
      if (hits.length > 0) {
        return removeCollectible(i);
      }
    }

    return null;
  }

  function getWorldSnapshot() {
    const x = player.root.position.x;
    const z = player.root.position.z;
    return {
      playerX: x,
      playerZ: z,
      playerRotY: player.root.rotation.y,
      zone: getZoneAt(x, z),
      isOnProperty: !activeRealm && isInsideProperty(x, z),
      nearMarket: !activeRealm && isZoneUnlocked('village', currentCabinLevel) && isNearMarket(x, z),
      nearGearShop: !activeRealm && isZoneUnlocked('village', currentCabinLevel) && isNearGearShop(x, z),
      nearCasino: !activeRealm && isZoneUnlocked('village', currentCabinLevel) && isNearCasino(x, z),
      nearArcade: !activeRealm && isZoneUnlocked('village', currentCabinLevel) && isNearArcade(x, z),
      nearTownHall: !activeRealm && !onIsland && isZoneUnlocked('village', currentCabinLevel) && isNearTownHall(x, z),
      nearFishing: !activeRealm && !onIsland && isZoneUnlocked('village', currentCabinLevel) && isNearFishing(x, z),
      nearMainlandFerry: !activeRealm && !onIsland && !ferryTrip && isZoneUnlocked('village', currentCabinLevel) && isNearMainlandFerry(x, z),
      nearIslandFerry: !activeRealm && onIsland && !ferryTrip && isNearIslandFerry(x, z),
      onIsland,
      islandUnlocked,
      ferryActive: Boolean(ferryTrip),
      nearPortal:
        !activeRealm && !ferryTrip
          ? (() => {
              const p = findNearestPortal(x, z, currentCabinLevel);
              if (p && p.zoneId === 'island' && !islandUnlocked) return null;
              return p;
            })()
          : null,
      nearSlidePortal: !activeRealm && !onIsland && !ferryTrip ? isNearSlidePortal(x, z, currentCabinLevel) : false,
      nearCannonPortal: !activeRealm && !onIsland && !ferryTrip ? isNearCannonPortal(x, z, currentCabinLevel) : false,
      nearGokartPortal: !activeRealm && !onIsland && !ferryTrip ? isNearGokartPortal(x, z, currentCabinLevel) : false,
      nearEscapePortal: !activeRealm && !onIsland && !ferryTrip ? isNearEscapePortal(x, z, currentCabinLevel) : false,
      nearJunglePortal: !activeRealm && onIsland && !ferryTrip ? isNearJunglePortal(x, z, islandUnlocked) : false,
      nearBomberPortal: !activeRealm && !onIsland && !ferryTrip ? isNearBomberPortal(x, z, currentCabinLevel) : false,
      nearNpc: !activeRealm && isZoneUnlocked('village', currentCabinLevel) ? findNearestNpc(x, z) : null,
      realm: activeRealm,
      cabinLevel: currentCabinLevel,
      surprises: activeRealm ? [] : surprises.map((s) => ({ x: s.x, z: s.z, zoneId: s.zoneId })),
      resources: collectibles.map((c) => ({ x: c.root.position.x, z: c.root.position.z, type: c.type })),
    };
  }

  function updateResize() {
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', updateResize);

  let renderPaused = false;
  function setPaused(paused) {
    const next = Boolean(paused);
    if (renderPaused && !next) {
      clock.getDelta();
    }
    renderPaused = next;
  }

  function startLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      if (renderPaused) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Animer ferjebåten (vugger lett i bølgene) og evt. overfart!
      ferryBoat.position.y = -0.18 + Math.sin(elapsed * 2.4) * 0.08;
      ferryBoat.rotation.z = Math.sin(elapsed * 1.9) * 0.03;
      sunOrb.rotation.y += dt * 1.2;
      sunOrb.position.y = 2.0 + Math.sin(elapsed * 2.6) * 0.14;

      if (ferryTrip) {
        ferryTrip.elapsed += dt;
        const pNorm = Math.min(1, ferryTrip.elapsed / ferryTrip.duration);
        const eased = pNorm < 0.5 ? 2 * pNorm * pNorm : 1 - ((-2 * pNorm + 2) ** 2) / 2;
        const boatX = ferryTrip.startX + (ferryTrip.endX - ferryTrip.startX) * eased;
        const playerOffsetX = ferryTrip.direction === 'toIsland' ? 1.15 : -1.15;
        ferryBoat.position.x = boatX;
        player.root.visible = true;
        player.bodyGroup.visible = true;
        player.root.position.set(boatX + playerOffsetX, ferryBoat.position.y + 0.48, 2.62);
        player.root.rotation.y = ferryTrip.direction === 'toIsland' ? Math.PI / 2 : -Math.PI / 2;
        player.leftLeg.rotation.x *= 0.8;
        player.rightLeg.rotation.x *= 0.8;
        if (activePet) {
          activePet.root.position.set(boatX - playerOffsetX * 0.9, ferryBoat.position.y + 0.48, 2.62);
          activePet.root.rotation.y = player.root.rotation.y;
          activePet.tailPivot.rotation.z = Math.sin(elapsed * 12) * 0.35;
        }
        if (Math.random() < 0.35) {
          spawnBurst(boatX + (ferryTrip.direction === 'toIsland' ? -1.8 : 1.8), -0.1, 2.0 + (Math.random() - 0.5) * 1.2, 0xe0f7ff, 1);
        }
        if (pNorm >= 1) {
          const doneTrip = ferryTrip;
          ferryTrip = null;
          player.root.visible = true;
          player.bodyGroup.visible = true;
          if (doneTrip.direction === 'toIsland') {
            onIsland = true;
            player.root.position.set(FERRY_ISLAND.x + 1.2, 0, FERRY_ISLAND.z);
            if (activePet) activePet.root.position.set(FERRY_ISLAND.x + 0.0, 0, FERRY_ISLAND.z + 1.1);
          } else {
            onIsland = false;
            player.root.position.set(FERRY_MAINLAND.x - 1.2, 0, FERRY_MAINLAND.z);
            if (activePet) activePet.root.position.set(FERRY_MAINLAND.x - 2.4, 0, FERRY_MAINLAND.z + 1.1);
          }
          spawnBurst(player.root.position.x, 1.0, player.root.position.z, 0xffd43b, 14);
          if (typeof doneTrip.onArrive === 'function') {
            doneTrip.onArrive(doneTrip.direction);
          }
        }
      }

      // Beveg spillerkarakteren
      const len = ferryTrip ? 0 : Math.hypot(moveInputX, moveInputZ);
      if (len > 0.01) {
        const nx = moveInputX / len;
        const nz = moveInputZ / len;
        let nextX = player.root.position.x + nx * PLAYER_SPEED * speedMultiplier * dt;
        let nextZ = player.root.position.z + nz * PLAYER_SPEED * speedMultiplier * dt;

        if (activeRealm) {
          // Hold spilleren inni den runde samle-arenaen
          const dist = Math.hypot(nextX, nextZ);
          if (dist > 7.4 && dist > 0.001) {
            nextX = (nextX / dist) * 7.4;
            nextZ = (nextZ / dist) * 7.4;
          }
        } else if (onIsland) {
          // Hold spilleren inne på den tropiske Gulløya
          nextX = Math.max(ISLAND_BOUNDS.minX, Math.min(ISLAND_BOUNDS.maxX, nextX));
          nextZ = Math.max(ISLAND_BOUNDS.minZ, Math.min(ISLAND_BOUNDS.maxZ, nextZ));
        } else {
          // Yttergrenser for hvert område (Landsbyen er dypere enn Hjemmeenga/Skogen)
          nextX = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, nextX));
          const eastMax = isZoneUnlocked('village', currentCabinLevel) ? WORLD_BOUNDS.maxX : 9.15;
          const westMin = isZoneUnlocked('forest', currentCabinLevel) ? WORLD_BOUNDS.minX : -9.15;
          nextX = Math.max(westMin, Math.min(eastMax, nextX));

          const targetZone = getZoneAt(nextX, nextZ);
          const minZAllowed = targetZone.id === 'village' ? -21.0 : targetZone.id === 'home' ? -12.0 : -9.2;
          const maxZAllowed = targetZone.id === 'village' ? 22.8 : 10.2;
          nextZ = Math.max(minZAllowed, Math.min(maxZAllowed, nextZ));

          // Hindre spilleren fra å gå gjennom boligveggen
          const dxCabin = nextX;
          const dzCabin = nextZ + 4.6;
          const cabinDist = Math.hypot(dxCabin, dzCabin);
          if (cabinDist < 2.5 && cabinDist > 0.001) {
            nextX = (dxCabin / cabinDist) * 2.5;
            nextZ = -4.6 + (dzCabin / cabinDist) * 2.5;
          }

          // Hindre spilleren fra å gå inn i fontenen på torget
          const dxF = nextX - FOUNTAIN_POS.x;
          const dzF = nextZ - FOUNTAIN_POS.z;
          const fDist = Math.hypot(dxF, dzF);
          if (fDist < 1.95 && fDist > 0.001) {
            nextX = FOUNTAIN_POS.x + (dxF / fDist) * 1.95;
            nextZ = FOUNTAIN_POS.z + (dzF / fDist) * 1.95;
          }

          // Hindre spilleren fra å gå ut i parkdammen
          const dxP = nextX - PARK_POND.x;
          const dzP = nextZ - PARK_POND.z;
          const pDist = Math.hypot(dxP, dzP);
          if (pDist < PARK_POND.radius + 0.5 && pDist > 0.001) {
            nextX = PARK_POND.x + (dxP / pDist) * (PARK_POND.radius + 0.5);
            nextZ = PARK_POND.z + (dzP / pDist) * (PARK_POND.radius + 0.5);
          }

          // Enkel kollisjon rundt husene i Landsbyen
          for (const h of VILLAGE_HOUSES) {
            const minDist = h.size === 'large' ? 2.6 : 2.15;
            const dxH = nextX - h.x;
            const dzH = nextZ - h.z;
            const hDist = Math.hypot(dxH, dzH);
            if (hDist < minDist && hDist > 0.001) {
              nextX = h.x + (dxH / hDist) * minDist;
              nextZ = h.z + (dzH / hDist) * minDist;
            }
          }

          // Kollisjon med rådhuset
          const dxT = nextX - TOWN_HALL.x;
          const dzT = nextZ - TOWN_HALL.z;
          const tDist = Math.hypot(dxT, dzT);
          if (tDist < 4.1 && tDist > 0.001) {
            nextX = TOWN_HALL.x + (dxT / tDist) * 4.1;
            nextZ = TOWN_HALL.z + (dzT / tDist) * 4.1;
          }

          // Kollisjon med kasino-paviljongen
          const dxC = nextX - CASINO_SPOT.x;
          const dzC = nextZ - CASINO_SPOT.z;
          const cDist = Math.hypot(dxC, dzC);
          if (cDist < 2.2 && cDist > 0.001) {
            nextX = CASINO_SPOT.x + (dxC / cDist) * 2.2;
            nextZ = CASINO_SPOT.z + (dzC / cDist) * 2.2;
          }

          // Kollisjon med spillhallen
          const dxA = nextX - ARCADE_SPOT.x;
          const dzA = nextZ - ARCADE_SPOT.z;
          const aDist = Math.hypot(dxA, dzA);
          if (aDist < 2.2 && aDist > 0.001) {
            nextX = ARCADE_SPOT.x + (dxA / aDist) * 2.2;
            nextZ = ARCADE_SPOT.z + (dzA / aDist) * 2.2;
          }
        }

        player.root.position.x = nextX;
        player.root.position.z = nextZ;
        player.root.rotation.y = Math.atan2(nx, nz);

        if (player.hasHorse && player.horseMount) {
          const gallop = elapsed * 13.5 * speedMultiplier;
          const hm = player.horseMount;
          hm.legs[0].rotation.x = Math.sin(gallop) * 0.65;
          hm.legs[1].rotation.x = -Math.sin(gallop) * 0.65;
          hm.legs[2].rotation.x = -Math.sin(gallop + 0.5) * 0.65;
          hm.legs[3].rotation.x = Math.sin(gallop + 0.5) * 0.65;
          hm.tailPivot.rotation.z = Math.sin(elapsed * 9) * 0.25;
          player.leftLeg.rotation.x = 0.05;
          player.rightLeg.rotation.x = 0.05;
          player.bodyGroup.position.y = Math.abs(Math.sin(gallop)) * 0.14;
        } else if (player.hasSkateboard) {
          player.leftLeg.rotation.x = 0.08;
          player.rightLeg.rotation.x = -0.08;
          player.bodyGroup.position.y = Math.sin(elapsed * 8) * 0.025;
        } else {
          const walk = elapsed * 12 * speedMultiplier;
          player.leftLeg.rotation.x = Math.sin(walk) * 0.5;
          player.rightLeg.rotation.x = -Math.sin(walk) * 0.5;
          player.bodyGroup.position.y = Math.abs(Math.sin(walk)) * 0.1;
        }
      } else {
        if (player.hasHorse && player.horseMount) {
          for (const leg of player.horseMount.legs) leg.rotation.x *= 0.8;
          player.horseMount.tailPivot.rotation.z = Math.sin(elapsed * 3) * 0.12;
        }
        player.leftLeg.rotation.x *= 0.85;
        player.rightLeg.rotation.x *= 0.85;
        player.bodyGroup.position.y = Math.sin(elapsed * 2.5) * 0.03;
      }

      // Animer 3D-veiviserpilen mot aktiv portal eller leverings-NPC!
      if (!activeRealm && questTarget) {
        const dxQ = questTarget.x - player.root.position.x;
        const dzQ = questTarget.z - player.root.position.z;
        const distQ = Math.hypot(dxQ, dzQ);

        questBeaconGroup.visible = true;
        questBeaconGroup.position.set(
          questTarget.x,
          4.55 + Math.sin(elapsed * 5.2) * 0.28,
          questTarget.z
        );
        questBeaconGroup.rotation.y += dt * 2.2;

        if (distQ > 2.9) {
          const angleQ = Math.atan2(dxQ, dzQ);
          const orbit = 1.95 + Math.sin(elapsed * 5.0) * 0.14;
          questArrowGroup.visible = true;
          questArrowGroup.position.set(
            player.root.position.x + Math.sin(angleQ) * orbit,
            0.55 + Math.sin(elapsed * 4.5) * 0.08,
            player.root.position.z + Math.cos(angleQ) * orbit
          );
          questArrowGroup.rotation.y = angleQ;
        } else {
          questArrowGroup.visible = false;
        }
      } else {
        questArrowGroup.visible = false;
        questBeaconGroup.visible = false;
      }

      // Chatboble nedtelling og rolig utfading
      if (activeChatBubble) {
        chatBubbleTimer -= dt;
        activeChatBubble.sprite.position.y = 2.95 + Math.sin(elapsed * 3.0) * 0.05;
        if (chatBubbleTimer <= 0.8) {
          activeChatBubble.material.opacity = Math.max(0, chatBubbleTimer / 0.8);
        }
        if (chatBubbleTimer <= 0) {
          clearChatBubble();
        }
      }

      // Animer andre spillere (multiplayer) silkemykt i byen + vis kallenavn når dere er nær hverandre!
      const NAME_PROXIMITY_DIST = 12.0;
      let anyRemoteNearby = false;
      const smoothFactor = 1 - Math.exp(-10 * dt);
      for (const entry of remoteAvatars.values()) {
        const rx = entry.avatar.root.position.x;
        const rz = entry.avatar.root.position.z;
        const dxR = entry.targetX - rx;
        const dzR = entry.targetZ - rz;
        const moveDist = Math.hypot(dxR, dzR);

        if (moveDist > 5.0) {
          entry.avatar.root.position.x = entry.targetX;
          entry.avatar.root.position.z = entry.targetZ;
        } else {
          entry.avatar.root.position.x = rx + dxR * smoothFactor;
          entry.avatar.root.position.z = rz + dzR * smoothFactor;
        }

        const distToMe = Math.hypot(
          entry.avatar.root.position.x - player.root.position.x,
          entry.avatar.root.position.z - player.root.position.z
        );
        const showNick = !activeRealm && (entry.onSamePlot || distToMe <= NAME_PROXIMITY_DIST);
        entry.nameSprite.visible = showNick;
        if (showNick) anyRemoteNearby = true;

        // Myk rotasjon via korteste vinkel
        let dRot = entry.targetRotY - entry.avatar.root.rotation.y;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        entry.avatar.root.rotation.y += dRot * smoothFactor;

        if (moveDist > 0.08) {
          const walkR = elapsed * 11.5;
          entry.avatar.leftLeg.rotation.x = Math.sin(walkR) * 0.45;
          entry.avatar.rightLeg.rotation.x = -Math.sin(walkR) * 0.45;
          entry.avatar.bodyGroup.position.y = Math.abs(Math.sin(walkR)) * 0.08;
        } else {
          entry.avatar.leftLeg.rotation.x *= 0.85;
          entry.avatar.rightLeg.rotation.x *= 0.85;
          entry.avatar.bodyGroup.position.y = Math.sin(elapsed * 2.5) * 0.03;
        }

        if (entry.chatBubble) {
          entry.chatTimer -= dt;
          entry.chatBubble.sprite.position.y = 3.08 + Math.sin(elapsed * 3.0) * 0.05;
          if (entry.chatTimer <= 0.8) {
            entry.chatBubble.material.opacity = Math.max(0, entry.chatTimer / 0.8);
          }
          if (entry.chatTimer <= 0) {
            entry.avatar.root.remove(entry.chatBubble.sprite);
            entry.chatBubble.texture.dispose();
            entry.chatBubble.material.dispose();
            entry.chatBubble = null;
          }
        }
      }
      localNameSprite.visible = !activeRealm && anyRemoteNearby;

      // Lys opp markedsringen når du står nær Byttemarkedet (ingen klipping mot torget)
      const nearM = !activeRealm && isZoneUnlocked('village', currentCabinLevel) && isNearMarket(player.root.position.x, player.root.position.z);
      const pulse = 1.0 + Math.sin(elapsed * 3.5) * 0.04;
      marketRing.scale.setScalar(nearM ? 1.12 * pulse : pulse);
      marketRing.material.opacity = nearM ? 1.0 : 0.78;
      marketDisc.scale.setScalar(nearM ? 1.12 * pulse : pulse);
      marketDisc.material.opacity = nearM ? 0.34 : 0.16;

      // Animer NPC-er i byen
      for (const npc of npcs) {
        npc.body.position.y = Math.sin(elapsed * 2.4 + npc.def.x) * 0.04;
        npc.markerAvailable.position.y = 3.25 + Math.sin(elapsed * 4.2 + npc.def.x) * 0.1;
        npc.markerReady.position.y = 3.25 + Math.sin(elapsed * 5.0 + npc.def.x) * 0.12;
        const near = Math.hypot(player.root.position.x - npc.def.x, player.root.position.z - npc.def.z) <= 3.0;
        npc.ring.scale.setScalar(near ? 1.15 : 1.0);
        npc.ring.material.opacity = near ? 0.96 : 0.45;
      }

      // Lys opp utstyrsbutikk-ringen når spilleren står nær
      const nearG =
        !activeRealm &&
        isZoneUnlocked('village', currentCabinLevel) &&
        isNearGearShop(player.root.position.x, player.root.position.z);
      gearRing.scale.setScalar(nearG ? 1.12 * pulse : pulse);
      gearRing.material.opacity = nearG ? 1.0 : 0.72;

      // Lys opp kasino-ringen og blinkende lyspærer
      const nearC =
        !activeRealm &&
        isZoneUnlocked('village', currentCabinLevel) &&
        isNearCasino(player.root.position.x, player.root.position.z);
      casinoRing.scale.setScalar(nearC ? 1.14 * pulse : pulse);
      casinoRing.material.opacity = nearC ? 1.0 : 0.76;
      const bulbBeat = Math.floor(elapsed * 4.5);
      for (let i = 0; i < casinoBulbs.length; i += 1) {
        const bright = (i + bulbBeat) % 2 === 0;
        casinoBulbs[i].material.color.setHex(bright ? 0xffe066 : 0xff5ee5);
        casinoBulbs[i].scale.setScalar(bright ? 1.2 : 0.85);
      }

      // Lys opp spillhall-ringen og blinkende neonlys
      const nearA =
        !activeRealm &&
        isZoneUnlocked('village', currentCabinLevel) &&
        isNearArcade(player.root.position.x, player.root.position.z);
      arcadeRing.scale.setScalar(nearA ? 1.14 * pulse : pulse);
      arcadeRing.material.opacity = nearA ? 1.0 : 0.74;
      for (let i = 0; i < arcadeBulbs.length; i += 1) {
        const brightA = (i + bulbBeat + 1) % 2 === 0;
        arcadeBulbs[i].material.color.setHex(brightA ? 0x38bdf8 : 0x4ade80);
        arcadeBulbs[i].scale.setScalar(brightA ? 1.2 : 0.85);
      }

      // Animer de fysiske loot-portalene i hver bydel
      for (const portal of lootPortals) {
        const distP = Math.hypot(
          player.root.position.x - portal.def.x,
          player.root.position.z - portal.def.z
        );
        const portalOpen =
          portal.def.zoneId === 'island'
            ? islandUnlocked && onIsland
            : isZoneUnlocked(portal.def.zoneId, currentCabinLevel);
        const nearP = !activeRealm && portalOpen && distP <= portal.def.radius;
        portal.innerRing.rotation.z += dt * (nearP ? 3.2 : 1.4);
        portal.swirl.material.opacity = nearP ? 0.92 : 0.62 + Math.sin(elapsed * 3.0) * 0.1;
        portal.groundRing.scale.setScalar(nearP ? 1.18 * pulse : pulse);
        portal.groundRing.material.opacity = nearP ? 1.0 : 0.72;
      }

      // Lys opp ferjekai-ringene
      const nearFM =
        !activeRealm &&
        !onIsland &&
        !ferryTrip &&
        isZoneUnlocked('village', currentCabinLevel) &&
        isNearMainlandFerry(player.root.position.x, player.root.position.z);
      ferryMainland.ring.scale.setScalar(nearFM ? 1.16 * pulse : pulse);
      ferryMainland.ring.material.opacity = nearFM ? 1.0 : 0.68;

      const nearFI =
        !activeRealm &&
        onIsland &&
        !ferryTrip &&
        isNearIslandFerry(player.root.position.x, player.root.position.z);
      ferryIsland.ring.scale.setScalar(nearFI ? 1.16 * pulse : pulse);
      ferryIsland.ring.material.opacity = nearFI ? 1.0 : 0.68;

      // La kjæledyret følge mykt etter spilleren (på ferjen står den allerede stødig på dekk!)
      if (activePet && !ferryTrip) {
        const targetX = player.root.position.x - Math.sin(player.root.rotation.y) * 1.65;
        const targetZ = player.root.position.z - Math.cos(player.root.rotation.y) * 1.65;
        const dx = targetX - activePet.root.position.x;
        const dz = targetZ - activePet.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          activePet.root.position.x += dx * Math.min(1, dt * 4.5);
          activePet.root.position.z += dz * Math.min(1, dt * 4.5);
          activePet.root.rotation.y = Math.atan2(dx, dz);
          activePet.root.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.12;
        } else {
          activePet.root.position.y = Math.sin(elapsed * 3) * 0.02;
        }
        activePet.tailPivot.rotation.z = Math.sin(elapsed * 10) * 0.35;
      }

      // Lys opp fiskeplass-ringen og animer duppen i dammen
      const nearF =
        !activeRealm &&
        isZoneUnlocked('village', currentCabinLevel) &&
        isNearFishing(player.root.position.x, player.root.position.z);
      fishingRing.scale.setScalar(nearF ? 1.12 * pulse : pulse);
      fishingRing.material.opacity = nearF ? 1.0 : 0.65;

      if (bobberGroup.visible) {
        if (bobberNibbleTimer > 0) {
          bobberNibbleTimer = Math.max(0, bobberNibbleTimer - dt);
        }
        if (fishingVisualMode === 'bite') {
          bobberGroup.position.y = 0.05 + Math.sin(elapsed * 26) * 0.18;
          biteSprite.position.y = 1.65 + Math.sin(elapsed * 14) * 0.14;
        } else if (bobberNibbleTimer > 0) {
          bobberGroup.position.y = 0.14 + Math.sin(elapsed * 20) * 0.1;
        } else {
          bobberGroup.position.y = 0.22 + Math.sin(elapsed * 3.2) * 0.05;
        }
      }

      // Fiskesnøre fra spilleren bort til duppen
      if (fishingLine.visible) {
        const linePos = fishingLine.geometry.attributes.position;
        linePos.setXYZ(0, player.root.position.x + 0.55, 1.35, player.root.position.z);
        linePos.setXYZ(1, bobberGroup.position.x, bobberGroup.position.y + 0.18, bobberGroup.position.z);
        linePos.needsUpdate = true;
      }

      // Animer vannringene i dammen
      if (pondRippleTimer > 0) {
        pondRippleTimer = Math.max(0, pondRippleTimer - dt * 1.15);
        const progress = 1 - pondRippleTimer;
        pondRipple.scale.setScalar(0.8 + progress * 4.2);
        pondRippleMat.opacity = pondRippleTimer * 0.85;
      } else {
        pondRippleMat.opacity = 0;
      }

      // Animer 3D-fisken som spretter opp av vannet!
      if (caughtFishAnim > 0) {
        caughtFishAnim = Math.max(0, caughtFishAnim - dt);
        const tNorm = 1 - caughtFishAnim / caughtFishDuration;
        const startX = 51.4;
        const endX = player.root.position.x + 0.3;
        const fx = startX + (endX - startX) * tNorm;
        const fz = PARK_POND.z + (player.root.position.z - PARK_POND.z) * tNorm;
        const fy = 0.35 + Math.sin(tNorm * Math.PI) * 3.2;
        caughtFishGroup.position.set(fx, fy, fz);
        caughtFishGroup.rotation.y = elapsed * 6.5;
        caughtFishGroup.rotation.z = Math.sin(elapsed * 18) * 0.45;
        const popScale = tNorm > 0.8 ? (1 - tNorm) * 5 * 1.15 : 1.15 + Math.sin(tNorm * Math.PI) * 0.35;
        caughtFishGroup.scale.setScalar(Math.max(0.01, popScale));
        if (caughtFishAnim <= 0) {
          caughtFishGroup.visible = false;
        }
      }

      // Lys opp tomtegrensen svakt når spilleren står hjemme på eiendommen
      const onHomePlot = isInsideProperty(player.root.position.x, player.root.position.z);
      propBorderMat.color.setHex(onHomePlot ? 0xffe066 : 0xf7e7a8);
      propBorderMat.opacity = onHomePlot ? 0.96 : 0.6;

      // Animer porter (åpner seg mykt når sonen låses opp)
      for (const gate of gates) {
        const targetAngle = gate.unlocked ? -Math.PI / 2.2 : 0;
        gate.barPivot.rotation.x += (targetAngle - gate.barPivot.rotation.x) * Math.min(1, dt * 6);
      }

      // Animer ressurser
      const { index: nearestIdx, distance: nearestDist } = findNearestCollectibleIndex();
      for (let i = 0; i < collectibles.length; i += 1) {
        const item = collectibles[i];
        item.model.rotation.y += dt * 1.1;
        item.model.position.y = Math.sin(elapsed * 3.2 + item.phase) * 0.12;
        const isNear = i === nearestIdx && nearestDist <= COLLECT_DISTANCE;
        item.ring.scale.setScalar(isNear ? 1.25 : 1.0);
        item.ring.material.opacity = isNear ? 0.98 : 0.55;
      }

      // Animer skattekister
      for (const chest of surprises) {
        chest.model.position.y = Math.sin(elapsed * 2.6 + chest.phase) * 0.06;
        const near =
          Math.hypot(player.root.position.x - chest.x, player.root.position.z - chest.z) <=
          COLLECT_DISTANCE + 0.3;
        chest.ring.scale.setScalar(near ? 1.3 : 1.0 + Math.sin(elapsed * 4) * 0.06);
      }

      // Liten sprett når hytta blir oppgradert
      if (cabinBounce > 0) {
        cabinBounce = Math.max(0, cabinBounce - dt * 2.8);
        const s = 1 + Math.sin(cabinBounce * Math.PI) * 0.16;
        cabinAnchor.scale.set(s, s, s);
      } else {
        cabinAnchor.scale.set(1, 1, 1);
      }

      // Skyer
      for (const cloud of clouds) {
        cloud.position.x += dt * 0.35;
        if (cloud.position.x > 52) cloud.position.x = -32;
      }

      // Animer myke hvite bølger i ferjesundet mellom Landsbyen og Gulløya!
      for (const wv of straitWaves) {
        wv.mesh.position.x = wv.baseX + Math.sin(elapsed * 1.4 + wv.phase) * 0.45;
        wv.mesh.position.z = wv.baseZ + Math.cos(elapsed * 1.1 + wv.phase) * 0.3;
      }

      // Animer myk, realistisk vintersnø i to dybdelag med naturlig vinddrift (aldri over Gulløya!)
      for (const layer of [snowLayerFar, snowLayerNear]) {
        if (!layer.points.visible) continue;
        const posAttr = layer.geo.attributes.position;
        for (let i = 0; i < layer.count; i += 1) {
          let sy = posAttr.getY(i) - layer.speeds[i] * dt;
          let sx = posAttr.getX(i) + (0.45 + Math.sin(elapsed * 0.85 + layer.phases[i]) * layer.drifts[i]) * dt;
          let sz = posAttr.getZ(i) + Math.cos(elapsed * 0.65 + layer.phases[i]) * 0.35 * dt;
          if (sy < 0.08) {
            sy = 17 + Math.random() * 4;
            sx = -30 + Math.random() * 94;
            sz = -25 + Math.random() * 50;
          }
          if (sx > 64) sx = -30;
          posAttr.setXYZ(i, sx, sy, sz);
        }
        posAttr.needsUpdate = true;
      }

      // Animer nyttårsraketter og annen høytidspynt i Sentrum (kun når du er nær torget!)
      if (!activeRealm && !onIsland && (activeHolidayId === 'newyear' || activeHolidayId === 'newyear_day')) {
        fireworkSpawnTimer -= dt;
        if (fireworkSpawnTimer <= 0) {
          if (Math.abs(player.root.position.x - 28.5) < 34) {
            launchSentrumFirework();
          }
          fireworkSpawnTimer = 1.65 + Math.random() * 1.4;
        }
      }
      for (let i = fireworksRockets.length - 1; i >= 0; i -= 1) {
        const r = fireworksRockets[i];
        r.mesh.position.x += r.vx * dt;
        r.mesh.position.y += r.vy * dt;
        r.mesh.position.z += r.vz * dt;
        if (r.mesh.position.y >= r.targetY) {
          burstFirework(r.mesh.position.x, r.mesh.position.y, r.mesh.position.z, r.color);
          scene.remove(r.mesh);
          fireworksRockets.splice(i, 1);
        }
      }
      for (let i = fireworksSparks.length - 1; i >= 0; i -= 1) {
        const s = fireworksSparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          scene.remove(s.mesh);
          fireworksSparks.splice(i, 1);
          continue;
        }
        s.vy -= 4.2 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.scale.setScalar(Math.max(0.01, (s.life / s.maxLife) * 1.6));
      }
      for (const fl of sankthansFlames) {
        fl.scale.set(1 + Math.sin(elapsed * 14) * 0.12, 1 + Math.cos(elapsed * 18) * 0.18, 1);
      }
      if (halloweenGhost) {
        halloweenGhost.position.y = 2.6 + Math.sin(elapsed * 2.5) * 0.35;
        halloweenGhost.position.x = 28.5 + Math.cos(elapsed * 1.2) * 1.8;
      }
      for (const flag of may17Flags) {
        flag.rotation.y = Math.sin(elapsed * 3.8) * 0.25;
      }
      for (let i = 0; i < christmasLights.length; i += 1) {
        const s = 0.85 + Math.abs(Math.sin(elapsed * 3.2 + i)) * 0.45;
        christmasLights[i].scale.setScalar(s);
      }

      // Skift himmelen mykt til varm tropisk sol når du er på Gulløya, og mild gyllen kveldsstemning på fastlandet!
      if (!activeRealm && currentSeasonTheme) {
        const goldenPhase = Math.max(0, Math.sin(elapsed * 0.025) - 0.35) / 0.65;
        const targetBg = onIsland ? 0x8ad8f8 : currentSeasonTheme.sky;
        const targetFog = onIsland ? 0xfff3d4 : currentSeasonTheme.fog;
        tmpBgColor.setHex(targetBg);
        tmpFogColor.setHex(targetFog);
        if (!onIsland && goldenPhase > 0) {
          tmpBgColor.lerp(new THREE.Color(0xf6c28b), goldenPhase * 0.32);
          tmpFogColor.lerp(new THREE.Color(0xfce0bc), goldenPhase * 0.32);
        }
        scene.background.lerp(tmpBgColor, Math.min(1, dt * 2.5));
        scene.fog.color.lerp(tmpFogColor, Math.min(1, dt * 2.5));
      }

      // Levende By: luftballong, fallskjermkister, trampoline, leirbål, musikkplater, høner & gullkrone!
      if (!activeRealm) {
        if (hotAirBalloon) {
          const bx = 28.5 + Math.sin(elapsed * 0.11) * 14.5;
          const bz = 1.5 + Math.cos(elapsed * 0.09) * 5.8;
          const by = 13.5 + Math.sin(elapsed * 0.55) * 0.9;
          hotAirBalloon.position.set(bx, by, bz);
          hotAirBalloon.rotation.y = elapsed * 0.08;
        }

        // Fallskjermkister (skatteregn på torget)
        for (let i = skyDrops.length - 1; i >= 0; i -= 1) {
          const sd = skyDrops[i];
          if (sd.y > 0.4) {
            sd.y = Math.max(0.4, sd.y - dt * 2.6);
            sd.mesh.position.set(sd.x + Math.sin(elapsed * 2 + sd.phase) * 0.35, sd.y, sd.z);
            if (sd.y <= 0.4 && sd.chute) sd.chute.visible = false;
          } else {
            sd.mesh.position.set(sd.x, 0.4 + Math.sin(elapsed * 3.5 + sd.phase) * 0.08, sd.z);
            sd.mesh.rotation.y += dt * 1.4;
            if (Math.hypot(player.root.position.x - sd.x, player.root.position.z - sd.z) < 2.1) {
              overworldGroup.remove(sd.mesh);
              skyDrops.splice(i, 1);
              spawnBurst(sd.x, 1.0, sd.z, 0xfacc15, 22);
              spawnBurst(sd.x, 1.4, sd.z, 0x38bdf8, 12);
              if (typeof callbacks.onSkyDropClaim === 'function') callbacks.onSkyDropClaim(sd);
            }
          }
        }

        // Trampoline-hopp i parken!
        if (trampolineCooldown > 0) trampolineCooldown = Math.max(0, trampolineCooldown - dt);
        if (trampolinePos && townJumpY <= 0.08 && trampolineCooldown <= 0) {
          if (Math.hypot(player.root.position.x - trampolinePos.x, player.root.position.z - trampolinePos.z) < 1.95) {
            townJumpVel = 12.6;
            trampolineCooldown = 0.7;
            if (trampolineMesh) trampolineMesh.scale.set(1.12, 0.72, 1.12);
            spawnBurst(trampolinePos.x, 0.7, trampolinePos.z, 0xfef08a, 14);
            if (typeof callbacks.onBounce === 'function') callbacks.onBounce();
          }
        }
        if (trampolineMesh) {
          trampolineMesh.scale.x += (1 - trampolineMesh.scale.x) * Math.min(1, dt * 10);
          trampolineMesh.scale.y += (1 - trampolineMesh.scale.y) * Math.min(1, dt * 10);
          trampolineMesh.scale.z += (1 - trampolineMesh.scale.z) * Math.min(1, dt * 10);
        }
        if (townJumpY > 0 || townJumpVel > 0) {
          townJumpVel -= 22 * dt;
          townJumpY = Math.max(0, townJumpY + townJumpVel * dt);
          if (townJumpY <= 0) townJumpVel = 0;
        }
        if (!ferryTrip) player.root.position.y = townJumpY;

        // Leirbål-flammer & gnister
        for (let i = 0; i < campfireFlames.length; i += 1) {
          const cf = campfireFlames[i];
          cf.scale.set(
            1 + Math.sin(elapsed * 14 + i) * 0.14,
            0.82 + Math.abs(Math.sin(elapsed * 11 + i * 1.4)) * 0.42,
            1 + Math.cos(elapsed * 13 + i) * 0.14
          );
        }
        if (campfirePos && Math.random() < 0.08) {
          spawnBurst(campfirePos.x, 0.85, campfirePos.z, 0xfb923c, 1);
        }

        // Musikkplater på torget
        for (let i = 0; i < musicPads.length; i += 1) {
          const mp = musicPads[i];
          if (mp.cooldown > 0) mp.cooldown = Math.max(0, mp.cooldown - dt);
          const near = Math.hypot(player.root.position.x - mp.x, player.root.position.z - mp.z) < 0.95;
          if (near && mp.cooldown <= 0) {
            mp.cooldown = 0.65;
            mp.glowTimer = 0.55;
            spawnBurst(mp.x, 0.35, mp.z, mp.color, 8);
            if (typeof callbacks.onMusicPad === 'function') callbacks.onMusicPad(mp.noteIdx);
          }
          if (mp.glowTimer > 0) {
            mp.glowTimer = Math.max(0, mp.glowTimer - dt);
            mp.mesh.position.y = 0.03;
            mp.mesh.material.emissiveIntensity = 0.9;
          } else {
            mp.mesh.position.y = 0.08;
            mp.mesh.material.emissiveIntensity = 0.18;
          }
        }

        // 3 rømte høner på torget!
        for (let i = townChickens.length - 1; i >= 0; i -= 1) {
          const ch = townChickens[i];
          const d = Math.hypot(player.root.position.x - ch.x, player.root.position.z - ch.z);
          if (d < 1.85) {
            overworldGroup.remove(ch.mesh);
            townChickens.splice(i, 1);
            spawnBurst(ch.x, 0.7, ch.z, 0xfef08a, 16);
            if (typeof callbacks.onChickenCaught === 'function') {
              callbacks.onChickenCaught(townChickens.length);
            }
            continue;
          }
          ch.turnTimer -= dt;
          if (ch.turnTimer <= 0) {
            ch.turnTimer = 1.0 + Math.random() * 1.4;
            const ang = d < 6.0
              ? Math.atan2(ch.z - player.root.position.z, ch.x - player.root.position.x)
              : Math.random() * Math.PI * 2;
            const spd = d < 6.0 ? 5.6 : 2.1;
            ch.vx = Math.cos(ang) * spd;
            ch.vz = Math.sin(ang) * spd;
          }
          ch.x = Math.max(20.5, Math.min(36.5, ch.x + ch.vx * dt));
          ch.z = Math.max(-1.0, Math.min(8.5, ch.z + ch.vz * dt));
          ch.mesh.position.set(ch.x, Math.abs(Math.sin(elapsed * 14 + ch.phase)) * 0.16, ch.z);
          ch.mesh.rotation.y = Math.atan2(ch.vx, ch.vz);
        }

        // Gullkrone over lederen
        if (leaderCrown && leaderCrown.visible) {
          leaderCrown.rotation.y += dt * 1.8;
          leaderCrown.position.y = 3.05 + Math.sin(elapsed * 3.5) * 0.08;
        }
      }

      // Partikler
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.vy -= 9.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.4));
      }

      // Kamera følger spilleren mykt over hele dalen og den store byen
      const aspectBoost = camera.aspect < 0.85 ? 5.2 : 0;
      const desiredX = activeRealm
        ? player.root.position.x * 0.45
        : Math.max(-18.5, Math.min(104.0, player.root.position.x));
      const desiredY = activeRealm ? 11.2 + aspectBoost * 0.5 : 11.2 + aspectBoost * 0.5;
      const desiredZ = activeRealm
        ? 14.0 + aspectBoost + player.root.position.z * 0.25
        : player.root.position.z + 13.8 + aspectBoost;

      camera.position.x += (desiredX - camera.position.x) * Math.min(1, dt * 4);
      camera.position.y += (desiredY - camera.position.y) * Math.min(1, dt * 4);
      camera.position.z += (desiredZ - camera.position.z) * Math.min(1, dt * 4);
      camera.lookAt(desiredX, 0.9, activeRealm ? player.root.position.z * 0.2 : player.root.position.z - 1.2);

      renderer.render(scene, camera);
    };

    tick();
  }

  // =========================================================================
  // LEVENDE BY: Luftballong/skatteregn, Trampoline, Leirbål, Musikkplater,
  // 3 rømte høner & flytende gullkrone over Topp-lederen!
  // =========================================================================
  let townJumpY = 0;
  let townJumpVel = 0;
  let trampolineCooldown = 0;
  const skyDrops = [];
  const townChickens = [];
  const campfireFlames = [];
  const musicPads = [];

  // 1. Luftballong over Landsbyen
  const hotAirBalloon = new THREE.Group();
  const balloonEnv = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 12),
    createSoftMaterial(0xf43f5e, 0.72)
  );
  balloonEnv.scale.set(1, 1.18, 1);
  balloonEnv.position.y = 2.6;
  const stripeGold = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.24, 8, 16),
    createSoftMaterial(0xfacc15, 0.45, 0.2)
  );
  stripeGold.rotation.x = Math.PI / 2;
  stripeGold.position.y = 2.6;
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.9, 1.3),
    createSoftMaterial(0x92400e, 0.9)
  );
  basket.position.y = -0.6;
  hotAirBalloon.add(balloonEnv, stripeGold, basket);
  hotAirBalloon.position.set(28.5, 13.5, 1.5);
  overworldGroup.add(hotAirBalloon);

  // 2. Trampoline i byparken (vest for fiskeplassen)
  const trampolinePos = { x: 41.2, z: 7.8 };
  const trampolineMesh = new THREE.Group();
  const trampRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.22, 8, 18),
    createSoftMaterial(0x2563eb, 0.45)
  );
  trampRim.rotation.x = Math.PI / 2;
  trampRim.position.y = 0.46;
  const trampMat = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.12, 18),
    createSoftMaterial(0x1e293b, 0.9)
  );
  trampMat.position.y = 0.44;
  const trampRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.06, 6, 16),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  trampRing.rotation.x = Math.PI / 2;
  trampRing.position.y = 0.51;
  trampolineMesh.add(trampRim, trampMat, trampRing);
  trampolineMesh.position.set(trampolinePos.x, 0, trampolinePos.z);
  overworldGroup.add(trampolineMesh);

  // 3. Koselig leirbål & stubbe-benker i parken
  const campfirePos = { x: 37.0, z: 11.2 };
  const campfireGroup = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), createSoftMaterial(0x64748b, 0.9));
    stone.position.set(Math.cos(a) * 0.72, 0.16, Math.sin(a) * 0.72);
    campfireGroup.add(stone);
  }
  for (let i = 0; i < 3; i += 1) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.95, 6), createSoftMaterial(0x6b4423, 0.9));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.18;
    campfireGroup.add(log);
  }
  for (const [fx, fz, col, h] of [[0, 0, 0xf97316, 0.95], [0.16, 0.1, 0xfacc15, 0.72], [-0.14, -0.08, 0xef4444, 0.68]]) {
    const fl = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, h, 6),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
    );
    fl.position.set(fx, h / 2 + 0.12, fz);
    campfireGroup.add(fl);
    campfireFlames.push(fl);
  }
  const fireBenchMat = createSoftMaterial(0x8c5a2b, 0.88);
  for (const [bx, bz, rot] of [[0, 1.85, 0], [0, -1.85, 0], [1.95, 0, Math.PI / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.45), fireBenchMat);
    b.position.set(bx, 0.17, bz);
    b.rotation.y = rot;
    campfireGroup.add(b);
  }
  campfireGroup.position.set(campfirePos.x, 0, campfirePos.z);
  overworldGroup.add(campfireGroup);

  // 4. 5 interaktive musikkplater på plassen sør for fontenen!
  const padColors = [0xf43f5e, 0xf97316, 0xfacc15, 0x22c55e, 0x38bdf8];
  for (let i = 0; i < 5; i += 1) {
    const px = 24.5 + i * 2.0;
    const pz = 6.2;
    const mat = new THREE.MeshStandardMaterial({
      color: padColors[i],
      emissive: padColors[i],
      emissiveIntensity: 0.18,
      roughness: 0.35,
      metalness: 0.15,
    });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.14, 14), mat);
    mesh.position.set(px, 0.08, pz);
    overworldGroup.add(mesh);
    musicPads.push({ mesh, x: px, z: pz, noteIdx: i, color: padColors[i], cooldown: 0, glowTimer: 0 });
  }

  // 5. Gullkrone over lederens hode
  const leaderCrown = new THREE.Group();
  const leaderCrownGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.4, metalness: 0.85, roughness: 0.2 });
  const leaderCrownBase = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), leaderCrownGold);
  leaderCrownBase.rotation.x = Math.PI / 2;
  leaderCrown.add(leaderCrownBase);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 4), leaderCrownGold);
    spike.position.set(Math.cos(a) * 0.28, 0.16, Math.sin(a) * 0.28);
    leaderCrown.add(spike);
  }
  leaderCrown.position.y = 3.05;
  leaderCrown.visible = false;
  player.root.add(leaderCrown);

  function triggerSkyDrop(count = 3) {
    for (let i = 0; i < count; i += 1) {
      if (skyDrops.length >= 6) break;
      const dx = 22 + Math.random() * 14;
      const dz = 0.5 + Math.random() * 6.5;
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.78, 0.95),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.25, roughness: 0.45 })
      );
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 1.0), createSoftMaterial(0xef4444, 0.5));
      ribbon.position.y = 0.08;
      const chute = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        createSoftMaterial(0x38bdf8, 0.7)
      );
      chute.position.y = 1.65;
      g.add(box, ribbon, chute);
      g.position.set(dx, 13.5 + i * 1.4, dz);
      overworldGroup.add(g);
      skyDrops.push({ mesh: g, chute, x: dx, y: 13.5 + i * 1.4, z: dz, phase: Math.random() * Math.PI * 2 });
    }
    spawnBurst(hotAirBalloon.position.x, hotAirBalloon.position.y - 1.2, hotAirBalloon.position.z, 0xfef08a, 14);
  }

  function startChickenQuest() {
    while (townChickens.length > 0) {
      overworldGroup.remove(townChickens.pop().mesh);
    }
    for (let i = 0; i < 3; i += 1) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.62), createSoftMaterial(0xffffff, 0.9));
      body.position.y = 0.34;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), createSoftMaterial(0xffffff, 0.9));
      head.position.set(0, 0.62, 0.24);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), createSoftMaterial(0xf59e0b, 0.6));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.58, 0.44);
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.2), createSoftMaterial(0xef4444, 0.7));
      comb.position.set(0, 0.82, 0.22);
      g.add(body, head, beak, comb);
      const cx = 22.5 + i * 5.2;
      const cz = 2.0 + (i % 2) * 3.2;
      g.position.set(cx, 0, cz);
      overworldGroup.add(g);
      townChickens.push({ mesh: g, x: cx, z: cz, vx: 1.5, vz: 1.0, turnTimer: 0.4, phase: i * 1.3 });
    }
  }

  function setCrownVisible(visible) {
    if (leaderCrown) leaderCrown.visible = Boolean(visible);
  }

  function celebratePet() {
    const target = activePet ? activePet.root.position : player.root.position;
    spawnBurst(target.x, 0.9, target.z, 0xffd54f, 16);
    spawnBurst(target.x, 1.3, target.z, 0xff77c8, 12);
    spawnBurst(player.root.position.x, 1.5, player.root.position.z, 0x72efdd, 10);
  }

  function celebrateLoot(clearedAll = false) {
    const p = player.root.position;
    spawnBurst(p.x, 1.2, p.z, 0xffd54f, clearedAll ? 22 : 12);
    spawnBurst(p.x, 1.6, p.z, 0x4ade80, clearedAll ? 14 : 8);
    if (clearedAll) {
      spawnBurst(p.x, 1.9, p.z, 0xff77c8, 14);
      spawnBurst(p.x, 1.4, p.z, 0x38bdf8, 12);
    }
  }

  return {
    setCabinLevel,
    setSeasonTheme,
    setHolidayDecor,
    setIslandUnlocked,
    startFerryTrip,
    setPropertyDecor,
    setDecorMoveTarget,
    pickPropertyPoint,
    setPlotLabel,
    teleportPlayer,
    setNpcStatuses,
    setQuestTarget,
    setPlayerAppearance,
    setLocalDisplayName,
    setPlayerEquipped,
    setActivePet,
    celebratePet,
    celebrateLoot,
    triggerSkyDrop,
    startChickenQuest,
    setCrownVisible,
    setFishingVisual,
    triggerFishingRipple,
    showCaughtFish,
    showChatBubble,
    clearChatBubble,
    syncRemotePlayers,
    showRemoteChatBubble,
    enterMinigameWorld,
    exitMinigameWorld,
    spawnResource,
    clearResources,
    setSurprises,
    collectNearestSurprise,
    setMovement,
    collectNearestResource,
    handlePointerClick,
    getWorldSnapshot,
    setPaused,
    startLoop,
  };
}
