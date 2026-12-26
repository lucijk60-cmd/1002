import type { HudLayoutProfile, HudLayoutSlotId } from './hudLayout';

export type GameScreen = 'menu' | 'playing' | 'paused' | 'summary';

export type ModalPanel =
  | null
  | 'character'
  | 'inventory'
  | 'upgrades'
  | 'map'
  | 'settings'
  | 'hud_editor'
  | 'credits'
  | 'weapons'
  | 'multiplayer'
  | 'modes';

export type GameModeId =
  | 'br_solo'
  | 'br_duo'
  | 'br_squad'
  | 'ghost_hunt'
  | 'boss_survival'
  | 'training'
  | 'ranked_survival'
  | 'hospital_extraction';

export type WeaponCategory =
  | 'ar'
  | 'smg'
  | 'shotgun'
  | 'sniper'
  | 'pistol'
  | 'heavy'
  | 'anti_ghost'
  | 'explosive'
  | 'melee';

export type LootRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type AttachmentType =
  | 'scope'
  | 'silencer'
  | 'extended_mag'
  | 'grip'
  | 'muzzle'
  | 'supernatural_ammo';

export interface WeaponDef {
  id: string;
  name: string;
  shortName: string;
  category: WeaponCategory;
  rarity: LootRarity;
  damage: number;
  headshotMult: number;
  antiGhostMult: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  recoil: number; // vertical radians kick
  range: number;
  spread: number; // radians base spread
  adsSpreadMult: number;
  pellets: number;
  auto: boolean;
  ammoType: 'light' | 'heavy' | 'shell' | 'sniper' | 'spectral' | 'none';
  color: number;
  accentColor: number;
  barrelLength: number;
  description: string;
}

export interface EquippedWeaponState {
  weaponId: string;
  ammoInMag: number;
  attachments: AttachmentType[];
}

export type CharacterId = 'vex' | 'mara' | 'kael' | 'dante';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  backstory: string;
  skillName: string;
  skillDesc: string;
  skillCooldown: number;
  coatColor: number;
  accentColor: number;
  skinColor: number;
  baseHpBonus: number;
  baseSpeedBonus: number;
  unlockCostCores: number;
}

export type OutfitJacketStyle = 'tactical_coat' | 'ranger_vest' | 'urban_hoodie';
export type OutfitHeadgearStyle = 'none' | 'combat_helmet' | 'boonie_hat' | 'gas_mask' | 'bandana_mask';
export type OutfitBackpackStyle = 'none' | 'field_pack' | 'assault_rig' | 'medic_bag';

