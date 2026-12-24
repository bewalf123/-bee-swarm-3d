import {
  PROGRESSION_GATE_CATALOG,
  type ProgressionGateId,
} from '../../data/fieldCatalog';
import type { AabbCollider } from './worldTerrain';

export interface ProgressionGateBarrierCollider extends AabbCollider {
  readonly gateId: ProgressionGateId;
  readonly requiredBees: number;
}

export type LauncherKind =
  | 'slingshot'
  | 'yellow_cannon'
  | 'blue_cannon'
  | 'red_cannon';

/**
 * Reference-game requirement metric for a launcher:
 * - 'none': Starter transport with no established bee-count or discovered-type requirement.
 * - 'discovered_bee_types': Bee Swarm Simulator gates cannons on distinct discovered bee types.
 */
export type LauncherRequirementMetric = 'none' | 'discovered_bee_types';

/**
 * Runtime evaluation basis applied when checking launcher access:
 * - 'unrestricted': No requirement configured (Slingshot starter transport).
 * - 'discovered_bee_types': Evaluated directly against a true discovered-bee-types count.
 * - 'provisional_saved_hive_bee_count': Documented provisional approximation using saved hive
 *   bee count because SaveData v1 does not yet store a discovered-bee-types ledger.
 */
export type LauncherEnforcementBasis =
  | 'unrestricted'
  | 'discovered_bee_types'
  | 'provisional_saved_hive_bee_count';

export interface LauncherProgressionSnapshot {
  /**
   * Current saved hive bee count (`save.hive.bees.length`). Used ONLY as a documented
   * provisional approximation when `discoveredBeeTypesCount` is unavailable.
   */
  readonly savedHiveBeeCount: number;
  /**
   * Authoritative count of distinct discovered bee types once tracked by the save system.
   * Omit or pass `null` when unavailable so the evaluator explicitly reports provisional mode.
   */
  readonly discoveredBeeTypesCount?: number | null;
}

export interface LauncherAccessRule {
  readonly kind: LauncherKind;
  readonly title: string;
  readonly requirementMetric: LauncherRequirementMetric;
  /**
   * Researched Bee Swarm Simulator requirement in distinct discovered bee types,
   * or `null` when no requirement is established (Slingshot starter transport).
   */
  readonly requiredDiscoveredBeeTypes: number | null;
  readonly destinationLabel: string;
  readonly velocity: {
    readonly vx: number;
    readonly vy: number;
    readonly vz: number;
  };
}

export type LauncherRequirementOverrides = Partial<
  Record<LauncherKind, number | null>
>;

export interface LauncherAccessEvaluation {
  readonly kind: LauncherKind;
  readonly allowed: boolean;
  readonly requirementMetric: LauncherRequirementMetric;
  readonly requiredDiscoveredBeeTypes: number | null;
  readonly currentCount: number;
  readonly enforcementBasis: LauncherEnforcementBasis;
  readonly isProvisionalApproximation: boolean;
}

/**
 * Researched Bee Swarm Simulator launcher requirements and destinations:
 * - Slingshot: Starter transport; no bee-count requirement established (`null`).
 * - Yellow Cannon: 12 discovered bee types -> central / upper mountain & glider routes.
 * - Blue Cannon: 16 discovered bee types -> Clover Field.
 * - Red Cannon: 25 discovered bee types -> mid-mountain & glider routes.
 *
 * Important distinction:
 * The reference game checks distinct discovered bee types, whereas Honeycomb Valley's
 * SaveData v1 currently tracks only saved hive bees (`save.hive.bees`). Until a
 * discovered-bee-types ledger is added in a future stage, `evaluateLauncherAccess`
 * uses `savedHiveBeeCount` ONLY as an explicit, documented provisional approximation
 * (`enforcementBasis: 'provisional_saved_hive_bee_count'`).
 *
 * Requirement values remain configurable via `createLauncherAccessRules(overrides)`.
 */
export const DEFAULT_LAUNCHER_ACCESS_RULES: Readonly<
  Record<LauncherKind, LauncherAccessRule>
