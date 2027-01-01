// Eget kreativt, fysisk 3D Escape Room & 3D Lobby i Three.js!
// - Lobbyen: marmor-gulv, fløyelsløper, 3 buede temadører med egne forhåndsvisningsgjenstander
//   (minipyramide, glødende labkolbe, svevende krystall/lysestake), planter og utgangsdør i sør.
// - Inne i hvert rom: unike prosedurale teksturer, masse ekte rommøbler & pynt:
//   * Faraos Kammer: gull-sarkofag, søyler, pyramider, ildfat, skattekiste, krukker & hieroglyfer
//   * Galskapens Lab: tavle med formler, arbeidsbenk med kolber/mikroskop, energitanker med bobler & server-rack med blinkende LED
//   * Skyggenes Borg: peis med levende flammer, fulle bokhyller, glassmaleri-vinduer, alkymibord, bannere, skjold & lysekrone
// - Hver låstype (cipher, sequence, switches, word, pairs) har sitt eget unike 3D-møbel!
// - I tillegg finnes 3 fysiske, klikkbare ledetråd-ting i hvert rom som hjelper spilleren med gåtene!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const MOVE_SPEED = 7.4;

export const LOBBY_DOORS = [
  { id: 'pharaoh', name: 'Faraos Kammer', icon: '🏛️', x: -6.5, z: -4.2, color: 0xf59e0b, badge: '#b45309', radius: 2.6 },
  { id: 'lab', name: 'Galskapens Lab', icon: '🔬', x: 0.0, z: -4.2, color: 0x06b6d4, badge: '#0e7490', radius: 2.6 },
  { id: 'castle', name: 'Skyggenes Borg', icon: '🏰', x: 6.5, z: -4.2, color: 0xa855f7, badge: '#6d28d9', radius: 2.6 },
];

export const LOBBY_EXIT_SPOT = {
  id: 'exit',
  name: 'Ut til byen',
  icon: '🚪',
  x: 0.0,
  z: 5.5,
  radius: 2.4,
};

const ROOM_THEMES = {
  pharaoh: {
    bg: 0x2b1b0e,
    floor: 0xc29559,
    wall: 0x996d3c,
    trim: 0xf59e0b,
    rug: 0x0e7490,
    ambient: 0xffe4b5,
    accent: 0xfbbf24,
  },
  lab: {
    bg: 0x0a1728,
    floor: 0x1e293b,
    wall: 0x172544,
    trim: 0x22d3ee,
    rug: 0x0f766e,
    ambient: 0xcffafe,
    accent: 0x38bdf8,
  },
  castle: {
    bg: 0x180f2b,
    floor: 0x302642,
    wall: 0x3c2c57,
    trim: 0xc084fc,
    rug: 0x7f1d1d,
    ambient: 0xede9fe,
    accent: 0xa855f7,
  },
};

function makeMat(color, roughness = 0.78, metalness = 0.08, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    ...extra,
  });
}

function makeLabelSprite(text, bgColor = '#5b21b6', scaleW = 3.0, scaleH = 0.74) {
  const label = String(text || '').slice(0, 26);
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 340, 64, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.stroke();
  let fontSize = 26;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(label).width > 304 && fontSize > 16) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 180, 43, 308);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(scaleW, scaleH, 1);
  return { sprite, texture };
}

function makeCheckerFloorTexture(colA, colB, accent = null, gridLines = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const size = 64;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colA : colB;
      ctx.fillRect(x * size, y * size, size, size);
      if (gridLines) {
        ctx.strokeStyle = accent || 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * size + 1, y * size + 1, size - 2, size - 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeBrickWallTexture(baseCol, mortarCol, friezeCol = null) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortarCol;
  ctx.fillRect(0, 0, 512, 256);
  const rows = 6;
  const bh = 256 / rows;
  const bw = 85;
  for (let r = 0; r < rows; r += 1) {
    const off = (r % 2) * (bw / 2);
    for (let x = -bw; x < 512 + bw; x += bw) {
      const shade = (r * 17 + x) % 3;
      ctx.fillStyle = baseCol;
      ctx.fillRect(x + off + 3, r * bh + 3, bw - 6, bh - 6);
      ctx.fillStyle = shade === 0 ? 'rgba(255,255,255,0.06)' : shade === 1 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(x + off + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  if (friezeCol) {
    ctx.fillStyle = friezeCol;
    ctx.fillRect(0, 14, 512, 30);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 8; i += 1) {
      const glyphs = ['𓂀', '☀', '☥', '𓃠', '𓆣', ' Star', ' Bird', '◆'];
      ctx.fillText(glyphs[i % 5], 32 + i * 64, 36);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2.4, 1);
  return tex;
}

function makeWhiteboardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 244);

  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('LAB-LOGG #42', 28, 48);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('E = m · c²', 28, 98);
  ctx.fillText('H₂O + ⚡ -> ?', 28, 138);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('KODE: [ ? ? ? ]', 28, 186);

  ctx.fillStyle = '#0d9488';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('TIPS: Sjekk terminalen!', 28, 224);

  // Tegn enkel flaske-skisse
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(395, 65);
  ctx.lineTo(395, 115);
  ctx.lineTo(355, 195);
  ctx.lineTo(465, 195);
  ctx.lineTo(425, 115);
  ctx.lineTo(425, 65);
  ctx.stroke();
  ctx.fillStyle = 'rgba(34, 211, 238, 0.55)';
  ctx.beginPath();
  ctx.moveTo(372, 160);
  ctx.lineTo(360, 192);
  ctx.lineTo(460, 192);
  ctx.lineTo(448, 160);
  ctx.closePath();
  ctx.fill();

  return new THREE.CanvasTexture(c);
}

function makeStainedGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#312e81');
  grad.addColorStop(0.5, '#7c3aed');
  grad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);
  // Måne
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(128, 118, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c1d95';
  ctx.beginPath();
  ctx.arc(146, 108, 38, 0, Math.PI * 2);
  ctx.fill();
  // Blyglass-ruter
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 374);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 384);
  ctx.moveTo(0, 192);
  ctx.lineTo(256, 192);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

function makeHazardStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1e293b';
  for (let i = -64; i < 320; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 64);
    ctx.lineTo(i + 22, 64);
    ctx.lineTo(i + 44, 0);
    ctx.lineTo(i + 22, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createAvatarMesh(appearance = {}) {
  const app = normalizeAppearance(appearance || {});
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const shirtMat = makeMat(getClothingHex(app.clothingColor));
  const skinMat = makeMat(getSkinHex(app.skinTone));
  const hatMat = makeMat(getHatHex(app.hatColor));
  const pantsMat = makeMat(0x334155);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.26), pantsMat);
  leftLeg.position.set(-0.16, 0.24, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.26), pantsMat);
  rightLeg.position.set(0.16, 0.24, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.38), shirtMat);
  torso.position.set(0, 0.82, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
  head.position.set(0, 1.46, 0);
  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.62), hatMat);
  hat.position.set(0, 1.82, 0);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.06), makeMat(0x0f172a));
  eyes.position.set(0, 1.46, 0.28);

  body.add(leftLeg, rightLeg, torso, head, hat, eyes);
  return { root, body, leftLeg, rightLeg };
}

