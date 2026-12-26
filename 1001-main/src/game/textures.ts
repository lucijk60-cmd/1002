import * as THREE from 'three';

export interface HospitalMaterials {
  floorTile: THREE.MeshStandardMaterial;
  floorConcrete: THREE.MeshStandardMaterial;
  wallPlaster: THREE.MeshStandardMaterial;
  wallLab: THREE.MeshStandardMaterial;
  wallSecret: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  doorSteel: THREE.MeshStandardMaterial;
  doorLocked: THREE.MeshStandardMaterial;
  doorLab: THREE.MeshStandardMaterial;
  metalDark: THREE.MeshStandardMaterial;
  metalChrome: THREE.MeshStandardMaterial;
  fabricBed: THREE.MeshStandardMaterial;
  fabricPillow: THREE.MeshStandardMaterial;
  bloodDecal: THREE.MeshStandardMaterial;
  glassPod: THREE.MeshPhysicalMaterial;
  glowLab: THREE.MeshStandardMaterial;
  glowExit: THREE.MeshStandardMaterial;
  glowExitRed: THREE.MeshStandardMaterial;
  glowWarning: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeFloorTileTexture(maxAniso: number, repeatX: number, repeatY: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  ctx.fillStyle = '#383d3b';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#999999';
  rctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const checker = (x + y) % 2 === 0;
      const base = checker ? 62 : 48;
      const jitter = Math.floor(Math.random() * 10 - 5);
      const r = base + jitter;
      const g = base + 5 + jitter;
      const b = base + 2 + jitter;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);

