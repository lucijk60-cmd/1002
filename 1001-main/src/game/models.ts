import * as THREE from 'three';
import type { EnemyTypeId } from './types';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  flashlightMuzzle: THREE.Object3D;
  beamCone: THREE.Mesh;
  evolutionParts: {
    tier1: THREE.Object3D[];
    tier2: THREE.Object3D[];
    tier3: THREE.Object3D[];
  };
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyes: THREE.Mesh[];
}

function addShadowDisc(parent: THREE.Group, radius: number, shadowMat: THREE.MeshBasicMaterial): void {
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), shadowMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  disc.renderOrder = 1;
  parent.add(disc);
}

/**
 * Composite 12+ part third-person survivor character with visible evolution tiers.
 * Ground pivot at bottom-center (y = 0). Forward direction is -Z.
 */
export function buildPlayerRig(shadowMat: THREE.MeshBasicMaterial): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  addShadowDisc(root, 0.58, shadowMat);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x262f38, roughness: 0.86, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.9, metalness: 0.05 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb08d76, roughness: 0.78, metalness: 0.02 });
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, roughness: 0.44, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0x9e7d47, roughness: 0.28, metalness: 0.88 });
  const wardGlowMat = new THREE.MeshStandardMaterial({
    color: 0x337c87,
    emissive: 0x4fd1e0,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  // Torso jacket
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), coatMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  body.add(torso);

  // Coat tail hem
  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.2, 0.29), coatMat);
  hem.position.y = 0.8;
  body.add(hem);

  // Backpack primary shell
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), new THREE.MeshStandardMaterial({ color: 0x323934, roughness: 0.88, metalness: 0.1 }));
  pack.position.set(0, 1.15, 0.2);
  pack.castShadow = true;
  body.add(pack);

  // Pack straps
  [-0.14, 0.14].forEach((x) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.29), pantsMat);
    strap.position.set(x, 1.14, 0.01);
    body.add(strap);
  });

  // Head assembly
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  body.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), skinMat);
  skull.position.y = 0.1;
  skull.castShadow = true;
  head.add(skull);

  // Hood / hair cap
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), coatMat);
  hood.position.set(0, 0.115, 0.02);
  hood.rotation.x = 0.18;
  head.add(hood);

  // Respirator mask on front (-Z)
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.09), gearMat);
  mask.position.set(0, 0.04, -0.115);
  head.add(mask);

  // Arms
  const armL = new THREE.Group();
  armL.position.set(-0.29, 1.34, 0);
  body.add(armL);
  const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.54, 10), coatMat);
  armLMesh.position.y = -0.26;
  armLMesh.castShadow = true;
  armL.add(armLMesh);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
  handL.position.y = -0.54;
  armL.add(handL);

  const armR = new THREE.Group();
  armR.position.set(0.29, 1.34, 0);
  body.add(armR);
  const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.54, 10), coatMat);
  armRMesh.position.y = -0.26;
  armRMesh.castShadow = true;
  armR.add(armRMesh);

  // Handheld Tactical Flashlight on Right Arm (aims forward along -Z when arm is raised)
  const torchGroup = new THREE.Group();
  torchGroup.position.set(0, -0.48, -0.08);
  torchGroup.rotation.x = Math.PI / 2;
  armR.add(torchGroup);

  const torchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.24, 10), gearMat);
  torchGroup.add(torchBody);
  const torchHead = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.028, 0.08, 12), brassMat);
  torchHead.position.y = -0.13;
  torchGroup.add(torchHead);
  const torchLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.036, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  torchLens.rotation.x = Math.PI / 2;
  torchLens.position.y = -0.172;
  torchGroup.add(torchLens);

  const flashlightMuzzle = new THREE.Object3D();
  flashlightMuzzle.position.set(0, -0.18, 0);
  torchGroup.add(flashlightMuzzle);

  // Subtle volumetric light cone mesh (cheap fake volumetric fog beam)
  const coneGeo = new THREE.ConeGeometry(1.5, 6.2, 16, 1, true);
  coneGeo.translate(0, -3.1, 0);
  coneGeo.rotateX(Math.PI);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe9b5,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamCone = new THREE.Mesh(coneGeo, coneMat);
  beamCone.position.set(0, -0.2, 0);
  beamCone.rotation.x = Math.PI;
  torchGroup.add(beamCone);

  // Legs
  const legL = new THREE.Group();
  legL.position.set(-0.125, 0.78, 0);
  body.add(legL);
  const legLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.68, 10), pantsMat);
  legLMesh.position.y = -0.34;
  legLMesh.castShadow = true;
  legL.add(legLMesh);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.22), gearMat);
  bootL.position.set(0, -0.73, -0.04);
  legL.add(bootL);

  const legR = new THREE.Group();
  legR.position.set(0.125, 0.78, 0);
  body.add(legR);
  const legRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.68, 10), pantsMat);
  legRMesh.position.y = -0.34;
  legRMesh.castShadow = true;
  legR.add(legRMesh);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.22), gearMat);
  bootR.position.set(0, -0.73, -0.04);
  legR.add(bootR);

  // Visible Character Evolution Attachments
  const tier1: THREE.Object3D[] = [];
  const tier2: THREE.Object3D[] = [];
  const tier3: THREE.Object3D[] = [];

  // Tier 1: Padded collar guard & utility belt
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.08, 0.29), gearMat);
  belt.position.y = 0.86;
  body.add(belt);
  tier1.push(belt);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 18), gearMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.44;
  body.add(collar);
  tier1.push(collar);

  // Tier 2: Reinforced shoulder pauldrons & glowing containment cell on pack
  [-0.27, 0.27].forEach((x) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), brassMat);
    pad.position.set(x, 1.42, 0);
    body.add(pad);
    tier2.push(pad);
  });
  const packCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), wardGlowMat);
  packCore.position.set(0, 1.18, 0.305);
  body.add(packCore);
  tier2.push(packCore);

  // Tier 3: Spectral ward halo ring & twin brass crest plates
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.014, 8, 28), wardGlowMat);
  halo.rotation.x = Math.PI / 2 - 0.35;
  halo.position.set(0, 1.62, 0.08);
  body.add(halo);
  tier3.push(halo);
  const wristBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.11), wardGlowMat);
  wristBeacon.position.set(0, -0.44, 0);
  armL.add(wristBeacon);
  tier3.push(wristBeacon);

  return {
    root,
    body,
    head,
    armL,
    armR,
    legL,
    legR,
    flashlightMuzzle,
    beamCone,
    evolutionParts: { tier1, tier2, tier3 },
  };
}

