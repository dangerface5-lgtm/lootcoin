// Lynrask, lys og helt tilfeldig generert 3D eventyrverden med LØKKER (ingen kjedelig retur til start!).
// Hver tur velger tilfeldig mellom 4 helt ulike karttyper + tilfeldig rotasjon + tilfeldig årstid/tema:
// 1. Kløverløkka   – 4 store runde stier rundt et solfylt sentrum
// 2. Ringdalen     – svær ytterring med kryssende snarveier gjennom midten
// 3. Dobbelt-åtte  – to digre sammenkoblede løkker med skjulte lysninger
// 4. Stjernedalen  – 5 stier ut mot en stor ytre rundsti (ingen blindveier!)
//
// Inneholder også Fartssopp (⚡ boost) og en gyllen lysstråle på siste gjenstand når bare 1–2 gjenstår.

import * as THREE from 'three';
import { getDistrictById } from './npcConfig.js';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const PLAYER_SPEED = 10.6;
const COLLECT_DISTANCE = 2.75;

function createSoftMat(color, roughness = 0.85, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

// --- Årstider / stemninger som byttes tilfeldig for hver tur ---
const BIOME_PALETTES = [
  {
    name: 'Solfylt blomstereng',
    sky: 0x82d2f8,
    fog: 0xdff5ff,
    ground: 0x7ecc62,
    shoulder: 0x88cf67,
    path: 0xe3cf9a,
    treeColors: [0x3b914c, 0x50a857, 0x6abf5c, 0x80c953],
  },
  {
    name: 'Gyllen høstskog',
    sky: 0xa6d8f5,
    fog: 0xf7ecd2,
    ground: 0xa4bf62,
    shoulder: 0xc2b26b,
    path: 0xdfc08e,
    treeColors: [0xd98a2b, 0xde6b35, 0xe3b838, 0x7a9e46],
  },
  {
    name: 'Krystalldalen',
    sky: 0x8bd6f5,
    fog: 0xd8f3fa,
    ground: 0x6fc29e,
    shoulder: 0x7fd1bd,
    path: 0xb7dfe8,
    treeColors: [0x2e9485, 0x43ab9c, 0x5cc2b3, 0x68a8d6],
  },
];

// --- Gjenbrukte geometrier og materialer for myk 60 FPS ---
const GEO = {
  trunk: new THREE.CylinderGeometry(0.18, 0.3, 1.5, 6),
  leafTrunk: new THREE.CylinderGeometry(0.2, 0.32, 1.8, 6),
  cone1: new THREE.ConeGeometry(1.42, 1.65, 6),
  cone2: new THREE.ConeGeometry(1.12, 1.5, 6),
  cone3: new THREE.ConeGeometry(0.82, 1.35, 6),
  crown: new THREE.DodecahedronGeometry(1.45, 0),
  bush: new THREE.DodecahedronGeometry(0.75, 0),
  stem: new THREE.CylinderGeometry(0.03, 0.03, 0.28, 5),
  bloom: new THREE.SphereGeometry(0.14, 6, 6),
  crystal: new THREE.OctahedronGeometry(0.5, 0),
  lanternPost: new THREE.CylinderGeometry(0.06, 0.08, 1.8, 5),
  lanternBulb: new THREE.SphereGeometry(0.2, 7, 7),
  pollen: new THREE.SphereGeometry(0.09, 5, 5),
  particle: new THREE.BoxGeometry(0.2, 0.2, 0.2),
  circleUnit: new THREE.CircleGeometry(1, 14),
  lootRing: new THREE.RingGeometry(0.6, 0.88, 18),
  chestBody: new THREE.BoxGeometry(1.05, 0.62, 0.72),
  chestLid: new THREE.CylinderGeometry(0.36, 0.36, 1.05, 7, 1, false, 0, Math.PI),
  chestLock: new THREE.BoxGeometry(0.22, 0.24, 0.14),
  ore: new THREE.OctahedronGeometry(0.54, 0),
  coin: new THREE.CylinderGeometry(0.52, 0.52, 0.16, 12),
  log: new THREE.CylinderGeometry(0.18, 0.18, 1.0, 6),
  stone: new THREE.DodecahedronGeometry(0.48, 0),
  boostCap: new THREE.CylinderGeometry(0.62, 0.72, 0.22, 8),
  beacon: new THREE.CylinderGeometry(0.32, 0.48, 16, 8),
};

const MAT = {
  bark: createSoftMat(0x7c5333),
  barkLight: createSoftMat(0x825937),
  lanternPost: createSoftMat(0x6d4a2e),
  lanternBulb: new THREE.MeshBasicMaterial({ color: 0xffe885 }),
  flowerStem: createSoftMat(0x4b9444),
  pollen: new THREE.MeshBasicMaterial({ color: 0xfff5a8 }),
  chestWood: createSoftMat(0x8c4f24),
  chestLid: createSoftMat(0xa65e2b),
  gold: createSoftMat(0xf2c12e, 0.3, 0.5),
  copperOre: new THREE.MeshStandardMaterial({
    color: 0xe87b35,
    emissive: 0x7c3108,
    emissiveIntensity: 0.42,
    roughness: 0.26,
    metalness: 0.58,
    flatShading: true,
  }),
  coin: new THREE.MeshStandardMaterial({
    color: 0xffd54f,
    emissive: 0x8a6100,
    emissiveIntensity: 0.4,
    roughness: 0.22,
    metalness: 0.6,
  }),
  woodLog: createSoftMat(0x8c582e),
  stone: createSoftMat(0x8da6bd, 0.65),
  boost: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  beacon: new THREE.MeshBasicMaterial({
    color: 0xffe45e,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  }),
  crystalBlue: new THREE.MeshStandardMaterial({
    color: 0x55d8ff,
    emissive: 0x267d99,
    emissiveIntensity: 0.4,
    roughness: 0.22,
    flatShading: true,
  }),
  crystalPurple: new THREE.MeshStandardMaterial({
    color: 0xd69eff,
    emissive: 0x6b3a8f,
    emissiveIntensity: 0.4,
    roughness: 0.22,
    flatShading: true,
  }),
  flowers: [
    new THREE.MeshBasicMaterial({ color: 0xff8fab }),
    new THREE.MeshBasicMaterial({ color: 0xffe066 }),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    new THREE.MeshBasicMaterial({ color: 0x9bd7ff }),
    new THREE.MeshBasicMaterial({ color: 0xd69eff }),
  ],
  rings: {
    chest: new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
    copper: new THREE.MeshBasicMaterial({ color: 0xff9447, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    coin: new THREE.MeshBasicMaterial({ color: 0xffe45e, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    wood: new THREE.MeshBasicMaterial({ color: 0xd69a56, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    stone: new THREE.MeshBasicMaterial({ color: 0x8be2ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
    golden_wheat: new THREE.MeshBasicMaterial({ color: 0xffe45e, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
    raw_ore: new THREE.MeshBasicMaterial({ color: 0xffa65e, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
    star_mushroom: new THREE.MeshBasicMaterial({ color: 0xff7be5, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
    golden_key: new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.98, depthWrite: false }),
    vault_chest: new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false }),
    diamond_chest: new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
    goldrush_star: new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.98, depthWrite: false }),
  },
};

function sampleLoop(points, radius, theme, stepCount, closed = false) {
  const vecs = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(vecs, closed);
  const nodes = [];
  for (let i = 0; i < stepCount; i += 1) {
    const t = closed ? i / stepCount : i / Math.max(1, stepCount - 1);
    const p = curve.getPoint(t);
    nodes.push({
      x: Number(p.x.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      r: radius,
      theme,
    });
  }
  return nodes;
}

function rotatePoint(x, z, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - z * s, x * s + z * c];
}

// Genererer 1 av 4 helt ulike sammenhengende løkke-verdener (null blindveier!)
function generateLoopWorld(district, spawnQuestItem = false) {
  const rand = (min, max) => min + Math.random() * (max - min);
  const layoutIndex = Math.floor(Math.random() * 4);
  const rot = rand(0, Math.PI * 2);
  const nodes = [];
  const boostSpots = [];
  const lanternSpots = [];

  const addRotatedLoop = (pts, radius, theme, steps, closed = false) => {
    const rotated = pts.map(([x, z]) => rotatePoint(x, z, rot));
    const sampled = sampleLoop(rotated, radius, theme, steps, closed);
    nodes.push(...sampled);
    return sampled;
  };

  if (layoutIndex === 0) {
    // 1. Kløverløkka: stort sentrum + 4 runde blomsterblader!
    nodes.push({ x: 0, z: 0, r: 6.2, theme: 'camp' });
    const petals = 4;
    for (let i = 0; i < petals; i += 1) {
      const a = (i / petals) * Math.PI * 2;
      const dist = rand(21, 26);
      const spread = rand(10, 14);
      const theme = i % 3 === 0 ? 'forest' : i % 3 === 1 ? 'crystal' : 'mine';
      const pts = [
        [0, 0],
        [Math.cos(a - 0.35) * dist * 0.65, Math.sin(a - 0.35) * dist * 0.65],
        [Math.cos(a) * dist + Math.sin(a) * spread * 0.5, Math.sin(a) * dist - Math.cos(a) * spread * 0.5],
        [Math.cos(a) * dist - Math.sin(a) * spread * 0.5, Math.sin(a) * dist + Math.cos(a) * spread * 0.5],
        [Math.cos(a + 0.35) * dist * 0.65, Math.sin(a + 0.35) * dist * 0.65],
      ];
      const sampled = addRotatedLoop(pts, 3.85, theme, 26, true);
      boostSpots.push(sampled[7]);
      lanternSpots.push(sampled[13]);
    }
  } else if (layoutIndex === 1) {
    // 2. Ringdalen: stor buktende ytterring + 3 snarveier tvers over!
    const ringPts = [];
    const ringCount = 12;
    for (let i = 0; i < ringCount; i += 1) {
      const a = (i / ringCount) * Math.PI * 2;
      const r = rand(24, 30);
      ringPts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const ring = addRotatedLoop(ringPts, 4.1, 'forest', 44, true);
    nodes.push({ x: 0, z: 0, r: 6.0, theme: 'camp' });

    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      const theme = i === 0 ? 'crystal' : i === 1 ? 'mine' : 'forest';
      const spoke = addRotatedLoop(
        [
          [0, 0],
          [Math.cos(a) * 14 + rand(-3, 3), Math.sin(a) * 14 + rand(-3, 3)],
          [Math.cos(a) * 26, Math.sin(a) * 26],
        ],
        3.6,
        theme,
        14,
        false
      );
      boostSpots.push(spoke[6]);
      lanternSpots.push(spoke[10]);
    }
    boostSpots.push(ring[11], ring[33]);
  } else if (layoutIndex === 2) {
    // 3. Dobbelt-åtte: to store overlappende løkker!
    const leftLoop = [];
    const rightLoop = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      leftLoop.push([-17 + Math.cos(a) * rand(15, 19), Math.sin(a) * rand(17, 21)]);
      rightLoop.push([17 + Math.cos(a) * rand(15, 19), Math.sin(a) * rand(17, 21)]);
    }
    const lNodes = addRotatedLoop(leftLoop, 3.9, 'forest', 30, true);
    const rNodes = addRotatedLoop(rightLoop, 3.9, 'mine', 30, true);
    nodes.push({ x: 0, z: 0, r: 6.4, theme: 'camp' });
    addRotatedLoop([[-10, 0], [0, rand(-6, 6)], [10, 0]], 3.8, 'crystal', 10, false);
    boostSpots.push(lNodes[8], rNodes[20]);
    lanternSpots.push(lNodes[14], rNodes[6]);
  } else {
    // 4. Stjernedalen: 5 eiker ut til en ytre ring!
    nodes.push({ x: 0, z: 0, r: 6.0, theme: 'camp' });
    const outerPts = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? rand(26, 31) : rand(20, 24);
      outerPts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    const outer = addRotatedLoop(outerPts, 3.9, 'crystal', 42, true);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      const theme = i % 2 === 0 ? 'forest' : 'mine';
      const s = addRotatedLoop(
        [
          [0, 0],
          [Math.cos(a) * 14, Math.sin(a) * 14],
          [Math.cos(a) * 26, Math.sin(a) * 26],
        ],
        3.55,
        theme,
        12,
        false
      );
      if (i % 2 === 0) boostSpots.push(s[5]);
      lanternSpots.push(s[9]);
    }
    boostSpots.push(outer[16]);
  }

  // Velg sjeldne, godt spredte loot-punkter langs hele løkka (bruker bydelens egen ressursmix!)
  const lootSpots = [];
  const shuffledCandidates = nodes
    .filter((n) => Math.hypot(n.x, n.z) > 10.5)
    .sort(() => Math.random() - 0.5);

  const primaryPool = district?.primaryLoot || ['wood', 'stone', 'coin'];
  const desiredTotalLoot = 9;
  for (const cand of shuffledCandidates) {
    if (lootSpots.length >= desiredTotalLoot) break;
    const tooClose = lootSpots.some((s) => Math.hypot(s.x - cand.x, s.z - cand.z) < 13.5);
    if (tooClose) continue;

    const chestCount = lootSpots.filter((s) => s.type === 'chest').length;
    let type = primaryPool[Math.floor(Math.random() * primaryPool.length)];
    if (chestCount < 2 && Math.random() < 0.28) {
      type = 'chest';
    } else if (Math.random() < 0.22) {
      type = 'coin';
    }
    lootSpots.push({ x: cand.x, z: cand.z, type });
  }

  if (!lootSpots.some((s) => s.type === 'chest') && lootSpots.length > 0) {
    lootSpots[lootSpots.length - 1].type = 'chest';
  }

  // Hvis spilleren har et aktivt oppdrag for denne bydelen, gjem oppdragsgjenstanden her!
  if (spawnQuestItem && district?.questItemId) {
    const farNodes = shuffledCandidates.filter(
      (cand) =>
        Math.hypot(cand.x, cand.z) > 18 &&
        !lootSpots.some((s) => Math.hypot(s.x - cand.x, s.z - cand.z) < 6)
    );
    const qSpot = farNodes[0] || shuffledCandidates[0];
    if (qSpot) {
      lootSpots.push({ x: qSpot.x, z: qSpot.z, type: district.questItemId });
    }
  }

  return { nodes, lootSpots, boostSpots, lanternSpots, layoutIndex };
}

function createExplorerMesh(appearanceRaw, equipped = {}) {
  const app = normalizeAppearance(appearanceRaw);
  const root = new THREE.Group();
  const hasHorse = equipped.feet === 'horse';
  const hasSkateboard = !hasHorse && equipped.feet === 'skateboard';
  const hasSkates = !hasHorse && equipped.feet === 'skates';
  const liftY = hasHorse ? 0.96 : hasSkateboard ? 0.18 : hasSkates ? 0.08 : 0;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(hasHorse ? 0.85 : 0.55, 14),
    new THREE.MeshBasicMaterial({ color: 0x264d24, transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  let horseMount = null;
  if (hasHorse) {
    const horse = new THREE.Group();
    const coat = createSoftMat(0x7d4826, 0.72);
    const darkMane = createSoftMat(0x2a1a10, 0.85);
    const cream = createSoftMat(0xf3e5cf, 0.82);
    const saddleMat = createSoftMat(0x4a2912, 0.65);
    const blanketMat = createSoftMat(0xc83e37, 0.75);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 1.62), coat);
    torso.position.set(0, 0.92, 0);
    horse.add(torso);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.78), blanketMat);
    blanket.position.set(0, 1.12, -0.02);
    horse.add(blanket);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.62), saddleMat);
    saddle.position.set(0, 1.29, -0.02);
    horse.add(saddle);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.46), coat);
    neck.position.set(0, 1.38, 0.68);
    neck.rotation.x = 0.42;
    horse.add(neck);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.22), darkMane);
    mane.position.set(0, 1.48, 0.48);
    mane.rotation.x = 0.42;
    horse.add(mane);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.72), coat);
    head.position.set(0, 1.72, 1.02);
    head.rotation.x = 0.22;
    horse.add(head);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.24), cream);
    muzzle.position.set(0, 1.62, 1.34);
    horse.add(muzzle);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 1.12, -0.82);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.16), darkMane);
    tail.position.set(0, -0.3, -0.06);
    tail.rotation.x = 0.28;
    tailPivot.add(tail);
    horse.add(tailPivot);

    const legs = [];
    for (const [lx, ly, lz] of [[-0.24, 0.64, 0.56], [0.24, 0.64, 0.56], [-0.24, 0.64, -0.56], [0.24, 0.64, -0.56]]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, ly, lz);
      const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.22), coat);
      legMesh.position.y = -0.3;
      pivot.add(legMesh);
      horse.add(pivot);
      legs.push(pivot);
    }
    bodyGroup.add(horse);
    horseMount = { group: horse, legs, tailPivot };
  } else if (hasSkateboard) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.08, 1.85),
      createSoftMat(0x289fb8)
    );
    deck.position.y = 0.16;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.09, 1.5),
      createSoftMat(0xffd54f)
    );
    stripe.position.y = 0.165;
    bodyGroup.add(deck, stripe);

    const wheelMat = createSoftMat(0x2a2f36);
    for (const wx of [-0.32, 0.32]) {
      for (const wz of [-0.58, 0.58]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 7), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.1, wz);
        bodyGroup.add(wheel);
      }
    }
  }

  const legMat = createSoftMat(0x3a4654);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), legMat);
  leftLeg.position.set(hasHorse ? -0.44 : -0.16, hasHorse ? 0.26 + liftY - 0.16 : 0.26 + liftY, hasHorse ? -0.02 : 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), legMat);
  rightLeg.position.set(hasHorse ? 0.44 : 0.16, hasHorse ? 0.26 + liftY - 0.16 : 0.26 + liftY, hasHorse ? -0.02 : 0);
  bodyGroup.add(leftLeg, rightLeg);

  if (hasSkates) {
    const skateWheelMat = createSoftMat(0xff6b8b);
    for (const leg of [leftLeg, rightLeg]) {
      for (const wz of [-0.1, 0.1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6), skateWheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(0, -0.24, wz);
        leg.add(w);
      }
    }
  }

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.4, 0.76, 8),
    createSoftMat(getClothingHex(app.clothingColor))
  );
  torso.position.y = 0.84 + liftY;
  bodyGroup.add(torso);

  if (equipped.neck === 'scarf_red') {
    const scarfMat = createSoftMat(0xd94841);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.085, 7, 14), scarfMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.18 + liftY;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.07), scarfMat);
    tail.position.set(0.16, 0.98 + liftY, 0.32);
    tail.rotation.z = -0.18;
    bodyGroup.add(ring, tail);
  }

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.26), createSoftMat(0xb0723c));
  backpack.position.set(0, 0.88 + liftY, -0.32);
  bodyGroup.add(backpack);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 10),
    createSoftMat(getSkinHex(app.skinTone))
  );
  head.position.y = 1.46 + liftY;
  bodyGroup.add(head);

  if (equipped.face === 'glasses_cool') {
    const frameMat = createSoftMat(0x181c22, 0.2, 0.5);
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensL.position.set(-0.13, 1.49 + liftY, 0.33);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensR.position.set(0.13, 1.49 + liftY, 0.33);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.05), frameMat);
    bridge.position.set(0, 1.5 + liftY, 0.33);
    bodyGroup.add(lensL, lensR, bridge);
  }

  if (app.hat !== 'none') {
    const hatMat = createSoftMat(getHatHex(app.hatColor));
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.08, 12), hatMat);
    brim.position.y = 1.68 + liftY;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.28, 10), hatMat);
    crown.position.y = 1.84 + liftY;
    bodyGroup.add(brim, crown);
  }

  return { root, bodyGroup, leftLeg, rightLeg, hasSkateboard, hasHorse, horseMount };
}

