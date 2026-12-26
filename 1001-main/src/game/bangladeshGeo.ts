/**
 * Bangladesh Geographic Terrain, Outline, Rivers, Bridges & Biomes Module.
 *
 * Coordinate convention:
 * - World X: West (-) to East (+), spanning roughly -160m to +160m for the landmass.
 * - World Z: North (-) to South (+), spanning roughly -190m to +190m for the landmass.
 * - Surrounding continuous ocean extends out to 900m+ radius with seamless horizon fog.
 * - Water surface sits at Y = 0.0. Land sits at Y >= 0.45 (floodplains) up to Y = 22m (SE hills).
 *
 * Geographic outline derived from recognizable Bangladesh lat/lon proportions
 * (20.6°N–26.6°N, 88.0°E–92.7°E): northern Rangpur/Panchagarh horn, western Rajshahi curve,
 * SW Sundarbans delta coastline, SE Chattogram/Cox's Bazar peninsula to Teknaf,
 * NE Sylhet basin, and Tripura border indentation.
 *
 * NOTE: This is a stylized game-scale geographic reconstruction built procedurally in code
 * (no live external DEM/OSM tile server is fetched in this offline sandbox).
 */

export const BD_WORLD_SCALE_X = 160; // approx half-width
export const BD_WORLD_SCALE_Z = 190; // approx half-height
export const BD_WATER_LEVEL = 0.0;

export interface GeoPoint {
  x: number;
  z: number;
}

/**
 * Recognizable Bangladesh border polygon (clockwise starting at far NW Panchagarh).
 * Derived from simplified real lat/lon:
 *   x = ((lon - 90.35) / 2.35) * 140
 *   z = ((23.68 - lat) / 3.00) * 175
 * Wait: North is -Z, so z = ((23.68 - lat) / 3.00) * 175 gives Panchagarh (26.5°N) -> -165
 * and Teknaf (20.8°N) -> +168.
 */
function ll(lat: number, lon: number): GeoPoint {
  const x = ((lon - 90.35) / 2.45) * 138;
  const z = ((23.68 - lat) / 3.05) * 172;
  return { x, z };
}

export const BANGLADESH_OUTLINE: GeoPoint[] = [
  // Far NW (Tetulia / Panchagarh)
  ll(26.63, 88.41),
  ll(26.42, 88.95),
  // Northern border (Lalmonirhat / Kurigram / Sherpur / Netrokona / Sylhet)
  ll(26.28, 89.45),
  ll(25.95, 89.82),
  ll(25.42, 89.86),
  ll(25.25, 90.52),
  ll(25.18, 91.22),
  ll(25.19, 91.95),
  ll(25.02, 92.42),
  // NE Sylhet -> Moulvibazar / Habiganj
  ll(24.62, 92.34),
  ll(24.22, 91.85),
  ll(23.85, 91.52),
  // Concave eastern border along Tripura (Brahmanbaria / Cumilla / Feni)
  ll(23.42, 91.25),
  ll(23.02, 91.42),
  ll(22.92, 91.62),
  // Chattogram Hill Tracts bulge (Khagrachhari / Rangamati / Bandarban)
  ll(23.68, 92.18),
  ll(23.15, 92.38),
  ll(22.48, 92.55),
  ll(21.75, 92.62),
  ll(21.22, 92.42),
  // Cox's Bazar & Teknaf southern peninsula
  ll(20.76, 92.34),
  ll(20.88, 92.18),
  ll(21.38, 91.98),
  ll(21.85, 91.85),
  ll(22.28, 91.75),
  // Sandwip / Noakhali / Meghna estuary curve
  ll(22.58, 91.42),
  ll(22.48, 90.95),
  ll(22.15, 90.82),
  ll(22.02, 90.48),
  // Barishal / Patuakhali / Kuakata coast
  ll(21.82, 90.12),
  ll(21.92, 89.78),
  // Sundarbans jagged mangrove delta coast (Bagerhat / Khulna / Satkhira)
  ll(21.66, 89.45),
  ll(21.72, 89.18),
  ll(22.18, 89.02),
  // Western border northwards (Satkhira -> Jashore -> Chuadanga -> Rajshahi -> Dinajpur)
  ll(22.72, 88.88),
  ll(23.22, 88.86),
  ll(23.65, 88.62),
  ll(24.08, 88.58),
  ll(24.48, 88.06), // Chapai Nawabganj west protrusion
  ll(24.98, 88.32),
  ll(25.38, 88.95),
  ll(25.68, 88.62),
  ll(26.18, 88.14), // Thakurgaon west tip
];

