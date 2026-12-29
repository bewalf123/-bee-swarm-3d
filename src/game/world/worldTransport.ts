/**
 * Canonical Stage 4 World Transport:
 * - 4 Discovered-Bee-Type Ballistic Cannons (`slingshot`, `yellow_cannon`, `blue_cannon`, `red_cannon`)
 * - 2 Faction HQ Teleporters (`blue_hq_teleporter`, `red_hq_teleporter`)
 * - Canonical BSS Bee Type Color Registry (for Blue/Red HQ discovered-type checks)
 * - Exact closed-form parabolic launch velocity solver against `PLAYER_PHYSICS_CONFIG.gravity` (-120)
 *
 * Pure TypeScript (zero Three.js dependency) so every predicate and ballistic arc is
 * deterministically verified in Node unit tests.
 */

import {
  getFieldReference,
  getLandmarkReference,
} from '../../data/worldReferenceLoader';

export type BeeColor = 'blue' | 'red' | 'colorless';

export type CannonId = 'slingshot' | 'yellow_cannon' | 'blue_cannon' | 'red_cannon';
export type TeleporterId = 'blue_hq_teleporter' | 'red_hq_teleporter';

/**
 * Canonical Bee Swarm Simulator bee type IDs grouped by color.
 * Used for faction HQ teleporter predicates (4 discovered Blue types / 4 discovered Red types).
 */
export const BLUE_BEE_TYPES: ReadonlySet<string> = new Set([
  'cool',
  'bumble',
  'bubble',
  'bucko',
  'frosty',
  'diamond',
  'ninja',
  'buoyant',
  'tadpole',
  'cobalt',
  'vicious',
]);

export const RED_BEE_TYPES: ReadonlySet<string> = new Set([
  'rad',
  'rascal',
  'fire',
  'rage',
  'riley',
  'demon',
  'shy',
  'precise',
  'spicy',
  'crimson',
  'festive',
]);

export const COLORLESS_BEE_TYPES: ReadonlySet<string> = new Set([
  'basic',
  'bomber',
  'brave',
  'hasty',
  'looker',
  'stubborn',
  'commander',
  'demo',
  'exhausted',
  'honey',
  'music',
  'baby',
  'carpenter',
  'lion',
  'fuzzy',
  'vector',
  'bear',
  'gummy',
  'photon',
  'puppy',
  'tabby',
  'windy',
  'digital',
]);

export function getBeeTypeColor(beeTypeId: string): BeeColor {
  const normalized = beeTypeId.trim().toLowerCase();
  if (BLUE_BEE_TYPES.has(normalized)) return 'blue';
  if (RED_BEE_TYPES.has(normalized)) return 'red';
  return 'colorless';
}

export function normalizeUniqueDiscoveredBeeTypes(
  discoveredBeeTypes: readonly string[],
): string[] {
  const seen = new Set<string>();
  for (const raw of discoveredBeeTypes) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim().toLowerCase();
    if (id.length > 0) {
      seen.add(id);
    }
  }
  return Array.from(seen);
}

export function countUniqueDiscoveredBeeTypes(
  discoveredBeeTypes: readonly string[],
): number {
  return normalizeUniqueDiscoveredBeeTypes(discoveredBeeTypes).length;
}