const PUZZLE_ICONS = {
  cipher: '🔢',
  sequence: '🎨',
  switches: '🔘',
  word: '📖',
  pairs: '𓂀',
};

const PUZZLE_SHORT_NAMES = {
  cipher: 'Kodesafe',
  sequence: 'Lyspanel',
  switches: 'Bryterskap',
  word: 'Kodebok',
  pairs: 'Runealter',
};

function getStationPositions(count) {
  if (count === 3) return [[-4.8, 0.2], [0.0, 1.7], [4.8, 0.2]];
  if (count === 4) return [[-5.6, -0.4], [-2.0, 1.8], [2.0, 1.8], [5.6, -0.4]];
  return [[-6.2, -0.5], [-3.2, 1.5], [0.0, 2.2], [3.2, 1.5], [6.2, -0.5]];
}

// Lag hvert sitt unike 3D-møbel for hver oppgavetype!
function buildPuzzleStationProp(stageType, trimColor) {
  const g = new THREE.Group();
  const trimMat = makeMat(trimColor, 0.35, 0.5);
  const metalMat = makeMat(0x334155, 0.45, 0.45);
  let accentMesh = null;
  let accentMat = new THREE.MeshBasicMaterial({ color: 0x64748b });

  if (stageType === 'cipher') {
    // 3D Messing-kodesafe!
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 1.0), metalMat);
    stand.position.y = 0.325;
    const safe = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.08, 0.92), makeMat(0x475569, 0.35, 0.65));
    safe.position.y = 1.18;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 1.0), trimMat);
    frame.position.y = 1.74;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 14), makeMat(0xfbbf24, 0.25, 0.8));
    dial.rotation.x = Math.PI / 2;
    dial.position.set(-0.18, 1.18, 0.5);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.08), accentMat);
    pad.position.set(0.28, 1.18, 0.48);
    accentMesh = dial;
    g.add(stand, safe, frame, dial, pad);
  } else if (stageType === 'sequence') {
    // 3D Fargelys-konsoll med glødende knapper!
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, 0.92), metalMat);
    ped.position.y = 0.525;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 1.05), trimMat);
    deck.position.set(0, 1.12, 0.05);
    deck.rotation.x = 0.26;
    const btnColors = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x4ade80];
    btnColors.forEach((c, idx) => {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshBasicMaterial({ color: c })
      );
      dome.scale.set(1, 0.65, 1);
      dome.position.set(-0.54 + idx * 0.36, 1.24, 0.1);
      g.add(dome);
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), accentMat);
    gem.position.y = 1.85;
    accentMesh = gem;
    g.add(ped, deck, gem);
  } else if (stageType === 'switches') {
    // 3D Sikringsskap / bryterpanel med glødende spaker!
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.62, 0.68), makeMat(0x3f4756, 0.48, 0.5));
    box.position.y = 0.81;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.76), trimMat);
    topBar.position.y = 1.66;
    for (let i = 0; i < 3; i += 1) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.14), accentMat);
      sw.position.set(-0.34 + i * 0.34, 1.05, 0.38);
      sw.rotation.x = i === 1 ? -0.35 : 0.35;
      g.add(sw);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), accentMat);
    beacon.position.y = 1.94;
    accentMesh = beacon;
    g.add(box, topBar, beacon);
  } else if (stageType === 'word') {
    // 3D Lesepult med åpen gyllen bok!
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.44, 1.15, 8), makeMat(0x5c3a21, 0.75));
    col.position.y = 0.575;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.92), makeMat(0x78350f, 0.7));
    board.position.set(0, 1.22, 0);
    board.rotation.x = 0.32;
    const leftPage = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.68), makeMat(0xfef3c7, 0.9));
    leftPage.position.set(-0.27, 1.32, 0.02);
    leftPage.rotation.set(0.32, 0, 0.08);
    const rightPage = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.68), makeMat(0xfef3c7, 0.9));
    rightPage.position.set(0.27, 1.32, 0.02);
    rightPage.rotation.set(0.32, 0, -0.08);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), accentMat);
    gem.position.y = 1.92;
    accentMesh = gem;
    g.add(col, board, leftPage, rightPage, gem);
  } else {
    // 3D Rune-alter med svevende tavler!
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.88, 6), metalMat);
    base.position.y = 0.44;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.2, 1.0), trimMat);
    slab.position.y = 0.98;
    for (let i = 0; i < 3; i += 1) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.1), accentMat);
      tile.position.set(-0.44 + i * 0.44, 1.48 + (i === 1 ? 0.12 : 0), 0);
      g.add(tile);
    }
    accentMesh = slab;
    g.add(base, slab);
  }

  return { group: g, accentMesh, accentMat };
}

function makeBookcase(width = 2.6, height = 3.9) {
  const g = new THREE.Group();
  const wood = makeMat(0x5c3a21, 0.82);
  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.18), wood);
  back.position.set(0, height / 2, -0.32);
  g.add(back);
  for (const sx of [-width / 2 + 0.08, width / 2 - 0.08]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, height, 0.78), wood);
    side.position.set(sx, height / 2, 0);
    g.add(side);
  }
  const bookColors = [0xdc2626, 0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0x0d9488];
  const shelves = 4;
  for (let s = 0; s <= shelves; s += 1) {
    const sy = 0.25 + (s * (height - 0.45)) / shelves;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, 0.78), wood);
    plank.position.set(0, sy, 0);
    g.add(plank);
    if (s < shelves) {
      const cnt = 8;
      const startX = -width / 2 + 0.34;
      const step = (width - 0.68) / (cnt - 1);
      for (let b = 0; b < cnt; b += 1) {
        const bh = 0.46 + ((s * 7 + b * 3) % 3) * 0.09;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(0.19, bh, 0.52),
          makeMat(bookColors[(s * 5 + b) % bookColors.length], 0.75)
        );
        book.position.set(startX + b * step, sy + 0.06 + bh / 2, 0.04);
        g.add(book);
      }
    }
  }
  return g;
}

function makeTreasureChest(x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const wood = makeMat(0x7c2d12, 0.72);
  const gold = makeMat(0xf59e0b, 0.28, 0.72);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.78, 0.96), wood);
  body.position.y = 0.39;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.5, 10, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.78;
  const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.84, 1.02), gold);
  bandL.position.set(-0.48, 0.42, 0);
  const bandR = bandL.clone();
  bandR.position.x = 0.48;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), gold);
  clasp.position.set(0, 0.7, 0.5);
  const coins = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), gold);
  coins.position.set(0.35, 0.12, 0.72);
  g.add(body, lid, bandL, bandR, clasp, coins);
  return g;
}

