import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog';
import type { AabbCollider } from './worldTerrain';

export interface ProgressionGateBarrierCollider extends AabbCollider {
  readonly requiredBees: number;
}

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
 * Collision pieces are derived from the calibrated gate landmarks and the
 * authored gate arch dimensions in worldLandmarksUpper.ts. The center barrier
 * overlaps the inner edges of both pillars so no walkable seam remains.
 */
export const PROGRESSION_GATE_BARRIER_COLLIDERS: readonly ProgressionGateBarrierCollider[] =
  PROGRESSION_GATE_CATALOG.flatMap((gate) => {
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1;
    const pillarHalfWidth = (1.6 * scale) / 2;
    const pillarHalfDepth = (1.6 * scale) / 2;
    const pillarOffset = 3.3 * scale;
    const barrierHalfWidth = (5.2 * scale) / 2;
    const barrierHalfDepth = 0.42;
    const base = {
      minY: gate.y,
      maxY: gate.y + 5.4 * scale,
      blocksCamera: true,
      requiredBees: gate.requiredBees,
    };
    return [
      {
        ...base,
        id: `${gate.id}_left_pillar`,
        minX: gate.x - pillarOffset - pillarHalfWidth,
        maxX: gate.x - pillarOffset + pillarHalfWidth,
        minZ: gate.z - pillarHalfDepth,
        maxZ: gate.z + pillarHalfDepth,
      },
      {
        ...base,
        id: `${gate.id}_barrier`,
        minX: gate.x - barrierHalfWidth,
        maxX: gate.x + barrierHalfWidth,
        minZ: gate.z - barrierHalfDepth,
        maxZ: gate.z + barrierHalfDepth,
        maxY: gate.y + 4.5 * scale,
      },
      {
        ...base,
        id: `${gate.id}_right_pillar`,
        minX: gate.x + pillarOffset - pillarHalfWidth,
        maxX: gate.x + pillarOffset + pillarHalfWidth,
        minZ: gate.z - pillarHalfDepth,
        maxZ: gate.z + pillarHalfDepth,
      },
    ];
  });