export function countDiscoveredBeeTypesByColor(
  discoveredBeeTypes: readonly string[],
  color: BeeColor,
): number {
  let count = 0;
  for (const id of normalizeUniqueDiscoveredBeeTypes(discoveredBeeTypes)) {
    if (getBeeTypeColor(id) === color) {
      count++;
    }
  }
  return count;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface BallisticLaunchSolution {
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly flightTimeSeconds: number;
  readonly apexY: number;
}

/**
 * Exact closed-form parabolic launch velocity solver against constant vertical `gravity` (< 0).
 *
 * Given launch position `origin` (after `launchPlayerFromCannon`'s +3.0 vertical lift),
 * desired landing point `target`, and apex clearance `apexY > max(origin.y, target.y)`:
 *   t_up   = sqrt(2 * (apexY - origin.y) / |g|)
 *   t_down = sqrt(2 * (apexY - target.y) / |g|)
 *   T      = t_up + t_down
 *   vy     = |g| * t_up
 *   vx     = (target.x - origin.x) / T
 *   vz     = (target.z - origin.z) / T
 */
export function solveParabolicLaunchVelocity(
  origin: Vec3,
  target: Vec3,
  apexY: number,
  gravity: number = -120.0,
): BallisticLaunchSolution {
  const g = Math.abs(gravity);
  const safeApex = Math.max(apexY, Math.max(origin.y, target.y) + 8.0);
  const rise = safeApex - origin.y;
  const drop = safeApex - target.y;
  const tUp = Math.sqrt((2 * rise) / g);
  const tDown = Math.sqrt((2 * drop) / g);
  const flightTimeSeconds = tUp + tDown;
  const vy = g * tUp;
  const vx = (target.x - origin.x) / flightTimeSeconds;
  const vz = (target.z - origin.z) / flightTimeSeconds;

  return {
    vx,
    vy,
    vz,
    flightTimeSeconds,
    apexY: safeApex,
  };
}

export interface CannonDef {
  readonly id: CannonId;
  readonly referenceId: string;
  readonly title: string;
  readonly requiredDiscoveredTypes: number;
  readonly cooldownSeconds: number;
  readonly origin: Vec3;
  readonly targetId: string;
  readonly targetName: string;
  readonly target: Vec3;
  readonly apexY: number;
  readonly barrelColor: number;
  readonly launchVelocity: BallisticLaunchSolution;
}

export const CANNON_LAUNCH_LIFT_Y = 3.0;
export const CANNON_COOLDOWN_SECONDS = 5.0;
const CANONICAL_GRAVITY = -120.0;

function requireLandmarkCoords(id: string, fallback: Vec3): Vec3 {
  const c = getLandmarkReference(id)?.coordinates_threejs;
  return c ? { x: c.x, y: c.y, z: c.z } : fallback;
}

function requireFieldCoords(id: string, fallback: Vec3): Vec3 {
  const c = getFieldReference(id)?.coordinates_threejs;
  return c ? { x: c.x, y: c.y, z: c.z } : fallback;
}

function buildCannonDef(spec: {
  id: CannonId;
  referenceId: string;
  title: string;
  requiredDiscoveredTypes: number;
  origin: Vec3;
  targetId: string;
  targetName: string;
  target: Vec3;
  apexY: number;
  barrelColor: number;
}): CannonDef {
  const liftOrigin: Vec3 = {
    x: spec.origin.x,
    y: spec.origin.y + CANNON_LAUNCH_LIFT_Y,
    z: spec.origin.z,
  };
  return {
    ...spec,
    cooldownSeconds: CANNON_COOLDOWN_SECONDS,
    launchVelocity: solveParabolicLaunchVelocity(
      liftOrigin,
      spec.target,
      spec.apexY,
      CANONICAL_GRAVITY,
    ),
  };
}

const _slingshotRef = requireLandmarkCoords('slingshot', { x: 220, y: 12, z: -195 });
const _proShopRef = requireLandmarkCoords('pro_shop', { x: 263, y: 65, z: -493 });
const _yellowRef = requireLandmarkCoords('yellow_cannon', { x: 348, y: 99, z: -320 });
const _cactusRef = requireFieldCoords('cactus_field', { x: -96, y: 64, z: -439 });
const _blueRef = requireLandmarkCoords('blue_cannon', { x: -189, y: 69, z: -310 });
const _cloverRef = requireFieldCoords('clover_field', { x: 272, y: 30, z: -143 });
const _redRef = requireLandmarkCoords('red_cannon', { x: -142, y: 13, z: 13 });
const _mountainTopRef = requireFieldCoords('mountain_top_field', { x: 174, y: 172, z: -513 });

/**
 * All 4 canonical discovered-bee-type ballistic launchers derived from `WORLD_REFERENCE`.
 */
export const CANNON_DEFS: readonly CannonDef[] = [
  buildCannonDef({
    id: 'slingshot',
    referenceId: 'slingshot',
    title: 'Slingshot',
    requiredDiscoveredTypes: 8,
    // Placed on the Y=+12 ledge immediately north of Clover Field (2.3 studs N of estimated -195)
    origin: { x: _slingshotRef.x, y: _slingshotRef.y, z: -197.3 },
    targetId: 'pro_shop',
    targetName: 'Pro Shop Plaza',
    // Open plaza directly outside Pro Shop's East entrance (11 studs E of Pro Shop center, clear of Mountain Top cliff X=256)
    target: { x: _proShopRef.x + 11.0, y: 64.0, z: _proShopRef.z },
    apexY: 140.0,
    barrelColor: 0x8b5a2b,
  }),
  buildCannonDef({
    id: 'yellow_cannon',
    referenceId: 'yellow_cannon',
    title: 'Yellow Cannon',
    requiredDiscoveredTypes: 12,
    origin: _yellowRef,
    targetId: 'cactus_field',
    targetName: '15-Bee Upper Mountain (Cactus Field)',
    target: _cactusRef,
    apexY: 205.0,
    barrelColor: 0xfacc15,
  }),
  buildCannonDef({
    id: 'blue_cannon',
    referenceId: 'blue_cannon',
    title: 'Blue Cannon',
    requiredDiscoveredTypes: 16,
    origin: _blueRef,
    targetId: 'clover_field',
    targetName: 'Clover Field',
    target: _cloverRef,
    apexY: 180.0,
    barrelColor: 0x2563eb,
  }),
  buildCannonDef({
    id: 'red_cannon',
    referenceId: 'red_cannon',
    title: 'Red Cannon',
    requiredDiscoveredTypes: 25,
    origin: _redRef,
    targetId: 'mountain_top_field',
    targetName: 'Mountain Top Field',
    target: _mountainTopRef,
    apexY: 280.0,
    barrelColor: 0xdc2626,
  }),
] as const;

const CANNON_BY_ID = new Map<CannonId, CannonDef>(CANNON_DEFS.map((c) => [c.id, c]));

export function getCannonDef(id: CannonId): CannonDef {
  const def = CANNON_BY_ID.get(id);
  if (!def) {
    throw new Error(`Unknown cannon id '${id}'.`);
  }
  return def;
}

export interface CannonAccessCheck {
  readonly allowed: boolean;
  readonly cannon: CannonDef;
  readonly discoveredCount: number;
  readonly requiredCount: number;
  readonly missingCount: number;
}

/**
 * Evaluates canonical discovered-bee-type unlock predicate for a launcher (never hive slot count).
 */
export function checkCannonAccess(
  id: CannonId,
  discoveredBeeTypes: readonly string[],
): CannonAccessCheck {
  const cannon = getCannonDef(id);
  const discoveredCount = countUniqueDiscoveredBeeTypes(discoveredBeeTypes);
  const requiredCount = cannon.requiredDiscoveredTypes;
  const missingCount = Math.max(0, requiredCount - discoveredCount);
  return {
    allowed: discoveredCount >= requiredCount,
    cannon,
    discoveredCount,
    requiredCount,
    missingCount,
  };
}

export interface TeleporterDef {
  readonly id: TeleporterId;
  readonly referenceId: string;
  readonly title: string;
  readonly factionColor: 'blue' | 'red';
  readonly requiredBees: number;
  readonly requiredColorTypes: number;
  readonly origin: Vec3;
  readonly destinationId: string;
  readonly destinationName: string;
  readonly destination: Vec3;
  readonly destinationFacingYaw: number;
  readonly padColor: number;
}

const _blueHqRef = requireLandmarkCoords('blue_hq', { x: 390, y: 0, z: -234 });
const _redHqRef = requireLandmarkCoords('red_hq', { x: -236, y: 17, z: -116 });
const _scienceBearRef = requireLandmarkCoords('science_bear', { x: 365, y: 99, z: -312 });

/**
 * Both canonical faction HQ teleporters derived from `WORLD_REFERENCE`:
 * - Blue HQ Teleporter (4 discovered Blue bee types) -> Red Cannon landing pad
 * - Red HQ Teleporter (15 bees + 4 discovered Red bee types) -> Science Bear ledge
 */
export const TELEPORTER_DEFS: readonly TeleporterDef[] = [
  {
    id: 'blue_hq_teleporter',
    referenceId: 'blue_hq',
    title: 'Blue HQ Teleporter',
    factionColor: 'blue',
    requiredBees: 0,
    requiredColorTypes: 4,
    origin: { x: _blueHqRef.x, y: 0.0, z: _blueHqRef.z },
    destinationId: 'red_cannon',
    destinationName: 'Red Cannon Pad',
    // Lands cleanly on the +13 Red Cannon pad just in front of Red Cannon (-142, 13, 13)
    destination: { x: _redRef.x, y: _redRef.y, z: _redRef.z - 5.0 },
    destinationFacingYaw: Math.PI,
    padColor: 0x2563eb,
  },
  {
    id: 'red_hq_teleporter',
    referenceId: 'red_hq',
    title: 'Red HQ Teleporter',
    factionColor: 'red',
    requiredBees: 15,
    requiredColorTypes: 4,
    origin: { x: _redHqRef.x, y: 16.0, z: _redHqRef.z },
    destinationId: 'science_bear',
    destinationName: 'Science Bear Ledge',
    destination: { x: _scienceBearRef.x, y: _scienceBearRef.y, z: _scienceBearRef.z },
    destinationFacingYaw: 0,
    padColor: 0xdc2626,
  },
] as const;

const TELEPORTER_BY_ID = new Map<TeleporterId, TeleporterDef>(
  TELEPORTER_DEFS.map((t) => [t.id, t]),
);

export function getTeleporterDef(id: TeleporterId): TeleporterDef {
  const def = TELEPORTER_BY_ID.get(id);
  if (!def) {
    throw new Error(`Unknown teleporter id '${id}'.`);
  }
  return def;
}

export interface TeleporterAccessCheck {
  readonly allowed: boolean;
  readonly teleporter: TeleporterDef;
  readonly beeCount: number;
  readonly requiredBees: number;
  readonly discoveredColorTypes: number;
  readonly requiredColorTypes: number;
  readonly reason: string | null;
}

export function checkTeleporterAccess(
  id: TeleporterId,
  beeCount: number,
  discoveredBeeTypes: readonly string[],
): TeleporterAccessCheck {
  const teleporter = getTeleporterDef(id);
  const validBeeCount = Number.isInteger(beeCount) && beeCount >= 0 ? beeCount : 0;
  const discoveredColorTypes = countDiscoveredBeeTypesByColor(
    discoveredBeeTypes,
    teleporter.factionColor,
  );
  const hasBees = validBeeCount >= teleporter.requiredBees;
  const hasColorTypes = discoveredColorTypes >= teleporter.requiredColorTypes;
  const colorLabel = teleporter.factionColor === 'blue' ? 'Blue' : 'Red';

  let reason: string | null = null;
  if (!hasBees && !hasColorTypes) {
    reason = `Requires ${teleporter.requiredBees} Bees (have ${validBeeCount}) and ${teleporter.requiredColorTypes} discovered ${colorLabel} Bee types (have ${discoveredColorTypes}).`;
  } else if (!hasBees) {
    reason = `Requires ${teleporter.requiredBees} Bees in your Hive (have ${validBeeCount}).`;
  } else if (!hasColorTypes) {
    reason = `Requires ${teleporter.requiredColorTypes} discovered ${colorLabel} Bee types (have ${discoveredColorTypes}).`;
  }

  return {
    allowed: hasBees && hasColorTypes,
    teleporter,
    beeCount: validBeeCount,
    requiredBees: teleporter.requiredBees,
    discoveredColorTypes,
    requiredColorTypes: teleporter.requiredColorTypes,
    reason,
  };
}
