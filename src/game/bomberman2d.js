// 💥 Bomberman 2D — Lynrask ren HTML5 Canvas 2D-motor (0 WebGL-kontekster, låst 60–144 FPS overalt!)
// - Beholder 100 % samme spillregler, timing, nettverkssynk og eksakte LootBuds-karakterer (ingen dyr/hest inne).
// - Kongeblått rutenett, skråstilte smaragdgrønne fastblokker, knallrøde murstein med hvit mørtel,
//   blanke svarte bomber med gnistrende lunte og hvit-gule kjedereaksjons-eksplosjoner!
// - Hele 15×15-brettet er forhåndstegnet i et offscreen board-cache (1 drawImage per bilde!).

import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

export const GRID_W = 15;
export const GRID_H = 15;
const TILE = 1.44;
const OFFSET_X = -((GRID_W - 1) * TILE) / 2;
const OFFSET_Z = -((GRID_H - 1) * TILE) / 2;

const EMPTY = 0;
const WALL = 1;
const CRATE = 2;

const FUSE_SEC = 3.25;                                               // Lengre lunte så du har god tid!
const SPAWN_INVULN_SEC = 6.0;                                        // 2s vent + 3.25s lunte + 0.52s flamme + margin!
const RESPAWN_INVULN_SEC = Math.round(FUSE_SEC * 2 * 100) / 100 + 3; // ~9,50 sek ved respawn!
const SHIELD_PICKUP_SEC = Math.round(FUSE_SEC * 3 * 100) / 100 + 3;  // ~12,75 sek fra gullskjold!
const RESPAWN_WAIT_SEC = 5.0;                                        // 5 sek ventetid før respawn etter død!
const MAX_SPEED_LEVEL = 2;                                           // Maks 2 vinger per spiller!
const SPEED_TABLE = [3.05, 3.90, 4.50];                              // Start + 2 vinger (roligere toppfart!)
const FLAME_GRACE_BASE = 0.14;                                       // Kort, skarp toleranse i flammen!
const FLAME_SEC = 0.52;

// 8 faste start-/respawnplasser: 1 i hvert hjørne og 1 midt mellom hjørnene (kompakte 3-ruters soner!)
const SPAWN_SLOTS = [
  { col: 0, row: 0, safe: [[0, 0], [1, 0], [0, 1]] },
  { col: 14, row: 14, safe: [[14, 14], [13, 14], [14, 13]] },
  { col: 14, row: 0, safe: [[14, 0], [13, 0], [14, 1]] },
  { col: 0, row: 14, safe: [[0, 14], [1, 14], [0, 13]] },
  { col: 7, row: 0, safe: [[6, 0], [7, 0], [8, 0]] },
  { col: 7, row: 14, safe: [[6, 14], [7, 14], [8, 14]] },
  { col: 0, row: 7, safe: [[0, 6], [0, 7], [0, 8]] },
  { col: 14, row: 7, safe: [[14, 6], [14, 7], [14, 8]] },
];

const ROUND1_EXTRA_WALLS = [
  [5, 0], [12, 1], [8, 4], [5, 6], [4, 7],
  [7, 8], [10, 8], [7, 10], [9, 10], [13, 10],
  [13, 12], [11, 14],
];

const EDGE_GUARD_SEGMENTS = [
  [[3, 0], [4, 0], [5, 0]],
  [[9, 0], [10, 0], [11, 0]],
  [[3, 14], [4, 14], [5, 14]],
  [[9, 14], [10, 14], [11, 14]],
  [[0, 3], [0, 4], [0, 5]],
  [[0, 9], [0, 10], [0, 11]],
  [[14, 3], [14, 4], [14, 5]],
  [[14, 9], [14, 10], [14, 11]],
];

const INNER_GUARD_PAIRS = [
  [[6, 2], [6, 3]], [[8, 2], [8, 3]],
  [[6, 12], [6, 11]], [[8, 12], [8, 11]],
  [[2, 6], [3, 6]], [[2, 8], [3, 8]],
  [[12, 6], [11, 6]], [[12, 8], [11, 8]],
  [[2, 1], [2, 2]], [[1, 2], [2, 2]],
  [[12, 1], [12, 2]], [[13, 2], [12, 2]],
  [[2, 13], [2, 12]], [[1, 12], [2, 12]],
  [[12, 13], [12, 12]], [[13, 12], [12, 12]],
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

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Forhåndstegn skarpe fliser én gang (ingen kornet støy, null per-frame overhead!)
function makeFloorSprite(alt = false) {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  if (alt) {
    grad.addColorStop(0, '#0718bd');
    grad.addColorStop(1, '#041098');
  } else {
    grad.addColorStop(0, '#081bc8');
    grad.addColorStop(1, '#0512a2');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(0, 0, 72, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  ctx.strokeStyle = 'rgba(90, 125, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(4, 4, 120, 120);
  return c;
}

function makeBrickSprite() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eceff1';
  ctx.fillRect(0, 0, 128, 128);
  const rows = 4;
  const bh = 128 / rows;
  const bw = 64;
  for (let r = 0; r < rows; r += 1) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < 128 + bw; x += bw) {
      const bx = x + off + 2;
      const by = r * bh + 2;
      const w = bw - 4;
      const h = bh - 4;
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
      ctx.fillRect(bx, by, w, 2.5);
      ctx.fillStyle = 'rgba(70, 6, 0, 0.32)';
      ctx.fillRect(bx, by + h - 2.5, w, 2.5);
    }
  }
  ctx.strokeStyle = 'rgba(65, 12, 8, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 126);
  return c;
}

