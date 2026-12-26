import * as THREE from 'three';
import type { CharacterDef, CharacterOutfit } from './types';

/**
 * Drop-in External GLB/GLTF Character Asset Registry.
 * No external .glb files are bundled or falsely claimed as downloaded.
 * Future licensed rigged human GLB assets can be registered here seamlessly.
 */
const externalCharacterRegistry = new Map<string, THREE.Object3D>();

export function registerExternalCharacterGLB(characterId: string, sceneRoot: THREE.Object3D): void {
  externalCharacterRegistry.set(characterId, sceneRoot);
}

export interface HumanoidRig {
  root: THREE.Group;
  hips: THREE.Group; // pelvis root (moves up/down on crouch/jump/breathe)
  spine: THREE.Group; // lower back -> chest
  chest: THREE.Group; // ribcage / shoulders
  neck: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  handL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  handR: THREE.Group;
  weaponSocket: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  ankleL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;
  jacketMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  outfitMeshes: {
    helmet: THREE.Object3D;
    boonie: THREE.Object3D;
    gasMask: THREE.Object3D;
    bandana: THREE.Object3D;
    backpackField: THREE.Object3D;
    backpackAssault: THREE.Object3D;
    backpackMedic: THREE.Object3D;
    vestOverlay: THREE.Object3D;
    hoodOverlay: THREE.Object3D;
  };
  evolutionParts: {
    tier1: THREE.Object3D[];
    tier2: THREE.Object3D[];
    tier3: THREE.Object3D[];
  };
  animState: HumanoidAnimState;
}

export interface HumanoidAnimState {
  phase: number;
  blendMove: number;
  blendSprint: number;
  blendCrouch: number;
  blendAim: number;
  blendSwim: number;
  blendHeal: number;
  blendDead: number;
  recoilImpulse: number;
  reloadTimer: number;
  switchTimer: number;
  hitFlash: number;
  landSquash: number;
}

export const DEFAULT_OUTFIT: CharacterOutfit = {
  jacket: 'tactical_coat',
  headgear: 'none',
  backpack: 'field_pack',
  dyeColor: '#2d3b46',
};

/** Helper: sculpted organic tapered limb via LatheGeometry (never rectangular blocks!) */
function makeLimbLathe(profile: Array<[number, number]>, segs = 12): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.004, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomically proportioned, articulated humanoid survivor rig.
 * Ground pivot at bottom-center (y = 0). Forward direction is -Z. Total height ~1.76m.
 */
