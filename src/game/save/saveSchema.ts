import { GAME_CONFIG } from '../../data/gameConfig';

export const CURRENT_SAVE_VERSION = 2;

export interface SavedVector3 {
  x: number;
  y: number;
  z: number;
}

export interface SavedBeeInstance {
  instanceId: string;
  beeTypeId: string;
  slotIndex: number;
  level: number;
  bond: number;
  energy: number;
  gifted: boolean;
  mutationId: string | null;
}

export interface SaveData {
  schemaVersion: number;
  savedAt: number;
  player: {
    position: SavedVector3;
    spawnPosition: SavedVector3;
    health: number;
    maxHealth: number;
  };
  economy: {
    honey: number;
    totalHoneyEarned: number;
    pollen: number;
    pollenByColor: {
      white: number;
      red: number;
      blue: number;
    };
    tickets: number;
  };
  equipment: {
    collectorId: string;
    backpackId: string;
    backpackCapacity: number;
    maskId: string | null;
    leftGuardId: string | null;
    rightGuardId: string | null;
    beltId: string | null;
    bootsId: string | null;
    sprinklerId: string | null;
    gliderId: string | null;
  };
  hive: {
    claimedHiveIndex: number | null;
    unlockedSlots: number;
    bees: SavedBeeInstance[];
  };
  inventory: {
    eggs: Record<string, number>;
    items: Record<string, number>;
    stickers: string[];
    beequips: string[];
    planters: Record<string, number>;
  };
  progression: {
    unlockedFieldIds: string[];
    completedQuestIds: string[];
    discoveredBeeTypes: string[];
    badges: Record<string, string>;
    amulets: Record<string, unknown>;
  };
  settings: {
    muted: boolean;
    cameraDistance: number;
  };
}