export function applyEvolutionTierVisuals(rig: PlayerRig, tier: number): void {
  rig.evolutionParts.tier1.forEach((o) => (o.visible = tier >= 1));
  rig.evolutionParts.tier2.forEach((o) => (o.visible = tier >= 2));
  rig.evolutionParts.tier3.forEach((o) => (o.visible = tier >= 3));
}

/**
 * Build distinct composite supernatural horror enemy rigs.
 * Bottom-center pivot (y = 0). Forward direction is -Z.
 */
export function buildEnemyRig(type: EnemyTypeId, shadowMat: THREE.MeshBasicMaterial): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const head = new THREE.Group();
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  const eyes: THREE.Mesh[] = [];

  const eyeRedMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  const eyePaleMat = new THREE.MeshBasicMaterial({ color: 0xdff6ff });

  if (type === 'shadow_stalker') {
    addShadowDisc(root, 0.72, shadowMat);
    const matVoid = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.96, metalness: 0.15 });
    const matBone = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.65, metalness: 0.4 });

    // Elongated hunched torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.15, 8), matVoid);
    torso.position.y = 1.48;
    torso.rotation.x = 0.22;
    torso.castShadow = true;
    body.add(torso);

    // Jagged shoulder spikes
    [-0.28, 0.28].forEach((x) => {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.48, 6), matBone);
      spike.position.set(x, 2.02, 0.04);
      spike.rotation.z = x < 0 ? 0.5 : -0.5;
      body.add(spike);
    });

    // Tattered lower cloak strips
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.95, 0.06), matVoid);
      strip.position.set(Math.sin(a) * 0.15, 0.55, Math.cos(a) * 0.15);
      body.add(strip);
    }

    head.position.set(0, 2.1, -0.14);
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matVoid);
    skull.scale.set(0.86, 1.25, 0.92);
    head.add(skull);
    [-0.065, 0.065].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeRedMat);
      eye.position.set(x, 0.04, -0.145);
      head.add(eye);
      eyes.push(eye);
    });

    // Long clawed arms
    armL.position.set(-0.28, 1.92, -0.04);
    armR.position.set(0.28, 1.92, -0.04);
    body.add(armL, armR);
    [armL, armR].forEach((arm) => {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.025, 1.15, 7), matVoid);
      limb.position.y = -0.55;
      arm.add(limb);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 5), matBone);
      claw.position.y = -1.2;
      claw.rotation.x = Math.PI;
      arm.add(claw);
    });

    legL.position.set(-0.14, 0.95, 0);
    legR.position.set(0.14, 0.95, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.95, 7), matVoid);
      l.position.y = -0.47;
      leg.add(l);
    });
  } else if (type === 'cursed_nurse') {
    addShadowDisc(root, 0.56, shadowMat);
    const gownMat = new THREE.MeshStandardMaterial({ color: 0x6f7570, roughness: 0.92, metalness: 0.02 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x451b1b, roughness: 0.8, metalness: 0.05 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8f948e, roughness: 0.72, metalness: 0.04 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xb6bec6, roughness: 0.2, metalness: 0.95 });

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.98, 12), gownMat);
    skirt.position.y = 0.65;
    skirt.castShadow = true;
    body.add(skirt);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.24), gownMat);
    torso.position.y = 1.24;
    body.add(torso);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.76, 0.04), apronMat);
    apron.position.set(0, 1.0, -0.14);
    body.add(apron);

    head.position.set(0, 1.56, 0);
    head.rotation.z = 0.32; // eerie tilted head
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
    skull.position.y = 0.1;
    head.add(skull);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.14), new THREE.MeshStandardMaterial({ color: 0x9aa09a, roughness: 0.9 }));
    cap.position.set(0, 0.24, 0.02);
    head.add(cap);
    const eyeBand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), eyeRedMat);
    eyeBand.position.set(0, 0.11, -0.13);
    head.add(eyeBand);
    eyes.push(eyeBand);

    armL.position.set(-0.24, 1.44, 0);
    armR.position.set(0.24, 1.44, 0);
    body.add(armL, armR);
    [armL, armR].forEach((arm, idx) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.58, 8), skinMat);
      l.position.y = -0.28;
      arm.add(l);
      if (idx === 1) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.05), bladeMat);
        blade.position.set(0, -0.58, -0.16);
        blade.rotation.x = Math.PI / 2;
        arm.add(blade);
      }
    });

    legL.position.set(-0.1, 0.5, 0);
    legR.position.set(0.1, 0.5, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.5, 8), skinMat);
      l.position.y = -0.25;
      leg.add(l);
    });
  } else if (type === 'faceless_patient') {
    addShadowDisc(root, 0.52, shadowMat);
    const gownMat = new THREE.MeshStandardMaterial({ color: 0x5c6870, roughness: 0.94, metalness: 0.02 });
    const paleMat = new THREE.MeshStandardMaterial({ color: 0xadb1aa, roughness: 0.78, metalness: 0.04 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.72, 10), gownMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    body.add(torso);

    head.position.set(0, 1.54, 0);
    body.add(head);
    // Completely smooth featureless elongated head
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), paleMat);
    skull.scale.set(0.88, 1.18, 0.92);
    skull.position.y = 0.1;
    head.add(skull);

    // Subtle sunken dark eye dimple
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 0.02), new THREE.MeshBasicMaterial({ color: 0x1a0909 }));
    seam.position.set(0, 0.08, -0.14);
    head.add(seam);

    armL.position.set(-0.23, 1.4, 0);
    armR.position.set(0.23, 1.4, 0);
    body.add(armL, armR);
    [armL, armR].forEach((arm) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.72, 8), paleMat);
      l.position.y = -0.36;
      arm.add(l);
    });

    legL.position.set(-0.1, 0.78, 0);
    legR.position.set(0.1, 0.78, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.78, 8), paleMat);
      l.position.y = -0.39;
      leg.add(l);
    });
  } else if (type === 'crawling_creature') {
    addShadowDisc(root, 0.65, shadowMat);
    const fleshMat = new THREE.MeshStandardMaterial({ color: 0x453b3b, roughness: 0.72, metalness: 0.08 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x7c726c, roughness: 0.52, metalness: 0.18 });

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.88), fleshMat);
    spine.position.y = 0.42;
    spine.castShadow = true;
    body.add(spine);

    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 12, Math.PI), ribMat);
      rib.position.set(0, 0.48, -0.26 + i * 0.18);
      body.add(rib);
    }

    head.position.set(0, 0.48, -0.52);
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), fleshMat);
    head.add(skull);
    [-0.05, 0.05].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyePaleMat);
      eye.position.set(x, 0.03, -0.12);
      head.add(eye);
      eyes.push(eye);
    });

    armL.position.set(-0.26, 0.36, -0.3);
    armR.position.set(0.26, 0.36, -0.3);
    legL.position.set(-0.26, 0.36, 0.3);
    legR.position.set(0.26, 0.36, 0.3);
    body.add(armL, armR, legL, legR);
    [armL, armR, legL, legR].forEach((limb, idx) => {
      const side = idx % 2 === 0 ? -1 : 1;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.026, 0.48, 6), fleshMat);
      seg.rotation.z = side * 0.72;
      seg.position.set(side * 0.14, -0.16, 0);
      limb.add(seg);
    });
  } else if (type === 'invisible_entity') {
    addShadowDisc(root, 0.44, shadowMat);
    const shroudMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x0e7490,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.24,
    });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 10), shroudMat);
    torso.position.y = 1.05;
    body.add(torso);
    head.position.set(0, 1.66, 0);
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), shroudMat);
    head.add(skull);
    [-0.055, 0.055].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyePaleMat);
      eye.position.set(x, 0.03, -0.13);
      head.add(eye);
      eyes.push(eye);
    });
    armL.position.set(-0.26, 1.48, 0);
    armR.position.set(0.26, 1.48, 0);
    body.add(armL, armR);
    [armL, armR].forEach((arm) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.72, 7), shroudMat);
      l.position.y = -0.36;
      arm.add(l);
    });
    legL.position.set(-0.11, 0.56, 0);
    legR.position.set(0.11, 0.56, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.035, 0.56, 7), shroudMat);
      l.position.y = -0.28;
      leg.add(l);
    });
  } else if (type === 'mutated_experiment') {
    addShadowDisc(root, 0.92, shadowMat);
    const fleshMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.72, metalness: 0.14 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.42, metalness: 0.8 });
    const bioGlowMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.98, 0.58), fleshMat);
    chest.position.y = 1.45;
    chest.castShadow = true;
    body.add(chest);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.64), armorMat);
    plate.position.set(0, 1.56, 0);
    body.add(plate);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 10), bioGlowMat);
    tank.position.set(0, 1.65, 0.34);
    body.add(tank);

    head.position.set(0, 2.02, -0.08);
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), fleshMat);
    head.add(skull);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), bioGlowMat);
    visor.position.set(0, 0.04, -0.17);
    head.add(visor);
    eyes.push(visor);

    armL.position.set(-0.62, 1.78, 0);
    armR.position.set(0.62, 1.78, 0);
    body.add(armL, armR);
    [armL, armR].forEach((arm, idx) => {
      const bulk = new THREE.Mesh(new THREE.CylinderGeometry(idx === 1 ? 0.16 : 0.11, idx === 1 ? 0.18 : 0.09, 0.92, 8), fleshMat);
      bulk.position.y = -0.45;
      arm.add(bulk);
    });
    legL.position.set(-0.24, 0.95, 0);
    legR.position.set(0.24, 0.95, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.95, 8), armorMat);
      l.position.y = -0.47;
      leg.add(l);
    });
  } else if (type === 'ancient_demon') {
    addShadowDisc(root, 1.35, shadowMat);
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x1a0c0e, roughness: 0.45, metalness: 0.65 });
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.52, metalness: 0.35 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.38, 1.65, 8), obsMat);
    torso.position.y = 2.05;
    torso.castShadow = true;
    body.add(torso);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), emberMat);
    core.position.set(0, 2.05, -0.46);
    body.add(core);

    // Swept demonic horns
    [-0.28, 0.28].forEach((x) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.88, 6), hornMat);
      horn.position.set(x, 3.22, 0.04);
      horn.rotation.z = x < 0 ? 0.42 : -0.42;
      body.add(horn);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.08), obsMat);
      wing.position.set(x * 2.8, 2.48, 0.42);
      wing.rotation.z = x < 0 ? 0.35 : -0.35;
      body.add(wing);
    });

    head.position.set(0, 2.95, -0.06);
    body.add(head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), obsMat);
    head.add(skull);
    [-0.1, 0.1].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), emberMat);
      eye.position.set(x, 0.05, -0.25);
      head.add(eye);
      eyes.push(eye);
    });

    armL.position.set(-0.78, 2.55, 0);
    armR.position.set(0.78, 2.55, 0);
    body.add(armL, armR);
    [armL, armR].forEach((arm) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 1.45, 7), obsMat);
      l.position.y = -0.68;
      arm.add(l);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 5), emberMat);
      claw.position.y = -1.48;
      claw.rotation.x = Math.PI;
      arm.add(claw);
    });
    legL.position.set(-0.3, 1.25, 0);
    legR.position.set(0.3, 1.25, 0);
    body.add(legL, legR);
    [legL, legR].forEach((leg) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.25, 7), obsMat);
      l.position.y = -0.62;
      leg.add(l);
    });
  } else {
    // The Watcher (tall sentinel anomaly)
    addShadowDisc(root, 0.6, shadowMat);
    const monolithMat = new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.42, metalness: 0.65 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x2e3540, roughness: 0.36, metalness: 0.78 });

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.35, 8), monolithMat);
    pillar.position.y = 1.18;
    pillar.castShadow = true;
    body.add(pillar);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 20), collarMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.02;
    body.add(ring);

    head.position.set(0, 2.35, 0);
    body.add(head);
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), monolithMat);
    crown.scale.set(0.8, 1.45, 0.8);
    crown.position.y = 0.2;
    head.add(crown);

    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.08), eyePaleMat);
    slit.position.set(0, 0.18, -0.2);
    head.add(slit);
    eyes.push(slit);
  }

  return { root, body, head, armL, armR, legL, legR, eyes };
}