export function buildHumanoidRig(
  charDef: CharacterDef,
  shadowMat: THREE.MeshBasicMaterial,
  outfit: CharacterOutfit = DEFAULT_OUTFIT
): HumanoidRig {
  const root = new THREE.Group();

  // Soft radial contact shadow under boots
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.renderOrder = 1;
  root.add(shadow);

  // Materials with realistic roughness/metalness contrast
  const skinMat = new THREE.MeshStandardMaterial({
    color: charDef.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: outfit.dyeColor ? new THREE.Color(outfit.dyeColor) : charDef.coatColor,
    roughness: 0.84,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.88,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: charDef.accentColor,
    roughness: 0.45,
    metalness: 0.35,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: 0x353b42,
    roughness: 0.42,
    metalness: 0.72,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x241d19,
    roughness: 0.56,
    metalness: 0.14,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: charDef.id === 'mara' ? 0x1f1614 : charDef.id === 'kael' ? 0x121417 : 0x221b18,
    roughness: 0.82,
    metalness: 0.06,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xeaf0f4 });
  const irisMat = new THREE.MeshBasicMaterial({ color: charDef.id === 'dante' ? 0x3a2a1e : 0x1d1814 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x7a4e48, roughness: 0.65 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xa48044, roughness: 0.28, metalness: 0.88 });
  const wardGlowMat = new THREE.MeshStandardMaterial({
    color: 0x2c8c99,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.6,
    roughness: 0.22,
  });

  // === PELVIS / HIPS (y = 0.92m) ===
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const pelvisGeo = makeLimbLathe([
    [0.09, -0.1],
    [0.16, -0.05],
    [0.17, 0.04],
    [0.15, 0.1],
  ], 14);
  pelvisGeo.scale(1.12, 1.0, 0.78);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Tactical belt + buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.05, 16), leatherMat);
  belt.scale.set(1.06, 1, 0.78);
  belt.position.y = 0.07;
  hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.03), brassMat);
  buckle.position.set(0, 0.07, -0.145);
  hips.add(buckle);

  // === SPINE & CHEST ===
  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  const abdomenGeo = makeLimbLathe([
    [0.14, 0],
    [0.135, 0.11],
    [0.16, 0.22],
  ], 14);
  abdomenGeo.scale(1.1, 1.0, 0.76);
  const abdomen = new THREE.Mesh(abdomenGeo, jacketMat);
  abdomen.castShadow = true;
  spine.add(abdomen);

  const chest = new THREE.Group();
  chest.position.y = 0.22;
  spine.add(chest);

  const torsoGeo = makeLimbLathe([
    [0.16, -0.02],
    [0.2, 0.12],
    [0.215, 0.22],
    [0.17, 0.28],
    [0.07, 0.3],
  ], 16);
  torsoGeo.scale(1.12, 1.0, 0.74);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.castShadow = true;
  chest.add(torso);

  // Sculpted trapezius / collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 8, 16), jacketMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.295, 0);
  chest.add(collar);

  // Zipper / seam & chest utility straps
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.44, 0.02), gearMat);
  zipLine.position.set(0, 0.05, -0.156);
  chest.add(zipLine);
  [-0.1, 0.1].forEach((x) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.31, 0.03), leatherMat);
    strap.position.set(x, 0.13, -0.148);
    strap.rotation.z = x * 0.6;
    chest.add(strap);
  });

  // Tactical Vest Overlay (outfit variant)
  const vestOverlay = new THREE.Group();
  const vestPlateF = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 0.045), gearMat);
  vestPlateF.position.set(0, 0.13, -0.155);
  const vestPlateB = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 0.04), gearMat);
  vestPlateB.position.set(0, 0.13, 0.145);
  // MOLLE webbing bars across chest plate
  for (let row = 0; row < 3; row++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.016), leatherMat);
    bar.position.set(0, 0.09 + row * 0.048, -0.18);
    vestOverlay.add(bar);
  }
  const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.032), gearMat);
  radioBox.position.set(-0.115, 0.17, -0.165);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.14, 6), gearMat);
  radioAnt.position.set(-0.115, 0.27, -0.165);
  const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.04), leatherMat);
  pouchL.position.set(-0.08, 0.04, -0.185);
  const pouchR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.04), leatherMat);
  pouchR.position.set(0.08, 0.04, -0.185);
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.015), accentMat);
  patch.position.set(0.08, 0.2, -0.18);
  const buckleL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.02), brassMat);
  buckleL.position.set(-0.1, 0.265, -0.12);
  const buckleR = buckleL.clone();
  buckleR.position.x = 0.1;
  vestOverlay.add(vestPlateF, vestPlateB, radioBox, radioAnt, pouchL, pouchR, patch, buckleL, buckleR);
  chest.add(vestOverlay);

  // Hood Overlay (for urban hoodie outfit)
  const hoodOverlay = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    jacketMat
  );
  hoodOverlay.position.set(0, 0.36, 0.04);
  hoodOverlay.rotation.x = 0.45;
  chest.add(hoodOverlay);

  // Backpacks (3 distinct styles)
  const backpackField = new THREE.Group();
  const packShell = new THREE.Mesh(makeLimbLathe([[0.12, 0], [0.16, 0.05], [0.15, 0.32], [0.1, 0.38]], 10), new THREE.MeshStandardMaterial({ color: 0x3a4035, roughness: 0.9 }));
  packShell.scale.set(1.0, 1.0, 0.55);
  packShell.position.set(0, -0.02, 0.2);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.3, 10), leatherMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.36, 0.2);
  backpackField.add(packShell, bedroll);
  chest.add(backpackField);

  const backpackAssault = new THREE.Group();
  const apack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.14), gearMat);
  apack.position.set(0, 0.13, 0.21);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.42, 6), gearMat);
  antenna.position.set(0.1, 0.44, 0.22);
  const aTrim = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.04, 0.15), accentMat);
  aTrim.position.set(0, 0.22, 0.21);
  backpackAssault.add(apack, antenna, aTrim);
  chest.add(backpackAssault);

  const backpackMedic = new THREE.Group();
  const mpack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.3, 0.13), new THREE.MeshStandardMaterial({ color: 0xc8cdc9, roughness: 0.65 }));
  mpack.position.set(0, 0.13, 0.2);
  const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.015), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 }));
  cross1.position.set(0, 0.14, 0.27);
  const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.015), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 }));
  cross2.position.set(0, 0.14, 0.27);
  backpackMedic.add(mpack, cross1, cross2);
  chest.add(backpackMedic);

  // === NECK & SCULPTED ANATOMICAL HEAD ===
  const neck = new THREE.Group();
  neck.position.set(0, 0.3, 0);
  chest.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.1, 12), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.09, 0);
  neck.add(head);

  // Cranium + tapered jawline via LatheGeometry
  const headGeo = makeLimbLathe([
    [0.015, 0.0],   // chin tip
    [0.072, 0.025], // lower jaw
    [0.092, 0.075], // cheeks
    [0.105, 0.135], // temples
    [0.106, 0.185], // brow/forehead
    [0.088, 0.235], // crown
    [0.01, 0.258],  // top
  ], 18);
  headGeo.scale(0.95, 1.0, 1.08);
  const skull = new THREE.Mesh(headGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Sculpted Ears
  [-0.096, 0.096].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
    ear.scale.set(0.42, 1.15, 0.72);
    ear.position.set(x, 0.118, 0.005);
    head.add(ear);
  });

  // Nose bridge & tip (front is -Z!)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 6), skinMat);
  nose.rotation.x = -Math.PI * 0.42;
  nose.position.set(0, 0.105, -0.112);
  head.add(nose);

  // Eyes (whites + irises) + eyebrows
  [-0.036, 0.036].forEach((x) => {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), eyeWhiteMat);
    eyeW.scale.set(1.1, 0.72, 0.65);
    eyeW.position.set(x, 0.135, -0.098);
    head.add(eyeW);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), irisMat);
    iris.position.set(x, 0.135, -0.107);
    head.add(iris);
    // Tiny specular catchlight so eyes look alive under key light
    const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 6), eyeWhiteMat);
    gleam.position.set(x + 0.003, 0.138, -0.114);
    head.add(gleam);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.013), hairMat);
    brow.position.set(x, 0.156, -0.101);
    brow.rotation.z = x < 0 ? 0.1 : -0.1;
    head.add(brow);
  });

  // Mouth / lips
  const lips = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.014), lipMat);
  lips.position.set(0, 0.058, -0.092);
  head.add(lips);

  // Layered realistic hair cap
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.114, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairTop.scale.set(0.95, 1.0, 1.1);
  hairTop.position.set(0, 0.145, 0.012);
  hairTop.rotation.x = 0.25;
  head.add(hairTop);

  // Headgear / Mask variants
  const helmet = new THREE.Group();
  const hShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({ color: 0x2e362f, roughness: 0.48, metalness: 0.35 })
  );
  hShell.scale.set(0.98, 0.94, 1.12);
  hShell.position.set(0, 0.152, 0.01);
  const hBand = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 6, 18), gearMat);
  hBand.rotation.x = Math.PI / 2;
  hBand.position.set(0, 0.152, 0.01);
  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.03), gearMat);
  nvgMount.position.set(0, 0.195, -0.118);
  const nvgArm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.048), gearMat);
  nvgArm.position.set(0, 0.215, -0.145);
  [-0.022, 0.022].forEach((nx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.028, 10), wardGlowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(nx, 0.215, -0.165);
    helmet.add(lens);
  });
  // Tactical comms earcups & boom mic
  [-0.118, 0.118].forEach((ex) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.022, 10), gearMat);
    cup.rotation.z = Math.PI / 2;
    cup.position.set(ex, 0.122, 0.006);
    helmet.add(cup);
  });
  const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 6), gearMat);
  micBoom.rotation.x = Math.PI / 2;
  micBoom.rotation.z = 0.25;
  micBoom.position.set(-0.095, 0.085, -0.055);
  helmet.add(hShell, hBand, nvgMount, nvgArm, micBoom);
  head.add(helmet);

  const boonie = new THREE.Group();
  const bCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.112, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0x454a36, roughness: 0.92 }));
  bCrown.position.set(0, 0.22, 0.005);
  const bBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.016, 18), new THREE.MeshStandardMaterial({ color: 0x3b402f, roughness: 0.95 }));
  bBrim.position.set(0, 0.185, 0.005);
  boonie.add(bCrown, bBrim);
  head.add(boonie);

  const gasMask = new THREE.Group();
  const gmFace = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.1, 0.065), gearMat);
  gmFace.position.set(0, 0.072, -0.092);
  [-0.04, 0.04].forEach((x) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), wardGlowMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(x, 0.132, -0.112);
    gasMask.add(lens);
  });
  const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.065, 10), new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.4, metalness: 0.7 }));
  filter.rotation.x = Math.PI / 2;
  filter.position.set(0, 0.055, -0.14);
  gasMask.add(gmFace, filter);
  head.add(gasMask);

  const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.072, 0.11), accentMat);
  bandana.position.set(0, 0.058, -0.065);
  head.add(bandana);

  // === ARTICULATED ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Gloved Hand) ===
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.235, 0);
    chest.add(shoulder);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), jacketMat);
    shoulder.add(deltoid);

    // Sculpted tactical shoulder pauldron guard
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 12, 8, 0, Math.PI, 0, Math.PI * 0.52),
      gearMat
    );
    pauldron.rotation.z = side * -0.45;
    pauldron.position.set(side * 0.012, 0.018, 0);
    shoulder.add(pauldron);

    const upperArmGeo = makeLimbLathe([[0.05, -0.28], [0.06, -0.12], [0.064, 0]], 12);
    const upperArm = new THREE.Mesh(upperArmGeo, jacketMat);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), gearMat);
    elbow.add(elbowJoint);

    const foreGeo = makeLimbLathe([[0.038, -0.25], [0.048, -0.12], [0.05, 0]], 12);
    const forearm = new THREE.Mesh(foreGeo, jacketMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Forearm tactical bracer plate
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.11, 10), gearMat);
    bracer.position.set(0, -0.13, 0);
    elbow.add(bracer);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 10), leatherMat);
    cuff.position.y = -0.24;
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.position.set(0, -0.265, 0);
    elbow.add(hand);

    // Sculpted palm + armored knuckle bar + thumb + finger block in tactical glove
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.072, 0.032), leatherMat);
    palm.position.y = -0.032;
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.018, 0.022), brassMat);
    knuckle.position.set(0, -0.058, 0.012);
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.026), leatherMat);
    fingers.position.set(0, -0.082, -0.008);
    fingers.rotation.x = 0.28;
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.022), leatherMat);
    thumb.position.set(-side * 0.038, -0.04, -0.014);
    thumb.rotation.z = side * 0.35;
    hand.add(palm, knuckle, fingers, thumb);

    return { shoulder, elbow, hand };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.06, -0.04);
  rightArm.hand.add(weaponSocket);

  // === ARTICULATED LEGS (Hip -> Thigh -> Knee -> Shin/Calf -> Ankle -> Combat Boot) ===
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.06, 0);
    hips.add(hip);

    const thighGeo = makeLimbLathe([[0.062, -0.4], [0.085, -0.2], [0.095, 0]], 12);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.095, 0.045), gearMat);
    kneePad.position.set(0, 0, -0.06);
    knee.add(kneePad);

    const calfGeo = makeLimbLathe([[0.048, -0.39], [0.068, -0.18], [0.064, 0]], 12);
    const calf = new THREE.Mesh(calfGeo, pantsMat);
    calf.castShadow = true;
    knee.add(calf);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.39, 0);
    knee.add(ankle);

    // Sculpted combat boot with sole, heel, and toe cap
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.085, 10), leatherMat);
    bootShaft.position.set(0, 0.02, 0);
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.072, 0.21), leatherMat);
    bootUpper.position.set(0, -0.032, -0.045);
    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), leatherMat);
    bootToe.scale.set(1.0, 0.7, 1.15);
    bootToe.position.set(0, -0.038, -0.135);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.024, 0.23), gearMat);
    bootSole.position.set(0, -0.068, -0.05);
    ankle.add(bootShaft, bootUpper, bootToe, bootSole);

    return { hip, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Evolution Upgrade Attachments (preserved for Ghost Core progression!)
  const tier1: THREE.Object3D[] = [];
  const tier2: THREE.Object3D[] = [];
  const tier3: THREE.Object3D[] = [];

  const beltPouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.075, 0.05), brassMat);
  beltPouch.position.set(-0.18, 0.06, -0.04);
  hips.add(beltPouch);
  tier1.push(beltPouch);

  [-0.235, 0.235].forEach((x) => {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.16), brassMat);
    pad.position.set(x, 0.26, 0);
    chest.add(pad);
    tier2.push(pad);
  });

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 8, 28), wardGlowMat);
  halo.rotation.x = Math.PI / 2 - 0.32;
  halo.position.set(0, 0.32, 0.09);
  head.add(halo);
  tier3.push(halo);

  const rig: HumanoidRig = {
    root,
    hips,
    spine,
    chest,
    neck,
    head,
    shoulderL: leftArm.shoulder,
    elbowL: leftArm.elbow,
    handL: leftArm.hand,
    shoulderR: rightArm.shoulder,
    elbowR: rightArm.elbow,
    handR: rightArm.hand,
    weaponSocket,
    hipL: leftLeg.hip,
    kneeL: leftLeg.knee,
    ankleL: leftLeg.ankle,
    hipR: rightLeg.hip,
    kneeR: rightLeg.knee,
    ankleR: rightLeg.ankle,
    jacketMat,
    pantsMat,
    accentMat,
    skinMat,
    outfitMeshes: {
      helmet,
      boonie,
      gasMask,
      bandana,
      backpackField,
      backpackAssault,
      backpackMedic,
      vestOverlay,
      hoodOverlay,
    },
    evolutionParts: { tier1, tier2, tier3 },
    animState: {
      phase: 0,
      blendMove: 0,
      blendSprint: 0,
      blendCrouch: 0,
      blendAim: 0,
      blendSwim: 0,
      blendHeal: 0,
      blendDead: 0,
      recoilImpulse: 0,
      reloadTimer: 0,
      switchTimer: 0,
      hitFlash: 0,
      landSquash: 0,
    },
  };

  applyCharacterOutfit(rig, charDef, outfit);
  return rig;
}

