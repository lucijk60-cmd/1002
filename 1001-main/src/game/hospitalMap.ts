import * as THREE from 'three';
import type { HospitalMaterials } from './textures';
import type { ColliderBox, EnemyTypeId, ItemId, MapRoomDef } from './types';

export interface DoorEntity {
  id: string;
  label: string;
  mesh: THREE.Group;
  collider: ColliderBox;
  x: number;
  z: number;
  baseRotY: number;
  axis: 'x' | 'z';
  lockedBy?: 'ward_key' | 'lab_key';
  isSecret?: boolean;
  open: boolean;
  revealed: boolean;
  openProgress: number;
}

export interface LootSpawnDef {
  id: string;
  kind: ItemId | 'ghost_core';
  x: number;
  z: number;
  amount: number;
  roomId: string;
  label: string;
}

export interface ExtractionPointDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  padMesh: THREE.Mesh;
  beaconLight: THREE.PointLight;
}

export interface FlickerLight {
  light: THREE.PointLight;
  bulb: THREE.Mesh;
  baseIntensity: number;
  phase: number;
  rate: number;
}

export interface EnemySpawnDef {
  type: EnemyTypeId;
  x: number;
  z: number;
  patrol: Array<[number, number]>;
}

export interface HospitalWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  doors: DoorEntity[];
  rooms: MapRoomDef[];
  lootSpawns: LootSpawnDef[];
  diamondCandidates: Array<{ roomId: string; x: number; z: number }>;
  extractionPoints: ExtractionPointDef[];
  flickerLights: FlickerLight[];
  enemySpawns: EnemySpawnDef[];
  playerSpawn: { x: number; z: number; yaw: number };
}

export const HOSPITAL_ROOMS: MapRoomDef[] = [
  { id: 'lobby', name: 'Main Lobby & Reception', shortName: 'Lobby', x: -10, z: 12, w: 20, d: 14, kind: 'lobby' },
  { id: 'corridor_main', name: 'Central Ward Corridor', shortName: 'Central Hall', x: -3, z: -6, w: 6, d: 18, kind: 'corridor' },
  { id: 'corridor_west', name: 'West Surgical Corridor', shortName: 'West Hall', x: -18, z: 4, w: 15, d: 6, kind: 'corridor' },
  { id: 'corridor_east', name: 'East Patient Corridor', shortName: 'East Hall', x: 3, z: 4, w: 15, d: 6, kind: 'corridor' },
  { id: 'or_1', name: 'Operating Room 01', shortName: 'OR-1', x: -26, z: -8, w: 14, d: 12, kind: 'or' },
  { id: 'or_2', name: 'Operating Room 02', shortName: 'OR-2', x: -26, z: 10, w: 14, d: 12, kind: 'or' },
  { id: 'ward_a', name: 'Patient Ward A', shortName: 'Ward A', x: 12, z: 10, w: 14, d: 14, kind: 'ward' },
  { id: 'ward_b', name: 'Nurses Station & Recovery', shortName: 'Recovery', x: 12, z: -8, w: 14, d: 12, kind: 'ward' },
  { id: 'elevators', name: 'Broken Elevator Hall', shortName: 'Elevators', x: -12, z: -14, w: 24, d: 8, kind: 'elevator' },
  { id: 'ward_304', name: 'Locked Ward 304', shortName: 'Ward 304', x: -6, z: -26, w: 12, d: 12, kind: 'ward', lockedBy: 'ward_key' },
  { id: 'secret_tunnel', name: 'Hidden Service Tunnel', shortName: 'Secret Tunnel', x: -26, z: -26, w: 8, d: 18, kind: 'secret', secret: true },
  { id: 'morgue', name: 'Sub-Floor Morgue Vault', shortName: 'Morgue', x: -18, z: -26, w: 12, d: 12, kind: 'morgue', secret: true },
  { id: 'lab', name: 'Underground Research Facility', shortName: 'Research Lab', x: 6, z: -26, w: 20, d: 16, kind: 'lab', lockedBy: 'lab_key' },
];

export const WALL_HEIGHT = 4.0;
const WALL_T = 0.5;

