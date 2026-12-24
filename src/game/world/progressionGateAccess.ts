import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog';
import type { AabbCollider } from './worldTerrain';

export type GateColliderPieceKind = 'pillar' | 'barrier';

export interface ProgressionGateBarrierCollider extends AabbCollider {
  readonly gateId: string;
  readonly requiredBees: number;
  readonly pieceKind: GateColliderPieceKind;
  readonly passAxis: 'z' | 'x';
}

/**
 * Shared 1:1 Roblox stud arch dimensions used by BOTH collision (`PROGRESSION_GATE_BARRIER_COLLIDERS`)
 * and 3D rendering (`worldLandmarksUpper.ts`) so stone pillars and energy barriers align 1-to-1.
 */
export const GATE_ARCH_DIMENSIONS = {
  pillarWidth: 4.0,
  pillarDepth: 4.0,
  pillarHeight: 16.0,
  pillarOffset: 8.5,
  lintelWidth: 21.0,
  lintelHeight: 3.6,
  lintelDepth: 4.4,
  barrierWidth: 13.6,
  barrierHeight: 13.5,
  barrierHalfDepth: 1.1,
  bearGateScale: 1.35,
} as const;

/**
 * Logical gate access is based on the saved hive collection, never a UI flag.
 */
export function canAccessProgressionGate(requiredBees: number, beeCount: number): boolean {
  return (
    Number.isInteger(requiredBees) &&
    requiredBees >= 0 &&
    Number.isInteger(beeCount) &&
    beeCount >= 0 &&
    beeCount >= requiredBees
  );
}

/**
 * Collision pieces are derived directly from the canonical WORLD_REFERENCE gate landmarks
 * in `PROGRESSION_GATE_CATALOG`.
 *
 * Key Stage 4 invariants:
 * - Supports both N/S (`passAxis: 'z'`) and E/W (`passAxis: 'x'`) oriented gates.
 * - Center `barrier` overlaps inner pillar edges so no walkable seam remains when locked.
 * - Flanking stone `pillar` pieces remain permanently SOLID even after the center barrier unlocks.
 */
export const PROGRESSION_GATE_BARRIER_COLLIDERS: readonly ProgressionGateBarrierCollider[] =
  PROGRESSION_GATE_CATALOG.flatMap((gate): ProgressionGateBarrierCollider[] => {
    const scale = gate.id === 'gate_30_bee' ? GATE_ARCH_DIMENSIONS.bearGateScale : 1.0;
    const pillarHalfW = (GATE_ARCH_DIMENSIONS.pillarWidth * scale) * 0.5;
    const pillarHalfD = (GATE_ARCH_DIMENSIONS.pillarDepth * scale) * 0.5;
    const pillarOffset = GATE_ARCH_DIMENSIONS.pillarOffset * scale;
    const barrierHalfW = (GATE_ARCH_DIMENSIONS.barrierWidth * scale) * 0.5;
    const barrierHalfD = GATE_ARCH_DIMENSIONS.barrierHalfDepth;
    const pillarMaxY = gate.y + GATE_ARCH_DIMENSIONS.pillarHeight * scale;
    const barrierMaxY = gate.y + GATE_ARCH_DIMENSIONS.barrierHeight * scale;

    if (gate.passAxis === 'x') {
      // Arch spans North-South (Z); player passes East/West (X) through center
      return [
        {
          id: `${gate.id}_left_pillar`,
          gateId: gate.id,
          pieceKind: 'pillar' as const,
          passAxis: 'x' as const,
          requiredBees: gate.requiredBees,
          minX: gate.x - pillarHalfD,
          maxX: gate.x + pillarHalfD,
          minZ: gate.z - pillarOffset - pillarHalfW,
          maxZ: gate.z - pillarOffset + pillarHalfW,
          minY: gate.y,
          maxY: pillarMaxY,
          blocksCamera: true,
        },
        {
          id: `${gate.id}_barrier`,
          gateId: gate.id,
          pieceKind: 'barrier' as const,
          passAxis: 'x' as const,
          requiredBees: gate.requiredBees,
          minX: gate.x - barrierHalfD,
          maxX: gate.x + barrierHalfD,
          minZ: gate.z - barrierHalfW,
          maxZ: gate.z + barrierHalfW,
          minY: gate.y,
          maxY: barrierMaxY,
          blocksCamera: true,
        },
        {
          id: `${gate.id}_right_pillar`,
          gateId: gate.id,
          pieceKind: 'pillar' as const,
          passAxis: 'x' as const,
          requiredBees: gate.requiredBees,
          minX: gate.x - pillarHalfD,
          maxX: gate.x + pillarHalfD,
          minZ: gate.z + pillarOffset - pillarHalfW,
          maxZ: gate.z + pillarOffset + pillarHalfW,
          minY: gate.y,
          maxY: pillarMaxY,
          blocksCamera: true,
        },
      ];
    }

    // Default: arch spans East-West (X); player passes North/South (Z) through center
    return [
      {
        id: `${gate.id}_left_pillar`,
        gateId: gate.id,
        pieceKind: 'pillar' as const,
        passAxis: 'z' as const,
        requiredBees: gate.requiredBees,
        minX: gate.x - pillarOffset - pillarHalfW,
        maxX: gate.x - pillarOffset + pillarHalfW,
        minZ: gate.z - pillarHalfD,
        maxZ: gate.z + pillarHalfD,
        minY: gate.y,
        maxY: pillarMaxY,
        blocksCamera: true,
      },
      {
        id: `${gate.id}_barrier`,
        gateId: gate.id,
        pieceKind: 'barrier' as const,
        passAxis: 'z' as const,
        requiredBees: gate.requiredBees,
        minX: gate.x - barrierHalfW,
        maxX: gate.x + barrierHalfW,
        minZ: gate.z - barrierHalfD,
        maxZ: gate.z + barrierHalfD,
        minY: gate.y,
        maxY: barrierMaxY,
        blocksCamera: true,
      },
      {
        id: `${gate.id}_right_pillar`,
        gateId: gate.id,
        pieceKind: 'pillar' as const,
        passAxis: 'z' as const,
        requiredBees: gate.requiredBees,
        minX: gate.x + pillarOffset - pillarHalfW,
        maxX: gate.x + pillarOffset + pillarHalfW,
        minZ: gate.z - pillarHalfD,
        maxZ: gate.z + pillarHalfD,
        minY: gate.y,
        maxY: pillarMaxY,
        blocksCamera: true,
      },
    ];
  });

