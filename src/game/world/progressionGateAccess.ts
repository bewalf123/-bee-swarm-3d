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

export interface LauncherAccessRule {
  readonly kind: LauncherKind;
  readonly title: string;
  readonly requiredBees: number;
  readonly destinationLabel: string;
  readonly velocity: {
    readonly vx: number;
    readonly vy: number;
    readonly vz: number;
  };
}

/**
 * Owner-approved launcher progression rules derived from host/destination zones
 * in docs/MAP_REFERENCE_DATABASE.md using the existing saved hive bee count.
 * Yellow Cannon and Blue Cannon launch away from Mountain Top so Gate 25 (25 Bees)
 * cannot be bypassed from lower zones.
 */
export const LAUNCHER_ACCESS_RULES: Readonly<Record<LauncherKind, LauncherAccessRule>> = {
  slingshot: {
    kind: 'slingshot',
    title: 'Slingshot',
    requiredBees: 5,
    destinationLabel: '5-Bee Terrace',
    velocity: { vx: -4.0, vy: 18.0, vz: -18.0 },
  },
  yellow_cannon: {
    kind: 'yellow_cannon',
    title: 'Yellow Cannon',
    requiredBees: 10,
    destinationLabel: 'Starter Spawn Pad',
    velocity: { vx: -24.0, vy: 14.0, vz: 22.0 },
  },
  blue_cannon: {
    kind: 'blue_cannon',
    title: 'Blue Cannon',
    requiredBees: 15,
    destinationLabel: 'Starter Clover Field',
    velocity: { vx: 28.0, vy: 16.0, vz: 14.0 },
  },
  red_cannon: {
    kind: 'red_cannon',
    title: 'Red Cannon',
    requiredBees: 25,
    destinationLabel: 'Mountain Top Field',
    velocity: { vx: 14.5, vy: 25.0, vz: -24.5 },
  },
} as const;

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
 * Logical launcher access delegates to the same saved hive bee-count gate policy.
 */
export function canUseLauncher(
  launcherKind: LauncherKind,
  beeCount: number,
): boolean {
  return canAccessProgressionGate(
    LAUNCHER_ACCESS_RULES[launcherKind].requiredBees,
    beeCount,
  );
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

  // Gate 35 (Y=0.0, Z=18.6): seal open flat ground West/East of Windy Gate and South/East
  // approach to Coconut Terrace while preserving Ticket Tent (Z=12.2) and Red Cannon (Z=6.4).
  {
    id: 'gate_35_bee_flank_west',
    minX: -57.6,
    maxX: -49.5,
    minZ: 17.8,
    maxZ: 19.4,
    minY: 0.0,
    maxY: 8.0,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_flank_east_a',
    minX: -42.1,
    maxX: -27.8,
    minZ: 17.8,
    maxZ: 19.4,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_flank_east_b',
    minX: -19.0,
    maxX: -15.4,
    minZ: 21.4,
    maxZ: 22.8,
    minY: 0.0,
    maxY: 7.5,
    blocksCamera: false,
  },
  {
    id: 'gate_35_bee_border_east',
    minX: -16.2,
    maxX: -15.4,
    minZ: 21.4,
    maxZ: 67.2,
    minY: 0.0,
    maxY: 7.5,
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