export function buildWeaponMesh(
  color: number,
  accentColor: number,
  barrelLength: number,
  isMelee = false
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.78,
  });

  if (isMelee) {
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.2), bodyMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.56), accentMat);
    blade.position.set(0, 0.02, -0.36);
    g.add(hilt, blade);
    return g;
  }

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.36), bodyMat);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, barrelLength, 8), bodyMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, -0.18 - barrelLength * 0.4);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.065), bodyMat);
  grip.position.set(0, -0.09, 0.06);
  grip.rotation.x = 0.22;
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.075), accentMat);
  mag.position.set(0, -0.11, -0.08);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.22), accentMat);
  rail.position.set(0, 0.07, -0.04);
  g.add(receiver, barrel, grip, mag, rail);
  return g;
}

export function buildAirdropMesh(shadowMat: THREE.MeshBasicMaterial): THREE.Group {
  const g = new THREE.Group();
  addShadowDisc(g, 1.35, shadowMat);
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b1f24, roughness: 0.55, metalness: 0.6 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 1.45), crateMat);
  crate.position.y = 0.55;
  crate.castShadow = true;
  g.add(crate);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.5), trimMat);
  band.position.y = 0.6;
  g.add(band);
  // Tall glowing flare beam skyward so players spot contested airdrops across the 160m map
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.42, 42, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  beam.position.y = 22;
  g.add(beam);
  const light = new THREE.PointLight(0xf59e0b, 18, 26, 1.4);
  light.position.y = 2.6;
  g.add(light);
  return g;
}