function createLootPetMesh(petId) {
  const root = new THREE.Group();
  const tailPivot = new THREE.Group();

  if (petId === 'cat') {
    const fur = createSoftMat(0xe89b54);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.68), fur);
    body.position.y = 0.32;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 9), fur);
    head.position.set(0, 0.56, 0.36);
    for (const sx of [-0.14, 0.14]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), fur);
      ear.position.set(sx, 0.78, 0.36);
      root.add(ear);
    }
    tailPivot.position.set(0, 0.42, -0.32);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.52, 6), fur);
    tail.position.set(0, 0.22, -0.1);
    tail.rotation.x = -0.5;
    tailPivot.add(tail);
    root.add(body, head, tailPivot);
    return { root, tailPivot };
  }

  if (petId === 'dog') {
    const fur = createSoftMat(0xc48a4c);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.82), fur);
    body.position.y = 0.38;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.08, 9),
      createSoftMat(0xd94841)
    );
    collar.position.set(0, 0.54, 0.32);
    collar.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 9, 9), fur);
    head.position.set(0, 0.66, 0.44);
    for (const sx of [-0.22, 0.22]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.18), MAT.bark);
      ear.position.set(sx, 0.64, 0.4);
      root.add(ear);
    }
    tailPivot.position.set(0, 0.52, -0.4);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.46, 6), fur);
    tail.position.set(0, 0.18, -0.1);
    tail.rotation.x = -0.6;
    tailPivot.add(tail);
    root.add(body, collar, head, tailPivot);
    return { root, tailPivot };
  }

  return null;
}