> = {
  slingshot: {
    kind: 'slingshot',
    title: 'Slingshot',
    requirementMetric: 'none',
    requiredDiscoveredBeeTypes: null,
    destinationLabel: 'Starter Meadow / Mid-Map Launch',
    velocity: { vx: -14.0, vy: 15.5, vz: -6.0 },
  },
  yellow_cannon: {
    kind: 'yellow_cannon',
    title: 'Yellow Cannon',
    requirementMetric: 'discovered_bee_types',
    requiredDiscoveredBeeTypes: 12,
    destinationLabel: 'Central / Upper Mountain & Glider Routes',
    velocity: { vx: -42.0, vy: 22.0, vz: 6.0 },
  },
  blue_cannon: {
    kind: 'blue_cannon',
    title: 'Blue Cannon',
    requirementMetric: 'discovered_bee_types',
    requiredDiscoveredBeeTypes: 16,
    destinationLabel: 'Clover Field',
    velocity: { vx: 76.0, vy: 26.5, vz: 30.0 },
  },
  red_cannon: {
    kind: 'red_cannon',
    title: 'Red Cannon',
    requirementMetric: 'discovered_bee_types',
    requiredDiscoveredBeeTypes: 25,
    destinationLabel: 'Mid-Mountain & Glider Routes',
    velocity: { vx: 24.0, vy: 34.0, vz: -52.0 },
  },
} as const;

export const LAUNCHER_ACCESS_RULES: Readonly<
  Record<LauncherKind, LauncherAccessRule>
> = DEFAULT_LAUNCHER_ACCESS_RULES;

/**
 * Builds a configured launcher-access ruleset with optional threshold overrides.
 * Pass `null` to mark a launcher unrestricted, or a non-negative integer for a
 * discovered-bee-type threshold. Invalid values throw a RangeError (fail closed).
 */
export function createLauncherAccessRules(
  overrides: LauncherRequirementOverrides = {},
): Readonly<Record<LauncherKind, LauncherAccessRule>> {
  const kinds: readonly LauncherKind[] = [
    'slingshot',
    'yellow_cannon',
    'blue_cannon',
    'red_cannon',
  ];
  const configured = {} as Record<LauncherKind, LauncherAccessRule>;

  for (const kind of kinds) {
    const base = DEFAULT_LAUNCHER_ACCESS_RULES[kind];
    if (!(kind in overrides) || overrides[kind] === undefined) {
      configured[kind] = base;
      continue;
    }
    const nextThreshold = overrides[kind];
    if (nextThreshold === null) {
      configured[kind] = {
        ...base,
        requirementMetric: 'none',
        requiredDiscoveredBeeTypes: null,
      };
      continue;
    }
    if (!Number.isInteger(nextThreshold) || nextThreshold < 0) {
      throw new RangeError(
        `Invalid launcher threshold for ${kind}: expected null or a non-negative integer, received ${String(nextThreshold)}`,
      );
    }
    configured[kind] = {
      ...base,
      requirementMetric: 'discovered_bee_types',
      requiredDiscoveredBeeTypes: nextThreshold,
    };
  }

  return configured;
}

/**
 * Logical gate access is based on the saved hive collection, never a UI flag.
 */
export function canAccessProgressionGate(
  requiredBees: number,
  beeCount: number,
): boolean {
  return (
    Number.isInteger(requiredBees) &&
    requiredBees >= 0 &&
    Number.isInteger(beeCount) &&
    beeCount >= 0 &&
    beeCount >= requiredBees
  );
}

/**
 * Evaluates launcher access against the configured researched discovered-bee-type rules.
 * - Unrestricted launchers (Slingshot) always allow Starter transport without inventing a requirement.
 * - When `discoveredBeeTypesCount` is supplied, checks that exact metric directly.
 * - When `discoveredBeeTypesCount` is unavailable (`undefined` or `null`), falls back to
 *   `savedHiveBeeCount` as a documented provisional approximation and flags
 *   `isProvisionalApproximation: true`.
 */
export function evaluateLauncherAccess(
  launcherKind: LauncherKind,
  progress: LauncherProgressionSnapshot,
  rules: Readonly<Record<LauncherKind, LauncherAccessRule>> = LAUNCHER_ACCESS_RULES,
): LauncherAccessEvaluation {
  const rule = rules[launcherKind];

  if (
    rule.requirementMetric === 'none' ||
    rule.requiredDiscoveredBeeTypes === null
  ) {
    return {
      kind: launcherKind,
      allowed: true,
      requirementMetric: 'none',
      requiredDiscoveredBeeTypes: null,
      currentCount: 0,
      enforcementBasis: 'unrestricted',
      isProvisionalApproximation: false,
    };
  }

  const hasDiscoveredCount =
    progress.discoveredBeeTypesCount !== undefined &&
    progress.discoveredBeeTypesCount !== null;

  if (hasDiscoveredCount) {
    const discoveredCount = progress.discoveredBeeTypesCount as number;
    return {
      kind: launcherKind,
      allowed: canAccessProgressionGate(
        rule.requiredDiscoveredBeeTypes,
        discoveredCount,
      ),
      requirementMetric: 'discovered_bee_types',
      requiredDiscoveredBeeTypes: rule.requiredDiscoveredBeeTypes,
      currentCount: discoveredCount,
      enforcementBasis: 'discovered_bee_types',
      isProvisionalApproximation: false,
    };
  }

  return {
    kind: launcherKind,
    allowed: canAccessProgressionGate(
      rule.requiredDiscoveredBeeTypes,
      progress.savedHiveBeeCount,
    ),
    requirementMetric: 'discovered_bee_types',
    requiredDiscoveredBeeTypes: rule.requiredDiscoveredBeeTypes,
    currentCount: progress.savedHiveBeeCount,
    enforcementBasis: 'provisional_saved_hive_bee_count',
    isProvisionalApproximation: true,
  };
}

