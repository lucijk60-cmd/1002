import { createAllDefaultHudLayouts } from './hudLayout';
import type {
  CursedRegionDef,
  EnemyCodexDef,
  GameModeId,
  GameSettings,
  ItemId,
  RankDefinition,
  UpgradeKey,
} from './types';

export const SAVE_STORAGE_KEY = 'dlb_horror_save_v1';
export const SAVE_VERSION = 2;

export const MAX_UPGRADE_LEVEL = 5;
export const INACTIVITY_GRACE_MS = 3 * 24 * 60 * 60 * 1000; // 3 days before rank decay triggers
export const DAILY_DECAY_RATE = 0.05; // 5% of current XP per extra inactive day

export const RANK_TABLE: RankDefinition[] = [
  { rank: 1, name: 'Initiated', minXp: 0, coreReward: 0, diamondBonusPct: 0 },
  { rank: 2, name: 'Drifter', minXp: 250, coreReward: 40, diamondBonusPct: 5 },
  { rank: 3, name: 'Survivor', minXp: 650, coreReward: 65, diamondBonusPct: 10 },
  { rank: 4, name: 'Stalker', minXp: 1200, coreReward: 95, diamondBonusPct: 15 },
  { rank: 5, name: 'Exorcist', minXp: 2000, coreReward: 130, diamondBonusPct: 22 },
  { rank: 6, name: 'Warden', minXp: 3100, coreReward: 175, diamondBonusPct: 30 },
  { rank: 7, name: 'Revenant', minXp: 4600, coreReward: 240, diamondBonusPct: 40 },
  { rank: 8, name: 'Abyssal', minXp: 6600, coreReward: 320, diamondBonusPct: 55 },
];

export const UPGRADE_DEFS: Array<{
  key: UpgradeKey;
  label: string;
  effectLabel: string;
  description: string;
  baseCost: number;
  costStep: number;
  perLevelStat: (level: number) => string;
}> = [
  {
    key: 'health',
    label: 'Vitality',
    effectLabel: 'Max Health',
    description: 'Increases maximum durability against supernatural strikes and psychological trauma.',
    baseCost: 35,
    costStep: 30,
    perLevelStat: (lvl) => `${100 + lvl * 22} HP`,
  },
  {
    key: 'stamina',
    label: 'Endurance',
    effectLabel: 'Max Stamina & Regen',
    description: 'Extends sprint duration and speeds breathing recovery after narrow escapes.',
    baseCost: 30,
    costStep: 25,
    perLevelStat: (lvl) => `${100 + lvl * 20} ST`,
  },
  {
    key: 'strength',
    label: 'Ward Strength',
    effectLabel: 'Flashlight Stagger & Salt Power',
    description: 'Boosts flashlight burn damage against Shadow Stalkers and extends Ghost Salt stun time.',
    baseCost: 40,
    costStep: 35,
    perLevelStat: (lvl) => `+${lvl * 22}% ward force`,
  },
  {
    key: 'speed',
    label: 'Agility',
    effectLabel: 'Movement Speed',
    description: 'Raises walking, crouching, and sprinting velocity through narrow corridors.',
    baseCost: 45,
    costStep: 40,
    perLevelStat: (lvl) => `+${lvl * 6}% speed`,
  },
  {
    key: 'resistance',
    label: 'Resolve',
    effectLabel: 'Damage & Gaze Resistance',
    description: 'Reduces physical damage taken and slows psychological drain from The Watcher.',
    baseCost: 40,
    costStep: 35,
    perLevelStat: (lvl) => `-${lvl * 8}% trauma`,
  },
  {
    key: 'supernatural',
    label: 'Ghost Sense',
    effectLabel: 'Spectral Detection & Battery',
    description: 'Improves nearby threat awareness, secret tunnel detection, and flashlight longevity.',
    baseCost: 50,
    costStep: 45,
    perLevelStat: (lvl) => `${14 + lvl * 5}m sense`,
  },
];

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const def = UPGRADE_DEFS.find((u) => u.key === key);
  if (!def) return 999;
  return def.baseCost + currentLevel * def.costStep;
}