export interface CharacterOutfit {
  jacket: OutfitJacketStyle;
  headgear: OutfitHeadgearStyle;
  backpack: OutfitBackpackStyle;
  dyeColor: string;
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type FpsCapOption = 30 | 45 | 60 | 0;
export type CameraMode = 'third-person' | 'first-person';
export type TouchMode = 'auto' | 'always' | 'off';

export type EnemyTypeId =
  | 'shadow_stalker'
  | 'cursed_nurse'
  | 'faceless_patient'
  | 'crawling_creature'
  | 'invisible_entity'
  | 'ancient_demon'
  | 'mutated_experiment'
  | 'the_watcher';

export type UpgradeKey =
  | 'health'
  | 'stamina'
  | 'strength'
  | 'speed'
  | 'resistance'
  | 'supernatural';

export type ItemId =
  | 'medkit'
  | 'battery'
  | 'ward_key'
  | 'lab_key'
  | 'ghost_salt'
  | 'evidence_file'
  | 'cursed_charm'
  | 'surgical_log';

export interface InventoryItem {
  id: ItemId;
  name: string;
  category: 'medical' | 'utility' | 'key' | 'tactical' | 'collectible' | 'artifact';
  description: string;
  quantity: number;
  usableInRun: boolean;
}

export interface GameSettings {
  // General
  language: 'en' | 'bn';
  notificationsEnabled: boolean;
  privacyOnlineVisible: boolean;
  // Graphics
  graphicsQuality: GraphicsQuality;
  fpsCap: FpsCapOption;
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  textureQuality: 'low' | 'medium' | 'high';
  antiAliasing: boolean;
  renderResolution: number; // 0.6 to 1.0
  // Controls
  cameraSensitivity: number; // 0.3 to 2.0
  adsSensitivity: number; // 0.3 to 1.5
  gyroscopeEnabled: boolean;
  touchMode: TouchMode;
  touchScale: number; // 0.8 to 1.25
  activeHudLayoutId: HudLayoutSlotId;
  hudLayouts: Record<HudLayoutSlotId, HudLayoutProfile>;
  // Audio
  masterVolume: number; // 0 to 1
  musicVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  ghostVolume: number; // 0 to 1
  voiceVolume: number; // 0 to 1
  micVolume: number; // 0 to 1
  muted: boolean;
  // Gameplay
  cameraMode: CameraMode;
  autoPickup: boolean;
  aimAssist: boolean;
  quickInteract: boolean;
  dayNightMode: 'night' | 'dusk' | 'foggy_dawn' | 'day' | 'storm';
}

export interface SquadMemberDTO {
  playerId: string;
  playerName: string;
  characterId: CharacterId;
  slotIndex: number;
  ready: boolean;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export interface SquadRoomSnapshot {
  roomId: string;
  roomCode: string;
  mode: string;
  hostId: string;
  inMatch: boolean;
  maxPlayers: number;
  seed: number;
  diamondRoom: string;
  diamondValue: number;
  members: SquadMemberDTO[];
}

export interface SquadChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  ts: number;
}

export interface ExtractionSettlementReceipt {
  ok: boolean;
  runId: string;
  outcome: 'extracted' | 'died';
  diamondCollected: boolean;
  diamondRunValue: number;
  diamondRetained: number;
  diamondLost: number;
  ghostCoresEarned: number;
  duplicate?: boolean;
}

export interface RankDefinition {
  rank: number;
  name: string;
  minXp: number;
  coreReward: number;
  diamondBonusPct: number;
}

export interface CursedRegionDef {
  id: string;
  chapter: number;
  name: string;
  subtitle: string;
  difficulty: 'Moderate' | 'Severe' | 'Extreme' | 'Nightmare' | 'Abyssal';
  playable: boolean;
  environment: string;
  enemies: EnemyTypeId[];
  hazards: string[];
  secretsCount: number;
  rewardRange: [number, number];
  unlockRequirement: string;
  themeColor: string;
}

export interface EnemyCodexDef {
  id: EnemyTypeId;
  name: string;
  threat: 'High' | 'Severe' | 'Extreme' | 'Anomaly';
  behavior: string;
  weakness: string;
  activeInChapter1: boolean;
}

export interface ActiveRunState {
  runId: string;
  regionId: string;
  startedAt: number;
  diamondSpawnRoom: string;
  diamondValue: number;
  diamondCollected: boolean;
  extractionActive: boolean;
  ghostCoresEarned: number;
  xpEarned: number;
  secretsFound: string[];
  discoveredRooms: string[];
  evidenceCollected: number;
  settlementProcessed: boolean;
  hasWardKey?: boolean;
  hasLabKey?: boolean;
  openedDoors?: string[];
  collectedLootIds?: string[];
  revealedSecretDoors?: string[];
}

export interface RunSummary {
  runId: string;
  outcome: 'extracted' | 'died';
  regionName: string;
  diamondCollected: boolean;
  diamondRunValue: number;
  diamondRetained: number;
  diamondLost: number;
  walletBefore: number;
  walletAfter: number;
  ghostCoresEarned: number;
  xpEarned: number;
  rankBefore: number;
  rankAfter: number;
  rankName: string;
  secretsFound: number;
  survivalSeconds: number;
  causeOfDeath?: string;
  duplicateBlocked?: boolean;
}

export interface BrMatchStats {
  matchesPlayed: number;
  wins: number;
  playerKills: number;
  monsterKills: number;
  totalDamage: number;
  topTenFinishes: number;
  seasonXp: number;
  seasonTier: string;
}

export interface BrMatchSummary {
  matchId: string;
  mode: GameModeId;
  placement: number;
  totalPlayers: number;
  victory: boolean;
  playerKills: number;
  monsterKills: number;
  damageDealt: number;
  survivalSeconds: number;
  headshots: number;
  revives: number;
  xpEarned: number;
  ghostCoresEarned: number;
  diamondRetained: number;
  diamondLost: number;
  rankBefore: number;
  rankAfter: number;
  rankName: string;
  causeOfDeath?: string;
  isOfflineBots: boolean;
}

export interface SaveData {
  version: number;
  playerName: string;
  xp: number;
  rank: number;
  ghostCores: number;
  diamondWallet: number;
  totalDiamondsLost: number;
  upgrades: Record<UpgradeKey, number>;
  inventory: Record<ItemId, number>;
  unlockedRegions: string[];
  storyProgress: number;
  runsCompleted: number;
  runsFailed: number;
  bestSurvivalSeconds: number;
  discoveredSecretsGlobal: string[];
  settledRunIds: string[];
  activeRun: ActiveRunState | null;
  lastPlayedAt: number;
  lastDecayCheckAt: number;
  lastDecayAmount: number;
  settings: GameSettings;
  // v2 Battle Royale Shooter progression (additive migration)
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  selectedMode: GameModeId;
  favoriteLoadout: string[];
  brStats: BrMatchStats;
  // v2 additive character customization
  outfit: CharacterOutfit;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  isMonster: boolean;
  isLocalKill: boolean;
  ttl: number;
}

export interface BrHudSnapshot {
  mode: GameModeId;
  phase: 'active' | 'ended';
  aliveCount: number;
  totalPlayers: number;
  monstersAlive: number;
  kills: number;
  monsterKills: number;
  damageDealt: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  armorLevel: number;
  stamina: number;
  maxStamina: number;
  crouching: boolean;
  sprinting: boolean;
  aiming: boolean;
  reloading: boolean;
  reloadProgress: number; // 0..1
  inCover: boolean;
  downedTeammate: { id: string; name: string; dist: number; reviveProgress: number } | null;
  teammates: Array<{ id: string; name: string; hp: number; maxHp: number; downed: boolean; alive: boolean; x: number; z: number }>;
  weaponSlots: Array<{ weaponId: string; name: string; shortName: string; ammoInMag: number; magSize: number; reserve: number; attachments: AttachmentType[]; category: WeaponCategory; rarity: LootRarity } | null>;
  activeSlot: number;
  grenades: number;
  medkits: number;
  ghostSalt: number;
  diamondCarried: boolean;
  diamondValue: number;
  ghostCoresEarned: number;
  skillName: string;
  skillCooldown: number;
  skillMaxCooldown: number;
  skillActive: boolean;
  hitMarker: number; // 0..1
  killMarker: number; // 0..1
  hurtFlash: number; // 0..1
  outsideZone: boolean;
  zonePhase: number;
  zoneRadius: number;
  zoneNextRadius: number;
  zoneCenterX: number;
  zoneCenterZ: number;
  zoneTimer: number;
  zoneShrinking: boolean;
  districtName: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraMode: CameraMode;
  promptText: string;
  promptSubtext: string;
  canInteract: boolean;
  toastText: string;
  elapsedSeconds: number;
  killFeed: KillFeedItem[];
  radarEntities: Array<{ x: number; z: number; kind: 'enemy' | 'monster' | 'boss' | 'teammate' | 'airdrop' | 'loot' | 'diamond'; label?: string }>;
  airdropActive: boolean;
  airdropTimer: number;
  bossInfo: { name: string; hp: number; maxHp: number; dist: number } | null;
  isOfflineBots: boolean;
}

export interface LiveHudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  sprinting: boolean;
  ghostSenseCooldown: number;
  ghostSenseActive: boolean;
  runDiamondValue: number;
  diamondCollected: boolean;
  extractionActive: boolean;
  extractionProgress: number; // 0..1
  runGhostCores: number;
  nearestEnemyDist: number;
  nearestEnemyName: string;
  nearestEnemyState: string;
  fearLevel: number; // 0..1
  watcherGaze: number; // 0..1
  hurtFlash: number; // 0..1
  saltFlash: number; // 0..1
  currentRoomId: string;
  currentRoomName: string;
  discoveredRooms: string[];
  revealedSecretDoors: string[];
  promptText: string;
  promptSubtext: string;
  canInteract: boolean;
  objectiveText: string;
  diamondHintText: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  cameraMode: CameraMode;
  enemiesOnRadar: Array<{ x: number; z: number; type: EnemyTypeId; state: string }>;
  diamondRadar: { x: number; z: number; collected: boolean } | null;
  toastText: string;
  elapsedSeconds: number;
  hasWardKey: boolean;
  hasLabKey: boolean;
  medkits: number;
  batteries: number;
  ghostSalt: number;
  openedDoors: string[];
  collectedLootIds: string[];
  staminaExhausted: boolean;
}

export interface MapRoomDef {
  id: string;
  name: string;
  shortName: string;
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'lobby' | 'corridor' | 'ward' | 'or' | 'elevator' | 'secret' | 'lab' | 'morgue' | 'extraction';
  lockedBy?: 'ward_key' | 'lab_key';
  secret?: boolean;
  floorTone?: string;
}

export interface ColliderBox {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  blocksSight?: boolean;
  isDoor?: boolean;
  open?: boolean;
  height?: number;
}