export function applyCharacterOutfit(
  rig: HumanoidRig,
  charDef: CharacterDef,
  outfit: CharacterOutfit
): void {
  rig.skinMat.color.setHex(charDef.skinColor);
  rig.accentMat.color.setHex(charDef.accentColor);
  rig.jacketMat.color.set(outfit.dyeColor || `#${charDef.coatColor.toString(16).padStart(6, '0')}`);

  const om = rig.outfitMeshes;
  om.vestOverlay.visible = outfit.jacket === 'ranger_vest' || outfit.jacket === 'tactical_coat';
  om.hoodOverlay.visible = outfit.jacket === 'urban_hoodie';

  om.helmet.visible = outfit.headgear === 'combat_helmet';
  om.boonie.visible = outfit.headgear === 'boonie_hat';
  om.gasMask.visible = outfit.headgear === 'gas_mask';
  om.bandana.visible = outfit.headgear === 'bandana_mask';

  om.backpackField.visible = outfit.backpack === 'field_pack';
  om.backpackAssault.visible = outfit.backpack === 'assault_rig';
  om.backpackMedic.visible = outfit.backpack === 'medic_bag';
}

export function applyHumanoidEvolution(rig: HumanoidRig, tier: number): void {
  rig.evolutionParts.tier1.forEach((o) => (o.visible = tier >= 1));
  rig.evolutionParts.tier2.forEach((o) => (o.visible = tier >= 2));
  rig.evolutionParts.tier3.forEach((o) => (o.visible = tier >= 3));
}

