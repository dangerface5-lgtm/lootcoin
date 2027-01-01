// Delt 3D-karakterbygger for hele LootBuds!
// Brukes i Landsbyen/Gulløya (world3d.js), Escape Room (escape3d.js) og Jungel-skattejakt (jungle3d.js)
// slik at figuren din alltid ser 100 % lik ut (hud, kjønn, hår, klær, hatt, ryggsekk, briller, skjerf, skøyter/brett/hest)!

import * as THREE from 'three';
import {
  getClothingHex,
  getHatHex,
  getSkinHex,
  normalizeAppearance,
} from './characterConfig.js';

function createSoftMaterial(color, roughness = 0.85, metalness = 0.04) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: true,
  });
}

// Lager en flott 3D-hest man kan ri på (lvl 30!) med sal, teppe, man, hale og 4 galopperende bein!
export function createHorseMount() {
  const horse = new THREE.Group();
  const coat = createSoftMaterial(0x7d4826, 0.72);
  const darkMane = createSoftMaterial(0x2a1a10, 0.85);
  const cream = createSoftMaterial(0xf3e5cf, 0.82);
  const saddleMat = createSoftMaterial(0x4a2912, 0.65);
  const blanketMat = createSoftMaterial(0xc83e37, 0.75);
  const goldMat = createSoftMaterial(0xf5c542, 0.35, 0.5);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 1.62), coat);
  torso.position.set(0, 0.92, 0);
  torso.castShadow = true;
  horse.add(torso);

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

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.12, -0.82);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.16), darkMane);
  tail.position.set(0, -0.3, -0.06);
  tail.rotation.x = 0.28;
  tailPivot.add(tail);
  horse.add(tailPivot);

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

// Bygger selve karakterkroppen ut fra valgt hudfarge, kjønn, klær, hatt og utstyr
export function buildCharacterVisual(appearanceRaw, equipped = {}) {
  const app = normalizeAppearance(appearanceRaw);
  const eq = equipped || {};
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
  const hasHorse = eq.feet === 'horse';
  const hasSkateboard = !hasHorse && eq.feet === 'skateboard';
  const hasSkates = !hasHorse && eq.feet === 'skates';
  let horseMount = null;

  if (hasHorse) {
    horseMount = createHorseMount();
    bodyGroup.add(horseMount.group);
  } else if (hasSkateboard) {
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

  if (eq.neck === 'scarf_red') {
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

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.46, 0.24),
    createSoftMaterial(0xb0723c)
  );
  backpack.position.set(0, 0.88 + liftY, -0.32);
  backpack.castShadow = true;
  bodyGroup.add(backpack);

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

  if (eq.face === 'glasses_cool') {
    const frameMat = createSoftMaterial(0x181c22, 0.2, 0.5);
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensL.position.set(-0.13, 1.49 + liftY, 0.33);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.06), frameMat);
    lensR.position.set(0.13, 1.49 + liftY, 0.33);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.05), frameMat);
    bridge.position.set(0, 1.5 + liftY, 0.33);
    bodyGroup.add(lensL, lensR, bridge);
  }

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
