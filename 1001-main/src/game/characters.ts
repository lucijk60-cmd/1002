import type { CharacterDef, CharacterId } from './types';

export const CHARACTER_LIST: CharacterDef[] = [
  {
    id: 'vex',
    name: 'Vex Morales',
    role: 'Exorcist Hunter',
    backstory: 'Former quarantine breacher who survived the St. Jude Mercy Wing incident using improvised ward flares.',
    skillName: 'Ward Pulse',
    skillDesc: 'Emits a 12m spectral shockwave that damages & stuns ghosts and knocks back nearby attackers.',
    skillCooldown: 18,
    coatColor: 0x26323f,
    accentColor: 0x22d3ee,
    skinColor: 0xb08d76,
    baseHpBonus: 0,
    baseSpeedBonus: 0.04,
    unlockCostCores: 0,
  },
  {
    id: 'mara',
    name: 'Mara Vance',
    role: 'Field Medic',
    backstory: 'Trauma surgeon who stayed behind during evacuation to retrieve research logs from the cryo wing.',
    skillName: 'Trauma Surge',
    skillDesc: 'Instantly restores 45 HP and +25 Armor to self and nearby teammates.',
    skillCooldown: 22,
    coatColor: 0x3b2c32,
    accentColor: 0x4ade80,
    skinColor: 0xc29c88,
    baseHpBonus: 15,
    baseSpeedBonus: 0,
    unlockCostCores: 0,
  },
  {
    id: 'kael',
    name: 'Kael Sato',
    role: 'Shadow Recon',
    backstory: 'Night-ops tracker equipped with thermal lenses tuned for dimensional anomalies.',
    skillName: 'Spectral Scan',
    skillDesc: 'Reveals enemies, ghosts, bosses, and high-tier loot on radar for 7 seconds.',
    skillCooldown: 16,
    coatColor: 0x1f2826,
    accentColor: 0xf59e0b,
    skinColor: 0xcca98e,
    baseHpBonus: 0,
    baseSpeedBonus: 0.08,
    unlockCostCores: 120,
  },
  {
    id: 'dante',
    name: 'Dante Rook',
    role: 'Heavy Breacher',
    backstory: 'Riot squad veteran hardened against Ancient Demon shockwaves and military zone ambushes.',
    skillName: 'Iron Overdrive',
    skillDesc: 'Boosts armor mitigation (+40%) and weapon fire rate (+30%) for 6 seconds.',
    skillCooldown: 24,
    coatColor: 0x2d2424,
    accentColor: 0xef4444,
    skinColor: 0x8d6954,
    baseHpBonus: 25,
    baseSpeedBonus: -0.02,
    unlockCostCores: 180,
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterDef> = CHARACTER_LIST.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CharacterId, CharacterDef>
);