export function getEvolutionTier(upgrades: Record<UpgradeKey, number>): {
  tier: number;
  label: string;
  visualNote: string;
} {
  const total = Object.values(upgrades).reduce((a, b) => a + b, 0);
  if (total >= 18) {
    return {
      tier: 3,
      label: 'Tier 3 · Sanctified Warden',
      visualNote: 'Full tactical rig, brass lantern shroud, glowing shoulder wards & spectral halo collar.',
    };
  }
  if (total >= 10) {
    return {
      tier: 2,
      label: 'Tier 2 · Field Exorcist',
      visualNote: 'Reinforced shoulder plates, dual chest straps & illuminated containment pack.',
    };
  }
  if (total >= 4) {
    return {
      tier: 1,
      label: 'Tier 1 · Prepared Survivor',
      visualNote: 'Padded collar guard, utility belt & high-output lens bezel.',
    };
  }
  return {
    tier: 0,
    label: 'Tier 0 · Unblooded',
    visualNote: 'Standard field coat, canvas pack & handheld emergency torch.',
  };
}

export const ITEM_CATALOG: Record<
  ItemId,
  {
    name: string;
    category: 'medical' | 'utility' | 'key' | 'tactical' | 'collectible' | 'artifact';
    description: string;
    usableInRun: boolean;
  }
> = {
  medkit: {
    name: 'Field Medkit',
    category: 'medical',
    description: 'Sterile bandages and trauma spray. Restores 45 HP immediately.',
    usableInRun: true,
  },
  battery: {
    name: 'Lithium Cell',
    category: 'utility',
    description: 'High-capacity torch cell. Restores 55% flashlight battery charge.',
    usableInRun: true,
  },
  ghost_salt: {
    name: 'Consecrated Salt',
    category: 'tactical',
    description: 'Emits a ward pulse that stuns nearby hostile entities for 4+ seconds.',
    usableInRun: true,
  },
  ward_key: {
    name: 'Ward 304 Brass Key',
    category: 'key',
    description: 'Unlocks the sealed north-wing patient room in Chapter 1.',
    usableInRun: false,
  },
  lab_key: {
    name: 'Sub-Level Keycard',
    category: 'key',
    description: 'Grants clearance to the Underground Research Facility blast door.',
    usableInRun: false,
  },
  evidence_file: {
    name: 'Redacted Patient File',
    category: 'collectible',
    description: 'Records of nocturnal sightings inside St. Jude Wing. Grants bonus XP and Ghost Cores.',
    usableInRun: false,
  },
  surgical_log: {
    name: 'Dr. Voss Surgical Log',
    category: 'collectible',
    description: 'Audio transcript describing the first entity drawn out of the cryo vault.',
    usableInRun: false,
  },
  cursed_charm: {
    name: 'Cracked Ward Charm',
    category: 'artifact',
    description: 'Resonates near Diamonds and secret hospital partitions.',
    usableInRun: false,
  },
};

export const ENEMY_CODEX: EnemyCodexDef[] = [
  {
    id: 'shadow_stalker',
    name: 'Shadow Stalker',
    threat: 'Severe',
    behavior: 'Stalks dark hallways and accelerates rapidly when the player looks away.',
    weakness: 'Sustained direct flashlight beam slows and burns it back.',
    activeInChapter1: true,
  },
  {
    id: 'cursed_nurse',
    name: 'Cursed Nurse',
    threat: 'High',
    behavior: 'Patrols patient wards and investigates running footsteps and beam sweeps.',
    weakness: 'Crouch-stealth breaks her pursuit; listen for her metallic chime.',
    activeInChapter1: true,
  },
  {
    id: 'faceless_patient',
    name: 'Faceless Patient',
    threat: 'High',
    behavior: 'Wanders erratic loops before bursting into frantic corridor sprints.',
    weakness: 'Consecrated Salt pulse interrupts its frenzy cleanly.',
    activeInChapter1: true,
  },
  {
    id: 'crawling_creature',
    name: 'Crawling Creature',
    threat: 'Severe',
    behavior: 'Low-slung ambusher patrolling the Underground Research Facility.',
    weakness: 'Loud footfalls reveal its approach; avoid tight dead-ends.',
    activeInChapter1: true,
  },
  {
    id: 'the_watcher',
    name: 'The Watcher',
    threat: 'Anomaly',
    behavior: 'Motionless corridor sentinel. Staring directly at its slit drains resolve and health.',
    weakness: 'Break eye contact and pass swiftly without looking directly at it.',
    activeInChapter1: true,
  },
  {
    id: 'invisible_entity',
    name: 'Invisible Entity',
    threat: 'Extreme',
    behavior: 'Appears only as brief ripples and breath distortion near haunted shrines.',
    weakness: 'High-tier Ghost Sense exposes its silhouette briefly.',
    activeInChapter1: false,
  },
  {
    id: 'mutated_experiment',
    name: 'Mutated Experiment',
    threat: 'Extreme',
    behavior: 'Armored containment breach subject with heavy lunge attacks.',
    weakness: 'Thermal hazards and heavy ward flares.',
    activeInChapter1: false,
  },
  {
    id: 'ancient_demon',
    name: 'Ancient Demon',
    threat: 'Extreme',
    behavior: 'Apex sovereign tied to the deepest cursed sanctums.',
    weakness: 'Full ritual containment and Sanctified Warden gear.',
    activeInChapter1: false,
  },
];

