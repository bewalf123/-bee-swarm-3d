import { GAME_CONFIG } from '../../data/gameConfig';
import { Vec3Like, clampNumber, dampValue } from '../core/loopMath';
import {
  AabbCollider,
  WORLD_AABB_COLLIDERS,
  sampleGroundHeight,
} from '../world/worldTerrain';
import {
  PROGRESSION_GATE_PERMANENT_COLLIDERS,
  PROGRESSION_GATE_UNLOCKABLE_BARRIERS,
  canAccessProgressionGate,
} from '../world/progressionGateAccess';

export interface FollowCameraState {
  targetX: number;
  targetY: number;
  targetZ: number;
  currentYaw: number;
  targetYaw: number;
  currentPitch: number;
  targetPitch: number;
  desiredDistance: number;
  currentDistance: number;
  positionX: number;
  positionY: number;
  positionZ: number;
}

export const FOLLOW_CAMERA_CONFIG = {
  minDistance: 5.5,
  maxDistance: 34.0,
  defaultDistance: 10.4,
  minPitch: 0.12,
  maxPitch: 1.12,
  defaultPitch: 0.28,
  targetFollowLambda: 11.0,
  angleDampLambda: 10.0,
  pullInLambda: 22.0,
  pullOutLambda: 7.5,
  collisionBuffer: 0.65,
  groundClearance: 0.55,
  playerLookHeight: 1.95,
} as const;

/**
 * Analytic slab-method ray-segment vs AABB intersection test.
 * Returns normalized hit fraction t in [0, 1] along segment origin -> end, or null if no hit.
 */
