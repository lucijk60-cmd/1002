import * as THREE from 'three';
import { buildDetailedWeaponMesh } from './weaponModels';

export type LobbySlotStatus = 'empty' | 'occupied' | 'ready' | 'local';

export interface BangladeshLobbyRig {
  group: THREE.Group;
  daisCenter: THREE.Vector3;
  squadSlots: THREE.Vector3[];
  setSlotStates: (states: LobbySlotStatus[]) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds an open-air 3D Bangladesh Riverside Survivor Base lobby overlooking the
 * Padma River and a distant steel-truss Padma Bridge silhouette.
 * No dark hospital corridor — clean daylight/mood-lit tactical showcase environment.
 */
export function buildBangladeshLobby(maxAniso = 4): BangladeshLobbyRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // Procedural Canvas PBR texture builders (zero external 404s!)
  const makeTex = (size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, srgb = true, rx = 1, ry = 1) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    draw(ctx, size);
    const t = track(new THREE.CanvasTexture(c));
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = Math.min(8, Math.max(1, maxAniso));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };

  const asphaltColor = makeTex(512, (ctx, s) => {
    ctx.fillStyle = '#252a30';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6500; i++) {
      const g = 28 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgba(${g},${g + 2},${g + 5},0.32)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
    // Subtle weathered puddle patches
    for (let i = 0; i < 7; i++) {
      const px = Math.random() * s, py = Math.random() * s, r = 34 + Math.random() * 68;
      const grd = ctx.createRadialGradient(px, py, 6, px, py, r);
      grd.addColorStop(0, 'rgba(14,18,22,0.55)');
      grd.addColorStop(1, 'rgba(14,18,22,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }, true, 2, 2);

  const asphaltRough = makeTex(512, (ctx, s) => {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, s, s);
    // Wet glossy puddles (darker roughness = shinier reflection)
    for (let i = 0; i < 7; i++) {
      const px = Math.random() * s, py = Math.random() * s, r = 38 + Math.random() * 66;
      const grd = ctx.createRadialGradient(px, py, 6, px, py, r);
      grd.addColorStop(0, 'rgba(28,28,28,0.92)');
      grd.addColorStop(0.65, 'rgba(70,70,70,0.5)');
      grd.addColorStop(1, 'rgba(212,212,212,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  }, false, 2, 2);

  const brickColor = makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#473c35';
    ctx.fillRect(0, 0, s, s);
    const rows = 8, cols = 4, bh = s / rows, bw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const j = Math.floor(Math.random() * 24 - 12);
        ctx.fillStyle = `rgb(${128 + j},${68 + Math.floor(j * 0.6)},${52 + Math.floor(j * 0.5)})`;
        ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  }, true, 2, 1.5);

  const brickBump = makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, s, s);
    const rows = 8, cols = 4, bh = s / rows, bw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.fillStyle = '#ddd';
        ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
  }, false, 2, 1.5);

  const tinBump = makeTex(256, (ctx, s) => {
    for (let x = 0; x < s; x++) {
      const v = Math.floor(128 + Math.sin((x / s) * Math.PI * 24) * 115);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1, s);
    }
  }, false, 2, 1);

  const woodColor = makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#5a402c';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      const j = Math.floor(Math.random() * 18 - 9);
      ctx.fillStyle = `rgb(${90 + j},${64 + j},${44 + j})`;
      ctx.fillRect(0, y + 1, s, 30);
      ctx.fillStyle = 'rgba(20,12,6,0.55)';
      ctx.fillRect(0, y, s, 2);
      for (let k = 0; k < 28; k++) {
        ctx.fillStyle = `rgba(38,24,14,${0.12 + Math.random() * 0.16})`;
        ctx.fillRect(0, y + Math.random() * 30, s, 1);
      }
    }
  }, true, 1, 2);

  const grassColor = makeTex(512, (ctx, s) => {
    ctx.fillStyle = '#2d4d2a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4800; i++) {
      const g = 62 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgba(${34 + Math.floor(Math.random() * 20)},${g},${28 + Math.floor(Math.random() * 18)},0.45)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3 + Math.random() * 5, 2 + Math.random() * 4);
    }
  }, true, 4, 4);

  const sandColor = makeTex(256, (ctx, s) => {
    ctx.fillStyle = '#8f7d60';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 3200; i++) {
      const j = Math.floor(Math.random() * 30 - 15);
      ctx.fillStyle = `rgba(${145 + j},${126 + j},${96 + j},0.42)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 2);
    }
  }, true, 5, 2);

  // Soft radial contact shadow decal texture
  const shadowTex = makeTex(128, (ctx, s) => {
    const grd = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.62)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, s, s);
  }, true, 1, 1);
  const contactMat = track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));

  // Dais sits at (0, 0, 0) so the live customized survivor stands cleanly on Y = 0.24
  const daisTopY = 0.24;
  const daisCenter = new THREE.Vector3(0, daisTopY, 0);

  // Shared PBR Materials
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x62696f, map: asphaltColor, roughness: 0.78, metalness: 0.08 }));
  const darkConcreteMat = track(new THREE.MeshStandardMaterial({ color: 0x3b4045, map: asphaltColor, roughness: 0.86, metalness: 0.06 }));
  const asphaltMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: asphaltColor, roughnessMap: asphaltRough, roughness: 0.9, metalness: 0.14 }));
  const grassMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassColor, roughness: 0.94, metalness: 0.02 }));
  const sandMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: sandColor, roughness: 0.95, metalness: 0.02 }));
  const rustSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4b40, roughness: 0.62, metalness: 0.68 }));
  const bridgeSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x8f9aa3, roughness: 0.44, metalness: 0.78 }));
  const tinRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x4b6878, bumpMap: tinBump, bumpScale: 0.08, roughness: 0.48, metalness: 0.65 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickColor, bumpMap: brickBump, bumpScale: 0.06, roughness: 0.92, metalness: 0.04 }));
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodColor, roughness: 0.86, metalness: 0.02 }));
  const sandbagMat = track(new THREE.MeshStandardMaterial({ color: 0x8a7d60, map: sandColor, roughness: 0.96, metalness: 0.02 }));
  const barkMat = track(new THREE.MeshStandardMaterial({ color: 0x544333, roughness: 0.94, metalness: 0.02 }));
  const palmLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x2e6632, roughness: 0.7, metalness: 0.04, side: THREE.DoubleSide }));
  const canopyMat = track(new THREE.MeshStandardMaterial({ color: 0x24522a, roughness: 0.78, metalness: 0.02 }));
  const yellowPaint = track(new THREE.MeshStandardMaterial({ color: 0xd4a437, roughness: 0.68, metalness: 0.12 }));
  const glassTint = track(new THREE.MeshPhysicalMaterial({ color: 0x16242f, roughness: 0.08, metalness: 0.3, clearcoat: 1.0, clearcoatRoughness: 0.06, transparent: true, opacity: 0.82 }));
  const suvBodyMat = track(new THREE.MeshPhysicalMaterial({ color: 0x2d3a30, roughness: 0.42, metalness: 0.42, clearcoat: 0.65, clearcoatRoughness: 0.28 }));
  const tireMat = track(new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.95, metalness: 0.04 }));
  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.24, metalness: 0.9 }));
  const headlightMat = track(new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xffe4a0, emissiveIntensity: 2.2 }));
  const beaconMat = track(new THREE.MeshStandardMaterial({ color: 0xff4238, emissive: 0xff2218, emissiveIntensity: 2.4 }));
  const fireMat = track(new THREE.MeshBasicMaterial({ color: 0xffa03b }));

  // === 1. RIVERSIDE OUTPOST GROUND & BANK (Y = 0.0 sloping into river at -Z) ===
  const compoundGround = new THREE.Mesh(track(new THREE.CylinderGeometry(20, 26, 1.4, 32)), grassMat);
  compoundGround.position.set(0, -0.7, 3.5);
  compoundGround.receiveShadow = true;
  group.add(compoundGround);

  // Sandy riverbank strip overlooking Padma River (-Z side)
  const bankStrip = new THREE.Mesh(track(new THREE.BoxGeometry(44, 0.36, 9)), sandMat);
  bankStrip.position.set(0, -0.18, -12.5);
  bankStrip.rotation.x = 0.08;
  bankStrip.receiveShadow = true;
  group.add(bankStrip);

  // Paved courtyard pad + segmented concrete curb rim stones
  const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(9.2, 9.5, 0.06, 32)), asphaltMat);
  pad.position.set(0, 0.02, 0.5);
  pad.receiveShadow = true;
  group.add(pad);
  const curbGeo = track(new THREE.BoxGeometry(1.15, 0.18, 0.34));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const curb = new THREE.Mesh(curbGeo, i % 3 === 0 ? yellowPaint : concreteMat);
    curb.position.set(Math.sin(a) * 9.35, 0.09, 0.5 + Math.cos(a) * 9.35);
    curb.rotation.y = a;
    curb.castShadow = true;
    curb.receiveShadow = true;
    group.add(curb);
  }

  // === 2. WIDE SYMMETRIC 4-SLOT FREE FIRE-STYLE SQUAD PODIUM ===
  // All 4 positions stand side-by-side facing the camera directly in the CENTER of the screen,
  // visible cleanly from head to feet with zero overlap or cut-offs.
  const squadSlots: THREE.Vector3[] = [
    new THREE.Vector3(-2.34, daisTopY, 0.08),
    new THREE.Vector3(-0.78, daisTopY, 0.34),
    new THREE.Vector3(0.78, daisTopY, 0.34),
    new THREE.Vector3(2.34, daisTopY, 0.08),
  ];

  // Wide curved dark stone/concrete showcase platform centered at (0, 0, 0.1)
  const daisBase = new THREE.Mesh(track(new THREE.CylinderGeometry(4.4, 4.78, daisTopY, 44)), darkConcreteMat);
  daisBase.scale.set(1.16, 1, 0.62);
  daisBase.position.set(0, daisTopY * 0.5, 0.08);
  daisBase.receiveShadow = true;
  daisBase.castShadow = true;
  group.add(daisBase);

  const daisTop = new THREE.Mesh(track(new THREE.CylinderGeometry(4.18, 4.24, 0.04, 44)), concreteMat);
  daisTop.scale.set(1.16, 1, 0.62);
  daisTop.position.set(0, daisTopY - 0.01, 0.08);
  daisTop.receiveShadow = true;
  group.add(daisTop);

  // Subtle gold/muted-amber outer stage trim
  const daisRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.06, 4.16, 48)),
    track(new THREE.MeshBasicMaterial({ color: 0xd4a437, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }))
  );
  daisRing.rotation.x = -Math.PI / 2;
  daisRing.scale.set(1.16, 0.62, 1);
  daisRing.position.set(0, daisTopY + 0.014, 0.08);
  group.add(daisRing);

  // Subtle front red tactical warning accent strip on stage edge
  const accentArc = new THREE.Mesh(
    track(new THREE.RingGeometry(3.86, 3.92, 32, 1, Math.PI * 0.15, Math.PI * 0.7)),
    track(new THREE.MeshBasicMaterial({ color: 0xc23030, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }))
  );
  accentArc.rotation.x = -Math.PI / 2;
  accentArc.scale.set(1.16, 0.62, 1);
  accentArc.position.set(0, daisTopY + 0.015, 0.08);
  group.add(accentArc);

  // Individual tactical standing rings for each of the 4 real squad slots
  const slotRingMats: THREE.MeshBasicMaterial[] = [];
  const slotInnerMats: THREE.MeshBasicMaterial[] = [];
  squadSlots.forEach((slotPos, idx) => {
    const outerMat = track(
      new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xf59e0b : 0x64748b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: idx === 0 ? 0.82 : 0.36,
      })
    );
    const innerMat = track(
      new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0xf59e0b : 0x334155,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: idx === 0 ? 0.14 : 0.05,
      })
    );
    const outer = new THREE.Mesh(track(new THREE.RingGeometry(0.62, 0.72, 32)), outerMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(slotPos.x, daisTopY + 0.018, slotPos.z);
    const inner = new THREE.Mesh(track(new THREE.CircleGeometry(0.62, 32)), innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(slotPos.x, daisTopY + 0.016, slotPos.z);
    group.add(outer, inner);
    slotRingMats.push(outerMat);
    slotInnerMats.push(innerMat);
  });

  const setSlotStates = (states: LobbySlotStatus[]) => {
    slotRingMats.forEach((mat, i) => {
      const st = states[i] ?? 'empty';
      const inner = slotInnerMats[i];
      if (st === 'local') {
        mat.color.setHex(0xf59e0b);
        mat.opacity = 0.88;
        inner.color.setHex(0xf59e0b);
        inner.opacity = 0.16;
      } else if (st === 'ready') {
        mat.color.setHex(0x10b981);
        mat.opacity = 0.86;
        inner.color.setHex(0x10b981);
        inner.opacity = 0.16;
      } else if (st === 'occupied') {
        mat.color.setHex(0xeab308);
        mat.opacity = 0.72;
        inner.color.setHex(0xeab308);
        inner.opacity = 0.11;
      } else {
        mat.color.setHex(0x64748b);
        mat.opacity = 0.28;
        inner.color.setHex(0x334155);
        inner.opacity = 0.04;
      }
    });
  };

  // Subtle perimeter puck lights on stage edge
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const lamp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.095, 0.055, 8)), yellowPaint);
    lamp.position.set(Math.cos(a) * 4.78, daisTopY + 0.02, 0.08 + Math.sin(a) * 2.58);
    group.add(lamp);
  }

  // === 2B. HAUNTED BANGLADESHI ZAMINDAR MANSION FACADE (Background centerpiece!) ===
  const mansion = new THREE.Group();
  mansion.position.set(0, 0, -9.2);
  const mansionPlasterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4338, map: brickColor, bumpMap: brickBump, bumpScale: 0.07, roughness: 0.94, metalness: 0.04 })
  );
  const trimStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.9, metalness: 0.06 }));
  const lanternGlowMat = track(new THREE.MeshStandardMaterial({ color: 0xffc66d, emissive: 0xff8a2b, emissiveIntensity: 2.8 }));
  const darkVoidMat = track(new THREE.MeshBasicMaterial({ color: 0x090b0f }));

  // Raised stone plinth + central entrance stairs
  const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(17.5, 0.75, 5.2)), trimStoneMat);
  plinth.position.set(0, 0.375, 0);
  plinth.receiveShadow = true;
  mansion.add(plinth);
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(5.6 + st * 0.5, 0.22, 0.55)), darkConcreteMat);
    step.position.set(0, 0.11 + (2 - st) * 0.21, 2.75 + st * 0.48);
    step.receiveShadow = true;
    mansion.add(step);
  }

  // Main two-story colonial brick structure
  const mainWall = new THREE.Mesh(track(new THREE.BoxGeometry(16.4, 7.6, 4.0)), mansionPlasterMat);
  mainWall.position.set(0, 4.55, -0.5);
  mainWall.castShadow = true;
  mainWall.receiveShadow = true;
  mansion.add(mainWall);

  // Horizontal cornice bands & weathered roof parapet
  [4.35, 8.35].forEach((cy) => {
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(17.2, 0.36, 4.65)), trimStoneMat);
    band.position.set(0, cy, -0.35);
    mansion.add(band);
  });
  const pediment = new THREE.Mesh(track(new THREE.BoxGeometry(6.2, 1.35, 0.55)), mansionPlasterMat);
  pediment.position.set(0, 9.15, 1.55);
  mansion.add(pediment);

  // Grand arched front doorway + recessed windows (ground + upper floor)
  const doorway = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 3.2, 0.2)), darkVoidMat);
  doorway.position.set(0, 2.35, 1.52);
  mansion.add(doorway);
  const windowXs = [-5.6, -3.1, 3.1, 5.6];
  windowXs.forEach((wx, idx) => {
    // Ground floor arched dark window
    const gw = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 2.15, 0.18)), darkVoidMat);
    gw.position.set(wx, 2.55, 1.52);
    mansion.add(gw);
    // Upper floor window (one subtly lit amber for haunting focal depth)
    const uwMat = idx === 1 ? track(new THREE.MeshBasicMaterial({ color: 0x6b3a18 })) : darkVoidMat;
    const uw = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 1.95, 0.18)), uwMat);
    uw.position.set(wx, 6.25, 1.52);
    mansion.add(uw);
  });
  const centerUpperWin = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 2.1, 0.18)), darkVoidMat);
  centerUpperWin.position.set(0, 6.3, 1.52);
  mansion.add(centerUpperWin);

  // 6 classic Bengali colonial veranda columns supporting upper balcony
  [-6.9, -4.3, -1.75, 1.75, 4.3, 6.9].forEach((px) => {
    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.3, 3.65, 10)), trimStoneMat);
    col.position.set(px, 2.55, 2.22);
    col.castShadow = true;
    mansion.add(col);
    const upperCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 3.8, 10)), trimStoneMat);
    upperCol.position.set(px, 6.45, 2.22);
    upperCol.castShadow = true;
    mansion.add(upperCol);
  });

  // Upper veranda iron railing
  const railBar = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.08, 0.08)), rustSteelMat);
  railBar.position.set(0, 5.25, 2.25);
  mansion.add(railBar);

  // Twin hanging flickering courtyard oil lanterns flanking the mansion entrance
  const mansionLanternLights: THREE.PointLight[] = [];
  [-2.05, 2.05].forEach((lx) => {
    const lampBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.34, 0.24)), lanternGlowMat);
    lampBox.position.set(lx, 3.3, 2.52);
    mansion.add(lampBox);
    const pt = new THREE.PointLight(0xff8e2e, 14, 15, 1.6);
    pt.position.set(lx, 3.2, 2.95);
    mansion.add(pt);
    mansionLanternLights.push(pt);
  });

  // Ambient eerie muted crimson interior hallway glow behind main mansion door
  const crimsonDoorLight = new THREE.PointLight(0x9e2424, 9, 10, 1.7);
  crimsonDoorLight.position.set(0, 2.4, 1.25);
  mansion.add(crimsonDoorLight);
  group.add(mansion);

  // === 3. DETAILED ARMORED TACTICAL SUV (Left-rear framing!) ===
  const suv = new THREE.Group();
  suv.position.set(-5.2, 0.04, -2.6);
  suv.rotation.y = 0.62;

  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.62, 4.5)), suvBodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  suv.add(chassis);

  const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.24, 1.38)), suvBodyMat);
  hood.position.set(0, 1.08, -1.45);
  hood.rotation.x = 0.06;
  hood.castShadow = true;
  suv.add(hood);

  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, 0.78, 2.55)), suvBodyMat);
  cabin.position.set(0, 1.4, 0.42);
  cabin.castShadow = true;
  suv.add(cabin);

  // Tinted windshield + side windows
  const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.56, 0.08)), glassTint);
  windshield.position.set(0, 1.42, -0.88);
  windshield.rotation.x = -0.25;
  const rearWin = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.5, 0.08)), glassTint);
  rearWin.position.set(0, 1.42, 1.72);
  const sideWinL = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.44, 2.1)), glassTint);
  sideWinL.position.set(-0.98, 1.46, 0.45);
  const sideWinR = sideWinL.clone();
  sideWinR.position.x = 0.98;
  suv.add(windshield, rearWin, sideWinL, sideWinR);

  // Roof rack + spare tire + front bullbar
  const rack = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.08, 1.9)), rustSteelMat);
  rack.position.set(0, 1.84, 0.45);
  const bullbar = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.42, 0.14)), darkConcreteMat);
  bullbar.position.set(0, 0.78, -2.32);
  const spare = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16)), tireMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.15, 2.34);
  suv.add(rack, bullbar, spare);

  // Headlights
  [-0.72, 0.72].forEach((hx) => {
    const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.08)), headlightMat);
    hl.position.set(hx, 0.9, -2.26);
    suv.add(hl);
  });

  // 4 detailed wheels with alloy rims
  const wheelGeo = track(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 18));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12));
  rimGeo.rotateZ(Math.PI / 2);
  [
    [-1.06, 0.44, -1.42],
    [1.06, 0.44, -1.42],
    [-1.06, 0.44, 1.38],
    [1.06, 0.44, 1.38],
  ].forEach(([wx, wy, wz]) => {
    const t = new THREE.Mesh(wheelGeo, tireMat);
    t.position.set(wx, wy, wz);
    t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(wx, wy, wz);
    suv.add(t, r);
  });
  group.add(suv);

  // Warm headlight pool spilling gently across courtyard
  const suvLight = new THREE.SpotLight(0xffe7b3, 18, 16, 0.55, 0.6, 1.4);
  suvLight.position.set(-4.1, 1.1, -0.8);
  suvLight.target.position.set(0.2, 0.2, 0.2);
  group.add(suvLight, suvLight.target);

  // === 4. WEAPON DISPLAY RACK & CRATES (Right side framing!) ===
  const rackGroup = new THREE.Group();
  rackGroup.position.set(4.5, 0.04, -1.6);
  rackGroup.rotation.y = -0.58;
  const rackBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.16, 0.85)), woodMat);
  rackBase.position.y = 0.08;
  const rackBack = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 1.85, 0.12)), darkConcreteMat);
  rackBack.position.set(0, 1.0, 0.28);
  rackBack.castShadow = true;
  const rackRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.08, 1.1)), tinRoofMat);
  rackRoof.position.set(0, 1.98, 0.05);
  rackRoof.rotation.x = 0.08;
  rackGroup.add(rackBase, rackBack, rackRoof);

  // Mount 3 detailed composite firearms on display
  const displayGuns = [
    { id: 'ash_carbine', color: 0x3a4046, accent: 0xc2410c, len: 0.55, y: 1.42, atts: ['scope', 'grip'] as const },
    { id: 'raven_sniper', color: 0x2f3439, accent: 0x67e8f9, len: 0.78, y: 1.02, atts: ['scope', 'silencer'] as const },
    { id: 'grim_shotty', color: 0x4b423b, accent: 0xb91c1c, len: 0.52, y: 0.62, atts: ['extended_mag'] as const },
  ];
  displayGuns.forEach((dg) => {
    const gun = buildDetailedWeaponMesh(dg.id, dg.color, dg.accent, dg.len, false, [...dg.atts]);
    gun.rotation.y = Math.PI / 2;
    gun.position.set(0.22, dg.y, 0.14);
    gun.scale.setScalar(1.3);
    rackGroup.add(gun);
  });

  // Ammo crates beside rack
  const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.52, 0.62)), suvBodyMat);
  crate.position.set(-1.65, 0.26, 0.05);
  crate.castShadow = true;
  rackGroup.add(crate);
  group.add(rackGroup);

  // === 5. BANGLADESH TIN-ROOF GUARD SHACK & RADIO TOWER ===
  const shack = new THREE.Group();
  shack.position.set(7.6, 0.02, 4.2);
  shack.rotation.y = -0.78;
  const sWalls = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 2.7, 3.6)), brickMat);
  sWalls.position.y = 1.35;
  sWalls.castShadow = true;
  sWalls.receiveShadow = true;
  const sWindow = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.85, 0.12)), glassTint);
  sWindow.position.set(-0.6, 1.55, -1.8);
  const sRoof = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 0.14, 4.3)), tinRoofMat);
  sRoof.position.y = 2.86;
  sRoof.rotation.x = 0.12;
  sRoof.castShadow = true;
  shack.add(sWalls, sWindow, sRoof);
  group.add(shack);

  // Tactical field generator prop beside the guard shack (tubular frame, glowing gauge, spinning fan)
  const genGroup = new THREE.Group();
  genGroup.position.set(5.1, 0.04, 3.0);
  genGroup.rotation.y = -0.95;
  const genBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.35, 0.78, 0.82)), yellowPaint);
  genBody.position.y = 0.42;
  genBody.castShadow = true;
  genBody.receiveShadow = true;
  const genFrameTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.46, 0.08, 0.92)), rustSteelMat);
  genFrameTop.position.y = 0.86;
  const genSkidL = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.08, 0.14)), darkConcreteMat);
  genSkidL.position.set(0, 0.04, -0.34);
  const genSkidR = genSkidL.clone();
  genSkidR.position.z = 0.34;
  const genMeter = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.24, 0.14)),
    track(new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.4 }))
  );
  genMeter.position.set(0.45, 0.58, 0.415);
  const genFan = new THREE.Group();
  genFan.position.set(-0.26, 0.46, 0.42);
  const genFanHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8)), rustSteelMat);
  genFanHub.rotation.x = Math.PI / 2;
  genFan.add(genFanHub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.36, 0.025)), darkConcreteMat);
    blade.rotation.z = (b / 4) * Math.PI * 2;
    genFan.add(blade);
  }
  const genExhaust = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 8)), rustSteelMat);
  genExhaust.position.set(-0.52, 1.05, -0.2);
  genGroup.add(genBody, genFrameTop, genSkidL, genSkidR, genMeter, genFan, genExhaust);
  group.add(genGroup);

  // Radio mast with red aviation warning beacon
  const mastX = 8.4, mastZ = -4.2;
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.28, 12.5, 6)), rustSteelMat);
  mast.position.set(mastX, 6.25, mastZ);
  mast.castShadow = true;
  group.add(mast);
  const beaconMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 10, 8)), beaconMat);
  beaconMesh.position.set(mastX, 12.6, mastZ);
  group.add(beaconMesh);
  const beaconLight = new THREE.PointLight(0xff3b30, 8, 14, 2);
  beaconLight.position.set(mastX, 12.5, mastZ);
  group.add(beaconLight);

  // Sandbag barricade arc overlooking the river
  for (let i = -5; i <= 5; i++) {
    const a = (i / 6) * 0.72;
    const bag = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.42, 0.48)), sandbagMat);
    bag.position.set(Math.sin(a) * 10.5, 0.21, -Math.cos(a) * 9.5);
    bag.rotation.y = a;
    bag.castShadow = true;
    bag.receiveShadow = true;
    group.add(bag);
    if (i % 2 === 0) {
      const topBag = bag.clone();
      topBag.position.y = 0.58;
      group.add(topBag);
    }
  }

  // Flickering campfire barrel
  const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.92, 14)), rustSteelMat);
  barrel.position.set(2.9, 0.46, 2.3);
  barrel.castShadow = true;
  group.add(barrel);
  const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.65, 8)), fireMat);
  flame.position.set(2.9, 1.05, 2.3);
  group.add(flame);
  const fireLight = new THREE.PointLight(0xff8c2b, 14, 15, 1.8);
  fireLight.position.set(2.9, 1.5, 2.3);
  group.add(fireLight);

  // Fluttering Bangladesh-inspired tactical outpost flag
  const flagPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.055, 6.2, 8)), rustSteelMat);
  flagPole.position.set(-7.8, 3.1, -6.5);
  flagPole.castShadow = true;
  group.add(flagPole);
  const flagGeo = track(new THREE.PlaneGeometry(2.1, 1.25, 10, 4));
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 80;
  const fctx = flagCanvas.getContext('2d');
  if (fctx) {
    fctx.fillStyle = '#0f5c43';
    fctx.fillRect(0, 0, 128, 80);
    fctx.fillStyle = '#c82d32';
    fctx.beginPath();
    fctx.arc(58, 40, 22, 0, Math.PI * 2);
    fctx.fill();
  }
  const flagTex = track(new THREE.CanvasTexture(flagCanvas));
  const flagMat = track(new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.85, side: THREE.DoubleSide }));
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(-6.75, 5.5, -6.5);
  group.add(flagMesh);

  // Wooden dock & traditional Bangladesh boat floating at riverside
  const dock = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, 7.5)), woodMat);
  dock.position.set(-2.5, 0.14, -17.5);
  dock.receiveShadow = true;
  group.add(dock);
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.45, 4.8)), woodMat);
  hull.position.y = 0.2;
  const canopy = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.75, 2.0, 10, 1, false, 0, Math.PI)), tinRoofMat);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 0.55, 0);
  boat.add(hull, canopy);
  boat.position.set(1.8, -0.05, -21.5);
  boat.rotation.y = 0.45;
  group.add(boat);

  // === 6. DISTANT PADMA BRIDGE STEEL-TRUSS SILHOUETTE (Iconic Bangladesh Horizon!) ===
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 0, -78);
  bridgeGroup.rotation.y = 0.08;
  const bridgeDeck = new THREE.Mesh(track(new THREE.BoxGeometry(180, 1.4, 8)), darkConcreteMat);
  bridgeDeck.position.y = 8.5;
  bridgeGroup.add(bridgeDeck);
  for (let bx = -75; bx <= 75; bx += 25) {
    const pier = new THREE.Mesh(track(new THREE.CylinderGeometry(1.4, 2.2, 12, 8)), concreteMat);
    pier.position.set(bx, 3.0, 0);
    bridgeGroup.add(pier);
    if (bx < 75) {
      // Steel truss diagonal framing + upper chord steel beam + arch curve rib
      const topChord = new THREE.Mesh(track(new THREE.BoxGeometry(25.2, 0.55, 0.6)), bridgeSteelMat);
      topChord.position.set(bx + 12.5, 14.8, -3.4);
      bridgeGroup.add(topChord);
      for (let t = 0; t < 3; t++) {
        const tx = bx + 4 + t * 8;
        const trussL = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 6.4, 0.38)), bridgeSteelMat);
        trussL.position.set(tx, 11.8, -3.4);
        trussL.rotation.z = 0.42;
        const trussR = trussL.clone();
        trussR.rotation.z = -0.42;
        trussR.position.x = tx + 3.2;
        bridgeGroup.add(trussL, trussR);
      }
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, 9.2, 3.6),
        new THREE.Vector3(bx + 12.5, 16.2, 3.6),
        new THREE.Vector3(bx + 25, 9.2, 3.6),
      ]);
      const archRib = new THREE.Mesh(track(new THREE.TubeGeometry(archCurve, 12, 0.24, 6, false)), bridgeSteelMat);
      bridgeGroup.add(archRib);
    }
    // Bridge deck sodium lamps mounted on slender poles
    const lampPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.14, 2.8, 6)), bridgeSteelMat);
    lampPole.position.set(bx, 10.2, 4.1);
    const lampGlow = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 6, 6)), headlightMat);
    lampGlow.position.set(bx, 11.6, 4.1);
    bridgeGroup.add(lampPole, lampGlow);
  }
  group.add(bridgeGroup);

  // === 7. TROPICAL BANGLADESH PALM & BANYAN TREES FRAMING THE COMPOUND ===
  const addPalm = (x: number, z: number, height: number, lean: number, rot: number) => {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.y = rot;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * 0.4, height * 0.45, 0),
      new THREE.Vector3(lean, height, 0),
    ]);
    const trunk = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 10, 0.22, 7, false)), barkMat);
    trunk.castShadow = true;
    p.add(trunk);
    const crown = new THREE.Group();
    crown.position.set(lean, height, 0);
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2;
      const frond = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.05, 3.6)), palmLeafMat);
      frond.position.set(Math.sin(a) * 1.65, 0.1 - (f % 2) * 0.28, Math.cos(a) * 1.65);
      frond.rotation.y = a;
      frond.rotation.x = 0.28 + (f % 2) * 0.18;
      crown.add(frond);
    }
    p.add(crown);
    group.add(p);
  };

  addPalm(-10.8, -5.5, 9.2, 1.4, 0.8);
  addPalm(-12.5, 1.8, 10.6, 1.1, -0.4);
  addPalm(11.2, -5.2, 9.8, 1.6, -2.1);
  addPalm(12.8, 0.5, 8.6, 1.2, 2.7);
  addPalm(-4.2, -10.4, 8.4, 1.3, 0.2);

  // Lush banyan canopy silhouette behind compound
  [
    { x: -13.5, z: 8.5, r: 4.2, h: 7.4 },
    { x: 13.0, z: 9.2, r: 3.8, h: 6.8 },
    { x: 0.5, z: 14.5, r: 4.8, h: 8.2 },
  ].forEach((b) => {
    const tr = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.95, b.h * 0.6, 8)), barkMat);
    tr.position.set(b.x, b.h * 0.3, b.z);
    const cr = new THREE.Mesh(track(new THREE.IcosahedronGeometry(b.r, 1)), canopyMat);
    cr.scale.set(1.25, 0.72, 1.1);
    cr.position.set(b.x, b.h * 0.78, b.z);
    cr.castShadow = true;
    group.add(tr, cr);
  });

  // Contact grounding discs beneath dais, SUV, shack, and barrel
  const addShadowDisc = (x: number, y: number, z: number, sx: number, sz: number, rot = 0) => {
    const d = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), contactMat);
    d.rotation.x = -Math.PI / 2;
    d.rotation.z = rot;
    d.scale.set(sx, sz, 1);
    d.position.set(x, y, z);
    group.add(d);
  };
  addShadowDisc(0, 0.055, 0, 6.2, 6.2);
  addShadowDisc(-5.2, 0.06, -2.6, 3.6, 5.9, -0.62);
  addShadowDisc(7.6, 0.055, 4.2, 6.0, 5.1, 0.78);
  addShadowDisc(2.9, 0.055, 2.3, 1.5, 1.5);

  // Rising glowing campfire embers (real depth & motion)
  const emberCount = 28;
  const emberArr = new Float32Array(emberCount * 3);
  const emberSpeeds = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberArr[i * 3] = 2.9 + (Math.random() - 0.5) * 0.45;
    emberArr[i * 3 + 1] = 0.95 + Math.random() * 2.8;
    emberArr[i * 3 + 2] = 2.3 + (Math.random() - 0.5) * 0.45;
    emberSpeeds[i] = 0.65 + Math.random() * 0.95;
  }
  const emberGeo = track(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberArr, 3));
  const emberMat = track(new THREE.PointsMaterial({ color: 0xffb347, size: 0.1, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // Subtle drifting mist layer skimming above the Padma River
  const mistCount = 44;
  const mistArr = new Float32Array(mistCount * 3);
  for (let i = 0; i < mistCount; i++) {
    mistArr[i * 3] = (Math.random() - 0.5) * 84;
    mistArr[i * 3 + 1] = 0.8 + Math.random() * 3.2;
    mistArr[i * 3 + 2] = -24 - Math.random() * 52;
  }
  const mistGeo = track(new THREE.BufferGeometry());
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistArr, 3));
  const mistMat = track(new THREE.PointsMaterial({ color: 0xbcd4e6, size: 7.5, map: shadowTex, transparent: true, opacity: 0.08, depthWrite: false }));
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  group.add(mistPoints);

  // Crisp 3-point warm/cool studio showcase rig lighting all 4 full-body squad positions
  const daisKey = new THREE.SpotLight(0xffe8c7, 36, 24, 0.72, 0.55, 1.1);
  daisKey.position.set(3.4, 6.2, 5.8);
  daisKey.target.position.set(0, 1.0, 0.15);
  group.add(daisKey, daisKey.target);

  const daisFill = new THREE.PointLight(0x88b4d8, 12, 16, 1.4);
  daisFill.position.set(-4.6, 3.2, 4.4);
  group.add(daisFill);

  const daisRim = new THREE.PointLight(0x6bb8d9, 14, 14, 1.4);
  daisRim.position.set(0, 3.4, -3.2);
  group.add(daisRim);

  const baseFlagPos = flagGeo.attributes.position.array.slice() as Float32Array;
  let lastElapsed = 0;
  let lastFlagNormalTime = 0;

  const update = (elapsed: number) => {
    const dt = Math.min(0.08, Math.max(0.001, elapsed - lastElapsed));
    lastElapsed = elapsed;

    // Spin generator exhaust fan smoothly
    genFan.rotation.z -= dt * 11.5;

    // Flicker campfire & mansion colonial lanterns
    const f = 0.85 + Math.sin(elapsed * 14.5) * 0.12 + Math.cos(elapsed * 23.1) * 0.08;
    fireLight.intensity = 16 * f;
    flame.scale.set(0.9 + f * 0.18, 0.8 + f * 0.35, 0.9 + f * 0.18);
    mansionLanternLights.forEach((lt, i) => {
      const lf = 0.88 + Math.sin(elapsed * 9.5 + i * 2.1) * 0.11 + Math.cos(elapsed * 17.3 + i) * 0.06;
      lt.intensity = 14 * lf;
    });
    crimsonDoorLight.intensity = 7.5 + Math.sin(elapsed * 1.9) * 2.5;

    // Float embers upward with frame-rate independent swirl
    const ePos = emberGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < emberCount; i++) {
      let ey = ePos.getY(i) + dt * 1.15 * emberSpeeds[i];
      if (ey > 4.2) {
        ey = 0.95;
        ePos.setX(i, 2.9 + (Math.random() - 0.5) * 0.42);
        ePos.setZ(i, 2.3 + (Math.random() - 0.5) * 0.42);
      } else {
        ePos.setX(i, ePos.getX(i) + Math.sin(elapsed * 2.5 + i) * dt * 0.18);
      }
      ePos.setY(i, ey);
    }
    ePos.needsUpdate = true;

    // Slowly drift river mist across Padma River
    mistPoints.position.x = Math.sin(elapsed * 0.08) * 6.0;

    // Pulse radio tower warning beacon
    const pulse = Math.sin(elapsed * 3.1) > 0.35 ? 2.4 : 0.25;
    beaconLight.intensity = 9 * pulse;
    beaconMat.emissiveIntensity = pulse;

    // Gentle boat bob on Padma River
    boat.position.y = -0.04 + Math.sin(elapsed * 1.45) * 0.08;
    boat.rotation.z = Math.sin(elapsed * 1.1) * 0.04;
    boat.rotation.x = Math.cos(elapsed * 0.85) * 0.025;

    // Flutter flag cloth vertices & recompute vertex normals (throttled ~25Hz) so lighting ripples accurately
    const pos = flagGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const bx = baseFlagPos[i * 3];
      const by = baseFlagPos[i * 3 + 1];
      const pin = (bx + 1.05) / 2.1; // 0 at flagpole -> 1 at loose edge
      pos.setZ(i, Math.sin(elapsed * 4.5 - bx * 2.8 + by * 1.2) * 0.18 * pin);
    }
    pos.needsUpdate = true;
    if (elapsed - lastFlagNormalTime >= 0.04) {
      lastFlagNormalTime = elapsed;
      flagGeo.computeVertexNormals();
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, daisCenter, squadSlots, setSlotStates, update, dispose };
}
