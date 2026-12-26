import {
  DAILY_DECAY_RATE,
  DEFAULT_SETTINGS,
  getSeasonTier,
  getUpgradeCost,
  INACTIVITY_GRACE_MS,
  MAX_UPGRADE_LEVEL,
  RANK_TABLE,
  SAVE_STORAGE_KEY,
  SAVE_VERSION,
} from './constants';
import { CHARACTER_MAP } from './characters';
import {
  createAllDefaultHudLayouts,
  sanitizeHudLayouts,
  type HudLayoutProfile,
  type HudLayoutSlotId,
} from './hudLayout';
import type {
  ActiveRunState,
  BrMatchStats,
  BrMatchSummary,
  CharacterId,
  CharacterOutfit,
  GameModeId,
  GameSettings,
  ItemId,
  OutfitBackpackStyle,
  OutfitHeadgearStyle,
  OutfitJacketStyle,
  RunSummary,
  SaveData,
  UpgradeKey,
} from './types';

export const DEFAULT_CHARACTER_OUTFIT: CharacterOutfit = {
  jacket: 'tactical_coat',
  headgear: 'none',
  backpack: 'field_pack',
  dyeColor: '#2d3b46',
};

function createDefaultBrStats(): BrMatchStats {
  return {
    matchesPlayed: 0,
    wins: 0,
    playerKills: 0,
    monsterKills: 0,
    totalDamage: 0,
    topTenFinishes: 0,
    seasonXp: 0,
    seasonTier: 'Drifter Bronze',
  };
}

function createDefaultInventory(): Record<ItemId, number> {
  return {
    medkit: 2,
    battery: 2,
    ghost_salt: 1,
    ward_key: 0,
    lab_key: 0,
    evidence_file: 0,
    surgical_log: 0,
    cursed_charm: 0,
  };
}

function createDefaultUpgrades(): Record<UpgradeKey, number> {
  return {
    health: 0,
    stamina: 0,
    strength: 0,
    speed: 0,
    resistance: 0,
    supernatural: 0,
  };
}

export function getRankForXp(xp: number) {
  let current = RANK_TABLE[0];
  for (const r of RANK_TABLE) {
    if (xp >= r.minXp) {
      current = r;
    } else {
      break;
    }
  }
  return current;
}

export function getNextRank(rank: number) {
  return RANK_TABLE.find((r) => r.rank === rank + 1) ?? null;
}

export function createInitialSave(now = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    playerName: 'Subject 09',
    xp: 0,
    rank: 1,
    ghostCores: 40, // Small starter reserve so player can test progression
    diamondWallet: 0,
    totalDiamondsLost: 0,
    upgrades: createDefaultUpgrades(),
    inventory: createDefaultInventory(),
    unlockedRegions: ['hospital'],
    storyProgress: 0,
    runsCompleted: 0,
    runsFailed: 0,
    bestSurvivalSeconds: 0,
    discoveredSecretsGlobal: [],
    settledRunIds: [],
    activeRun: null,
    lastPlayedAt: now,
    lastDecayCheckAt: now,
    lastDecayAmount: 0,
    settings: { ...DEFAULT_SETTINGS },
    selectedCharacter: 'vex',
    unlockedCharacters: ['vex', 'mara'],
    selectedMode: 'br_solo',
    favoriteLoadout: ['ash_carbine', 'grim_shotty', 'ward_pistol'],
    brStats: createDefaultBrStats(),
    outfit: { ...DEFAULT_CHARACTER_OUTFIT },
  };
}

