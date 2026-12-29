import {
  WORLD_AABB_COLLIDERS,
  clampToPlayableBounds,
  sampleCeilingHeightAt,
  sampleFloorHeightAt,
  sampleGroundHeight,
} from '../world/worldTerrain';
import {
  PROGRESSION_GATE_BARRIER_COLLIDERS,
  canAccessProgressionGate,
  findLockedZoneViolation,
} from '../world/progressionGateAccess';

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number;
  grounded: boolean;
  /** True during an uninterrupted ballistic cannon arc so horizontal velocity follows pure parabola. */
  cannonBallistic: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  gaitDistance: number;
}

export interface PlayerMoveInput {
  forward: number; // -1..1 (+1 = W / Up)
  right: number; // -1..1 (+1 = D / Right)
  cameraYaw: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  respawnPressed: boolean;
}

export interface PlayerStepEvents {
  justJumped: boolean;
  justLanded: boolean;
  landImpactSpeed: number;
  justRespawned: boolean;
  /** Set when anti-bypass bounceback teleports the player out of a locked progression zone. */
  bouncedFromZone: string | null;
  bouncedRequiredBees: number | null;
  horizontalSpeed: number;
  distanceMoved: number;
}

export const PLAYER_PHYSICS_CONFIG = {
  radius: 1.4,
  height: 5.2,
  moveSpeed: 28.0,
  groundAccel: 14.5,
  airAccel: 5.8,
  gravity: -120.0,
  jumpVelocity: 48.0,
  jumpCutMultiplier: 0.5,
  coyoteDuration: 0.11,
  jumpBufferDuration: 0.12,
  maxStepHeight: 2.6,
  fallRespawnY: -60.0,
  defaultSpawn: { x: 0, y: 0, z: -20, facingYaw: Math.PI },
} as const;

export function createInitialPlayerState(
  spawnX: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
  spawnZ: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
  spawnY?: number,
): PlayerPhysicsState {
  const clamped = clampToPlayableBounds(spawnX, spawnZ);
  const groundY =
    spawnY !== undefined
      ? sampleFloorHeightAt(clamped.x, spawnY, clamped.z, PLAYER_PHYSICS_CONFIG.maxStepHeight)
      : sampleGroundHeight(clamped.x, clamped.z);
  return {
    x: clamped.x,
    y: groundY,
    z: clamped.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: PLAYER_PHYSICS_CONFIG.defaultSpawn.facingYaw,
    grounded: true,
    cannonBallistic: false,
    coyoteTimer: PLAYER_PHYSICS_CONFIG.coyoteDuration,
    jumpBufferTimer: 0,
    gaitDistance: 0,
  };
}

/**
 * Converts WASD input into a normalized world-space XZ wish direction relative to cameraYaw.
 * Camera sits at (+sin(yaw), +cos(yaw)) from target, so forward is (-sin(yaw), -cos(yaw)).
 */
export function computeCameraRelativeWishDir(
  forward: number,
  right: number,
  cameraYaw: number,
): { x: number; z: number } {
  if (forward === 0 && right === 0) {
    return { x: 0, z: 0 };
  }
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);

  const fx = -sinY;
  const fz = -cosY;
  const rx = cosY;
  const rz = -sinY;

  let wx = fx * forward + rx * right;
  let wz = fz * forward + rz * right;
  const len = Math.hypot(wx, wz);
  if (len > 1e-6) {
    wx /= len;
    wz /= len;
  }
  return { x: wx, z: wz };
}

function resolveStaticObstacles(
  x: number,
  y: number,
  z: number,
  radius: number,
  beeCount: number,
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const staticCount = WORLD_AABB_COLLIDERS.length;
  const totalCount = staticCount + PROGRESSION_GATE_BARRIER_COLLIDERS.length;

  for (let i = 0; i < totalCount; i++) {
    const isGate = i >= staticCount;
    if (isGate) {
      const gatePiece = PROGRESSION_GATE_BARRIER_COLLIDERS[i - staticCount];
      // Stage 4: center energy barrier unlocks when bee threshold is met; stone pillars remain SOLID forever.
      if (
        gatePiece.pieceKind === 'barrier' &&
        canAccessProgressionGate(gatePiece.requiredBees, beeCount)
      ) {
        continue;
      }
    }
    const box = isGate
      ? PROGRESSION_GATE_BARRIER_COLLIDERS[i - staticCount]
      : WORLD_AABB_COLLIDERS[i];

    const minY = box.minY ?? 0;
    if (y >= box.maxY || y + PLAYER_PHYSICS_CONFIG.height <= minY) continue;

    const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = radius - dist;
        rx += (dx / dist) * push;
        rz += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(rx - box.minX);
        const penRight = Math.abs(box.maxX - rx);
        const penBack = Math.abs(rz - box.minZ);
        const penFront = Math.abs(box.maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) rx = box.minX - radius;
        else if (minPen === penRight) rx = box.maxX + radius;
        else if (minPen === penBack) rz = box.minZ - radius;
        else rz = box.maxZ + radius;
      }
    }
  }

  return clampToPlayableBounds(rx, rz);
}