function makeGreenBlockSprite() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2fa63b';
  ctx.fillRect(0, 0, 128, 128);

  const bevel = 14;
  ctx.fillStyle = '#7bf084';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(128, 0); ctx.lineTo(128 - bevel, bevel); ctx.lineTo(bevel, bevel);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5ee068';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(bevel, bevel); ctx.lineTo(bevel, 128 - bevel); ctx.lineTo(0, 128);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#187826';
  ctx.beginPath();
  ctx.moveTo(128, 0); ctx.lineTo(128, 128); ctx.lineTo(128 - bevel, 128 - bevel); ctx.lineTo(128 - bevel, bevel);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f5c1c';
  ctx.beginPath();
  ctx.moveTo(0, 128); ctx.lineTo(bevel, 128 - bevel); ctx.lineTo(128 - bevel, 128 - bevel); ctx.lineTo(128, 128);
  ctx.closePath(); ctx.fill();

  const innerGrad = ctx.createLinearGradient(bevel, bevel, 128 - bevel, 128 - bevel);
  innerGrad.addColorStop(0, '#3ac248');
  innerGrad.addColorStop(1, '#269433');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(bevel, bevel, 128 - bevel * 2, 128 - bevel * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bevel + 1, bevel + 1, 128 - bevel * 2 - 2, 128 - bevel * 2 - 2);

  ctx.strokeStyle = '#0b4214';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 125, 125);
  return c;
}

function makeFlameBeamSprite(axis = 'h') {
  const c = makeCanvas(128, 128);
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
  return c;
}

