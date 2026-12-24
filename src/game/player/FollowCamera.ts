import { GAME_CONFIG } from '../../data/gameConfig';
import { Vec3Like, clampNumber, dampValue } from '../core/loopMath';
import {
  AabbCollider,
  WORLD_AABB_COLLIDERS,
  sampleCeilingHeightAt,
  sampleFloorHeightAt,
} from '../world/worldTerrain';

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
  minDistance: 12.0,
  maxDistance: 110.0,
  defaultDistance: 30.0,
  minPitch: 0.12,
  maxPitch: 1.12,
  defaultPitch: 0.28,
  targetFollowLambda: 11.0,
  angleDampLambda: 10.0,
  pullInLambda: 22.0,
  pullOutLambda: 7.5,
  collisionBuffer: 1.8,
  groundClearance: 1.6,
  playerLookHeight: 4.2,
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
 * Resolves environment wall, cliff/terrain, and overhang ceiling collisions along the camera arm
 * from lookTarget toward the desired orbit position, returning the safe maximum arm distance.
 */
export function resolveCameraCollisionDistance(
  origin: Vec3Like,
  yaw: number,
  pitch: number,
  desiredDistance: number,
  colliders: readonly AabbCollider[] = WORLD_AABB_COLLIDERS,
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

  // 1. Check solid environment structures (Six-Hive Row, Noob Shop, Blue HQ, Gate Pillars, Overhang walls/slabs)
  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (!box.blocksCamera) continue;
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
        5.0,
        hitT * clampedDist - FOLLOW_CAMERA_CONFIG.collisionBuffer,
      );
      if (hitDist < safeDist) {
        safeDist = hitDist;
      }
    }
  }

  // 2. Ray-march against stepped mountain cliff, multi-floor terrain, and overhang ceilings
  const steps = 16;
  const refY = origin.y - FOLLOW_CAMERA_CONFIG.playerLookHeight;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const testDist = t * safeDist;
    const ratio = testDist / clampedDist;
    const px = origin.x + dirX * ratio;
    const py = origin.y + dirY * ratio;
    const pz = origin.z + dirZ * ratio;
    const terrainY =
      sampleFloorHeightAt(px, refY, pz) + FOLLOW_CAMERA_CONFIG.groundClearance;
    const ceilY = sampleCeilingHeightAt(px, refY, pz);
    if (
      py < terrainY ||
      (ceilY !== null && py > ceilY - FOLLOW_CAMERA_CONFIG.groundClearance)
    ) {
      safeDist = Math.max(5.5, testDist - FOLLOW_CAMERA_CONFIG.collisionBuffer);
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

  // Hard floor & ceiling safeguards for multi-floor caves and overhangs
  const floorY =
    sampleFloorHeightAt(state.positionX, playerY, state.positionZ) +
    FOLLOW_CAMERA_CONFIG.groundClearance;
  if (state.positionY < floorY) {
    state.positionY = floorY;
  }
  const ceilY = sampleCeilingHeightAt(state.positionX, playerY, state.positionZ);
  if (ceilY !== null && state.positionY > ceilY - 1.2) {
    state.positionY = Math.max(floorY, ceilY - 1.2);
  }
}

export function clampCameraZoom(distance: number): number {
  return clampNumber(
    distance,
    Math.min(FOLLOW_CAMERA_CONFIG.minDistance, GAME_CONFIG.camera.minDistance),
    FOLLOW_CAMERA_CONFIG.maxDistance,
  );
}