export interface LockedZoneVolume {
  readonly id: string;
  readonly zoneName: string;
  readonly requiredBees: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Interior anti-bypass zone volumes for all 7 progression-gated zones (5 to 35 Bees).
 *
 * Each volume begins strictly PAST its progression gate's back face so players can always
 * walk up to the outside of a locked gate to inspect it without getting bounced, while
 * gliding, jumping, cannon-landing, or clipping past any locked gate immediately bounces
 * them back to spawn.
 */
export const LOCKED_ZONE_VOLUMES: readonly LockedZoneVolume[] = [
  // 5-Bee Zone (past basic_bee_gate Z=-275)
  {
    id: 'zone_5_main',
    zoneName: '5-Bee Zone',
    requiredBees: 5,
    minX: -128.0,
    maxX: 284.0,
    minZ: -402.0,
    maxZ: -278.5,
    minY: 12.0,
    maxY: 38.0,
  },
  {
    id: 'zone_5_panda',
    zoneName: '5-Bee Zone',
    requiredBees: 5,
    minX: 166.0,
    maxX: 246.0,
    minZ: -314.0,
    maxZ: -274.0,
    minY: 26.0,
    maxY: 46.0,
  },
  // 10-Bee Zone (past brave_bee_gate Z=-430)
  {
    id: 'zone_10_main',
    zoneName: '10-Bee Zone',
    requiredBees: 10,
    minX: 230.0,
    maxX: 468.0,
    minZ: -592.0,
    maxZ: -433.5,
    minY: 58.0,
    maxY: 84.0,
  },
  {
    id: 'zone_10_dapper',
    zoneName: '10-Bee Zone',
    requiredBees: 10,
    minX: 406.0,
    maxX: 468.0,
    minZ: -476.0,
    maxZ: -424.0,
    minY: 70.0,
    maxY: 94.0,
  },
  {
    id: 'zone_10_stump',
    zoneName: '10-Bee Zone',
    requiredBees: 10,
    minX: 468.0,
    maxX: 584.0,
    minZ: -568.0,
    maxZ: -446.0,
    minY: 90.0,
    maxY: 116.0,
  },
  {
    id: 'zone_10_science',
    zoneName: '10-Bee Zone',
    requiredBees: 10,
    minX: 326.0,
    maxX: 404.0,
    minZ: -358.0,
    maxZ: -292.0,
    minY: 92.0,
    maxY: 118.0,
  },
  {
    id: 'zone_10_white_tunnel',
    zoneName: '10-Bee Zone',
    requiredBees: 10,
    minX: 380.0,
    maxX: 626.0,
    minZ: -406.0,
    maxZ: -366.0,
    minY: -2.0,
    maxY: 72.0,
  },
  // 15-Bee Zone (past honey_bee_gate Z=-395 + lower Rose/Red HQ shelf)
  {
    id: 'zone_15_upper',
    zoneName: '15-Bee Zone',
    requiredBees: 15,
    minX: -312.0,
    maxX: 10.0,
    minZ: -580.0,
    maxZ: -398.5,
    minY: 58.0,
    maxY: 84.0,
  },
  {
    id: 'zone_15_blue_cannon',
    zoneName: '15-Bee Zone',
    requiredBees: 15,
    minX: -226.0,
    maxX: -154.0,
    minZ: -378.0,
    maxZ: -272.0,
    minY: 63.0,
    maxY: 88.0,
  },
  {
    id: 'zone_15_polar',
    zoneName: '15-Bee Zone',
    requiredBees: 15,
    minX: -46.0,
    maxX: 36.0,
    minZ: -454.0,
    maxZ: -374.0,
    minY: 108.0,
    maxY: 136.0,
  },
  {
    id: 'zone_15_lower_red',
    zoneName: '15-Bee Zone',
    requiredBees: 15,
    minX: -296.0,
    maxX: -154.0,
    minZ: -256.0,
    maxZ: -72.0,
    minY: 12.0,
    maxY: 36.0,
  },
  {
    id: 'zone_15_robo',
    zoneName: '15-Bee Zone',
    requiredBees: 15,
    minX: -290.0,
    maxX: -242.0,
    minZ: -166.0,
    maxZ: -140.0,
    minY: 20.0,
    maxY: 40.0,
  },
  // 20-Bee Zone (East past ant_gate X=+230)
  {
    id: 'zone_20_plaza',
    zoneName: '20-Bee Zone',
    requiredBees: 20,
    minX: 233.5,
    maxX: 256.0,
    minZ: -62.0,
    maxZ: 14.0,
    minY: -1.0,
    maxY: 18.0,
  },
  {
    id: 'zone_20_ant_arena',
    zoneName: '20-Bee Zone',
    requiredBees: 20,
    minX: 256.0,
    maxX: 404.0,
    minZ: -56.0,
    maxZ: 16.0,
    minY: 0.0,
    maxY: 20.0,
  },
  // 25-Bee Zone (East past lion_bee_gate X=+95)
  {
    id: 'zone_25_summit',
    zoneName: '25-Bee Zone',
    requiredBees: 25,
    minX: 98.5,
    maxX: 256.0,
    minZ: -582.0,
    maxZ: -430.0,
    minY: 166.0,
    maxY: 196.0,
  },
  {
    id: 'zone_25_ticket_rim',
    zoneName: '25-Bee Zone',
    requiredBees: 25,
    minX: 64.0,
    maxX: 108.0,
    minZ: -576.0,
    maxZ: -536.0,
    minY: 174.0,
    maxY: 200.0,
  },
  // 30-Bee Zone (North past bear_gate Z=-595)
  {
    id: 'zone_30_entry',
    zoneName: '30-Bee Zone',
    requiredBees: 30,
    minX: 112.0,
    maxX: 172.0,
    minZ: -618.0,
    maxZ: -598.5,
    minY: 170.0,
    maxY: 196.0,
  },
  {
    id: 'zone_30_nectar',
    zoneName: '30-Bee Zone',
    requiredBees: 30,
    minX: 98.0,
    maxX: 164.0,
    minZ: -670.0,
    maxZ: -632.0,
    minY: 182.0,
    maxY: 208.0,
  },
  {
    id: 'zone_30_mid_landing',
    zoneName: '30-Bee Zone',
    requiredBees: 30,
    minX: 18.0,
    maxX: 146.0,
    minZ: -802.0,
    maxZ: -700.0,
    minY: 194.0,
    maxY: 222.0,
  },
  {
    id: 'zone_30_onett_shadow',
    zoneName: '30-Bee Zone',
    requiredBees: 30,
    minX: 18.0,
    maxX: 140.0,
    minZ: -898.0,
    maxZ: -802.0,
    minY: 194.0,
    maxY: 252.0,
  },
  // 35-Bee Zone (East/South past windy_bee_gate X=-145)
  {
    id: 'zone_35_gate_interior',
    zoneName: '35-Bee Zone',
    requiredBees: 35,
    minX: -141.5,
    maxX: -124.0,
    minZ: 56.0,
    maxZ: 76.0,
    minY: 62.0,
    maxY: 86.0,
  },
  {
    id: 'zone_35_coconut',
    zoneName: '35-Bee Zone',
    requiredBees: 35,
    minX: -222.0,
    maxX: -64.0,
    minZ: 76.0,
    maxZ: 182.0,
    minY: 56.0,
    maxY: 88.0,
  },
  {
    id: 'zone_35_spirit_petal',
    zoneName: '35-Bee Zone',
    requiredBees: 35,
    minX: -272.0,
    maxX: -222.0,
    minZ: 132.0,
    maxZ: 204.0,
    minY: 70.0,
    maxY: 96.0,
  },
  {
    id: 'zone_35_pepper_shrine',
    zoneName: '35-Bee Zone',
    requiredBees: 35,
    minX: -492.0,
    maxX: -308.0,
    minZ: 136.0,
    maxZ: 236.0,
    minY: 114.0,
    maxY: 148.0,
  },
] as const;

/**
 * Checks whether position `(x, y, z)` violates any progression-locked zone boundary for `beeCount`.
 * Returns the first violated `LockedZoneVolume`, or `null` if permitted.
 */
export function findLockedZoneViolation(
  x: number,
  y: number,
  z: number,
  beeCount: number,
): LockedZoneVolume | null {
  for (let i = 0; i < LOCKED_ZONE_VOLUMES.length; i++) {
    const vol = LOCKED_ZONE_VOLUMES[i];
    if (canAccessProgressionGate(vol.requiredBees, beeCount)) continue;
    if (
      x >= vol.minX &&
      x <= vol.maxX &&
      z >= vol.minZ &&
      z <= vol.maxZ &&
      y >= vol.minY &&
      y <= vol.maxY
    ) {
      return vol;
    }
  }
  return null;
}