function createLootMesh(type) {
  const root = new THREE.Group();
  const ring = new THREE.Mesh(GEO.lootRing, MAT.rings[type] || MAT.rings.coin);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  root.add(ring);

  const model = new THREE.Group();
  root.add(model);

  if (type === 'chest') {
    const body = new THREE.Mesh(GEO.chestBody, MAT.chestWood);
    body.position.y = 0.31;
    const lid = new THREE.Mesh(GEO.chestLid, MAT.chestLid);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.62;
    const lock = new THREE.Mesh(GEO.chestLock, MAT.gold);
    lock.position.set(0, 0.56, 0.36);
    model.add(body, lid, lock);
  } else if (type === 'copper') {
    const ore = new THREE.Mesh(GEO.ore, MAT.copperOre);
    ore.position.y = 0.68;
    model.add(ore);
  } else if (type === 'coin') {
    const coin = new THREE.Mesh(GEO.coin, MAT.coin);
    coin.rotation.z = Math.PI / 2;
    coin.position.y = 0.72;
    model.add(coin);
  } else if (type === 'golden_wheat') {
    const sheaf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.26, 1.25, 8),
      MAT.coin
    );
    sheaf.position.y = 0.78;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.14, 8),
      MAT.chestWood
    );
    band.position.y = 0.65;
    model.add(sheaf, band);
  } else if (type === 'raw_ore') {
    const nugget = new THREE.Mesh(GEO.ore, MAT.copperOre);
    nugget.scale.setScalar(1.35);
    nugget.position.y = 0.8;
    const glint = new THREE.Mesh(GEO.bloom, MAT.pollen);
    glint.position.set(0.35, 1.22, 0.2);
    model.add(nugget, glint);
  } else if (type === 'star_mushroom') {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.75, 7),
      createSoftMat(0xfff0fa)
    );
    stem.position.y = 0.42;
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 0.55, 9),
      new THREE.MeshStandardMaterial({
        color: 0xff6be0,
        emissive: 0x8f1f78,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        flatShading: true,
      })
    );
    cap.position.y = 0.92;
    model.add(stem, cap);
  } else if (type === 'golden_key') {
    const keyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x92400e, emissiveIntensity: 0.55, metalness: 0.85, roughness: 0.18 });
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 14), keyMat);
    bow.position.set(0, 1.08, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.68, 6), keyMat);
    shaft.position.set(0, 0.52, 0);
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), keyMat);
    tooth1.position.set(0.12, 0.34, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.08), keyMat);
    tooth2.position.set(0.1, 0.5, 0);
    model.add(bow, shaft, tooth1, tooth2);
  } else if (type === 'vault_chest') {
    const archMat = createSoftMat(0xf59e0b, 0.35, 0.55);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.2, 0.26), archMat);
    postL.position.set(-1.15, 1.1, -0.3);
    const postR = postL.clone();
    postR.position.x = 1.15;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.34), archMat);
    beam.position.set(0, 2.22, -0.3);
    const body = new THREE.Mesh(GEO.chestBody, new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.45, metalness: 0.35 }));
    body.scale.setScalar(1.22);
    body.position.y = 0.4;
    const lid = new THREE.Mesh(GEO.chestLid, MAT.gold);
    lid.scale.setScalar(1.22);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.74;
    const lock = new THREE.Mesh(GEO.chestLock, new THREE.MeshBasicMaterial({ color: 0xf43f5e }));
    lock.position.set(0, 0.56, 0.48);
    model.add(postL, postR, beam, body, lid, lock);
  } else if (type === 'diamond_chest') {
    const body = new THREE.Mesh(GEO.chestBody, new THREE.MeshStandardMaterial({ color: 0x0e7490, emissive: 0x155e75, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.75 }));
    body.scale.setScalar(1.18);
    body.position.y = 0.38;
    const lid = new THREE.Mesh(GEO.chestLid, new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.8 }));
    lid.scale.setScalar(1.18);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.72;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    gem.position.set(0, 1.38, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 10, 8), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.28, depthWrite: false }));
    pillar.position.y = 5.2;
    model.add(body, lid, gem, pillar);
  } else if (type === 'goldrush_star') {
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), starMat);
    s1.position.y = 0.92;
    const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    s2.rotation.y = Math.PI / 4;
    s2.position.y = 0.92;
    model.add(s1, s2);
  } else if (type === 'wood') {
    for (const [x, y] of [[-0.18, 0.26], [0.18, 0.26], [0, 0.52]]) {
      const log = new THREE.Mesh(GEO.log, MAT.woodLog);
      log.rotation.z = Math.PI / 2;
      log.position.set(x, y, 0);
      model.add(log);
    }
  } else {
    const stone = new THREE.Mesh(GEO.stone, MAT.stone);
    stone.position.y = 0.52;
    model.add(stone);
  }

  return { root, model, ring };
}