export function respawnPlayer(
  state: PlayerPhysicsState,
  spawnX: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
  spawnZ: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
): void {
  const clamped = clampToPlayableBounds(spawnX, spawnZ);
  state.x = clamped.x;
  state.z = clamped.z;
  state.y = sampleGroundHeight(clamped.x, clamped.z);
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.facingYaw = PLAYER_PHYSICS_CONFIG.defaultSpawn.facingYaw;
  state.grounded = true;
  state.cannonBallistic = false;
  state.coyoteTimer = PLAYER_PHYSICS_CONFIG.coyoteDuration;
  state.jumpBufferTimer = 0;
}

/**
 * Teleports the player cleanly to a destination pad (e.g., Blue HQ / Red HQ teleporters),
 * snapping vertically to the authoritative floor at the target elevation.
 */
export function teleportPlayer(
  state: PlayerPhysicsState,
  destX: number,
  destY: number,
  destZ: number,
  facingYaw?: number,
): void {
  const clamped = clampToPlayableBounds(destX, destZ);
  state.x = clamped.x;
  state.z = clamped.z;
  state.y = sampleFloorHeightAt(clamped.x, destY, clamped.z, PLAYER_PHYSICS_CONFIG.maxStepHeight);
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  if (facingYaw !== undefined) {
    state.facingYaw = facingYaw;
  }
  state.grounded = true;
  state.cannonBallistic = false;
  state.coyoteTimer = PLAYER_PHYSICS_CONFIG.coyoteDuration;
  state.jumpBufferTimer = 0;
}

/**
 * Launches the player from a cannon with an exact parabolic velocity vector (1:1 Roblox stud scale).
 * Sets `cannonBallistic = true` so passive horizontal air drag does not brake the arc mid-flight.
 */
export function launchPlayerFromCannon(
  state: PlayerPhysicsState,
  vx = 45.0,
  vy = 92.0,
  vz = -78.0,
): void {
  state.y += 3.0;
  state.vx = vx;
  state.vy = vy;
  state.vz = vz;
  state.grounded = false;
  state.cannonBallistic = true;
  state.coyoteTimer = 0;
  state.jumpBufferTimer = 0;
  state.facingYaw = Math.atan2(state.vx, state.vz);
}