export function createDefaultSave(now: number = Date.now()): SaveData {
  const spawn = GAME_CONFIG.worldScale.defaultSpawn;
  return {
    schemaVersion: CURRENT_SAVE_VERSION,
    savedAt: now,
    player: {
      position: { x: spawn.x, y: spawn.y, z: spawn.z },
      spawnPosition: { x: spawn.x, y: spawn.y, z: spawn.z },
      health: 100,
      maxHealth: 100,
    },
    economy: {
      honey: 0,
      totalHoneyEarned: 0,
      pollen: 0,
      pollenByColor: {
        white: 0,
        red: 0,
        blue: 0,
      },
      tickets: 0,
    },
    equipment: {
      collectorId: GAME_CONFIG.starterEquipment.collectorId,
      backpackId: GAME_CONFIG.starterEquipment.backpackId,
      backpackCapacity: GAME_CONFIG.starterEquipment.backpackCapacity,
      maskId: null,
      leftGuardId: null,
      rightGuardId: null,
      beltId: null,
      bootsId: null,
      sprinklerId: null,
      gliderId: null,
    },
    hive: {
      claimedHiveIndex: null,
      unlockedSlots: GAME_CONFIG.hive.defaultSlots,
      bees: [],
    },
    inventory: {
      eggs: {},
      items: {},
      stickers: [],
      beequips: [],
      planters: {},
    },
    progression: {
      unlockedFieldIds: [
        'sunflower',
        'dandelion',
        'mushroom',
        'blue_flower',
        'clover',
      ],
      completedQuestIds: [],
      discoveredBeeTypes: [],
      badges: {},
      amulets: {},
    },
    settings: {
      muted: false,
      cameraDistance: GAME_CONFIG.camera.defaultDistance,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function nullableStringOr(value: unknown, fallback: string | null): string | null {
  if (value === null) return null;
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

function parseVector3(value: unknown, fallback: SavedVector3): SavedVector3 {
  if (!isRecord(value)) return { ...fallback };
  return {
    x: finiteOr(value.x, fallback.x),
    y: finiteOr(value.y, fallback.y),
    z: finiteOr(value.z, fallback.z),
  };
}

function deriveDiscoveredBeeTypes(
  rawDiscovered: unknown,
  bees: readonly SavedBeeInstance[],
): string[] {
  const seen = new Set<string>();
  if (Array.isArray(rawDiscovered)) {
    for (const item of rawDiscovered) {
      if (typeof item === 'string' && item.trim().length > 0) {
        seen.add(item.trim());
      }
    }
  }
  for (const bee of bees) {
    if (
      isRecord(bee) &&
      typeof bee.beeTypeId === 'string' &&
      bee.beeTypeId.trim().length > 0
    ) {
      seen.add(bee.beeTypeId.trim());
    }
  }
  return Array.from(seen);
}

/**
 * Safely migrates any older (v0 / v1) or partially shaped save object to CURRENT_SAVE_VERSION (v2)
 * without erasing existing valid player progress.
 *
 * v1 -> v2 migration notes:
 * - Preserves honey, totalHoneyEarned, pollen, pollenByColor, tickets, equipment, hive, bees,
 *   inventory, progression, and muted setting.
 * - Derives backward-compatible `progression.discoveredBeeTypes` from owned `hive.bees`.
 * - Resets legacy compressed v1 player coordinates & cameraDistance to the 1:1 Roblox stud
 *   Starter Plaza origin so returning players never spawn inside the 225-stud Hive Row monolith.
 */
export function migrateSaveData(raw: unknown, now: number = Date.now()): SaveData {
  const defaults = createDefaultSave(now);
  if (!isRecord(raw)) {
    return defaults;
  }

  const rawVersion = finiteOr(raw.schemaVersion, 0);
  const isLegacyPreV2 = rawVersion < 2;

  const rawPlayer = isRecord(raw.player) ? raw.player : {};
  const rawEconomy = isRecord(raw.economy) ? raw.economy : {};
  const rawPollenColor = isRecord(rawEconomy.pollenByColor)
    ? rawEconomy.pollenByColor
    : {};
  const rawEquipment = isRecord(raw.equipment) ? raw.equipment : {};
  const rawHive = isRecord(raw.hive) ? raw.hive : {};
  const rawInventory = isRecord(raw.inventory) ? raw.inventory : {};
  const rawProgression = isRecord(raw.progression) ? raw.progression : {};
  const rawSettings = isRecord(raw.settings) ? raw.settings : {};

  // Preserve legacy flat honey/pollen fields from hypothetical pre-v1 saves
  const legacyHoney = finiteOr(raw.honey, defaults.economy.honey);
  const legacyPollen = finiteOr(raw.pollen, defaults.economy.pollen);

  const unlockedSlots = Math.min(
    GAME_CONFIG.hive.maxSlots,
    Math.max(
      GAME_CONFIG.hive.defaultSlots,
      Math.floor(finiteOr(rawHive.unlockedSlots, defaults.hive.unlockedSlots)),
    ),
  );

  const backpackCapacity = Math.max(
    1,
    Math.floor(
      finiteOr(
        rawEquipment.backpackCapacity,
        defaults.equipment.backpackCapacity,
      ),
    ),
  );

  const pollen = Math.max(
    0,
    Math.min(
      backpackCapacity,
      finiteOr(rawEconomy.pollen, legacyPollen),
    ),
  );

  const defaultSpawn = { ...defaults.player.spawnPosition };
  const parsedPos = isLegacyPreV2
    ? { ...defaultSpawn }
    : parseVector3(rawPlayer.position, defaults.player.position);
  const parsedSpawn = isLegacyPreV2
    ? { ...defaultSpawn }
    : parseVector3(rawPlayer.spawnPosition, defaults.player.spawnPosition);

  // Guard against spawning inside the 1:1 stud Six-Hive Row monolith (X[-112.5..112.5], Z[6.2..13.5], Y<54)
  const inHiveRow = (p: SavedVector3) =>
    p.x >= -114.0 && p.x <= 114.0 && p.z >= 5.0 && p.z <= 15.0 && p.y < 56.0;
  const safePos = inHiveRow(parsedPos) ? { ...defaultSpawn } : parsedPos;
  const safeSpawn = inHiveRow(parsedSpawn) ? { ...defaultSpawn } : parsedSpawn;

  const bees = Array.isArray(rawHive.bees)
    ? (rawHive.bees as SavedBeeInstance[])
    : [];

  const discoveredBeeTypes = deriveDiscoveredBeeTypes(
    rawProgression.discoveredBeeTypes,
    bees,
  );

  const rawCameraDistance = finiteOr(
    rawSettings.cameraDistance,
    defaults.settings.cameraDistance,
  );
  const migratedCameraDistance = isLegacyPreV2
    ? defaults.settings.cameraDistance
    : Math.min(
        GAME_CONFIG.camera.maxDistance,
        Math.max(GAME_CONFIG.camera.minDistance, rawCameraDistance),
      );

  return {
    schemaVersion: CURRENT_SAVE_VERSION,
    savedAt: finiteOr(raw.savedAt, now),
    player: {
      position: safePos,
      spawnPosition: safeSpawn,
      health: Math.max(0, finiteOr(rawPlayer.health, defaults.player.health)),
      maxHealth: Math.max(
        1,
        finiteOr(rawPlayer.maxHealth, defaults.player.maxHealth),
      ),
    },
    economy: {
      honey: Math.max(0, finiteOr(rawEconomy.honey, legacyHoney)),
      totalHoneyEarned: Math.max(
        0,
        finiteOr(rawEconomy.totalHoneyEarned, legacyHoney),
      ),
      pollen,
      pollenByColor: {
        white: Math.max(0, finiteOr(rawPollenColor.white, 0)),
        red: Math.max(0, finiteOr(rawPollenColor.red, 0)),
        blue: Math.max(0, finiteOr(rawPollenColor.blue, 0)),
      },
      tickets: Math.max(0, Math.floor(finiteOr(rawEconomy.tickets, 0))),
    },
    equipment: {
      collectorId: stringOr(
        rawEquipment.collectorId,
        defaults.equipment.collectorId,
      ),
      backpackId: stringOr(
        rawEquipment.backpackId,
        defaults.equipment.backpackId,
      ),
      backpackCapacity,
      maskId: nullableStringOr(rawEquipment.maskId, null),
      leftGuardId: nullableStringOr(rawEquipment.leftGuardId, null),
      rightGuardId: nullableStringOr(rawEquipment.rightGuardId, null),
      beltId: nullableStringOr(rawEquipment.beltId, null),
      bootsId: nullableStringOr(rawEquipment.bootsId, null),
      sprinklerId: nullableStringOr(rawEquipment.sprinklerId, null),
      gliderId: nullableStringOr(rawEquipment.gliderId, null),
    },
    hive: {
      claimedHiveIndex:
        typeof rawHive.claimedHiveIndex === 'number' &&
        Number.isInteger(rawHive.claimedHiveIndex) &&
        rawHive.claimedHiveIndex >= 0 &&
        rawHive.claimedHiveIndex < 6
          ? rawHive.claimedHiveIndex
          : null,
      unlockedSlots,
      bees,
    },
    inventory: {
      eggs: isRecord(rawInventory.eggs)
        ? (rawInventory.eggs as Record<string, number>)
        : {},
      items: isRecord(rawInventory.items)
        ? (rawInventory.items as Record<string, number>)
        : {},
      stickers: Array.isArray(rawInventory.stickers)
        ? rawInventory.stickers.filter((s): s is string => typeof s === 'string')
        : [],
      beequips: Array.isArray(rawInventory.beequips)
        ? rawInventory.beequips.filter((s): s is string => typeof s === 'string')
        : [],
      planters: isRecord(rawInventory.planters)
        ? (rawInventory.planters as Record<string, number>)
        : {},
    },
    progression: {
      unlockedFieldIds: Array.isArray(rawProgression.unlockedFieldIds)
        ? rawProgression.unlockedFieldIds.filter(
            (s): s is string => typeof s === 'string',
          )
        : [...defaults.progression.unlockedFieldIds],
      completedQuestIds: Array.isArray(rawProgression.completedQuestIds)
        ? rawProgression.completedQuestIds.filter(
            (s): s is string => typeof s === 'string',
          )
        : [],
      discoveredBeeTypes,
      badges: isRecord(rawProgression.badges)
        ? (rawProgression.badges as Record<string, string>)
        : {},
      amulets: isRecord(rawProgression.amulets)
        ? (rawProgression.amulets as Record<string, unknown>)
        : {},
    },
    settings: {
      muted:
        typeof rawSettings.muted === 'boolean'
          ? rawSettings.muted
          : defaults.settings.muted,
      cameraDistance: migratedCameraDistance,
    },
  };
}

export function serializeSave(data: SaveData): string {
  return JSON.stringify({
    ...data,
    schemaVersion: CURRENT_SAVE_VERSION,
    savedAt: Date.now(),
  });
}

export function deserializeSave(
  serialized: string | null | undefined,
  now: number = Date.now(),
): { data: SaveData; recoveredFromError: boolean } {
  if (!serialized) {
    return { data: createDefaultSave(now), recoveredFromError: false };
  }
  try {
    const parsed: unknown = JSON.parse(serialized);
    return { data: migrateSaveData(parsed, now), recoveredFromError: false };
  } catch {
    return { data: createDefaultSave(now), recoveredFromError: true };
  }
}