export interface RiverDef {
  id: string;
  name: string;
  points: GeoPoint[];
  widthStart: number;
  widthEnd: number;
  depth: number;
  color: number;
}

export const BANGLADESH_RIVERS: RiverDef[] = [
  {
    id: 'jamuna',
    name: 'Jamuna River',
    points: [
      ll(26.05, 89.76),
      ll(25.35, 89.70),
      ll(24.85, 89.72),
      ll(24.38, 89.78), // Bangabandhu Bridge crossing
      ll(23.82, 89.76), // meets Padma at Goalundo/Aricha
    ],
    widthStart: 6.5,
    widthEnd: 11.5,
    depth: 2.2,
    color: 0x265c6b,
  },
  {
    id: 'teesta',
    name: 'Teesta River',
    points: [
      ll(26.25, 88.96),
      ll(25.98, 89.18),
      ll(25.72, 89.45),
      ll(25.52, 89.70), // joins Jamuna
    ],
    widthStart: 3.4,
    widthEnd: 5.2,
    depth: 1.6,
    color: 0x2d6d7a,
  },
  {
    id: 'brahmaputra',
    name: 'Old Brahmaputra',
    points: [
      ll(25.30, 89.75),
      ll(24.95, 90.22),
      ll(24.68, 90.52),
      ll(24.35, 90.75),
      ll(24.06, 90.96), // joins Meghna near Bhairab
    ],
    widthStart: 3.8,
    widthEnd: 5.0,
    depth: 1.6,
    color: 0x286170,
  },
  {
    id: 'padma',
    name: 'Padma River',
    points: [
      ll(24.48, 88.14),
      ll(24.32, 88.62),
      ll(24.08, 89.08),
      ll(23.84, 89.72),
      ll(23.58, 90.16),
      ll(23.45, 90.26), // Padma Bridge crossing (Mawa–Jajira)
      ll(23.32, 90.58), // joins Meghna at Chandpur
    ],
    widthStart: 5.8,
    widthEnd: 13.0,
    depth: 2.5,
    color: 0x235261,
  },
  {
    id: 'surma',
    name: 'Surma River',
    points: [
      ll(24.92, 92.22),
      ll(24.90, 91.85),
      ll(24.92, 91.38),
      ll(24.62, 91.18),
    ],
    widthStart: 3.0,
    widthEnd: 4.5,
    depth: 1.5,
    color: 0x2a6975,
  },
  {
    id: 'kushiara',
    name: 'Kushiara River',
    points: [
      ll(24.78, 92.25),
      ll(24.65, 91.82),
      ll(24.55, 91.32),
      ll(24.52, 91.14),
    ],
    widthStart: 2.8,
    widthEnd: 4.2,
    depth: 1.5,
    color: 0x296573,
  },
  {
    id: 'meghna',
    name: 'Meghna River',
    points: [
      ll(24.58, 91.16),
      ll(24.10, 90.96),
      ll(23.62, 90.66), // Meghna Bridge crossing
      ll(23.28, 90.60),
      ll(22.75, 90.68),
      ll(22.20, 90.95), // Bay of Bengal estuary
    ],
    widthStart: 5.2,
    widthEnd: 15.0,
    depth: 2.6,
    color: 0x1e4f63,
  },
  {
    id: 'buriganga',
    name: 'Buriganga River',
    points: [
      ll(23.82, 90.26),
      ll(23.71, 90.38), // Dhaka riverfront
      ll(23.63, 90.52), // Narayanganj confluence
    ],
    widthStart: 3.0,
    widthEnd: 3.8,
    depth: 1.4,
    color: 0x234c54,
  },
  {
    id: 'gorai',
    name: 'Gorai–Passur Delta',
    points: [
      ll(23.92, 89.18),
      ll(23.38, 89.38),
      ll(22.78, 89.56),
      ll(22.22, 89.58),
      ll(21.75, 89.52), // Sundarbans sea mouth
    ],
    widthStart: 3.2,
    widthEnd: 8.5,
    depth: 2.0,
    color: 0x21595e,
  },
  {
    id: 'karnaphuli',
    name: 'Karnaphuli River',
    points: [
      ll(22.65, 92.30),
      ll(22.46, 92.12),
      ll(22.32, 91.85), // Chattogram port mouth
      ll(22.20, 91.72),
    ],
    widthStart: 3.2,
    widthEnd: 6.2,
    depth: 2.0,
    color: 0x1e5c6b,
  },
];

