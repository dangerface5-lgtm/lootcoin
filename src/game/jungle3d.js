// 🌴 Skattejakt på Gulløya — 3D Jungel-hinderløype med masse palmer, kasser og loot!
// - Deterministisk Mulberry32 seed så venner i co-op løper EXACT samme løype live!
// - Fri 3D-bevegelse (Piltaster / WASD / touch-joystick) + HOPP (Space) over kasser & rullende stokker!
// - Over 50 vaiende palmer, jungelbusker, bambus, blomster, trebroer over turkise laguner,
//   gamle steinbuer, stabler med trekasser, tiki-fakler og gyllen skatteport i mål!
// - Masse loot: 🪙 mynter, 💎 edelstener, 🎁 knusbare loot-kasser og 🏆 5 store skattekister!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const COURSE_START_Z = 5;
const COURSE_FINISH_Z = -112;
const COURSE_HALF_W = 8.4;
const BASE_MOVE_SPEED = 9.2;
const BOOST_MOVE_SPEED = 14.2;
const JUMP_SPEED = 10.6;
const GRAVITY = 27.5;
const ROUND_TIME_SEC = 75;

function createRng(seed) {
  let a = (Number(seed) || 123456789) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeMat(color, roughness = 0.78, metalness = 0.06, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
    ...extra,
  });
}

function makeLabelSprite(text, bgColor = '#065f46', scaleW = 2.6, scaleH = 0.65) {
  const label = String(text || '').slice(0, 24);
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(8, 8, 304, 56, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();
  let fontSize = 24;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(label).width > 272 && fontSize > 15) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 160, 36, 276);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(scaleW, scaleH, 1);
  return sprite;
}

function createAvatarMesh(appearance = {}) {
  const app = normalizeAppearance(appearance || {});
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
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
  return { root, body, shadow, leftLeg, rightLeg };
}

