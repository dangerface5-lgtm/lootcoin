// Eget innendørs 3D-kjøpesenter der spilleren kan gå fysisk mellom butikkene!
// Inneholder 5 synlige butikker langs nordveggen (kameraet ser nordover, så ingenting skjules):
// - 🔨 Jernvare
// - 👕 Klesbutikk
// - 🐾 Dyrebutikk
// - 🛴 Sport & Fritid
// - ✨ Gull & LT-galleri
// Samt en sentral fontene, benker, planter, kjæledyr som følger etter og utgangsdør i sør.

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

const MALL_SPEED = 7.4;

export const MALL_STORE_SPOTS = [
  { id: 'hardware', name: 'Jernvare', icon: '🔨', x: -10.0, z: -4.2, color: 0xf97316, badgeColor: '#ea580c', radius: 2.7 },
  { id: 'clothes', name: 'Klesbutikk', icon: '👕', x: -5.0, z: -4.2, color: 0xec4899, badgeColor: '#db2777', radius: 2.7 },
  { id: 'pets', name: 'Dyrebutikk', icon: '🐾', x: 0.0, z: -4.2, color: 0x22c55e, badgeColor: '#16a34a', radius: 2.7 },
  { id: 'sport', name: 'Sport & Fritid', icon: '🛴', x: 5.0, z: -4.2, color: 0x06b6d4, badgeColor: '#0891b2', radius: 2.7 },
  { id: 'lt', name: 'Gull & LT-galleri', icon: '✨', x: 10.0, z: -4.2, color: 0xeab308, badgeColor: '#ca8a04', radius: 2.7 },
];

export const MALL_EXIT_SPOT = {
  id: 'exit',
  name: 'Ut til byen',
  icon: '🚪',
  x: 0.0,
  z: 6.2,
  radius: 2.5,
};

function createSoftMat(color, roughness = 0.8, metalness = 0.0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

function createLabelSprite(text, bgColor = '#7c3aed', scaleW = 3.2, scaleH = 0.85) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 64, 24);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 44);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
  sprite.scale.set(scaleW, scaleH, 1);
  return sprite;
}

function buildAvatarMesh(appearanceRaw, equipped = {}) {
  const app = normalizeAppearance(appearanceRaw);
  const skinMat = createSoftMat(getSkinHex(app.skinTone));
  const clothMat = createSoftMat(getClothingHex(app.clothingColor));
  const hatMat = createSoftMat(getHatHex(app.hatColor));
  const pantsMat = createSoftMat(0x3a4654);
  const creamMat = createSoftMat(0xf5f1e6);
  const bootMat = equipped.feet === 'skates' ? creamMat : createSoftMat(0x523622);
  const hairColor = app.skinTone === 'dark_brown' || app.skinTone === 'brown' ? 0x1f1916 : 0x5c3e26;
  const hairMat = createSoftMat(hairColor);

  const body = new THREE.Group();
  const hasSkateboard = equipped.feet === 'skateboard';
  const liftY = hasSkateboard ? 0.18 : equipped.feet === 'skates' ? 0.08 : 0;

  if (hasSkateboard) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.8), createSoftMat(0x289fb8));
    deck.position.y = 0.16;
    body.add(deck);
    const wMat = createSoftMat(0x22262c);
    for (const wx of [-0.32, 0.32]) {
      for (const wz of [-0.55, 0.55]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 6), wMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.1, wz);
        body.add(w);
      }
    }
  }

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), pantsMat);
  leftLeg.position.set(-0.16, 0.28 + liftY, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.28), pantsMat);
  rightLeg.position.set(0.16, 0.28 + liftY, 0);
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.34), bootMat);
  lBoot.position.set(0, -0.2, 0.04);
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.34), bootMat);
  rBoot.position.set(0, -0.2, 0.04);
  leftLeg.add(lBoot);
  rightLeg.add(rBoot);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(app.gender === 'female' ? 0.29 : 0.33, app.gender === 'female' ? 0.34 : 0.4, 0.74, 8),
    app.outfit === 'skirt' ? creamMat : clothMat
  );
  torso.position.y = 0.84 + liftY;
  body.add(torso);

  if (app.outfit === 'dress' || app.outfit === 'skirt') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 0.5, 10), clothMat);
    skirt.position.y = 0.54 + liftY;
    body.add(skirt);
  }

  if (equipped.neck === 'scarf_red') {
    const scarfMat = createSoftMat(0xd94841);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 6, 14), scarfMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.18 + liftY;
    body.add(ring);
  }

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.5, 6), clothMat);
    arm.position.set(s * 0.42, 0.86 + liftY, 0);
    arm.rotation.z = s * 0.16;
    body.add(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), skinMat);
  head.position.y = 1.46 + liftY;
  body.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e2428 });
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
  eL.position.set(-0.12, 1.48 + liftY, 0.3);
  const eR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), eyeMat);
  eR.position.set(0.12, 1.48 + liftY, 0.3);
  body.add(eL, eR);

  if (equipped.face === 'glasses_cool') {
    const gMat = createSoftMat(0x181c22, 0.2, 0.5);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.06), gMat);
    l1.position.set(-0.13, 1.49 + liftY, 0.33);
    const l2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.06), gMat);
    l2.position.set(0.13, 1.49 + liftY, 0.33);
    body.add(l1, l2);
  }

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.355, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.y = 1.48 + liftY;
  body.add(hair);

  if (app.hat !== 'none') {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.26, 10), hatMat);
    hat.position.y = 1.78 + liftY;
    body.add(hat);
  }

  return { body, leftLeg, rightLeg, hasSkateboard };
}