      // Roughness variation per tile
      const rv = checker ? 130 : 165;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);

      // Scuff marks
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = `rgba(18, 20, 18, ${0.08 + Math.random() * 0.14})`;
        const sx = x * step + Math.random() * step;
        const sy = y * step + Math.random() * step;
        ctx.fillRect(sx, sy, 4 + Math.random() * 18, 2 + Math.random() * 6);
      }
    }
  }

  // Grout lines
  ctx.strokeStyle = '#1b1d1c';
  ctx.lineWidth = 4;
  rctx.strokeStyle = '#ececec';
  rctx.lineWidth = 5;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    rctx.beginPath();
    rctx.moveTo(p, 0);
    rctx.lineTo(p, size);
    rctx.stroke();
    rctx.beginPath();
    rctx.moveTo(0, p);
    rctx.lineTo(size, p);
    rctx.stroke();
  }

  // Damp grime puddles
  for (let p = 0; p < 5; p++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const pr = 40 + Math.random() * 70;
    const grad = ctx.createRadialGradient(px, py, 6, px, py, pr);
    grad.addColorStop(0, 'rgba(18, 20, 19, 0.42)');
    grad.addColorStop(1, 'rgba(18, 20, 19, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();

    const rgrad = rctx.createRadialGradient(px, py, 4, px, py, pr * 0.85);
    rgrad.addColorStop(0, 'rgba(42, 42, 42, 0.8)');
    rgrad.addColorStop(1, 'rgba(140, 140, 140, 0)');
    rctx.fillStyle = rgrad;
    rctx.beginPath();
    rctx.arc(px, py, pr, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function makeConcreteTexture(maxAniso: number, repeat: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#31363b';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const v = 35 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 3 + Math.random() * 6, 3 + Math.random() * 6);
  }
  ctx.strokeStyle = 'rgba(15, 18, 22, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeHospitalWallTexture(maxAniso: number, variant: 'plaster' | 'lab' | 'secret'): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);

  if (variant === 'plaster') {
    // Upper aged institutional plaster
    ctx.fillStyle = '#5f6764';
    ctx.fillRect(0, 0, size, size * 0.58);
    // Lower dark sage wainscoting
    ctx.fillStyle = '#34413e';
    ctx.fillRect(0, size * 0.58, size, size * 0.42);
    // Trim chair rail
    ctx.fillStyle = '#252c2b';
    ctx.fillRect(0, size * 0.565, size, 12);
    // Baseboard
    ctx.fillStyle = '#191d1d';
    ctx.fillRect(0, size * 0.94, size, size * 0.06);
  } else if (variant === 'lab') {
    ctx.fillStyle = '#3b464f';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#1e252b';
    ctx.lineWidth = 6;
    for (let x = 0; x <= size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c353d';
    ctx.fillRect(0, size * 0.72, size, 18);
    // Faint bio hazard stripe near bottom
    ctx.fillStyle = 'rgba(180, 130, 32, 0.32)';
    for (let x = 0; x < size; x += 48) {
      ctx.fillRect(x, size * 0.89, 24, 14);
    }
  } else {
    // Secret brick/plaster seam wall with subtle crack signifier
    ctx.fillStyle = '#474c49';
    ctx.fillRect(0, 0, size, size * 0.58);
    ctx.fillStyle = '#2e3532';
    ctx.fillRect(0, size * 0.58, size, size * 0.42);
    ctx.strokeStyle = 'rgba(12, 14, 14, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(size * 0.48, size * 0.14);
    ctx.lineTo(size * 0.53, size * 0.38);
    ctx.lineTo(size * 0.45, size * 0.65);
    ctx.lineTo(size * 0.52, size * 0.96);
    ctx.stroke();
  }

  // Water stains & flaking plaster streaks
  for (let i = 0; i < 28; i++) {
    const sx = Math.random() * size;
    const sw = 10 + Math.random() * 28;
    const sh = 60 + Math.random() * 220;
    const grad = ctx.createLinearGradient(sx, 0, sx, sh);
    grad.addColorStop(0, 'rgba(20, 18, 16, 0.32)');
    grad.addColorStop(1, 'rgba(20, 18, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx, Math.random() * 60, sw, sh);
  }

  // Subtle grime speckles
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(18,22,20,${Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeCeilingTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#333638';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#1b1e20';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    const p = i * 64;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const r = 18 + Math.random() * 34;
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    g.addColorStop(0, 'rgba(18, 16, 14, 0.48)');
    g.addColorStop(1, 'rgba(18, 16, 14, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeDoorTexture(color: string, stripeColor: string, maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  // Reinforced upper vision slit frame
  ctx.fillStyle = '#0e1418';
  ctx.fillRect(88, 36, 80, 72);
  ctx.strokeStyle = '#606870';
  ctx.lineWidth = 4;
  ctx.strokeRect(88, 36, 80, 72);
  // Hazard band
  ctx.fillStyle = stripeColor;
  ctx.fillRect(16, 164, size - 32, 18);
  // Push plate
  ctx.fillStyle = '#737c86';
  ctx.fillRect(28, 130, 32, 76);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeBloodDecalTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 12; i++) {
    const x = 128 + (Math.random() - 0.5) * 90;
    const y = 128 + (Math.random() - 0.5) * 90;
    const r = 12 + Math.random() * 42;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(92, 14, 14, 0.85)');
    g.addColorStop(0.65, 'rgba(64, 10, 10, 0.62)');
    g.addColorStop(1, 'rgba(40, 6, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.30)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeExitSignTexture(
  label: string,
  bgColor: string,
  fgColor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fgColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);
  ctx.fillStyle = fgColor;
  ctx.font = 'bold 124px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = fgColor;
  ctx.shadowBlur = 18;
  ctx.fillText(label, c.width / 2, c.height / 2 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createHospitalMaterials(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): HospitalMaterials {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const floorMaps = makeFloorTileTexture(maxAniso, 16, 16);
  const concreteMap = makeConcreteTexture(maxAniso, 6);
  const plasterMap = makeHospitalWallTexture(maxAniso, 'plaster');
  const labWallMap = makeHospitalWallTexture(maxAniso, 'lab');
  const secretWallMap = makeHospitalWallTexture(maxAniso, 'secret');
  const ceilingMap = makeCeilingTexture(maxAniso);
  const doorSteelMap = makeDoorTexture('#3c464d', '#4f5d66', maxAniso);
  const doorLockedMap = makeDoorTexture('#4a3535', '#9e2a2b', maxAniso);
  const doorLabMap = makeDoorTexture('#2b3b44', '#2a9d8f', maxAniso);
  const bloodMap = makeBloodDecalTexture();
  const shadowMap = makeContactShadowTexture();
  const exitRedTex = makeExitSignTexture('EXIT', '#220606', '#ff3b3b', maxAniso);

  const textures: THREE.Texture[] = [
    floorMaps.map,
    floorMaps.roughnessMap,
    concreteMap,
    plasterMap,
    labWallMap,
    secretWallMap,
    ceilingMap,
    doorSteelMap,
    doorLockedMap,
    doorLabMap,
    bloodMap,
    shadowMap,
    exitRedTex,
  ];

  const floorTile = new THREE.MeshStandardMaterial({
    map: floorMaps.map,
    roughnessMap: floorMaps.roughnessMap,
    roughness: 0.62,
    metalness: 0.16,
  });

  const floorConcrete = new THREE.MeshStandardMaterial({
    map: concreteMap,
    roughness: 0.92,
    metalness: 0.04,
  });

  const wallPlaster = new THREE.MeshStandardMaterial({
    map: plasterMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const wallLab = new THREE.MeshStandardMaterial({
    map: labWallMap,
    roughness: 0.62,
    metalness: 0.35,
  });

  const wallSecret = new THREE.MeshStandardMaterial({
    map: secretWallMap,
    roughness: 0.9,
    metalness: 0.04,
  });

  const ceiling = new THREE.MeshStandardMaterial({
    map: ceilingMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  const doorSteel = new THREE.MeshStandardMaterial({
    map: doorSteelMap,
    roughness: 0.5,
    metalness: 0.65,
  });

  const doorLocked = new THREE.MeshStandardMaterial({
    map: doorLockedMap,
    roughness: 0.55,
    metalness: 0.55,
  });

  const doorLab = new THREE.MeshStandardMaterial({
    map: doorLabMap,
    roughness: 0.42,
    metalness: 0.72,
  });

  const metalDark = new THREE.MeshStandardMaterial({
    color: 0x2a3038,
    roughness: 0.46,
    metalness: 0.82,
  });

  const metalChrome = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    roughness: 0.22,
    metalness: 0.92,
  });

  const fabricBed = new THREE.MeshStandardMaterial({
    color: 0x4b534f,
    roughness: 0.95,
    metalness: 0.0,
  });

  const fabricPillow = new THREE.MeshStandardMaterial({
    color: 0x7b7f7c,
    roughness: 0.92,
    metalness: 0.0,
  });

  const bloodDecal = new THREE.MeshStandardMaterial({
    map: bloodMap,
    transparent: true,
    opacity: 0.82,
    roughness: 0.35,
    metalness: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const glassPod = new THREE.MeshPhysicalMaterial({
    color: 0x7bc8c4,
    roughness: 0.14,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.9,
    depthWrite: false,
    ior: 1.48,
    thickness: 0.4,
  });

  const glowLab = new THREE.MeshStandardMaterial({
    color: 0x2e6f73,
    emissive: 0x3ec6cf,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.1,
  });

  const glowExit = new THREE.MeshStandardMaterial({
    color: 0x20593c,
    emissive: 0x34d399,
    emissiveIntensity: 2.0,
    roughness: 0.3,
  });

  const glowExitRed = new THREE.MeshStandardMaterial({
    map: exitRedTex,
    emissiveMap: exitRedTex,
    color: 0xffffff,
    emissive: 0xff2b2b,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const glowWarning = new THREE.MeshStandardMaterial({
    color: 0x6b1d1d,
    emissive: 0xe03e3e,
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const materials: THREE.Material[] = [
    floorTile,
    floorConcrete,
    wallPlaster,
    wallLab,
    wallSecret,
    ceiling,
    doorSteel,
    doorLocked,
    doorLab,
    metalDark,
    metalChrome,
    fabricBed,
    fabricPillow,
    bloodDecal,
    glassPod,
    glowLab,
    glowExit,
    glowExitRed,
    glowWarning,
    contactShadow,
  ];

  return {
    floorTile,
    floorConcrete,
    wallPlaster,
    wallLab,
    wallSecret,
    ceiling,
    doorSteel,
    doorLocked,
    doorLab,
    metalDark,
    metalChrome,
    fabricBed,
    fabricPillow,
    bloodDecal,
    glassPod,
    glowLab,
    glowExit,
    glowExitRed,
    glowWarning,
    contactShadow,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