function makePowerUpSprite(type) {
  const c = makeCanvas(160, 160);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 160, 160);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (type === 'bomb') {
    const grad = ctx.createRadialGradient(64, 72, 12, 80, 92, 54);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, '#fef08a');
    grad.addColorStop(0.7, '#facc15');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#6b4f0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(66, 30, 28, 22, 5);
    ctx.fill();
    ctx.stroke();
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
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#6b4f0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(80, 94, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.ellipse(61, 74, 14, 9, -0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,220,0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(80, 94, 38, 0.35, 1.9);
    ctx.stroke();
  } else if (type === 'speed') {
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
    ctx.strokeStyle = '#6b4f0b';
    ctx.lineWidth = 6;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(132, 26);
    ctx.quadraticCurveTo(44, 34, 28, 132);
    ctx.lineTo(132, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(132, 26);
    ctx.quadraticCurveTo(124, 116, 28, 132);
    ctx.lineTo(132, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(126, 32);
    ctx.lineTo(34, 126);
    ctx.stroke();
  } else {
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
  return c;
}

function makeAvatarSprite(appearanceRaw, equippedRaw, name, tagColor) {
  const app = normalizeAppearance(appearanceRaw);
  const eq = equippedRaw && equippedRaw.feet === 'horse'
    ? { ...equippedRaw, feet: null }
    : (equippedRaw || {});
  const skin = getSkinHex(app.skinTone);
  const cloth = getClothingHex(app.clothingColor);
  const hat = getHatHex(app.hatColor);
  const hair = app.skinTone === 'dark_brown' || app.skinTone === 'brown' ? '#1f1916' : '#5c3e26';

  return {
    skin,
    cloth,
    hat,
    hatType: app.hat || 'none',
    hair,
    pants: '#3a4654',
    boots: '#523622',
    gender: app.gender || 'male',
    outfit: app.outfit || 'tshirt',
    hasSkateboard: eq.feet === 'skateboard',
    hasSkates: eq.feet === 'skates',
    hasGlasses: eq.face === 'sunglasses',
    label: String(name || 'Spiller').slice(0, 14),
    tagColor: tagColor || '#15803d',
  };
}

export function createBombermanGame3D(container, callbacks = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });

  // Offscreen statiske ressurser (tegnes én gang!)
  const floorA = makeFloorSprite(false);
  const floorB = makeFloorSprite(true);
  const greenBlock = makeGreenBlockSprite();
  const redBrick = makeBrickSprite();
  const flameSprites = {
    h: makeFlameBeamSprite('h'),
    v: makeFlameBeamSprite('v'),
    c: makeFlameBeamSprite('c'),
  };
  const puSprites = {
    bomb: makePowerUpSprite('bomb'),
    flame: makePowerUpSprite('flame'),
    speed: makePowerUpSprite('speed'),
    shield: makePowerUpSprite('shield'),
  };

  // Offscreen board-cache for hele 15×15-rutenettet (1 drawImage per bilde!)
  const TILE_PX = 64;
  const boardCache = makeCanvas(GRID_W * TILE_PX, GRID_H * TILE_PX);
  const boardCtx = boardCache.getContext('2d', { alpha: false });

  let viewW = 640;
  let viewH = 480;
  let dpr = 1;
  let boardPx = 480;
  let tileScreenPx = 32;
  let boardLeft = 0;
  let boardTop = 0;

  let running = false;
  let rafId = null;
  let bombClockTimer = null;
  let lastTime = 0;
  let elapsed = 0;
  let shakeTimer = 0;
  let lastSyncAt = 0;
  let lastHudAt = 0;
  let lastSentX = NaN;
  let lastSentZ = NaN;
  let matchEnded = false;

  let grid = [];
  let crateKeys = new Set();   // "c,r"
  let powerUps = new Map();    // "c,r" -> { type, col, row, life }
  let powerUpPlan = new Map(); // "c,r" -> type
  let bombs = [];              // { id, col, row, ownerId, range, fuse, explodeAt, passThrough:Set }
  let flames = [];             // { col, row, timer, endAt, ownerId, range, step, axis }
  let actors = [];
  let particles = [];          // { x, z, vx, vz, vy, y, life, maxLife, color, size }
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
  let streakCount = 0;
  let lastKillWallAt = 0;
  let bricksBrokenMatch = 0;
  let bannerText = '';
  let bannerTimer = 0;
  let bannerColor = '#fde047';

  function key(c, r) {
    return `${c},${r}`;
  }

  function worldToBoardPx(wx, wz) {
    const colFloat = (wx - OFFSET_X) / TILE;
    const rowFloat = (wz - OFFSET_Z) / TILE;
    return {
      x: boardLeft + (colFloat + 0.5) * tileScreenPx,
      y: boardTop + (rowFloat + 0.5) * tileScreenPx,
    };
  }

  function paintTileOnCache(c, r) {
    const floorImg = (r + c) % 2 === 0 ? floorA : floorB;
    boardCtx.drawImage(floorImg, c * TILE_PX, r * TILE_PX, TILE_PX, TILE_PX);
    if (grid[r][c] === WALL) {
      boardCtx.drawImage(greenBlock, c * TILE_PX + 1, r * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
    } else if (grid[r][c] === CRATE) {
      boardCtx.drawImage(redBrick, c * TILE_PX + 1, r * TILE_PX + 1, TILE_PX - 2, TILE_PX - 2);
    }
  }

  function redrawBoardCache() {
    for (let r = 0; r < GRID_H; r += 1) {
      for (let c = 0; c < GRID_W; c += 1) {
        paintTileOnCache(c, r);
      }
    }
  }

  function removeCrateAt(c, r, fromBomb = false) {
    const k = key(c, r);
    if (!crateKeys.delete(k)) return false;
    grid[r][c] = EMPTY;
    paintTileOnCache(c, r);
    if (fromBomb) bricksBrokenMatch += 1;
    return true;
  }

  function spawnBurst(wx, wz, color, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.8;
      const life = 0.36 + Math.random() * 0.24;
      particles.push({
        x: wx,
        z: wz,
        vx: Math.cos(a) * spd,
        vz: Math.sin(a) * spd,
        life,
        maxLife: life,
        color,
        size: 0.14 + Math.random() * 0.1,
      });
    }
  }

  function clearArena() {
    if (roundTransitionTimer) {
      clearTimeout(roundTransitionTimer);
      roundTransitionTimer = null;
    }
    crateKeys.clear();
    powerUps.clear();
    powerUpPlan.clear();
    bombs = [];
    flames = [];
    actors = [];
    particles = [];
    localActor = null;
    matchEnded = false;
    waitingRespawn = false;
    respawnCooldown = 0;
    initialBrickCount = 0;
    lastSentX = NaN;
    lastSentZ = NaN;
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

    grid = Array.from({ length: GRID_H }, () => Array(GRID_W).fill(EMPTY));

    const extraWallSet = new Set();
    const guardReserved = new Set();
    for (const seg of EDGE_GUARD_SEGMENTS) {
      for (const [gc, gr] of seg) guardReserved.add(key(gc, gr));
    }
    for (const pair of INNER_GUARD_PAIRS) {
      for (const [gc, gr] of pair) guardReserved.add(key(gc, gr));
    }

    const targetExtra = 10 + Math.floor(rng() * 5);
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

    for (const [, mid] of EDGE_GUARD_SEGMENTS) {
      if (rng() < 0.22) extraWallSet.add(key(mid[0], mid[1]));
    }
    for (const [, outer] of INNER_GUARD_PAIRS) {
      if (rng() < 0.16 && !isSafeSpawnTile(outer[0], outer[1])) {
        extraWallSet.add(key(outer[0], outer[1]));
      }
    }

    for (let r = 0; r < GRID_H; r += 1) {
      for (let c = 0; c < GRID_W; c += 1) {
        const k = key(c, r);
        const isPillar = r % 2 === 1 && c % 2 === 1;
        if (isPillar || extraWallSet.has(k)) {
          grid[r][c] = WALL;
          continue;
        }
        if (isSafeSpawnTile(c, r)) continue;
        grid[r][c] = CRATE;
        crateKeys.add(k);

        // Mer bomber enn blad og vinger, og litt færre skjold (ingen mynter på brettet!)
        const roll = rng();
        if (roll < 0.15) powerUpPlan.set(k, 'bomb');
        else if (roll < 0.25) powerUpPlan.set(k, 'flame');
        else if (roll < 0.33) powerUpPlan.set(k, 'speed');
        else if (roll < 0.37) powerUpPlan.set(k, 'shield');
      }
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
            crateKeys.delete(rk);
            powerUpPlan.delete(rk);
          }
        }
      }
    }

    initialBrickCount = crateKeys.size;
    redrawBoardCache();

    slotConfigs.forEach((cfg) => {
      const slot = SPAWN_SLOTS[cfg.slotIdx % SPAWN_SLOTS.length];
      const pos = gridToWorld(slot.col, slot.row);
      const tagCol = cfg.isLocal ? '#15803d' : '#0e7490';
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
        range: prev ? prev.range : 1,
        speedLevel: prev ? prev.speedLevel : 0,
        activeBombs: 0,
        kills: prev ? prev.kills : 0,
        invulnTimer: SPAWN_INVULN_SEC,
        flameExposure: 0,
        facingX: 0,
        walkPhase: 0,
        moving: false,
        cornerDance: false,
        sprite: makeAvatarSprite(cfg.appearance, cfg.equipped, cfg.name, tagCol),
      };
      actors.push(actor);
      if (actor.isLocal) localActor = actor;
    });
  }

  function spawnPowerUp(col, row, type) {
    const k = key(col, row);
    if (powerUps.has(k)) return;
    powerUps.set(k, {
      type,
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
      passThrough,
    });

    if (actor.isLocal && !fromNetwork && callbacks.onBomb) {
      callbacks.onBomb({ id: bombId, col, row, range: actor.range, explodeAt });
    }
    return true;
  }

  function addFlameTile(col, row, ownerId, range = 1, step = 0, axis = 'c') {
    flames.push({
      col,
      row,
      timer: FLAME_SEC,
      endAt: Date.now() + Math.round(FLAME_SEC * 1000),
      ownerId,
      range,
      step,
      axis,
    });
  }

  function burnPowerUpAt(col, row) {
    const k = key(col, row);
    if (!powerUps.delete(k)) return;
    const pp = gridToWorld(col, row);
    spawnBurst(pp.x, pp.z, '#fef08a', 8);
  }

  function detonateBomb(bomb) {
    const idx = bombs.indexOf(bomb);
    if (idx === -1) return;
    bombs.splice(idx, 1);

    const owner = actors.find((a) => a.id === bomb.ownerId);
    if (owner) owner.activeBombs = Math.max(0, owner.activeBombs - 1);

    const wp = gridToWorld(bomb.col, bomb.row);
    spawnBurst(wp.x, wp.z, '#fef08a', 10);
    spawnBurst(wp.x, wp.z, '#ffffff', 6);
    shakeTimer = Math.max(shakeTimer, 0.2);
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

        // Kjedereaksjon via absolutt klokketid
        const hitBomb = getBombAt(nc, nr);
        if (hitBomb) {
          const chainAt = Date.now() + 180;
          if (chainAt < hitBomb.explodeAt) {
            hitBomb.explodeAt = chainAt;
            hitBomb.fuse = Math.min(hitBomb.fuse, 0.18);
          }
        }

        if (grid[nr][nc] === CRATE) {
          const k = key(nc, nr);
          removeCrateAt(nc, nr, true);
          const cp = gridToWorld(nc, nr);
          spawnBurst(cp.x, cp.z, '#dc3220', 9);
          spawnBurst(cp.x, cp.z, '#ffffff', 4);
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
      streakCount = 0;
    }
    spawnBurst(victim.x, victim.z, '#f43f5e', 14);
    spawnBurst(victim.x, victim.z, '#fde047', 10);

    const killer = actors.find((a) => a.id === killerId);
    if (killer && killer.id !== victim.id) {
      killer.kills += 1;
      let curStreak = 1;
      if (killer.isLocal) {
        const nowMs = Date.now();
        streakCount = (nowMs - lastKillWallAt <= 12000) ? streakCount + 1 : 1;
        lastKillWallAt = nowMs;
        curStreak = streakCount;
        if (streakCount === 2) {
          bannerText = '🔥 DOBBELKILL!';
          bannerColor = '#fb923c';
          bannerTimer = 2.0;
        } else if (streakCount === 3) {
          bannerText = '⚡ TRIPPELKILL!';
          bannerColor = '#fde047';
          bannerTimer = 2.2;
        } else if (streakCount >= 4) {
          bannerText = `👑 USTOPPELIG x${streakCount}!`;
          bannerColor = '#facc15';
          bannerTimer = 2.5;
        }
      }
      if (callbacks.onKill) {
        callbacks.onKill({
          killerId: killer.id,
          killerName: killer.name,
          victimId: victim.id,
          victimName: victim.name,
          isLocalKill: killer.isLocal,
          streak: curStreak,
          killerKills: killer.kills,
        });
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
    return SPAWN_SLOTS
      .map((s) => ({ slot: s, dist: Math.abs(s.col - avoidCol) + Math.abs(s.row - avoidRow) }))
      .sort((a, b) => b.dist - a.dist)[0].slot;
  }

  function clearSafePocket(slot) {
    for (const [c, r] of slot.safe) {
      if (c < 0 || c >= GRID_W || r < 0 || r >= GRID_H) continue;
      if (grid[r][c] === CRATE) removeCrateAt(c, r);
    }
  }

  function respawnLocal() {
    if (!localActor || !waitingRespawn || respawnCooldown > 0 || matchEnded) return false;
    const slot = findRespawnSlot(lastDeathPos.col, lastDeathPos.row);
    clearSafePocket(slot);
    const pos = gridToWorld(slot.col, slot.row);
    localActor.x = pos.x;
    localActor.z = pos.z;
    localActor.col = slot.col;
    localActor.row = slot.row;
    localActor.alive = true;
    localActor.maxBombs = 1;
    localActor.range = 1;
    localActor.speedLevel = 0;
    localActor.activeBombs = 0;
    localActor.invulnTimer = RESPAWN_INVULN_SEC;
    localActor.flameExposure = 0;
    waitingRespawn = false;
    spawnBurst(pos.x, pos.z, '#fef08a', 10);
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
  }

  function removeActor(actorId) {
    const victim = actors.find((a) => a.id === actorId);
    if (!victim || !victim.alive || victim.isLocal) return;
    victim.alive = false;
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
    if (crateKeys.size === 0 && !roundTransitionTimer) {
      advanceToNextRound();
    }
  }

  function moveActorSmooth(actor, dx, dz, dt) {
    const rawX = Math.sign(dx);
    const rawZ = Math.sign(dz);
    actor.cornerDance = false;
    if (rawX === 0 && rawZ === 0) {
      actor.moving = false;
      return;
    }

    const speed = SPEED_TABLE[Math.min(SPEED_TABLE.length - 1, actor.speedLevel)] ?? 3.05;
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

    actor.cornerDance = cornerDance;
    actor.facingX = effX;
    actor.moving = Math.abs(actor.x - curCenter.x) > 0.001 || Math.abs(actor.z - curCenter.z) > 0.001 || effX !== 0 || effZ !== 0;
    if (actor.moving || cornerDance) {
      actor.walkPhase += dt * (cornerDance ? 24 : 11 + actor.speedLevel * 2);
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

    // Power-up sjekk! (kan ta speed ved maks 2 uten å oppgradere videre!)
    const cell = worldToGrid(actor.x, actor.z);
    actor.col = cell.col;
    actor.row = cell.row;
    const k = key(cell.col, cell.row);
    const pu = powerUps.get(k);
    if (pu) {
      powerUps.delete(k);
      if (pu.type === 'bomb') actor.maxBombs += 1;
      else if (pu.type === 'flame') actor.range += 1;
      else if (pu.type === 'speed') actor.speedLevel = Math.min(MAX_SPEED_LEVEL, actor.speedLevel + 1);
      else if (pu.type === 'shield') actor.invulnTimer = Math.max(actor.invulnTimer, SHIELD_PICKUP_SEC);
      spawnBurst(actor.x, actor.z, '#fef08a', 12);
      if (actor.isLocal && callbacks.onPowerUp) {
        callbacks.onPowerUp(pu.type);
      }
    }
  }

  function drawBomb(b, t) {
    const bp = gridToWorld(b.col, b.row);
    const p = worldToBoardPx(bp.x, bp.z);
    const urgency = 1 + Math.max(0, FUSE_SEC - b.fuse) * 3.5;
    const pulse = 1 + Math.sin(t * 8 * urgency) * 0.085;
    const r = tileScreenPx * 0.36 * pulse;

    // Myk skygge
    ctx.fillStyle = 'rgba(0, 0, 40, 0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.28, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Blank svart kule
    const grad = ctx.createRadialGradient(p.x - r * 0.32, p.y - r * 0.32, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, '#5a6270');
    grad.addColorStop(0.28, '#202630');
    grad.addColorStop(1, '#090b10');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Krage
    ctx.fillStyle = '#363e4a';
    ctx.fillRect(p.x - r * 0.26, p.y - r * 1.12, r * 0.52, r * 0.28);

    // Hvit glans oppe til venstre
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(p.x - r * 0.32, p.y - r * 0.3, r * 0.24, r * 0.15, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Lunte + gnist
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(p.x + r * 0.08, p.y - r * 1.08);
    ctx.quadraticCurveTo(p.x + r * 0.38, p.y - r * 1.48, p.x + r * 0.62, p.y - r * 1.24);
    ctx.stroke();

    const spR = r * (0.28 + Math.sin(t * 26) * 0.09);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(p.x + r * 0.62, p.y - r * 1.24, spR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + r * 0.62, p.y - r * 1.24, spR * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawActor(a, t) {
    const sp = a.sprite;
    const base = worldToBoardPx(a.x, a.z);
    const danceX = a.cornerDance ? Math.sin(t * 30) * tileScreenPx * 0.06 : 0;
    const danceY = a.cornerDance ? -Math.abs(Math.sin(t * 30)) * tileScreenPx * 0.05 : 0;
    const px = base.x + danceX;
    const py = base.y + danceY;
    const u = tileScreenPx / 38; // Skaleringsenhet

    const blinkRate = a.invulnTimer < 1.2 ? 6 : 3.5;
    const blinkDim = a.invulnTimer > 0 && Math.floor(t * blinkRate) % 2 === 1;

    ctx.save();
    if (blinkDim) ctx.globalAlpha = 0.5;

    // Gullskjold-ring rundt figuren når udødelig
    if (a.invulnTimer > 0) {
      const ringR = tileScreenPx * (0.48 + Math.sin(t * 4.5) * 0.03);
      ctx.save();
      ctx.globalAlpha = blinkDim ? 0.35 : 0.9;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(2, 3 * u);
      ctx.beginPath();
      ctx.arc(px, py, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Liten skygge under føttene
    ctx.fillStyle = 'rgba(0, 0, 35, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py + 11 * u, 11 * u, 5 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eventuelt skateboard
    if (sp.hasSkateboard) {
      ctx.fillStyle = '#289fb8';
      ctx.strokeStyle = '#0e4a58';
      ctx.lineWidth = Math.max(1, 1.4 * u);
      ctx.beginPath();
      ctx.roundRect(px - 11 * u, py + 7 * u, 22 * u, 5 * u, 2.5 * u);
      ctx.fill();
      ctx.stroke();
    }

    const stride = a.moving || a.cornerDance ? Math.sin(a.walkPhase) * 3.8 * u : 0;

    // Bein / støvler
    ctx.fillStyle = sp.pants;
    ctx.fillRect(px - 6.5 * u, py + 3 * u + stride * 0.5, 5.2 * u, 6.5 * u);
    ctx.fillRect(px + 1.3 * u, py + 3 * u - stride * 0.5, 5.2 * u, 6.5 * u);
    ctx.fillStyle = sp.hasSkates ? '#e2e8f0' : sp.boots;
    ctx.fillRect(px - 7 * u, py + 8 * u + stride * 0.5, 6 * u, 3.2 * u);
    ctx.fillRect(px + 1 * u, py + 8 * u - stride * 0.5, 6 * u, 3.2 * u);

    // Overkropp
    ctx.fillStyle = sp.cloth;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    if (sp.outfit === 'dress' || sp.outfit === 'skirt') {
      ctx.moveTo(px - 7 * u, py - 5 * u);
      ctx.lineTo(px + 7 * u, py - 5 * u);
      ctx.lineTo(px + 10 * u, py + 5.5 * u);
      ctx.lineTo(px - 10 * u, py + 5.5 * u);
      ctx.closePath();
    } else {
      ctx.roundRect(px - 8 * u, py - 5 * u, 16 * u, 10.5 * u, 3 * u);
    }
    ctx.fill();
    ctx.stroke();

    // Armer
    const armShift = a.facingX * 1.4 * u;
    ctx.fillStyle = sp.skin;
    ctx.beginPath();
    ctx.arc(px - 10 * u + armShift, py + stride * 0.25, 3 * u, 0, Math.PI * 2);
    ctx.arc(px + 10 * u + armShift, py - stride * 0.25, 3 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hode
    ctx.fillStyle = sp.skin;
    ctx.beginPath();
    ctx.arc(px, py - 10.5 * u, 8.2 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hår i bakhodet/sider
    if (sp.hatType === 'none') {
      ctx.fillStyle = sp.hair;
      ctx.beginPath();
      ctx.arc(px, py - 12 * u, 8.4 * u, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Øyne (eller solbriller)
    const eyeY = py - 9.8 * u;
    const eyeOff = a.facingX * 1.8 * u;
    if (sp.hasGlasses) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 5.8 * u + eyeOff, eyeY - 2 * u, 5 * u, 3.6 * u);
      ctx.fillRect(px + 0.8 * u + eyeOff, eyeY - 2 * u, 5 * u, 3.6 * u);
      ctx.fillRect(px - 0.8 * u + eyeOff, eyeY - 1.2 * u, 1.6 * u, 1.2 * u);
    } else {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(px - 2.8 * u + eyeOff, eyeY, 1.5 * u, 0, Math.PI * 2);
      ctx.arc(px + 2.8 * u + eyeOff, eyeY, 1.5 * u, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hatt / caps / lue
    if (sp.hatType !== 'none') {
      ctx.fillStyle = sp.hat;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = Math.max(1, 1.3 * u);
      if (sp.hatType === 'explorer' || sp.hatType === 'sunhat') {
        ctx.beginPath();
        ctx.ellipse(px, py - 15 * u, 11.5 * u, 3.8 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py - 16 * u, 6.8 * u, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (sp.hatType === 'cap') {
        ctx.beginPath();
        ctx.arc(px, py - 14.5 * u, 7.8 * u, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(px - 2 * u + eyeOff * 1.4, py - 15.2 * u, 10 * u, 3 * u);
      } else {
        ctx.beginPath();
        ctx.roundRect(px - 8 * u, py - 21 * u, 16 * u, 7.5 * u, 4 * u);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();

    // Sylskarpt kallenavn-skilt — alltid OVER hodet og helt stødig (hopper aldri opp/ned!)
    const fontPx = Math.max(11, Math.round(11.5 * u));
    ctx.font = `900 ${fontPx}px system-ui, -apple-system, sans-serif`;
    const labelW = Math.ceil(ctx.measureText(sp.label).width) + Math.round(12 * u);
    const labelH = fontPx + Math.round(6 * u);
    const lx = Math.max(4, Math.min(viewW - labelW - 4, base.x - labelW / 2));
    const ly = Math.max(2, base.y - 24 * u - labelH);
    ctx.fillStyle = sp.tagColor;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, 1.8 * u);
    ctx.beginPath();
    ctx.roundRect(lx, ly, labelW, labelH, Math.round(5 * u));
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sp.label, lx + labelW / 2, ly + labelH / 2 + 0.5);

    // Emote-boble over navnet (1-4: 😂 😱 🔥 GG)
    if (a.emote && a.emoteTimer > 0) {
      const eSize = Math.max(15, Math.round(16 * u));
      const eFont = `900 ${eSize}px system-ui, -apple-system, sans-serif`;
      ctx.font = eFont;
      const ew = Math.ceil(ctx.measureText(a.emote).width) + Math.round(16 * u);
      const eh = eSize + Math.round(10 * u);
      const floatUp = (1 - Math.min(1, a.emoteTimer / 2.2)) * 8 * u;
      const ex = Math.max(4, Math.min(viewW - ew - 4, base.x - ew / 2));
      const ey = Math.max(2, ly - eh - 4 * u - floatUp);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a.emoteTimer * 1.4);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = Math.max(2, 2.2 * u);
      ctx.beginPath();
      ctx.roundRect(ex, ey, ew, eh, Math.round(10 * u));
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.emote, ex + ew / 2, ey + eh / 2 + 1);
      ctx.restore();
    }
  }

  function renderFrame() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // Kongeblå bakgrunn
    ctx.fillStyle = '#00007a';
    ctx.fillRect(0, 0, viewW, viewH);

    // Liten kameraristing ved eksplosjon
    let sx = 0;
    let sy = 0;
    if (shakeTimer > 0) {
      sx = (Math.random() - 0.5) * 6;
      sy = (Math.random() - 0.5) * 6;
    }

    ctx.save();
    ctx.translate(sx, sy);

    // 1. Hele 15×15-brettet på ÉN drawImage!
    ctx.drawImage(boardCache, boardLeft, boardTop, boardPx, boardPx);

    // 2. Gull-power-ups (skjold forsvinner etter 10s, blinker siste 3s!)
    for (const pu of powerUps.values()) {
      if (pu.life !== null && pu.life <= 3.0 && Math.floor(elapsed * 6) % 2 === 1) continue;
      const wp = gridToWorld(pu.col, pu.row);
      const p = worldToBoardPx(wp.x, wp.z);
      const pulse = 1 + Math.sin(elapsed * 4.5 + pu.col) * 0.06;
      const sz = tileScreenPx * 0.88 * pulse;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(elapsed * 2.4 + pu.col) * 0.12);
      // Gullring bak
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.58)';
      ctx.lineWidth = Math.max(1.5, tileScreenPx * 0.05);
      ctx.beginPath();
      ctx.arc(0, 0, tileScreenPx * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      const img = puSprites[pu.type] || puSprites.bomb;
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    // 3. Bomber
    for (let i = 0; i < bombs.length; i += 1) {
      drawBomb(bombs[i], elapsed);
    }

    // 4. Sømløse hvit-gule eksplosjonsstråler
    for (let i = 0; i < flames.length; i += 1) {
      const f = flames[i];
      const wp = gridToWorld(f.col, f.row);
      const p = worldToBoardPx(wp.x, wp.z);
      const ratio = Math.max(0.25, f.timer / FLAME_SEC);
      const sz = tileScreenPx * 1.05;
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio + 0.25);
      ctx.drawImage(flameSprites[f.axis] || flameSprites.c, p.x - sz / 2, p.y - sz / 2, sz, sz);
      ctx.restore();
    }

    // 5. Partikler (mursteinsbiter og gnister)
    for (let i = 0; i < particles.length; i += 1) {
      const pt = particles[i];
      const p = worldToBoardPx(pt.x, pt.z);
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const sz = Math.max(2, pt.size * tileScreenPx * (0.45 + alpha * 0.65));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      ctx.restore();
    }

    // 6. Ekte spillere (sortert etter Z så nederste står foran!)
    const sorted = actors.filter((a) => a.alive).sort((a, b) => a.z - b.z);
    for (let i = 0; i < sorted.length; i += 1) {
      drawActor(sorted[i], elapsed);
    }

    // 7. Killstreak-banner (DOBBELKILL / TRIPPELKILL / USTOPPELIG!)
    if (bannerTimer > 0 && bannerText) {
      const alpha = Math.min(1, bannerTimer * 1.5);
      const pop = bannerTimer > 1.75 ? 1 + (bannerTimer - 1.75) * 0.5 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(viewW / 2, boardTop + boardPx * 0.24);
      ctx.scale(pop, pop);
      const bFont = Math.max(22, Math.round(tileScreenPx * 0.95));
      ctx.font = `900 ${bFont}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(bannerText, 0, 0);
      ctx.fillStyle = bannerColor;
      ctx.fillText(bannerText, 0, 0);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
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
    viewW = Math.max(240, container.clientWidth);
    viewH = Math.max(220, container.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    const isCompact = viewW <= 600;
    const sidePad = isCompact ? 0 : 6;
    const topPad = isCompact ? 18 : 26;
    const bottomPad = 0;
    boardPx = Math.floor(Math.min(viewW - sidePad * 2, viewH - topPad - bottomPad));
    tileScreenPx = boardPx / GRID_W;
    boardLeft = Math.floor((viewW - boardPx) / 2);
    boardTop = Math.floor(topPad + Math.max(0, (viewH - topPad - bottomPad - boardPx) / 2));
    if (running) renderFrame();
  }
  window.addEventListener('resize', resize);

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    if (!lastTime) {
      lastTime = now;
      renderFrame();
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
        if (spaceHoldTime >= 0.22 && autoDropCooldown <= 0) {
          if (dropBomb(localActor.id)) autoDropCooldown = 0.3;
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
      if (a.invulnTimer > 0) a.invulnTimer = Math.max(0, a.invulnTimer - dt);
      if (a.emoteTimer > 0) {
        a.emoteTimer = Math.max(0, a.emoteTimer - dt);
        if (a.emoteTimer <= 0) a.emote = '';
      }
      if (a.isRemote) {
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          a.x += dx * Math.min(1, dt * 12);
          a.z += dz * Math.min(1, dt * 12);
          a.facingX = Math.sign(dx);
          a.moving = true;
          a.walkPhase += dt * 12;
        } else {
          a.moving = false;
        }
      }
    }

    const wallNow = Date.now();
    for (let i = bombs.length - 1; i >= 0; i -= 1) {
      const b = bombs[i];
      b.fuse = (b.explodeAt - wallNow) / 1000;
      if (b.fuse <= 0) detonateBomb(b);
    }

    for (let i = flames.length - 1; i >= 0; i -= 1) {
      const f = flames[i];
      f.timer = (f.endAt - wallNow) / 1000;
      if (f.timer <= 0) flames.splice(i, 1);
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

    for (const [pk, pu] of Array.from(powerUps.entries())) {
      if (pu.life !== null) {
        pu.life -= dt;
        if (pu.life <= 0) powerUps.delete(pk);
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.z += pt.vz * dt;
    }

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

    if (!matchEnded && crateKeys.size === 0 && !roundTransitionTimer) {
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
        bricksLeft: crateKeys.size,
        totalBricks: initialBrickCount,
        bricksBrokenMatch,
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

    renderFrame();
  }

  function checkBackgroundTimers() {
    if (!running || document.visibilityState === 'visible') return;
    const wallNow = Date.now();
    for (let i = bombs.length - 1; i >= 0; i -= 1) {
      if (wallNow >= bombs[i].explodeAt) detonateBomb(bombs[i]);
    }
    for (let i = flames.length - 1; i >= 0; i -= 1) {
      if (wallNow >= flames[i].endAt) flames.splice(i, 1);
    }
  }

  function start({ seed = Date.now(), slotConfigs = [] } = {}) {
    totalBricksClearedAllRounds = 0;
    bricksBrokenMatch = 0;
    streakCount = 0;
    bannerText = '';
    bannerTimer = 0;
    buildArena(seed, slotConfigs, 1, null);
    if (!running) {
      running = true;
      resize();
      lastTime = 0;
      rafId = requestAnimationFrame(loop);
    }
    if (!bombClockTimer) {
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
      if (next && !spaceHeld) spaceHoldTime = 0;
      else if (!next) spaceHoldTime = 0;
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
    addOrSyncRemoteActor: (cfg) => {
      if (!cfg || !cfg.id || actors.some((a) => a.id === cfg.id)) return false;
      if (actors.length >= 8) return false;
      const slotIdx = Number.isFinite(Number(cfg.slotIdx)) ? Number(cfg.slotIdx) : actors.length;
      const slot = SPAWN_SLOTS[slotIdx % SPAWN_SLOTS.length];
      clearSafePocket(slot);
      const pos = gridToWorld(slot.col, slot.row);
      const actor = {
        id: cfg.id,
        name: cfg.name || 'Spiller',
        isLocal: false,
        isRemote: true,
        slotIdx,
        x: pos.x,
        z: pos.z,
        targetX: pos.x,
        targetZ: pos.z,
        col: slot.col,
        row: slot.row,
        alive: true,
        maxBombs: 1,
        range: 1,
        speedLevel: 0,
        activeBombs: 0,
        kills: 0,
        invulnTimer: SPAWN_INVULN_SEC,
        flameExposure: 0,
        facingX: 0,
        walkPhase: 0,
        moving: false,
        cornerDance: false,
        sprite: makeAvatarSprite(cfg.appearance, cfg.equipped, cfg.name, '#0e7490'),
      };
      actors.push(actor);
      matchTotalPlayers = Math.max(matchTotalPlayers, actors.length);
      return true;
    },
    getCurrentSeed: () => currentSeed,
    showEmote: (actorId, text) => {
      const a = actors.find((item) => item.id === actorId);
      if (!a) return false;
      a.emote = String(text || '').slice(0, 6);
      a.emoteTimer = 2.2;
      return true;
    },
    getMatchStats: () => ({
      kills: localActor ? localActor.kills : 0,
      round: currentRound,
      bricksBroken: bricksBrokenMatch,
      streak: streakCount,
    }),
    isRunning: () => running,
  };
}