function buildMiniPet(petId) {
  if (!petId || petId === 'none') return null;
  const g = new THREE.Group();
  const tailPivot = new THREE.Group();
  const fur = createSoftMat(petId === 'cat' ? 0xe89b54 : 0xc48a4c);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.68), fur);
  body.position.y = 0.3;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), fur);
  head.position.set(0, 0.56, 0.36);
  tailPivot.position.set(0, 0.4, -0.32);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.48, 6), fur);
  tail.position.set(0, 0.2, -0.1);
  tail.rotation.x = -0.5;
  tailPivot.add(tail);
  g.add(body, head, tailPivot);
  return { root: g, tailPivot };
}

export function createMallWorld3D(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6f0fc);
  scene.fog = new THREE.Fog(0xf6f0fc, 24, 52);

  const camera = new THREE.PerspectiveCamera(46, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 90);
  camera.position.set(0, 10.6, 13.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
  renderer.shadowMap.enabled = false;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8dff5, 1.15);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(0xfff7e6, 0.95);
  keyLight.position.set(8, 18, 12);
  scene.add(keyLight);

  // Sjakkmønstret lys marmorgulv i hele senterhallen
  const floorBase = new THREE.Mesh(
    new THREE.BoxGeometry(28.0, 0.3, 18.0),
    createSoftMat(0xfdfbf7, 0.38, 0.08)
  );
  floorBase.position.y = -0.15;
  scene.add(floorBase);

  const tileMatAlt = createSoftMat(0xebe3f5, 0.42, 0.06);
  for (let gx = -6; gx <= 6; gx += 1) {
    for (let gz = -4; gz <= 4; gz += 1) {
      if ((gx + gz) % 2 !== 0) continue;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.02, 1.8), tileMatAlt);
      tile.position.set(gx * 2.0, 0.01, gz * 1.8);
      scene.add(tile);
    }
  }

  // Dekorativ rød/lilla løper inn fra inngangen mot butikkene
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(23.5, 0.03, 2.2),
    createSoftMat(0xede9fe, 0.85)
  );
  carpet.position.set(0, 0.02, -2.1);
  scene.add(carpet);

  const entryCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.03, 6.2),
    createSoftMat(0xede9fe, 0.85)
  );
  entryCarpet.position.set(0, 0.02, 2.8);
  scene.add(entryCarpet);

  // Yttervegger (nord, vest, øst — sør er åpen så kameraet ser rett inn!)
  const wallMat = createSoftMat(0xfaf5ff, 0.85);
  const trimMat = createSoftMat(0x7c3aed, 0.45, 0.15);

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(28.4, 5.2, 0.5), wallMat);
  northWall.position.set(0, 2.6, -8.5);
  scene.add(northWall);

  const northTrim = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.45, 0.65), trimMat);
  northTrim.position.set(0, 5.2, -8.5);
  scene.add(northTrim);

  for (const wx of [-14.0, 14.0]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, 17.5), wallMat);
    sideWall.position.set(wx, 2.3, 0);
    scene.add(sideWall);
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.38, 17.6), trimMat);
    sideTrim.position.set(wx, 4.65, 0);
    scene.add(sideTrim);
  }

  // Dekorative potteplanter i hjørnene
  const addPlant = (px, pz) => {
    const pg = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.65, 8), createSoftMat(0xb45309));
    pot.position.y = 0.32;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6), createSoftMat(0x78350f));
    stem.position.y = 0.9;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), createSoftMat(0x22c55e));
    bush.position.y = 1.6;
    pg.add(pot, stem, bush);
    pg.position.set(px, 0, pz);
    scene.add(pg);
  };
  addPlant(-12.6, 5.8);
  addPlant(12.6, 5.8);
  addPlant(-12.6, -0.5);
  addPlant(12.6, -0.5);

  // Koselig liten senterfontene i midten av hallen
  const fountain = new THREE.Group();
  const fRim = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.42, 16), createSoftMat(0xe5e7eb));
  fRim.position.y = 0.21;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.34, 16), createSoftMat(0x38bdf8, 0.2, 0.1));
  fWater.position.y = 0.28;
  const fPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.05, 8), createSoftMat(0xd1d5db));
  fPillar.position.y = 0.72;
  const fOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
  fOrb.position.y = 1.38;
  fountain.add(fRim, fWater, fPillar, fOrb);
  fountain.position.set(0, 0, 1.8);
  scene.add(fountain);

  // To små benker ved fontenen
  for (const bx of [-3.4, 3.4]) {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.6), createSoftMat(0x9a6b3e));
    seat.position.y = 0.45;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.5), createSoftMat(0x374151));
    legL.position.set(-0.65, 0.22, 0);
    const legR = legL.clone();
    legR.position.x = 0.65;
    bench.add(seat, legL, legR);
    bench.position.set(bx, 0, 1.8);
    scene.add(bench);
  }

  // De 5 fysiske butikkene langs nordveggen!
  const stores = [];
  for (const st of MALL_STORE_SPOTS) {
    const root = new THREE.Group();
    root.position.set(st.x, 0, -6.5);

    // Bakvegg med farget butikkfront
    const booth = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.4, 2.2), createSoftMat(0xffffff, 0.75));
    booth.position.y = 1.7;
    root.add(booth);

    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.7, 0.18), createSoftMat(st.color, 0.7));
    facade.position.set(0, 1.5, 1.06);
    root.add(facade);

    // Stripete markise
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 1.15), createSoftMat(st.color, 0.55));
    awning.position.set(0, 2.95, 1.55);
    awning.rotation.x = 0.22;
    root.add(awning);

    // Disk foran butikken
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.88, 0.78), createSoftMat(0xf5f0e6, 0.6));
    counter.position.set(0, 0.44, 1.55);
    root.add(counter);

    // Vennlig ekspeditør bak disken
    const clerk = new THREE.Group();
    const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.75, 8), createSoftMat(st.color));
    cBody.position.y = 1.1;
    const cHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), createSoftMat(0xf2cba8));
    cHead.position.y = 1.72;
    clerk.add(cBody, cHead);
    clerk.position.set(0, 0, 1.05);
    root.add(clerk);

    // Liten dekorasjon på disken som matcher butikken!
    if (st.id === 'hardware') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.45), createSoftMat(0xb45309));
      crate.position.set(-0.9, 1.08, 1.55);
      root.add(crate);
    } else if (st.id === 'clothes') {
      const dress = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.65, 8), createSoftMat(0xf9a8d4));
      dress.position.set(0.95, 1.2, 1.55);
      root.add(dress);
    } else if (st.id === 'pets') {
      const miniCat = buildMiniPet('cat');
      if (miniCat) {
        miniCat.root.scale.setScalar(0.8);
        miniCat.root.position.set(-0.95, 0.88, 1.55);
        root.add(miniCat.root);
      }
      const miniDog = buildMiniPet('dog');
      if (miniDog) {
        miniDog.root.scale.setScalar(0.8);
        miniDog.root.position.set(0.95, 0.88, 1.55);
        root.add(miniDog.root);
      }
    } else if (st.id === 'sport') {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 1.05), createSoftMat(0x22d3ee));
      board.position.set(0.95, 0.96, 1.55);
      board.rotation.y = 0.5;
      root.add(board);
    } else if (st.id === 'lt') {
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.6 })
      );
      gem.position.set(0, 1.25, 1.55);
      root.add(gem);
    }

    // Glødende ring på gulvet foran butikken
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.48, 28),
      new THREE.MeshBasicMaterial({ color: st.color, side: THREE.DoubleSide, transparent: true, opacity: 0.78, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.06, 2.35);
    root.add(ring);

    const sign = createLabelSprite(`${st.icon} ${st.name}`, st.badgeColor, 3.6, 0.9);
    sign.position.set(0, 3.95, 1.4);
    root.add(sign);

    scene.add(root);
    stores.push({ def: st, root, clerk, ring });
  }

  // Utgangsdør tilbake til byen i sør
  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.65, 28),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(MALL_EXIT_SPOT.x, 0.06, MALL_EXIT_SPOT.z);
  scene.add(exitRing);

  const exitSign = createLabelSprite('🚪 Ut til byen', '#15803d', 3.0, 0.78);
  exitSign.position.set(MALL_EXIT_SPOT.x, 1.8, MALL_EXIT_SPOT.z + 0.2);
  scene.add(exitSign);

  // Spiller & kjæledyr inni senteret
  const playerRoot = new THREE.Group();
  const shadowCircle = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 14),
    new THREE.MeshBasicMaterial({ color: 0x2e1065, transparent: true, opacity: 0.2 })
  );
  shadowCircle.rotation.x = -Math.PI / 2;
  shadowCircle.position.y = 0.04;
  playerRoot.add(shadowCircle);

  let avatar = buildAvatarMesh();
  playerRoot.add(avatar.body);
  scene.add(playerRoot);

  let petObj = null;
  let running = false;
  let rafId = null;
  let moveX = 0;
  let moveZ = 0;
  const clock = new THREE.Clock();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', resize);

  function setMovement(dx, dz) {
    moveX = dx;
    moveZ = dz;
  }

  function refreshPlayer({ appearance, equipped, activePet }) {
    playerRoot.remove(avatar.body);
    avatar = buildAvatarMesh(appearance, equipped);
    playerRoot.add(avatar.body);

    if (petObj) {
      scene.remove(petObj.root);
      petObj = null;
    }
    const created = buildMiniPet(activePet);
    if (created) {
      created.root.position.set(playerRoot.position.x - 1.2, 0, playerRoot.position.z + 0.8);
      scene.add(created.root);
      petObj = created;
    }
  }

  function getSnapshot() {
    const px = playerRoot.position.x;
    const pz = playerRoot.position.z;
    let nearStore = null;
    let bestD = Infinity;
    for (const s of stores) {
      const d = Math.hypot(px - s.def.x, pz - s.def.z);
      if (d <= s.def.radius && d < bestD) {
        bestD = d;
        nearStore = s.def;
      }
    }
    const nearExit = Math.hypot(px - MALL_EXIT_SPOT.x, pz - MALL_EXIT_SPOT.z) <= MALL_EXIT_SPOT.radius;
    return { playerX: px, playerZ: pz, nearStore, nearExit };
  }

  function handlePointerClick(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    for (const s of stores) {
      if (raycaster.intersectObject(s.root, true).length > 0) {
        return { store: s.def };
      }
    }
    if (raycaster.intersectObject(exitRing, true).length > 0 || raycaster.intersectObject(exitSign, true).length > 0) {
      return { exit: true };
    }
    return null;
  }

  function tick() {
    if (!running) return;
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    const len = Math.hypot(moveX, moveZ);
    if (len > 0.01) {
      const nx = moveX / len;
      const nz = moveZ / len;
      let nextX = Math.max(-12.6, Math.min(12.6, playerRoot.position.x + nx * MALL_SPEED * dt));
      let nextZ = Math.max(-4.3, Math.min(6.9, playerRoot.position.z + nz * MALL_SPEED * dt));

      // Unngå fontenen i midten
      const dxF = nextX;
      const dzF = nextZ - 1.8;
      const dF = Math.hypot(dxF, dzF);
      if (dF < 1.95 && dF > 0.001) {
        nextX = (dxF / dF) * 1.95;
        nextZ = 1.8 + (dzF / dF) * 1.95;
      }

      playerRoot.position.set(nextX, 0, nextZ);
      playerRoot.rotation.y = Math.atan2(nx, nz);

      if (avatar.hasSkateboard) {
        avatar.leftLeg.rotation.x = 0.08;
        avatar.rightLeg.rotation.x = -0.08;
        avatar.body.position.y = Math.sin(elapsed * 8) * 0.02;
      } else {
        const w = elapsed * 12;
        avatar.leftLeg.rotation.x = Math.sin(w) * 0.45;
        avatar.rightLeg.rotation.x = -Math.sin(w) * 0.45;
        avatar.body.position.y = Math.abs(Math.sin(w)) * 0.08;
      }
    } else {
      avatar.leftLeg.rotation.x *= 0.85;
      avatar.rightLeg.rotation.x *= 0.85;
      avatar.body.position.y = Math.sin(elapsed * 2.5) * 0.02;
    }

    if (petObj) {
      const tx = playerRoot.position.x - Math.sin(playerRoot.rotation.y) * 1.5;
      const tz = playerRoot.position.z - Math.cos(playerRoot.rotation.y) * 1.5;
      const dx = tx - petObj.root.position.x;
      const dz = tz - petObj.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.25) {
        petObj.root.position.x += dx * Math.min(1, dt * 4.5);
        petObj.root.position.z += dz * Math.min(1, dt * 4.5);
        petObj.root.rotation.y = Math.atan2(dx, dz);
        petObj.root.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.08;
      }
      petObj.tailPivot.rotation.z = Math.sin(elapsed * 10) * 0.35;
    }

    const pulse = 1 + Math.sin(elapsed * 4) * 0.06;
    const snap = getSnapshot();
    for (const s of stores) {
      const isNear = snap.nearStore && snap.nearStore.id === s.def.id;
      s.ring.scale.setScalar(isNear ? 1.18 * pulse : pulse);
      s.ring.material.opacity = isNear ? 1.0 : 0.65;
      s.clerk.position.y = Math.sin(elapsed * 2.4 + s.def.x) * 0.03;
    }
    exitRing.scale.setScalar(snap.nearExit ? 1.18 * pulse : pulse);
    fOrb.position.y = 1.38 + Math.sin(elapsed * 3.5) * 0.08;

    const aspectBoost = camera.aspect < 0.85 ? 4.8 : 0;
    const desiredX = Math.max(-6.5, Math.min(6.5, playerRoot.position.x * 0.55));
    const desiredZ = playerRoot.position.z + 11.4 + aspectBoost;
    camera.position.x += (desiredX - camera.position.x) * Math.min(1, dt * 5);
    camera.position.y += (9.6 + aspectBoost * 0.45 - camera.position.y) * Math.min(1, dt * 5);
    camera.position.z += (desiredZ - camera.position.z) * Math.min(1, dt * 5);
    camera.lookAt(desiredX, 1.0, playerRoot.position.z - 2.6);

    renderer.render(scene, camera);
  }

  function start(opts = {}) {
    running = true;
    moveX = 0;
    moveZ = 0;
    playerRoot.position.set(0, 0, 4.4);
    playerRoot.rotation.y = Math.PI;
    refreshPlayer(opts);
    clock.start();
    resize();
    if (!rafId) tick();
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

  return { start, stop, setMovement, refreshPlayer, getSnapshot, handlePointerClick };
}
