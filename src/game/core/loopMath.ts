import { GAME_CONFIG } from '../../data/gameConfig';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export function clampDeltaTime(
  rawDt: number,
  maxDt: number = GAME_CONFIG.maxDeltaSeconds,
): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) {
    return 0;
  }
  return Math.min(rawDt, maxDt);
}

export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dt: number,
): number {
  if (dt <= 0 || lambda <= 0) {
    return current;
  }
  const factor = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * factor;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeCameraOrbitPosition(
  target: Vec3Like,
  yaw: number,
  pitch: number,
  distance: number,
  out: Vec3Like = { x: 0, y: 0, z: 0 },
): Vec3Like {
  const safePitch = clampNumber(
    pitch,
    GAME_CONFIG.camera.minPitch,
    GAME_CONFIG.camera.maxPitch,
  );
  const safeDistance = clampNumber(
    distance,
    GAME_CONFIG.camera.minDistance,
    GAME_CONFIG.camera.maxDistance,
  );
  const horizontal = Math.cos(safePitch) * safeDistance;
  out.x = target.x + Math.sin(yaw) * horizontal;
  out.y = target.y + Math.sin(safePitch) * safeDistance;
  out.z = target.z + Math.cos(yaw) * horizontal;
  return out;
}