export function createLootWorld3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x82d2f8);
  scene.fog = new THREE.FogExp2(0xdff5ff, 0.013);

  const camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 140);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfffff2, 0x82c45e, 1.38));
  const morningSun = new THREE.DirectionalLight(0xfff8dc, 1.5);
  morningSun.position.set(22, 34, 22);
  scene.add(morningSun);

  const groundMat = createSoftMat(0x7ecc62, 0.9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const lastBeacon = new THREE.Mesh(GEO.beacon, MAT.beacon);
  lastBeacon.position.y = 8;
  lastBeacon.visible = false;
  scene.add(lastBeacon);

  const sniffArrow = new THREE.Group();
  const arrowCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.55, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd54f })
  );
  arrowCone.rotation.x = Math.PI / 2;
  arrowCone.position.set(0, 1.35, 0.45);
  sniffArrow.add(arrowCone);
  sniffArrow.visible = false;
  scene.add(sniffArrow);

  let currentNodes = [];
  let pathClearedNotified = false;
  let fireflies = [];
  let boosts = [];
  let bouncePads = [];
  let goldenPig = null;
  let hasGoldenKey = false;
  let comboCount = 0;
  let comboTimer = 0;
  let goldRushTimer = 0;
  let jumpY = 0;
  let jumpVel = 0;
  let player = createExplorerMesh();
  scene.add(player.root);
  let pet = null;

  let currentPickupBoost = 0;
  let currentSniffRange = 0;
  let currentPetId = 'none';
  let currentPetName = '';
  let currentAutoLoot = null;
  let petLootCooldown = 0.25;
  let petTrailTimer = 0;
  let petTargetItem = null;
  let currentSpeedMult = 1.0;
  let boostTimer = 0;

  const lootItems = [];
  const particles = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  let running = false;
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let moveX = 0;
  let moveZ = 0;
  let velX = 0;
  let velZ = 0;
  const TRAIL_PAD = 0.35;

  function findClosestNode(x, z) {
    let best = null;
    let minMargin = Infinity;
    for (const node of currentNodes) {
      const margin = Math.hypot(x - node.x, z - node.z) - node.r;
      if (margin < minMargin) {
        minMargin = margin;
        best = node;
      }
    }
    return { node: best, margin: minMargin };
  }

  function clampSmoothToTrail(x, z) {
    const { node, margin } = findClosestNode(x, z);
    if (!node) return { x: 0, z: 0 };
    if (margin <= -TRAIL_PAD) return { x, z };
    const dx = x - node.x;
    const dz = z - node.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const maxAllowed = Math.max(0.5, node.r - TRAIL_PAD);
    return {
      x: node.x + (dx / dist) * maxAllowed,
      z: node.z + (dz / dist) * maxAllowed,
    };
  }

  function clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  function buildFreshForest(districtId = 'solenga', activeQuestItems = []) {
    clearGroup(worldGroup);
    fireflies = [];
    boosts = [];
    bouncePads = [];
    goldenPig = null;
    hasGoldenKey = false;
    comboCount = 0;
    comboTimer = 0;
    goldRushTimer = 0;
    jumpY = 0;
    jumpVel = 0;
    pathClearedNotified = false;
    lastBeacon.visible = false;

    while (lootItems.length > 0) {
      const old = lootItems.pop();
      scene.remove(old.root);
    }

    const district = getDistrictById(districtId);
    const shouldSpawnQuestItem = activeQuestItems.includes(district.questItemId);

    scene.background = new THREE.Color(district.sky);
    scene.fog = new THREE.FogExp2(district.fog, 0.013);
    groundMat.color.setHex(district.ground);

    const shoulderMat = createSoftMat(district.shoulder);
    const pathMat = createSoftMat(district.path);
    const treeMats = district.treeColors.map((c) => createSoftMat(c));

    const layout = generateLoopWorld(district, shouldSpawnQuestItem);
    currentNodes = layout.nodes;

    for (let i = 0; i < currentNodes.length; i += 1) {
      const node = currentNodes[i];
      if (i % 2 === 0 || node.r > 4.8) {
        const shoulder = new THREE.Mesh(GEO.circleUnit, shoulderMat);
        shoulder.scale.set(node.r + 0.72, node.r + 0.72, 1);
        shoulder.rotation.x = -Math.PI / 2;
        shoulder.position.set(node.x, 0.015, node.z);
        worldGroup.add(shoulder);
      }
      const disc = new THREE.Mesh(GEO.circleUnit, pathMat);
      disc.scale.set(node.r, node.r, 1);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(node.x, 0.032, node.z);
      worldGroup.add(disc);
    }

    // Fartssopp (⚡ turbo-boost i svingene!)
    for (const bp of layout.boostSpots) {
      if (!bp) continue;
      const cap = new THREE.Mesh(GEO.boostCap, MAT.boost);
      cap.position.set(bp.x, 0.12, bp.z);
      worldGroup.add(cap);
      boosts.push({ x: bp.x, z: bp.z, mesh: cap, cooldown: 0 });
    }

    // Lykter langs løkkene
    for (const lp of layout.lanternSpots) {
      if (!lp) continue;
      const g = new THREE.Group();
      const post = new THREE.Mesh(GEO.lanternPost, MAT.lanternPost);
      post.position.y = 0.9;
      const bulb = new THREE.Mesh(GEO.lanternBulb, MAT.lanternBulb);
      bulb.position.y = 1.88;
      g.add(post, bulb);
      g.position.set(lp.x, 0, lp.z);
      worldGroup.add(g);
    }

    // Rask, fargerik skog som rammer inn alle løkkene
    for (let i = 0; i < currentNodes.length; i += 2) {
      const n = currentNodes[i];
      for (let k = 0; k < 3; k += 1) {
        const angle = Math.random() * Math.PI * 2;
        const dist = n.r + 1.2 + Math.random() * 4.5;
        const tx = n.x + Math.cos(angle) * dist;
        const tz = n.z + Math.sin(angle) * dist;

        const check = findClosestNode(tx, tz);
        if (check.margin < 0.85) continue;

        const scale = 0.85 + Math.random() * 0.7;
        const tMat = treeMats[Math.floor(Math.random() * treeMats.length)];
        if (check.margin < 1.9 && Math.random() < 0.48) {
          if (Math.random() < 0.55) {
            const fl = new THREE.Group();
            const st = new THREE.Mesh(GEO.stem, MAT.flowerStem);
            st.position.y = 0.14;
            const bl = new THREE.Mesh(GEO.bloom, MAT.flowers[Math.floor(Math.random() * MAT.flowers.length)]);
            bl.position.y = 0.32;
            fl.add(st, bl);
            fl.position.set(tx, 0, tz);
            worldGroup.add(fl);
          } else {
            const cr = new THREE.Mesh(GEO.crystal, Math.random() < 0.5 ? MAT.crystalBlue : MAT.crystalPurple);
            cr.scale.set(0.7, 1.7, 0.7);
            cr.position.set(tx, 0.8, tz);
            worldGroup.add(cr);
          }
        } else if (Math.random() < 0.58) {
          const pine = new THREE.Group();
          const tr = new THREE.Mesh(GEO.trunk, MAT.bark);
          tr.position.y = 0.75;
          const c1 = new THREE.Mesh(GEO.cone1, tMat);
          c1.position.y = 1.9;
          const c2 = new THREE.Mesh(GEO.cone2, tMat);
          c2.position.y = 2.82;
          const c3 = new THREE.Mesh(GEO.cone3, tMat);
          c3.position.y = 3.74;
          pine.add(tr, c1, c2, c3);
          pine.scale.setScalar(scale);
          pine.position.set(tx, 0, tz);
          worldGroup.add(pine);
        } else {
          const tree = new THREE.Group();
          const tr = new THREE.Mesh(GEO.leafTrunk, MAT.barkLight);
          tr.position.y = 0.9;
          const cr = new THREE.Mesh(GEO.crown, tMat);
          cr.scale.set(1.08, 0.92, 1.05);
          cr.position.y = 2.65;
          tree.add(tr, cr);
          tree.scale.setScalar(scale * 0.92);
          tree.position.set(tx, 0, tz);
          worldGroup.add(tree);
        }
      }
    }

    // Gyldent solstøv
    for (let i = 0; i < 40; i += 1) {
      const node = currentNodes[Math.floor(Math.random() * currentNodes.length)];
      const mesh = new THREE.Mesh(GEO.pollen, MAT.pollen);
      const fx = node.x + (Math.random() - 0.5) * node.r * 1.4;
      const fz = node.z + (Math.random() - 0.5) * node.r * 1.4;
      const fy = 1.2 + Math.random() * 1.8;
      mesh.position.set(fx, fy, fz);
      worldGroup.add(mesh);
      fireflies.push({ mesh, bx: fx, by: fy, bz: fz, phase: Math.random() * Math.PI * 2 });
    }

    // Plasser loot
    for (const spot of layout.lootSpots) {
      const { root, model, ring } = createLootMesh(spot.type);
      root.position.set(spot.x, 0, spot.z);
      scene.add(root);
      lootItems.push({
        type: spot.type,
        x: spot.x,
        z: spot.z,
        root,
        model,
        ring,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Looting 2.0: Gullnøkkel + Låst Skattkammer + Gullrush-stjerne + sjelden Diamantkiste + Sprett-sopp + Løpende Gullgris!
    if (currentNodes.length >= 10) {
      const farNodes = currentNodes
        .filter((n) => Math.hypot(n.x, n.z) > 10)
        .sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
      const pickNode = (idx, fallbackIdx = 0) => farNodes[idx] || currentNodes[Math.min(currentNodes.length - 1, fallbackIdx)];
      const addSpecial = (type, node) => {
        if (!node) return;
        const { root, model, ring } = createLootMesh(type);
        root.position.set(node.x, 0, node.z);
        scene.add(root);
        lootItems.push({ type, x: node.x, z: node.z, root, model, ring, phase: Math.random() * Math.PI * 2 });
      };

      const keyNode = pickNode(0, 3);
      const vaultNode = pickNode(Math.floor(farNodes.length / 2), 6);
      const starNode = pickNode(Math.max(1, Math.floor(farNodes.length / 3)), 5);
      addSpecial('golden_key', keyNode);
      addSpecial('vault_chest', vaultNode);
      addSpecial('goldrush_star', starNode);
      if (Math.random() < 0.45) {
        addSpecial('diamond_chest', pickNode(Math.min(farNodes.length - 1, 2), 7));
      }

      // 3 sprett-sopp langs stiene for morsom utforskning!
      for (let i = 0; i < 3; i += 1) {
        const bn = currentNodes[Math.floor(((i + 1) * currentNodes.length) / 4)];
        if (!bn) continue;
        const g = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.35, 8), createSoftMat(0xfef3c7));
        stem.position.y = 0.17;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.24, 12), createSoftMat(0xef4444));
        cap.position.y = 0.42;
        for (let s = 0; s < 4; s += 1) {
          const sa = (s / 4) * Math.PI * 2;
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
          dot.position.set(Math.cos(sa) * 0.45, 0.54, Math.sin(sa) * 0.45);
          g.add(dot);
        }
        g.add(stem, cap);
        g.position.set(bn.x + 1.0, 0, bn.z - 0.8);
        worldGroup.add(g);
        bouncePads.push({ mesh: g, x: bn.x + 1.0, z: bn.z - 0.8, cooldown: 0 });
      }

      // Løpende Gullgris som piler av gårde når du nærmer deg — fang den for +30 🪙!
      const pigNode = pickNode(Math.min(farNodes.length - 1, 1), 4);
      if (pigNode) {
        const pg = new THREE.Group();
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.65 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 1.08), goldMat);
        body.position.y = 0.52;
        const snout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.2), createSoftMat(0xfde047));
        snout.position.set(0, 0.48, 0.6);
        const earL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), goldMat);
        earL.position.set(-0.24, 0.88, 0.34);
        const earR = earL.clone();
        earR.position.x = 0.24;
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: 0x111827 }));
        eyeL.position.set(-0.18, 0.62, 0.55);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.18;
        pg.add(body, snout, earL, earR, eyeL, eyeR);
        pg.position.set(pigNode.x, 0, pigNode.z);
        worldGroup.add(pg);
        goldenPig = {
          mesh: pg,
          x: pigNode.x,
          z: pigNode.z,
          nodeIdx: Math.floor(Math.random() * currentNodes.length),
          alive: true,
        };
      }
    }
  }

  const sharedParticleMats = new Map();
  function spawnBurst(x, y, z, color, count = 10) {
    let mat = sharedParticleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      sharedParticleMats.set(color, mat);
    }
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(GEO.particle, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 3;
      particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 3 + Math.random() * 3,
        vz: Math.sin(a) * spd,
        life: 0.45,
      });
    }
  }

  function checkAllLootCollected() {
    if (pathClearedNotified) return;
    if (lootItems.length === 0) {
      pathClearedNotified = true;
      lastBeacon.visible = false;
      if (callbacks.onPathCleared) callbacks.onPathCleared();
    }
  }

  function getComboMult() {
    if (comboCount >= 8) return 5;
    if (comboCount >= 5) return 3;
    if (comboCount >= 3) return 2;
    return 1;
  }

  function spawnGoldRushCoins() {
    for (let i = 0; i < 6; i += 1) {
      const n = currentNodes[Math.floor(Math.random() * currentNodes.length)];
      if (!n) continue;
      const cx = n.x + (Math.random() - 0.5) * n.r * 0.9;
      const cz = n.z + (Math.random() - 0.5) * n.r * 0.9;
      const { root, model, ring } = createLootMesh('coin');
      root.position.set(cx, 0, cz);
      scene.add(root);
      lootItems.push({ type: 'coin', x: cx, z: cz, root, model, ring, phase: Math.random() * Math.PI * 2 });
      spawnBurst(cx, 0.9, cz, 0xfef08a, 6);
    }
  }

  function collectAtIndex(idx) {
    const item = lootItems[idx];
    if (!item) return null;
    if (item.type === 'vault_chest' && !hasGoldenKey) {
      if (callbacks.onEvent) callbacks.onEvent({ type: 'vault_locked' });
      spawnBurst(item.x, 0.9, item.z, 0xf43f5e, 6);
      return null;
    }

    if (comboTimer > 0) comboCount += 1;
    else comboCount = 1;
    comboTimer = 4.8;
    const mult = getComboMult();

    if (item.type === 'golden_key') {
      hasGoldenKey = true;
      spawnBurst(item.x, 1.0, item.z, 0xfacc15, 18);
      if (callbacks.onEvent) callbacks.onEvent({ type: 'key_found' });
    } else if (item.type === 'goldrush_star') {
      goldRushTimer = 15.0;
      boostTimer = Math.max(boostTimer, 4.0);
      spawnGoldRushCoins();
      spawnBurst(item.x, 1.1, item.z, 0xfef08a, 20);
      if (callbacks.onEvent) callbacks.onEvent({ type: 'goldrush_start' });
    } else if (item.type === 'vault_chest') {
      spawnBurst(item.x, 1.2, item.z, 0xfacc15, 24);
    } else if (item.type === 'diamond_chest') {
      spawnBurst(item.x, 1.2, item.z, 0x22d3ee, 24);
    } else {
      spawnBurst(item.x, 0.8, item.z, item.type === 'chest' ? 0xffd54f : 0xffe49e, mult >= 3 ? 16 : 12);
    }

    scene.remove(item.root);
    lootItems.splice(idx, 1);
    setTimeout(checkAllLootCollected, 180);
    return { type: item.type, combo: comboCount, mult };
  }

  function collectNearest() {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < lootItems.length; i += 1) {
      const d = Math.hypot(
        player.root.position.x - lootItems[i].x,
        player.root.position.z - lootItems[i].z
      );
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && bestDist <= COLLECT_DISTANCE + currentPickupBoost) {
      return collectAtIndex(bestIdx);
    }
    return null;
  }

  function handlePointerClick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    for (let i = 0; i < lootItems.length; i += 1) {
      const hits = raycaster.intersectObject(lootItems[i].root, true);
      if (hits.length > 0) {
        const d = Math.hypot(
          player.root.position.x - lootItems[i].x,
          player.root.position.z - lootItems[i].z
        );
        if (d <= 6.5) return collectAtIndex(i);
      }
    }
    return null;
  }

  function resize() {
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', resize);

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min((now - lastTime) / 1000, 0.033);
    lastTime = now;
    elapsed += dt;

    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    if (goldRushTimer > 0) goldRushTimer = Math.max(0, goldRushTimer - dt);
    if (comboTimer > 0) {
      comboTimer = Math.max(0, comboTimer - dt);
      if (comboTimer <= 0) comboCount = 0;
    }
    const activeSpeed = PLAYER_SPEED * currentSpeedMult * (goldRushTimer > 0 ? 1.5 : boostTimer > 0 ? 1.42 : 1.0);

    const len = Math.hypot(moveX, moveZ);
    const targetVX = len > 0.01 ? (moveX / len) * activeSpeed : 0;
    const targetVZ = len > 0.01 ? (moveZ / len) * activeSpeed : 0;
    const accel = Math.min(1, dt * 16);
    velX += (targetVX - velX) * accel;
    velZ += (targetVZ - velZ) * accel;

    if (Math.hypot(velX, velZ) > 0.08) {
      const clamped = clampSmoothToTrail(
        player.root.position.x + velX * dt,
        player.root.position.z + velZ * dt
      );
      player.root.position.x = clamped.x;
      player.root.position.z = clamped.z;

      const targetAngle = Math.atan2(velX, velZ);
      let diff = targetAngle - player.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.root.rotation.y += diff * Math.min(1, dt * 14);

      if (player.hasHorse && player.horseMount) {
        const gallop = elapsed * 14 * currentSpeedMult;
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
        const walk = elapsed * 13 * currentSpeedMult;
        player.leftLeg.rotation.x = Math.sin(walk) * 0.52;
        player.rightLeg.rotation.x = -Math.sin(walk) * 0.52;
        player.bodyGroup.position.y = Math.abs(Math.sin(walk)) * 0.11;
      }

      if (boostTimer > 0 && Math.random() < 0.45) {
        spawnBurst(player.root.position.x, 0.3, player.root.position.z, 0x00f0ff, 1);
      }
    } else {
      player.leftLeg.rotation.x *= 0.85;
      player.rightLeg.rotation.x *= 0.85;
      player.bodyGroup.position.y = Math.sin(elapsed * 2.5) * 0.03;
    }

    // Sprett-sopp!
    for (const bp of bouncePads) {
      bp.cooldown = Math.max(0, bp.cooldown - dt);
      bp.mesh.scale.set(1, 1 + Math.sin(elapsed * 4) * 0.06, 1);
      if (bp.cooldown <= 0 && jumpY <= 0.1 && Math.hypot(player.root.position.x - bp.x, player.root.position.z - bp.z) < 1.35) {
        bp.cooldown = 1.1;
        jumpVel = 9.5;
        spawnBurst(bp.x, 0.5, bp.z, 0xfef08a, 10);
        if (callbacks.onEvent) callbacks.onEvent({ type: 'bounce' });
      }
    }
    if (jumpY > 0 || jumpVel > 0) {
      jumpVel -= 22 * dt;
      jumpY = Math.max(0, jumpY + jumpVel * dt);
      if (jumpY <= 0) jumpVel = 0;
    }
    player.root.position.y = jumpY;

    // Løpende Gullgris!
    if (goldenPig && goldenPig.alive) {
      const distP = Math.hypot(player.root.position.x - goldenPig.x, player.root.position.z - goldenPig.z);
      if (distP < 1.95) {
        goldenPig.alive = false;
        worldGroup.remove(goldenPig.mesh);
        spawnBurst(goldenPig.x, 0.8, goldenPig.z, 0xfacc15, 24);
        if (callbacks.onEvent) callbacks.onEvent({ type: 'golden_pig' });
      } else {
        const fleeSpeed = distP < 7.5 ? 8.2 : 3.2;
        const targetNode = currentNodes[goldenPig.nodeIdx % currentNodes.length];
        if (targetNode) {
          const dx = targetNode.x - goldenPig.x;
          const dz = targetNode.z - goldenPig.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.2) {
            goldenPig.nodeIdx = (goldenPig.nodeIdx + 1 + Math.floor(Math.random() * 2)) % currentNodes.length;
          } else {
            goldenPig.x += (dx / d) * fleeSpeed * dt;
            goldenPig.z += (dz / d) * fleeSpeed * dt;
            goldenPig.mesh.rotation.y = Math.atan2(dx, dz);
          }
        }
        goldenPig.mesh.position.set(goldenPig.x, Math.abs(Math.sin(elapsed * (distP < 7.5 ? 18 : 10))) * 0.28, goldenPig.z);
      }
    }

    // Sjekk fartssopp
    for (const b of boosts) {
      b.cooldown = Math.max(0, b.cooldown - dt);
      b.mesh.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.08);
      if (b.cooldown <= 0 && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 1.55) {
        b.cooldown = 5;
        boostTimer = 2.8;
        spawnBurst(b.x, 0.4, b.z, 0x00f0ff, 10);
      }
    }

    // Vis gyllen lysstråle på de siste 1–2 tingene så du slipper å lete i blinde!
    if (lootItems.length > 0 && lootItems.length <= 2) {
      const target = lootItems[0];
      lastBeacon.visible = true;
      lastBeacon.position.set(target.x, 8, target.z);
    } else {
      lastBeacon.visible = false;
    }

    for (const f of fireflies) {
      f.mesh.position.x = f.bx + Math.sin(elapsed * 1.1 + f.phase) * 0.45;
      f.mesh.position.y = f.by + Math.sin(elapsed * 1.8 + f.phase) * 0.35;
      f.mesh.position.z = f.bz + Math.cos(elapsed * 0.9 + f.phase) * 0.45;
    }

    let nearestIdx = -1;
    let nearestDist = Infinity;
    for (let i = 0; i < lootItems.length; i += 1) {
      const item = lootItems[i];
      item.model.rotation.y += dt * 1.4;
      item.model.position.y = Math.sin(elapsed * 3.0 + item.phase) * 0.1;
      const d = Math.hypot(player.root.position.x - item.x, player.root.position.z - item.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = i;
      }
    }
    for (let i = 0; i < lootItems.length; i += 1) {
      const isNear = i === nearestIdx && nearestDist <= COLLECT_DISTANCE + currentPickupBoost;
      lootItems[i].ring.scale.setScalar(isNear ? 1.28 : 1.0);
      lootItems[i].ring.material.opacity = isNear ? 1.0 : 0.65;
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vy -= 10 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.6));
    }

    // Kjæledyr: følger deg, snuser etter kister OG looter selv (hunden mer enn katten!)
    if (pet) {
      const isHappy = currentSniffRange > 0;
      const px = player.root.position.x;
      const pz = player.root.position.z;

      if (petLootCooldown > 0) petLootCooldown = Math.max(0, petLootCooldown - dt);
      if (petTrailTimer > 0) petTrailTimer = Math.max(0, petTrailTimer - dt);

      // Valider nåværende loot-mål eller finn et nytt innen rekkevidde
      if (petTargetItem) {
        const stillThere = lootItems.includes(petTargetItem);
        const distFromPlayer = Math.hypot(petTargetItem.x - px, petTargetItem.z - pz);
        if (!stillThere || !currentAutoLoot || distFromPlayer > currentAutoLoot.range + 16.0) {
          petTargetItem = null;
        }
      }

      if (isHappy && currentAutoLoot && !petTargetItem && petLootCooldown <= 0 && lootItems.length > 0) {
        let best = null;
        let bestScore = Infinity;
        for (const item of lootItems) {
          const isSpecial = item.type === 'chest' || item.type === 'golden_wheat' || item.type === 'raw_ore' || item.type === 'star_mushroom';
          if (isSpecial && !currentAutoLoot.canLootSpecial) continue;
          const dPlayer = Math.hypot(item.x - px, item.z - pz);
          if (dPlayer > currentAutoLoot.range) continue;
          const dPet = Math.hypot(item.x - pet.root.position.x, item.z - pet.root.position.z);
          // Hunden prioriterer kister og oppdragsting litt ekstra!
          const priorityBonus = isSpecial ? -4.5 : item.type === 'coin' ? -1.5 : 0;
          const score = dPet + priorityBonus;
          if (score < bestScore) {
            bestScore = score;
            best = item;
          }
        }
        petTargetItem = best;
      }

      if (petTargetItem && currentAutoLoot) {
        const dx = petTargetItem.x - pet.root.position.x;
        const dz = petTargetItem.z - pet.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 1.75) {
          const idx = lootItems.indexOf(petTargetItem);
          const pickedItem = petTargetItem;
          petTargetItem = null;
          petLootCooldown = currentAutoLoot.cooldown;
          if (idx >= 0) {
            const collected = collectAtIndex(idx);
            if (collected) {
              spawnBurst(
                pickedItem.x,
                0.95,
                pickedItem.z,
                currentPetId === 'dog' ? 0x4ade80 : 0xffb703,
                12
              );
              if (callbacks.onPetCollect) {
                callbacks.onPetCollect({
                  type: collected.type,
                  petId: currentPetId,
                  petName: currentPetName,
                });
              }
            }
          }
        } else {
          const step = Math.min(dist, currentAutoLoot.speed * dt);
          pet.root.position.x += (dx / dist) * step;
          pet.root.position.z += (dz / dist) * step;
          pet.root.rotation.y = Math.atan2(dx, dz);
          pet.root.position.y = Math.abs(Math.sin(elapsed * 16)) * 0.22;
          if (petTrailTimer <= 0) {
            petTrailTimer = currentPetId === 'dog' ? 0.14 : 0.22;
            spawnBurst(
              pet.root.position.x,
              0.35,
              pet.root.position.z,
              currentPetId === 'dog' ? 0x4ade80 : 0xffb703,
              2
            );
          }
        }
      } else {
        const tx = px - Math.sin(player.root.rotation.y) * 1.65;
        const tz = pz - Math.cos(player.root.rotation.y) * 1.65;
        const pdx = tx - pet.root.position.x;
        const pdz = tz - pet.root.position.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 0.25) {
          const rate = isHappy ? 7.2 : 3.2;
          pet.root.position.x += pdx * Math.min(1, dt * rate);
          pet.root.position.z += pdz * Math.min(1, dt * rate);
          pet.root.rotation.y = Math.atan2(pdx, pdz);
          pet.root.position.y = isHappy ? Math.abs(Math.sin(elapsed * 9)) * 0.12 : 0;
        } else {
          pet.root.position.y = isHappy ? Math.sin(elapsed * 3) * 0.03 : 0;
        }
      }
      pet.tailPivot.rotation.z = Math.sin(elapsed * (isHappy ? (petTargetItem ? 18 : 12) : 4)) * (isHappy ? 0.42 : 0.12);

      if (isHappy) {
        let bestChest = null;
        let bestDist = currentSniffRange;
        for (const item of lootItems) {
          const isGoal = hasGoldenKey ? item.type === 'vault_chest' : (item.type === 'golden_key' || item.type === 'diamond_chest' || item.type === 'chest');
          if (!isGoal) continue;
          const d = Math.hypot(item.x - pet.root.position.x, item.z - pet.root.position.z);
          if (d < bestDist) {
            bestDist = d;
            bestChest = item;
          }
        }
        if (bestChest) {
          sniffArrow.visible = true;
          sniffArrow.position.set(pet.root.position.x, Math.sin(elapsed * 5) * 0.08, pet.root.position.z);
          sniffArrow.rotation.y = Math.atan2(
            bestChest.x - pet.root.position.x,
            bestChest.z - pet.root.position.z
          );
        } else {
          sniffArrow.visible = false;
        }
      } else {
        sniffArrow.visible = false;
      }
    } else {
      sniffArrow.visible = false;
    }

    const cx = player.root.position.x;
    const cz = player.root.position.z;
    camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 6);
    camera.position.y += (8.0 - camera.position.y) * Math.min(1, dt * 6);
    camera.position.z += (cz + 9.2 - camera.position.z) * Math.min(1, dt * 6);
    camera.lookAt(cx, 0.9, cz - 2.6);

    renderer.render(scene, camera);
  }

  function start({
    appearance,
    equipped = {},
    speedMultiplier = 1.0,
    activePet = 'none',
    petName = '',
    pickupBoost = 0,
    sniffRange = 0,
    autoLoot = null,
    districtId = 'solenga',
    activeQuestItems = [],
  } = {}) {
    buildFreshForest(districtId, activeQuestItems);

    scene.remove(player.root);
    currentSpeedMult = speedMultiplier || 1.0;
    player = createExplorerMesh(appearance, equipped);
    player.root.position.set(0, 0, 0);
    player.root.rotation.y = Math.PI;
    scene.add(player.root);

    if (pet) {
      scene.remove(pet.root);
      pet = null;
    }
    currentPetId = activePet || 'none';
    currentPetName = petName || '';
    currentPickupBoost = pickupBoost;
    currentSniffRange = sniffRange;
    currentAutoLoot = autoLoot || null;
    petLootCooldown = 0.25;
    petTrailTimer = 0;
    petTargetItem = null;
    const createdPet = createLootPetMesh(activePet);
    if (createdPet) {
      if (currentPetName) {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 64;
        const cx = c.getContext('2d');
        cx.fillStyle = 'rgba(15, 118, 110, 0.9)';
        cx.beginPath();
        cx.roundRect(12, 8, 232, 48, 20);
        cx.fill();
        cx.strokeStyle = '#ffffff';
        cx.lineWidth = 4;
        cx.stroke();
        cx.fillStyle = '#ffffff';
        cx.font = 'bold 28px system-ui, sans-serif';
        cx.textAlign = 'center';
        cx.textBaseline = 'middle';
        cx.fillText(currentPetName.slice(0, 14), 128, 33);
        const tex = new THREE.CanvasTexture(c);
        const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
        tag.scale.set(1.75, 0.44, 1);
        tag.position.set(0, 1.32, 0);
        createdPet.root.add(tag);
      }
      createdPet.root.position.set(-1.5, 0, 1.2);
      scene.add(createdPet.root);
      pet = createdPet;
    }
    sniffArrow.visible = false;

    camera.position.set(0, 8.0, 9.2);
    camera.lookAt(0, 0.9, -2.6);
    moveX = 0;
    moveZ = 0;
    velX = 0;
    velZ = 0;
    boostTimer = 0;
    running = true;
    resize();
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setMovement(dx, dz) {
    moveX = dx;
    moveZ = dz;
  }

  function getSnapshot() {
    return {
      playerX: player.root.position.x,
      playerZ: player.root.position.z,
      remainingCount: lootItems.length,
      nodes: currentNodes,
      items: lootItems.map((i) => ({ x: i.x, z: i.z, type: i.type })),
      combo: comboCount,
      comboMult: getComboMult(),
      hasKey: hasGoldenKey,
      goldRushSec: Math.ceil(goldRushTimer),
      pigActive: Boolean(goldenPig && goldenPig.alive),
    };
  }

  return {
    start,
    stop,
    setMovement,
    collectNearest,
    handlePointerClick,
    getSnapshot,
    isRunning: () => running,
  };
}
