/**
 * Canonical Stage 5 Sub-Place Portal Architecture:
 * - `hive_hub_sub` (Hive Hub: Hub Field, 697 flowers; entered via `hive_hub_portal` in East 20-Bee)
 * - `retro_swarm_sub` (Retro Swarm Challenge: Mixed, Blue, Red, White Brick Fields; entered via `retro_swarm_portal` by Dapper Bear)
 * - `gummy_lair_sub` (Gummy Bear's Lair: sky-suspended chamber; entered via `gummy_egg_claim` + Goo Hotshot Badge + Gumdrop)
 *
 * Pure TypeScript (zero Three.js dependency). Because `WORLD_REFERENCE` records `coordinates_threejs: null`
 * for sub-place interiors, each sub-place runs in an isolated, bounded placeholder stub room with a
 * clean Return-to-Mountain exit pad that restores the player to their overworld entry point without
 * corrupting overworld coordinates or save state.
 */

import {
  getFieldReference,
  getLandmarkReference,
  getZoneReference,
} from '../../data/worldReferenceLoader';

export type SubPlaceId = 'hive_hub_sub' | 'retro_swarm_sub' | 'gummy_lair_sub';

export interface SubPlacePoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SubPlaceFieldStub {
  readonly id: string;
  readonly referenceId: string;
  readonly name: string;
  readonly flowerCount: number;
  readonly offsetX: number;
  readonly offsetZ: number;
  readonly width: number;
  readonly depth: number;
  readonly accentColor: number;
}

export interface SubPlaceDef {
  readonly id: SubPlaceId;
  readonly name: string;
  readonly entryLandmarkId: string;
  readonly requiredBees: number;
  readonly requiresGooHotshotBadge: boolean;
  readonly requiresGumdrop: boolean;
  readonly entryPortalPos: SubPlacePoint;
  /** Safe main-mountain return point immediately outside the entry portal. */
  readonly returnAnchor: SubPlacePoint;
  readonly returnFacingYaw: number;
  /** Isolated stub-room interior spawn point (local room space). */
  readonly roomSpawn: SubPlacePoint;
  /** Isolated stub-room exit portal back to main mountain. */
  readonly roomReturnPortal: SubPlacePoint;
  readonly roomReturnRadius: number;
  readonly roomHalfExtent: number;
  readonly floorColor: number;
  readonly wallColor: number;
  readonly skyColor: number;
  readonly fieldStubs: readonly SubPlaceFieldStub[];
  readonly isPlaceholderGeometry: true;
  readonly notes: string;
}

const GOO_HOTSHOT_QUALIFYING_TIERS = new Set([
  'hotshot',
  'ace',
  'master',
  'grandmaster',
]);

export function hasGooHotshotBadge(badges: Readonly<Record<string, string>>): boolean {
  for (const [rawKey, rawVal] of Object.entries(badges)) {
    const key = rawKey.trim().toLowerCase();
    const val = typeof rawVal === 'string' ? rawVal.trim().toLowerCase() : '';
    if (key === 'goo_hotshot' && val.length > 0 && val !== 'none' && val !== 'locked') {
      return true;
    }
    if ((key === 'goo' || key === 'goo_badge') && GOO_HOTSHOT_QUALIFYING_TIERS.has(val)) {
      return true;
    }
  }
  return false;
}

export function getGumdropCount(inventoryItems: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const [rawKey, qty] of Object.entries(inventoryItems)) {
    const key = rawKey.trim().toLowerCase();
    if ((key === 'gumdrop' || key === 'gumdrops') && typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
      total += Math.floor(qty);
    }
  }
  return total;
}

function refLandmarkPos(id: string, fallback: SubPlacePoint): SubPlacePoint {
  const c = getLandmarkReference(id)?.coordinates_threejs;
  return c ? { x: c.x, y: c.y, z: c.z } : fallback;
}

function refFieldCount(id: string, fallback: number): number {
  return getFieldReference(id)?.flower_count ?? fallback;
}