function sanitizeNumber(value: unknown, fallback: number, min = 0, max = 1e9): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeSave(raw: unknown): SaveData {
  const base = createInitialSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveData>;

  const xp = Math.floor(sanitizeNumber(obj.xp, 0, 0, 10_000_000));
  const rankDef = getRankForXp(xp);

  const upgrades = createDefaultUpgrades();
  if (obj.upgrades && typeof obj.upgrades === 'object') {
    (Object.keys(upgrades) as UpgradeKey[]).forEach((k) => {
      upgrades[k] = Math.floor(
        sanitizeNumber(obj.upgrades?.[k], 0, 0, MAX_UPGRADE_LEVEL)
      );
    });
  }

  const inventory = createDefaultInventory();
  if (obj.inventory && typeof obj.inventory === 'object') {
    (Object.keys(inventory) as ItemId[]).forEach((k) => {
      inventory[k] = Math.floor(sanitizeNumber(obj.inventory?.[k], inventory[k], 0, 999));
    });
  }

  const rawLayoutId = obj.settings?.activeHudLayoutId;
  const activeHudLayoutId: HudLayoutSlotId =
    rawLayoutId === 'custom1' || rawLayoutId === 'custom2' || rawLayoutId === 'custom3'
      ? rawLayoutId
      : 'default';

  const settings: GameSettings = {
    // General
    language: obj.settings?.language === 'bn' ? 'bn' : 'en',
    notificationsEnabled: obj.settings?.notificationsEnabled !== false,
    privacyOnlineVisible: obj.settings?.privacyOnlineVisible !== false,
    // Graphics
    graphicsQuality:
      obj.settings?.graphicsQuality === 'low' ||
      obj.settings?.graphicsQuality === 'medium' ||
      obj.settings?.graphicsQuality === 'high' ||
      obj.settings?.graphicsQuality === 'ultra'
        ? obj.settings.graphicsQuality
        : DEFAULT_SETTINGS.graphicsQuality,
    fpsCap:
      obj.settings?.fpsCap === 30 ||
      obj.settings?.fpsCap === 45 ||
      obj.settings?.fpsCap === 60 ||
      obj.settings?.fpsCap === 0
        ? obj.settings.fpsCap
        : DEFAULT_SETTINGS.fpsCap,
    shadowQuality:
      obj.settings?.shadowQuality === 'off' ||
      obj.settings?.shadowQuality === 'low' ||
      obj.settings?.shadowQuality === 'high'
        ? obj.settings.shadowQuality
        : 'medium',
    textureQuality:
      obj.settings?.textureQuality === 'low' || obj.settings?.textureQuality === 'high'
        ? obj.settings.textureQuality
        : 'medium',
    antiAliasing: obj.settings?.antiAliasing !== false,
    renderResolution: sanitizeNumber(
      obj.settings?.renderResolution,
      DEFAULT_SETTINGS.renderResolution,
      0.6,
      1.0
    ),
    // Controls
    cameraSensitivity: sanitizeNumber(
      obj.settings?.cameraSensitivity,
      DEFAULT_SETTINGS.cameraSensitivity,
      0.3,
      2.0
    ),
    adsSensitivity: sanitizeNumber(
      obj.settings?.adsSensitivity,
      DEFAULT_SETTINGS.adsSensitivity,
      0.3,
      1.5
    ),
    gyroscopeEnabled: Boolean(obj.settings?.gyroscopeEnabled),
    touchMode:
      obj.settings?.touchMode === 'always' || obj.settings?.touchMode === 'off'
        ? obj.settings.touchMode
        : 'auto',
    touchScale: sanitizeNumber(obj.settings?.touchScale, DEFAULT_SETTINGS.touchScale, 0.8, 1.25),
    activeHudLayoutId,
    hudLayouts: sanitizeHudLayouts(obj.settings?.hudLayouts),
    // Audio
    masterVolume: sanitizeNumber(obj.settings?.masterVolume, DEFAULT_SETTINGS.masterVolume, 0, 1),
    musicVolume: sanitizeNumber(obj.settings?.musicVolume, DEFAULT_SETTINGS.musicVolume, 0, 1),
    sfxVolume: sanitizeNumber(obj.settings?.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0, 1),
    ghostVolume: sanitizeNumber(obj.settings?.ghostVolume, DEFAULT_SETTINGS.ghostVolume, 0, 1),
    voiceVolume: sanitizeNumber(obj.settings?.voiceVolume, DEFAULT_SETTINGS.voiceVolume, 0, 1),
    micVolume: sanitizeNumber(obj.settings?.micVolume, DEFAULT_SETTINGS.micVolume, 0, 1),
    muted: Boolean(obj.settings?.muted),
    // Gameplay
    cameraMode:
      obj.settings?.cameraMode === 'first-person' ? 'first-person' : 'third-person',
    autoPickup: obj.settings?.autoPickup !== false,
    aimAssist: obj.settings?.aimAssist !== false,
    quickInteract: obj.settings?.quickInteract !== false,
    dayNightMode:
      obj.settings?.dayNightMode === 'dusk' ||
      obj.settings?.dayNightMode === 'foggy_dawn' ||
      obj.settings?.dayNightMode === 'day' ||
      obj.settings?.dayNightMode === 'storm'
        ? obj.settings.dayNightMode
        : 'night',
  };

  const settledRunIds = Array.isArray(obj.settledRunIds)
    ? obj.settledRunIds.filter((s): s is string => typeof s === 'string').slice(-200)
    : [];

  const unlockedRegions = Array.isArray(obj.unlockedRegions)
    ? Array.from(new Set(['hospital', ...obj.unlockedRegions.filter((s): s is string => typeof s === 'string')]))
    : ['hospital'];

  const discoveredSecretsGlobal = Array.isArray(obj.discoveredSecretsGlobal)
    ? Array.from(new Set(obj.discoveredSecretsGlobal.filter((s): s is string => typeof s === 'string')))
    : [];

  const activeRun =
    obj.activeRun &&
    typeof obj.activeRun === 'object' &&
    typeof obj.activeRun.runId === 'string' &&
    obj.activeRun.settlementProcessed !== true &&
    !settledRunIds.includes(obj.activeRun.runId)
      ? {
          runId: obj.activeRun.runId,
          regionId: typeof obj.activeRun.regionId === 'string' ? obj.activeRun.regionId : 'hospital',
          startedAt: sanitizeNumber(obj.activeRun.startedAt, Date.now(), 0, Date.now() + 86400000),
          diamondSpawnRoom:
            typeof obj.activeRun.diamondSpawnRoom === 'string'
              ? obj.activeRun.diamondSpawnRoom
              : 'or_1',
          diamondValue: Math.floor(sanitizeNumber(obj.activeRun.diamondValue, 320, 100, 10000)),
          diamondCollected: Boolean(obj.activeRun.diamondCollected),
          extractionActive: Boolean(obj.activeRun.extractionActive),
          ghostCoresEarned: Math.floor(sanitizeNumber(obj.activeRun.ghostCoresEarned, 0, 0, 100000)),
          xpEarned: Math.floor(sanitizeNumber(obj.activeRun.xpEarned, 0, 0, 100000)),
          secretsFound: Array.isArray(obj.activeRun.secretsFound)
            ? obj.activeRun.secretsFound.filter((s): s is string => typeof s === 'string')
            : [],
          discoveredRooms: Array.isArray(obj.activeRun.discoveredRooms)
            ? obj.activeRun.discoveredRooms.filter((s): s is string => typeof s === 'string')
            : ['lobby'],
          evidenceCollected: Math.floor(sanitizeNumber(obj.activeRun.evidenceCollected, 0, 0, 100)),
          settlementProcessed: false,
          hasWardKey: obj.activeRun.hasWardKey === true,
          hasLabKey: obj.activeRun.hasLabKey === true,
          openedDoors: Array.isArray(obj.activeRun.openedDoors)
            ? obj.activeRun.openedDoors.filter((s): s is string => typeof s === 'string')
            : [],
          collectedLootIds: Array.isArray(obj.activeRun.collectedLootIds)
            ? obj.activeRun.collectedLootIds.filter((s): s is string => typeof s === 'string')
            : [],
          revealedSecretDoors: Array.isArray(obj.activeRun.revealedSecretDoors)
            ? obj.activeRun.revealedSecretDoors.filter((s): s is string => typeof s === 'string')
            : [],
        }
      : null;

  return {
    version: SAVE_VERSION,
    playerName: typeof obj.playerName === 'string' && obj.playerName.trim() ? obj.playerName.trim().slice(0, 24) : 'Subject 09',
    xp,
    rank: rankDef.rank,
    ghostCores: Math.floor(sanitizeNumber(obj.ghostCores, 40, 0, 10_000_000)),
    diamondWallet: Math.floor(sanitizeNumber(obj.diamondWallet, 0, 0, 100_000_000)),
    totalDiamondsLost: Math.floor(sanitizeNumber(obj.totalDiamondsLost, 0, 0, 100_000_000)),
    upgrades,
    inventory,
    unlockedRegions,
    storyProgress: Math.floor(sanitizeNumber(obj.storyProgress, 0, 0, 100)),
    runsCompleted: Math.floor(sanitizeNumber(obj.runsCompleted, 0, 0, 1_000_000)),
    runsFailed: Math.floor(sanitizeNumber(obj.runsFailed, 0, 0, 1_000_000)),
    bestSurvivalSeconds: Math.floor(sanitizeNumber(obj.bestSurvivalSeconds, 0, 0, 1_000_000)),
    discoveredSecretsGlobal,
    settledRunIds,
    activeRun,
    lastPlayedAt: sanitizeNumber(obj.lastPlayedAt, Date.now(), 0, Date.now() + 86400000),
    lastDecayCheckAt: sanitizeNumber(obj.lastDecayCheckAt, Date.now(), 0, Date.now() + 86400000),
    lastDecayAmount: Math.floor(sanitizeNumber(obj.lastDecayAmount, 0, 0, 1_000_000)),
    settings,
    selectedCharacter:
      obj.selectedCharacter === 'vex' ||
      obj.selectedCharacter === 'mara' ||
      obj.selectedCharacter === 'kael' ||
      obj.selectedCharacter === 'dante'
        ? obj.selectedCharacter
        : 'vex',
    unlockedCharacters: Array.isArray(obj.unlockedCharacters)
      ? Array.from(
          new Set<CharacterId>([
            'vex',
            'mara',
            ...obj.unlockedCharacters.filter(
              (c): c is CharacterId => c === 'vex' || c === 'mara' || c === 'kael' || c === 'dante'
            ),
          ])
        )
      : ['vex', 'mara'],
    selectedMode:
      obj.selectedMode === 'br_solo' ||
      obj.selectedMode === 'br_duo' ||
      obj.selectedMode === 'br_squad' ||
      obj.selectedMode === 'ghost_hunt' ||
      obj.selectedMode === 'boss_survival' ||
      obj.selectedMode === 'training' ||
      obj.selectedMode === 'ranked_survival' ||
      obj.selectedMode === 'hospital_extraction'
        ? obj.selectedMode
        : 'br_solo',
    favoriteLoadout: Array.isArray(obj.favoriteLoadout)
      ? obj.favoriteLoadout.filter((w): w is string => typeof w === 'string').slice(0, 3)
      : ['ash_carbine', 'grim_shotty', 'ward_pistol'],
    brStats: (() => {
      const b = (obj.brStats ?? {}) as Partial<BrMatchStats>;
      const seasonXp = Math.floor(sanitizeNumber(b.seasonXp, 0, 0, 10_000_000));
      return {
        matchesPlayed: Math.floor(sanitizeNumber(b.matchesPlayed, 0, 0, 1_000_000)),
        wins: Math.floor(sanitizeNumber(b.wins, 0, 0, 1_000_000)),
        playerKills: Math.floor(sanitizeNumber(b.playerKills, 0, 0, 10_000_000)),
        monsterKills: Math.floor(sanitizeNumber(b.monsterKills, 0, 0, 10_000_000)),
        totalDamage: Math.floor(sanitizeNumber(b.totalDamage, 0, 0, 100_000_000)),
        topTenFinishes: Math.floor(sanitizeNumber(b.topTenFinishes, 0, 0, 1_000_000)),
        seasonXp,
        seasonTier: getSeasonTier(seasonXp),
      };
    })(),
    outfit: (() => {
      const o = (obj.outfit ?? {}) as Partial<CharacterOutfit>;
      const validJackets: OutfitJacketStyle[] = ['tactical_coat', 'ranger_vest', 'urban_hoodie'];
      const validHeadgear: OutfitHeadgearStyle[] = ['none', 'combat_helmet', 'boonie_hat', 'gas_mask', 'bandana_mask'];
      const validBackpacks: OutfitBackpackStyle[] = ['none', 'field_pack', 'assault_rig', 'medic_bag'];
      const dye = typeof o.dyeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(o.dyeColor)
        ? o.dyeColor
        : DEFAULT_CHARACTER_OUTFIT.dyeColor;
      return {
        jacket: validJackets.includes(o.jacket as OutfitJacketStyle)
          ? (o.jacket as OutfitJacketStyle)
          : DEFAULT_CHARACTER_OUTFIT.jacket,
        headgear: validHeadgear.includes(o.headgear as OutfitHeadgearStyle)
          ? (o.headgear as OutfitHeadgearStyle)
          : DEFAULT_CHARACTER_OUTFIT.headgear,
        backpack: validBackpacks.includes(o.backpack as OutfitBackpackStyle)
          ? (o.backpack as OutfitBackpackStyle)
          : DEFAULT_CHARACTER_OUTFIT.backpack,
        dyeColor: dye,
      };
    })(),
  };
}

