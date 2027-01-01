// 🌴 Skattejakt på Gulløya — Organisk, realistisk 3D Jungel-eventyr med ekte dører som kan åpnes!
// - Bruker NØYAKTIG samme karakterbygger som resten av spillet (characterMesh.js).
// - Organisk svingete jungelsti (ingen firkantet korridor!), prosedurale teksturer for sand/gress/stein/tre,
//   mosegrodde steiner, tette vaiende palmer, bregner, tønner, trekasser, taubroer over turkise laguner,
//   tiki-fakler og gyldne ildfluer!
// - 3 EKTE 3D-DØRER som stopper deg fysisk til du åpner dem:
//   1. 🪵 Bambus-porten (åpnes ved å dra i spaken i nærheten!)
//   2. 🗿 Tempel-døren (åpnes ved å aktivere 2 glødende runesteiner!)
//   3. 🏴‍☠️ Skattehvelvet (åpnes ved å finne 🔑 Gullnøkkelen i bukta og låse opp døren!)
// - Alt synkroniseres live i Co-op via deterministic Mulberry32 seed!

import * as THREE from 'three';
import { buildCharacterVisual } from './characterMesh.js?v=72';

const COURSE_START_Z = 6;
const COURSE_FINISH_Z = -114;
const TRAIL_HALF_W = 6.9;
const BASE_MOVE_SPEED = 9.0;
const BOOST_MOVE_SPEED = 14.0;
const JUMP_SPEED = 10.6;
const GRAVITY = 27.5;
const ROUND_TIME_SEC = 105;

// Organisk svingete jungelsti!
function getPathCenterX(z) {
  if (z > 0) return 0;
  return Math.sin(z * 0.052) * 4.4 + Math.cos(z * 0.025) * 1.4;
}

function createRng(seed) {
  let a = (Number(seed) || 123456789) >>> 0;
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

function makeSandTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7c986';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,248,214,0.35)' : 'rgba(176,133,70,0.22)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 16);
  return tex;
}

function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a8c44';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i += 1) {
    const x = (i * 59) % 256;
    const y = (i * 107) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(98,176,78,0.32)' : 'rgba(26,74,36,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 3 + (i % 7), 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 18);
  return tex;
}

function makeLabelSprite(text, bgColor = '#065f46', scaleW = 3.0, scaleH = 0.72) {
  const label = String(text || '').slice(0, 26);
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(8, 8, 324, 60, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 4;
  ctx.stroke();
  let fontSize = 25;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(label).width > 292 && fontSize > 15) {
    fontSize -= 2;
    ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 170, 38, 296);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(scaleW, scaleH, 1);
  return sprite;
}

function createAvatarMesh(appearance = {}, equipped = {}) {
  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const safeEq = equipped && equipped.feet === 'horse' ? { ...equipped, feet: 'none' } : (equipped || {});
  const visual = buildCharacterVisual(appearance || {}, safeEq);
  root.add(visual.bodyGroup);
  return { root, body: visual.bodyGroup, shadow, leftLeg: visual.leftLeg, rightLeg: visual.rightLeg };
}

