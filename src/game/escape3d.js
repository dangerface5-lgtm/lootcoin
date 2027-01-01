// Eget 3D Escape Room & 3D Lobby i Three.js!
// - Lobbyen: gå mellom 3 glødende temadører langs nordveggen (Faraos Kammer, Galskapens Lab, Skyggenes Borg)
//   + utgangsdør i sør («Ut til byen»).
// - Inne i hvert rom: ekte 3D-vegger, gulv, lys, pynt (søyler/sarkofag, energitanker, krystaller/bøker),
//   en stor låst utgangsdør med glødende låselys, og fysiske 3D-oppgavepiedestaler!
// - I Co-op ser du lagkameratens 3D-karakter gå rundt inne i samme rom!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const MOVE_SPEED = 7.6;

export const LOBBY_DOORS = [
  { id: 'pharaoh', name: 'Faraos Kammer', icon: '🏛️', x: -6.4, z: -4.4, color: 0xf59e0b, badge: '#b45309', radius: 2.6 },
  { id: 'lab', name: 'Galskapens Lab', icon: '🔬', x: 0.0, z: -4.4, color: 0x06b6d4, badge: '#0e7490', radius: 2.6 },
  { id: 'castle', name: 'Skyggenes Borg', icon: '🏰', x: 6.4, z: -4.4, color: 0xa855f7, badge: '#6d28d9', radius: 2.6 },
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
    bg: 0x2d1e12,
    floor: 0xb48a54,
    wall: 0x8f6639,
    trim: 0xf59e0b,
    rug: 0x0e7490,
    ambient: 0xffe4b5,
    accent: 0xfbbf24,
  },
  lab: {
    bg: 0x0b1628,
    floor: 0x1e293b,
    wall: 0x172554,
    trim: 0x22d3ee,
    rug: 0x0891b2,
    ambient: 0xcffafe,
    accent: 0x38bdf8,
  },
  castle: {
    bg: 0x19102e,
    floor: 0x2e2442,
    wall: 0x3b2a5a,
    trim: 0xc084fc,
    rug: 0x6d28d9,
    ambient: 0xe9d5ff,
    accent: 0xa855f7,
  },
};

function makeMat(color, roughness = 0.78, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function makeLabelSprite(text, bgColor = '#5b21b6', scaleW = 3.2, scaleH = 0.82) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 82;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 62, 22);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text || '').slice(0, 20), 160, 42);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(scaleW, scaleH, 1);
  return { sprite, texture };
}

function createAvatarMesh(appearance = {}) {
  const app = normalizeAppearance(appearance || {});
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 })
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
  word: '🔤',
  pairs: '𓂀',
};

function getStationPositions(count) {
  if (count === 3) return [[-5.6, -0.4], [0.0, 1.2], [5.6, -0.4]];
  if (count === 4) return [[-6.8, -1.0], [-2.5, 1.3], [2.5, 1.3], [6.8, -1.0]];
  return [[-7.4, -1.2], [-3.8, 1.2], [0.0, 2.0], [3.8, 1.2], [7.4, -1.2]];
}

