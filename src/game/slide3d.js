// Ekte 3D-vannsklie bygget med Three.js!
// Kameraet ligger rett bak karakteren din i badering mens du suser nedover
// en glitrende 3D-vannsklie med turbo-felt, kombo-bonus og tydelige HOPP/DUKK-skilt.

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const LANE_X = [-2.55, 0, 2.55];
const JUMP_DURATION = 0.68;
const DUCK_DURATION = 0.65;
const SPAWN_Z = -66;
const DESPAWN_Z = 10;

function makeLabelSprite(text, bgColor, textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 64, 24);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 44);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  sprite.scale.set(2.5, 0.82, 1);
  return sprite;
}

function createMat(color, roughness = 0.7, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function createRiderMesh(appearanceRaw) {
  const app = normalizeAppearance(appearanceRaw);
  const root = new THREE.Group();

  // Badering
  const tube = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.34, 12, 24),
    createMat(0xff7b3b, 0.35)
  );
  tube.rotation.x = Math.PI / 2;
  tube.position.y = 0.25;
  tube.castShadow = true;
  root.add(tube);

  // Hvite striper på baderingen
  for (let i = 0; i < 4; i += 1) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.355, 8, 6, 0.38),
      createMat(0xffffff, 0.35)
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.z = (i * Math.PI) / 2;
    band.position.y = 0.25;
    root.add(band);
  }

  // Karakteren inni baderingen
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.78, 8),
    createMat(getClothingHex(app.clothingColor))
  );
  torso.position.y = 0.78;
  torso.castShadow = true;
  body.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 10, 10),
    createMat(getSkinHex(app.skinTone))
  );
  head.position.y = 1.44;
  head.castShadow = true;
  body.add(head);

  if (app.hat !== 'none') {
    const hatMat = createMat(getHatHex(app.hatColor));
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.08, 10), hatMat);
    brim.position.y = 1.66;
    body.add(brim);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.28, 10), hatMat);
    top.position.y = 1.82;
    body.add(top);
  }

  return { root, body };
}

function createPickupMesh(type, height) {
  const root = new THREE.Group();

  const colorMap = {
    coin: 0xffd54f,
    wood: 0xc98a4b,
    stone: 0x9bd7f5,
    copper: 0xf2853d,
  };
  const glowColor = colorMap[type] || 0xffd54f;

  // Lys ring på vannet for å gjøre banen krystallklar
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 18),
    new THREE.MeshBasicMaterial({
      color: glowColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  const yPos = height === 'high' ? 2.65 : height === 'low' ? 0.65 : 1.3;

  // Hvis tingen henger høyt, tegn en tydelig lysstråle og HOPP-pil opp til den
  if (height === 'high') {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, yPos - 0.1, 8),
      new THREE.MeshBasicMaterial({
        color: 0xfff08a,
        transparent: true,
        opacity: 0.42,
      })
    );
    beam.position.y = yPos / 2;
    root.add(beam);
  }

  const model = new THREE.Group();
  model.position.y = yPos;
  root.add(model);

  if (type === 'coin') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.18, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd54f,
        emissive: 0x8c6200,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.65,
      })
    );
    coin.rotation.z = Math.PI / 2;
    model.add(coin);
  } else if (type === 'wood') {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1.15, 7),
      createMat(0x8c582e)
    );
    log.rotation.z = Math.PI / 2;
    model.add(log);
  } else if (type === 'copper') {
    const ore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.58, 0),
      new THREE.MeshStandardMaterial({
        color: 0xe87b35,
        emissive: 0x7a3008,
        emissiveIntensity: 0.4,
        roughness: 0.25,
        metalness: 0.6,
        flatShading: true,
      })
    );
    model.add(ore);
  } else {
    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.54, 0),
      createMat(0x8fc3e0, 0.5)
    );
    model.add(stone);
  }

  return { root, model };
}