function makeBrazier(x, z, flamesList) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const iron = makeMat(0x334155, 0.45, 0.6);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 1.45, 8), iron);
  stem.position.y = 0.72;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.26, 0.38, 10), iron);
  bowl.position.y = 1.54;
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.85, 7),
    new THREE.MeshBasicMaterial({ color: 0xf97316 })
  );
  flameOuter.position.y = 2.02;
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.55, 6),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  flameInner.position.y = 1.92;
  g.add(stem, bowl, flameOuter, flameInner);
  flamesList.push({ outer: flameOuter, inner: flameInner, phase: x * 1.3 + z });
  return g;
}

function makeCluePropMesh(propKind) {
  const g = new THREE.Group();
  if (propKind === 'scroll') {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), makeMat(0xb08968, 0.85));
    tbl.position.y = 0.36;
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.72, 10), makeMat(0xfef3c7, 0.85));
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.82;
    const seal = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), makeMat(0xdc2626));
    seal.position.set(0, 0.86, 0.1);
    g.add(tbl, roll, seal);
  } else if (propKind === 'urn') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.92, 10), makeMat(0xd97706, 0.5, 0.35));
    base.position.y = 0.46;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.32, 10), makeMat(0xfbbf24, 0.35, 0.55));
    neck.position.y = 1.02;
    g.add(base, neck);
  } else if (propKind === 'scarab') {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.7), makeMat(0xa16207, 0.75));
    ped.position.y = 0.425;
    const bug = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), makeMat(0x10b981, 0.25, 0.7));
    bug.scale.set(0.9, 0.55, 1.35);
    bug.position.y = 0.98;
    g.add(ped, bug);
  } else if (propKind === 'flask') {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.66), makeMat(0x475569, 0.4, 0.6));
    stand.position.y = 0.36;
    const flask = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.55, 10),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.85 })
    );
    flask.position.y = 1.0;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8), makeMat(0xe2e8f0, 0.3));
    neck.position.y = 1.32;
    g.add(stand, flask, neck);
  } else if (propKind === 'terminal') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.62), makeMat(0x1e293b, 0.4, 0.55));
    body.position.y = 0.575;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.48, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screen.position.set(0, 1.02, 0.28);
    screen.rotation.x = -0.25;
    g.add(body, screen);
  } else if (propKind === 'note') {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.75, 0.55), makeMat(0x334155, 0.55));
    desk.position.y = 0.375;
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.42), makeMat(0xfef9c3, 0.85));
    sheet.position.y = 0.79;
    g.add(desk, sheet);
  } else if (propKind === 'book') {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.82, 0.66), makeMat(0x5c3a21, 0.8));
    ped.position.y = 0.41;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.44), makeMat(0x7c3aed, 0.55));
    cover.position.y = 0.88;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.38), makeMat(0xfef3c7, 0.9));
    pages.position.y = 0.92;
    g.add(ped, cover, pages);
  } else if (propKind === 'shield') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.15, 8), makeMat(0x475569, 0.45, 0.6));
    post.position.y = 0.575;
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.14, 6), makeMat(0x991b1b, 0.4, 0.5));
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, 1.12, 0.12);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), makeMat(0xfbbf24, 0.25, 0.8));
    boss.position.set(0, 1.12, 0.22);
    g.add(post, shield, boss);
  } else {
    // candle / candelabra
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.85, 8), makeMat(0xd97706, 0.35, 0.7));
    stand.position.y = 0.425;
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 8), makeMat(0xfefce8, 0.85));
    wax.position.y = 1.02;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
    fl.position.y = 1.32;
    g.add(stand, wax, fl);
  }
  return g;
}

function getRoomClueDefs(roomId, stages) {
  const safeHint = (i) => {
    const s = stages[i] || stages[0];
    return s ? s.hint : 'Utforsk rommet nøye!';
  };
  if (roomId === 'pharaoh') {
    return [
      { id: 'c0', icon: '📜', name: 'Papyrusrull', propKind: 'scroll', x: -7.8, z: 0.9, lockIdx: 0, text: safeHint(0) },
      { id: 'c1', icon: '⚱️', name: 'Kanopekrukke', propKind: 'urn', x: 7.8, z: -1.1, lockIdx: Math.min(1, stages.length - 1), text: safeHint(1) },
      { id: 'c2', icon: '🪲', name: 'Skarabé-statue', propKind: 'scarab', x: 6.4, z: 3.6, lockIdx: Math.min(2, stages.length - 1), text: safeHint(2) },
    ];
  }
  if (roomId === 'lab') {
    return [
      { id: 'c0', icon: '📋', name: 'Tavle-notat', propKind: 'note', x: -6.4, z: -4.2, lockIdx: 0, text: safeHint(0) },
      { id: 'c1', icon: '🧪', name: 'Reagensglass', propKind: 'flask', x: 6.4, z: -3.4, lockIdx: Math.min(1, stages.length - 1), text: safeHint(1) },
      { id: 'c2', icon: '💻', name: 'Terminal', propKind: 'terminal', x: -7.4, z: 1.8, lockIdx: Math.min(2, stages.length - 1), text: safeHint(2) },
    ];
  }
  return [
    { id: 'c0', icon: '🕯️', name: 'Peishylle', propKind: 'candle', x: -7.8, z: -0.6, lockIdx: 0, text: safeHint(0) },
    { id: 'c1', icon: '📖', name: 'Tryllebok', propKind: 'book', x: 7.4, z: 0.9, lockIdx: Math.min(1, stages.length - 1), text: safeHint(1) },
    { id: 'c2', icon: '🛡️', name: 'Skjold', propKind: 'shield', x: -6.4, z: 3.6, lockIdx: Math.min(2, stages.length - 1), text: safeHint(2) },
  ];
}