export interface AnimateHumanoidInput {
  dt: number;
  elapsed: number;
  speed: number;
  sprinting: boolean;
  crouching: boolean;
  grounded: boolean;
  aiming: boolean;
  swimming: boolean;
  reloading: boolean;
  healing: boolean;
  dead: boolean;
  pitch: number;
}

/**
 * Smoothly blended skeletal animation update (Idle, Walk, Run, Sprint, Crouch,
 * Jump, Landing squash, Aim/ADS, Shoot recoil, Reload, Switch, Heal/Revive, Swim, Death).
 */
export function updateHumanoidAnimation(rig: HumanoidRig, input: AnimateHumanoidInput): void {
  const s = rig.animState;
  const k = Math.min(1, input.dt * 10);

  const moveTarget = Math.min(1, input.speed / 5.2);
  s.blendMove = THREE.MathUtils.lerp(s.blendMove, input.swimming ? 0 : moveTarget, k);
  s.blendSprint = THREE.MathUtils.lerp(s.blendSprint, input.sprinting && input.speed > 2 ? 1 : 0, k);
  s.blendCrouch = THREE.MathUtils.lerp(s.blendCrouch, input.crouching ? 1 : 0, k);
  s.blendAim = THREE.MathUtils.lerp(s.blendAim, input.aiming ? 1 : 0, Math.min(1, input.dt * 14));
  s.blendSwim = THREE.MathUtils.lerp(s.blendSwim, input.swimming ? 1 : 0, k);
  s.blendHeal = THREE.MathUtils.lerp(s.blendHeal, input.healing ? 1 : 0, k);
  s.blendDead = THREE.MathUtils.lerp(s.blendDead, input.dead ? 1 : 0, Math.min(1, input.dt * 7));

  if (s.recoilImpulse > 0) s.recoilImpulse = Math.max(0, s.recoilImpulse - input.dt * 6.5);
  if (s.landSquash > 0) s.landSquash = Math.max(0, s.landSquash - input.dt * 5.0);
  if (s.switchTimer > 0) s.switchTimer = Math.max(0, s.switchTimer - input.dt);

  if (s.blendDead > 0.02) {
    // Full collapse animation
    rig.hips.position.y = THREE.MathUtils.lerp(0.92, 0.16, s.blendDead);
    rig.hips.rotation.x = THREE.MathUtils.lerp(0, -Math.PI * 0.48, s.blendDead);
    rig.shoulderL.rotation.set(0.3, 0, -0.8 * s.blendDead);
    rig.shoulderR.rotation.set(0.2, 0, 0.9 * s.blendDead);
    return;
  }

  const strideRate = input.sprinting ? 12.2 : 8.4;
  s.phase += input.dt * (input.swimming ? 5.2 : 0.8 + s.blendMove * strideRate);

  const breathe = Math.sin(input.elapsed * 2.1) * 0.014;
  const strideSin = Math.sin(s.phase);
  const strideCos = Math.cos(s.phase);

  // Pelvis height & bounce
  const crouchDrop = s.blendCrouch * 0.28 + s.blendHeal * 0.18;
  const walkBob = Math.abs(strideSin) * 0.048 * s.blendMove;
  const airDrop = !input.grounded && !input.swimming ? 0.06 : 0;
  rig.hips.position.y = 0.92 - crouchDrop - s.landSquash * 0.14 + walkBob + breathe * 0.6 + airDrop;
  rig.hips.rotation.x = s.blendSwim * 0.85;
  rig.hips.rotation.y = strideSin * 0.06 * s.blendMove;

  // Spine lean forward when sprinting / crouching / aiming
  rig.spine.rotation.x = -0.02 + s.blendSprint * 0.22 + s.blendCrouch * 0.26 + s.blendHeal * 0.35 + s.recoilImpulse * 0.18;
  rig.chest.rotation.y = -strideSin * 0.08 * s.blendMove * (1 - s.blendAim * 0.7);
  rig.chest.scale.set(1 + breathe * 0.8, 1 + breathe * 0.4, 1 + breathe * 1.1);

  // Head tracking & subtle idle glance
  rig.head.rotation.x = THREE.MathUtils.clamp(-input.pitch * 0.45, -0.45, 0.45) - s.blendSwim * 0.6;
  rig.head.rotation.y = (1 - s.blendMove) * Math.sin(input.elapsed * 0.65) * 0.16;

  // Legs (articulated hip -> knee -> ankle)
  const legSwing = 0.56 * s.blendMove * (1 + s.blendSprint * 0.32);
  if (s.blendSwim > 0.3) {
    const kick = Math.sin(s.phase * 1.8) * 0.5;
    rig.hipL.rotation.x = kick;
    rig.hipR.rotation.x = -kick;
    rig.kneeL.rotation.x = Math.max(0, -kick * 0.6);
    rig.kneeR.rotation.x = Math.max(0, kick * 0.6);
  } else if (!input.grounded) {
    rig.hipL.rotation.x = 0.45;
    rig.hipR.rotation.x = -0.25;
    rig.kneeL.rotation.x = -0.65;
    rig.kneeR.rotation.x = -0.45;
  } else {
    rig.hipL.rotation.x = strideSin * legSwing + s.blendCrouch * 0.58 + s.blendHeal * 0.42;
    rig.hipR.rotation.x = -strideSin * legSwing + s.blendCrouch * 0.42 + s.blendHeal * 0.68;
    rig.kneeL.rotation.x = -(Math.max(0, strideCos) * 0.72 * s.blendMove + s.blendCrouch * 0.9 + s.blendHeal * 0.6);
    rig.kneeR.rotation.x = -(Math.max(0, -strideCos) * 0.72 * s.blendMove + s.blendCrouch * 0.8 + s.blendHeal * 0.9);
    rig.ankleL.rotation.x = -(rig.hipL.rotation.x + rig.kneeL.rotation.x) * 0.3;
    rig.ankleR.rotation.x = -(rig.hipR.rotation.x + rig.kneeR.rotation.x) * 0.3;
  }

  // Arms holding weapon naturally forward (two-handed grip during aim/combat!)
  const reloadDip = input.reloading ? 0.48 : 0;
  const switchDip = s.switchTimer > 0 ? 0.55 : 0;

  if (s.blendSwim > 0.3) {
    const stroke = Math.sin(s.phase) * 0.9;
    rig.shoulderL.rotation.set(0.6 + stroke, 0, -0.35);
    rig.shoulderR.rotation.set(0.6 - stroke, 0, 0.35);
    rig.elbowL.rotation.x = 0.45;
    rig.elbowR.rotation.x = 0.45;
  } else {
    // Right arm carries weapon & aims along forward -Z
    const aimRaise = 1.05 + s.blendAim * 0.42 - s.recoilImpulse * 0.32 - reloadDip - switchDip;
    rig.shoulderR.rotation.set(aimRaise + input.pitch * 0.45, -0.08 * s.blendAim, 0.08);
    rig.elbowR.rotation.set(0.45 - s.blendAim * 0.16, 0, 0);

    // Left arm supports handguard / drops to mag on reload
    rig.shoulderL.rotation.set(
      input.reloading
        ? 0.92 + Math.sin(input.elapsed * 10) * 0.08
        : 0.98 + s.blendAim * 0.4 + s.blendMove * strideSin * 0.06 - switchDip,
      0.42 + s.blendAim * 0.12,
      -0.12
    );
    rig.elbowL.rotation.set(input.reloading ? 0.95 : 0.72, 0, 0);
  }
}