function createObstacleMesh(type) {
  const root = new THREE.Group();

  if (type === 'log') {
    // Lysende gult varselfelt på vannet foran stokken
    const warn = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({
        color: 0xffdc4a,
        transparent: true,
        opacity: 0.62,
      })
    );
    warn.rotation.x = -Math.PI / 2;
    warn.position.set(0, 0.04, 1.35);
    root.add(warn);

    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 2.35, 9),
      createMat(0x7c4821)
    );
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.45;
    log.castShadow = true;
    root.add(log);

    const label = makeLabelSprite('↑ HOPP', '#e6a800', '#1f2428');
    label.position.set(0, 1.85, 0.2);
    root.add(label);
  } else {
    // Rødt varselfelt foran bommen
    const warn = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.0),
      new THREE.MeshBasicMaterial({
        color: 0xff6b6b,
        transparent: true,
        opacity: 0.5,
      })
    );
    warn.rotation.x = -Math.PI / 2;
    warn.position.set(0, 0.04, 1.25);
    root.add(warn);

    const postMat = createMat(0x6d4b2d);
    for (const x of [-1.08, 1.08]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), postMat);
      post.position.set(x, 1.4, 0);
      root.add(post);
    }

    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.55, 0.35),
      createMat(0xd94841)
    );
    bar.position.y = 1.65;
    bar.castShadow = true;
    root.add(bar);

    const label = makeLabelSprite('↓ DUKK', '#c93a35', '#ffffff');
    label.position.set(0, 2.65, 0.2);
    root.add(label);
  }

  return root;
}

function createBoostPadMesh() {
  const root = new THREE.Group();
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.05, 3.0),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.78,
    })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.05;
  root.add(pad);

  const label = makeLabelSprite('⚡ TURBO', '#0098c7', '#ffffff');
  label.position.set(0, 1.2, 0);
  label.scale.set(2.0, 0.66, 1);
  root.add(label);
  return root;
}