export function createJungleGame3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x69cef2);
  scene.fog = new THREE.Fog(0x88d6dc, 34, 96);

  const camera = new THREE.PerspectiveCamera(50, 16 / 10, 0.1, 160);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xfffbeb, 0x165b33, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeeb3, 1.38);
  sun.position.set(18, 30, 16);
  scene.add(sun);

  const courseGroup = new THREE.Group();
  scene.add(courseGroup);

  // Delte prosedurale teksturer & materialer
  const sandTex = makeSandTexture();
  const grassTex = makeGrassTexture();
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.02 });
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94, metalness: 0.01 });
  const palmTrunkMat = makeMat(0x8c5a2b, 0.9);
  const palmLeafMat = makeMat(0x1b8a3f, 0.72);
  const palmLeafDarkMat = makeMat(0x13632e, 0.76);
  const coconutMat = makeMat(0x523117, 0.85);
  const crateMat = makeMat(0xa86f3b, 0.84);
  const crateBandMat = makeMat(0x5c3718, 0.8);
  const barrelMat = makeMat(0x7c4a21, 0.84);
  const ironMat = makeMat(0x334155, 0.45, 0.65);
  const stoneMat = makeMat(0x6b665f, 0.92);
  const mossMat = makeMat(0x4b7d1f, 0.9);
  const bambooMat = makeMat(0x8ea643, 0.78);
  const bushMat = makeMat(0x1d7033, 0.85);
  const flowerMats = [makeMat(0xf43f5e, 0.55), makeMat(0xfacc15, 0.55), makeMat(0xf97316, 0.55)];
  const goldMat = makeMat(0xfde047, 0.2, 0.45, { emissive: 0xca8a04, emissiveIntensity: 0.42 });
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12);
  const gemGeo = new THREE.OctahedronGeometry(0.42, 0);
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
  function spawnBurst(x, y, z, color, count = 12) {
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
        vy: 2.5 + Math.random() * 3.4,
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
    let curY = 0;
    let curX = 0;
    for (let i = 0; i < 5; i += 1) {
      const rTop = 0.25 - i * 0.026;
      const rBot = 0.34 - i * 0.028;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.32, 7), palmTrunkMat);
      seg.position.set(curX, curY + 0.66, 0);
      seg.rotation.z = -leanAngle * 0.14 * i;
      trunk.add(seg);
      curY += 1.22;
      curX += Math.sin(leanAngle * 0.4) * 0.3;
    }

    const crown = new THREE.Group();
    crown.position.set(curX, curY + 0.04, 0);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 3.25, 5),
        i % 2 === 0 ? palmLeafMat : palmLeafDarkMat
      );
      frond.scale.set(0.72, 1.0, 0.24);
      frond.rotation.z = Math.PI * 0.72;
      frond.rotation.y = a;
      frond.position.set(Math.cos(a) * 1.28, -0.32, Math.sin(a) * 1.28);
      crown.add(frond);
    }
    for (let c = 0; c < 3; c += 1) {
      const a = (c / 3) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), coconutMat);
      nut.position.set(Math.cos(a) * 0.26, -0.22, Math.sin(a) * 0.26);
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
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08), crateBandMat);
    band1.position.y = h * 0.24;
    const band2 = band1.clone();
    band2.position.y = h * 0.78;
    g.add(box, band1, band2);
    return g;
  }

  function buildBarrel(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 1.15, 10), barrelMat);
    body.position.y = 0.575;
    const hoop1 = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.1, 10), ironMat);
    hoop1.position.y = 0.3;
    const hoop2 = hoop1.clone();
    hoop2.position.y = 0.85;
    g.add(body, hoop1, hoop2);
    return g;
  }

  function buildMossyBoulder(x, z, r = 1.2) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), stoneMat);
    rock.scale.set(1.2, 0.8, 1.0);
    rock.position.y = r * 0.52;
    rock.rotation.set(0.2, x * 0.5, 0.1);
    const moss = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 7, 6), mossMat);
    moss.scale.set(1.15, 0.38, 0.95);
    moss.position.set(0, r * 0.98, 0);
    g.add(rock, moss);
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

  function buildTikiTorch(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.35, 6), palmTrunkMat);
    pole.position.y = 1.18;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.34, 8), ironMat);
    cup.position.y = 2.38;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.75, 7),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    flame.position.y = 2.75;
    g.add(pole, cup, flame);
    return { group: g, flame };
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
  let partnerTarget = { x: 2.0, y: 0, z: COURSE_START_Z };

  let moveX = 0;
  let moveZ = 0;
  let timeLeft = ROUND_TIME_SEC;
  let finished = false;
  let collectedCount = 0;
  let totalChests = 5;
  let chestsFound = 0;
  let coinsEarned = 0;

  let solidBoxes = [];   // { x, z, hw, hd, h }
  let movingLogs = [];   // { mesh, x, z, baseX, amp, speed, phase }
  let boostPads = [];    // { mesh, x, z }
  let lootItems = [];    // { id, kind, x, y, z, mesh, aura, collected }
  let doors = [];        // { id, z, cx, leftPivot, rightPivot, kind, open, openAmt, label }
  let triggers = [];     // { id, kind, x, z, mesh, mat, ring, activated, doorId }
  let hasGoldenKey = false;
  let runesActivated = 0;
  let palmCrowns = [];
  let flamesList = [];
  let motes = null;

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function clearCourse() {
    while (courseGroup.children.length > 0) {
      courseGroup.remove(courseGroup.children[0]);
    }
    solidBoxes = [];
    movingLogs = [];
    boostPads = [];
    lootItems = [];
    doors = [];
    triggers = [];
    hasGoldenKey = false;
    runesActivated = 0;
    palmCrowns = [];
    flamesList = [];
    motes = null;
  }

  function addDoor({ id, z, kind, labelText, colorHex }) {
    const cx = getPathCenterX(z);
    const g = new THREE.Group();
    g.position.set(cx, 0, z);

    // Kraftige sidemurer som tvinger deg gjennom selve døren!
    const sideMat = kind === 'bamboo' ? palmTrunkMat : stoneMat;
    for (const sx of [-6.0, 6.0]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.8, 1.35), sideMat);
      wall.position.set(sx, 2.4, 0);
      const moss = new THREE.Mesh(new THREE.BoxGeometry(5.75, 0.42, 1.48), mossMat);
      moss.position.set(sx, 4.9, 0);
      g.add(wall, moss);
    }

    // Dobbelte dørblader på hengsler!
    const leafMat =
      kind === 'bamboo'
        ? bambooMat
        : kind === 'temple'
          ? makeMat(0x57534e, 0.88)
          : makeMat(0x7c2d12, 0.72);
    const trimMat = kind === 'pirate' ? goldMat : kind === 'temple' ? makeMat(0x10b981, 0.4) : crateBandMat;

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-3.1, 0, 0);
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.08, 4.2, 0.42), leafMat);
    leftLeaf.position.set(1.54, 2.1, 0);
    const lTrim = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.28, 0.5), trimMat);
    lTrim.position.set(1.54, 2.1, 0);
    leftPivot.add(leftLeaf, lTrim);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(3.1, 0, 0);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(3.08, 4.2, 0.42), leafMat);
    rightLeaf.position.set(-1.54, 2.1, 0);
    const rTrim = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.28, 0.5), trimMat);
    rTrim.position.set(-1.54, 2.1, 0);
    rightPivot.add(rightLeaf, rTrim);

    const tL = buildTikiTorch(-3.8, 0.95);
    const tR = buildTikiTorch(3.8, 0.95);
    g.add(tL.group, tR.group, leftPivot, rightPivot);
    flamesList.push({ mesh: tL.flame, phase: z }, { mesh: tR.flame, phase: z + 1.5 });

    const label = makeLabelSprite(labelText, colorHex, 3.6, 0.78);
    label.position.set(0, 5.25, 0.4);
    g.add(label);

    courseGroup.add(g);
    doors.push({ id, z, cx, leftPivot, rightPivot, kind, open: false, openAmt: 0, label, group: g });
  }

  function buildCourse(seed) {
    clearCourse();
    const rng = createRng(seed);

    // Turkist tropisk hav rundt hele øya!
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 240),
      makeMat(0x0ea5e9, 0.22, 0.12)
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.9, -55);
    courseGroup.add(ocean);

    // Organisk svingete gressøy + sandsti bygget i overlappende sirkelsegmenter!
    for (let z = 14; z >= -126; z -= 3.2) {
      const cx = getPathCenterX(z);
      const grassPatch = new THREE.Mesh(
        new THREE.CylinderGeometry(16.5 + Math.sin(z * 0.18) * 3.0, 17.5, 1.1, 12),
        grassMat
      );
      grassPatch.position.set(cx, -0.62, z);
      courseGroup.add(grassPatch);

      const sandPatch = new THREE.Mesh(
        new THREE.CylinderGeometry(TRAIL_HALF_W + 0.6, TRAIL_HALF_W + 0.9, 0.22, 12),
        sandMat
      );
      sandPatch.position.set(cx, -0.06, z);
      courseGroup.add(sandPatch);
    }

    // 2 turkise lagune-bekker med buede taubroer!
    for (const bz of [-44, -78]) {
      const bx = getPathCenterX(bz);
      const stream = new THREE.Mesh(
        new THREE.PlaneGeometry(60, 6.2),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.88 })
      );
      stream.rotation.x = -Math.PI / 2;
      stream.position.set(bx, 0.08, bz);
      courseGroup.add(stream);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 7.6), makeMat(0x8c5a2b, 0.88));
      bridge.position.set(bx, 0.18, bz);
      courseGroup.add(bridge);
      for (const rx of [-4.15, 4.15]) {
        const rope = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 7.6), makeMat(0xd6bc82, 0.9));
        rope.position.set(bx + rx, 1.02, bz);
        courseGroup.add(rope);
        for (const pz of [-3.4, 0, 3.4]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.25, 6), palmTrunkMat);
          post.position.set(bx + rx, 0.65, bz + pz);
          courseGroup.add(post);
        }
      }
    }

    // Tette vaiende palmer, mosegrodde steiner, bregner og tropiske blomster langs kurvene!
    for (let z = 11; z >= -124; z -= 4.2) {
      const cx = getPathCenterX(z);
      for (const side of [-1, 1]) {
        const px = cx + side * (TRAIL_HALF_W + 2.2 + rng() * 5.2);
        const sc = 0.85 + rng() * 0.6;
        const lean = -side * (0.08 + rng() * 0.22);
        const p = buildPalm(px, z + (rng() - 0.5) * 2.0, sc, lean);
        courseGroup.add(p.group);
        palmCrowns.push(p);

        const bush = new THREE.Mesh(new THREE.SphereGeometry(1.0 + rng() * 0.7, 7, 6), bushMat);
        bush.scale.set(1.25, 0.72, 1.1);
        bush.position.set(cx + side * (TRAIL_HALF_W + 1.1 + rng() * 2.0), 0.45, z + (rng() - 0.5) * 1.8);
        courseGroup.add(bush);

        if (rng() < 0.45) {
          courseGroup.add(buildMossyBoulder(cx + side * (TRAIL_HALF_W + 1.8 + rng() * 1.8), z, 0.8 + rng() * 0.6));
        }
        if (rng() < 0.7) {
          const fl = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 6, 6),
            flowerMats[Math.floor(rng() * flowerMats.length)]
          );
          fl.position.set(bush.position.x + (rng() - 0.5) * 0.7, 0.96, bush.position.z + (rng() - 0.5) * 0.7);
          courseGroup.add(fl);
        }
      }
    }

    // Gyldne jungel-ildfluer / solfnugg!
    const mCount = 65;
    const mPos = new Float32Array(mCount * 3);
    for (let i = 0; i < mCount; i += 1) {
      const mz = -rng() * 118 + 6;
      mPos[i * 3] = getPathCenterX(mz) + (rng() - 0.5) * 18;
      mPos[i * 3 + 1] = 1.0 + rng() * 5.0;
      mPos[i * 3 + 2] = mz;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    motes = new THREE.Points(mGeo, new THREE.PointsMaterial({ color: 0xfef08a, size: 0.22, transparent: true, opacity: 0.85 }));
    courseGroup.add(motes);

    // 3 EKTE 3D-DØRER som stopper spilleren til de blir åpnet!
    addDoor({ id: 'bamboo', z: -28, kind: 'bamboo', labelText: '🔒 Bambus-port (dra i spaken!)', colorHex: '#4d7c0f' });
    addDoor({ id: 'temple', z: -62, kind: 'temple', labelText: '🔒 Tempel-dør (0/2 runer)', colorHex: '#0f766e' });
    addDoor({ id: 'pirate', z: -96, kind: 'pirate', labelText: '🔒 Skattehvelv (finn nøkkel!)', colorHex: '#b45309' });

    // Trigger 1: Spak som åpner Bambus-porten!
    {
      const lz = -19.5;
      const lx = getPathCenterX(lz) - 4.2;
      const lg = new THREE.Group();
      lg.position.set(lx, 0, lz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.95), stoneMat);
      base.position.y = 0.225;
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.15, 6), ironMat);
      stick.position.y = 0.9;
      stick.rotation.z = -0.35;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mat);
      knob.position.set(0.22, 1.4, 0);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.25, 20),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      const lbl = makeLabelSprite('⚙️ Spak → Port', '#b45309', 2.5, 0.58);
      lbl.position.set(0, 2.25, 0);
      lg.add(base, stick, knob, ring, lbl);
      courseGroup.add(lg);
      triggers.push({ id: 'lever-bamboo', kind: 'lever', x: lx, z: lz, mesh: stick, mat, ring, activated: false, doorId: 'bamboo', group: lg });
    }

    // Trigger 2 & 3: 2 lysende Runesteiner for Tempel-døren!
    [
      { id: 'rune-1', z: -52, offset: -4.2, label: '🔮 Runestein 1' },
      { id: 'rune-2', z: -56, offset: 4.2, label: '🔮 Runestein 2' },
    ].forEach((r) => {
      const rx = getPathCenterX(r.z) + r.offset;
      const rg = new THREE.Group();
      rg.position.set(rx, 0, r.z);
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.6, 6), stoneMat);
      slab.position.y = 0.3;
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mat);
      crys.position.y = 1.25;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.28, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.82, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      const lbl = makeLabelSprite(r.label, '#0369a1', 2.4, 0.56);
      lbl.position.set(0, 2.2, 0);
      rg.add(slab, crys, ring, lbl);
      courseGroup.add(rg);
      triggers.push({ id: r.id, kind: 'rune', x: rx, z: r.z, mesh: crys, mat, ring, activated: false, doorId: 'temple', group: rg });
    });

    // Trigger 4: 🔑 Gullnøkkel for Skattehvelvet!
    {
      const kz = -86;
      const kx = getPathCenterX(kz) + 4.3;
      const kg = new THREE.Group();
      kg.position.set(kx, 0, kz);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 0.9, 8), stoneMat);
      ped.position.y = 0.45;
      const keyGroup = new THREE.Group();
      keyGroup.position.y = 1.5;
      const mat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 8, 14), mat);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), mat);
      shaft.position.x = 0.5;
      keyGroup.add(bow, shaft);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.3, 20),
        new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.06;
      const lbl = makeLabelSprite('🔑 Gullnøkkel', '#b45309', 2.4, 0.56);
      lbl.position.set(0, 2.4, 0);
      kg.add(ped, keyGroup, ring, lbl);
      courseGroup.add(kg);
      triggers.push({ id: 'key-pirate', kind: 'key', x: kx, z: kz, mesh: keyGroup, mat, ring, activated: false, doorId: 'pirate', group: kg });
    }

    // Loot-hjelper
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
        mesh = new THREE.Mesh(gemGeo, new THREE.MeshBasicMaterial({ color: rng() < 0.5 ? 0x22d3ee : 0xe879f9 }));
        mesh.position.set(x, y, z);
      } else if (kind === 'crate') {
        mesh = buildCrate(1.12, 1.0, 1.12);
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

    // Organiske kasser, tønner og hinderløyper langs svingene!
    const spots = [-8, -14, -36, -50, -70, -83, -90];
    spots.forEach((sz, idx) => {
      const cx = getPathCenterX(sz);
      const offset = (idx % 2 === 0 ? 1 : -1) * 2.1;
      const cr = buildCrate(2.1, 1.05, 1.5);
      cr.position.set(cx + offset, 0, sz);
      courseGroup.add(cr);
      solidBoxes.push({ x: cx + offset, z: sz, hw: 1.05, hd: 0.75, h: 1.05 });

      courseGroup.add(buildBarrel(cx - offset * 1.4, sz - 0.8));
      solidBoxes.push({ x: cx - offset * 1.4, z: sz - 0.8, hw: 0.6, hd: 0.6, h: 1.15 });

      addLoot('coin', cx + offset, 1.95, sz);
      addLoot('gem', cx - offset * 1.4, 2.0, sz - 0.8);
      if (idx % 2 === 1) addLoot('crate', cx, 0.55, sz - 2.2);
    });

    // Rullende jungelstokker
    for (const [lz, spd, ph] of [[-12, 1.9, 0.2], [-39, 2.2, 1.1], [-72, 2.4, 2.0]]) {
      const cx = getPathCenterX(lz);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.0, 10), palmTrunkMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(cx, 0.45, lz);
      courseGroup.add(log);
      movingLogs.push({ mesh: log, x: cx, z: lz, baseX: cx, amp: 4.2, speed: spd, phase: ph });
    }

    // Fart-pads langs stien
    for (const bz of [-4, -33, -68, -92]) {
      const bx = getPathCenterX(bz);
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(bx, 0.14, bz);
      courseGroup.add(pad);
      boostPads.push({ mesh: pad, x: bx, z: bz });
    }

    // Mynt-sti langs svingene
    for (let z = -2; z >= -104; z -= 6.5) {
      if (Math.abs(z - -28) < 3 || Math.abs(z - -62) < 3 || Math.abs(z - -96) < 3) continue;
      addLoot('coin', getPathCenterX(z) + Math.sin(z * 0.2) * 2.2, 1.05, z);
    }

    // 5 store SKATTEKISTER gjemt langs eventyret!
    const chestZs = [-17, -36, -59, -89, -108];
    totalChests = chestZs.length;
    chestZs.forEach((cz, i) => {
      const off = i === 4 ? 0 : (i % 2 === 0 ? 4.4 : -4.4);
      addLoot('chest', getPathCenterX(cz) + off, 0.8, cz);
    });

    // Gyllent SKATTEKAMMER i mål!
    const goalCx = getPathCenterX(COURSE_FINISH_Z);
    const goalArch = new THREE.Group();
    goalArch.position.set(goalCx, 0, COURSE_FINISH_Z);
    const banner = makeLabelSprite('🏆 SKATTEKAMMERET!', '#b45309', 5.2, 1.25);
    banner.position.set(0, 5.2, 0);
    goalArch.add(banner);
    const tL = buildTikiTorch(-4.2, 1.4);
    const tR = buildTikiTorch(4.2, 1.4);
    goalArch.add(tL.group, tR.group);
    flamesList.push({ mesh: tL.flame, phase: 0.4 }, { mesh: tR.flame, phase: 1.9 });
    const pile = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.2, 8), goldMat);
    pile.position.set(0, 0.6, -1.8);
    goalArch.add(pile);
    courseGroup.add(goalArch);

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

  function updateDoorLabel(door, text, bgColor) {
    if (!door) return;
    if (door.label) door.group.remove(door.label);
    door.label = makeLabelSprite(text, bgColor, 3.6, 0.78);
    door.label.position.set(0, 5.25, 0.4);
    door.group.add(door.label);
  }

  function activateTrigger(triggerId, fromNetwork = false) {
    const tr = triggers.find((t) => t.id === triggerId);
    if (!tr || tr.activated) return false;
    tr.activated = true;
    tr.mat.color.setHex(0x4ade80);
    tr.ring.material.color.setHex(0x4ade80);
    spawnBurst(tr.x, 1.4, tr.z, 0x4ade80, 14);

    if (tr.kind === 'lever') {
      tr.mesh.rotation.z = 0.65;
      const d = doors.find((item) => item.id === 'bamboo');
      if (d) {
        d.open = true;
        updateDoorLabel(d, '🔓 Bambus-port ÅPEN!', '#15803d');
        spawnBurst(d.cx, 2.2, d.z, 0xfde047, 16);
      }
      if (!fromNetwork && callbacks.onEvent) {
        callbacks.onEvent({ type: 'door', triggerId, msg: '🪵 Bambus-porten svinger opp!' });
      }
    } else if (tr.kind === 'rune') {
      runesActivated += 1;
      const d = doors.find((item) => item.id === 'temple');
      if (runesActivated >= 2 && d) {
        d.open = true;
        updateDoorLabel(d, '🔓 Tempel-dør ÅPEN!', '#15803d');
        spawnBurst(d.cx, 2.4, d.z, 0x4ade80, 18);
        if (!fromNetwork && callbacks.onEvent) {
          callbacks.onEvent({ type: 'door', triggerId, msg: '🗿 Tempel-døren glir opp!' });
        }
      } else if (d) {
        updateDoorLabel(d, `🔒 Tempel-dør (${runesActivated}/2 runer)`, '#0f766e');
        if (!fromNetwork && callbacks.onEvent) {
          callbacks.onEvent({ type: 'rune', triggerId, msg: `🔮 Runestein tent (${runesActivated}/2)!` });
        }
      }
    } else if (tr.kind === 'key') {
      hasGoldenKey = true;
      tr.mesh.visible = false;
      const d = doors.find((item) => item.id === 'pirate');
      if (d) updateDoorLabel(d, '🔑 Nøkkel funnet! Gå til døren!', '#ca8a04');
      if (!fromNetwork && callbacks.onEvent) {
        callbacks.onEvent({ type: 'key', triggerId, msg: '🔑 Du fant Gullnøkkelen! Lås opp Skattehvelvet!' });
      }
    }
    return true;
  }

  function unlockPirateDoor(fromNetwork = false) {
    const d = doors.find((item) => item.id === 'pirate');
    if (!d || d.open) return false;
    if (!hasGoldenKey && !fromNetwork) return false;
    hasGoldenKey = true;
    d.open = true;
    updateDoorLabel(d, '🔓 Skattehvelvet ÅPENT!', '#15803d');
    spawnBurst(d.cx, 2.4, d.z, 0xfde047, 22);
    if (!fromNetwork && callbacks.onEvent) {
      callbacks.onEvent({ type: 'door', triggerId: 'pirate-door', msg: '🏴‍☠️ Skattehvelvet er åpnet!' });
    }
    return true;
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

  function setPartner(active, name = 'Venn', appearance = {}, equipped = {}) {
    if (partnerAvatar) {
      scene.remove(partnerAvatar.root);
      partnerAvatar = null;
    }
    if (!active) return;
    partnerAvatar = createAvatarMesh(appearance, equipped);
    const tag = makeLabelSprite(`👥 ${name}`, '#0f766e', 2.2, 0.54);
    tag.position.set(0, 2.42, 0);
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

  function setPlayerAppearance(appearance, equipped = {}) {
    const pos = player.root.position.clone();
    const rot = player.root.rotation.y;
    scene.remove(player.root);
    player = createAvatarMesh(appearance, equipped);
    player.root.position.copy(pos);
    player.root.rotation.y = rot;
    scene.add(player.root);
  }

  function setMovement(dx, dz) {
    moveX = dx;
    moveZ = dz;
  }

  function handlePointerDown(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    for (const tr of triggers) {
      if (!tr.activated && raycaster.intersectObject(tr.group, true).length > 0) {
        activateTrigger(tr.id, false);
        return;
      }
    }
    for (const d of doors) {
      if (!d.open && d.id === 'pirate' && hasGoldenKey && raycaster.intersectObject(d.group, true).length > 0) {
        unlockPirateDoor(false);
        return;
      }
    }
  }
  renderer.domElement.addEventListener('pointerdown', (e) => handlePointerDown(e.clientX, e.clientY));

  function resize() {
    const w = Math.max(300, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function resolveCollisions(nx, nz, prevY) {
    let z = Math.max(COURSE_FINISH_Z - 2, Math.min(COURSE_START_Z + 3, nz));
    const cx = getPathCenterX(z);
    let x = Math.max(cx - TRAIL_HALF_W + 0.4, Math.min(cx + TRAIL_HALF_W - 0.4, nx));
    let floorY = 0;

    // Fysisk kollisjon mot lukkede 3D-dører!
    for (const d of doors) {
      if (!d.open && Math.abs(z - d.z) < 0.95) {
        if (player.root.position.z >= d.z) {
          z = d.z + 0.95;
          if (d.id === 'pirate' && hasGoldenKey) {
            unlockPirateDoor(false);
          }
        } else {
          z = d.z - 0.95;
        }
      }
    }

    for (const c of solidBoxes) {
      const dx = Math.abs(x - c.x);
      const dz = Math.abs(z - c.z);
      if (dx < c.hw + 0.36 && dz < c.hd + 0.36) {
        if (prevY >= c.h - 0.25) {
          floorY = Math.max(floorY, c.h);
        } else {
          const penX = c.hw + 0.36 - dx;
          const penZ = c.hd + 0.36 - dz;
          if (penX < penZ) x += x >= c.x ? penX : -penX;
          else z += z >= c.z ? penZ : -penZ;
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

    const res = resolveCollisions(nextX, nextZ, playerY);
    player.root.position.x = res.x;
    player.root.position.z = res.z;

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

    if (callbacks.onMove && now - lastSyncAt >= 90) {
      lastSyncAt = now;
      callbacks.onMove(player.root.position.x, playerY, player.root.position.z);
    }

    // Automatisk aktivering når du går inntil spak / runestein / gullnøkkel!
    for (const tr of triggers) {
      if (!tr.activated && Math.hypot(player.root.position.x - tr.x, player.root.position.z - tr.z) <= 1.7) {
        activateTrigger(tr.id, false);
      }
      if (!tr.activated && (tr.kind === 'rune' || tr.kind === 'key')) {
        tr.mesh.rotation.y += dt * 2.2;
        tr.ring.scale.setScalar(1.0 + Math.sin(elapsed * 4.2 + tr.z) * 0.08);
      }
    }

    // Sving åpne 3D-dører mykt opp!
    for (const d of doors) {
      const target = d.open ? 1 : 0;
      d.openAmt += (target - d.openAmt) * Math.min(1, dt * 3.8);
      d.leftPivot.rotation.y = -d.openAmt * (Math.PI * 0.56);
      d.rightPivot.rotation.y = d.openAmt * (Math.PI * 0.56);
    }

    // Boost-pads
    for (const bp of boostPads) {
      if (playerY < 0.8 && Math.hypot(player.root.position.x - bp.x, player.root.position.z - bp.z) <= 1.75) {
        if (boostTimer <= 0.2) {
          spawnBurst(player.root.position.x, playerY + 0.5, player.root.position.z, 0xfacc15, 8);
          if (callbacks.onBoost) callbacks.onBoost();
        }
        boostTimer = 2.0;
      }
    }

    // Rullende stokker
    for (const lg of movingLogs) {
      lg.x = lg.baseX + Math.sin(elapsed * lg.speed + lg.phase) * lg.amp;
      lg.mesh.position.x = lg.x;
      lg.mesh.rotation.x += dt * 4.2;
      if (
        !finished &&
        hitCooldown <= 0 &&
        playerY < 0.72 &&
        Math.abs(player.root.position.z - lg.z) < 0.85 &&
        Math.abs(player.root.position.x - lg.x) < 1.85
      ) {
        hitCooldown = 0.8;
        player.root.position.z = Math.min(COURSE_START_Z + 2, player.root.position.z + 2.4);
        playerVy = 5.4;
        onGround = false;
        spawnBurst(player.root.position.x, playerY + 0.9, player.root.position.z, 0xf43f5e, 10);
        if (callbacks.onHit) callbacks.onHit();
      }
    }

    // Loot!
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
    if (!finished && player.root.position.z <= COURSE_FINISH_Z + 2.2) {
      finished = true;
      spawnBurst(player.root.position.x, 2.0, COURSE_FINISH_Z, 0xfde047, 24);
      spawnBurst(player.root.position.x, 2.4, COURSE_FINISH_Z, 0x4ade80, 18);
      if (callbacks.onFinish) {
        callbacks.onFinish({ reachedGoal: true, collectedCount, chestsFound, totalChests, coinsEarned, timeLeft: Math.round(timeLeft) });
      }
    }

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

    for (const p of palmCrowns) {
      p.crown.rotation.z = Math.sin(elapsed * 1.4 + p.phase) * 0.055;
    }
    for (const f of flamesList) {
      f.mesh.scale.set(1, 0.88 + Math.sin(elapsed * 14 + f.phase) * 0.16, 1);
    }
    if (motes) motes.position.y = Math.sin(elapsed * 0.7) * 0.35;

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

    const lookCx = getPathCenterX(player.root.position.z - 6.0);
    const targetCamX = player.root.position.x * 0.65 + lookCx * 0.25;
    const targetCamZ = player.root.position.z + 11.8;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 5.5);
    camera.position.y += (7.6 + playerY * 0.35 - camera.position.y) * Math.min(1, dt * 5);
    camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 5.5);
    camera.lookAt(player.root.position.x * 0.55 + lookCx * 0.35, playerY * 0.3 + 1.55, player.root.position.z - 7.0);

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
        hasKey: hasGoldenKey,
        boosted: boostTimer > 0,
      });
    }

    renderer.render(scene, camera);
  }

  function start({ seed = Date.now(), appearance = {}, equipped = {}, partnerActive = false, partnerName = 'Venn', partnerAppearance = {}, partnerEquipped = {} } = {}) {
    setPlayerAppearance(appearance, equipped);
    buildCourse(seed);
    setPartner(partnerActive, partnerName, partnerAppearance, partnerEquipped);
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
    activateTrigger,
    unlockPirateDoor,
    isRunning: () => running,
  };
}