export interface BridgeDef {
  id: string;
  name: string;
  riverId: string;
  x: number;
  z: number;
  angle: number; // radians around Y (direction bridge spans)
  length: number;
  width: number;
  deckHeight: number;
  style: 'truss_steel' | 'cable_arch' | 'concrete_box';
  piers: number;
}

// Placement is chosen so both ramps land on dry ground with nothing poking through the deck.
export const BANGLADESH_BRIDGES: BridgeDef[] = [
  {
    id: 'padma_bridge',
    name: 'Padma Bridge',
    riverId: 'padma',
    x: -23.12,
    z: -1.44,
    angle: (85 * Math.PI) / 180,
    length: 20.5,
    width: 6.4,
    deckHeight: 4.2,
    style: 'truss_steel',
    piers: 3,
  },
  {
    id: 'jamuna_bridge',
    name: 'Bangabandhu Jamuna Bridge',
    riverId: 'jamuna',
    x: -32.56,
    z: -39.26,
    angle: (25 * Math.PI) / 180,
    length: 21,
    width: 6.4,
    deckHeight: 3.8,
    style: 'concrete_box',
    piers: 4,
  },
  {
    id: 'meghna_bridge',
    name: 'Meghna Bridge',
    riverId: 'meghna',
    x: 14.26,
    z: 25.36,
    angle: (20 * Math.PI) / 180,
    length: 19.5,
    width: 6.4,
    deckHeight: 3.6,
    style: 'concrete_box',
    piers: 3,
  },
];

export type BiomeId =
  | 'ocean'
  | 'coast'
  | 'mangrove'
  | 'urban'
  | 'village'
  | 'paddy'
  | 'forest'
  | 'hills'
  | 'industrial'
  | 'river';

export interface BdDistrictDef {
  id: string;
  name: string;
  shortName: string;
  biome: BiomeId;
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}

export const BD_DISTRICTS: BdDistrictDef[] = [
  { id: 'dhaka', name: 'Dhaka Metro Sector', shortName: 'Dhaka', biome: 'urban', ...ll(23.86, 90.41), w: 34, d: 30, color: '#475569' },
  { id: 'hospital', name: 'St. Jude Hospital · Savar', shortName: 'Hospital', biome: 'urban', ...ll(23.92, 90.24), w: 28, d: 24, color: '#991b1b' },
  { id: 'padma_hub', name: 'Mawa · Padma Crossing', shortName: 'Padma', biome: 'village', ...ll(23.45, 90.26), w: 32, d: 26, color: '#0f766e' },
  { id: 'narayanganj', name: 'Narayanganj Industrial', shortName: 'Meghna Ind.', biome: 'industrial', ...ll(23.62, 90.66), w: 30, d: 26, color: '#78350f' },
  { id: 'jamuna_hub', name: 'Sirajganj · Jamuna Bridge', shortName: 'Jamuna', biome: 'village', ...ll(24.38, 89.78), w: 30, d: 26, color: '#3b82f6' },
  { id: 'rajshahi', name: 'Rajshahi Paddy Plains', shortName: 'Rajshahi', biome: 'paddy', ...ll(24.62, 88.68), w: 36, d: 34, color: '#365314' },
  { id: 'rangpur', name: 'Rangpur & Teesta Basin', shortName: 'Rangpur', biome: 'paddy', ...ll(25.74, 89.26), w: 38, d: 34, color: '#3f6212' },
  { id: 'sylhet', name: 'Sylhet Tea & Surma Hills', shortName: 'Sylhet', biome: 'forest', ...ll(24.52, 91.96), w: 34, d: 32, color: '#14532d' },
  { id: 'sundarbans', name: 'Sundarbans Mangrove', shortName: 'Sundarbans', biome: 'mangrove', ...ll(22.15, 89.42), w: 42, d: 34, color: '#115e59' },
  { id: 'khulna', name: 'Khulna Delta Village', shortName: 'Khulna', biome: 'village', ...ll(22.96, 89.82), w: 30, d: 26, color: '#574a3e' },
  { id: 'barishal', name: 'Barishal Waterways', shortName: 'Barishal', biome: 'village', ...ll(22.68, 90.35), w: 28, d: 28, color: '#1e3a5f' },
  { id: 'chattogram', name: 'Chattogram Hill Tracts', shortName: 'Chattogram', biome: 'hills', ...ll(22.18, 92.22), w: 34, d: 44, color: '#3f3f46' },
  { id: 'coxs_bazar', name: "Cox's Bazar Coast", shortName: "Cox's Bazar", biome: 'coast', ...ll(21.40, 92.04), w: 24, d: 36, color: '#92400e' },
];