export function buildDiamondMesh(shadowMat: THREE.MeshBasicMaterial): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 0.46, shadowMat);

  const outerMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    emissive: 0x62b6ff,
    emissiveIntensity: 0.75,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92,
  });

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), outerMat);
  gem.scale.set(0.9, 1.35, 0.9);
  gem.position.y = 1.15;
  group.add(gem);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.015, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.7 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.15;
  group.add(halo);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.56, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.48, metalness: 0.75 })
  );
  pedestal.position.y = 0.28;
  group.add(pedestal);

  const light = new THREE.PointLight(0x88ccff, 4.5, 9, 2);
  light.position.y = 1.3;
  group.add(light);

  return group;
}

export function buildGhostCoreMesh(shadowMat: THREE.MeshBasicMaterial): THREE.Group {
  const group = new THREE.Group();
  addShadowDisc(group, 0.34, shadowMat);

  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({
      color: 0x45c4d6,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.4,
    })
  );
  orb.position.y = 0.92;
  group.add(orb);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.014, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
  );
  ring.position.y = 0.92;
  group.add(ring);

  return group;
}

export function buildLootMesh(kind: string, shadowMat: THREE.MeshBasicMaterial): THREE.Group {
  const g = new THREE.Group();
  addShadowDisc(g, 0.28, shadowMat);

  if (kind === 'medkit') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.45, metalness: 0.1 })
    );
    box.position.y = 0.1;
    g.add(box);
    const cross1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xc23030, emissive: 0x661111, roughness: 0.4 })
    );
    cross1.position.y = 0.195;
    const cross2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.02, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xc23030, emissive: 0x661111, roughness: 0.4 })
    );
    cross2.position.y = 0.195;
    g.add(cross1, cross2);
  } else if (kind === 'battery') {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.35, metalness: 0.8 })
    );
    cyl.position.y = 0.14;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.084, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0xd69e2e, emissive: 0x8c620a, roughness: 0.3 })
    );
    band.position.y = 0.18;
    g.add(cyl, band);
  } else if (kind === 'ghost_salt') {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.26, 10),
      new THREE.MeshStandardMaterial({ color: 0xd7e3ea, emissive: 0x3b6e7f, emissiveIntensity: 0.5, roughness: 0.25 })
    );
    jar.position.y = 0.14;
    g.add(jar);
  } else if (kind === 'ward_key' || kind === 'lab_key') {
    const color = kind === 'ward_key' ? 0xcfa44e : 0x2aa8a0;
    const card = new THREE.Mesh(
      kind === 'ward_key' ? new THREE.TorusGeometry(0.11, 0.025, 8, 16) : new THREE.BoxGeometry(0.24, 0.02, 0.16),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7, roughness: 0.22, metalness: 0.88 })
    );
    card.position.y = 0.6;
    g.add(card);
    if (kind === 'ward_key') {
      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.22, 0.025),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, metalness: 0.88, roughness: 0.22 })
      );
      shaft.position.set(0, 0.42, 0);
      g.add(shaft);
    }
  } else {
    // Evidence file / surgical log / cursed charm
    const color = kind === 'cursed_charm' ? 0x9333ea : 0xc6b48a;
    const mesh = new THREE.Mesh(
      kind === 'cursed_charm' ? new THREE.OctahedronGeometry(0.14, 0) : new THREE.BoxGeometry(0.28, 0.04, 0.36),
      new THREE.MeshStandardMaterial({ color, emissive: kind === 'cursed_charm' ? 0x6b21a8 : 0x3a301e, emissiveIntensity: 0.6, roughness: 0.6 })
    );
    mesh.position.y = kind === 'cursed_charm' ? 0.65 : 0.06;
    g.add(mesh);
  }

  return g;
}