const _hiveHubPortal = refLandmarkPos('hive_hub_portal', { x: 270, y: 2, z: -5 });
const _retroPortal = refLandmarkPos('retro_swarm_portal', { x: 420, y: 76, z: -455 });
const _gummyClaim = refLandmarkPos('gummy_egg_claim', { x: 260, y: 2, z: -45 });

export const SUB_PLACE_DEFS: readonly SubPlaceDef[] = [
  {
    id: 'hive_hub_sub',
    name: getZoneReference('hive_hub_sub')?.name ?? 'Hive Hub',
    entryLandmarkId: 'hive_hub_portal',
    requiredBees: getZoneReference('hive_hub_sub')?.required_bees ?? 20,
    requiresGooHotshotBadge: false,
    requiresGumdrop: false,
    entryPortalPos: _hiveHubPortal,
    returnAnchor: { x: _hiveHubPortal.x - 16.0, y: _hiveHubPortal.y, z: _hiveHubPortal.z },
    returnFacingYaw: Math.PI * 0.5,
    roomSpawn: { x: 0, y: 0, z: 22 },
    roomReturnPortal: { x: 0, y: 0, z: 34 },
    roomReturnRadius: 8.5,
    roomHalfExtent: 46,
    floorColor: 0x62bd49,
    wallColor: 0xf59e0b,
    skyColor: 0x8ad5ff,
    fieldStubs: [
      {
        id: 'hub_field',
        referenceId: 'hub_field',
        name: 'Hub Field',
        flowerCount: refFieldCount('hub_field', 697),
        offsetX: 0,
        offsetZ: -10,
        width: 44,
        depth: 36,
        accentColor: 0xfef08a,
      },
    ],
    isPlaceholderGeometry: true,
    notes: 'Isolated placeholder stub scene for Hive Hub (exact sub-place coordinates are null in WORLD_REFERENCE).',
  },
  {
    id: 'retro_swarm_sub',
    name: getZoneReference('retro_swarm_sub')?.name ?? 'Retro Swarm Challenge',
    entryLandmarkId: 'retro_swarm_portal',
    requiredBees: getZoneReference('retro_swarm_sub')?.required_bees ?? 10,
    requiresGooHotshotBadge: false,
    requiresGumdrop: false,
    entryPortalPos: _retroPortal,
    returnAnchor: { x: _retroPortal.x - 8.0, y: _retroPortal.y, z: _retroPortal.z },
    returnFacingYaw: -Math.PI * 0.5,
    roomSpawn: { x: 0, y: 0, z: 26 },
    roomReturnPortal: { x: 0, y: 0, z: 38 },
    roomReturnRadius: 8.5,
    roomHalfExtent: 52,
    floorColor: 0x4b5563,
    wallColor: 0x6366f1,
    skyColor: 0x60a5fa,
    fieldStubs: [
      {
        id: 'mixed_brick',
        referenceId: 'mixed_brick_field',
        name: 'Mixed Brick Field',
        flowerCount: refFieldCount('mixed_brick_field', 361),
        offsetX: -20,
        offsetZ: -20,
        width: 24,
        depth: 24,
        accentColor: 0xfacc15,
      },
      {
        id: 'blue_brick',
        referenceId: 'blue_brick_field',
        name: 'Blue Brick Field',
        flowerCount: refFieldCount('blue_brick_field', 361),
        offsetX: 20,
        offsetZ: -20,
        width: 24,
        depth: 24,
        accentColor: 0x3b82f6,
      },
      {
        id: 'red_brick',
        referenceId: 'red_brick_field',
        name: 'Red Brick Field',
        flowerCount: refFieldCount('red_brick_field', 361),
        offsetX: -20,
        offsetZ: 6,
        width: 24,
        depth: 24,
        accentColor: 0xef4444,
      },
      {
        id: 'white_brick',
        referenceId: 'white_brick_field',
        name: 'White Brick Field',
        flowerCount: refFieldCount('white_brick_field', 361),
        offsetX: 20,
        offsetZ: 6,
        width: 24,
        depth: 24,
        accentColor: 0xf8fafc,
      },
    ],
    isPlaceholderGeometry: true,
    notes: 'Isolated placeholder stub arena hosting all 4 canonical Retro Swarm Brick Fields (Mixed, Blue, Red, White).',
  },
  {
    id: 'gummy_lair_sub',
    name: getZoneReference('gummy_lair_sub')?.name ?? "Gummy Bear's Lair",
    entryLandmarkId: 'gummy_egg_claim',
    requiredBees: getZoneReference('gummy_lair_sub')?.required_bees ?? 20,
    requiresGooHotshotBadge: true,
    requiresGumdrop: true,
    entryPortalPos: _gummyClaim,
    returnAnchor: { x: _gummyClaim.x - 10.0, y: _gummyClaim.y, z: _gummyClaim.z },
    returnFacingYaw: Math.PI * 0.5,
    roomSpawn: { x: 0, y: 0, z: 18 },
    roomReturnPortal: { x: 0, y: 0, z: 28 },
    roomReturnRadius: 8.5,
    roomHalfExtent: 38,
    floorColor: 0xf472b6,
    wallColor: 0xdb2777,
    skyColor: 0xfbcfe8,
    fieldStubs: [],
    isPlaceholderGeometry: true,
    notes: "Sky-suspended enclosed pink chamber placeholder (entered via Gumdrop on Gummy Bee Claim with Goo Hotshot Badge).",
  },
] as const;