export const CURSED_REGIONS: CursedRegionDef[] = [
  {
    id: 'hospital',
    chapter: 1,
    name: 'The Abandoned Hospital',
    subtitle: 'St. Jude Mercy Wing & Sub-Level Lab',
    difficulty: 'Moderate',
    playable: true,
    environment: 'Flooded linoleum corridors, dark operating rooms, broken elevators, secret tunnels, and underground cryo labs.',
    enemies: ['shadow_stalker', 'cursed_nurse', 'faceless_patient', 'crawling_creature', 'the_watcher'],
    hazards: ['Flickering electrical failures', 'Gaze-induced trauma zones', 'Locked quarantine wings'],
    secretsCount: 3,
    rewardRange: [280, 520],
    unlockRequirement: 'Unlocked by default',
    themeColor: '#c23030',
  },
  {
    id: 'orphanage',
    chapter: 2,
    name: 'Blackhollow Orphanage',
    subtitle: 'Ash-Stained Dormitories',
    difficulty: 'Moderate',
    playable: false,
    environment: 'Creaking timber hallways, burned nursery wings, bell tower stairwells, and sunken playrooms.',
    enemies: ['shadow_stalker', 'invisible_entity', 'the_watcher'],
    hazards: ['Collapsing floorboards', 'Echo-sensitive nursery chimes'],
    secretsCount: 4,
    rewardRange: [380, 680],
    unlockRequirement: 'Extract 2 Diamonds from Chapter 1',
    themeColor: '#8d6e63',
  },
  {
    id: 'asylum',
    chapter: 3,
    name: 'Ravencrest Asylum',
    subtitle: 'West Solitary Block',
    difficulty: 'Severe',
    playable: false,
    environment: 'Padded cells, hydrotherapy chambers, flooded basement tunnels, and barred observation balconies.',
    enemies: ['faceless_patient', 'cursed_nurse', 'invisible_entity'],
    hazards: ['Disorienting gas leaks', 'Self-locking cell gates'],
    secretsCount: 5,
    rewardRange: [500, 860],
    unlockRequirement: 'Reach Rank 3 (Survivor)',
    themeColor: '#607d8b',
  },
  {
    id: 'subway',
    chapter: 4,
    name: 'Line Nine Metro',
    subtitle: 'Flooded Maintenance Tunnels',
    difficulty: 'Severe',
    playable: false,
    environment: 'Abandoned tile platforms, stalled rusted train cars, signal vaults, and deep drainage shafts.',
    enemies: ['crawling_creature', 'shadow_stalker', 'mutated_experiment'],
    hazards: ['Third-rail surges', 'Total blackout surges'],
    secretsCount: 4,
    rewardRange: [620, 1020],
    unlockRequirement: 'Extract from Chapter 3',
    themeColor: '#455a64',
  },
  {
    id: 'catacombs',
    chapter: 5,
    name: 'The Sunken Ossuary',
    subtitle: 'Bone-Lined Catacombs',
    difficulty: 'Extreme',
    playable: false,
    environment: 'Subterranean stone arches, flooded crypt niches, candle shrines, and collapsing excavation shafts.',
    enemies: ['the_watcher', 'invisible_entity', 'crawling_creature'],
    hazards: ['Oxygen depletion pockets', 'Shifting stone passages'],
    secretsCount: 6,
    rewardRange: [760, 1240],
    unlockRequirement: 'Reach Rank 4 (Stalker)',
    themeColor: '#795548',
  },
  {
    id: 'forest',
    chapter: 6,
    name: 'Weeping Pines',
    subtitle: 'Fog-Choked Ranger Sector',
    difficulty: 'Extreme',
    playable: false,
    environment: 'Dense midnight pine groves, ruined watchtowers, rusted wire perimeters, and buried bunkers.',
    enemies: ['shadow_stalker', 'invisible_entity', 'ancient_demon'],
    hazards: ['Heavy spore mist', 'Zero-visibility squalls'],
    secretsCount: 5,
    rewardRange: [900, 1450],
    unlockRequirement: 'Extract from Chapter 5',
    themeColor: '#3e5641',
  },
  {
    id: 'factory',
    chapter: 7,
    name: 'Ironworks Sector IV',
    subtitle: 'Smelting & Testing Plant',
    difficulty: 'Nightmare',
    playable: false,
    environment: 'Catwalks, roaring furnace pits, conveyor labyrinths, and sealed biochemical storerooms.',
    enemies: ['mutated_experiment', 'crawling_creature', 'faceless_patient'],
    hazards: ['Steam burst vents', 'Hanging steel swings'],
    secretsCount: 5,
    rewardRange: [1080, 1720],
    unlockRequirement: 'Reach Rank 5 (Exorcist)',
    themeColor: '#b45309',
  },
  {
    id: 'manor',
    chapter: 8,
    name: 'Vespera Estate',
    subtitle: 'Cliffside Aristocrat Manor',
    difficulty: 'Nightmare',
    playable: false,
    environment: 'Grand portrait galleries, candlelit libraries, false bookcase corridors, and flooded sea cellars.',
    enemies: ['the_watcher', 'invisible_entity', 'shadow_stalker'],
    hazards: ['Mirror illusions', 'Time-looped corridors'],
    secretsCount: 7,
    rewardRange: [1280, 2040],
    unlockRequirement: 'Extract from Chapter 7',
    themeColor: '#5b21b6',
  },
  {
    id: 'research',
    chapter: 9,
    name: 'Helios Bio-Bunker',
    subtitle: 'Deep Containment Ring',
    difficulty: 'Abyssal',
    playable: false,
    environment: 'Decontamination airlocks, shattered vivariums, cold storage silos, and reactor overlooks.',
    enemies: ['mutated_experiment', 'invisible_entity', 'crawling_creature', 'the_watcher'],
    hazards: ['Radiation zones', 'Automated lockdown shutters'],
    secretsCount: 6,
    rewardRange: [1520, 2400],
    unlockRequirement: 'Reach Rank 6 (Warden)',
    themeColor: '#0f766e',
  },
  {
    id: 'sanctum',
    chapter: 10,
    name: 'The Below Sanctum',
    subtitle: 'Origin of the Diamond Curse',
    difficulty: 'Abyssal',
    playable: false,
    environment: 'Monolithic basalt halls suspended over mist, fractured obsidian bridges, and the final Extraction Altar.',
    enemies: ['ancient_demon', 'shadow_stalker', 'the_watcher', 'mutated_experiment'],
    hazards: ['Sanity collapse waves', 'Reality fractures'],
    secretsCount: 8,
    rewardRange: [2000, 3400],
    unlockRequirement: 'Reach Rank 7 (Revenant)',
    themeColor: '#991b1b',
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  // General
  language: 'en',
  notificationsEnabled: true,
  privacyOnlineVisible: true,
  // Graphics
  graphicsQuality: 'medium',
  fpsCap: 60,
  shadowQuality: 'medium',
  textureQuality: 'medium',
  antiAliasing: true,
  renderResolution: 1.0,
  // Controls
  cameraSensitivity: 1.0,
  adsSensitivity: 0.65,
  gyroscopeEnabled: false,
  touchMode: 'auto',
  touchScale: 1.0,
  activeHudLayoutId: 'default',
  hudLayouts: createAllDefaultHudLayouts(),
  // Audio
  masterVolume: 0.75,
  musicVolume: 0.6,
  sfxVolume: 0.85,
  ghostVolume: 0.9,
  voiceVolume: 0.85,
  micVolume: 0.9,
  muted: false,
  // Gameplay
  cameraMode: 'third-person',
  autoPickup: true,
  aimAssist: true,
  quickInteract: true,
  dayNightMode: 'night',
};

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortName: string;
  playersLabel: string;
  teamSize: number;
  totalCombatants: number;
  description: string;
  isOfflineBots: boolean;
  xpMult: number;
  tag: string;
}

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'br_solo',
    name: 'Battle Royale · Solo',
    shortName: 'BR Solo',
    playersLabel: '50 Combatants (Offline AI Bots)',
    teamSize: 1,
    totalCombatants: 50,
    description: 'Outlast 49 AI survivors & killable horror monsters as The Cursed Zone closes in.',
    isOfflineBots: true,
    xpMult: 1.0,
    tag: 'Primary Mode',
  },
  {
    id: 'br_duo',
    name: 'Battle Royale · Duo',
    shortName: 'BR Duo',
    playersLabel: '50 Combatants · 2-Person Team',
    teamSize: 2,
    totalCombatants: 50,
    description: 'Drop with 1 AI teammate who fights, covers, and can be revived if downed.',
    isOfflineBots: true,
    xpMult: 1.1,
    tag: 'Team Mode',
  },
  {
    id: 'br_squad',
    name: 'Battle Royale · Squad',
    shortName: 'BR Squad',
    playersLabel: '50 Combatants · 4-Person Squad',
    teamSize: 4,
    totalCombatants: 50,
    description: 'Full 4-survivor squad combat against rival squads, ghosts, and Haunted Airdrop bosses.',
    isOfflineBots: true,
    xpMult: 1.2,
    tag: 'Team Mode',
  },
  {
    id: 'ranked_survival',
    name: 'Ranked Survival',
    shortName: 'Ranked',
    playersLabel: '50 Combatants · High Stakes',
    teamSize: 1,
    totalCombatants: 50,
    description: 'Competitive Battle Royale with bonus XP, Diamond multiplier, and tougher AI & monsters.',
    isOfflineBots: true,
    xpMult: 1.45,
    tag: 'Competitive',
  },
  {
    id: 'ghost_hunt',
    name: 'Ghost Hunting',
    shortName: 'Ghost Hunt',
    playersLabel: 'Solo + Monster Waves',
    teamSize: 1,
    totalCombatants: 1,
    description: 'Purge escalating waves of killable ghosts and anomalies for massive Ghost Core bounties.',
    isOfflineBots: true,
    xpMult: 1.15,
    tag: 'PvE Action',
  },
  {
    id: 'boss_survival',
    name: 'Boss Survival',
    shortName: 'Boss Fight',
    playersLabel: '4-Person Squad vs Ancient Demon',
    teamSize: 4,
    totalCombatants: 4,
    description: 'Coordinate with your AI squad using anti-ghost rifles to fell the Ancient Demon & Mutated Experiments.',
    isOfflineBots: true,
    xpMult: 1.35,
    tag: 'Boss Raid',
  },
  {
    id: 'training',
    name: 'Training Ground',
    shortName: 'Training',
    playersLabel: 'Solo Firing Range',
    teamSize: 1,
    totalCombatants: 1,
    description: 'Test all weapons, attachments, recoil, ADS, grenades, and respawnable ghost targets with infinite ammo.',
    isOfflineBots: true,
    xpMult: 0.25,
    tag: 'Practice',
  },
  {
    id: 'hospital_extraction',
    name: 'Chapter 1 · Hospital Extraction',
    shortName: 'Hospital Ch.1',
    playersLabel: 'Legacy Extraction Mode',
    teamSize: 1,
    totalCombatants: 1,
    description: 'Classic St. Jude Hospital stealth & Diamond extraction run with locked wards and secret tunnels.',
    isOfflineBots: true,
    xpMult: 1.0,
    tag: 'Extraction',
  },
];

export function getSeasonTier(seasonXp: number): string {
  if (seasonXp >= 5000) return 'Abyssal Apex';
  if (seasonXp >= 3200) return 'Phantom Hero';
  if (seasonXp >= 1900) return 'Cursed Master';
  if (seasonXp >= 1000) return 'Warden Gold';
  if (seasonXp >= 450) return 'Survivor Silver';
  return 'Drifter Bronze';
}