export function createJungleGame3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x5fd0f7);
  scene.fog = new THREE.Fog(0x7dd8f5, 38, 108);

  const camera = new THREE.PerspectiveCamera(52, 16 / 10, 0.1, 160);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xfffbeb, 0x166534, 1.42);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1c1, 1.35);
  sun.position.set(16, 28, 18);
  scene.add(sun);

  const courseGroup = new THREE.Group();
  scene.add(courseGroup);

  // Delte geometrier & materialer for smørmyk FPS!
  const palmTrunkMat = makeMat(0x9a6434, 0.88);
  const palmLeafMat = makeMat(0x16a34a, 0.72);
  const palmLeafDarkMat = makeMat(0x15803d, 0.75);
  const coconutMat = makeMat(0x5c3a21, 0.8);
  const crateMat = makeMat(0xb47b44, 0.82);
  const crateBandMat = makeMat(0x6c421d, 0.78);
  const stoneMat = makeMat(0x78716c, 0.9);
  const mossMat = makeMat(0x4d7c0f, 0.88);
  const bushMat = makeMat(0x15803d, 0.82);
  const flowerMats = [
    makeMat(0xf43f5e, 0.6),
    makeMat(0xfacc15, 0.6),
    makeMat(0xf97316, 0.6),
  ];
  const goldMat = makeMat(0xfde047, 0.2, 0.45, { emissive: 0xca8a04, emissiveIntensity: 0.45 });
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12);
  const gemGeo = new THREE.OctahedronGeometry(0.44, 0);
  const sparkGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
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
      const spd = 2.0 + Math.random() * 3.6;
      sparks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 2.5 + Math.random() * 3.5,
        vz: Math.sin(a) * spd,
        life: 0.55 + Math.random() * 0.28,
      });
    }
  }

  function buildPalm(x, z, scale = 1, leanAngle = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    const trunk = new THREE.Group();
    trunk.rotation.z = leanAngle;
    const segs = 4;
    let curY = 0;
    let curX = 0;
    for (let i = 0; i < segs; i += 1) {
      const rTop = 0.26 - i * 0.03;
      const rBot = 0.34 - i * 0.03;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.45, 6), palmTrunkMat);
      seg.position.set(curX, curY + 0.72, 0);
      seg.rotation.z = -leanAngle * 0.14 * i;
      trunk.add(seg);
      curY += 1.32;
      curX += Math.sin(leanAngle * 0.35) * 0.32;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, curY + 0.05, 0);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 3.15, 5),
        i % 2 === 0 ? palmLeafMat : palmLeafDarkMat
      );
      frond.scale.set(0.7, 1.0, 0.26);
      frond.rotation.z = Math.PI * 0.72;
      frond.rotation.y = a;
      frond.position.set(Math.cos(a) * 1.24, -0.28, Math.sin(a) * 1.24);
      crown.add(frond);
    }
    for (let c = 0; c < 3; c += 1) {
      const a = (c / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), coconutMat);
      nut.position.set(Math.cos(a) * 0.28, -0.25, Math.sin(a) * 0.28);
      crown.add(nut);
    }
    trunk.add(crown);
    g.add(trunk);
    return { group: g, crown, phase: x * 0.7 + z * 0.2 };
  }

  function buildCrate(w = 1.6, h = 1.25, d = 1.6) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
    box.position.y = h / 2;
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), crateBandMat);
    band1.position.y = h * 0.25;
    const band2 = band1.clone();
    band2.position.y = h * 0.78;
    g.add(box, band1, band2);
    return g;
  }

  function buildTreasureChest() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.85, 1.05), makeMat(0x7c2d12, 0.72));
    body.position.y = 0.42;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 1.55, 10, 1, false, 0, Math.PI),
      makeMat(0x9a3412, 0.7)
    );
    lid.rotation.z = Math.PI / 2;
    lid.rotation.y = Math.PI / 2;
    lid.position.y = 0.84;
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 1.12), goldMat);
    bandL.position.set(-0.5, 0.45, 0);
    const bandR = bandL.clone();
    bandR.position.x = 0.5;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.16), goldMat);
    lock.position.set(0, 0.72, 0.54);
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 20),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.06;
    g.add(body, lid, bandL, bandR, lock, aura);
    return { group: g, aura };
  }

  function buildStoneArch(zPos) {
    // Høye mosegrodde tempelsøyler på hver side — ingen lav bjelke som blokkerer kameraet!
    const g = new THREE.Group();
    g.position.set(0, 0, zPos);
    for (const sx of [-7.8, 7.8]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.45, 7.2, 1.45), stoneMat);
      pil.position.set(sx, 3.6, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.52, 1.9), mossMat);
      cap.position.set(sx, 7.3, 0);
      const torch = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      torch.position.set(sx, 7.9, 0);
      const carved = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 1.56), goldMat);
      carved.position.set(sx, 5.2, 0);
      g.add(pil, cap, torch, carved);
    }
    return g;
  }

  let running = false;
  let rafId = null;
  let lastTime = 0;
  let elapsed = 0;
  let lastSyncAt = 0;
  let lastHudAt = 0;

  let player = createAvatarMesh();
  scene.add(player.root);
  let playerY = 0;
  let playerVy = 0;
  let onGround = true;
  let boostTimer = 0;
  let hitCooldown = 0;

  let partnerAvatar = null;
  let partnerTarget = { x: 2.0, y: 0, z: 3.5 };

  let moveX = 0;
  let moveZ = 0;
  let timeLeft = ROUND_TIME_SEC;
  let finished = false;
  let collectedCount = 0;
  let totalChests = 5;
  let chestsFound = 0;
  let coinsEarned = 0;

  let solidCrates = []; // { x, z, hw, hd, h }
  let movingLogs = [];  // { mesh, x, z, baseX, amp, speed, phase }
  let boostPads = [];   // { mesh, x, z }
  let lootItems = [];   // { id, kind, x, y, z, mesh, aura, collected }
  let palmCrowns = [];
  let flamesList = [];

  function clearCourse() {
    while (courseGroup.children.length > 0) {
      courseGroup.remove(courseGroup.children[0]);
    }
    solidCrates = [];
    movingLogs = [];
    boostPads = [];
    lootItems = [];
    palmCrowns = [];
    flamesList = [];
  }

  function buildCourse(seed) {
    clearCourse();
    const rng = createRng(seed);

    // Turkist hav rundt hele øya!
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 220),
      makeMat(0x0ea5e9, 0.25, 0.1)
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.85, -55);
    courseGroup.add(ocean);

    // Jungelgress-øy på sidene
    const jungleBed = new THREE.Mesh(
      new THREE.BoxGeometry(44, 0.8, 146),
      makeMat(0x3f9c4e, 0.9)
    );
    jungleBed.position.set(0, -0.45, -56);
    courseGroup.add(jungleBed);

    // Bred gyllen sandsti gjennom hinderløypa!
    const sandPath = new THREE.Mesh(
      new THREE.BoxGeometry(COURSE_HALF_W * 2 + 1.8, 0.18, 134),
      makeMat(0xf4d58d, 0.92)
    );
    sandPath.position.set(0, -0.02, -55);
    courseGroup.add(sandPath);

    // 2 turkise lagune-bekker med trebroer over!
    for (const bz of [-34, -76]) {
      const stream = new THREE.Mesh(
        new THREE.PlaneGeometry(52, 6.2),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.86 })
      );
      stream.rotation.x = -Math.PI / 2;
      stream.position.set(0, 0.08, bz);
      courseGroup.add(stream);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.28, 7.6), makeMat(0x8c5a2b, 0.86));
      bridge.position.set(0, 0.16, bz);
      courseGroup.add(bridge);
      for (const rx of [-5.0, 5.0]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.0, 7.6), makeMat(0x6c421d, 0.85));
        rail.position.set(rx, 0.68, bz);
        courseGroup.add(rail);
      }
    }

    // Over 58 vaiende palmer langs hele løypa for skikkelig jungelfølelse!
    for (let z = 10; z >= -124; z -= 4.6) {
      for (const side of [-1, 1]) {
        const px = side * (COURSE_HALF_W + 2.4 + rng() * 5.2);
        const sc = 0.82 + rng() * 0.58;
        const lean = -side * (0.06 + rng() * 0.18);
        const p = buildPalm(px, z + (rng() - 0.5) * 2.2, sc, lean);
        courseGroup.add(p.group);
        palmCrowns.push(p);

        // Masse tette jungelbusker & tropiske blomster!
        const bush = new THREE.Mesh(
          new THREE.SphereGeometry(0.95 + rng() * 0.65, 7, 6),
          bushMat
        );
        bush.scale.set(1.2, 0.72, 1.1);
        bush.position.set(side * (COURSE_HALF_W + 1.4 + rng() * 2.4), 0.45, z + (rng() - 0.5) * 2.0);
        courseGroup.add(bush);
        if (rng() < 0.65) {
          const fl = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 6, 6),
            flowerMats[Math.floor(rng() * flowerMats.length)]
          );
          fl.position.set(bush.position.x + (rng() - 0.5) * 0.8, 0.92, bush.position.z + (rng() - 0.5) * 0.8);
          courseGroup.add(fl);
        }
      }
    }

    // 4 gamle mosegrodde steinbuer over jungelstien
    for (const az of [-18, -50, -88, -104]) {
      courseGroup.add(buildStoneArch(az));
    }

    // Hinderløype med masse trekasser & stabler (hopp over lave, snirkle deg rundt høye!)
    const crateSections = [-8, -15, -24, -42, -56, -64, -82, -94, -101];
    let lootIdCounter = 0;

    function addLoot(kind, x, y, z) {
      const id = `jl-${lootIdCounter}`;
      lootIdCounter += 1;
      let mesh;
      let aura = null;
      if (kind === 'coin') {
        mesh = new THREE.Mesh(coinGeo, goldMat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(x, y, z);
      } else if (kind === 'gem') {
        const col = rng() < 0.5 ? 0x22d3ee : 0xe879f9;
        mesh = new THREE.Mesh(gemGeo, new THREE.MeshBasicMaterial({ color: col }));
        mesh.position.set(x, y, z);
      } else if (kind === 'crate') {
        mesh = buildCrate(1.1, 1.0, 1.1);
        mesh.position.set(x, y - 0.5, z);
        aura = new THREE.Mesh(
          new THREE.RingGeometry(0.68, 0.92, 16),
          new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
        );
        aura.rotation.x = -Math.PI / 2;
        aura.position.set(x, 0.06, z);
        courseGroup.add(aura);
      } else {
        const built = buildTreasureChest();
        built.group.position.set(x, 0, z);
        mesh = built.group;
        aura = built.aura;
      }
      courseGroup.add(mesh);
      lootItems.push({ id, kind, x, y, z, mesh, aura, collected: false });
    }

    crateSections.forEach((sz, idx) => {
      const laneOffset = (rng() - 0.5) * 4.2;
      const pattern = idx % 3;

      if (pattern === 0) {
        // Bred rekke av lave kasser man kan HOPPE over — med mynter i bue over!
        const cx = Math.max(-4.5, Math.min(4.5, laneOffset));
        const cr = buildCrate(2.5, 1.05, 1.6);
        cr.position.set(cx, 0, sz);
        courseGroup.add(cr);
        solidCrates.push({ x: cx, z: sz, hw: 1.25, hd: 0.8, h: 1.05 });
        addLoot('coin', cx - 1.1, 1.85, sz);
        addLoot('coin', cx, 2.15, sz);
        addLoot('coin', cx + 1.1, 1.85, sz);

        // Side-kasse med edelsten på toppen!
        const sx = cx > 0 ? -5.0 : 5.0;
        const cr2 = buildCrate(1.8, 1.2, 1.8);
        cr2.position.set(sx, 0, sz + 0.5);
        courseGroup.add(cr2);
        solidCrates.push({ x: sx, z: sz + 0.5, hw: 0.9, hd: 0.9, h: 1.2 });
        addLoot('gem', sx, 2.15, sz + 0.5);
      } else if (pattern === 1) {
        // Dobbel høy kassestabel på sidene + knusbar loot-kasse i midten!
        for (const side of [-1, 1]) {
          const sx = side * (3.6 + rng() * 1.4);
          const bot = buildCrate(2.1, 1.3, 1.9);
          bot.position.set(sx, 0, sz);
          const top = buildCrate(1.6, 1.1, 1.5);
          top.position.set(sx, 1.3, sz);
          courseGroup.add(bot, top);
          solidCrates.push({ x: sx, z: sz, hw: 1.05, hd: 0.95, h: 2.4 });
        }
        addLoot('crate', 0, 0.55, sz - 0.3);
        addLoot('coin', (rng() - 0.5) * 2.2, 1.1, sz - 3.0);
      } else {
        // Trappe-kasser mot skattekiste / edelsten!
        const dir = rng() < 0.5 ? -1 : 1;
        const x1 = dir * -2.2;
        const x2 = dir * 1.4;
        const c1 = buildCrate(1.9, 0.95, 1.8);
        c1.position.set(x1, 0, sz);
        const c2 = buildCrate(1.9, 1.65, 1.8);
        c2.position.set(x2, 0, sz - 2.6);
        courseGroup.add(c1, c2);
        solidCrates.push({ x: x1, z: sz, hw: 0.95, hd: 0.9, h: 0.95 });
        solidCrates.push({ x: x2, z: sz - 2.6, hw: 0.95, hd: 0.9, h: 1.65 });
        addLoot('coin', x1, 1.75, sz);
        addLoot('gem', x2, 2.55, sz - 2.6);
        addLoot('crate', -x2, 0.55, sz - 1.2);
      }
    });

    // Rullende jungelstokker som glir side-til-side (hopp over eller smett forbi!)
    for (const [lz, spd, ph] of [[-28, 2.1, 0.2], [-69, 2.5, 1.4], [-97, 2.7, 2.3]]) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 3.2, 10),
        makeMat(0x6c421d, 0.88)
      );
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.46, lz);
      courseGroup.add(log);
      movingLogs.push({ mesh: log, x: 0, z: lz, baseX: 0, amp: 4.8, speed: spd, phase: ph });
    }

    // 5 gylne fart-pads (boost!)
    for (const bz of [-12, -34, -52, -76, -91]) {
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set((rng() - 0.5) * 4.4, 0.19, bz);
      courseGroup.add(pad);
      boostPads.push({ mesh: pad, x: pad.position.x, z: bz });
    }

    // Mynt-sti langs broene og åpne svinger
    for (let z = -2; z >= -106; z -= 6.5) {
      if (rng() < 0.72) {
        const cx = Math.sin(z * 0.12) * 3.8;
        addLoot('coin', cx, 1.05, z);
      }
    }

    // 5 store gylne SKATTEKISTER gjemt langs løypa!
    const chestSpots = [
      [-6.2, -16],
      [6.2, -40],
      [-6.1, -60],
      [6.1, -84],
      [0.0, -108],
    ];
    totalChests = chestSpots.length;
    chestSpots.forEach(([cx, cz]) => addLoot('chest', cx, 0.8, cz));

    // Stor gyllen MÅL-PORT med tiki-fakler!
    const goalArch = new THREE.Group();
    goalArch.position.set(0, 0, COURSE_FINISH_Z);
    for (const sx of [-5.8, 5.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 6.2, 8), goldMat);
      post.position.set(sx, 3.1, 0);
      goalArch.add(post);

      const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 6), palmTrunkMat);
      torch.position.set(sx * 0.78, 1.2, 1.3);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.85, 7),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      flame.position.set(sx * 0.78, 2.75, 1.3);
      goalArch.add(torch, flame);
      flamesList.push({ mesh: flame, phase: sx });
    }
    const banner = makeLabelSprite('🏆 MÅL · SKATTEN!', '#b45309', 6.2, 1.45);
    banner.position.set(0, 6.45, 0);
    goalArch.add(banner);
    const finishLine = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    finishLine.rotation.x = -Math.PI / 2;
    finishLine.position.set(0, 0.14, 0);
    goalArch.add(finishLine);
    courseGroup.add(goalArch);

    // Nullstill spilleren på startstreken
    player.root.position.set(0, 0, COURSE_START_Z);
    player.root.rotation.y = Math.PI;
    playerY = 0;
    playerVy = 0;
    onGround = true;
    boostTimer = 0;
    hitCooldown = 0;
    timeLeft = ROUND_TIME_SEC;
    finished = false;
    collectedCount = 0;
    chestsFound = 0;
    coinsEarned = 0;
  }

  function markLootCollected(lootId) {
    const it = lootItems.find((l) => l.id === lootId);
    if (!it || it.collected) return null;
    it.collected = true;
    it.mesh.visible = false;
    if (it.aura) it.aura.visible = false;
    collectedCount += 1;
    if (it.kind === 'chest') chestsFound += 1;
    const burstCol = it.kind === 'gem' ? 0x22d3ee : it.kind === 'crate' ? 0xd97706 : 0xfde047;
    spawnBurst(it.x, it.y + 0.3, it.z, burstCol, it.kind === 'chest' ? 18 : 10);
    const rewardCoins = it.kind === 'chest' ? 28 : it.kind === 'gem' ? 12 : it.kind === 'crate' ? 8 : 4;
    coinsEarned += rewardCoins;
    return { kind: it.kind, coins: rewardCoins };
  }

  function jump() {
    if (!running || finished || !onGround) return false;
    playerVy = JUMP_SPEED;
    onGround = false;
    if (callbacks.onJump) callbacks.onJump();
    return true;
  }

  function setPartner(active, name = 'Venn', appearance = {}) {
    if (partnerAvatar) {
      scene.remove(partnerAvatar.root);
      partnerAvatar = null;
    }
    if (!active) return;
    partnerAvatar = createAvatarMesh(appearance);
    const tag = makeLabelSprite(`👥 ${name}`, '#0f766e', 2.2, 0.54);
    tag.position.set(0, 2.38, 0);
    partnerAvatar.root.add(tag);
    partnerAvatar.root.position.set(2.0, 0, COURSE_START_Z);
    partnerAvatar.root.rotation.y = Math.PI;
    scene.add(partnerAvatar.root);
    partnerTarget = { x: 2.0, y: 0, z: COURSE_START_Z };
  }

  function setPartnerPosition(x, y, z) {
    partnerTarget.x = Number(x) || 0;
    partnerTarget.y = Math.max(0, Number(y) || 0);
    partnerTarget.z = Number(z) || 0;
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

  function resize() {
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function resolveGroundAndCrates(nx, nz, prevY) {
    let x = Math.max(-COURSE_HALF_W, Math.min(COURSE_HALF_W, nx));
    let z = Math.max(COURSE_FINISH_Z - 2, Math.min(COURSE_START_Z + 3, nz));
    let floorY = 0;

    for (const c of solidCrates) {
      const dx = Math.abs(x - c.x);
      const dz = Math.abs(z - c.z);
      if (dx < c.hw + 0.36 && dz < c.hd + 0.36) {
        if (prevY >= c.h - 0.25) {
          floorY = Math.max(floorY, c.h);
        } else {
          // Skyv spilleren pent langs siden av kassen!
          const penX = c.hw + 0.36 - dx;
          const penZ = c.hd + 0.36 - dz;
          if (penX < penZ) {
            x += x >= c.x ? penX : -penX;
          } else {
            z += z >= c.z ? penZ : -penZ;
          }
        }
      }
    }
    return { x, z, floorY };
  }

  function loop(now) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    if (!finished) {
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        finished = true;
        if (callbacks.onFinish) {
          callbacks.onFinish({ reachedGoal: false, collectedCount, chestsFound, totalChests, coinsEarned, timeLeft: 0 });
        }
      }
    }

    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    if (hitCooldown > 0) hitCooldown = Math.max(0, hitCooldown - dt);

    // Bevegelse + hopp!
    const len = Math.hypot(moveX, moveZ);
    const speed = boostTimer > 0 ? BOOST_MOVE_SPEED : BASE_MOVE_SPEED;
    let nextX = player.root.position.x;
    let nextZ = player.root.position.z;

    if (len > 0.01 && !finished) {
      const mx = moveX / len;
      const mz = moveZ / len;
      nextX += mx * speed * dt;
      nextZ += mz * speed * dt;
      player.root.rotation.y = Math.atan2(mx, mz);
      const walk = elapsed * (boostTimer > 0 ? 18 : 13);
      player.leftLeg.rotation.x = Math.sin(walk) * 0.55;
      player.rightLeg.rotation.x = -Math.sin(walk) * 0.55;
    } else {
      player.leftLeg.rotation.x *= 0.84;
      player.rightLeg.rotation.x *= 0.84;
    }

    const res = resolveGroundAndCrates(nextX, nextZ, playerY);
    player.root.position.x = res.x;
    player.root.position.z = res.z;

    // Gravitasjon og landing
    playerVy -= GRAVITY * dt;
    playerY += playerVy * dt;
    if (playerY <= res.floorY) {
      playerY = res.floorY;
      playerVy = 0;
      onGround = true;
    } else {
      onGround = false;
    }
    player.body.position.y = playerY;
    player.shadow.position.y = res.floorY + 0.03;
    player.shadow.scale.setScalar(Math.max(0.45, 1.0 - (playerY - res.floorY) * 0.14));

    // Synk co-op posisjon
    if (callbacks.onMove && now - lastSyncAt >= 90) {
      lastSyncAt = now;
      callbacks.onMove(player.root.position.x, playerY, player.root.position.z);
    }

    // Sjekk boost-pads
    for (const bp of boostPads) {
      if (playerY < 0.8 && Math.hypot(player.root.position.x - bp.x, player.root.position.z - bp.z) <= 1.75) {
        if (boostTimer <= 0.2) {
          spawnBurst(player.root.position.x, playerY + 0.5, player.root.position.z, 0xfacc15, 8);
          if (callbacks.onBoost) callbacks.onBoost();
        }
        boostTimer = 2.0;
      }
    }

    // Animer & sjekk rullende stokker!
    for (const lg of movingLogs) {
      lg.x = lg.baseX + Math.sin(elapsed * lg.speed + lg.phase) * lg.amp;
      lg.mesh.position.x = lg.x;
      lg.mesh.rotation.x += dt * 4.5;
      if (
        !finished &&
        hitCooldown <= 0 &&
        playerY < 0.72 &&
        Math.abs(player.root.position.z - lg.z) < 0.85 &&
        Math.abs(player.root.position.x - lg.x) < 1.95
      ) {
        hitCooldown = 0.8;
        player.root.position.z = Math.min(COURSE_START_Z + 2, player.root.position.z + 2.6);
        playerVy = 5.4;
        onGround = false;
        spawnBurst(player.root.position.x, playerY + 0.9, player.root.position.z, 0xf43f5e, 10);
        if (callbacks.onHit) callbacks.onHit();
      }
    }

    // Animer & sjekk LOOT!
    for (const it of lootItems) {
      if (it.collected) continue;
      if (it.kind === 'coin') it.mesh.rotation.z += dt * 3.4;
      else if (it.kind === 'gem') {
        it.mesh.rotation.y += dt * 2.4;
        it.mesh.position.y = it.y + Math.sin(elapsed * 3.5 + it.x) * 0.16;
      } else if (it.aura) {
        it.aura.scale.setScalar(1.0 + Math.sin(elapsed * 4.0 + it.z) * 0.08);
      }
      const dist = Math.hypot(player.root.position.x - it.x, player.root.position.z - it.z);
      const yDist = Math.abs(playerY + 0.8 - it.y);
      const pickR = it.kind === 'chest' ? 1.75 : 1.45;
      if (!finished && dist <= pickR && yDist <= 1.75) {
        const got = markLootCollected(it.id);
        if (got && callbacks.onCollect) {
          callbacks.onCollect({ id: it.id, kind: got.kind, coins: got.coins });
        }
      }
    }

    // Mål-sjekk!
    if (!finished && player.root.position.z <= COURSE_FINISH_Z + 0.9) {
      finished = true;
      spawnBurst(player.root.position.x, 2.0, COURSE_FINISH_Z, 0xfde047, 24);
      spawnBurst(player.root.position.x, 2.4, COURSE_FINISH_Z, 0x4ade80, 18);
      if (callbacks.onFinish) {
        callbacks.onFinish({ reachedGoal: true, collectedCount, chestsFound, totalChests, coinsEarned, timeLeft: Math.round(timeLeft) });
      }
    }

    // Animer lagkamerat i co-op
    if (partnerAvatar) {
      const dx = partnerTarget.x - partnerAvatar.root.position.x;
      const dz = partnerTarget.z - partnerAvatar.root.position.z;
      if (Math.hypot(dx, dz) > 0.06) {
        partnerAvatar.root.position.x += dx * Math.min(1, dt * 10);
        partnerAvatar.root.position.z += dz * Math.min(1, dt * 10);
        partnerAvatar.root.rotation.y = Math.atan2(dx, dz);
      }
      partnerAvatar.body.position.y += (partnerTarget.y - partnerAvatar.body.position.y) * Math.min(1, dt * 12);
    }

    // Rolig vaing i palmer og tiki-flammer
    for (const p of palmCrowns) {
      p.crown.rotation.z = Math.sin(elapsed * 1.4 + p.phase) * 0.055;
    }
    for (const f of flamesList) {
      f.mesh.scale.set(1, 0.88 + Math.sin(elapsed * 14 + f.phase) * 0.16, 1);
    }

    // Partikler
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        sparks.splice(i, 1);
        continue;
      }
      s.vy -= 11 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.06, s.life * 1.5));
    }

    // Smooth følging bak spilleren
    const targetCamX = player.root.position.x * 0.55;
    const targetCamZ = player.root.position.z + 12.2;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 6);
    camera.position.y += (7.6 + playerY * 0.35 - camera.position.y) * Math.min(1, dt * 5);
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 6);
    camera.lookAt(player.root.position.x * 0.45, playerY * 0.3 + 1.5, player.root.position.z - 6.5);

    // HUD oppdatering ~10 ggr/sek
    if (callbacks.onHud && now - lastHudAt >= 100) {
      lastHudAt = now;
      const distLeft = Math.max(0, Math.round(player.root.position.z - COURSE_FINISH_Z));
      callbacks.onHud({
        timeLeft: Math.ceil(timeLeft),
        distLeft,
        collectedCount,
        chestsFound,
        totalChests,
        coinsEarned,
        boosted: boostTimer > 0,
      });
    }

    renderer.render(scene, camera);
  }

  function start({ seed = Date.now(), appearance = {}, partnerActive = false, partnerName = 'Venn', partnerAppearance = {} } = {}) {
    setPlayerAppearance(appearance);
    buildCourse(seed);
    setPartner(partnerActive, partnerName, partnerAppearance);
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
    setPartner(false);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    start,
    stop,
    jump,
    setMovement,
    setPartner,
    setPartnerPosition,
    setPlayerAppearance,
    markLootCollected,
    isRunning: () => running,
  };
}
