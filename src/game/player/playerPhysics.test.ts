import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER_PHYSICS_CONFIG,
  computeCameraRelativeWishDir,
  createInitialPlayerState,
  launchPlayerFromCannon,
  respawnPlayer,
  stepPlayerPhysics,
} from './playerPhysics';
import { HIVE_PAD_Z, sampleGroundHeight } from '../world/worldTerrain';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog';

test('camera-relative wish vector maps WASD cleanly and normalizes diagonals', () => {
  const forward = computeCameraRelativeWishDir(1, 0, 0);
  assert.ok(Math.abs(forward.x) < 1e-6);
  assert.ok(Math.abs(forward.z + 1) < 1e-6);

  const right = computeCameraRelativeWishDir(0, 1, 0);
  assert.ok(Math.abs(right.x - 1) < 1e-6);
  assert.ok(Math.abs(right.z) < 1e-6);

  const diag = computeCameraRelativeWishDir(1, 1, 0.75);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-6);
});

test('jump launches player upward and gravity returns them cleanly to ground at 1:1 stud spawn', () => {
  const state = createInitialPlayerState(
    PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
    PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
  );
  const startY = state.y;

  const jumpEvents = stepPlayerPhysics(
    state,
    {
      forward: 0,
      right: 0,
      cameraYaw: 0,
      jumpPressed: true,
      jumpHeld: true,
      respawnPressed: false,
    },
    1 / 60,
  );

  assert.equal(jumpEvents.justJumped, true);
  assert.equal(state.grounded, false);
  assert.ok(state.y > startY);

  let landed = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: true,
        respawnPressed: false,
      },
      1 / 60,
    );
    if (ev.justLanded) landed = true;
  }

  assert.equal(landed, true);
  assert.equal(state.grounded, true);
  assert.ok(Math.abs(state.y - sampleGroundHeight(state.x, state.z)) < 1e-5);
});

test('player walks smoothly up the sole bright yellow 0->5 ramp from y=0 to y=4.5', () => {
  const state = createInitialPlayerState(15.8, -20.5);
  assert.equal(state.y, 0);

  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 1,
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
      5,
    );
  }

  assert.ok(state.z < -38.0, `expected player past yellow ramp top, z=${state.z}`);
  assert.ok(
    Math.abs(state.y - 4.5) < 0.05,
    `expected elevation 4.5 on 5-Bee Zone, got ${state.y}`,
  );
  assert.equal(state.grounded, true);
});

test('player walks smoothly up East-climbing Leg 2 of the L-shaped 15->25 stone ramp', () => {
  const state = createInitialPlayerState(6.2, -61.2);
  assert.equal(state.y, 14.0);

  for (let i = 0; i < 65; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 1, // Walk East (+X) up Leg 2 toward 25-Bee Lion Gate
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
      25,
    );
  }

  assert.ok(state.x > 31.0, `expected player past Leg 2 top, x=${state.x}`);
  assert.ok(
    Math.abs(state.y - 18.5) < 0.05,
    `expected elevation 18.5 at Mountain Top entry, got ${state.y}`,
  );
  assert.equal(state.grounded, true);
});

test('sheer 4.5-unit 5-Bee cliff wall blocks horizontal entry off-ramp', () => {
  const state = createInitialPlayerState(4, -36.0);
  assert.equal(state.y, 0);

  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 1,
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
    );
  }

  assert.ok(state.z >= -38.0, `player clipped into 5-Bee cliff wall at z=${state.z}`);
  assert.equal(state.y, 0);
});

test('Six-Hive Row monolith blocks player from walking through front wall at Z=+6.2', () => {
  const state = createInitialPlayerState(0, HIVE_PAD_Z);
  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: -1, // Walk South (+Z) into Six-Hive Row
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
    );
  }
  assert.ok(state.z <= 6.2, `player clipped into Six-Hive Row at z=${state.z}`);
});

test('Red Cannon launches player airborne with 1:1 stud upward and northward velocity', () => {
  const state = createInitialPlayerState(-21.8, 6.4);
  launchPlayerFromCannon(state);
  assert.equal(state.grounded, false);
  assert.ok(state.vy > 60);
  assert.ok(state.vz < -50);
});

test('respawn resets player to 1:1 stud spawn (0, 0, -20) and clears velocity', () => {
  const state = createInitialPlayerState(10, -20);
  state.vx = 7;
  state.vy = 5;
  state.grounded = false;

  const ev = stepPlayerPhysics(
    state,
    {
      forward: 0,
      right: 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: false,
      respawnPressed: true,
    },
    1 / 60,
  );

  assert.equal(ev.justRespawned, true);
  assert.equal(state.x, PLAYER_PHYSICS_CONFIG.defaultSpawn.x);
  assert.equal(state.z, PLAYER_PHYSICS_CONFIG.defaultSpawn.z);
  assert.equal(state.vx, 0);
  assert.equal(state.vy, 0);
  assert.equal(state.grounded, true);

  state.x = -20;
  respawnPlayer(state, 2, -18);
  assert.equal(state.x, 2);
  assert.equal(state.z, -18);
});


test('locked progression gates block passage and the required bee count opens them', () => {
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const startZ = gate.z + 3.0;
    const makeState = () => createInitialPlayerState(gate.x, startZ);
    const input = {
      forward: 1,
      right: 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: false,
      respawnPressed: false,
    };

    const locked = makeState();
    for (let i = 0; i < 60; i++) {
      stepPlayerPhysics(locked, input, 1 / 60, 0, -20, gate.requiredBees - 1);
    }
    assert.ok(
      locked.z >= gate.z + 0.42 + PLAYER_PHYSICS_CONFIG.radius - 0.18,
      `${gate.id} should block a player below ${gate.requiredBees} bees (z=${locked.z})`,
    );

    const unlocked = makeState();
    for (let i = 0; i < 60; i++) {
      stepPlayerPhysics(unlocked, input, 1 / 60, 0, -20, gate.requiredBees);
    }
    assert.ok(
      unlocked.z < gate.z - 1.0,
      `${gate.id} should allow passage at ${gate.requiredBees} bees (z=${unlocked.z})`,
    );
  }
});