export function applyInactivityDecay(save: SaveData, now = Date.now()): SaveData {
  const inactiveMs = now - save.lastPlayedAt;
  if (inactiveMs <= INACTIVITY_GRACE_MS || save.xp <= 0) {
    return { ...save, lastDecayCheckAt: now, lastDecayAmount: 0 };
  }
  const DAY_MS = 24 * 60 * 60 * 1000;
  // Exact rule: 0% during first 3 full days (72h), then 5% per additional inactive day
  const extraDays = Math.max(1, Math.ceil((inactiveMs - INACTIVITY_GRACE_MS) / DAY_MS));
  const decayFactor = Math.min(0.65, extraDays * DAILY_DECAY_RATE);
  const lostXp = Math.max(1, Math.floor(save.xp * decayFactor));
  const nextXp = Math.max(0, save.xp - lostXp);
  const nextRank = getRankForXp(nextXp).rank;
  return {
    ...save,
    xp: nextXp,
    rank: nextRank,
    lastDecayCheckAt: now,
    lastDecayAmount: lostXp,
    lastPlayedAt: now,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw);
    const clean = sanitizeSave(parsed);
    const decayed = applyInactivityDecay(clean);
    persistSave(decayed);
    return decayed;
  } catch {
    return createInitialSave();
  }
}

