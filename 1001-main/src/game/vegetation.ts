import * as THREE from 'three';
import { getBangladeshTerrainHeight, getBiomeAt, getBridgeDeckHeightAt, noise2D } from './bangladeshGeo';
import type { GraphicsQuality } from './types';

export interface VegetationSystem {
  group: THREE.Group;
  updateWind: (elapsed: number) => void;
  colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; blocksSight: boolean; height: number }>;
  totalInstances: number;
  dispose: () => void;
}

/**
 * Adds subtle vertex wind sway to a MeshStandardMaterial via onBeforeCompile
 * so PBR lighting, shadows, and fog stay 100% intact.
 */
function attachWindSway(
  mat: THREE.MeshStandardMaterial,
  uniformsRef: Array<{ value: number }>,
  amp = 0.22
): void {
  const uTime = { value: 0 };
  uniformsRef.push(uTime);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float instSeed = instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.23;
      #else
        float instSeed = 0.0;
      #endif
      float swayMask = clamp((transformed.y - 0.5) * 0.18, 0.0, 1.0);
      transformed.x += sin(uWindTime * 1.45 + instSeed + transformed.y * 0.4) * ${amp.toFixed(3)} * swayMask;
      transformed.z += cos(uWindTime * 1.15 + instSeed * 1.3) * ${(amp * 0.65).toFixed(3)} * swayMask;`
    );
  };
}

/**
 * Generates varied, realistic tropical Bangladesh vegetation using InstancedMesh:
 * 1. Coconut palms (curved trunks + arched fronds)
 * 2. Tal/Sugar palms (tall straight trunks + fan crowns)
 * 3. Banyan/Rain trees (wide buttressed trunks + layered spreading canopy)
 * 4. Mango/Jackfruit trees (stout trunks + rounded irregular crowns)
 * 5. Bamboo clumps (multi-stalk jointed culms)
 * 6. Banana plants (broad drooping paddle leaves)
 * 7. Paddy rice crop tufts (agricultural green plains)
 * 8. Tropical bushes & undergrowth
 */
export function buildBangladeshVegetation(
  quality: GraphicsQuality,
  avoidCenters: Array<{ x: number; z: number; r: number }>
): VegetationSystem {
  const group = new THREE.Group();
  const colliders: VegetationSystem['colliders'] = [];
  const windUniforms: Array<{ value: number }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const densityMult = quality === 'low' ? 0.42 : quality === 'medium' ? 0.72 : 1.0;

  const isAvoided = (x: number, z: number): boolean => {
    if (getBridgeDeckHeightAt(x, z) !== null) return true;
    for (const a of avoidCenters) {
      if (Math.hypot(x - a.x, z - a.z) < a.r) return true;
    }
    return false;
  };

  // Shared PBR botanical materials (varied roughness & organic tinting)
  const barkCoconut = new THREE.MeshStandardMaterial({ color: 0x5c4b3a, roughness: 0.94, metalness: 0.02 });
  const barkBanyan = new THREE.MeshStandardMaterial({ color: 0x453a2e, roughness: 0.96, metalness: 0.02 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f6132, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e4727, roughness: 0.78, metalness: 0.02 });
  const leafWarmMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.76, metalness: 0.02 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x5c7f3b, roughness: 0.62, metalness: 0.04 });
  const bananaLeafMat = new THREE.MeshStandardMaterial({ color: 0x4c8a32, roughness: 0.58, metalness: 0.03, side: THREE.DoubleSide });
  const paddyMat = new THREE.MeshStandardMaterial({ color: 0x628f34, roughness: 0.82, metalness: 0.0 });
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x294d29, roughness: 0.88, metalness: 0.0 });

  attachWindSway(frondMat, windUniforms, 0.36);
  attachWindSway(leafDarkMat, windUniforms, 0.14);
  attachWindSway(leafWarmMat, windUniforms, 0.18);
  attachWindSway(bambooMat, windUniforms, 0.32);
  attachWindSway(bananaLeafMat, windUniforms, 0.3);
  attachWindSway(paddyMat, windUniforms, 0.16);

  disposables.push(barkCoconut, barkBanyan, frondMat, leafDarkMat, leafWarmMat, bambooMat, bananaLeafMat, paddyMat, bushMat);

  // Curved coconut trunk geometry via TubeGeometry
  const coconutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.22, 2.2, 0.08),
    new THREE.Vector3(0.55, 4.6, 0.18),
    new THREE.Vector3(0.85, 6.8, 0.25),
  ]);
  const cocoTrunkGeo = new THREE.TubeGeometry(coconutCurve, 8, 0.18, 6, false);
  // Crown of arched palm fronds merged manually via simple crossed curved blades
  const cocoFrondGeo = buildPalmCrownGeometry(7, 2.8, 0.52);
  cocoFrondGeo.translate(0.85, 6.75, 0.25);

  const talTrunkGeo = new THREE.CylinderGeometry(0.14, 0.26, 8.5, 6);
  talTrunkGeo.translate(0, 4.25, 0);
  const talCrownGeo = buildPalmCrownGeometry(9, 1.9, 0.62);
  talCrownGeo.translate(0, 8.35, 0);

  const banyanTrunkGeo = new THREE.CylinderGeometry(0.55, 1.05, 4.2, 8);
  banyanTrunkGeo.translate(0, 2.1, 0);
  const banyanCanopyGeo = new THREE.DodecahedronGeometry(3.6, 1);
  banyanCanopyGeo.scale(1.35, 0.58, 1.25);
  banyanCanopyGeo.translate(0, 5.1, 0);

  const mangoTrunkGeo = new THREE.CylinderGeometry(0.28, 0.44, 2.8, 7);
  mangoTrunkGeo.translate(0, 1.4, 0);
  const mangoCanopyGeo = new THREE.IcosahedronGeometry(2.35, 1);
  mangoCanopyGeo.scale(1.12, 0.85, 1.08);
  mangoCanopyGeo.translate(0, 3.85, 0);

  const bambooStalkGeo = buildBambooClumpGeometry();
  const bananaGeo = buildBananaPlantGeometry();
  const paddyGeo = buildPaddyTuftGeometry();
  const bushGeo = new THREE.DodecahedronGeometry(0.9, 1);
  bushGeo.scale(1.25, 0.62, 1.15);
  bushGeo.translate(0, 0.38, 0);

  disposables.push(
    cocoTrunkGeo, cocoFrondGeo, talTrunkGeo, talCrownGeo,
    banyanTrunkGeo, banyanCanopyGeo, mangoTrunkGeo, mangoCanopyGeo,
    bambooStalkGeo, bananaGeo, paddyGeo, bushGeo
  );

  // Sample natural placement points across Bangladesh by biome
  const cocoPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const talPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const banyanPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const mangoPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const bambooPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const bananaPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const paddyPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  const bushPts: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];

  const targetCount = Math.floor(1450 * densityMult);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < targetCount * 2.4; i++) {
    const x = (rand() - 0.5) * 290;
    const z = (rand() - 0.5) * 340;
    const biome = getBiomeAt(x, z);
    if (biome === 'ocean' || biome === 'river' || biome === 'urban' || biome === 'industrial') continue;
    const h = getBangladeshTerrainHeight(x, z);
    if (h < 0.42) continue;
    if (isAvoided(x, z)) continue;

    // Clump naturally with noise
    const clump = noise2D(x * 0.08 + 5, z * 0.08 - 3);
    const scale = 0.8 + rand() * 0.45;
    const rot = rand() * Math.PI * 2;
    const pt = { x, y: h - 0.12, z, s: scale, r: rot };

    if (biome === 'coast') {
      if (rand() < 0.55) cocoPts.push(pt);
      else if (rand() < 0.4) talPts.push(pt);
      else bushPts.push(pt);
    } else if (biome === 'mangrove') {
      if (rand() < 0.36) mangoPts.push(pt);
      else if (rand() < 0.32) cocoPts.push(pt);
      else if (rand() < 0.48) bambooPts.push(pt);
      else bushPts.push(pt);
    } else if (biome === 'paddy') {
      if (clump > 0.35 && rand() < 0.68) paddyPts.push(pt);
      else if (rand() < 0.2) talPts.push(pt);
      else if (rand() < 0.24) mangoPts.push(pt);
      else if (rand() < 0.3) bananaPts.push(pt);
    } else if (biome === 'forest' || biome === 'hills') {
      const k = rand();
      if (k < 0.14) banyanPts.push(pt);
      else if (k < 0.44) mangoPts.push(pt);
      else if (k < 0.66) bambooPts.push(pt);
      else if (k < 0.8) bushPts.push(pt);
      else bananaPts.push(pt);
    } else {
      // rural village
      const k = rand();
      if (k < 0.16) cocoPts.push(pt);
      else if (k < 0.28) banyanPts.push(pt);
      else if (k < 0.48) mangoPts.push(pt);
      else if (k < 0.64) bananaPts.push(pt);
      else if (k < 0.78) bambooPts.push(pt);
      else bushPts.push(pt);
    }
  }

  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  const makeInst = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pts: typeof cocoPts,
    tintHexes: number[],
    addCollidersRadius = 0
  ) => {
    if (pts.length === 0) return;
    const mesh = new THREE.InstancedMesh(geo, mat, pts.length);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.r, 0);
      dummy.scale.set(p.s, p.s * (0.9 + (i % 5) * 0.05), p.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      tmpCol.setHex(tintHexes[i % tintHexes.length]);
      tmpCol.offsetHSL((i % 7 - 3) * 0.008, 0, ((i % 5) - 2) * 0.025);
      mesh.setColorAt(i, tmpCol);
      if (addCollidersRadius > 0 && i < 160) {
        const cr = addCollidersRadius * p.s;
        colliders.push({ minX: p.x - cr, maxX: p.x + cr, minZ: p.z - cr, maxZ: p.z + cr, blocksSight: false, height: 4.5 });
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    disposables.push({ dispose: () => mesh.dispose() });
  };

  makeInst(cocoTrunkGeo, barkCoconut, cocoPts, [0x9e8b76, 0x8a7560], 0.34);
  makeInst(cocoFrondGeo, frondMat, cocoPts, [0x508c46, 0x3b7338, 0x629c4c]);

  makeInst(talTrunkGeo, barkCoconut, talPts, [0x6f5e4f, 0x5c4c3f], 0.32);
  makeInst(talCrownGeo, frondMat, talPts, [0x46783d, 0x366634]);

  makeInst(banyanTrunkGeo, barkBanyan, banyanPts, [0x6e6253, 0x574c3f], 0.72);
  makeInst(banyanCanopyGeo, leafDarkMat, banyanPts, [0x2a5c32, 0x346b38, 0x224a2b]);

  makeInst(mangoTrunkGeo, barkBanyan, mangoPts, [0x705d49, 0x5c4a38], 0.38);
  makeInst(mangoCanopyGeo, leafWarmMat, mangoPts, [0x3d7033, 0x4b8238, 0x2f5e2c]);

  makeInst(bambooStalkGeo, bambooMat, bambooPts, [0x6e9c44, 0x5a8238, 0x84ab4e]);
  makeInst(bananaGeo, bananaLeafMat, bananaPts, [0x5ca138, 0x4e8e30, 0x6eb043]);
  makeInst(paddyGeo, paddyMat, paddyPts, [0x70a337, 0x84b33e, 0x5a8a2e]);
  makeInst(bushGeo, bushMat, bushPts, [0x2f592f, 0x3a6b35, 0x254a28]);

  const totalInstances =
    cocoPts.length + talPts.length + banyanPts.length + mangoPts.length +
    bambooPts.length + bananaPts.length + paddyPts.length + bushPts.length;

  return {
    group,
    colliders,
    totalInstances,
    updateWind: (elapsed: number) => {
      for (const u of windUniforms) u.value = elapsed;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

/** Multi-frond palm crown built from arched ribbon blades (no cones or spheres!) */
function buildPalmCrownGeometry(count: number, length: number, width: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  for (let i = 0; i < count; i++) {
    const yaw = (i / count) * Math.PI * 2;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const droop = 0.55 + (i % 3) * 0.28;
    const segs = 4;

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * length;
      const y = Math.sin(t * Math.PI * 0.65) * 0.55 - t * t * droop * 1.45;
      const w = width * (1 - t * 0.72) * (t === 0 ? 0.25 : 1);
      const px = cos * dist;
      const pz = sin * dist;
      const nx = -sin * w * 0.5;
      const nz = cos * w * 0.5;
      positions.push(px - nx, y, pz - nz);
      positions.push(px + nx, y, pz + nz);
      normals.push(0, 1, 0, 0, 1, 0);
    }
    for (let s = 0; s < segs; s++) {
      const a = vOffset + s * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBambooClumpGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const stalks = [
    { x: 0, z: 0, h: 5.8, tilt: 0.08, a: 0 },
    { x: 0.28, z: 0.16, h: 4.9, tilt: 0.14, a: 1.1 },
    { x: -0.25, z: 0.22, h: 5.3, tilt: 0.12, a: 2.3 },
    { x: 0.15, z: -0.28, h: 4.4, tilt: 0.18, a: 3.9 },
    { x: -0.22, z: -0.2, h: 5.1, tilt: 0.15, a: 5.0 },
  ];

  for (const st of stalks) {
    const r = 0.065;
    const sides = 5;
    const topX = st.x + Math.cos(st.a) * st.h * st.tilt;
    const topZ = st.z + Math.sin(st.a) * st.h * st.tilt;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const cx = Math.cos(ang);
      const cz = Math.sin(ang);
      positions.push(st.x + cx * r, 0, st.z + cz * r);
      positions.push(topX + cx * r * 0.55, st.h, topZ + cz * r * 0.55);
      normals.push(cx, 0.1, cz, cx, 0.1, cz);
    }
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const a = vOffset + i * 2;
      const b = vOffset + next * 2;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
    vOffset += sides * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function buildBananaPlantGeometry(): THREE.BufferGeometry {
  const geo = buildPalmCrownGeometry(5, 2.0, 0.72);
  geo.translate(0, 1.55, 0);
  // Add fleshy center stem column
  const pos = Array.from((geo.attributes.position as THREE.BufferAttribute).array);
  const norm = Array.from((geo.attributes.normal as THREE.BufferAttribute).array);
  const idx = Array.from(geo.index!.array);
  const vBase = pos.length / 3;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a), cz = Math.sin(a);
    pos.push(cx * 0.16, 0, cz * 0.16, cx * 0.11, 1.65, cz * 0.11);
    norm.push(cx, 0, cz, cx, 0, cz);
  }
  for (let i = 0; i < 6; i++) {
    const n = (i + 1) % 6;
    const a = vBase + i * 2;
    const b = vBase + n * 2;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setIndex(idx);
  return geo;
}

function buildPaddyTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  for (let c = 0; c < 6; c++) {
    const ox = (Math.cos(c * 2.1) * 1.15);
    const oz = (Math.sin(c * 1.7) * 1.15);
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI;
      const dx = Math.cos(a) * 0.34;
      const dz = Math.sin(a) * 0.34;
      positions.push(ox - dx, 0, oz - dz, ox + dx, 0, oz + dz, ox, 0.72 + (c % 2) * 0.22, oz);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      indices.push(vOff, vOff + 1, vOff + 2);
      vOff += 3;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}