export function createEscapeWorld3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f1933);
  scene.fog = new THREE.Fog(0x1f1933, 22, 48);

  const camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 80);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xf3e8ff, 0x1e293b, 1.38);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.15);
  keyLight.position.set(6, 16, 12);
  scene.add(keyLight);
  const roomGlow = new THREE.PointLight(0xa855f7, 2.4, 28);
  roomGlow.position.set(0, 5.4, -1);
  scene.add(roomGlow);
  const warmLight = new THREE.PointLight(0xffa94d, 1.4, 16);
  warmLight.position.set(-7, 2.8, -1);
  scene.add(warmLight);

  const contentGroup = new THREE.Group();
  scene.add(contentGroup);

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
  function spawnBurst(x, y, z, color, count = 10) {
    const mat = getSparkMat(color);
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      sparks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 2.2 + Math.random() * 2.6,
        vz: Math.sin(a) * spd,
        life: 0.6 + Math.random() * 0.25,
      });
    }
  }

  let viewMode = 'lobby';
  let roomData = null;
  let solvedCount = 0;
  let doorMeshes = [];
  let stationEntries = [];
  let clueEntries = [];
  let discoveredClues = new Set();
  let flamesList = [];
  let bubblesList = [];
  let blinkLeds = [];
  let floaters = [];
  let motes = null;
  let exitDoorPivot = null;
  let exitDoorOpen = false;
  let lockOrbMats = [];
  let lobbyExitRing = null;
  let dynamicTextures = [];
  let furnitureObstacles = []; // { x, z, r }

  let player = createAvatarMesh();
  player.root.position.set(0, 0, 2.4);
  player.root.rotation.y = Math.PI;
  scene.add(player.root);

  let partnerAvatar = null;
  let partnerTag = null;
  let partnerTarget = { x: -1.6, z: 2.2 };

  let moveX = 0;
  let moveZ = 0;
  let running = false;
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let lastSyncAt = 0;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function clearContent() {
    while (contentGroup.children.length > 0) {
      contentGroup.remove(contentGroup.children[0]);
    }
    for (const tex of dynamicTextures) {
      tex.dispose();
    }
    dynamicTextures = [];
    doorMeshes = [];
    stationEntries = [];
    clueEntries = [];
    discoveredClues = new Set();
    flamesList = [];
    bubblesList = [];
    blinkLeds = [];
    floaters = [];
    motes = null;
    exitDoorPivot = null;
    exitDoorOpen = false;
    lockOrbMats = [];
    lobbyExitRing = null;
    furnitureObstacles = [];
  }

  function addAmbientMotes(color) {
    const count = 42;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 19;
      pos[i * 3 + 1] = 0.8 + Math.random() * 4.8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 11;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.16, transparent: true, opacity: 0.72 });
    const pts = new THREE.Points(geo, mat);
    contentGroup.add(pts);
    motes = pts;
  }

  function addRoomShell({ floorTex, wallTex, trimColor, rugColor }) {
    dynamicTextures.push(floorTex, wallTex);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(22.6, 0.32, 14.4),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.05 })
    );
    floor.position.set(0, -0.16, 0);
    contentGroup.add(floor);

    const rug = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.04, 5.1), makeMat(rugColor, 0.92));
    rug.position.set(0, 0.02, 0.35);
    contentGroup.add(rug);

    const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(12.15, 0.03, 5.45), makeMat(trimColor, 0.55));
    rugBorder.position.set(0, 0.015, 0.35);
    contentGroup.add(rugBorder);

    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.05 });
    const trimMat = makeMat(trimColor, 0.35, 0.48);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22.8, 6.4, 0.6), wallMat);
    backWall.position.set(0, 3.1, -6.95);
    contentGroup.add(backWall);

    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(23.0, 0.3, 0.74), trimMat);
    backTrim.position.set(0, 6.1, -6.88);
    contentGroup.add(backTrim);

    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.34, 0.68), makeMat(0x1f2937, 0.75));
    baseboard.position.set(0, 0.17, -6.8);
    contentGroup.add(baseboard);

    for (const sx of [-11.2, 11.2]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.4, 14.4), wallMat);
      side.position.set(sx, 3.1, 0);
      contentGroup.add(side);
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.3, 14.6), trimMat);
      sideTrim.position.set(sx, 6.1, 0);
      contentGroup.add(sideTrim);
    }

    // Glødende vegglamper
    const bulbMat = new THREE.MeshBasicMaterial({ color: trimColor });
    for (const tx of [-9.5, -3.5, 3.5, 9.5]) {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.78, 6), makeMat(0x334155));
      holder.position.set(tx, 3.35, -6.48);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
      flame.position.set(tx, 3.84, -6.48);
      contentGroup.add(holder, flame);
    }
  }

  function addPottedPlant(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.66, 8), makeMat(0x9a3412, 0.8));
    pot.position.y = 0.33;
    const leafMat = makeMat(0x16a34a, 0.75);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 6), leafMat);
      leaf.position.set(Math.cos(a) * 0.22, 0.95, Math.sin(a) * 0.22);
      leaf.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42);
      g.add(leaf);
    }
    g.add(pot);
    contentGroup.add(g);
    furnitureObstacles.push({ x, z, r: 0.72 });
  }

  function buildLobby() {
    clearContent();
    viewMode = 'lobby';
    roomData = null;

    scene.background.setHex(0x1d1630);
    scene.fog.color.setHex(0x1d1630);
    hemiLight.color.setHex(0xf3e8ff);
    roomGlow.color.setHex(0xa855f7);
    warmLight.color.setHex(0xfbbf24);
    warmLight.position.set(0, 4.8, 0);

    addRoomShell({
      floorTex: makeCheckerFloorTexture('#463a60', '#312747'),
      wallTex: makeBrickWallTexture('#362b52', '#201836'),
      trimColor: 0xa855f7,
      rugColor: 0x6d28d9,
    });
    addAmbientMotes(0xe9d5ff);

    const lobbySign = makeLabelSprite('🔐 Escape Room-lobby', '#4c1d95', 4.6, 0.9);
    lobbySign.sprite.position.set(0, 5.45, -6.3);
    contentGroup.add(lobbySign.sprite);

    // Dekorative potteplanter i forgrunnshjørnene
    addPottedPlant(-9.4, 4.4);
    addPottedPlant(9.4, 4.4);

    // 3 glødende temadører langs nordveggen med ekte 3D-pynt ved siden av hver!
    for (const d of LOBBY_DOORS) {
      const group = new THREE.Group();
      group.position.set(d.x, 0, -6.45);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 4.2, 0.52), makeMat(d.color, 0.38, 0.35));
      frame.position.y = 2.1;
      const arch = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.32, 0.64), makeMat(0xfde047, 0.3, 0.65));
      arch.position.y = 4.22;
      const portal = new THREE.Mesh(
        new THREE.BoxGeometry(2.62, 3.5, 0.3),
        new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.82 })
      );
      portal.position.set(0, 1.8, 0.14);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), makeMat(0xfde047, 0.25, 0.78));
      knob.position.set(0.86, 1.65, 0.34);

      group.add(frame, arch, portal, knob);
      contentGroup.add(group);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.45, 1.9, 28),
        new THREE.MeshBasicMaterial({ color: d.color, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(d.x, 0.06, d.z);
      contentGroup.add(ring);

      const label = makeLabelSprite(`${d.icon} ${d.name}`, d.badge, 3.6, 0.82);
      label.sprite.position.set(d.x, 4.5, -5.8);
      contentGroup.add(label.sprite);

      // Liten signatur-pynt rett ved siden av hver dør!
      if (d.id === 'pharaoh') {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 4), makeMat(0xf59e0b, 0.32, 0.55));
        pyr.position.set(d.x - 2.35, 0.575, -5.3);
        contentGroup.add(pyr);
      } else if (d.id === 'lab') {
        const tank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 1.65, 10),
          new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72 })
        );
        tank.position.set(d.x + 2.35, 0.9, -5.35);
        contentGroup.add(tank);
      } else if (d.id === 'castle') {
        const crys = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45, 0),
          new THREE.MeshBasicMaterial({ color: 0xc084fc })
        );
        crys.position.set(d.x + 2.35, 1.45, -5.3);
        contentGroup.add(crys);
        floaters.push({ mesh: crys, baseY: 1.45, phase: 0.5 });
      }

      doorMeshes.push({ def: d, ring, portal, group });
    }

    // Utgangsdør i sør
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(LOBBY_EXIT_SPOT.x, 0.06, LOBBY_EXIT_SPOT.z);
    contentGroup.add(exitRing);
    lobbyExitRing = exitRing;

    const exitLabel = makeLabelSprite('🚪 Ut til byen', '#15803d', 2.9, 0.7);
    exitLabel.sprite.position.set(LOBBY_EXIT_SPOT.x, 1.8, LOBBY_EXIT_SPOT.z + 0.65);
    contentGroup.add(exitLabel.sprite);

    player.root.position.set(0, 0, 2.4);
    player.root.rotation.y = Math.PI;
  }

  function buildPharaohProps() {
    // Gull-sarkofag på steinsokkel til venstre
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.36, 1.6), makeMat(0x78552b, 0.82));
    plinth.position.set(-6.8, 0.18, -5.2);
    const sarc = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.82, 1.05), makeMat(0xd97706, 0.32, 0.68));
    sarc.position.set(-6.8, 0.76, -5.2);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.08), makeMat(0x0284c7, 0.45));
    stripe.position.set(-6.8, 0.96, -5.2);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.62), makeMat(0xfde047, 0.25, 0.82));
    mask.position.set(-7.35, 1.25, -5.2);
    contentGroup.add(plinth, sarc, stripe, mask);
    furnitureObstacles.push({ x: -6.8, z: -5.2, r: 1.5 });

    // 4 høye sandsteinsøyler
    const colMat = makeMat(0xd4a373, 0.76);
    const capMat = makeMat(0xb45309, 0.55);
    for (const cx of [-9.4, 9.4]) {
      for (const cz of [-3.3, 2.6]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.64, 5.4, 8), colMat);
        col.position.set(cx, 2.7, cz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.32, 1.38), capMat);
        cap.position.set(cx, 5.45, cz);
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.42), capMat);
        base.position.set(cx, 0.17, cz);
        contentGroup.add(col, cap, base);
        furnitureObstacles.push({ x: cx, z: cz, r: 0.95 });
      }
    }

    // 2 minipyramider ved utgangsporten med gulltupp
    for (const px of [-3.6, 3.6]) {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.8, 4), makeMat(0xc29559, 0.72));
      pyr.position.set(px, 0.9, -5.65);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 4), makeMat(0xfacc15, 0.25, 0.8));
      tip.position.set(px, 1.54, -5.65);
      contentGroup.add(pyr, tip);
    }

    // 4 levende ildfat (braziers)
    contentGroup.add(
      makeBrazier(-4.6, -3.5, flamesList),
      makeBrazier(4.6, -3.5, flamesList),
      makeBrazier(-9.0, 4.1, flamesList),
      makeBrazier(9.0, 4.1, flamesList)
    );

    // Skattekiste til høyre
    contentGroup.add(makeTreasureChest(7.1, -5.25, -0.35));
    furnitureObstacles.push({ x: 7.1, z: -5.25, r: 1.0 });

    // Sanddyner i hjørnene
    const sandMat = makeMat(0xe2be82, 0.95);
    for (const [sx, sz] of [[-10.1, -5.7], [10.1, -5.7], [-10.0, 5.4]]) {
      const dune = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), sandMat);
      dune.scale.set(1.2, 0.28, 1.0);
      dune.position.set(sx, 0.08, sz);
      contentGroup.add(dune);
    }

    // Flytende gyllen sol-skive høyt oppe i sidene/hjørnene så døren er helt fri!
    const sunDisc = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.08, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    sunDisc.position.set(0, 5.95, 0.5);
    contentGroup.add(sunDisc);
    floaters.push({ mesh: sunDisc, baseY: 5.95, phase: 0 });
  }

  function buildLabProps() {
    // Ekte tavle med formler på nordveggen!
    const wbTex = makeWhiteboardTexture();
    dynamicTextures.push(wbTex);
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.5, 0.18), makeMat(0x475569, 0.4, 0.6));
    boardFrame.position.set(-6.4, 3.05, -6.54);
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(4.45, 2.2),
      new THREE.MeshBasicMaterial({ map: wbTex })
    );
    boardFace.position.set(-6.4, 3.05, -6.42);
    contentGroup.add(boardFrame, boardFace);

    // Varsel-stripe foran utgangsdøren
    const hazTex = makeHazardStripeTexture();
    dynamicTextures.push(hazTex);
    const hazard = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 0.62),
      new THREE.MeshBasicMaterial({ map: hazTex })
    );
    hazard.rotation.x = -Math.PI / 2;
    hazard.position.set(0, 0.04, -5.2);
    contentGroup.add(hazard);

    // Lang arbeidsbenk med fargerike kolber og mikroskop!
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.96, 1.35), makeMat(0x334155, 0.42, 0.55));
    bench.position.set(6.4, 0.48, -5.2);
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.14, 1.48), makeMat(0x64748b, 0.3, 0.65));
    benchTop.position.set(6.4, 1.02, -5.2);
    contentGroup.add(bench, benchTop);
    furnitureObstacles.push({ x: 6.4, z: -5.2, r: 1.8 });

    const liquidColors = [0x22d3ee, 0x4ade80, 0xe879f9];
    liquidColors.forEach((col, i) => {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.58, 10),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
      );
      f.position.set(5.1 + i * 0.72, 1.38, -5.1);
      contentGroup.add(f);
    });
    // Mikroskop
    const mBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.52), makeMat(0xe2e8f0, 0.3, 0.6));
    mBase.position.set(7.6, 1.15, -5.2);
    const mTube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.68, 8), makeMat(0x0f172a, 0.35, 0.6));
    mTube.position.set(7.6, 1.54, -5.18);
    mTube.rotation.x = 0.25;
    contentGroup.add(mBase, mTube);

    // 2 glødende energitanker med stigende bobler!
    const tankMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.5 });
    const capMat = makeMat(0x475569, 0.3, 0.75);
    for (const [tx, tz] of [[-9.2, -4.4], [9.2, -3.5]]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 4.1, 14), tankMat);
      tank.position.set(tx, 2.2, tz);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.36, 14), capMat);
      top.position.set(tx, 4.35, tz);
      const bot = top.clone();
      bot.position.y = 0.18;
      contentGroup.add(tank, top, bot);
      furnitureObstacles.push({ x: tx, z: tz, r: 1.2 });
      for (let b = 0; b < 4; b += 1) {
        const bubble = new THREE.Mesh(
          new THREE.SphereGeometry(0.14 + (b % 2) * 0.06, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
        );
        bubble.position.set(tx + (Math.random() - 0.5) * 0.7, 0.6 + b * 0.9, tz + (Math.random() - 0.5) * 0.5);
        contentGroup.add(bubble);
        bubblesList.push({ mesh: bubble, minY: 0.55, maxY: 4.0, spd: 0.9 + Math.random() * 0.8 });
      }
    }

    // Server-rack med blinkende LED-lamper!
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.3, 1.15), makeMat(0x0f172a, 0.4, 0.55));
    rack.position.set(-9.5, 1.65, 1.1);
    contentGroup.add(rack);
    furnitureObstacles.push({ x: -9.5, z: 1.1, r: 1.05 });
    const ledPalette = [0x4ade80, 0x38bdf8, 0xfacc15, 0xf43f5e];
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const lm = new THREE.MeshBasicMaterial({ color: ledPalette[(r + c) % 4] });
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.08), lm);
        led.position.set(-9.8 + c * 0.3, 0.9 + r * 0.42, 1.7);
        contentGroup.add(led);
        blinkLeds.push({ mat: lm, baseColor: ledPalette[(r + c) % 4], speed: 2.2 + ((r * 3 + c) % 5) });
      }
    }
  }

  function buildCastleProps() {
    // 2 buede glassmaleri-vinduer med måne på nordveggen!
    const glassTex = makeStainedGlassTexture();
    dynamicTextures.push(glassTex);
    const winMat = new THREE.MeshBasicMaterial({ map: glassTex });
    for (const wx of [-3.6, 3.6]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.4, 0.24), makeMat(0x1f2937, 0.55));
      frame.position.set(wx, 3.5, -6.58);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 3.05), winMat);
      pane.position.set(wx, 3.5, -6.44);
      contentGroup.add(frame, pane);
    }

    // 2 store fulle bokhyller med fargerike bøker!
    const shelfL = makeBookcase(2.8, 3.9);
    shelfL.position.set(-7.1, 0, -5.85);
    const shelfR = makeBookcase(2.8, 3.9);
    shelfR.position.set(7.1, 0, -5.85);
    contentGroup.add(shelfL, shelfR);
    furnitureObstacles.push({ x: -7.1, z: -5.85, r: 1.45 }, { x: 7.1, z: -5.85, r: 1.45 });

    // Varm steinpeis på venstre vegg med levende flammer!
    const fpBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.75, 2.6), makeMat(0x475569, 0.88));
    fpBase.position.set(-9.95, 1.375, -0.7);
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.28, 2.9), makeMat(0x334155, 0.8));
    mantel.position.set(-9.95, 2.86, -0.7);
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 1.5), makeMat(0x0f172a, 0.95));
    firebox.position.set(-9.5, 0.72, -0.7);
    const fpFlameOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.98, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    fpFlameOuter.position.set(-9.35, 0.85, -0.7);
    const fpFlameInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.65, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    fpFlameInner.position.set(-9.35, 0.72, -0.7);
    contentGroup.add(fpBase, mantel, firebox, fpFlameOuter, fpFlameInner);
    flamesList.push({ outer: fpFlameOuter, inner: fpFlameInner, phase: 1.1 });
    furnitureObstacles.push({ x: -9.85, z: -0.7, r: 1.45 });

    // Alkymi-bord til høyre med trylledrikker & åpen bok
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 2.8), makeMat(0x5c3a21, 0.78));
    tbl.position.set(9.1, 0.46, 0.4);
    const bottle1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xc084fc }));
    bottle1.position.set(8.95, 1.1, -0.2);
    const bottle2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
    bottle2.position.set(9.2, 1.06, 0.95);
    contentGroup.add(tbl, bottle1, bottle2);
    furnitureObstacles.push({ x: 9.1, z: 0.4, r: 1.35 });

    // Røde fløyelsbannere
    const bannerMat = makeMat(0x991b1b, 0.85);
    const goldMat = makeMat(0xfbbf24, 0.3, 0.7);
    for (const bx of [-10.75, 10.75]) {
      const ban = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 1.15), bannerMat);
      ban.position.set(bx, 3.8, -3.5);
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.4), goldMat);
      rod.position.set(bx, 5.15, -3.5);
      contentGroup.add(ban, rod);
    }

    // Skattekiste & flytende krystall-lysekrone
    contentGroup.add(makeTreasureChest(7.2, 4.15, -2.6));
    furnitureObstacles.push({ x: 7.2, z: 4.15, r: 0.95 });

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    orb.position.set(0, 5.95, 0.45);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.07, 8, 20),
      makeMat(0xfbbf24, 0.25, 0.8)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 5.95, 0.45);
    contentGroup.add(orb, ring);
    floaters.push({ mesh: orb, baseY: 5.95, phase: 0.2 });
    floaters.push({ mesh: ring, baseY: 5.95, phase: 1.5 });
  }

  function buildRoom(run, initialSolvedCount = 0) {
    clearContent();
    viewMode = 'room';
    roomData = run;
    solvedCount = initialSolvedCount;

    const theme = ROOM_THEMES[run.room.id] || ROOM_THEMES.pharaoh;
    scene.background.setHex(theme.bg);
    scene.fog.color.setHex(theme.bg);
    hemiLight.color.setHex(theme.ambient);
    roomGlow.color.setHex(theme.accent);

    if (run.room.id === 'pharaoh') {
      warmLight.color.setHex(0xff9f43);
      warmLight.position.set(-5, 3.0, -2);
      addRoomShell({
        floorTex: makeCheckerFloorTexture('#c29559', '#b08245'),
        wallTex: makeBrickWallTexture('#996d3c', '#5e401f', '#eab308'),
        trimColor: theme.trim,
        rugColor: theme.rug,
      });
      buildPharaohProps();
      addAmbientMotes(0xfde68a);
    } else if (run.room.id === 'lab') {
      warmLight.color.setHex(0x38bdf8);
      warmLight.position.set(6, 3.5, -2);
      addRoomShell({
        floorTex: makeCheckerFloorTexture('#1e293b', '#172033', 'rgba(34,211,238,0.28)', true),
        wallTex: makeBrickWallTexture('#1e3a5f', '#0f172a'),
        trimColor: theme.trim,
        rugColor: theme.rug,
      });
      buildLabProps();
      addAmbientMotes(0x7dd3fc);
    } else {
      warmLight.color.setHex(0xf97316);
      warmLight.position.set(-8.5, 2.2, -0.7);
      addRoomShell({
        floorTex: makeCheckerFloorTexture('#3d3054', '#2e2440'),
        wallTex: makeBrickWallTexture('#433261', '#1f1630'),
        trimColor: theme.trim,
        rugColor: theme.rug,
      });
      buildCastleProps();
      addAmbientMotes(0xd8b4fe);
    }

    // Stor låst utgangsdør på nordveggen med glødende låselys for hvert steg!
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.45, 0.62), makeMat(theme.trim, 0.36, 0.45));
    doorFrame.position.set(0, 2.22, -6.5);
    contentGroup.add(doorFrame);

    exitDoorPivot = new THREE.Group();
    exitDoorPivot.position.set(-1.58, 0, -6.3);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.16, 3.9, 0.3), makeMat(0x1f2937, 0.6, 0.4));
    doorLeaf.position.set(1.58, 1.95, 0);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.36), makeMat(0xfacc15, 0.25, 0.8));
    doorHandle.position.set(2.58, 1.8, 0);
    exitDoorPivot.add(doorLeaf, doorHandle);
    contentGroup.add(exitDoorPivot);

    const nStages = run.stages.length;
    for (let i = 0; i < nStages; i += 1) {
      const lm = new THREE.MeshBasicMaterial({ color: i < solvedCount ? 0x4ade80 : 0xef4444 });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lm);
      orb.position.set((i - (nStages - 1) / 2) * 0.74, 4.72, -6.12);
      contentGroup.add(orb);
      lockOrbMats.push(lm);
    }

    const roomBanner = makeLabelSprite(`${run.room.icon} ${run.room.name}`, '#0f172a', 4.1, 0.82);
    roomBanner.sprite.position.set(0, 5.5, -6.1);
    contentGroup.add(roomBanner.sprite);

    // Unike fysiske 3D-låsemøbler for hvert steg!
    const spots = getStationPositions(nStages);
    run.stages.forEach((stage, i) => {
      const [sx, sz] = spots[i];
      const built = buildPuzzleStationProp(stage.type, theme.trim);
      built.group.position.set(sx, 0, sz);
      contentGroup.add(built.group);

      const stateColor = i < solvedCount ? 0x4ade80 : i === solvedCount ? 0xfacc15 : 0x64748b;
      built.accentMat.color.setHex(stateColor);

      const ringMat = new THREE.MeshBasicMaterial({
        color: stateColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: i === solvedCount ? 0.92 : 0.45,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.52, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, 0.055, sz);
      contentGroup.add(ring);

      const icon = PUZZLE_ICONS[stage.type] || '🔐';
      const shortName = PUZZLE_SHORT_NAMES[stage.type] || `Lås ${i + 1}`;
      const label = makeLabelSprite(`${icon} ${i + 1}: ${shortName}`, i < solvedCount ? '#15803d' : '#1e293b', 2.85, 0.62);
      label.sprite.position.set(sx, 2.55, sz);
      contentGroup.add(label.sprite);

      stationEntries.push({
        index: i,
        stage,
        x: sx,
        z: sz,
        gem: built.accentMesh,
        gemMat: built.accentMat,
        ring,
        ringMat,
        group: built.group,
        label,
      });
    });

    // 3 fysiske, klikkbare ledetråd-ting gjemt rundt i rommet!
    const clueDefs = getRoomClueDefs(run.room.id, run.stages);
    clueDefs.forEach((def) => {
      const mesh = makeCluePropMesh(def.propKind);
      mesh.position.set(def.x, 0, def.z);
      contentGroup.add(mesh);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.92, 20), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(def.x, 0.055, def.z);
      contentGroup.add(ring);

      const label = makeLabelSprite(`${def.icon} ${def.name}`, '#0369a1', 2.4, 0.56);
      label.sprite.position.set(def.x, 1.85, def.z);
      contentGroup.add(label.sprite);

      clueEntries.push({ ...def, group: mesh, ring, ringMat, label });
    });

    player.root.position.set(0, 0, 4.7);
    player.root.rotation.y = Math.PI;
  }

  function markClueDiscovered(clueId) {
    if (discoveredClues.has(clueId)) return false;
    discoveredClues.add(clueId);
    const entry = clueEntries.find((c) => c.id === clueId);
    if (entry) {
      entry.ringMat.color.setHex(0x4ade80);
      entry.ringMat.opacity = 0.55;
      spawnBurst(entry.x, 1.15, entry.z, 0x38bdf8, 10);
    }
    return true;
  }

  function updateSolvedCount(nextSolved) {
    solvedCount = nextSolved;
    lockOrbMats.forEach((lm, i) => {
      lm.color.setHex(i < solvedCount ? 0x4ade80 : 0xef4444);
    });
    stationEntries.forEach((st, i) => {
      const col = i < solvedCount ? 0x4ade80 : i === solvedCount ? 0xfacc15 : 0x64748b;
      st.gemMat.color.setHex(col);
      st.ringMat.color.setHex(col);
      st.ringMat.opacity = i === solvedCount ? 0.92 : i < solvedCount ? 0.72 : 0.35;
      if (i === solvedCount - 1) {
        spawnBurst(st.x, 1.7, st.z, 0x4ade80, 14);
      }
    });
    if (roomData && solvedCount >= roomData.stages.length && !exitDoorOpen) {
      exitDoorOpen = true;
      spawnBurst(0, 2.2, -5.8, 0xfacc15, 22);
      spawnBurst(0, 2.6, -5.8, 0x4ade80, 18);
    }
  }

  function setPartner(active, name = 'Venn', appearance = {}) {
    if (partnerAvatar) {
      scene.remove(partnerAvatar.root);
      partnerAvatar = null;
      partnerTag = null;
    }
    if (!active) return;
    partnerAvatar = createAvatarMesh(appearance);
    partnerTag = makeLabelSprite(`👥 ${name}`, '#0f766e', 2.2, 0.56);
    partnerTag.sprite.position.set(0, 2.38, 0);
    partnerAvatar.root.add(partnerTag.sprite);
    partnerAvatar.root.position.set(-1.8, 0, 4.4);
    scene.add(partnerAvatar.root);
    partnerTarget = { x: -1.8, z: 4.4 };
  }

  function setPartnerPosition(x, z) {
    partnerTarget.x = Math.max(-9.6, Math.min(9.6, Number(x) || 0));
    partnerTarget.z = Math.max(-4.8, Math.min(5.6, Number(z) || 0));
  }

  function setPlayerAppearance(appearance) {
    const pos = player.root.position.clone();
    const rot = player.root.rotation.y;
    scene.remove(player.root);
    player = createAvatarMesh(appearance);
    player.root.position.copy(pos);
    player.root.rotation.y = rot;
    scene.add(player.root);
  }

  function setMovement(dx, dz) {
    moveX = dx;
    moveZ = dz;
  }

  function getProximity() {
    const px = player.root.position.x;
    const pz = player.root.position.z;
    if (viewMode === 'lobby') {
      for (const d of LOBBY_DOORS) {
        if (Math.hypot(px - d.x, pz - d.z) <= d.radius) {
          return { kind: 'door', door: d };
        }
      }
      if (Math.hypot(px - LOBBY_EXIT_SPOT.x, pz - LOBBY_EXIT_SPOT.z) <= LOBBY_EXIT_SPOT.radius) {
        return { kind: 'exit' };
      }
      return null;
    }
    // Sjekk nærmeste ledetråd-ting
    let bestClue = null;
    let bestClueDist = 2.05;
    for (const c of clueEntries) {
      const dist = Math.hypot(px - c.x, pz - c.z);
      if (dist <= bestClueDist) {
        bestClueDist = dist;
        bestClue = c;
      }
    }
    if (bestClue) return { kind: 'clue', clue: bestClue };

    // Sjekk nærmeste uløste låsemøbel
    let best = null;
    let bestDist = 2.5;
    for (const st of stationEntries) {
      if (st.index < solvedCount) continue;
      const dist = Math.hypot(px - st.x, pz - st.z);
      if (dist <= bestDist) {
        bestDist = dist;
        best = st;
      }
    }
    if (best) return { kind: 'station', station: best };
    return null;
  }

  function handlePointerClick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    if (viewMode === 'lobby') {
      for (const dm of doorMeshes) {
        if (raycaster.intersectObject(dm.group, true).length > 0) {
          return { kind: 'door', door: dm.def };
        }
      }
      if (lobbyExitRing && raycaster.intersectObject(lobbyExitRing, true).length > 0) {
        return { kind: 'exit' };
      }
      return null;
    }
    for (const c of clueEntries) {
      if (raycaster.intersectObject(c.group, true).length > 0) {
        return { kind: 'clue', clue: c };
      }
    }
    for (const st of stationEntries) {
      if (raycaster.intersectObject(st.group, true).length > 0) {
        return { kind: 'station', station: st };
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

  function clampPlayerPosition(nx, nz) {
    let x = Math.max(-9.4, Math.min(9.4, nx));
    let z = Math.max(-4.5, Math.min(5.6, nz));
    for (const obs of furnitureObstacles) {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const d = Math.hypot(dx, dz);
      const minDist = obs.r + 0.45;
      if (d < minDist && d > 0.001) {
        x = obs.x + (dx / d) * minDist;
        z = obs.z + (dz / d) * minDist;
      }
    }
    return [x, z];
  }

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    const len = Math.hypot(moveX, moveZ);
    if (len > 0.01) {
      const nx = moveX / len;
      const nz = moveZ / len;
      const [px, pz] = clampPlayerPosition(
        player.root.position.x + nx * MOVE_SPEED * dt,
        player.root.position.z + nz * MOVE_SPEED * dt
      );
      player.root.position.x = px;
      player.root.position.z = pz;
      player.root.rotation.y = Math.atan2(nx, nz);
      const walk = elapsed * 12;
      player.leftLeg.rotation.x = Math.sin(walk) * 0.45;
      player.rightLeg.rotation.x = -Math.sin(walk) * 0.45;
      player.body.position.y = Math.abs(Math.sin(walk)) * 0.08;
      if (callbacks.onMove && now - lastSyncAt >= 90) {
        lastSyncAt = now;
        callbacks.onMove(player.root.position.x, player.root.position.z);
      }
    } else {
      player.leftLeg.rotation.x *= 0.85;
      player.rightLeg.rotation.x *= 0.85;
      player.body.position.y = Math.sin(elapsed * 2.5) * 0.03;
    }

    if (partnerAvatar) {
      const dx = partnerTarget.x - partnerAvatar.root.position.x;
      const dz = partnerTarget.z - partnerAvatar.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) {
        partnerAvatar.root.position.x += dx * Math.min(1, dt * 8);
        partnerAvatar.root.position.z += dz * Math.min(1, dt * 8);
        partnerAvatar.root.rotation.y = Math.atan2(dx, dz);
      }
    }

    const pulse = 1.0 + Math.sin(elapsed * 3.8) * 0.065;
    if (viewMode === 'lobby') {
      for (const dm of doorMeshes) dm.ring.scale.setScalar(pulse);
      if (lobbyExitRing) lobbyExitRing.scale.setScalar(pulse);
    } else {
      for (const st of stationEntries) {
        if (st.index === solvedCount) st.ring.scale.setScalar(pulse);
        if (st.gem && st.stage.type !== 'switches' && st.stage.type !== 'pairs') {
          st.gem.rotation.y += dt * (st.index === solvedCount ? 2.4 : 0.8);
        }
      }
      for (const c of clueEntries) {
        if (!discoveredClues.has(c.id)) {
          c.ring.scale.setScalar(1.0 + Math.sin(elapsed * 4.2 + c.x) * 0.08);
        }
      }
      if (exitDoorPivot && exitDoorOpen) {
        exitDoorPivot.rotation.y += (-Math.PI / 1.9 - exitDoorPivot.rotation.y) * Math.min(1, dt * 3.8);
      }
    }

    // Levende flammer i ildfat & peis!
    for (const f of flamesList) {
      const s = 0.88 + Math.sin(elapsed * 12 + f.phase) * 0.14;
      f.outer.scale.set(1, s, 1);
      f.inner.scale.set(1, 0.92 + Math.cos(elapsed * 16 + f.phase) * 0.12, 1);
    }
    // Stigende bobler i lab-tankene!
    for (const b of bubblesList) {
      b.mesh.position.y += b.spd * dt;
      if (b.mesh.position.y > b.maxY) b.mesh.position.y = b.minY;
    }
    // Blinkende LEDs på server-rack!
    for (const led of blinkLeds) {
      const on = Math.sin(elapsed * led.speed) > -0.2;
      led.mat.color.setHex(on ? led.baseColor : 0x1e293b);
    }
    // Svevende krystaller / sol-skive!
    for (const fl of floaters) {
      fl.mesh.rotation.y += dt * 1.1;
      fl.mesh.position.y = fl.baseY + Math.sin(elapsed * 2.2 + fl.phase) * 0.14;
    }
    // Svevende støv / magiske partikler
    if (motes) {
      motes.rotation.y = Math.sin(elapsed * 0.14) * 0.08;
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        sparks.splice(i, 1);
        continue;
      }
      s.vy -= 8.5 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.05, s.life * 1.5));
    }

    const cx = player.root.position.x * 0.42;
    const cz = player.root.position.z * 0.34 + 11.45;
    camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 5);
    camera.position.y += (8.35 - camera.position.y) * Math.min(1, dt * 5);
    camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 5);
    camera.lookAt(player.root.position.x * 0.42, 1.55, -2.6);

    renderer.render(scene, camera);
  }

  function start(appearance = {}) {
    setPlayerAppearance(appearance);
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
  }

  return {
    start,
    stop,
    buildLobby,
    buildRoom,
    updateSolvedCount,
    markClueDiscovered,
    getDiscoveredCluesCount: () => discoveredClues.size,
    getTotalCluesCount: () => clueEntries.length,
    setPartner,
    setPartnerPosition,
    setPlayerAppearance,
    setMovement,
    getProximity,
    handlePointerClick,
    isRunning: () => running,
    getViewMode: () => viewMode,
  };
}