export function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function stepPlayerPhysics(
  state: PlayerPhysicsState,
  input: PlayerMoveInput,
  dt: number,
  spawnX: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
  spawnZ: number = PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
  beeCount: number = 0,
): PlayerStepEvents {
  const events: PlayerStepEvents = {
    justJumped: false,
    justLanded: false,
    landImpactSpeed: 0,
    justRespawned: false,
    bouncedFromZone: null,
    bouncedRequiredBees: null,
    horizontalSpeed: 0,
    distanceMoved: 0,
  };

  if (input.respawnPressed) {
    respawnPlayer(state, spawnX, spawnZ);
    events.justRespawned = true;
    return events;
  }

  if (dt <= 0) {
    return events;
  }

  // 1. Update coyote & jump buffer timers
  if (state.grounded) {
    state.coyoteTimer = PLAYER_PHYSICS_CONFIG.coyoteDuration;
    state.cannonBallistic = false;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    state.jumpBufferTimer = PLAYER_PHYSICS_CONFIG.jumpBufferDuration;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  // 2. Horizontal camera-relative acceleration (preserves exact parabolic velocity during cannon arcs)
  const wish = computeCameraRelativeWishDir(
    input.forward,
    input.right,
    input.cameraYaw,
  );
  const hasWish = wish.x !== 0 || wish.z !== 0;
  if (hasWish && state.cannonBallistic) {
    state.cannonBallistic = false;
  }

  if (!state.cannonBallistic) {
    const targetVx = wish.x * PLAYER_PHYSICS_CONFIG.moveSpeed;
    const targetVz = wish.z * PLAYER_PHYSICS_CONFIG.moveSpeed;
    const accel = state.grounded
      ? PLAYER_PHYSICS_CONFIG.groundAccel
      : hasWish
        ? PLAYER_PHYSICS_CONFIG.airAccel
        : 0.75;
    const blend = 1 - Math.exp(-accel * dt);
    state.vx += (targetVx - state.vx) * blend;
    state.vz += (targetVz - state.vz) * blend;

    if (Math.hypot(state.vx, state.vz) < 0.08 && !hasWish) {
      state.vx = 0;
      state.vz = 0;
    }
  }

  // 3. Execute jump if buffered and within coyote window
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = PLAYER_PHYSICS_CONFIG.jumpVelocity;
    state.grounded = false;
    state.cannonBallistic = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.justJumped = true;
  }

  if (!state.cannonBallistic && !input.jumpHeld && state.vy > 12.0 && state.vy < 52.0) {
    state.vy *= PLAYER_PHYSICS_CONFIG.jumpCutMultiplier;
  }

  // 4. Axis-separated multi-floor cliff/ceiling collision & shared AABB obstacle resolution
  const startX = state.x;
  const startZ = state.z;
  const stepTol = PLAYER_PHYSICS_CONFIG.maxStepHeight;
  const maxReachableY = state.y + stepTol;

  const canMoveTo = (tx: number, tz: number): boolean => {
    const floorY = sampleFloorHeightAt(tx, state.y, tz, stepTol);
    if (floorY > maxReachableY) return false;
    const ceilY = sampleCeilingHeightAt(tx, state.y, tz);
    if (ceilY !== null && Math.max(state.y, floorY) + PLAYER_PHYSICS_CONFIG.height > ceilY) {
      return false;
    }
    return true;
  };

  const candX = state.x + state.vx * dt;
  if (canMoveTo(candX, state.z)) {
    state.x = candX;
  } else {
    state.vx = 0;
  }

  const candZ = state.z + state.vz * dt;
  if (canMoveTo(state.x, candZ)) {
    state.z = candZ;
  } else {
    state.vz = 0;
  }

  const resolved = resolveStaticObstacles(
    state.x,
    state.y,
    state.z,
    PLAYER_PHYSICS_CONFIG.radius,
    beeCount,
  );
  if (sampleFloorHeightAt(resolved.x, state.y, resolved.z, stepTol) <= maxReachableY) {
    state.x = resolved.x;
    state.z = resolved.z;
  }

  // 5. Vertical gravity, overhang ceiling clamp & multi-floor ground snapping
  const groundY = sampleFloorHeightAt(state.x, state.y, state.z, stepTol);
  const ceilingY = sampleCeilingHeightAt(state.x, state.y, state.z);
  const wasGrounded = state.grounded;

  state.vy += PLAYER_PHYSICS_CONFIG.gravity * dt;
  state.y += state.vy * dt;

  if (
    ceilingY !== null &&
    state.y + PLAYER_PHYSICS_CONFIG.height > ceilingY
  ) {
    state.y = Math.max(groundY, ceilingY - PLAYER_PHYSICS_CONFIG.height);
    if (state.vy > 0) {
      state.vy = 0;
    }
  }

  if (
    wasGrounded &&
    !events.justJumped &&
    state.vy <= 0 &&
    state.y > groundY &&
    state.y - groundY <= 0.95
  ) {
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
    state.cannonBallistic = false;
  } else if (state.y <= groundY) {
    if (!wasGrounded && state.vy < -8.0) {
      events.justLanded = true;
      events.landImpactSpeed = Math.abs(state.vy);
    }
    state.y = groundY;
    state.vy = 0;
    state.grounded = true;
    state.cannonBallistic = false;
  } else {
    state.grounded = false;
  }

  if (state.y < PLAYER_PHYSICS_CONFIG.fallRespawnY) {
    respawnPlayer(state, spawnX, spawnZ);
    events.justRespawned = true;
    return events;
  }

  // 5b. Anti-bypass bounceback: entering a locked progression zone without enough bees bounces to spawn
  const violation = findLockedZoneViolation(state.x, state.y, state.z, beeCount);
  if (violation) {
    respawnPlayer(state, spawnX, spawnZ);
    events.justRespawned = true;
    events.bouncedFromZone = violation.zoneName;
    events.bouncedRequiredBees = violation.requiredBees;
    return events;
  }

  // 6. Facing rotation & gait distance tracking
  const dx = state.x - startX;
  const dz = state.z - startZ;
  const distMoved = Math.hypot(dx, dz);
  events.distanceMoved = distMoved;
  events.horizontalSpeed = distMoved / dt;

  if (state.grounded) {
    state.gaitDistance += distMoved;
  }

  if (Math.hypot(wish.x, wish.z) > 0.1) {
    const desiredYaw = Math.atan2(wish.x, wish.z);
    const deltaAngle = shortestAngleDelta(state.facingYaw, desiredYaw);
    state.facingYaw += deltaAngle * (1 - Math.exp(-13 * dt));
  }

  return events;
}