export function raySegmentIntersectsAabb(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  box: AabbCollider,
): number | null {
  const minY = box.minY ?? 0;
  let tMin = 0;
  let tMax = 1;

  const testAxis = (
    origin: number,
    dir: number,
    minB: number,
    maxB: number,
  ): boolean => {
    if (Math.abs(dir) < 1e-8) {
      return origin >= minB && origin <= maxB;
    }
    let t1 = (minB - origin) / dir;
    let t2 = (maxB - origin) / dir;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (!testAxis(ox, dx, box.minX, box.maxX)) return null;
  if (!testAxis(oy, dy, minY, box.maxY)) return null;
  if (!testAxis(oz, dz, box.minZ, box.maxZ)) return null;

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

/**
 * Resolves environment wall & cliff/terrain collisions along the camera arm
 * from lookTarget toward the desired orbit position, returning the safe maximum arm distance.
 */
export function resolveCameraCollisionDistance(
  origin: Vec3Like,
  yaw: number,
  pitch: number,
  desiredDistance: number,
  colliders: readonly AabbCollider[] = WORLD_AABB_COLLIDERS,
  beeCount: number = 0,
): number {
  const safePitch = clampNumber(
    pitch,
    FOLLOW_CAMERA_CONFIG.minPitch,
    FOLLOW_CAMERA_CONFIG.maxPitch,
  );
  const clampedDist = clampNumber(
    desiredDistance,
    FOLLOW_CAMERA_CONFIG.minDistance,
    FOLLOW_CAMERA_CONFIG.maxDistance,
  );

  const horiz = Math.cos(safePitch) * clampedDist;
  const dirX = Math.sin(yaw) * horiz;
  const dirY = Math.sin(safePitch) * clampedDist;
  const dirZ = Math.cos(yaw) * horiz;

  let safeDist = clampedDist;

  const testCollider = (box: AabbCollider) => {
    if (!box.blocksCamera) return;
    const hitT = raySegmentIntersectsAabb(
      origin.x,
      origin.y,
      origin.z,
      dirX,
      dirY,
      dirZ,
      box,
    );
    if (hitT !== null) {
      const hitDist = Math.max(
        2.4,
        hitT * clampedDist - FOLLOW_CAMERA_CONFIG.collisionBuffer,
      );
      if (hitDist < safeDist) {
        safeDist = hitDist;
      }
    }
  };

  // 1. Check solid environment structures (Six-Hive Row, Noob Shop, Blue HQ, Ant Walls)
  for (let i = 0; i < colliders.length; i++) {
    testCollider(colliders[i]);
  }

  // 1b. When using default world colliders, also respect permanent gate pillars/flanks
  //     and currently locked progression gate central barriers.
  if (colliders === WORLD_AABB_COLLIDERS) {
    for (let i = 0; i < PROGRESSION_GATE_PERMANENT_COLLIDERS.length; i++) {
      testCollider(PROGRESSION_GATE_PERMANENT_COLLIDERS[i]);
    }
    for (let i = 0; i < PROGRESSION_GATE_UNLOCKABLE_BARRIERS.length; i++) {
      const barrier = PROGRESSION_GATE_UNLOCKABLE_BARRIERS[i];
      if (canAccessProgressionGate(barrier.requiredBees, beeCount)) continue;
      testCollider(barrier);
    }
  }

  // 2. Ray-march against stepped mountain cliff & terrain heightfield
  const steps = 14;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const testDist = t * safeDist;
    const ratio = testDist / clampedDist;
    const px = origin.x + dirX * ratio;
    const py = origin.y + dirY * ratio;
    const pz = origin.z + dirZ * ratio;
    const terrainY = sampleGroundHeight(px, pz) + FOLLOW_CAMERA_CONFIG.groundClearance;
    if (py < terrainY) {
      safeDist = Math.max(2.6, testDist - FOLLOW_CAMERA_CONFIG.collisionBuffer);
      break;
    }
  }

  return safeDist;
}

export function createFollowCameraState(
  initialTargetX: number,
  initialTargetY: number,
  initialTargetZ: number,
  initialDistance: number = FOLLOW_CAMERA_CONFIG.defaultDistance,
): FollowCameraState {
  const dist = clampNumber(
    initialDistance,
    FOLLOW_CAMERA_CONFIG.minDistance,
    FOLLOW_CAMERA_CONFIG.maxDistance,
  );
  const state: FollowCameraState = {
    targetX: initialTargetX,
    targetY: initialTargetY + FOLLOW_CAMERA_CONFIG.playerLookHeight,
    targetZ: initialTargetZ,
    currentYaw: 0,
    targetYaw: 0,
    currentPitch: FOLLOW_CAMERA_CONFIG.defaultPitch,
    targetPitch: FOLLOW_CAMERA_CONFIG.defaultPitch,
    desiredDistance: dist,
    currentDistance: dist,
    positionX: initialTargetX,
    positionY: initialTargetY + 4.5,
    positionZ: initialTargetZ + dist,
  };
  stepFollowCamera(
    state,
    initialTargetX,
    initialTargetY,
    initialTargetZ,
    1,
  );
  return state;
}

export function stepFollowCamera(
  state: FollowCameraState,
  playerX: number,
  playerY: number,
  playerZ: number,
  dt: number,
  beeCount: number = 0,
): void {
  state.targetX = dampValue(
    state.targetX,
    playerX,
    FOLLOW_CAMERA_CONFIG.targetFollowLambda,
    dt,
  );
  state.targetY = dampValue(
    state.targetY,
    playerY + FOLLOW_CAMERA_CONFIG.playerLookHeight,
    FOLLOW_CAMERA_CONFIG.targetFollowLambda,
    dt,
  );
  state.targetZ = dampValue(
    state.targetZ,
    playerZ,
    FOLLOW_CAMERA_CONFIG.targetFollowLambda,
    dt,
  );

  state.currentYaw = dampValue(
    state.currentYaw,
    state.targetYaw,
    FOLLOW_CAMERA_CONFIG.angleDampLambda,
    dt,
  );
  state.currentPitch = dampValue(
    state.currentPitch,
    clampNumber(
      state.targetPitch,
      FOLLOW_CAMERA_CONFIG.minPitch,
      FOLLOW_CAMERA_CONFIG.maxPitch,
    ),
    FOLLOW_CAMERA_CONFIG.angleDampLambda,
    dt,
  );

  const safeDistance = resolveCameraCollisionDistance(
    { x: state.targetX, y: state.targetY, z: state.targetZ },
    state.currentYaw,
    state.currentPitch,
    state.desiredDistance,
    WORLD_AABB_COLLIDERS,
    beeCount,
  );

  // Pull in rapidly before obstacles, ease smoothly back out once clear
  const distLambda =
    safeDistance < state.currentDistance
      ? FOLLOW_CAMERA_CONFIG.pullInLambda
      : FOLLOW_CAMERA_CONFIG.pullOutLambda;
  state.currentDistance = dampValue(
    state.currentDistance,
    safeDistance,
    distLambda,
    dt,
  );

  const horiz = Math.cos(state.currentPitch) * state.currentDistance;
  state.positionX = state.targetX + Math.sin(state.currentYaw) * horiz;
  state.positionY = state.targetY + Math.sin(state.currentPitch) * state.currentDistance;
  state.positionZ = state.targetZ + Math.cos(state.currentYaw) * horiz;

  // Hard floor safeguard above terrain directly under camera
  const floorY =
    sampleGroundHeight(state.positionX, state.positionZ) +
    FOLLOW_CAMERA_CONFIG.groundClearance;
  if (state.positionY < floorY) {
    state.positionY = floorY;
  }
}

export function clampCameraZoom(distance: number): number {
  return clampNumber(
    distance,
    Math.min(FOLLOW_CAMERA_CONFIG.minDistance, GAME_CONFIG.camera.minDistance),
    FOLLOW_CAMERA_CONFIG.maxDistance,
  );
}