export function buildHospitalWorld(mats: HospitalMaterials): HospitalWorld {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const doors: DoorEntity[] = [];
  const flickerLights: FlickerLight[] = [];

  // Shared geometries for batch friendliness
  const floorGeo = new THREE.PlaneGeometry(58, 58);
  const floorMesh = new THREE.Mesh(floorGeo, mats.floorTile);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Underground Lab & Secret Tunnel concrete floor overlay (Y + 0.015 to avoid Z-fighting)
  const labFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 16), mats.floorConcrete);
  labFloor.rotation.x = -Math.PI / 2;
  labFloor.position.set(16, 0.018, -18);
  labFloor.receiveShadow = true;
  group.add(labFloor);

  const morgueFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), mats.floorConcrete);
  morgueFloor.rotation.x = -Math.PI / 2;
  morgueFloor.position.set(-16, 0.018, -20);
  morgueFloor.receiveShadow = true;
  group.add(morgueFloor);

  // Ceiling slab
  const ceilMesh = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), mats.ceiling);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.y = WALL_HEIGHT;
  group.add(ceilMesh);

  function addWall(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    mat: THREE.Material = mats.wallPlaster,
    blocksSight = true
  ): void {
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minZ = Math.min(z1, z2);
    const maxZ = Math.max(z1, z2);
    const isHoriz = maxX - minX >= maxZ - minZ;
    const w = isHoriz ? maxX - minX : WALL_T;
    const d = isHoriz ? WALL_T : maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, WALL_HEIGHT, d), mat);
    mesh.position.set(cx, WALL_HEIGHT / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      blocksSight,
      height: WALL_HEIGHT,
    });
  }

  function addDoor(params: {
    id: string;
    label: string;
    x: number;
    z: number;
    axis: 'x' | 'z';
    lockedBy?: 'ward_key' | 'lab_key';
    isSecret?: boolean;
  }): void {
    const w = 2.6;
    const h = 3.1;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(params.x, 0, params.z);

    // Transom header above doorway
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(params.axis === 'x' ? w : WALL_T, WALL_HEIGHT - h, params.axis === 'x' ? WALL_T : w),
      params.lockedBy === 'lab_key' ? mats.wallLab : mats.wallPlaster
    );
    header.position.set(params.x, h + (WALL_HEIGHT - h) / 2, params.z);
    group.add(header);

    const doorPivot = new THREE.Group();
    const baseRotY = params.axis === 'x' ? 0 : Math.PI / 2;
    doorGroup.rotation.y = baseRotY;

    const panelMat = params.isSecret
      ? mats.wallSecret
      : params.lockedBy === 'lab_key'
        ? mats.doorLab
        : params.lockedBy === 'ward_key'
          ? mats.doorLocked
          : mats.doorSteel;

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(w, params.isSecret ? WALL_HEIGHT : h, 0.24),
      panelMat
    );
    panel.position.set(0, (params.isSecret ? WALL_HEIGHT : h) / 2, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    doorPivot.add(panel);

    if (!params.isSecret) {
      // Metallic handle bar
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.34), mats.metalChrome);
      handle.position.set(0.85, 1.15, 0);
      doorPivot.add(handle);

      // Lock indicator strip
      if (params.lockedBy) {
        const indicator = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.32, 0.28),
          params.lockedBy === 'lab_key' ? mats.glowLab : mats.glowWarning
        );
        indicator.position.set(-1.02, 1.4, 0);
        doorPivot.add(indicator);
      }
    }

    doorGroup.add(doorPivot);
    group.add(doorGroup);

    const halfW = params.axis === 'x' ? w / 2 : 0.26;
    const halfD = params.axis === 'z' ? w / 2 : 0.26;
    const collider: ColliderBox = {
      id: params.id,
      minX: params.x - halfW,
      maxX: params.x + halfW,
      minZ: params.z - halfD,
      maxZ: params.z + halfD,
      blocksSight: true,
      isDoor: true,
      open: false,
      height: h,
    };
    colliders.push(collider);

    doors.push({
      id: params.id,
      label: params.label,
      mesh: doorPivot,
      collider,
      x: params.x,
      z: params.z,
      baseRotY,
      axis: params.axis,
      lockedBy: params.lockedBy,
      isSecret: params.isSecret,
      open: false,
      revealed: !params.isSecret,
      openProgress: 0,
    });
  }

  function addPropBox(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    blocksSight = false
  ): void {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      blocksSight,
      height: h,
    });
  }

  // --- OUTER PERIMETER ---
  addWall(-26, -26, 26, -26, mats.wallLab);
  addWall(-26, 26, 26, 26);
  addWall(-26, -26, -26, 26);
  addWall(26, -26, 26, 26);

  // --- LOBBY PARTITION WALLS (z = 12) ---
  addWall(-26, 12, -10, 12);
  addWall(-10, 12, -3, 12);
  // Central doorway gap at x: -1.3 .. 1.3 (door placed below)
  addWall(-3, 12, -1.3, 12);
  addWall(1.3, 12, 3, 12);
  addWall(3, 12, 10, 12);
  // East Lobby wing wall
  addWall(-10, 12, -10, 26);
  addWall(10, 12, 10, 26);
  // Wait: OR-2 door connects to West Corridor at z=10, and Ward A connects to East Corridor at z=10.
  addDoor({ id: 'door_lobby_main', label: 'Main Ward Door', x: 0, z: 12, axis: 'x' });

  // --- CENTRAL CORRIDOR WALLS (x = -3 and x = 3, z = -6..12) ---
  // West wall of central corridor with opening at z = 5.7..8.3
  addWall(-3, -6, -3, 5.7);
  addWall(-3, 8.3, -3, 12);
  // East wall of central corridor with opening at z = 5.7..8.3
  addWall(3, -6, 3, 5.7);
  addWall(3, 8.3, 3, 12);

  // --- WEST CORRIDOR (z = 4 and z = 10, x = -26..-3) ---
  addWall(-26, 4, -20.3, 4);
  addWall(-17.7, 4, -3, 4);
  addDoor({ id: 'door_or1', label: 'Operating Room 01', x: -19, z: 4, axis: 'x' });

  addWall(-26, 10, -20.3, 10);
  addWall(-17.7, 10, -10, 10);
  addWall(-10, 10, -3, 10);
  addDoor({ id: 'door_or2', label: 'Operating Room 02', x: -19, z: 10, axis: 'x' });

  // West/Central dividers for OR-1 / Elevators
  addWall(-12, -14, -12, 4);

  // --- EAST CORRIDOR (z = 4 and z = 10, x = 3..26) ---
  addWall(3, 4, 17.7, 4);
  addWall(20.3, 4, 26, 4);
  addDoor({ id: 'door_ward_b', label: 'Recovery Wing', x: 19, z: 4, axis: 'x' });

  addWall(3, 10, 17.7, 10);
  addWall(20.3, 10, 26, 10);
  addDoor({ id: 'door_ward_a', label: 'Patient Ward A', x: 19, z: 10, axis: 'x' });

  // East wall separating Ward B from Elevators
  addWall(12, -8, 12, 4);

  // --- NORTH ELEVATOR HALL (z = -6 and z = -14) ---
  addWall(-12, -6, -1.3, -6);
  addWall(1.3, -6, 12, -6);
  addDoor({ id: 'door_elevators', label: 'North Elevator Wing', x: 0, z: -6, axis: 'x' });

  // North divider separating Elevators from Ward 304 & Morgue & Lab
  addWall(-26, -8, -21.3, -8);
  addWall(-18.7, -8, -12, -8);
  addDoor({
    id: 'secret_or1_panel',
    label: 'Cracked Partition',
    x: -20,
    z: -8,
    axis: 'x',
    isSecret: true,
  });

  // Secret Tunnel divider (x = -18, z = -26..-8)
  addWall(-18, -26, -18, -17.3);
  addWall(-18, -14.7, -18, -8);
  // Small secret archway open to Morgue

  // Morgue vs Ward 304 wall (x = -6)
  addWall(-6, -26, -6, -14);
  // Ward 304 vs Elevator hall (z = -14)
  addWall(-18, -14, -1.3, -14);
  addWall(1.3, -14, 6, -14);
  addDoor({
    id: 'door_ward_304',
    label: 'Ward 304 (Locked)',
    x: 0,
    z: -14,
    axis: 'x',
    lockedBy: 'ward_key',
  });

  // Ward 304 vs Underground Lab (x = 6)
  addWall(6, -26, 6, -14, mats.wallLab);
  // South wall of Underground Lab (z = -10, x = 6..26) with blast door at x = 19
  addWall(6, -10, 6, -8, mats.wallLab);
  addWall(6, -10, 17.7, -10, mats.wallLab);
  addWall(20.3, -10, 26, -10, mats.wallLab);
  addDoor({
    id: 'door_lab',
    label: 'Underground Lab (Keycard)',
    x: 19,
    z: -10,
    axis: 'x',
    lockedBy: 'lab_key',
  });

  // Internal corridor pillar near elevators for dramatic shadow breaks
  const pillarPositions: Array<[number, number]> = [
    [-6, 18],
    [6, 18],
    [-6, -10],
    [6, -10],
    [16, -18],
  ];
  pillarPositions.forEach(([px, pz]) => {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, WALL_HEIGHT, 0.95),
      pz < -12 ? mats.wallLab : mats.wallPlaster
    );
    p.position.set(px, WALL_HEIGHT / 2, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    group.add(p);
    addPropBox(px, pz, 0.95, WALL_HEIGHT, 0.95, true);
  });

  // --- COMPOSITE HOSPITAL PROPS ---
  function addReceptionDesk(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const front = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 0.9), mats.metalDark);
    front.position.y = 0.525;
    front.castShadow = true;
    front.receiveShadow = true;
    g.add(front);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 1.1), mats.fabricPillow);
    counter.position.y = 1.08;
    g.add(counter);
    // Computer terminal monitor silhouette
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.08), mats.metalDark);
    mon.position.set(-1.1, 1.42, -0.1);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), mats.glowLab);
    screen.position.set(-1.1, 1.42, -0.058);
    g.add(mon, screen);
    group.add(g);
    addPropBox(x, z, 4.4, 1.2, 0.95, false);
  }

  function addHospitalBed(x: number, z: number, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    // Frame legs
    [[-0.48, -0.95], [0.48, -0.95], [-0.48, 0.95], [0.48, 0.95]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), mats.metalChrome);
      leg.position.set(lx, 0.275, lz);
      g.add(leg);
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 2.15), mats.metalDark);
    base.position.y = 0.56;
    base.castShadow = true;
    g.add(base);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.2, 2.02), mats.fabricBed);
    mattress.position.y = 0.72;
    mattress.castShadow = true;
    g.add(mattress);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.4), mats.fabricPillow);
    pillow.position.set(0, 0.86, -0.68);
    g.add(pillow);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.72, 0.08), mats.metalDark);
    headboard.position.set(0, 0.76, -1.06);
    g.add(headboard);
    group.add(g);
    addPropBox(x, z, rotY === 0 ? 1.15 : 2.15, 1.0, rotY === 0 ? 2.15 : 1.15, false);
  }

  function addSurgicalTable(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.16, 12), mats.metalDark);
    foot.position.y = 0.08;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 12), mats.metalChrome);
    ped.position.y = 0.5;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 2.2), mats.metalChrome);
    slab.position.y = 0.9;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(foot, ped, slab);
    // Overhead surgical ring lamp
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), mats.metalDark);
    pole.position.set(0, 3.45, 0);
    const lampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, 0.16, 16), mats.metalDark);
    lampRing.position.set(0, 2.86, 0);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0xcbe8f0 }));
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(0, 2.77, 0);
    g.add(pole, lampRing, bulb);
    group.add(g);
    addPropBox(x, z, 1.0, 1.1, 2.2, false);
  }

  function addBrokenElevator(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.1, 0.35), mats.metalDark);
    frame.position.y = 1.55;
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 0.1), mats.metalChrome);
    doorL.position.set(-0.68, 1.4, 0.19);
    doorL.rotation.z = 0.05; // slightly jammed crooked!
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 0.1), mats.metalChrome);
    doorR.position.set(0.66, 1.4, 0.19);
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 2.8), new THREE.MeshBasicMaterial({ color: 0x050608 }));
    gap.position.set(-0.02, 1.4, 0.185);
    const warn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.14), mats.glowWarning);
    warn.position.set(0, 3.25, 0.2);
    g.add(frame, doorL, doorR, gap, warn);
    group.add(g);
  }

  function addCryoPod(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.92, 0.45, 16), mats.metalDark);
    base.position.y = 0.225;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.82, 0.35, 16), mats.metalDark);
    cap.position.y = 3.0;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.3, 12), mats.glowLab);
    core.position.y = 1.6;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.35, 18, 1, true), mats.glassPod);
    glass.position.y = 1.62;
    glass.renderOrder = 3;
    g.add(base, cap, core, glass);
    group.add(g);
    addPropBox(x, z, 1.5, 3.2, 1.5, true);
  }

  function addBloodDecal(x: number, z: number, scale = 1.8): void {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale), mats.bloodDecal);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(x, 0.024, z);
    group.add(m);
  }

  // Reference-inspired composite hospital horror props (lightweight for mobile FPS)
  function addWheelchair(x: number, z: number, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.56), mats.fabricBed);
    seat.position.y = 0.52;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.06), mats.fabricBed);
    back.position.set(0, 0.82, 0.25);
    const wheelGeo = new THREE.TorusGeometry(0.32, 0.032, 6, 14);
    [-0.32, 0.32].forEach((wx) => {
      const wheel = new THREE.Mesh(wheelGeo, mats.metalDark);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(wx, 0.34, 0.08);
      g.add(wheel);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), mats.metalChrome);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(wx * 0.8, 1.05, 0.36);
      g.add(handle);
    });
    [-0.24, 0.24].forEach((wx) => {
      const frontWheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 10), mats.metalDark);
      frontWheel.rotation.y = Math.PI / 2;
      frontWheel.position.set(wx, 0.13, -0.25);
      g.add(frontWheel);
    });
    g.add(seat, back);
    group.add(g);
    addPropBox(x, z, 0.72, 1.05, 0.72, false);
  }

  function addIVStand(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 6), mats.metalDark);
    base.position.y = 0.03;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.85, 6), mats.metalChrome);
    pole.position.y = 0.94;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.025), mats.metalChrome);
    cross.position.y = 1.84;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.05), mats.glassPod);
    bag.position.set(-0.16, 1.66, 0);
    g.add(base, pole, cross, bag);
    group.add(g);
  }

  function addOxygenTanks(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x3f5b54, roughness: 0.42, metalness: 0.58 });
    [-0.18, 0.18].forEach((tx) => {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 10), tankMat);
      cyl.position.set(tx, 0.58, 0);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.metalDark);
      cap.position.set(tx, 1.15, 0);
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6), mats.metalChrome);
      valve.position.set(tx, 1.32, 0);
      g.add(cyl, cap, valve);
    });
    group.add(g);
    addPropBox(x, z, 0.65, 1.35, 0.38, false);
  }

  function addFireExtinguisher(x: number, z: number, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, 1.15, z);
    g.rotation.y = rotY;
    const redMat = new THREE.MeshStandardMaterial({ color: 0x8b1c1c, roughness: 0.36, metalness: 0.45 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.48, 10), redMat);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 6), mats.metalDark);
    nozzle.position.y = 0.28;
    g.add(tank, nozzle);
    group.add(g);
  }

  function addHangingExitSign(x: number, z: number, rotY = 0, useRed = true): void {
    const g = new THREE.Group();
    g.position.set(x, 3.35, z);
    g.rotation.y = rotY;
    const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.65, 6), mats.metalDark);
    rodL.position.set(-0.42, 0.36, 0);
    const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.65, 6), mats.metalDark);
    rodR.position.set(0.42, 0.36, 0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.42, 0.1), mats.metalDark);
    const faceMat = useRed ? mats.glowExitRed : mats.glowExit;
    const faceA = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.34), faceMat);
    faceA.position.z = 0.055;
    const faceB = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.34), faceMat);
    faceB.rotation.y = Math.PI;
    faceB.position.z = -0.055;
    g.add(rodL, rodR, frame, faceA, faceB);
    group.add(g);
  }

  function addOverheadPipeRun(x1: number, z1: number, x2: number, z2: number, y: number): void {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, len, 8),
      mats.metalDark
    );
    pipe.position.set(cx, y, cz);
    if (Math.abs(x2 - x1) > Math.abs(z2 - z1)) {
      pipe.rotation.z = Math.PI / 2;
    } else {
      pipe.rotation.x = Math.PI / 2;
    }
    group.add(pipe);
  }

  // Place props across hospital
  addReceptionDesk(-4.8, 15.8);
  addHospitalBed(-22.5, 14.5, 0);
  addHospitalBed(-22.5, 19.5, 0);
  addHospitalBed(15.5, 15.5, Math.PI / 2);
  addHospitalBed(15.5, 20.5, Math.PI / 2);
  addHospitalBed(22.8, 15.5, -Math.PI / 2);
  addHospitalBed(22.8, 20.5, -Math.PI / 2);
  addHospitalBed(15.5, -3.5, Math.PI / 2);
  addHospitalBed(-2.5, -21.5, 0);
  addHospitalBed(2.5, -21.5, 0);

  addSurgicalTable(-19.5, -2.0);
  addSurgicalTable(-16.0, 16.0);
  addSurgicalTable(-12.0, -21.0); // Morgue autopsy slab

  addBrokenElevator(-8.5, -13.6);
  addBrokenElevator(8.5, -13.6);

  addCryoPod(11.0, -17.5);
  addCryoPod(11.0, -22.5);
  addCryoPod(21.5, -15.5);

  // Wheelchairs, IV stands, oxygen tanks, fire extinguishers (clear of patrol paths)
  addWheelchair(2.15, 10.6, -0.55);
  addWheelchair(-8.4, 21.8, 0.72);
  addWheelchair(24.6, 5.1, -1.1);
  addWheelchair(-14.2, -12.6, 0.35);

  addIVStand(-20.4, 14.5);
  addIVStand(17.5, 15.2);
  addIVStand(-17.8, -2.2);
  addIVStand(-1.2, -21.2);

  addOxygenTanks(-9.2, 13.0);
  addOxygenTanks(13.2, -6.9);
  addOxygenTanks(-24.8, 2.6);

  addFireExtinguisher(-2.6, 1.5, Math.PI / 2);
  addFireExtinguisher(2.6, 9.2, -Math.PI / 2);
  addFireExtinguisher(11.6, -1.5, -Math.PI / 2);

  // Exposed overhead corridor pipes matching reference screenshots
  addOverheadPipeRun(-2.3, -5.8, -2.3, 11.8, 3.68);
  addOverheadPipeRun(2.3, -5.8, 2.3, 11.8, 3.72);
  addOverheadPipeRun(-17.8, 4.6, -3.2, 4.6, 3.68);
  addOverheadPipeRun(3.2, 4.6, 17.8, 4.6, 3.68);
  addOverheadPipeRun(-11.5, -13.2, 11.5, -13.2, 3.66);

  // Fallen glowing fluorescent tube on central corridor floor (reference iconic light contrast)
  const fallenTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 1.45, 8),
    new THREE.MeshBasicMaterial({ color: 0xdff6ff })
  );
  fallenTube.rotation.z = Math.PI / 2;
  fallenTube.rotation.y = 0.42;
  fallenTube.position.set(1.65, 0.04, 1.8);
  group.add(fallenTube);

  // Hanging red glowing EXIT signs down key horror sightlines
  addHangingExitSign(0, 11.4, 0, true);
  addHangingExitSign(0, -5.4, 0, true);
  addHangingExitSign(-10.5, 7.0, Math.PI / 2, true);
  addHangingExitSign(10.5, 7.0, Math.PI / 2, true);
  addHangingExitSign(0, -13.4, 0, true);

  // Blood decals
  addBloodDecal(-19.2, -1.8, 2.4);
  addBloodDecal(0.3, 6.2, 1.9);
  addBloodDecal(-11.8, -20.5, 2.2);
  addBloodDecal(17.2, -18.8, 2.6);
  addBloodDecal(19.0, 16.0, 1.6);
  addBloodDecal(-0.5, -19.5, 2.1);

  // --- CEILING FLUORESCENT FIXTURES, CRIMSON EMERGENCY LIGHTS & FLICKERING LIGHTS ---
  const fixtureConfigs: Array<{ x: number; z: number; color: number; intensity: number; dist: number; flicker?: boolean }> = [
    { x: 0, z: 19, color: 0xaac4cb, intensity: 11, dist: 21 },
    { x: 0, z: 6, color: 0x99b8bc, intensity: 8, dist: 16, flicker: true },
    { x: 0, z: -2, color: 0xd92626, intensity: 14, dist: 17, flicker: true }, // Crimson horror corridor glow
    { x: -15, z: 7, color: 0x9ab3b0, intensity: 7.5, dist: 15, flicker: true },
    { x: 14, z: 7, color: 0xd92c2c, intensity: 12, dist: 16 }, // Red emergency ward wing
    { x: -19, z: -2, color: 0xb7dbe3, intensity: 12, dist: 16 },
    { x: -19, z: 16, color: 0xc94242, intensity: 10, dist: 15, flicker: true },
    { x: 19, z: 17, color: 0xb1c2b8, intensity: 9.5, dist: 18 },
    { x: 19, z: -2, color: 0x9cb3b8, intensity: 9, dist: 16 },
    { x: 0, z: -10, color: 0xe62929, intensity: 16, dist: 19, flicker: true }, // Dramatic elevator red silhouette zone
    { x: 0, z: -20, color: 0xc9c6b4, intensity: 10, dist: 16 },
    { x: -12, z: -20, color: 0x6c9cb0, intensity: 9, dist: 15 },
    { x: 16, z: -18, color: 0x3ec8d6, intensity: 15, dist: 21, flicker: true },
  ];

  fixtureConfigs.forEach((cfg, idx) => {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.34), mats.metalDark);
    housing.position.set(cfg.x, WALL_HEIGHT - 0.08, cfg.z);
    group.add(housing);

    const bulbMat = new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 1 });
    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.2), bulbMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(cfg.x, WALL_HEIGHT - 0.145, cfg.z);
    group.add(bulb);

    const light = new THREE.PointLight(cfg.color, cfg.intensity, cfg.dist, 1.8);
    light.position.set(cfg.x, WALL_HEIGHT - 0.4, cfg.z);
    group.add(light);

    if (cfg.flicker) {
      flickerLights.push({
        light,
        bulb,
        baseIntensity: cfg.intensity,
        phase: idx * 2.1,
        rate: 2.8 + (idx % 3) * 1.4,
      });
    }
  });

  // Low floor bounce light for fallen fluorescent tube
  const floorTubeLight = new THREE.PointLight(0xbbeeff, 5.5, 9, 2.0);
  floorTubeLight.position.set(1.65, 0.35, 1.8);
  group.add(floorTubeLight);

  // --- EXTRACTION POINTS ---
  const extractionPoints: ExtractionPointDef[] = [];
  function addExtractionPoint(id: string, name: string, x: number, z: number): void {
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.65, 28),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.03, z);
    group.add(pad);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 0.12), mats.glowExit);
    sign.position.set(x, 3.2, z > 0 ? z + 1.15 : z - 1.15);
    group.add(sign);

    const beacon = new THREE.PointLight(0x34d399, 6, 12, 1.8);
    beacon.position.set(x, 1.9, z);
    group.add(beacon);

    extractionPoints.push({ id, name, x, z, radius: 2.2, padMesh: pad, beaconLight: beacon });
  }

  addExtractionPoint('extract_lobby', 'Lobby Evacuation Gate', 0, 24.1);
  addExtractionPoint('extract_lab', 'Lab Emergency Hatch', 23.2, -23.0);

  // --- CURATED LOOT & KEY SPAWNS (verified collision-free) ---
  const lootSpawns: LootSpawnDef[] = [
    { id: 'loot_ward_key', kind: 'ward_key', x: 23.5, z: 22.8, amount: 1, roomId: 'ward_a', label: 'Ward 304 Brass Key' },
    { id: 'loot_lab_key', kind: 'lab_key', x: 21.5, z: -4.2, amount: 1, roomId: 'ward_b', label: 'Sub-Level Keycard' },
    { id: 'loot_med_lobby', kind: 'medkit', x: -7.5, z: 15.8, amount: 1, roomId: 'lobby', label: 'Field Medkit' },
    { id: 'loot_bat_west', kind: 'battery', x: -13.5, z: 6.2, amount: 1, roomId: 'corridor_west', label: 'Lithium Cell' },
    { id: 'loot_salt_or2', kind: 'ghost_salt', x: -20.2, z: 12.6, amount: 1, roomId: 'or_2', label: 'Consecrated Salt' },
    { id: 'loot_med_or1', kind: 'medkit', x: -23.8, z: -5.2, amount: 1, roomId: 'or_1', label: 'Field Medkit' },
    { id: 'loot_bat_warda', kind: 'battery', x: 14.0, z: 12.5, amount: 1, roomId: 'ward_a', label: 'Lithium Cell' },
    { id: 'loot_core_1', kind: 'ghost_core', x: -15.5, z: 20.0, amount: 25, roomId: 'or_2', label: 'Ghost Core Cache (+25)' },
    { id: 'loot_core_2', kind: 'ghost_core', x: 23.5, z: -1.5, amount: 30, roomId: 'ward_b', label: 'Ghost Core Cache (+30)' },
    { id: 'loot_core_3', kind: 'ghost_core', x: -22.2, z: -18.5, amount: 45, roomId: 'secret_tunnel', label: 'Hidden Core Cache (+45)' },
    { id: 'loot_core_4', kind: 'ghost_core', x: -9.0, z: -23.8, amount: 40, roomId: 'morgue', label: 'Morgue Core Cache (+40)' },
    { id: 'loot_core_5', kind: 'ghost_core', x: 15.5, z: -23.8, amount: 55, roomId: 'lab', label: 'Lab Core Cache (+55)' },
    { id: 'loot_ev_1', kind: 'evidence_file', x: 1.8, z: -23.5, amount: 1, roomId: 'ward_304', label: 'Redacted Patient File' },
    { id: 'loot_log_1', kind: 'surgical_log', x: -22.8, z: 2.2, amount: 1, roomId: 'or_1', label: 'Dr. Voss Surgical Log' },
    { id: 'loot_charm', kind: 'cursed_charm', x: -14.5, z: -16.8, amount: 1, roomId: 'morgue', label: 'Cracked Ward Charm' },
  ];

  // Exactly ONE Diamond spawns per run at one of these high-tension hospital locations
  const diamondCandidates: Array<{ roomId: string; x: number; z: number }> = [
    { roomId: 'or_1', x: -22.5, z: -5.5 },
    { roomId: 'ward_304', x: 0, z: -23.0 },
    { roomId: 'morgue', x: -12.0, z: -24.0 },
    { roomId: 'lab', x: 16.0, z: -23.0 },
  ];

  // Supernatural enemy spawns with collision-free corridor patrol loops
  const enemySpawns: EnemySpawnDef[] = [
    {
      type: 'shadow_stalker',
      x: 0,
      z: -10,
      patrol: [
        [-4.2, -10],
        [4.2, -10],
        [0, -10],
        [0, 6],
        [0, -2],
      ],
    },
    {
      type: 'cursed_nurse',
      x: 16,
      z: 7,
      patrol: [
        [6, 7],
        [19, 7],
        [19, 17],
        [19, 7],
        [19, -2],
        [19, 7],
      ],
    },
    {
      type: 'faceless_patient',
      x: -15,
      z: 7,
      patrol: [
        [-6, 7],
        [-19, 7],
        [-19, 15],
        [-19, 7],
        [-16.2, -2],
        [-19, 7],
      ],
    },
    {
      type: 'crawling_creature',
      x: 18,
      z: -21,
      patrol: [
        [14, -22],
        [23, -22],
        [23, -13],
        [14, -13],
      ],
    },
    {
      type: 'the_watcher',
      x: -9.5,
      z: -10.5,
      patrol: [[-9.5, -10.5]],
    },
  ];

  return {
    group,
    colliders,
    doors,
    rooms: HOSPITAL_ROOMS,
    lootSpawns,
    diamondCandidates,
    extractionPoints,
    flickerLights,
    enemySpawns,
    playerSpawn: { x: 0, z: 22.0, yaw: 0 },
  };
}

export function getRoomAt(rooms: MapRoomDef[], x: number, z: number): MapRoomDef | null {
  for (const r of rooms) {
    if (x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d) {
      return r;
    }
  }
  return null;
}