export function createEscapeWorld3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f1933);
  scene.fog = new THREE.Fog(0x1f1933, 20, 44);

  const camera = new THREE.PerspectiveCamera(48, 16 / 10, 0.1, 80);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xf3e8ff, 0x1e293b, 1.35);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.2);
  keyLight.position.set(6, 16, 12);
  scene.add(keyLight);
  const roomGlow = new THREE.PointLight(0xa855f7, 2.2, 26);
  roomGlow.position.set(0, 5.2, -1);
  scene.add(roomGlow);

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

  let viewMode = 'lobby'; // 'lobby' | 'room'
  let roomData = null;
  let solvedCount = 0;
  let doorMeshes = [];
  let stationEntries = [];
  let exitDoorPivot = null;
  let exitDoorOpen = false;
  let lockOrbMats = [];
  let lobbyExitRing = null;

  let player = createAvatarMesh();
  player.root.position.set(0, 0, 2.2);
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
    doorMeshes = [];
    stationEntries = [];
    exitDoorPivot = null;
    exitDoorOpen = false;
    lockOrbMats = [];
    lobbyExitRing = null;
  }

  function addBoxRoomShell(floorColor, wallColor, trimColor, rugColor) {
    // Gulv
    const floor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 14), makeMat(floorColor, 0.85));
    floor.position.set(0, -0.15, 0);
    contentGroup.add(floor);

    // Teppe / sentermarkering
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 5.2), makeMat(rugColor, 0.92));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.02, 0.2);
    contentGroup.add(rug);

    const trimMat = makeMat(trimColor, 0.35, 0.45);
    // Nordvegg
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22.4, 6.2, 0.6), makeMat(wallColor, 0.82));
    backWall.position.set(0, 3.0, -6.9);
    contentGroup.add(backWall);

    // List oppe på nordvegg
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.28, 0.72), trimMat);
    backTrim.position.set(0, 5.95, -6.85);
    contentGroup.add(backTrim);

    // Sidevegger
    for (const sx of [-11.0, 11.0]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 14.2), makeMat(wallColor, 0.84));
      side.position.set(sx, 3.0, 0);
      contentGroup.add(side);
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 14.4), trimMat);
      sideTrim.position.set(sx, 5.95, 0);
      contentGroup.add(sideTrim);
    }

    // Glødende fakler / vegglamper
    const bulbMat = new THREE.MeshBasicMaterial({ color: trimColor });
    for (const tx of [-9.4, -3.3, 3.3, 9.4]) {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.8, 6), makeMat(0x334155));
      holder.position.set(tx, 3.2, -6.42);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
      flame.position.set(tx, 3.72, -6.42);
      contentGroup.add(holder, flame);
    }
  }

  function buildLobby() {
    clearContent();
    viewMode = 'lobby';
    roomData = null;

    scene.background.setHex(0x1f1933);
    scene.fog.color.setHex(0x1f1933);
    hemiLight.color.setHex(0xf3e8ff);
    roomGlow.color.setHex(0xa855f7);

    addBoxRoomShell(0x37304d, 0x26203d, 0xa855f7, 0x5b21b6);

    const lobbySign = makeLabelSprite('🔐 Escape Room-lobby', '#4c1d95', 4.6, 0.96);
    lobbySign.sprite.position.set(0, 5.38, -6.3);
    contentGroup.add(lobbySign.sprite);

    // 3 glødende temadører langs nordveggen!
    for (const d of LOBBY_DOORS) {
      const group = new THREE.Group();
      group.position.set(d.x, 0, -6.45);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.1, 0.48), makeMat(d.color, 0.4, 0.35));
      frame.position.y = 2.05;
      const portal = new THREE.Mesh(
        new THREE.BoxGeometry(2.55, 3.45, 0.3),
        new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.78 })
      );
      portal.position.set(0, 1.78, 0.14);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), makeMat(0xfde047, 0.25, 0.75));
      knob.position.set(0.85, 1.65, 0.34);

      group.add(frame, portal, knob);
      contentGroup.add(group);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.45, 1.9, 28),
        new THREE.MeshBasicMaterial({ color: d.color, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(d.x, 0.05, d.z);
      contentGroup.add(ring);

      const label = makeLabelSprite(`${d.icon} ${d.name}`, d.badge, 3.6, 0.86);
      label.sprite.position.set(d.x, 4.35, -5.85);
      contentGroup.add(label.sprite);

      doorMeshes.push({ def: d, ring, portal, group });
    }

    // Utgangsdør i sør
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.65, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(LOBBY_EXIT_SPOT.x, 0.05, LOBBY_EXIT_SPOT.z);
    contentGroup.add(exitRing);
    lobbyExitRing = exitRing;

    const exitLabel = makeLabelSprite('🚪 Ut til byen', '#15803d', 2.9, 0.72);
    exitLabel.sprite.position.set(LOBBY_EXIT_SPOT.x, 1.85, LOBBY_EXIT_SPOT.z + 0.6);
    contentGroup.add(exitLabel.sprite);

    player.root.position.set(0, 0, 2.4);
    player.root.rotation.y = Math.PI;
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

    addBoxRoomShell(theme.floor, theme.wall, theme.trim, theme.rug);

    // Temaspesifikk 3D-rompynt!
    if (run.room.id === 'pharaoh') {
      const colMat = makeMat(0xd4a373, 0.75);
      for (const cx of [-8.8, 8.8]) {
        for (const cz of [-3.5, 2.5]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 5.2, 8), colMat);
          col.position.set(cx, 2.6, cz);
          contentGroup.add(col);
        }
      }
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 4), makeMat(0xf59e0b, 0.35, 0.5));
      pyr.position.set(-7.2, 0.75, -5.2);
      const pyr2 = pyr.clone();
      pyr2.position.set(7.2, 0.75, -5.2);
      contentGroup.add(pyr, pyr2);
    } else if (run.room.id === 'lab') {
      const tankMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 });
      const capMat = makeMat(0x475569, 0.35, 0.7);
      for (const tx of [-8.2, 8.2]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 4.2, 12), tankMat);
        tank.position.set(tx, 2.2, -5.0);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 12), capMat);
        top.position.set(tx, 4.4, -5.0);
        const bot = top.clone();
        bot.position.y = 0.2;
        contentGroup.add(tank, top, bot);
      }
    } else {
      // Skyggenes Borg: bokhyller & flytende krystaller!
      const shelfMat = makeMat(0x5c3a21);
      for (const sx of [-8.4, 8.4]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 0.9), shelfMat);
        shelf.position.set(sx, 1.9, -5.6);
        contentGroup.add(shelf);
      }
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshBasicMaterial({ color: 0xc084fc })
      );
      orb.position.set(0, 4.8, -1.2);
      contentGroup.add(orb);
    }

    // Stor låst utgangsdør på nordveggen med glødende låselys for hvert steg!
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.4, 0.6), makeMat(theme.trim, 0.38, 0.4));
    doorFrame.position.set(0, 2.2, -6.5);
    contentGroup.add(doorFrame);

    exitDoorPivot = new THREE.Group();
    exitDoorPivot.position.set(-1.55, 0, -6.3);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.85, 0.28), makeMat(0x1f2937, 0.65, 0.35));
    doorLeaf.position.set(1.55, 1.92, 0);
    const doorGold = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.34), makeMat(0xfacc15, 0.3, 0.7));
    doorGold.position.set(2.55, 1.8, 0);
    exitDoorPivot.add(doorLeaf, doorGold);
    contentGroup.add(exitDoorPivot);

    const nStages = run.stages.length;
    for (let i = 0; i < nStages; i += 1) {
      const lm = new THREE.MeshBasicMaterial({ color: i < solvedCount ? 0x4ade80 : 0xef4444 });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lm);
      orb.position.set((i - (nStages - 1) / 2) * 0.72, 4.65, -6.12);
      contentGroup.add(orb);
      lockOrbMats.push(lm);
    }

    const roomBanner = makeLabelSprite(`${run.room.icon} ${run.room.name}`, '#0f172a', 4.1, 0.86);
    roomBanner.sprite.position.set(0, 5.45, -6.1);
    contentGroup.add(roomBanner.sprite);

    // Fysiske 3D-oppgavepiedestaler spredt i rommet!
    const spots = getStationPositions(nStages);
    run.stages.forEach((stage, i) => {
      const [sx, sz] = spots[i];
      const g = new THREE.Group();
      g.position.set(sx, 0, sz);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.96, 1.05, 8), makeMat(0x334155, 0.6, 0.3));
      base.position.y = 0.52;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 1.05), makeMat(theme.trim, 0.35, 0.5));
      top.position.y = 1.1;
      const gemMat = new THREE.MeshBasicMaterial({ color: i < solvedCount ? 0x4ade80 : i === solvedCount ? 0xfacc15 : 0x64748b });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), gemMat);
      gem.position.y = 1.78;
      g.add(base, top, gem);
      contentGroup.add(g);

      const ringMat = new THREE.MeshBasicMaterial({
        color: i < solvedCount ? 0x4ade80 : i === solvedCount ? 0xfacc15 : 0x64748b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: i === solvedCount ? 0.92 : 0.45,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(sx, 0.05, sz);
      contentGroup.add(ring);

      const icon = PUZZLE_ICONS[stage.type] || '🔐';
      const label = makeLabelSprite(`${icon} Lås ${i + 1}`, i < solvedCount ? '#15803d' : '#1e293b', 2.4, 0.62);
      label.sprite.position.set(sx, 2.68, sz);
      contentGroup.add(label.sprite);

      stationEntries.push({ index: i, stage, x: sx, z: sz, gem, gemMat, ring, ringMat, group: g, label });
    });

    player.root.position.set(0, 0, 4.6);
    player.root.rotation.y = Math.PI;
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
      spawnBurst(0, 2.6, -5.8, 0x4ade80, 16);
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
    partnerTarget.z = Math.max(-5.2, Math.min(5.6, Number(z) || 0));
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
    // Inne i et escape room: sjekk nærmeste aktive/uløste piedestal!
    let best = null;
    let bestDist = 2.6;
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
      player.root.position.x = Math.max(-9.6, Math.min(9.6, player.root.position.x + nx * MOVE_SPEED * dt));
      player.root.position.z = Math.max(-4.8, Math.min(5.6, player.root.position.z + nz * MOVE_SPEED * dt));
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

    const pulse = 1.0 + Math.sin(elapsed * 3.8) * 0.06;
    if (viewMode === 'lobby') {
      for (const dm of doorMeshes) dm.ring.scale.setScalar(pulse);
      if (lobbyExitRing) lobbyExitRing.scale.setScalar(pulse);
    } else {
      for (const st of stationEntries) {
        st.gem.rotation.y += dt * (st.index === solvedCount ? 2.6 : 1.0);
        st.gem.position.y = 1.78 + Math.sin(elapsed * 3.2 + st.index) * 0.1;
        if (st.index === solvedCount) st.ring.scale.setScalar(pulse);
      }
      if (exitDoorPivot && exitDoorOpen) {
        exitDoorPivot.rotation.y += (-Math.PI / 1.9 - exitDoorPivot.rotation.y) * Math.min(1, dt * 3.8);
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
      s.vy -= 8.5 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.05, s.life * 1.5));
    }

    const cx = player.root.position.x * 0.42;
    const cz = player.root.position.z * 0.35 + 11.4;
    camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 5);
    camera.position.y += (8.8 - camera.position.y) * Math.min(1, dt * 5);
    camera.position.z += (cz - camera.position.z) * Math.min(1, dt * 5);
    camera.lookAt(player.root.position.x * 0.45, 1.5, -2.5);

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