export function createSlide3D(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x5ec6ff);
  scene.fog = new THREE.Fog(0xa3e6ff, 22, 74);

  const camera = new THREE.PerspectiveCamera(56, 16 / 10, 0.1, 110);
  camera.position.set(0, 4.4, 7.6);
  camera.lookAt(0, 1.0, -10);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Lys
  scene.add(new THREE.HemisphereLight(0xeefaff, 0x2c8fb8, 1.1));
  const sun = new THREE.DirectionalLight(0xfff5d9, 1.45);
  sun.position.set(10, 18, 12);
  sun.castShadow = true;
  scene.add(sun);

  // Selve den lange, brede 3D-vannsklien
  const slideFloor = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.4, 96),
    new THREE.MeshStandardMaterial({
      color: 0x24b6ed,
      roughness: 0.18,
      metalness: 0.08,
    })
  );
  slideFloor.position.set(0, -0.2, -34);
  slideFloor.receiveShadow = true;
  scene.add(slideFloor);

  // Skillelinjer mellom de tre banene
  const dividerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.65,
  });
  for (const dx of [-1.28, 1.28]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 96), dividerMat);
    line.position.set(dx, 0.02, -34);
    scene.add(line);
  }

  // Høye solgule og hvite kanter på hver side av sklien
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.65, 96),
      createMat(0xffcf4d, 0.35)
    );
    wall.position.set(side * 4.8, 0.55, -34);
    scene.add(wall);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.25, 96),
      createMat(0xffffff, 0.35)
    );
    stripe.position.set(side * 4.8, 1.42, -34);
    scene.add(stripe);
  }

  // Fartstriper, klipper, trær og fargerike bueporter langs sidene
  const sceneryProps = [];
  const archColors = [0xff7b47, 0xffd54f, 0x4fd18b, 0xff6ba0];

  for (let i = 0; i < 16; i += 1) {
    const z = -i * 5.2;

    // Skumstripe i vannet
    const foam = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.03, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xe6faff, transparent: true, opacity: 0.5 })
    );
    foam.position.set(0, 0.015, z);
    scene.add(foam);
    sceneryProps.push({ obj: foam, speedFactor: 1.0 });

    // Klipper og trær på begge sider for skikkelig 3D-fartsfølelse
    for (const side of [-1, 1]) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.1 + (i % 3) * 0.65, 0),
        createMat(i % 2 === 0 ? 0x6ea378 : 0x7a8a99)
      );
      rock.position.set(side * (8.5 + (i % 2) * 1.4), 0.2, z);
      scene.add(rock);
      sceneryProps.push({ obj: rock, speedFactor: 1.0 });

      if (i % 2 === 0) {
        const treeGroup = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6),
          createMat(0x7c5333)
        );
        trunk.position.y = 1.1;
        const top = new THREE.Mesh(
          new THREE.ConeGeometry(1.5, 2.8, 7),
          createMat(0x3f9c54)
        );
        top.position.y = 3.0;
        treeGroup.add(trunk, top);
        treeGroup.position.set(side * 6.8, 0.6, z);
        scene.add(treeGroup);
        sceneryProps.push({ obj: treeGroup, speedFactor: 1.0 });
      }
    }

    // Fargerik bueport over sklien med jevne mellomrom
    if (i % 4 === 0) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(5.2, 0.36, 8, 24, Math.PI),
        createMat(archColors[(i / 4) % archColors.length], 0.35)
      );
      arch.position.set(0, 0.8, z);
      scene.add(arch);
      sceneryProps.push({ obj: arch, speedFactor: 1.0 });
    }
  }

  // Ekte 3D mållinje-bue med rutemønster og "🏁 MÅL!"-skilt
  const finishArch = new THREE.Group();
  const finishPoleMat = createMat(0xffffff, 0.35);
  for (const side of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), finishPoleMat);
    pole.position.set(side * 4.5, 2.6, 0);
    finishArch.add(pole);
  }
  const checkerCount = 9;
  for (let i = 0; i < checkerCount; i += 1) {
    const tileFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(9.0 / checkerCount, 1.5),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x111111 : 0xffffff })
    );
    tileFloor.rotation.x = -Math.PI / 2;
    tileFloor.position.set(-4.5 + (i + 0.5) * (9.0 / checkerCount), 0.06, 0);
    finishArch.add(tileFloor);

    const tileTop = new THREE.Mesh(
      new THREE.BoxGeometry(9.0 / checkerCount, 0.65, 0.28),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x111111 : 0xffd54f })
    );
    tileTop.position.set(-4.5 + (i + 0.5) * (9.0 / checkerCount), 4.65, 0);
    finishArch.add(tileTop);
  }
  const finishBanner = makeLabelSprite('🏁 MÅL!', '#22a055', '#ffffff');
  finishBanner.scale.set(3.4, 1.1, 1);
  finishBanner.position.set(0, 5.85, 0);
  finishArch.add(finishBanner);
  finishArch.visible = false;
  scene.add(finishArch);

  // Spilleren i badering
  let rider = createRiderMesh();
  scene.add(rider.root);

  // Tilstand
  const COURSE_LENGTH = 460;
  let running = false;
  let finishing = false;
  let finishTimer = 0;
  let distance = 0;
  let finishSpawned = false;
  let totalPickups = 0;
  let collectedPickups = 0;
  let obstaclesHit = 0;
  let rafId = null;
  let lastTime = 0;
  let lane = 1;
  let visualX = 0;
  let jumpTimer = 0;
  let duckTimer = 0;
  let boostTimer = 0;
  let shakeTimer = 0;
  let spawnTimer = 0;
  let elapsed = 0;
  let combo = 0;
  let multiplier = 1;

  const entities = [];
  const particles = [];

  function spawnBurst(x, y, z, color, count = 10) {
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const mat = new THREE.MeshBasicMaterial({ color });

    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      scene.add(mesh);
      particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 6,
        vy: 2.5 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 5,
        life: 0.42 + Math.random() * 0.2,
      });
    }
  }

  function clearEntities() {
    while (entities.length > 0) {
      const ent = entities.pop();
      scene.remove(ent.root);
    }
    while (particles.length > 0) {
      const p = particles.pop();
      scene.remove(p.mesh);
    }
  }

  function spawnWave() {
    const laneIdx = Math.floor(Math.random() * 3);

    // Pickup
    const roll = Math.random();
    let type = 'coin';
    if (roll < 0.34) type = 'coin';
    else if (roll < 0.56) type = 'wood';
    else if (roll < 0.78) type = 'stone';
    else type = 'copper';

    const height =
      (type === 'coin' || type === 'copper') && Math.random() < 0.35 ? 'high' : 'mid';

    const pickup = createPickupMesh(type, height);
    pickup.root.position.set(LANE_X[laneIdx], 0, SPAWN_Z);
    scene.add(pickup.root);
    totalPickups += 1;
    entities.push({
      kind: 'pickup',
      type,
      height,
      lane: laneIdx,
      root: pickup.root,
      model: pickup.model,
      hit: false,
    });

    // Hindring i en annen bane (eller turbo-felt!)
    const otherLane = (laneIdx + 1 + Math.floor(Math.random() * 2)) % 3;
    if (Math.random() < 0.24) {
      const boostMesh = createBoostPadMesh();
      boostMesh.position.set(LANE_X[otherLane], 0, SPAWN_Z);
      scene.add(boostMesh);
      entities.push({
        kind: 'boost',
        lane: otherLane,
        root: boostMesh,
        hit: false,
      });
    } else if (Math.random() < 0.62) {
      const obsType = Math.random() < 0.52 ? 'log' : 'arch';
      const obsMesh = createObstacleMesh(obsType);
      obsMesh.position.set(LANE_X[otherLane], 0, SPAWN_Z);
      scene.add(obsMesh);
      entities.push({
        kind: 'obstacle',
        type: obsType,
        lane: otherLane,
        root: obsMesh,
        hit: false,
      });
    }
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

    if (jumpTimer > 0) jumpTimer = Math.max(0, jumpTimer - dt);
    if (duckTimer > 0) duckTimer = Math.max(0, duckTimer - dt);
    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    const baseSpeed = boostTimer > 0 ? 34 : 23;
    const speed = finishing ? Math.max(0, baseSpeed * (finishTimer / 1.2)) : baseSpeed;

    if (!finishing) {
      distance += speed * dt;
      if (callbacks.onProgress) {
        callbacks.onProgress(Math.max(0, Math.ceil((COURSE_LENGTH - distance) / 4)));
      }
      if (!finishSpawned && distance >= COURSE_LENGTH + SPAWN_Z) {
        finishSpawned = true;
        finishArch.visible = true;
        finishArch.position.set(0, 0, SPAWN_Z);
      }
    }

    if (finishArch.visible) {
      finishArch.position.z += speed * dt;
      if (!finishing && finishArch.position.z >= 0) {
        finishing = true;
        finishTimer = 1.2;
        spawnBurst(visualX, 1.8, 0, 0xffd54f, 22);
        spawnBurst(visualX, 2.2, 0, 0xff5ee5, 16);
        spawnBurst(visualX, 1.4, 0, 0x4ade80, 16);
        if (callbacks.onBoost) callbacks.onBoost();
      }
    }

    if (finishing) {
      finishTimer -= dt;
      if (finishTimer <= 0) {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (callbacks.onFinish) {
          callbacks.onFinish({
            collectedPickups,
            totalPickups,
            obstaclesHit,
            perfectAll: totalPickups > 0 && collectedPickups >= totalPickups,
            noHits: obstaclesHit === 0,
          });
        }
        return;
      }
    }

    // Flytt bakgrunn og bueporter mot spilleren
    for (const prop of sceneryProps) {
      prop.obj.position.z += speed * dt * prop.speedFactor;
      if (prop.obj.position.z > 10) {
        prop.obj.position.z -= 16 * 5.2;
      }
    }

    // Spillerens sidebevegelse + kul svingekrenging
    const targetX = LANE_X[lane];
    const diffX = targetX - visualX;
    visualX += diffX * Math.min(1, dt * 13);
    rider.root.position.x = visualX;
    rider.root.rotation.z = Math.max(-0.35, Math.min(0.35, -diffX * 0.16));

    // Hopp og dukk
    const jumpNorm = jumpTimer > 0 ? Math.sin((jumpTimer / JUMP_DURATION) * Math.PI) : 0;
    const isJumping = jumpTimer > 0.06 && jumpTimer < JUMP_DURATION - 0.06;
    const isDucking = duckTimer > 0.04;

    rider.root.position.y = jumpNorm * 2.45;
    rider.body.scale.y = isDucking ? 0.56 : 1.0;

    // Litt vannsprut bak baderingen
    if (jumpNorm < 0.08 && Math.random() < 0.45) {
      spawnBurst(visualX + (Math.random() - 0.5) * 0.9, 0.2, 0.9, 0xe8fbff, 1);
    }

    // Spawn nye bølger frem til siste innspurt før mållinjen
    if (!finishing && !finishSpawned && COURSE_LENGTH - distance > 90) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnWave();
        spawnTimer = boostTimer > 0 ? 0.56 : 0.78;
      }
    }

    // Oppdater og sjekk kollisjon
    for (let i = entities.length - 1; i >= 0; i -= 1) {
      const ent = entities[i];
      ent.root.position.z += speed * dt;
      if (ent.model) ent.model.rotation.y += dt * 2.6;

      if (!ent.hit && Math.abs(ent.root.position.z) < 1.25 && Math.abs(ent.root.position.x - visualX) < 1.25) {
        if (ent.kind === 'pickup') {
          const canGrab = ent.height !== 'high' || isJumping;
          if (canGrab) {
            ent.hit = true;
            collectedPickups += 1;
            combo += 1;
            multiplier = combo >= 6 ? 3 : combo >= 3 ? 2 : 1;
            spawnBurst(ent.root.position.x, 1.3, 0, ent.type === 'coin' ? 0xffd54f : 0xe8fbff, 12);
            if (callbacks.onCollect) {
              callbacks.onCollect(ent.type, multiplier, combo);
            }
            scene.remove(ent.root);
            entities.splice(i, 1);
            continue;
          }
        } else if (ent.kind === 'boost') {
          ent.hit = true;
          boostTimer = 2.6;
          spawnBurst(visualX, 0.8, 0, 0x00f0ff, 16);
          if (callbacks.onBoost) callbacks.onBoost();
        } else if (ent.kind === 'obstacle') {
          const cleared =
            (ent.type === 'log' && isJumping) || (ent.type === 'arch' && isDucking);
          if (!cleared) {
            ent.hit = true;
            obstaclesHit += 1;
            combo = 0;
            multiplier = 1;
            shakeTimer = 0.35;
            spawnBurst(visualX, 0.9, 0, 0xff6b6b, 18);
            if (callbacks.onSplash) callbacks.onSplash();
          }
        }
      }

      if (ent.root.position.z > DESPAWN_Z) {
        scene.remove(ent.root);
        entities.splice(i, 1);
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
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + speed * 0.35) * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life * 1.8));
    }

    // Kameraeffekt ved turbo og lite skjelv ved splæsj
    const targetFov = boostTimer > 0 ? 69 : 56;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();

    const shake = shakeTimer > 0 ? Math.sin(elapsed * 55) * 0.25 : 0;
    camera.position.x = visualX * 0.42 + shake;
    camera.position.y = 4.4 + jumpNorm * 0.65;
    camera.lookAt(visualX * 0.3, 1.0, -10);

    renderer.render(scene, camera);
  }

  function start({ appearance } = {}) {
    clearEntities();

    scene.remove(rider.root);
    rider = createRiderMesh(appearance);
    scene.add(rider.root);

    lane = 1;
    visualX = 0;
    jumpTimer = 0;
    duckTimer = 0;
    boostTimer = 0;
    shakeTimer = 0;
    spawnTimer = 0.25;
    elapsed = 0;
    combo = 0;
    multiplier = 1;
    finishing = false;
    finishTimer = 0;
    distance = 0;
    finishSpawned = false;
    finishArch.visible = false;
    totalPickups = 0;
    collectedPickups = 0;
    obstaclesHit = 0;

    running = true;
    resize();
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearEntities();
  }

  function moveLeft() {
    if (!running) return;
    lane = Math.max(0, lane - 1);
  }

  function moveRight() {
    if (!running) return;
    lane = Math.min(2, lane + 1);
  }

  function jump() {
    if (!running || jumpTimer > 0) return;
    duckTimer = 0;
    jumpTimer = JUMP_DURATION;
    if (callbacks.onJump) callbacks.onJump();
  }

  function duck() {
    if (!running || duckTimer > 0) return;
    jumpTimer = 0;
    duckTimer = DUCK_DURATION;
    if (callbacks.onDuck) callbacks.onDuck();
  }

  return {
    start,
    stop,
    moveLeft,
    moveRight,
    jump,
    duck,
    isRunning: () => running,
  };
}