/**
 * Isolated flat-floor bounded physics for Stage 5 sub-place stub rooms
 * (`hive_hub_sub`, `retro_swarm_sub`, `gummy_lair_sub`). Keeps player strictly inside
 * `[-roomHalfExtent + radius, +roomHalfExtent - radius]` on `Y = 0` without triggering
 * overworld cliffs, overhangs, or mountain anti-bypass bouncebacks.
 */
export function stepSubPlacePhysics(
  state: PlayerPhysicsState,
  input: PlayerMoveInput,
  dt: number,
  roomHalfExtent: number,
): PlayerStepEvents {
  const events: PlayerStepEvents = {
    justJumped: false,
    justLanded: false,
    landImpactSpeed: 0,
    justRespawned: false,
    bouncedFromZone: null,
    bouncedRequiredBees: null,
    horizontalSpeed: 0,
    distanceMoved: 0,
  };

  if (dt <= 0) {
    return events;
  }

  if (state.grounded) {
    state.coyoteTimer = PLAYER_PHYSICS_CONFIG.coyoteDuration;
    state.cannonBallistic = false;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.jumpPressed) {
    state.jumpBufferTimer = PLAYER_PHYSICS_CONFIG.jumpBufferDuration;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  const wish = computeCameraRelativeWishDir(
    input.forward,
    input.right,
    input.cameraYaw,
  );
  const hasWish = wish.x !== 0 || wish.z !== 0;

  const targetVx = wish.x * PLAYER_PHYSICS_CONFIG.moveSpeed;
  const targetVz = wish.z * PLAYER_PHYSICS_CONFIG.moveSpeed;
  const accel = state.grounded
    ? PLAYER_PHYSICS_CONFIG.groundAccel
    : hasWish
      ? PLAYER_PHYSICS_CONFIG.airAccel
      : 0.75;
  const blend = 1 - Math.exp(-accel * dt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;
  if (Math.hypot(state.vx, state.vz) < 0.08 && !hasWish) {
    state.vx = 0;
    state.vz = 0;
  }

  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = PLAYER_PHYSICS_CONFIG.jumpVelocity;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.justJumped = true;
  }

  if (!input.jumpHeld && state.vy > 12.0 && state.vy < 52.0) {
    state.vy *= PLAYER_PHYSICS_CONFIG.jumpCutMultiplier;
  }

  const startX = state.x;
  const startZ = state.z;
  const limit = Math.max(2.0, roomHalfExtent - PLAYER_PHYSICS_CONFIG.radius - 1.0);
  state.x = Math.max(-limit, Math.min(limit, state.x + state.vx * dt));
  state.z = Math.max(-limit, Math.min(limit, state.z + state.vz * dt));

  const wasGrounded = state.grounded;
  state.vy += PLAYER_PHYSICS_CONFIG.gravity * dt;
  state.y += state.vy * dt;
  if (state.y <= 0) {
    if (!wasGrounded && state.vy < -8.0) {
      events.justLanded = true;
      events.landImpactSpeed = Math.abs(state.vy);
    }
    state.y = 0;
    state.vy = 0;
    state.grounded = true;
  } else {
    state.grounded = false;
  }

  const distMoved = Math.hypot(state.x - startX, state.z - startZ);
  events.distanceMoved = distMoved;
  events.horizontalSpeed = distMoved / dt;
  if (state.grounded) {
    state.gaitDistance += distMoved;
  }

  if (Math.hypot(wish.x, wish.z) > 0.1) {
    const desiredYaw = Math.atan2(wish.x, wish.z);
    const deltaAngle = shortestAngleDelta(state.facingYaw, desiredYaw);
    state.facingYaw += deltaAngle * (1 - Math.exp(-13 * dt));
  }

  return events;
}