export const BD_PONDS: Array<{ x: number; z: number; rx: number; rz: number }> = [
  { ...ll(24.55, 88.95), rx: 4.5, rz: 3.4 },
  { ...ll(25.48, 89.05), rx: 5.0, rz: 3.6 },
  { ...ll(23.18, 89.18), rx: 4.2, rz: 3.2 },
  { ...ll(24.22, 90.35), rx: 4.8, rz: 3.5 },
  { ...ll(24.48, 91.52), rx: 5.2, rz: 3.8 },
  { ...ll(22.92, 90.02), rx: 4.0, rz: 3.5 },
];

/** Fast deterministic value noise for natural terrain variation */
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/** Point-in-polygon check against Bangladesh border */
export function isInsideBangladesh(x: number, z: number): boolean {
  const poly = BANGLADESH_OUTLINE;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, zi = poly[i].z;
    const xj = poly[j].x, zj = poly[j].z;
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Distance from point to segment */
function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { dist: number; t: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz + 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

/** Signed distance to Bangladesh outline (positive = inside landmass, negative = ocean) */
export function getCoastSignedDist(x: number, z: number): number {
  const poly = BANGLADESH_OUTLINE;
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const d = distToSegment(x, z, a.x, a.z, b.x, b.z).dist;
    if (d < minD) minD = d;
  }
  // Subtle organic coastline erosion wobble
  const wobble = (fbm2D(x * 0.05, z * 0.05, 2) - 0.5) * 4.5;
  return (isInsideBangladesh(x, z) ? minD : -minD) + wobble;
}

/** Nearest river channel info */
export function getRiverProximity(x: number, z: number): {
  dist: number;
  halfWidth: number;
  depth: number;
  river: RiverDef | null;
} {
  let bestRatio = Infinity;
  let bestDist = Infinity;
  let bestHW = 0;
  let bestDepth = 0;
  let bestRiver: RiverDef | null = null;

  for (const r of BANGLADESH_RIVERS) {
    const pts = r.points;
    const totalSegs = pts.length - 1;
    for (let i = 0; i < totalSegs; i++) {
      const { dist, t } = distToSegment(x, z, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z);
      const u = (i + t) / totalSegs;
      const hw = (r.widthStart + (r.widthEnd - r.widthStart) * u) * 0.5;
      const ratio = dist / Math.max(0.5, hw);
      if (ratio < bestRatio) {
        bestRatio = ratio;
        bestDist = dist;
        bestHW = hw;
        bestDepth = r.depth;
        bestRiver = r;
      }
    }
  }
  return { dist: bestDist, halfWidth: bestHW, depth: bestDepth, river: bestRiver };
}

/** Horizontal length of each approach ramp beyond the flat span. */
export const BRIDGE_RAMP_LENGTH = 8;

/**
 * World → bridge-local coordinates. Uses the same rotation convention as the
 * Three.js bridge group (rotation.y = angle), so what you see is what you walk on.
 */
export function toBridgeLocal(b: BridgeDef, x: number, z: number): { l: number; w: number } {
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { l: dx * c - dz * s, w: dx * s + dz * c };
}

export function fromBridgeLocal(b: BridgeDef, l: number, w: number): { x: number; z: number } {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return { x: b.x + l * c + w * s, z: b.z - l * s + w * c };
}

/** Ground height at the foot of the ramp on one side (-1 or 1). */
export function getBridgeRampEndHeight(b: BridgeDef, side: number): number {
  const p = fromBridgeLocal(b, side * (b.length * 0.5 + BRIDGE_RAMP_LENGTH), 0);
  return Math.max(0.55, getBangladeshTerrainHeight(p.x, p.z));
}

/** Surface height along the bridge centre line, or null beyond the ramps. */
function bridgeProfile(b: BridgeDef, l: number): number | null {
  const span = b.length * 0.5;
  const al = Math.abs(l);
  if (al <= span) return b.deckHeight;
  if (al > span + BRIDGE_RAMP_LENGTH) return null;
  const t = (al - span) / BRIDGE_RAMP_LENGTH;
  return b.deckHeight + (getBridgeRampEndHeight(b, Math.sign(l)) - b.deckHeight) * t;
}

/** How far above the player's feet a deck may be and still be stepped onto. */
const BRIDGE_STEP = 0.8;

/**
 * Bridge deck height at (x, z), or null. Pass the character's current height `y`
 * so that anyone underneath the bridge is not teleported up onto it.
 */
export function getBridgeDeckHeightAt(x: number, z: number, y = Infinity): number | null {
  for (const b of BANGLADESH_BRIDGES) {
    const p = toBridgeLocal(b, x, z);
    if (Math.abs(p.w) > b.width * 0.5) continue;
    const h = bridgeProfile(b, p.l);
    if (h !== null && h - y <= BRIDGE_STEP) return h;
  }
  return null;
}

/**
 * Guard rails: keeps a character who is on a bridge from falling off the sides,
 * and keeps a character on the ground from walking into the side of a ramp.
 */
export function resolveBridgeRails(
  prevX: number,
  prevZ: number,
  x: number,
  z: number,
  y: number,
  radius: number
): { x: number; z: number } {
  for (const b of BANGLADESH_BRIDGES) {
    const prev = toBridgeLocal(b, prevX, prevZ);
    const next = toBridgeLocal(b, x, z);
    const half = b.width * 0.5;
    if (Math.abs(next.w) > half + radius && Math.abs(prev.w) > half) continue;

    const prevH = bridgeProfile(b, prev.l);
    if (prevH !== null && Math.abs(prev.w) <= half && y >= prevH - BRIDGE_STEP) {
      const raised = prevH - getBangladeshTerrainHeight(prevX, prevZ) > 0.6;
      const inner = half - 0.28 - radius;
      if (raised && bridgeProfile(b, next.l) !== null && Math.abs(next.w) > inner) {
        return fromBridgeLocal(b, next.l, Math.sign(next.w) * inner);
      }
      continue;
    }

    const nextH = bridgeProfile(b, next.l);
    if (nextH === null || Math.abs(prev.w) <= half) continue;
    const rise = nextH - y;
    if (rise > BRIDGE_STEP && rise < 2.2 && Math.abs(next.w) < half + radius) {
      return fromBridgeLocal(b, next.l, Math.sign(prev.w) * (half + radius));
    }
  }
  return { x, z };
}

/** Base terrain elevation in world meters (excludes bridge decks) */
export function getBangladeshTerrainHeight(x: number, z: number): number {
  const coastDist = getCoastSignedDist(x, z);
  if (coastDist <= -12) return -4.2; // Deep Bay of Bengal / border sea
  if (coastDist <= 0) {
    const t = (coastDist + 12) / 12; // 0..1 approaching shore
    return -4.2 + t * 3.8; // slopes up to -0.4 just offshore
  }

  // Smooth beach / delta shoreline rise
  const shoreRamp = Math.min(1, coastDist / 12);
  let h = 0.55 + shoreRamp * 0.85;

  // Natural delta floodplain undulations
  h += (fbm2D(x * 0.025 + 11, z * 0.025 + 7, 3) - 0.45) * 1.4 * shoreRamp;

  // Central Dhaka Madhupur raised terrace (flat urban zone!)
  const dhakaD = Math.hypot(x - 5, z - 2);
  if (dhakaD < 38) {
    const blend = Math.max(0, 1 - dhakaD / 38);
    h = h * (1 - blend * 0.6) + 1.55 * (blend * 0.6);
  }

  // SE Chattogram Hill Tracts elevation (Bandarban / Rangamati / Khagrachhari)
  const hillDist = Math.hypot((x - 102) * 1.1, (z - 84) * 0.72);
  if (hillDist < 68) {
    const hillMask = Math.pow(Math.max(0, 1 - hillDist / 68), 1.3);
    const ridge = fbm2D(x * 0.045, z * 0.045, 3);
    h += hillMask * (9.0 + ridge * 14.5);
  }

  // NE Sylhet tea hills & Jaflong foothills
  const sylhetDist = Math.hypot((x - 90) * 1.1, (z + 48) * 1.15);
  if (sylhetDist < 42) {
    const sMask = Math.pow(Math.max(0, 1 - sylhetDist / 42), 1.4);
    const sWave = fbm2D(x * 0.06 + 3, z * 0.06 + 9, 2);
    h += sMask * (3.2 + sWave * 5.8);
  }

  // Gently flatten Cox's Bazar sandy beach strip on SW side of SE peninsula
  if (x > 65 && z > 88 && coastDist < 12) {
    h = Math.min(h, 0.75 + shoreRamp * 0.9);
  }

  // Carve major river beds smoothly below water surface (Y = 0)
  const rv = getRiverProximity(x, z);
  if (rv.river && rv.dist < rv.halfWidth + 4.5) {
    const bedEdge = Math.max(0, Math.min(1, (rv.dist - rv.halfWidth * 0.55) / (rv.halfWidth * 0.45 + 4.5)));
    const carve = (1 - bedEdge * bedEdge) * (h + rv.depth * 0.75);
    h -= carve;
  }

  // Carve village ponds
  for (const p of BD_PONDS) {
    const pd = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
    if (pd < 1.25) {
      const k = Math.max(0, 1 - pd / 1.25);
      h -= k * k * (h + 1.1);
    }
  }

  return h;
}

/** Playable surface height for characters/vehicles (includes bridges!) */
export function getWalkableHeightAt(x: number, z: number, y = Infinity): number {
  const bridgeH = getBridgeDeckHeightAt(x, z, y);
  const terrainH = getBangladeshTerrainHeight(x, z);
  if (bridgeH !== null && bridgeH > terrainH) return bridgeH;
  return terrainH;
}

export function getBiomeAt(x: number, z: number): BiomeId {
  const h = getBangladeshTerrainHeight(x, z);
  const cd = getCoastSignedDist(x, z);
  if (cd <= 0.5) return 'ocean';
  if (h < -0.15) return 'river';
  if (x < -12 && z > 58 && cd < 35) return 'mangrove';
  if (cd < 7.5) return 'coast';
  if (x > 65 && z > 18 && h > 4.2) return 'hills';
  for (const d of BD_DISTRICTS) {
    if (Math.abs(x - d.x) <= d.w / 2 && Math.abs(z - d.z) <= d.d / 2) return d.biome;
  }
  if (z < -42) return 'paddy';
  if (x > 48 && z < -28) return 'forest';
  return 'village';
}

export function getBdDistrictAt(x: number, z: number): BdDistrictDef {
  for (const d of BD_DISTRICTS) {
    if (Math.abs(x - d.x) <= d.w / 2 && Math.abs(z - d.z) <= d.d / 2) return d;
  }
  const b = getBiomeAt(x, z);
  const name =
    b === 'ocean'
      ? 'Bay of Bengal'
      : b === 'river'
        ? 'Major River Channel'
        : b === 'hills'
          ? 'Chattogram Hills'
          : b === 'mangrove'
            ? 'Sundarbans Forest'
            : b === 'coast'
              ? 'Delta Shoreline'
              : b === 'paddy'
                ? 'Agricultural Plains'
                : 'Rural Bangladesh';
  return { id: b, name, shortName: name, biome: b, x: 0, z: 0, w: 320, d: 380, color: '#1e293b' };
}

