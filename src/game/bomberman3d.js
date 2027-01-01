// 💥 Bomberman 3D — Klassisk retro 3D-arena (kun ekte spillere eller alene!)
// - Bruker NØYAKTIG samme karakterbygger som resten av spillet (characterMesh.js, ingen dyr/hest inne).
// - Kongeblått rutenett, skråstilte smaragdgrønne fastblokker, knallrøde murstein med hvit mørtel,
//   blanke svarte bomber med gnistrende lunte og glødende hvit-gule kjedereaksjons-eksplosjoner!
// - INGEN boter! Spill multiplayer med opptil 8 ekte spillere, eller alene til alle de røde blokkene er borte!
// - Belønning: +20 mynter per kill + seiersbonus (multiplayer), eller +30 mynter & +30 XP for å rydde alle blokkene alene!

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

const FUSE_SEC = 2.25;
const FLAME_SEC = 0.52;

// 8 startplasser ytterst langs det blå rutenettet (ingen ytre grønn ramme!)
const SPAWN_SLOTS = [
  { col: 0, row: 1, safe: [[0, 0], [1, 0], [0, 1]] },
  { col: 14, row: 13, safe: [[14, 14], [13, 14], [14, 13]] },
  { col: 14, row: 1, safe: [[14, 0], [13, 0], [14, 1]] },
  { col: 0, row: 13, safe: [[0, 14], [1, 14], [0, 13]] },
  { col: 7, row: 0, safe: [[6, 0], [7, 0], [8, 0]] },
  { col: 7, row: 14, safe: [[6, 14], [7, 14], [8, 14]] },
  { col: 0, row: 7, safe: [[0, 6], [0, 7], [0, 8]] },
  { col: 14, row: 7, safe: [[14, 6], [14, 7], [14, 8]] },
];

// Runde 1: Klassiske ekstra grønne blokker og åpne blå lommer som i bildet
const ROUND1_EXTRA_WALLS = [
  [5, 0], [12, 1], [8, 4], [5, 6], [4, 7],
  [7, 8], [10, 8], [7, 10], [9, 10], [13, 10],
  [13, 12], [11, 14],
];
const ROUND1_OPEN_GAPS = [
  [0, 5], [0, 6], [14, 5], [14, 6],
  [0, 14], [1, 14], [5, 14], [6, 14], [9, 14], [10, 14], [14, 14],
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
  // Dyp kongeblå arkadebunn med svak piksel-/rutetekstur
  ctx.fillStyle = '#00009e';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      if ((x + y) % 16 === 0) {
        ctx.fillStyle = 'rgba(20, 40, 220, 0.22)';
        ctx.fillRect(x, y, 8, 8);
      } else {
        ctx.fillStyle = 'rgba(0, 0, 50, 0.18)';
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }
  ctx.strokeStyle = 'rgba(0, 0, 72, 0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);
  return new THREE.CanvasTexture(c);
}

function makeBrickTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Skarp hvit/lys mørtel som på bildet
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 4;
  const bh = 256 / rows;
  const bw = 128;
  for (let r = 0; r < rows; r += 1) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < 256 + bw; x += bw) {
      const shade = (r + Math.floor((x + bw) / bw)) % 2 === 0 ? '#d81e18' : '#bf1611';
      ctx.fillStyle = shade;
      ctx.fillRect(x + off + 5, r * bh + 5, bw - 10, bh - 10);
      // Lett topplys & bunnskygge på hver murstein
      ctx.fillStyle = 'rgba(255, 160, 140, 0.28)';
      ctx.fillRect(x + off + 5, r * bh + 5, bw - 10, 7);
      ctx.fillStyle = 'rgba(80, 0, 0, 0.28)';
      ctx.fillRect(x + off + 5, (r + 1) * bh - 12, bw - 10, 7);
    }
  }
  return new THREE.CanvasTexture(c);
}

function makeGreenBlockTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Base smaragdgrønn
  ctx.fillStyle = '#22a43b';
  ctx.fillRect(0, 0, 256, 256);

  // Skråstilt 3D-fas (lys lime topp/venstre, mørk skoggrønn bunn/høyre)
  const bevel = 28;
  // Topp
  ctx.fillStyle = '#73ee7d';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(256, 0); ctx.lineTo(256 - bevel, bevel); ctx.lineTo(bevel, bevel);
  ctx.closePath(); ctx.fill();
  // Venstre
  ctx.fillStyle = '#56d663';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(bevel, bevel); ctx.lineTo(bevel, 256 - bevel); ctx.lineTo(0, 256);
  ctx.closePath(); ctx.fill();
  // Høyre
  ctx.fillStyle = '#137a27';
  ctx.beginPath();
  ctx.moveTo(256, 0); ctx.lineTo(256, 256); ctx.lineTo(256 - bevel, 256 - bevel); ctx.lineTo(256 - bevel, bevel);
  ctx.closePath(); ctx.fill();
  // Bunn
  ctx.fillStyle = '#0c5c1d';
  ctx.beginPath();
  ctx.moveTo(0, 256); ctx.lineTo(bevel, 256 - bevel); ctx.lineTo(256 - bevel, 256 - bevel); ctx.lineTo(256, 256);
  ctx.closePath(); ctx.fill();

  // Indre flate med svak retro tekstur
  ctx.fillStyle = '#27b041';
  ctx.fillRect(bevel, bevel, 256 - bevel * 2, 256 - bevel * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(bevel + 10, bevel + 10, 120, 32);
  ctx.fillStyle = 'rgba(0, 60, 15, 0.12)';
  ctx.fillRect(bevel + 36, 256 - bevel - 44, 140, 30);

  // Tynn mørk ytterkant
  ctx.strokeStyle = '#094516';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);
  return new THREE.CanvasTexture(c);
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
  const label = String(text || '').slice(0, 14);
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 56;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(6, 6, 208, 44, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  let fs = 22;
  ctx.font = `bold ${fs}px system-ui, sans-serif`;
  while (ctx.measureText(label).width > 180 && fs > 14) {
    fs -= 2;
    ctx.font = `bold ${fs}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 110, 29, 184);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(1.75, 0.46, 1);
  return sp;
}

function createExactAvatar(appearance = {}, equipped = {}, tagText = '', tagColor = '#1e293b') {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Ingen hest eller dyr inne i Bomberman-arenaen!
  const safeEq = equipped && equipped.feet === 'horse' ? { ...equipped, feet: 'none' } : (equipped || {});
  const visual = buildCharacterVisual(appearance || {}, safeEq);
  visual.bodyGroup.scale.setScalar(0.76);
  root.add(visual.bodyGroup);

  if (tagText) {
    const tag = makeLabelSprite(tagText, tagColor);
    tag.position.set(0, 1.98, 0);
    root.add(tag);
  }
  return { root, body: visual.bodyGroup, leftLeg: visual.leftLeg, rightLeg: visual.rightLeg };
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
  scene.fog = new THREE.Fog(0x00006e, 46, 108);

  const camera = new THREE.PerspectiveCamera(46, 16 / 10, 0.1, 140);
  camera.position.set(0, 26.2, 13.2);
  camera.lookAt(0, 0, -0.35);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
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
  const wallMat = new THREE.MeshStandardMaterial({ map: greenBlockTex, roughness: 0.48, metalness: 0.08 });
  const wallCapMat = new THREE.MeshStandardMaterial({ map: greenBlockTex, color: 0xffffff, roughness: 0.36, metalness: 0.08 });
  const crateMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.65, metalness: 0.04 });
  const bombMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.18, metalness: 0.68 });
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
  let localActor = null;
  let nextBombSeq = 0;
  let matchTotalPlayers = 1;
  let initialBrickCount = 0;
  let currentRound = 1;
  let currentSeed = 0;
  let currentSlotConfigs = [];
  let roundTransitionTimer = null;
  let totalBricksClearedAllRounds = 0;

  function key(c, r) {
    return `${c},${r}`;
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
    initialBrickCount = 0;
  }

  function isSafeSpawnTile(c, r, usedSlots) {
    for (const s of usedSlots) {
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
    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 150),
      makeMat(0x00007a, 0.95, 0.0)
    );
    backdrop.rotation.x = -Math.PI / 2;
    backdrop.position.set(0, -1.25, 0);
    arenaGroup.add(backdrop);

    // Bygg selve 15×15 rutenettet (kongeblått gulv, skråstilte grønne fastblokker, knallrøde murstein med hvit mørtel!)
    grid = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(EMPTY));
    const floorA = new THREE.MeshStandardMaterial({ map: floorTex, color: 0x0a18b8, roughness: 0.85, metalness: 0.04 });
    const floorB = new THREE.MeshStandardMaterial({ map: floorTex, color: 0x061296, roughness: 0.88, metalness: 0.04 });
    const floorGeo = new THREE.BoxGeometry(TILE, 0.24, TILE);
    const pillarGeo = new THREE.BoxGeometry(TILE * 0.96, 1.18, TILE * 0.96);
    const capGeo = new THREE.BoxGeometry(TILE * 0.94, 0.1, TILE * 0.94);
    const brickGeo = new THREE.BoxGeometry(TILE * 0.95, 1.14, TILE * 0.95);

    const usedSlots = slotConfigs.map((cfg) => SPAWN_SLOTS[cfg.slotIdx % SPAWN_SLOTS.length]);

    // Ekstra grønne blokker og blå ytterlommer:
    // Runde 1 = klassisk oppsett fra referansebildet
    // Runde 2+ = tilfeldige nye plasseringer!
    const extraWallSet = new Set();
    const openGapSet = new Set();

    if (roundNum === 1) {
      for (const [wc, wr] of ROUND1_EXTRA_WALLS) {
        if (!isSafeSpawnTile(wc, wr, usedSlots)) extraWallSet.add(key(wc, wr));
      }
      for (const [gc, gr] of ROUND1_OPEN_GAPS) {
        openGapSet.add(key(gc, gr));
      }
    } else {
      const targetExtra = 10 + Math.floor(rng() * 6);
      let tries = 0;
      while (extraWallSet.size < targetExtra && tries < 400) {
        tries += 1;
        const wc = Math.floor(rng() * GRID_W);
        const wr = Math.floor(rng() * GRID_H);
        const isRegular = wr % 2 === 1 && wc % 2 === 1;
        if (isRegular || isSafeSpawnTile(wc, wr, usedSlots)) continue;
        // Hold umiddelbare naboer til hjørnespawns åpne for trygg start
        if (usedSlots.some((s) => Math.abs(s.col - wc) + Math.abs(s.row - wr) <= 2)) continue;
        extraWallSet.add(key(wc, wr));
      }
      const gapPairs = 4 + Math.floor(rng() * 3);
      for (let i = 0; i < gapPairs; i += 1) {
        const side = Math.floor(rng() * 4);
        const pos = 2 + Math.floor(rng() * (GRID_W - 5));
        if (side === 0) {
          openGapSet.add(key(0, pos));
          openGapSet.add(key(0, pos + 1));
        } else if (side === 1) {
          openGapSet.add(key(GRID_W - 1, pos));
          openGapSet.add(key(GRID_W - 1, pos + 1));
        } else if (side === 2) {
          openGapSet.add(key(pos, 0));
          openGapSet.add(key(pos + 1, 0));
        } else {
          openGapSet.add(key(pos, GRID_H - 1));
          openGapSet.add(key(pos + 1, GRID_H - 1));
        }
      }
    }

    for (let r = 0; r < GRID_H; r += 1) {
      for (let c = 0; c < GRID_W; c += 1) {
        const pos = gridToWorld(c, r);
        const tileMesh = new THREE.Mesh(floorGeo, (r + c) % 2 === 0 ? floorA : floorB);
        tileMesh.position.set(pos.x, -0.12, pos.z);
        arenaGroup.add(tileMesh);

        const k = key(c, r);
        const isPillar = r % 2 === 1 && c % 2 === 1;
        if (isPillar || extraWallSet.has(k)) {
          grid[r][c] = WALL;
          const p = new THREE.Mesh(pillarGeo, wallMat);
          p.position.set(pos.x, 0.59, pos.z);
          const cap = new THREE.Mesh(capGeo, wallCapMat);
          cap.position.set(pos.x, 1.21, pos.z);
          arenaGroup.add(p, cap);
          continue;
        }

        if (isSafeSpawnTile(c, r, usedSlots) || openGapSet.has(k)) continue;

        grid[r][c] = CRATE;
        const brick = new THREE.Mesh(brickGeo, crateMat);
        brick.position.set(pos.x, 0.57, pos.z);
        arenaGroup.add(brick);
        crateMeshes.set(k, brick);

        // Skjul power-ups & gullposer inni mursteinsblokkene!
        const roll = rng();
        if (roll < 0.11) powerUpPlan.set(k, 'bomb');
        else if (roll < 0.22) powerUpPlan.set(k, 'flame');
        else if (roll < 0.30) powerUpPlan.set(k, 'speed');
        else if (roll < 0.39) powerUpPlan.set(k, 'coins');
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
        targetX: pos.x,
        targetZ: pos.z,
        col: slot.col,
        row: slot.row,
        alive: true,
        maxBombs: prev ? prev.maxBombs : 1,
        range: prev ? prev.range : 2,
        speedLevel: prev ? prev.speedLevel : 0,
        activeBombs: 0,
        kills: prev ? prev.kills : 0,
        avatar,
      };
      actors.push(actor);
      if (actor.isLocal) localActor = actor;
    });
  }

  function makeGoldenPowerUpMesh(type) {
    const g = new THREE.Group();
    const goldBright = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.5, roughness: 0.18, metalness: 0.55 });
    const goldMain = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xeab308, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.6 });
    const goldDeep = new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0xca8a04, emissiveIntensity: 0.34, roughness: 0.28, metalness: 0.58 });
    const ivory = new THREE.MeshBasicMaterial({ color: 0xffffff });

    if (type === 'bomb') {
      // Gullbombe (+1 ekstra bombe) — helt i gull med lys glans og gnistrende lunte
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), goldMain);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.16, 12), goldBright);
      collar.position.y = 0.43;
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 8), goldBright);
      fuse.position.set(0.06, 0.56, 0);
      fuse.rotation.z = -0.45;
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), ivory);
      spark.position.set(0.13, 0.66, 0);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), ivory);
      shine.position.set(-0.19, 0.19, 0.31);
      shine.scale.set(0.75, 1.18, 0.42);
      const baseRim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.048, 6, 18), goldDeep);
      baseRim.rotation.x = Math.PI / 2;
      baseRim.position.y = -0.06;
      g.add(sphere, collar, fuse, spark, shine, baseRim);
    } else if (type === 'flame') {
      // Gullblad (lengre eksplosjonsrekkevidde) — spisst todelt gullblad med lys hvit midtribb
      const leaf = new THREE.Group();
      leaf.rotation.z = -0.62;
      leaf.rotation.x = -0.35;
      const shapeL = new THREE.Shape();
      shapeL.moveTo(0, 0.64);
      shapeL.quadraticCurveTo(-0.38, 0.14, 0, -0.56);
      shapeL.lineTo(0, 0.64);
      const shapeR = new THREE.Shape();
      shapeR.moveTo(0, 0.64);
      shapeR.quadraticCurveTo(0.38, 0.14, 0, -0.56);
      shapeR.lineTo(0, 0.64);
      const extCfg = { depth: 0.13, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.025, bevelSegments: 1 };
      const halfL = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeL, extCfg), goldBright);
      const halfR = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeR, extCfg), goldDeep);
      halfL.position.z = -0.065;
      halfR.position.z = -0.065;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.16, 0.22), ivory);
      rib.position.y = 0.03;
      leaf.add(halfL, halfR, rib);
      g.add(leaf);
    } else if (type === 'speed') {
      // Gullvinge (mer fart) — buet gullvinge i 3 lag med lyse gulltupper
      const wing = new THREE.Group();
      wing.rotation.x = -0.32;
      wing.scale.setScalar(1.12);
      const topFeather = new THREE.Shape();
      topFeather.moveTo(-0.46, -0.22);
      topFeather.quadraticCurveTo(-0.32, 0.34, 0.48, 0.42);
      topFeather.quadraticCurveTo(0.28, 0.12, -0.18, -0.02);
      topFeather.closePath();
      const midFeather = new THREE.Shape();
      midFeather.moveTo(-0.4, -0.24);
      midFeather.quadraticCurveTo(-0.1, 0.1, 0.42, 0.12);
      midFeather.quadraticCurveTo(0.18, -0.06, -0.22, -0.18);
      midFeather.closePath();
      const lowFeather = new THREE.Shape();
      lowFeather.moveTo(-0.36, -0.26);
      lowFeather.quadraticCurveTo(-0.08, -0.06, 0.3, -0.1);
      lowFeather.quadraticCurveTo(0.08, -0.24, -0.36, -0.26);
      const wCfg = { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.022, bevelSegments: 1 };
      const f1 = new THREE.Mesh(new THREE.ExtrudeGeometry(topFeather, wCfg), ivory);
      const f2 = new THREE.Mesh(new THREE.ExtrudeGeometry(midFeather, wCfg), goldBright);
      const f3 = new THREE.Mesh(new THREE.ExtrudeGeometry(lowFeather, wCfg), goldDeep);
      f1.position.z = -0.04;
      f2.position.z = -0.06;
      f3.position.z = -0.08;
      wing.add(f1, f2, f3);
      g.add(wing);
    } else {
      // Gullmynt (+6 mynter) — i rent skinnende gull
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.14, 18), goldMain);
      coin.rotation.x = Math.PI / 2 - 0.25;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 18), goldBright);
      inner.rotation.x = Math.PI / 2 - 0.25;
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), ivory);
      glint.position.set(-0.14, 0.16, 0.09);
      g.add(coin, inner, glint);
    }
    return g;
  }

  function spawnPowerUp(col, row, type) {
    const k = key(col, row);
    if (powerUps.has(k)) return;
    const pos = gridToWorld(col, row);
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const core = makeGoldenPowerUpMesh(type);
    core.position.y = 0.62;
    g.add(ring, core);
    arenaGroup.add(g);
    powerUps.set(k, { type, mesh: g, core, col, row });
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

  function dropBomb(actorId, forcedCol = null, forcedRow = null, forcedId = null, fromNetwork = false) {
    const actor = actors.find((a) => a.id === actorId);
    if (!actor || !actor.alive) return false;
    if (!fromNetwork && actor.activeBombs >= actor.maxBombs) return false;

    const col = forcedCol !== null ? forcedCol : worldToGrid(actor.x, actor.z).col;
    const row = forcedRow !== null ? forcedRow : worldToGrid(actor.x, actor.z).row;
    if (grid[row][col] !== EMPTY || getBombAt(col, row)) return false;

    const pos = gridToWorld(col, row);
    const bg = new THREE.Group();
    bg.position.set(pos.x, 0, pos.z);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), bombMat);
    sphere.position.y = 0.56;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.2, 10), bombMat);
    cap.position.y = 1.06;
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 6), makeMat(0x9ca3af, 0.8));
    fuse.position.set(0.08, 1.2, 0);
    fuse.rotation.z = -0.5;
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    spark.position.set(0.16, 1.32, 0);
    bg.add(sphere, cap, fuse, spark);
    arenaGroup.add(bg);

    const passThrough = new Set();
    actors.forEach((a) => {
      if (a.alive && Math.hypot(a.x - pos.x, a.z - pos.z) < TILE * 0.72) {
        passThrough.add(a.id);
      }
    });

    const bombId = forcedId || `${actor.id}-b-${nextBombSeq++}`;
    actor.activeBombs += 1;
    bombs.push({
      id: bombId,
      col,
      row,
      ownerId: actor.id,
      range: actor.range,
      fuse: FUSE_SEC,
      mesh: bg,
      sphere,
      spark,
      passThrough,
    });

    if (actor.isLocal && !fromNetwork && callbacks.onBomb) {
      callbacks.onBomb({ id: bombId, col, row, range: actor.range });
    }
    return true;
  }

  function addFlameTile(col, row, ownerId) {
    const pos = gridToWorld(col, row);
    const fg = new THREE.Group();
    fg.position.set(pos.x, 0, pos.z);
    // Sømløs hvit kjerne + lysende gul glød (akkurat som klassiske laserflammer!)
    const outer = new THREE.Mesh(new THREE.BoxGeometry(TILE * 1.02, 0.72, TILE * 1.02), flameOuterMat);
    outer.position.y = 0.36;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(TILE * 0.64, 0.92, TILE * 0.64), flameInnerMat);
    inner.position.y = 0.46;
    fg.add(outer, inner);
    arenaGroup.add(fg);
    flames.push({ col, row, timer: FLAME_SEC, mesh: fg, ownerId });
  }

  function detonateBomb(bomb) {
    const idx = bombs.indexOf(bomb);
    if (idx === -1) return;
    bombs.splice(idx, 1);
    arenaGroup.remove(bomb.mesh);

    const owner = actors.find((a) => a.id === bomb.ownerId);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    const wp = gridToWorld(bomb.col, bomb.row);
    spawnBurst(wp.x, 0.65, wp.z, 0xfef08a, 12);
    spawnBurst(wp.x, 0.9, wp.z, 0xffffff, 8);
    shakeTimer = Math.max(shakeTimer, 0.22);
    if (callbacks.onExplode) callbacks.onExplode();

    addFlameTile(bomb.col, bomb.row, bomb.ownerId);

    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dc, dr] of dirs) {
      for (let step = 1; step <= bomb.range; step += 1) {
        const nc = bomb.col + dc * step;
        const nr = bomb.row + dr * step;
        if (nc < 0 || nc >= GRID_W || nr < 0 || nr >= GRID_H) break;
        if (grid[nr][nc] === WALL) break;

        // Kjedereaksjon!
        const hitBomb = getBombAt(nc, nr);
        if (hitBomb) {
          hitBomb.fuse = Math.min(hitBomb.fuse, 0.04);
        }

        if (grid[nr][nc] === CRATE) {
          grid[nr][nc] = EMPTY;
          const k = key(nc, nr);
          const cm = crateMeshes.get(k);
          if (cm) {
            arenaGroup.remove(cm);
            crateMeshes.delete(k);
          }
          const cp = gridToWorld(nc, nr);
          spawnBurst(cp.x, 0.6, cp.z, 0xd81e18, 10);
          spawnBurst(cp.x, 0.75, cp.z, 0xffffff, 5);
          addFlameTile(nc, nr, bomb.ownerId);
          const pType = powerUpPlan.get(k);
          if (pType) {
            powerUpPlan.delete(k);
            spawnPowerUp(nc, nr, pType);
          }
          break;
        }
        addFlameTile(nc, nr, bomb.ownerId);
      }
    }
  }

  function killActor(victim, killerId) {
    if (!victim || !victim.alive) return;
    victim.alive = false;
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

    checkMatchEnd();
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
      carryStats.set(a.id, {
        maxBombs: a.maxBombs,
        range: a.range,
        speedLevel: a.speedLevel,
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
    const isSolo = matchTotalPlayers <= 1;
    if (isSolo) {
      if (crateMeshes.size === 0 && !roundTransitionTimer) {
        advanceToNextRound();
      } else if (localActor && !localActor.alive) {
        matchEnded = true;
        if (callbacks.onMatchEnd) {
          callbacks.onMatchEnd({
            mode: 'solo',
            won: currentRound > 1,
            round: currentRound,
            winnerName: 'Ingen',
            kills: 0,
            bricksCleared: totalBricksClearedAllRounds + Math.max(0, initialBrickCount - crateMeshes.size),
            bricksLeft: crateMeshes.size,
            totalPlayers: 1,
          });
        }
      }
      return;
    }

    const aliveList = actors.filter((a) => a.alive);
    if (aliveList.length <= 1) {
      matchEnded = true;
      const winner = aliveList[0] || null;
      const localWon = Boolean(winner && localActor && winner.id === localActor.id);
      if (callbacks.onMatchEnd) {
        callbacks.onMatchEnd({
          mode: 'multiplayer',
          won: localWon,
          round: currentRound,
          winnerName: winner ? winner.name : 'Ingen',
          kills: localActor ? localActor.kills : 0,
          bricksCleared: totalBricksClearedAllRounds + Math.max(0, initialBrickCount - crateMeshes.size),
          bricksLeft: crateMeshes.size,
          totalPlayers: matchTotalPlayers,
        });
      }
    } else if (crateMeshes.size === 0 && !roundTransitionTimer) {
      // Alle blokkene sprengt mens flere lever -> ny runde med tilfeldige plasseringsendringer!
      advanceToNextRound();
    }
  }

  function moveActorSmooth(actor, dx, dz, dt) {
    const len = Math.hypot(dx, dz);
    if (len < 0.01) {
      actor.avatar.leftLeg.rotation.x *= 0.84;
      actor.avatar.rightLeg.rotation.x *= 0.84;
      return;
    }
    const nx = dx / len;
    const nz = dz / len;
    const speed = 4.65 + actor.speedLevel * 0.82;
    let nextX = actor.x + nx * speed * dt;
    let nextZ = actor.z + nz * speed * dt;

    // Silkemyk hjørneglid for rask og presis styring
    const gNow = worldToGrid(nextX, nextZ);
    const center = gridToWorld(gNow.col, gNow.row);
    const targetCol = worldToGrid(nextX + nx * 0.56, nextZ).col;
    const targetRow = worldToGrid(nextX, nextZ + nz * 0.56).row;

    if (Math.abs(nx) > 0.2 && isTileBlockedFor(actor, targetCol, worldToGrid(actor.x, actor.z).row)) {
      nextX = actor.x;
      if (Math.abs(actor.z - center.z) > 0.14) {
        nextZ += Math.sign(center.z - actor.z) * speed * dt * 0.55;
      }
    }
    if (Math.abs(nz) > 0.2 && isTileBlockedFor(actor, worldToGrid(actor.x, actor.z).col, targetRow)) {
      nextZ = actor.z;
      if (Math.abs(actor.x - center.x) > 0.14) {
        nextX += Math.sign(center.x - actor.x) * speed * dt * 0.55;
      }
    }

    actor.x = Math.max(OFFSET_X, Math.min(OFFSET_X + (GRID_W - 1) * TILE, nextX));
    actor.z = Math.max(OFFSET_Z, Math.min(OFFSET_Z + (GRID_H - 1) * TILE, nextZ));
    actor.avatar.root.position.set(actor.x, 0, actor.z);
    actor.avatar.root.rotation.y = Math.atan2(nx, nz);

    const walk = elapsed * (12 + actor.speedLevel * 2);
    actor.avatar.leftLeg.rotation.x = Math.sin(walk) * 0.52;
    actor.avatar.rightLeg.rotation.x = -Math.sin(walk) * 0.52;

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
      if (pu.type === 'bomb') actor.maxBombs = Math.min(5, actor.maxBombs + 1);
      else if (pu.type === 'flame') actor.range = Math.min(6, actor.range + 1);
      else if (pu.type === 'speed') actor.speedLevel = Math.min(3, actor.speedLevel + 1);
      spawnBurst(actor.x, 0.7, actor.z, pu.type === 'coins' ? 0xfacc15 : 0x38bdf8, 10);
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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    if (localActor && localActor.alive && !matchEnded) {
      moveActorSmooth(localActor, moveX, moveZ, dt);
      if (callbacks.onMove && now - lastSyncAt >= 85) {
        lastSyncAt = now;
        callbacks.onMove(localActor.x, localActor.z);
      }
    }

    for (const a of actors) {
      if (!a.alive) continue;
      if (a.isRemote) {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        if (Math.hypot(dx, dz) > 0.05) {
          a.x += dx * Math.min(1, dt * 12);
          a.z += dz * Math.min(1, dt * 12);
          a.avatar.root.position.set(a.x, 0, a.z);
          a.avatar.root.rotation.y = Math.atan2(dx, dz);
        }
      }
    }

    // Oppdater bomber & eksplosjoner
    for (let i = bombs.length - 1; i >= 0; i -= 1) {
      const b = bombs[i];
      b.fuse -= dt;
      const urgency = 1 + (FUSE_SEC - b.fuse) * 3.5;
      const pulse = 1 + Math.sin(elapsed * 8 * urgency) * 0.1;
      b.sphere.scale.setScalar(pulse);
      b.spark.scale.setScalar(0.85 + Math.sin(elapsed * 26) * 0.25);
      if (b.fuse <= 0) detonateBomb(b);
    }

    // Oppdater flammer & sjekk kills!
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      const f = flames[i];
      f.timer -= dt;
      if (f.timer <= 0) {
        arenaGroup.remove(f.mesh);
        flames.splice(i, 1);
        continue;
      }
      f.mesh.scale.set(1, Math.max(0.2, f.timer / FLAME_SEC), 1);
      if (!matchEnded) {
        for (const a of actors) {
          if (!a.alive) continue;
          const ag = worldToGrid(a.x, a.z);
          if (ag.col === f.col && ag.row === f.row) {
            killActor(a, f.ownerId);
          }
        }
      }
    }

    // Animer power-ups (gyng & lett rotasjon så blad, vinge og bombe alltid er superlette å kjenne igjen!)
    for (const pu of powerUps.values()) {
      pu.core.rotation.y = Math.sin(elapsed * 2.2 + pu.col) * 0.42;
      pu.core.position.y = 0.6 + Math.sin(elapsed * 4 + pu.col) * 0.09;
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

    // Micro camera shake på eksplosjon!
    let sx = 0;
    let sz = 0;
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      sx = (Math.random() - 0.5) * 0.35;
      sz = (Math.random() - 0.5) * 0.35;
    }
    camera.position.set(sx, 26.2, 13.2 + sz);
    camera.lookAt(0, 0, -0.35);

    if (!matchEnded && crateMeshes.size === 0 && !roundTransitionTimer) {
      checkMatchEnd();
    }

    if (callbacks.onHud && now - lastHudAt >= 120) {
      lastHudAt = now;
      const aliveCount = actors.filter((a) => a.alive).length;
      callbacks.onHud({
        mode: matchTotalPlayers <= 1 ? 'solo' : 'multiplayer',
        round: currentRound,
        aliveCount,
        totalPlayers: matchTotalPlayers,
        bricksLeft: crateMeshes.size,
        totalBricks: initialBrickCount,
        kills: localActor ? localActor.kills : 0,
        maxBombs: localActor ? localActor.maxBombs : 1,
        range: localActor ? localActor.range : 2,
        speed: localActor ? localActor.speedLevel : 0,
      });
    }

    renderer.render(scene, camera);
  }

  function start({ seed = Date.now(), slotConfigs = [] } = {}) {
    totalBricksClearedAllRounds = 0;
    buildArena(seed, slotConfigs, 1, null);
    if (!running) {
      running = true;
      resize();
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function stop() {
    running = false;
    moveX = 0;
    moveZ = 0;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearArena();
  }

  return {
    start,
    stop,
    setMovement,
    dropLocalBomb: () => (localActor ? dropBomb(localActor.id) : false),
    dropRemoteBomb: (ownerId, col, row, bombId) => dropBomb(ownerId, col, row, bombId, true),
    setRemoteActorPos,
    removeActor,
    isRunning: () => running,
  };
}
