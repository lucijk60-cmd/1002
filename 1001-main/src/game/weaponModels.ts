import * as THREE from 'three';
import type { AttachmentType } from './types';

/**
 * Detailed composite 3D weapon builders (8–14 distinct PBR parts per weapon).
 * Pivot sits at the pistol grip (-Z points down the barrel).
 */
export function buildDetailedWeaponMesh(
  weaponId: string,
  color: number,
  accentColor: number,
  barrelLength: number,
  isMelee = false,
  attachments: AttachmentType[] = []
): THREE.Group {
  const g = new THREE.Group();

  const gunmetalMat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.86 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x1b1f23, roughness: 0.72, metalness: 0.16 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x808b94, roughness: 0.24, metalness: 0.94 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: weaponId === 'exorcist_coil' ? accentColor : 0x000000,
    emissiveIntensity: weaponId === 'exorcist_coil' ? 1.55 : 0.0,
    roughness: 0.28,
    metalness: 0.74,
  });
  const opticGlass = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.7,
  });
  const reticleGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const laserLensMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const fiberSightMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  if (isMelee) {
    // Detailed Ritual Cleaver (wrapped hilt, brass guard, chamfered steel blade, crimson edge)
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.22, 10), polymerMat);
    hilt.rotation.x = Math.PI / 2;
    const gripWrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 12), accentMat);
    gripWrap1.position.set(0, 0, -0.04);
    const gripWrap2 = gripWrap1.clone();
    gripWrap2.position.z = 0.03;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), steelMat);
    pommel.position.set(0, 0, 0.12);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.032, 0.028), steelMat);
    guard.position.set(0, 0, -0.1);
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.04);
    bladeShape.lineTo(0.56, -0.065);
    bladeShape.lineTo(0.63, 0.012);
    bladeShape.lineTo(0.52, 0.088);
    bladeShape.lineTo(0, 0.05);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
    bladeGeo.rotateY(Math.PI / 2);
    bladeGeo.translate(-0.007, 0.01, -0.11);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.38), gunmetalMat);
    fuller.position.set(0, 0.028, -0.34);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.56), accentMat);
    edge.position.set(0, -0.048, -0.39);
    g.add(hilt, gripWrap1, gripWrap2, pommel, guard, blade, fuller, edge);
    return g;
  }

  if (weaponId === 'frag_grenade') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), gunmetalMat);
    body.scale.set(1, 1.2, 1);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 6, 16), accentMat);
    band.rotation.x = Math.PI / 2;
    const ribTop = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 6, 14), polymerMat);
    ribTop.rotation.x = Math.PI / 2;
    ribTop.position.y = 0.036;
    const ribBot = ribTop.clone();
    ribBot.position.y = -0.036;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.042, 10), steelMat);
    cap.position.y = 0.085;
    const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 6, 12), steelMat);
    pinRing.position.set(-0.032, 0.088, 0.015);
    const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.025), steelMat);
    spoon.position.set(0.045, 0.04, 0);
    g.add(body, band, ribTop, ribBot, cap, pinRing, spoon);
    return g;
  }

  // Receiver (beveled upper + sculpted lower housing)
  const isPistol = weaponId === 'ward_pistol';
  const isHeavy = weaponId === 'spectral_minigun';
  const isSniper = weaponId === 'raven_sniper';
  const isShotgun = weaponId === 'grim_shotty';

  const recLen = isPistol ? 0.22 : isHeavy ? 0.42 : 0.34;
  const recH = isPistol ? 0.075 : 0.1;

  const upperShape = new THREE.Shape();
  upperShape.moveTo(-recLen * 0.5, 0);
  upperShape.lineTo(recLen * 0.5, 0);
  upperShape.lineTo(recLen * 0.46, recH * 0.6);
  upperShape.lineTo(-recLen * 0.48, recH * 0.6);
  upperShape.closePath();
  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  upperGeo.rotateY(Math.PI / 2);
  upperGeo.translate(-0.028, 0.006, -recLen * 0.32);
  const upperRec = new THREE.Mesh(upperGeo, gunmetalMat);
  const lowerRec = new THREE.Mesh(new THREE.BoxGeometry(0.056, recH * 0.5, recLen * 0.85), polymerMat);
  lowerRec.position.set(0, -0.01, -recLen * 0.25);

  // Ejection port recess & right-side charging handle
  const ejectionPort = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.068), polymerMat);
  ejectionPort.position.set(0.032, 0.04, -recLen * 0.34);
  const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.018), steelMat);
  chargingHandle.position.set(0.038, 0.048, isSniper ? -0.08 : -recLen * 0.22);
  // Selector switch nub
  const selector = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.072, 6), steelMat);
  selector.rotation.z = Math.PI / 2;
  selector.position.set(0, 0.015, -0.02);
  g.add(upperRec, lowerRec, ejectionPort, chargingHandle, selector);

  // Pistol grip + trigger guard + trigger
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.125, 0.058), polymerMat);
  grip.position.set(0, -0.075, 0.045);
  grip.rotation.x = 0.28;
  const gripPanel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.085, 0.034), gunmetalMat);
  gripPanel.position.set(0, -0.075, 0.047);
  gripPanel.rotation.x = 0.28;
  const trigGuard = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 6, 12, Math.PI), gunmetalMat);
  trigGuard.rotation.z = Math.PI;
  trigGuard.rotation.y = Math.PI / 2;
  trigGuard.position.set(0, -0.036, -0.028);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.01), steelMat);
  trigger.position.set(0, -0.04, -0.025);
  trigger.rotation.x = -0.3;
  g.add(grip, gripPanel, trigGuard, trigger);

  // Sculpted Buttstock (absent on pistols)
  if (!isPistol) {
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10), steelMat);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.03, 0.13);
    const stockShape = new THREE.Shape();
    stockShape.moveTo(0, 0.052);
    stockShape.lineTo(0.16, 0.055);
    stockShape.lineTo(0.16, -0.07);
    stockShape.lineTo(0.09, -0.055);
    stockShape.lineTo(0, 0.006);
    stockShape.closePath();
    const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    stockGeo.rotateY(-Math.PI / 2);
    stockGeo.translate(0.019, 0.002, 0.14);
    const stockBody = new THREE.Mesh(stockGeo, polymerMat);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.132, 0.024), gunmetalMat);
    buttPad.position.set(0, -0.006, 0.304);
    g.add(bufferTube, stockBody, buttPad);
    if (isSniper) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.115), accentMat);
      cheek.position.set(0, 0.072, 0.215);
      g.add(cheek);
    }
  }

  // Handguard / Shroud + ventilated heat rings + side laser/flashlight unit
  if (!isPistol) {
    const hgLen = isSniper ? 0.34 : isHeavy ? 0.36 : 0.24;
    const hgZ = -recLen * 0.72 - hgLen * 0.36;
    const hg = new THREE.Mesh(
      new THREE.CylinderGeometry(isHeavy ? 0.048 : 0.034, isHeavy ? 0.052 : 0.036, hgLen, 10),
      weaponId === 'exorcist_coil' ? accentMat : gunmetalMat
    );
    hg.rotation.x = Math.PI / 2;
    hg.position.set(0, 0.032, hgZ);
    g.add(hg);

    // Ventilation / barrel clamp rings along handguard
    for (let i = 0; i < 3; i++) {
      const clamp = new THREE.Mesh(
        new THREE.TorusGeometry(isHeavy ? 0.052 : 0.036, 0.0045, 6, 14),
        steelMat
      );
      clamp.position.set(0, 0.032, hgZ + hgLen * 0.32 - i * (hgLen * 0.32));
      g.add(clamp);
    }

    // Side tactical PEQ laser/flashlight module with subtle emissive lens
    const tacBox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.088), polymerMat);
    tacBox.position.set(-0.046, 0.034, hgZ - 0.02);
    const tacLens = new THREE.Mesh(new THREE.CircleGeometry(0.008, 8), laserLensMat);
    tacLens.position.set(-0.046, 0.034, hgZ - 0.065);
    tacLens.rotation.y = Math.PI;
    g.add(tacBox, tacLens);
  }

  // Barrel + Ported Muzzle brake (or Ribbed Silencer attachment)
  const barrelZ = -recLen * 0.65 - barrelLength * 0.5;
  if (isHeavy) {
    // Triple rotary salt-shredder barrels with front stabilizer disc
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, barrelLength, 8), steelMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.024, 0.032 + Math.sin(a) * 0.024, barrelZ);
      g.add(b);
    }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12), gunmetalMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0.032, barrelZ - barrelLength * 0.38);
    g.add(disc);
  } else {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, barrelLength, 12), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, barrelZ);
    g.add(barrel);
  }

  const tipZ = barrelZ - barrelLength * 0.5;
  if (attachments.includes('silencer')) {
    const sil = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.2, 12), polymerMat);
    sil.rotation.x = Math.PI / 2;
    sil.position.set(0, 0.035, tipZ - 0.075);
    g.add(sil);
    for (let r = 0; r < 3; r++) {
      const baffle = new THREE.Mesh(new THREE.TorusGeometry(0.0245, 0.0028, 6, 12), gunmetalMat);
      baffle.position.set(0, 0.035, tipZ - 0.02 - r * 0.055);
      g.add(baffle);
    }
  } else {
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.068, 10), gunmetalMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.035, tipZ - 0.018);
    const portRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 6, 12), polymerMat);
    portRing.position.set(0, 0.035, tipZ - 0.026);
    g.add(muzzle, portRing);
  }

  // Magazine (drum, pump tube, or curved ribbed box with baseplate)
  if (isHeavy) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.088, 16), accentMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, -0.095, -0.14);
    const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 16), gunmetalMat);
    drumRim.rotation.y = Math.PI / 2;
    drumRim.position.set(0.044, -0.095, -0.14);
    g.add(drum, drumRim);
  } else if (isShotgun) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 10), steelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.0, -0.34);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.052, 0.145), polymerMat);
    pump.position.set(0, -0.008, -0.32);
    g.add(tube, pump);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.054, 0.01), gunmetalMat);
      rib.position.set(0, -0.008, -0.375 + i * 0.034);
      g.add(rib);
    }
  } else if (!isPistol) {
    const magH = attachments.includes('extended_mag') ? 0.22 : 0.155;
    const magShape = new THREE.Shape();
    magShape.moveTo(-0.032, 0);
    magShape.lineTo(0.032, 0);
    magShape.lineTo(0.054, -magH);
    magShape.lineTo(-0.008, -magH - 0.008);
    magShape.closePath();
    const magGeo = new THREE.ExtrudeGeometry(magShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    magGeo.rotateY(Math.PI / 2);
    magGeo.translate(-0.014, -0.016, -0.13);
    const mag = new THREE.Mesh(magGeo, accentMat);
    const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.072), polymerMat);
    baseplate.position.set(0, -magH - 0.02, -0.152);
    baseplate.rotation.x = 0.12;
    g.add(mag, baseplate);
  }

  // Top Picatinny Rail with cross-slots + Iron Sights OR Scope Optic with red-dot reticle
  const railLen = recLen * 0.8;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, railLen), steelMat);
  rail.position.set(0, 0.072, -recLen * 0.34);
  g.add(rail);
  const slotCount = isPistol ? 3 : 6;
  for (let s = 0; s < slotCount; s++) {
    const sz = -recLen * 0.34 + railLen * 0.4 - (s / (slotCount - 1)) * railLen * 0.8;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.014), polymerMat);
    slot.position.set(0, 0.079, sz);
    g.add(slot);
  }

  if (isSniper || attachments.includes('scope')) {
    const mountF = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.024), steelMat);
    mountF.position.set(0, 0.088, -0.17);
    const mountR = mountF.clone();
    mountR.position.z = -0.06;
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.25, 14), polymerMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.112, -0.115);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.068, 14), polymerMat);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.112, -0.245);
    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.022, 8), steelMat);
    turretTop.position.set(0, 0.138, -0.115);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 14), opticGlass);
    lens.position.set(0, 0.112, -0.28);
    lens.rotation.y = Math.PI;
    const reticleDot = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 8), reticleGlowMat);
    reticleDot.position.set(0, 0.112, -0.281);
    reticleDot.rotation.y = Math.PI;
    g.add(mountF, mountR, scopeTube, scopeBell, turretTop, lens, reticleDot);
  } else {
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.016), steelMat);
    frontSight.position.set(0, 0.088, tipZ + 0.04);
    const frontPip = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), fiberSightMat);
    frontPip.position.set(0, 0.104, tipZ + 0.042);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.024, 0.02), steelMat);
    rearSight.position.set(0, 0.088, -0.02);
    g.add(frontSight, frontPip, rearSight);
  }

  // Tactical Foregrip Attachment
  if (attachments.includes('grip') && !isPistol) {
    const fgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.105, 10), polymerMat);
    fgrip.position.set(0, -0.038, -0.31);
    const fgripCap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.014, 10), gunmetalMat);
    fgripCap.position.set(0, -0.092, -0.31);
    g.add(fgrip, fgripCap);
  }

  // Supernatural Exorcist Coil glowing rings
  if (weaponId === 'exorcist_coil') {
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.008, 8, 16), accentMat);
      coil.position.set(0, 0.034, -0.28 - i * 0.12);
      g.add(coil);
    }
  }

  return g;
}