/**
 * Boolean convenience wrapper around `evaluateLauncherAccess`.
 */
export function canUseLauncher(
  launcherKind: LauncherKind,
  progress: LauncherProgressionSnapshot,
  rules: Readonly<Record<LauncherKind, LauncherAccessRule>> = LAUNCHER_ACCESS_RULES,
): boolean {
  return evaluateLauncherAccess(launcherKind, progress, rules).allowed;
}

/**
 * Permanent solid left & right stone pillars for all seven progression gates
 * (14 pieces). Pillars remain solid even after the gate's central barrier unlocks.
 */
export const PROGRESSION_GATE_PILLAR_COLLIDERS: readonly AabbCollider[] =
  PROGRESSION_GATE_CATALOG.flatMap((gate) => {
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1;
    const pillarHalfWidth = (1.6 * scale) / 2;
    const pillarHalfDepth = (1.6 * scale) / 2;
    const pillarOffset = 3.3 * scale;
    const minY = gate.y;
    const maxY = gate.y + 5.4 * scale;
    return [
      {
        id: `${gate.id}_left_pillar`,
        minX: gate.x - pillarOffset - pillarHalfWidth,
        maxX: gate.x - pillarOffset + pillarHalfWidth,
        minZ: gate.z - pillarHalfDepth,
        maxZ: gate.z + pillarHalfDepth,
        minY,
        maxY,
        blocksCamera: true,
      },
      {
        id: `${gate.id}_right_pillar`,
        minX: gate.x + pillarOffset - pillarHalfWidth,
        maxX: gate.x + pillarOffset + pillarHalfWidth,
        minZ: gate.z - pillarHalfDepth,
        maxZ: gate.z + pillarHalfDepth,
        minY,
        maxY,
        blocksCamera: true,
      },
    ];
  });

/**
 * Permanent flanking containment colliders that seal walk-around ledges,
 * step-up edges, and Gate 30's flanking red/blue walls while preserving
 * legitimate ramp and unlocked-gate travel routes.
 */