const SUB_PLACE_BY_ID = new Map<SubPlaceId, SubPlaceDef>(SUB_PLACE_DEFS.map((s) => [s.id, s]));
const SUB_PLACE_BY_ENTRY = new Map<string, SubPlaceDef>(
  SUB_PLACE_DEFS.map((s) => [s.entryLandmarkId, s]),
);

export function getSubPlaceDef(id: SubPlaceId): SubPlaceDef {
  const def = SUB_PLACE_BY_ID.get(id);
  if (!def) {
    throw new Error(`Unknown sub-place id '${id}'.`);
  }
  return def;
}

export function getSubPlaceByEntryLandmark(landmarkId: string): SubPlaceDef | null {
  return SUB_PLACE_BY_ENTRY.get(landmarkId) ?? null;
}

export interface SubPlaceAccessCheck {
  readonly allowed: boolean;
  readonly subPlace: SubPlaceDef;
  readonly hasBees: boolean;
  readonly hasBadge: boolean;
  readonly hasGumdrop: boolean;
  readonly reason: string | null;
}

export function checkSubPlaceAccess(
  id: SubPlaceId,
  beeCount: number,
  badges: Readonly<Record<string, string>>,
  inventoryItems: Readonly<Record<string, number>>,
): SubPlaceAccessCheck {
  const subPlace = getSubPlaceDef(id);
  const validBees = Number.isInteger(beeCount) && beeCount >= 0 ? beeCount : 0;
  const hasBees = validBees >= subPlace.requiredBees;
  const hasBadge = !subPlace.requiresGooHotshotBadge || hasGooHotshotBadge(badges);
  const gumdrops = getGumdropCount(inventoryItems);
  const hasGumdrop = !subPlace.requiresGumdrop || gumdrops >= 1;

  const missing: string[] = [];
  if (!hasBees) missing.push(`${subPlace.requiredBees} Bees (have ${validBees})`);
  if (!hasBadge) missing.push('Goo Hotshot Badge');
  if (!hasGumdrop) missing.push('at least 1 Gumdrop');

  return {
    allowed: hasBees && hasBadge && hasGumdrop,
    subPlace,
    hasBees,
    hasBadge,
    hasGumdrop,
    reason: missing.length > 0 ? `Requires ${missing.join(', ')}.` : null,
  };
}
