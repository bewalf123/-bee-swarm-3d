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
 * Axis-aligned gate barriers derived from the calibrated gate landmarks.
 * All seven gate meshes face along the XZ cardinal axis (rotation 0 or PI).
 * The 30-Bee Bear arch is 1.35x scale; all others are 1x.
 */
export const PROGRESSION_GATE_BARRIER_COLLIDERS: readonly ProgressionGateBarrierCollider[] =
  PROGRESSION_GATE_CATALOG.map((gate) => {
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1;
    const halfWidth = (5.2 * scale) / 2;
    const halfDepth = 0.42;
    return {
      id: `${gate.id}_barrier`,
      minX: gate.x - halfWidth,
      maxX: gate.x + halfWidth,
      minZ: gate.z - halfDepth,
      maxZ: gate.z + halfDepth,
      minY: gate.y,
      maxY: gate.y + 4.5 * scale,
      blocksCamera: true,
      requiredBees: gate.requiredBees,
    };
  });