export function persistSave(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota failures gracefully
  }
}

export function resetSave(): SaveData {
  const fresh = createInitialSave();
  persistSave(fresh);
  return fresh;
}

export function generateRunId(): string {
  return `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function startNewActiveRun(save: SaveData, regionId: string, diamondSpawnRoom: string, baseDiamondValue: number): {
  save: SaveData;
  run: ActiveRunState;
} {
  const rankDef = getRankForXp(save.xp);
  const scaledDiamond = Math.round(baseDiamondValue * (1 + rankDef.diamondBonusPct / 100));
  const run: ActiveRunState = {
    runId: generateRunId(),
    regionId,
    startedAt: Date.now(),
    diamondSpawnRoom,
    diamondValue: scaledDiamond,
    diamondCollected: false,
    extractionActive: false,
    ghostCoresEarned: 0,
    xpEarned: 0,
    secretsFound: [],
    discoveredRooms: ['lobby'],
    evidenceCollected: 0,
    settlementProcessed: false,
    hasWardKey: false,
    hasLabKey: false,
    openedDoors: [],
    collectedLootIds: [],
    revealedSecretDoors: [],
  };

  // Keys are run-scoped in Chapter 1 so players must explore to unlock rooms each run
  const nextInventory: Record<ItemId, number> = {
    ...save.inventory,
    ward_key: 0,
    lab_key: 0,
    medkit: Math.max(save.inventory.medkit, 2),
    battery: Math.max(save.inventory.battery, 2),
    ghost_salt: Math.max(save.inventory.ghost_salt, 1),
  };

  const nextSave: SaveData = {
    ...save,
    inventory: nextInventory,
    activeRun: run,
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return { save: nextSave, run };
}

/**
 * Atomic, idempotent run settlement.
 * Guarantees ZERO duplicate Diamond crediting or Ghost Core duplication.
 */
export function settleRun(
  save: SaveData,
  params: {
    runId: string;
    outcome: 'extracted' | 'died';
    regionName: string;
    diamondCollected: boolean;
    diamondRunValue: number;
    ghostCoresEarned: number;
    xpEarned: number;
    secretsFound: string[];
    survivalSeconds: number;
    causeOfDeath?: string;
  }
): { save: SaveData; summary: RunSummary } {
  const walletBefore = save.diamondWallet;
  const rankBefore = save.rank;

  const alreadySettled =
    save.settledRunIds.includes(params.runId) ||
    Boolean(save.activeRun && save.activeRun.runId === params.runId && save.activeRun.settlementProcessed);

  if (alreadySettled) {
    return {
      save,
      summary: {
        runId: params.runId,
        outcome: params.outcome,
        regionName: params.regionName,
        diamondCollected: params.diamondCollected,
        diamondRunValue: Math.max(0, Math.floor(params.diamondRunValue)),
        diamondRetained: 0,
        diamondLost: 0,
        walletBefore,
        walletAfter: walletBefore,
        ghostCoresEarned: 0,
        xpEarned: 0,
        rankBefore,
        rankAfter: rankBefore,
        rankName: getRankForXp(save.xp).name,
        secretsFound: params.secretsFound.length,
        survivalSeconds: Math.max(0, Math.floor(params.survivalSeconds)),
        causeOfDeath: params.causeOfDeath,
        duplicateBlocked: true,
      },
    };
  }

  // Strictly validate Diamond value against activeRun when matching to prevent tampering
  const safeDiamondValue =
    save.activeRun && save.activeRun.runId === params.runId
      ? Math.floor(sanitizeNumber(save.activeRun.diamondValue, 0, 0, 10000))
      : Math.floor(sanitizeNumber(params.diamondRunValue, 0, 0, 10000));

  const safeDiamondCollected =
    save.activeRun && save.activeRun.runId === params.runId
      ? Boolean(params.diamondCollected || save.activeRun.diamondCollected)
      : Boolean(params.diamondCollected);

  let diamondRetained = 0;
  let diamondLost = 0;
  if (safeDiamondCollected && safeDiamondValue > 0) {
    if (params.outcome === 'extracted') {
      diamondRetained = safeDiamondValue;
      diamondLost = 0;
    } else {
      // Death rule: 50% retained, 50% permanently lost
      diamondRetained = Math.floor(safeDiamondValue * 0.5);
      diamondLost = safeDiamondValue - diamondRetained;
    }
  }

  const safeXpEarned = Math.floor(sanitizeNumber(params.xpEarned, 0, 0, 5000));
  const safeRunCores = Math.floor(sanitizeNumber(params.ghostCoresEarned, 0, 0, 2500));
  const safeSurvivalSeconds = Math.floor(sanitizeNumber(params.survivalSeconds, 0, 0, 1_000_000));

  const nextXp = save.xp + safeXpEarned;
  const nextRankDef = getRankForXp(nextXp);
  let rankBonusCores = 0;
  for (const r of RANK_TABLE) {
    if (r.rank > rankBefore && r.rank <= nextRankDef.rank) {
      rankBonusCores += r.coreReward;
    }
  }

  const totalGhostCores = safeRunCores + rankBonusCores;

  const nextSave: SaveData = {
    ...save,
    xp: nextXp,
    rank: nextRankDef.rank,
    ghostCores: save.ghostCores + totalGhostCores,
    diamondWallet: save.diamondWallet + diamondRetained,
    totalDiamondsLost: save.totalDiamondsLost + diamondLost,
    runsCompleted: save.runsCompleted + (params.outcome === 'extracted' ? 1 : 0),
    runsFailed: save.runsFailed + (params.outcome === 'died' ? 1 : 0),
    bestSurvivalSeconds: Math.max(save.bestSurvivalSeconds, safeSurvivalSeconds),
    storyProgress:
      params.outcome === 'extracted'
        ? Math.min(100, Math.max(save.storyProgress, 15 + save.runsCompleted * 10))
        : save.storyProgress,
    discoveredSecretsGlobal: Array.from(
      new Set([...save.discoveredSecretsGlobal, ...params.secretsFound])
    ),
    settledRunIds: [...save.settledRunIds, params.runId].slice(-200),
    activeRun: null,
    lastPlayedAt: Date.now(),
  };

  persistSave(nextSave);

  return {
    save: nextSave,
    summary: {
      runId: params.runId,
      outcome: params.outcome,
      regionName: params.regionName,
      diamondCollected: safeDiamondCollected,
      diamondRunValue: safeDiamondValue,
      diamondRetained,
      diamondLost,
      walletBefore,
      walletAfter: nextSave.diamondWallet,
      ghostCoresEarned: totalGhostCores,
      xpEarned: safeXpEarned,
      rankBefore,
      rankAfter: nextRankDef.rank,
      rankName: nextRankDef.name,
      secretsFound: params.secretsFound.length,
      survivalSeconds: safeSurvivalSeconds,
      causeOfDeath: params.causeOfDeath,
    },
  };
}

export function purchaseUpgrade(save: SaveData, key: UpgradeKey): SaveData | null {
  const currentLevel = save.upgrades[key] ?? 0;
  if (currentLevel >= MAX_UPGRADE_LEVEL) return null;
  const cost = getUpgradeCost(key, currentLevel);
  if (save.ghostCores < cost) return null;

  const nextSave: SaveData = {
    ...save,
    ghostCores: save.ghostCores - cost,
    upgrades: {
      ...save.upgrades,
      [key]: currentLevel + 1,
    },
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return nextSave;
}

export function craftSupplyWithCores(save: SaveData, itemId: 'medkit' | 'battery' | 'ghost_salt'): SaveData | null {
  const costs = { medkit: 20, battery: 15, ghost_salt: 25 };
  const cost = costs[itemId];
  if (save.ghostCores < cost) return null;
  const nextSave: SaveData = {
    ...save,
    ghostCores: save.ghostCores - cost,
    inventory: {
      ...save.inventory,
      [itemId]: (save.inventory[itemId] ?? 0) + 1,
    },
    lastPlayedAt: Date.now(),
  };
  persistSave(nextSave);
  return nextSave;
}

export function updateSettings(save: SaveData, patch: Partial<GameSettings>): SaveData {
  const nextSave: SaveData = {
    ...save,
    settings: {
      ...save.settings,
      ...patch,
      renderResolution: sanitizeNumber(
        patch.renderResolution ?? save.settings.renderResolution,
        1.0,
        0.6,
        1.0
      ),
      cameraSensitivity: sanitizeNumber(
        patch.cameraSensitivity ?? save.settings.cameraSensitivity,
        1.0,
        0.3,
        2.0
      ),
      adsSensitivity: sanitizeNumber(
        patch.adsSensitivity ?? save.settings.adsSensitivity,
        0.65,
        0.3,
        1.5
      ),
      touchScale: sanitizeNumber(
        patch.touchScale ?? save.settings.touchScale,
        1.0,
        0.8,
        1.25
      ),
      masterVolume: sanitizeNumber(patch.masterVolume ?? save.settings.masterVolume, 0.75, 0, 1),
      musicVolume: sanitizeNumber(patch.musicVolume ?? save.settings.musicVolume, 0.6, 0, 1),
      sfxVolume: sanitizeNumber(patch.sfxVolume ?? save.settings.sfxVolume, 0.85, 0, 1),
      ghostVolume: sanitizeNumber(patch.ghostVolume ?? save.settings.ghostVolume, 0.9, 0, 1),
      voiceVolume: sanitizeNumber(patch.voiceVolume ?? save.settings.voiceVolume, 0.85, 0, 1),
      micVolume: sanitizeNumber(patch.micVolume ?? save.settings.micVolume, 0.9, 0, 1),
      hudLayouts: patch.hudLayouts
        ? sanitizeHudLayouts(patch.hudLayouts)
        : save.settings.hudLayouts ?? createAllDefaultHudLayouts(),
    },
  };
  persistSave(nextSave);
  return nextSave;
}

export function updatePlayerName(save: SaveData, name: string): SaveData {
  const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 24);
  if (!cleaned) return save;
  const next: SaveData = { ...save, playerName: cleaned, lastPlayedAt: Date.now() };
  persistSave(next);
  return next;
}

export function saveHudLayout(
  save: SaveData,
  slotId: HudLayoutSlotId,
  layout: HudLayoutProfile
): SaveData {
  const sanitized = sanitizeHudLayouts({
    ...save.settings.hudLayouts,
    [slotId]: { ...layout, id: slotId },
  });
  return updateSettings(save, {
    activeHudLayoutId: slotId,
    hudLayouts: sanitized,
    cameraSensitivity: layout.cameraAreaSensitivity,
  });
}

export function selectCharacter(save: SaveData, id: CharacterId): SaveData {
  if (!save.unlockedCharacters.includes(id)) return save;
  const next = { ...save, selectedCharacter: id };
  persistSave(next);
  return next;
}

export function unlockCharacter(save: SaveData, id: CharacterId): SaveData | null {
  if (save.unlockedCharacters.includes(id)) return save;
  const def = CHARACTER_MAP[id];
  if (!def || save.ghostCores < def.unlockCostCores) return null;
  const next: SaveData = {
    ...save,
    ghostCores: save.ghostCores - def.unlockCostCores,
    unlockedCharacters: [...save.unlockedCharacters, id],
    selectedCharacter: id,
  };
  persistSave(next);
  return next;
}

export function selectMode(save: SaveData, mode: GameModeId): SaveData {
  const next = { ...save, selectedMode: mode };
  persistSave(next);
  return next;
}

export function updateOutfit(save: SaveData, patch: Partial<CharacterOutfit>): SaveData {
  const dye = patch.dyeColor && /^#[0-9a-fA-F]{6}$/.test(patch.dyeColor)
    ? patch.dyeColor
    : save.outfit.dyeColor;
  const next: SaveData = {
    ...save,
    outfit: {
      ...save.outfit,
      ...patch,
      dyeColor: dye,
    },
    lastPlayedAt: Date.now(),
  };
  persistSave(next);
  return next;
}

export function settleBrMatch(
  save: SaveData,
  params: {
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
    diamondCarried: boolean;
    diamondValue: number;
    ghostCoresEarned: number;
    xpEarned: number;
    causeOfDeath?: string;
    isOfflineBots: boolean;
  }
): { save: SaveData; summary: BrMatchSummary } {
  const rankBefore = save.rank;
  if (save.settledRunIds.includes(params.matchId)) {
    return {
      save,
      summary: {
        matchId: params.matchId,
        mode: params.mode,
        placement: params.placement,
        totalPlayers: params.totalPlayers,
        victory: params.victory,
        playerKills: params.playerKills,
        monsterKills: params.monsterKills,
        damageDealt: params.damageDealt,
        survivalSeconds: params.survivalSeconds,
        headshots: params.headshots,
        revives: params.revives,
        xpEarned: 0,
        ghostCoresEarned: 0,
        diamondRetained: 0,
        diamondLost: 0,
        rankBefore,
        rankAfter: rankBefore,
        rankName: getRankForXp(save.xp).name,
        causeOfDeath: params.causeOfDeath,
        isOfflineBots: params.isOfflineBots,
      },
    };
  }

  const safeDiamond = Math.floor(sanitizeNumber(params.diamondValue, 0, 0, 5000));
  let diamondRetained = 0;
  let diamondLost = 0;
  if (params.diamondCarried && safeDiamond > 0) {
    if (params.victory) {
      diamondRetained = safeDiamond;
    } else {
      diamondRetained = Math.floor(safeDiamond * 0.5);
      diamondLost = safeDiamond - diamondRetained;
    }
  }

  const safeXp = Math.floor(sanitizeNumber(params.xpEarned, 0, 0, 8000));
  const safeCores = Math.floor(sanitizeNumber(params.ghostCoresEarned, 0, 0, 3000));
  const safeTime = Math.floor(sanitizeNumber(params.survivalSeconds, 0, 0, 100000));
  const safeKills = Math.floor(sanitizeNumber(params.playerKills, 0, 0, 100));
  const safeMonsterKills = Math.floor(sanitizeNumber(params.monsterKills, 0, 0, 500));
  const safeDamage = Math.floor(sanitizeNumber(params.damageDealt, 0, 0, 200000));

  const nextXp = save.xp + safeXp;
  const nextRankDef = getRankForXp(nextXp);
  let rankBonusCores = 0;
  for (const r of RANK_TABLE) {
    if (r.rank > rankBefore && r.rank <= nextRankDef.rank) {
      rankBonusCores += r.coreReward;
    }
  }

  const totalCores = safeCores + rankBonusCores;
  const nextSeasonXp = save.brStats.seasonXp + safeXp;
  const countedAsBr = params.mode !== 'training';

  const nextSave: SaveData = {
    ...save,
    xp: nextXp,
    rank: nextRankDef.rank,
    ghostCores: save.ghostCores + totalCores,
    diamondWallet: save.diamondWallet + diamondRetained,
    totalDiamondsLost: save.totalDiamondsLost + diamondLost,
    runsCompleted: save.runsCompleted + (params.victory ? 1 : 0),
    runsFailed: save.runsFailed + (!params.victory && countedAsBr ? 1 : 0),
    bestSurvivalSeconds: Math.max(save.bestSurvivalSeconds, safeTime),
    settledRunIds: [...save.settledRunIds, params.matchId].slice(-200),
    lastPlayedAt: Date.now(),
    brStats: {
      matchesPlayed: save.brStats.matchesPlayed + (countedAsBr ? 1 : 0),
      wins: save.brStats.wins + (params.victory && countedAsBr ? 1 : 0),
      playerKills: save.brStats.playerKills + safeKills,
      monsterKills: save.brStats.monsterKills + safeMonsterKills,
      totalDamage: save.brStats.totalDamage + safeDamage,
      topTenFinishes:
        save.brStats.topTenFinishes + (countedAsBr && params.placement <= 10 ? 1 : 0),
      seasonXp: nextSeasonXp,
      seasonTier: getSeasonTier(nextSeasonXp),
    },
  };

  persistSave(nextSave);

  return {
    save: nextSave,
    summary: {
      matchId: params.matchId,
      mode: params.mode,
      placement: params.placement,
      totalPlayers: params.totalPlayers,
      victory: params.victory,
      playerKills: safeKills,
      monsterKills: safeMonsterKills,
      damageDealt: safeDamage,
      survivalSeconds: safeTime,
      headshots: Math.floor(sanitizeNumber(params.headshots, 0, 0, 200)),
      revives: Math.floor(sanitizeNumber(params.revives, 0, 0, 50)),
      xpEarned: safeXp,
      ghostCoresEarned: totalCores,
      diamondRetained,
      diamondLost,
      rankBefore,
      rankAfter: nextRankDef.rank,
      rankName: nextRankDef.name,
      causeOfDeath: params.causeOfDeath,
      isOfflineBots: params.isOfflineBots,
    },
  };
}

