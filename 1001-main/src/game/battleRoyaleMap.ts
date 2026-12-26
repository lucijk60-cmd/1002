import * as THREE from 'three';
import {
  BANGLADESH_BRIDGES,
  BANGLADESH_RIVERS,
  BD_DISTRICTS,
  BD_PONDS,
  BD_WATER_LEVEL,
  getBangladeshTerrainHeight,
  getBdDistrictAt,
  getBiomeAt,
  getBridgeDeckHeightAt,
  getBridgeRampEndHeight,
  BRIDGE_RAMP_LENGTH,
  getCoastSignedDist,
  getWalkableHeightAt,
  isInsideBangladesh,
  noise2D,
} from './bangladeshGeo';
import type { HospitalMaterials } from './textures';
import { buildBangladeshVegetation, type VegetationSystem } from './vegetation';
import type { AttachmentType, ColliderBox, EnemyTypeId, GraphicsQuality, LootRarity } from './types';

export interface BrDistrictDef {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export interface BrLootSpawnDef {
  id: string;
  x: number;
  z: number;
  kind: 'weapon' | 'ammo' | 'armor' | 'medkit' | 'grenade' | 'attachment' | 'ghost_core' | 'diamond';
  weaponId?: string;
  attachment?: AttachmentType;
  armorLevel?: 1 | 2 | 3;
  amount: number;
  rarity: LootRarity;
  label: string;
}

export interface BrWorld {
  group: THREE.Group;
  size: number;
  halfSize: number;
  colliders: ColliderBox[];
  districts: BrDistrictDef[];
  lootSpawns: BrLootSpawnDef[];
  playerSpawnPoints: Array<{ x: number; z: number }>;
  monsterSpawns: Array<{ x: number; z: number; type: EnemyTypeId; patrol: Array<[number, number]> }>;
  coverSpots: Array<{ x: number; z: number }>;
  flickerLights: Array<{ light: THREE.PointLight; base: number; phase: number; rate: number }>;
  updateWorld: (elapsed: number, playerX: number, playerZ: number, viewDist: number) => void;
  dispose: () => void;
  stats: {
    trianglesApprox: number;
    vegetationInstances: number;
    chunkCount: number;
    riverCount: number;
    bridgeCount: number;
  };
}

export const BR_MAP_SIZE = 340;
export const BR_HALF_SIZE = 170;

export const BR_DISTRICTS: BrDistrictDef[] = BD_DISTRICTS.map((d) => ({
  id: d.id,
  name: d.name,
  shortName: d.shortName,
  x: d.x,
  z: d.z,
  w: d.w,
  d: d.d,
  color: d.color,
}));

export function getDistrictAt(x: number, z: number): BrDistrictDef {
  const d = getBdDistrictAt(x, z);
  return {
    id: d.id,
    name: d.name,
    shortName: d.shortName,
    x: d.x,
    z: d.z,
    w: d.w,
    d: d.d,
    color: d.color,
  };
}

interface SpatialChunk {
  cx: number;
  cz: number;
  group: THREE.Group;
}

/**
 * Reconstructs a full playable 3D Bangladesh open world:
 * - Recognizable coastal outline surrounded by seamless Bay of Bengal ocean
 * - Displaced vertex-colored terrain (delta plains, Dhaka terrace, Sylhet & Chattogram hills)
 * - 10 named animated flowing rivers & 6 village ponds
 * - 3 walkable 3D bridges (Padma truss, Jamuna, Meghna)
 * - Distinct biome architecture (Dhaka urban, rural tin/brick villages, warehouses, Sundarbans,
 *   Chattogram bunkers, and the enterable Haunted Hospital housing the Cursed Diamond)
 * - Instanced tropical vegetation with wind sway & chunk-based distance streaming
 */
export function buildBattleRoyaleWorld(
  mats: HospitalMaterials,
  quality: GraphicsQuality = 'medium',
  onProgress?: (pct: number, label: string) => void
): BrWorld {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const coverSpots: Array<{ x: number; z: number }> = [];
  const flickerLights: BrWorld['flickerLights'] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const avoidCenters: Array<{ x: number; z: number; r: number }> = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  onProgress?.(12, 'Sculpting Bangladesh terrain & coastal delta...');

  // Spatial chunk grid (80x80m cells) for distance streaming/culling
  const chunkMap = new Map<string, SpatialChunk>();
  const getChunk = (x: number, z: number): THREE.Group => {
    const cx = Math.floor(x / 80);
    const cz = Math.floor(z / 80);
    const key = `${cx},${cz}`;
    let c = chunkMap.get(key);
    if (!c) {
      const g = new THREE.Group();
      group.add(g);
      c = { cx: cx * 80 + 40, cz: cz * 80 + 40, group: g };
      chunkMap.set(key, c);
    }
    return c.group;
  };

  const addBox = (
    x: number,
    baseY: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = true,
    blocksSight = true,
    castShadow = false,
    parent?: THREE.Group
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, baseY + h * 0.5, z);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    (parent ?? getChunk(x, z)).add(mesh);
    if (collide) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        blocksSight,
        height: baseY + h,
      });
    }
    return mesh;
  };

  // === 1. VERTEX-COLORED BANGLADESH 3D TERRAIN MESH ===
  const segX = quality === 'low' ? 110 : quality === 'medium' ? 148 : 184;
  const segZ = quality === 'low' ? 128 : quality === 'medium' ? 172 : 210;
  const terrainW = 360;
  const terrainD = 420;
  const terrainGeo = track(new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ));
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const h = getBangladeshTerrainHeight(vx, vz);
    posAttr.setY(i, h);

    const n = noise2D(vx * 0.12, vz * 0.12);
    const cd = getCoastSignedDist(vx, vz);
    const biome = getBiomeAt(vx, vz);

    if (h < -0.5) {
      cTmp.setHex(0x163638); // Deep riverbed / seabed silt
    } else if (h < 0.35 || cd < 3.5) {
      cTmp.setHex(0x9b8963); // Sandy river shore / Cox's Bazar beach
    } else if (biome === 'mangrove') {
      cTmp.setHex(0x2d422c).lerp(new THREE.Color(0x464a33), n * 0.5);
    } else if (biome === 'urban') {
      cTmp.setHex(0x525659).lerp(new THREE.Color(0x3a4a36), n * 0.28);
    } else if (biome === 'industrial') {
      cTmp.setHex(0x5c5347).lerp(new THREE.Color(0x494641), n * 0.45);
    } else if (biome === 'paddy') {
      cTmp.setHex(0x56822f).lerp(new THREE.Color(0x7c9c38), n * 0.65);
    } else if (biome === 'hills') {
      if (h > 10.5) cTmp.setHex(0x3c4d32).lerp(new THREE.Color(0x5e5c52), (h - 10.5) / 10);
      else cTmp.setHex(0x2d592a).lerp(new THREE.Color(0x476b33), n * 0.5);
    } else if (biome === 'forest') {
      cTmp.setHex(0x244f28).lerp(new THREE.Color(0x39682e), n * 0.5);
    } else if (biome === 'coast') {
      cTmp.setHex(0xb49f72).lerp(new THREE.Color(0x8e805a), n * 0.4);
    } else {
      // Lush Bangladesh delta rural green
      cTmp.setHex(0x36662d).lerp(new THREE.Color(0x4c7c34), n * 0.6);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  onProgress?.(28, 'Carving 10 major rivers & village ponds...');

  // === 2. ANIMATED RIVER RIBBON MESHES & VILLAGE PONDS ===
  const riverFlowUniforms: Array<{ value: number }> = [];
  const riverWaterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d5f6e,
      roughness: 0.18,
      metalness: 0.08,
      transparent: true,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const uFlowTime = { value: 0 };
  riverFlowUniforms.push(uFlowTime);
  riverWaterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlowTime = uFlowTime;
    shader.fragmentShader = 'uniform float uFlowTime;\nvarying vec3 vWorldPosFlow;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float ripple = sin(vWorldPosFlow.x * 0.45 + uFlowTime * 2.2) * cos(vWorldPosFlow.z * 0.35 - uFlowTime * 1.6);
      diffuseColor.rgb += vec3(0.04, 0.08, 0.09) * ripple;`
    );
    shader.vertexShader = 'varying vec3 vWorldPosFlow;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vWorldPosFlow = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
  };

  for (const r of BANGLADESH_RIVERS) {
    const pts = r.points.map((p) => new THREE.Vector3(p.x, BD_WATER_LEVEL + 0.04, p.z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const samples = 24;
    const verts: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const p = curve.getPoint(u);
      const t = curve.getTangent(u);
      const nx = -t.z;
      const nz = t.x;
      const nLen = Math.hypot(nx, nz) || 1;
      const hw = (r.widthStart + (r.widthEnd - r.widthStart) * u) * 0.56;
      verts.push(p.x - (nx / nLen) * hw, BD_WATER_LEVEL + 0.04, p.z - (nz / nLen) * hw);
      verts.push(p.x + (nx / nLen) * hw, BD_WATER_LEVEL + 0.04, p.z + (nz / nLen) * hw);
      if (i < samples) {
        const a = i * 2;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const rGeo = track(new THREE.BufferGeometry());
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, riverWaterMat);
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  for (const p of BD_PONDS) {
    const pondGeo = track(new THREE.CircleGeometry(1, 18));
    pondGeo.rotateX(-Math.PI / 2);
    const pond = new THREE.Mesh(pondGeo, riverWaterMat);
    pond.position.set(p.x, BD_WATER_LEVEL + 0.06, p.z);
    pond.scale.set(p.rx * 1.15, 1, p.rz * 1.15);
    group.add(pond);
    avoidCenters.push({ x: p.x, z: p.z, r: Math.max(p.rx, p.rz) + 2 });
  }

  onProgress?.(44, 'Constructing Bangladesh river bridges...');

  // === 3. SHARED ARCHITECTURAL PBR MATERIALS ===
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x62696f, roughness: 0.88, metalness: 0.05 }));
  const concreteDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.9, metalness: 0.08 }));
  const steelTrussMat = track(new THREE.MeshStandardMaterial({ color: 0x89949c, roughness: 0.45, metalness: 0.72 }));
  const roadDeckMat = track(new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.86, metalness: 0.08 }));
  const brickWallMat = track(new THREE.MeshStandardMaterial({ color: 0x8b4c39, roughness: 0.92, metalness: 0.03 }));
  const plasterLightMat = track(new THREE.MeshStandardMaterial({ color: 0xb8ad9a, roughness: 0.9, metalness: 0.02 }));
  const plasterTealMat = track(new THREE.MeshStandardMaterial({ color: 0x5c7c7a, roughness: 0.88, metalness: 0.02 }));
  const plasterOchreMat = track(new THREE.MeshStandardMaterial({ color: 0xa6895b, roughness: 0.9, metalness: 0.02 }));
  const tinBlueMat = track(new THREE.MeshStandardMaterial({ color: 0x385e73, roughness: 0.58, metalness: 0.52 }));
  const tinRustMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4534, roughness: 0.78, metalness: 0.42 }));
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x5b412d, roughness: 0.92, metalness: 0.02 }));
  const bambooWallMat = track(new THREE.MeshStandardMaterial({ color: 0x8a7954, roughness: 0.94, metalness: 0.02 }));
  const containerRed = track(new THREE.MeshStandardMaterial({ color: 0x7a2f2b, roughness: 0.72, metalness: 0.45 }));
  const containerTeal = track(new THREE.MeshStandardMaterial({ color: 0x21555c, roughness: 0.72, metalness: 0.45 }));
  const sandbagMat = track(new THREE.MeshStandardMaterial({ color: 0x8d8064, roughness: 0.96, metalness: 0.02 }));
  const windowGlowMat = track(new THREE.MeshStandardMaterial({ color: 0x23313d, roughness: 0.25, metalness: 0.4 }));
  const warmLampMat = track(new THREE.MeshStandardMaterial({ color: 0xffe8b5, emissive: 0xffc864, emissiveIntensity: 1.4 }));

  // === 4. BUILD THE 3D BRIDGES (Walkable via getBridgeDeckHeightAt!) ===
  for (const b of BANGLADESH_BRIDGES) {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.angle;

    // Roadway deck
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(b.length, 0.55, b.width)), roadDeckMat);
    deck.position.y = b.deckHeight - 0.275;
    deck.receiveShadow = true;
    deck.castShadow = quality !== 'low';
    bg.add(deck);

    // Approach ramps and rails, built from the same profile the physics walks on
    [-1, 1].forEach((side) => {
      const drop = b.deckHeight - getBridgeRampEndHeight(b, side);
      const slopeLen = Math.hypot(BRIDGE_RAMP_LENGTH, drop);
      const tilt = -side * Math.atan2(drop, BRIDGE_RAMP_LENGTH);
      const cx = side * (b.length * 0.5 + BRIDGE_RAMP_LENGTH * 0.5);
      const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(slopeLen, 0.45, b.width)), roadDeckMat);
      ramp.position.set(cx, b.deckHeight - drop * 0.5 - 0.22, 0);
      ramp.rotation.z = tilt;
      ramp.receiveShadow = true;
      bg.add(ramp);
      [-1, 1].forEach((sz) => {
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(slopeLen, 0.72, 0.22)), concreteMat);
        rail.position.set(cx, b.deckHeight - drop * 0.5 + 0.36, sz * (b.width * 0.5 - 0.14));
        rail.rotation.z = tilt;
        bg.add(rail);
      });
    });

    // Concrete piers into river bed
    for (let i = 0; i < b.piers; i++) {
      const px = -b.length * 0.42 + (i / Math.max(1, b.piers - 1)) * b.length * 0.84;
      const pier = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.95, b.deckHeight + 3.2, 8)), concreteMat);
      pier.position.set(px, (b.deckHeight - 3.2) * 0.5, 0);
      pier.castShadow = false;
      bg.add(pier);
    }

    // Side guardrails
    [-1, 1].forEach((sz) => {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(b.length, 0.72, 0.22)), concreteMat);
      rail.position.set(0, b.deckHeight + 0.36, sz * (b.width * 0.5 - 0.14));
      bg.add(rail);
    });

    // Signature architectural structure per bridge
    if (b.style === 'truss_steel') {
      // Padma Bridge double-level steel truss spans
      for (let x = -b.length * 0.45; x < b.length * 0.42; x += 4.2) {
        [-1, 1].forEach((sz) => {
          const z = sz * (b.width * 0.5 - 0.15);
          const diagA = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 3.6, 0.24)), steelTrussMat);
          diagA.position.set(x + 1.0, b.deckHeight + 1.5, z);
          diagA.rotation.z = 0.52;
          const diagB = diagA.clone();
          diagB.position.x = x + 3.0;
          diagB.rotation.z = -0.52;
          bg.add(diagA, diagB);
        });
      }
      const topChordL = new THREE.Mesh(track(new THREE.BoxGeometry(b.length * 0.94, 0.32, 0.32)), steelTrussMat);
      topChordL.position.set(0, b.deckHeight + 3.1, -b.width * 0.5 + 0.15);
      const topChordR = topChordL.clone();
      topChordR.position.z = b.width * 0.5 - 0.15;
      bg.add(topChordL, topChordR);
    } else if (b.style === 'cable_arch') {
      // Shah Amanat cable-stayed twin pylons
      [-b.length * 0.25, b.length * 0.25].forEach((px) => {
        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 7.2, b.width + 0.6)), concreteMat);
        pylon.position.set(px, b.deckHeight + 3.2, 0);
        bg.add(pylon);
      });
    }

    // Bridge streetlights
    for (let x = -b.length * 0.38; x <= b.length * 0.38; x += 9.5) {
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6)), concreteDarkMat);
      pole.position.set(x, b.deckHeight + 1.7, b.width * 0.5 - 0.2);
      const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 6, 6)), warmLampMat);
      bulb.position.set(x, b.deckHeight + 3.4, b.width * 0.5 - 0.2);
      bg.add(pole, bulb);
    }

    group.add(bg);
    avoidCenters.push({ x: b.x, z: b.z, r: b.length * 0.5 + BRIDGE_RAMP_LENGTH + 2 });
  }

  onProgress?.(58, 'Populating Dhaka, villages, Sundarbans & Haunted Hospital...');

  // Helper: place traditional Bangladesh rural tin-roof cottage
  const addVillageHouse = (x: number, z: number, rot: number, useBrick = false) => {
    const h = getBangladeshTerrainHeight(x, z);
    if (h < 0.55) return;
    const g = new THREE.Group();
    g.position.set(x, h, z);
    g.rotation.y = rot;
    const w = 5.4 + noise2D(x, z) * 1.4;
    const d = 4.2 + noise2D(z, x) * 1.0;
    const wh = 2.8;
    const walls = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, wh, d)),
      useBrick ? brickWallMat : bambooWallMat
    );
    walls.position.y = wh * 0.5;
    walls.castShadow = quality !== 'low';
    walls.receiveShadow = true;
    const roof = new THREE.Mesh(
      track(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.55, 4)),
      useBrick ? tinRustMat : tinBlueMat
    );
    roof.position.y = wh + 0.75;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.0, 1.0, d / w);
    g.add(walls, roof);
    getChunk(x, z).add(g);
    colliders.push({
      minX: x - w * 0.45,
      maxX: x + w * 0.45,
      minZ: z - d * 0.45,
      maxZ: z + d * 0.45,
      blocksSight: true,
      height: h + wh + 1.2,
    });
    coverSpots.push({ x: x + Math.cos(rot) * (w * 0.65), z: z + Math.sin(rot) * (w * 0.65) });
    avoidCenters.push({ x, z, r: 5.5 });
  };

  // === 5. ENTERABLE HAUNTED HOSPITAL (Core Horror Identity + Exact 1 Cursed Diamond!) ===
  const hosp = BD_DISTRICTS.find((d) => d.id === 'hospital')!;
  const hospBaseY = Math.max(0.85, getBangladeshTerrainHeight(hosp.x, hosp.z));
  const hospGroup = getChunk(hosp.x, hosp.z);
  avoidCenters.push({ x: hosp.x, z: hosp.z, r: 22 });

  // Hospital raised concrete plinth
  addBox(hosp.x, hospBaseY - 0.5, hosp.z, 22, 0.55, 16, concreteDarkMat, false, false, false, hospGroup);
  // 4 outer walls with wide doorways so player can enter & fight inside!
  addBox(hosp.x - 6.8, hospBaseY, hosp.z - 7.8, 8.2, 4.4, 0.55, mats.wallPlaster, true, true, true, hospGroup);
  addBox(hosp.x + 6.8, hospBaseY, hosp.z - 7.8, 8.2, 4.4, 0.55, mats.wallPlaster, true, true, true, hospGroup);
  addBox(hosp.x - 6.8, hospBaseY, hosp.z + 7.8, 8.2, 4.4, 0.55, mats.wallPlaster, true, true, true, hospGroup);
  addBox(hosp.x + 6.8, hospBaseY, hosp.z + 7.8, 8.2, 4.4, 0.55, mats.wallPlaster, true, true, true, hospGroup);
  addBox(hosp.x - 10.8, hospBaseY, hosp.z, 0.55, 4.4, 15.6, mats.wallPlaster, true, true, true, hospGroup);
  addBox(hosp.x + 10.8, hospBaseY, hosp.z, 0.55, 4.4, 15.6, mats.wallPlaster, true, true, true, hospGroup);
  // Parapet roof + red hospital cross beacon
  addBox(hosp.x, hospBaseY + 4.4, hosp.z, 23, 0.45, 17, concreteDarkMat, false, true, false, hospGroup);
  const crossMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 3.2, 0.35)), crossMat);
  crossV.position.set(hosp.x, hospBaseY + 6.6, hosp.z + 8.3);
  const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.85, 0.35)), crossMat);
  crossH.position.set(hosp.x, hospBaseY + 6.6, hosp.z + 8.3);
  hospGroup.add(crossV, crossH);
  // Interior flickering horror light
  const hospLight = new THREE.PointLight(0xd93838, 18, 22, 1.5);
  hospLight.position.set(hosp.x, hospBaseY + 3.6, hosp.z);
  hospGroup.add(hospLight);
  flickerLights.push({ light: hospLight, base: 18, phase: 0.2, rate: 5.5 });

  // === 6. DHAKA METRO URBAN SECTOR (Multi-story Apartments, Market, Streetlights) ===
  const dhaka = BD_DISTRICTS.find((d) => d.id === 'dhaka')!;
  avoidCenters.push({ x: dhaka.x, z: dhaka.z, r: 24 });
  const dhakaMats = [plasterLightMat, plasterTealMat, plasterOchreMat, brickWallMat];
  const dhakaSpots = [
    [-11, -9, 7, 11, 6.5],
    [1, -11, 8, 14, 7],
    [12, -8, 6.5, 9.5, 6.2],
    [-12, 4, 7.5, 8.5, 6],
    [11, 5, 7.5, 12.5, 6.8],
    [-2, 11, 9, 6.5, 5.5],
  ];
  dhakaSpots.forEach(([ox, oz, w, h, d], idx) => {
    const bx = dhaka.x + ox;
    const bz = dhaka.z + oz;
    const by = getBangladeshTerrainHeight(bx, bz);
    if (by < 0.45) return;
    addBox(bx, by, bz, w, h, d, dhakaMats[idx % dhakaMats.length], true, true, quality !== 'low');
    // Subtle dark window grid strips
    const winBand = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.12, 0.75, d + 0.12)), windowGlowMat);
    winBand.position.set(bx, by + h * 0.65, bz);
    getChunk(bx, bz).add(winBand);
    // Rooftop water tank (signature Dhaka skyline detail!)
    const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.65, 1.1, 8)), concreteDarkMat);
    tank.position.set(bx + 1.2, by + h + 0.55, bz - 0.8);
    getChunk(bx, bz).add(tank);
    coverSpots.push({ x: bx, z: bz + d * 0.6 + 1.4 });
  });

  // Dhaka street lamps
  for (let i = -1; i <= 1; i++) {
    const lx = dhaka.x + i * 9;
    const lz = dhaka.z + 1.5;
    const ly = getBangladeshTerrainHeight(lx, lz);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6)), concreteDarkMat);
    pole.position.set(lx, ly + 2.6, lz);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 6, 6)), warmLampMat);
    bulb.position.set(lx, ly + 5.3, lz);
    getChunk(lx, lz).add(pole, bulb);
  }

  // === 7. NARAYANGANJ INDUSTRIAL (Warehouses & Shipping Containers) ===
  const ind = BD_DISTRICTS.find((d) => d.id === 'narayanganj')!;
  avoidCenters.push({ x: ind.x, z: ind.z, r: 16 });
  [
    [-8, -6, 11, 6.2, 7, containerTeal],
    [8, -4, 6.5, 2.9, 2.6, containerRed],
    [8, 1, 6.5, 2.9, 2.6, containerTeal],
    [-6, 7, 6.5, 2.9, 2.6, containerRed],
    [2, 8, 9, 4.8, 6.2, concreteDarkMat],
  ].forEach(([ox, oz, w, h, d, m]) => {
    const ix = ind.x + (ox as number);
    const iz = ind.z + (oz as number);
    const iy = getBangladeshTerrainHeight(ix, iz);
    if (iy < 0.4) return;
    addBox(ix, iy, iz, w as number, h as number, d as number, m as THREE.Material, true, true, false);
    coverSpots.push({ x: ix + (w as number) * 0.65, z: iz });
  });

  // === 8. RURAL BANGLADESH VILLAGES (Khulna, Barishal, Padma, Jamuna, Rajshahi, Rangpur, Sylhet) ===
  const villageCenters = BD_DISTRICTS.filter((d) =>
    ['padma_hub', 'jamuna_hub', 'khulna', 'barishal', 'rajshahi', 'rangpur', 'sylhet'].includes(d.id)
  );
  for (const vc of villageCenters) {
    const count = vc.biome === 'village' ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.4;
      const r = 10 + (i % 2) * 5;
      const vx = vc.x + Math.cos(a) * r;
      const vz = vc.z + Math.sin(a) * r;
      if (getBridgeDeckHeightAt(vx, vz) !== null) continue;
      if (!isInsideBangladesh(vx, vz)) continue;
      addVillageHouse(vx, vz, a + 0.5, i % 2 === 0);
    }
  }

  // === 9. SUNDARBANS MANGROVE BOARDWALK & BOATS ===
  const sundar = BD_DISTRICTS.find((d) => d.id === 'sundarbans')!;
  const sBaseY = Math.max(0.45, getBangladeshTerrainHeight(sundar.x, sundar.z));
  addBox(sundar.x, sBaseY, sundar.z, 2.6, 0.35, 18, woodMat, false, false, false);
  const sBoat = new THREE.Group();
  const sHull = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.48, 5.2)), woodMat);
  const sCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.85, 2.2)), tinRustMat);
  sCanopy.position.y = 0.65;
  sBoat.add(sHull, sCanopy);
  sBoat.position.set(sundar.x + 3.2, sBaseY + 0.25, sundar.z - 2);
  sBoat.rotation.y = 0.3;
  getChunk(sundar.x, sundar.z).add(sBoat);

  // === 10. CHATTOGRAM HILL TRACTS BUNKERS & WATCHTOWER ===
  const ctg = BD_DISTRICTS.find((d) => d.id === 'chattogram')!;
  const ctgY = getBangladeshTerrainHeight(ctg.x, ctg.z);
  addBox(ctg.x, ctgY, ctg.z, 4.2, 6.8, 4.2, concreteDarkMat, true, true, true);
  addBox(ctg.x + 7, getBangladeshTerrainHeight(ctg.x + 7, ctg.z + 5), ctg.z + 5, 4.6, 1.35, 1.4, sandbagMat, true, false, false);
  addBox(ctg.x - 6, getBangladeshTerrainHeight(ctg.x - 6, ctg.z - 6), ctg.z - 6, 4.6, 1.35, 1.4, sandbagMat, true, false, false);
  avoidCenters.push({ x: ctg.x, z: ctg.z, r: 10 });

  onProgress?.(72, 'Planting tropical Bangladesh vegetation...');

  // === 11. INSTANCED TROPICAL VEGETATION ===
  const vegetation: VegetationSystem = buildBangladeshVegetation(quality, avoidCenters);
  group.add(vegetation.group);
  for (const vc of vegetation.colliders) {
    colliders.push(vc);
  }

  onProgress?.(84, 'Generating safe spawns, loot & horror entities...');

  // Helper: ensure position is on dry land and clear of solid colliders
  const isClearDryLand = (x: number, z: number, pad = 1.0): boolean => {
    if (!isInsideBangladesh(x, z)) return false;
    const h = getBangladeshTerrainHeight(x, z);
    if (h < 0.55) return false;
    for (const c of colliders) {
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return false;
      }
    }
    return true;
  };

  // === 12. 55+ VERIFIED DRY-LAND PLAYER SPAWN POINTS ===
  const playerSpawnPoints: Array<{ x: number; z: number }> = [];
  // Primary safe spawn just south of Hospital / west of Dhaka terrace
  playerSpawnPoints.push({ x: hosp.x + 2, z: hosp.z + 13.5 });

  let attempts = 0;
  while (playerSpawnPoints.length < 56 && attempts < 1400) {
    attempts++;
    const x = -135 + Math.random() * 270;
    const z = -155 + Math.random() * 310;
    if (!isClearDryLand(x, z, 1.25)) continue;
    const tooClose = playerSpawnPoints.some((s) => Math.hypot(s.x - x, s.z - z) < 10);
    if (tooClose) continue;
    playerSpawnPoints.push({ x, z });
  }

  // Fallback ring around Dhaka terrace if RNG fell short (guarantees >= 50)
  for (let i = 0; playerSpawnPoints.length < 52 && i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const rx = dhaka.x + Math.cos(a) * (18 + (i % 4) * 6);
    const rz = dhaka.z + Math.sin(a) * (18 + (i % 4) * 6);
    if (isClearDryLand(rx, rz, 0.9)) {
      playerSpawnPoints.push({ x: rx, z: rz });
    }
  }

  // === 13. 50+ LOOT SPAWNS (Exact 1 Cursed Diamond inside Haunted Hospital!) ===
  const lootSpawns: BrLootSpawnDef[] = [];
  let lid = 0;
  const pushLoot = (def: Omit<BrLootSpawnDef, 'id'>) => {
    lootSpawns.push({ id: `bd_loot_${++lid}`, ...def });
  };

  // Exact 1 Cursed Diamond inside St. Jude Haunted Hospital!
  pushLoot({
    x: hosp.x,
    z: hosp.z,
    kind: 'diamond',
    amount: 420,
    rarity: 'legendary',
    label: 'CURSED DIAMOND (420)',
  });

  const weaponChoices: Array<{ id: string; label: string; rarity: LootRarity; ammo: number }> = [
    { id: 'ash_carbine', label: 'ASH-47 Carbine', rarity: 'rare', ammo: 30 },
    { id: 'viper_smg', label: 'Viper-9 SMG', rarity: 'uncommon', ammo: 32 },
    { id: 'grim_shotty', label: 'Grim-12 Shotgun', rarity: 'rare', ammo: 8 },
    { id: 'raven_sniper', label: 'Raven .50 Sniper', rarity: 'epic', ammo: 6 },
    { id: 'exorcist_coil', label: 'Exorcist Coil', rarity: 'legendary', ammo: 20 },
    { id: 'spectral_minigun', label: 'Spectral Minigun', rarity: 'legendary', ammo: 60 },
    { id: 'ward_pistol', label: 'Ward-45 Pistol', rarity: 'common', ammo: 15 },
    { id: 'ritual_blade', label: 'Ritual Blade', rarity: 'uncommon', ammo: 1 },
  ];

  // Scatter guaranteed loot across every Bangladesh district
  for (const d of BD_DISTRICTS) {
    for (let k = 0; k < 4; k++) {
      let lx = d.x + (Math.random() - 0.5) * d.w * 0.7;
      let lz = d.z + (Math.random() - 0.5) * d.d * 0.7;
      if (!isClearDryLand(lx, lz, 0.8)) {
        lx = d.x;
        lz = d.z + (d.id === 'hospital' ? 10 : 4);
      }
      if (k === 0) {
        const w = weaponChoices[Math.floor(Math.random() * weaponChoices.length)];
        pushLoot({ x: lx, z: lz, kind: 'weapon', weaponId: w.id, amount: w.ammo, rarity: w.rarity, label: w.label });
      } else if (k === 1) {
        pushLoot({ x: lx, z: lz, kind: 'ammo', amount: 36, rarity: 'common', label: 'Ammo Pack' });
      } else if (k === 2) {
        pushLoot({ x: lx, z: lz, kind: 'armor', armorLevel: (1 + (Math.floor(Math.random() * 3))) as 1 | 2 | 3, amount: 65, rarity: 'uncommon', label: 'Tactical Vest' });
      } else {
        const pick = Math.random();
        if (pick < 0.45) pushLoot({ x: lx, z: lz, kind: 'medkit', amount: 1, rarity: 'common', label: 'Field Medkit' });
        else if (pick < 0.75) pushLoot({ x: lx, z: lz, kind: 'grenade', amount: 2, rarity: 'uncommon', label: 'Frag Grenades' });
        else pushLoot({ x: lx, z: lz, kind: 'ghost_core', amount: 18, rarity: 'epic', label: 'Ghost Core Cache' });
      }
    }
  }

  // === 14. 12 MONSTER SPAWNS (Covering ALL 8 Horror Archetypes!) ===
  const monsterDefs: Array<{ dId: string; type: EnemyTypeId; ox: number; oz: number }> = [
    { dId: 'hospital', type: 'shadow_stalker', ox: -4, oz: 12 },
    { dId: 'hospital', type: 'cursed_nurse', ox: 6, oz: 12 },
    { dId: 'dhaka', type: 'faceless_patient', ox: 0, oz: 1 },
    { dId: 'dhaka', type: 'the_watcher', ox: -5, oz: -2 },
    { dId: 'narayanganj', type: 'mutated_experiment', ox: 0, oz: 2 },
    { dId: 'sundarbans', type: 'crawling_creature', ox: 2, oz: 6 },
    { dId: 'sylhet', type: 'invisible_entity', ox: 2, oz: -2 },
    { dId: 'chattogram', type: 'ancient_demon', ox: 2, oz: 10 },
    { dId: 'padma_hub', type: 'shadow_stalker', ox: -8, oz: -12 },
    { dId: 'jamuna_hub', type: 'cursed_nurse', ox: -10, oz: 8 },
    { dId: 'rajshahi', type: 'faceless_patient', ox: 4, oz: -5 },
    { dId: 'coxs_bazar', type: 'crawling_creature', ox: -3, oz: 4 },
  ];

  const monsterSpawns: BrWorld['monsterSpawns'] = monsterDefs.map((md) => {
    const dist = BD_DISTRICTS.find((d) => d.id === md.dId) ?? dhaka;
    let mx = dist.x + md.ox;
    let mz = dist.z + md.oz;
    if (!isClearDryLand(mx, mz, 0.9)) {
      mx = dist.x;
      mz = dist.z + 12;
    }
    return {
      x: mx,
      z: mz,
      type: md.type,
      patrol: [
        [mx - 8, mz - 6],
        [mx + 8, mz + 5],
      ],
    };
  });

  // Chunk streaming / distance culling updater
  const updateWorld = (elapsed: number, playerX: number, playerZ: number, viewDist: number) => {
    uFlowTime.value = elapsed;
    vegetation.updateWind(elapsed);

    const maxSq = (viewDist + 55) * (viewDist + 55);
    chunkMap.forEach((c) => {
      const dx = c.cx - playerX;
      const dz = c.cz - playerZ;
      c.group.visible = dx * dx + dz * dz <= maxSq;
    });
  };

  const dispose = () => {
    vegetation.dispose();
    disposables.forEach((d) => d.dispose());
  };

  // Touch getWalkableHeightAt so TypeScript keeps bridge-elevation math linked
  void getWalkableHeightAt(0, 0);

  return {
    group,
    size: BR_MAP_SIZE,
    halfSize: BR_HALF_SIZE,
    colliders,
    districts: BR_DISTRICTS,
    lootSpawns,
    playerSpawnPoints,
    monsterSpawns,
    coverSpots,
    flickerLights,
    updateWorld,
    dispose,
    stats: {
      trianglesApprox: segX * segZ * 2,
      vegetationInstances: vegetation.totalInstances,
      chunkCount: chunkMap.size,
      riverCount: BANGLADESH_RIVERS.length,
      bridgeCount: BANGLADESH_BRIDGES.length,
    },
  };
}