export const PROGRESSION_GATE_FLANK_COLLIDERS: readonly AabbCollider[] = [
  // Gate 5 (Y=4.5, Z=-39.2): seal 1.2 wu plateau lip on both sides of 0->5 yellow ramp (X[12.1..19.5])
  {
    id: 'gate_5_bee_flank_west',
    minX: -27.6,
    maxX: 12.1,
    minZ: -39.6,
    maxZ: -37.8,
    minY: 4.5,
    maxY: 11.5,
    blocksCamera: false,
  },
  {
    id: 'gate_5_bee_flank_east',
    minX: 19.5,
    maxX: 61.8,
    minZ: -39.6,
    maxZ: -37.8,
    minY: 4.5,
    maxY: 11.5,
    blocksCamera: false,
  },

  // Gate 10 (Y=9.5, Z=-61.4): seal plateau lip beside 5->10 blue ramp (X[52.2..59.4])
  // while leaving ramp_10_to_science (X[62.6..67.4], Z[-60.4..-57.4]) open from inside 10-Bee Zone.
  {
    id: 'gate_10_bee_flank_west',
    minX: 37.8,
    maxX: 52.2,
    minZ: -61.8,
    maxZ: -60.2,
    minY: 9.5,
    maxY: 16.5,
    blocksCamera: false,
  },
  {
    id: 'gate_10_bee_flank_east',
    minX: 59.4,
    maxX: 62.4,
    minZ: -61.8,
    maxZ: -60.2,
    minY: 9.5,
    maxY: 16.5,
    blocksCamera: false,
  },

  // Gate 15 (Y=9.5, Z=-60.6): seal West edge of 5->15 blue ramp against 15-Bee West Arm
  // and East lip without overlapping Cactus Field (Z[-71.6..-60.2]).
  {
    id: 'gate_15_bee_flank_west',
    minX: -27.9,
    maxX: -27.1,
    minZ: -61.0,
    maxZ: -54.0,
    minY: 6.0,
    maxY: 16.5,
    blocksCamera: false,
  },
  {
    id: 'gate_15_bee_flank_east',
    minX: -20.2,
    maxX: 7.4,
    minZ: -60.05,
    maxZ: -59.4,
    minY: 9.5,
    maxY: 16.5,
    blocksCamera: false,
  },

  // Gate 20 (Y=1.0, Z=24.8): seal entire North/West/East step-up perimeter of tier_20_bee (Y=1.0)
  // while keeping ramp_0_to_20 (X[22.4..28.8]) open into Gate 20.
  {
    id: 'gate_20_bee_flank_west',
    minX: 14.6,
    maxX: 22.4,
    minZ: 24.0,
    maxZ: 25.6,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },
  {
    id: 'gate_20_bee_flank_east',
    minX: 28.8,
    maxX: 62.4,
    minZ: 24.0,
    maxZ: 25.6,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },
  {
    id: 'gate_20_bee_border_west',
    minX: 14.6,
    maxX: 15.4,
    minZ: 24.0,
    maxZ: 67.4,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },
  {
    id: 'gate_20_bee_border_east',
    minX: 61.6,
    maxX: 62.4,
    minZ: 24.0,
    maxZ: 67.4,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },

  // Gate 30 (Y=18.5, Z=-96.8): physical colliders matching visual Red & Blue flanking walls
  // in worldLandmarksUpper.ts and closing the 2.56 wu seam into both Gate 30 pillars.
  {
    id: 'gate_30_bee_flank_red',
    minX: -4.5,
    maxX: 17.5,
    minZ: -97.7,
    maxZ: -95.9,
    minY: 18.5,
    maxY: 28.0,
    blocksCamera: true,
  },
  {
    id: 'gate_30_bee_flank_blue',
    minX: 27.7,
    maxX: 49.7,
    minZ: -97.7,
    maxZ: -95.9,
    minY: 18.5,
    maxY: 28.0,
    blocksCamera: true,
  },

  // Gate 35 (Y=0.0, Z=18.6): seal open flat ground West/East of Windy Gate, aerial
  // airspace behind Ticket Tent (Z=21.6..22.8), and East border of Coconut Terrace while
  // preserving Ticket Tent (Z=12.2) and Red Cannon (Z=6.4).
  {
    id: 'gate_35_bee_flank_west',
    minX: -57.6,
    maxX: -49.5,
    minZ: 17.8,
    maxZ: 19.4,
    minY: 0.0,
    maxY: 26.0,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_flank_east_a',
    minX: -42.1,
    maxX: -27.8,
    minZ: 17.8,
    maxZ: 19.4,
    minY: 0.0,
    maxY: 26.0,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_flank_east_b',
    minX: -28.0,
    maxX: -15.4,
    minZ: 17.0,
    maxZ: 22.8,
    minY: 0.0,
    maxY: 26.0,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_border_east',
    minX: -16.2,
    maxX: -15.4,
    minZ: 21.6,
    maxZ: 67.2,
    minY: 0.0,
    maxY: 26.0,
    blocksCamera: false,
  },
] as const;

/**
 * All permanent progression-gate structural colliders (14 pillars + flanking containment).
 * Always solid regardless of bee count.
 */
export const PROGRESSION_GATE_PERMANENT_COLLIDERS: readonly AabbCollider[] = [
  ...PROGRESSION_GATE_PILLAR_COLLIDERS,
  ...PROGRESSION_GATE_FLANK_COLLIDERS,
];

/**
 * Unlockable central barriers for all seven progression gates (7 pieces).
 * Each barrier overlaps both pillars horizontally and reaches the lintel height
 * (`5.4 * scale`) vertically so locked gates cannot be stepped or jumped over.
 */
export const PROGRESSION_GATE_UNLOCKABLE_BARRIERS: readonly ProgressionGateBarrierCollider[] =
  PROGRESSION_GATE_CATALOG.map((gate) => {
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1;
    const barrierHalfWidth = (5.2 * scale) / 2;
    const barrierHalfDepth = 0.42;
    return {
      id: `${gate.id}_barrier`,
      gateId: gate.id,
      requiredBees: gate.requiredBees,
      minX: gate.x - barrierHalfWidth,
      maxX: gate.x + barrierHalfWidth,
      minZ: gate.z - barrierHalfDepth,
      maxZ: gate.z + barrierHalfDepth,
      minY: gate.y,
      maxY: gate.y + 5.4 * scale,
      blocksCamera: true,
    };
  });

/**
 * Backwards-compatible alias referencing the 7 unlockable central gate barriers.
 */
export const PROGRESSION_GATE_BARRIER_COLLIDERS: readonly ProgressionGateBarrierCollider[] =
  PROGRESSION_GATE_UNLOCKABLE_BARRIERS;
