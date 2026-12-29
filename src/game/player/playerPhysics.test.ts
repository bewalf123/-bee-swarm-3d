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
import {
  HIVE_PAD_Z,
  WORLD_RAMPS,
  sampleFloorHeightAt,
  sampleGroundHeight,
} from '../world/worldTerrain';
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

test('player can walk up every single canonical zone ramp in WORLD_RAMPS without getting stuck', () => {
  for (const ramp of WORLD_RAMPS) {
    const isX = ramp.axis === 'x';
    const sx = isX ? (ramp.startX ?? ramp.centerX) : ramp.centerX;
    const ex = isX ? (ramp.endX ?? ramp.centerX) : ramp.centerX;
    const sz = isX ? (ramp.centerZ ?? (ramp.startZ + ramp.endZ) * 0.5) : ramp.startZ;
    const ez = isX ? sz : ramp.endZ;

    const dx = ex - sx;
    const dz = ez - sz;
    const horizLen = Math.hypot(dx, dz);
    const forward = isX ? 0 : dz < 0 ? 1 : -1;
    const right = isX ? (dx > 0 ? 1 : -1) : 0;

    const state = createInitialPlayerState(sx, sz, ramp.startY);
    assert.ok(
      Math.abs(state.y - ramp.startY) < 0.3,
      `ramp ${ramp.id} initial y=${state.y} != startY=${ramp.startY}`,
    );

    const maxTicks = Math.ceil((horizLen / PLAYER_PHYSICS_CONFIG.moveSpeed) * 60) + 60;
    let reachedTop = false;
    for (let i = 0; i < maxTicks; i++) {
      stepPlayerPhysics(
        state,
        {
          forward,
          right,
          cameraYaw: 0,
          jumpPressed: false,
          jumpHeld: false,
          respawnPressed: false,
        },
        1 / 60,
        PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
        PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
        35,
      );
      const distToEnd = isX
        ? (dx > 0 ? ex - state.x : state.x - ex)
        : (dz < 0 ? state.z - ez : ez - state.z);
      if (distToEnd <= 0.5 && Math.abs(state.y - ramp.endY) < 0.6) {
        reachedTop = true;
        break;
      }
    }

    assert.equal(
      reachedTop,
      true,
      `failed to climb ramp ${ramp.id}: ended at (${state.x.toFixed(1)}, ${state.y.toFixed(1)}, ${state.z.toFixed(1)}), target (${ex}, ${ramp.endY}, ${ez})`,
    );
  }
});

test('sheer 16-stud canonical 5-Bee cliff wall blocks horizontal entry off-ramp', () => {
  const state = createInitialPlayerState(60, -270.0);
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

  assert.ok(state.z >= -274.0, `player clipped into 5-Bee cliff wall at z=${state.z}`);
  assert.equal(state.y, 0);
});

test("multi-floor: player walks into and stands inside King Beetle's Lair (-1) without snapping to Clover (+30)", () => {
  // Enter from North mouth (Z = -212, Y = 0) walking South (+Z) beneath Clover Field (+30)
  const state = createInitialPlayerState(310, -212, 0);
  assert.equal(state.y, 0);

  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: -1, // Walk South (+Z) into King Beetle's Lair
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
    );
  }

  assert.ok(state.z > -200 && state.z < -120, `expected player inside King Beetle's Lair, z=${state.z}`);
  assert.equal(state.y, -1.0, `player snapped to Clover roof instead of cave floor: y=${state.y}`);
  assert.equal(state.grounded, true);

  // Jump inside King Beetle's Lair: head stays strictly beneath Clover ceiling (+22) and lands back on -1
  for (let i = 0; i < 90; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 0,
        cameraYaw: 0,
        jumpPressed: i === 0,
        jumpHeld: i < 20,
        respawnPressed: false,
      },
      1 / 60,
    );
    assert.ok(
      state.y + PLAYER_PHYSICS_CONFIG.height <= 22.01,
      `player clipped through King Beetle's Lair ceiling at y=${state.y}`,
    );
  }
  assert.equal(state.y, -1.0);

  // Meanwhile, standing atop Clover Field stays firmly on +30
  const cloverPlayer = createInitialPlayerState(272, -143, 30);
  assert.equal(cloverPlayer.y, 30);
  assert.equal(sampleFloorHeightAt(272, 30, -143), 30);
});

test("multi-floor: player stands at Shadow Bear (+200) directly beneath Onett's Lid (+230) without snapping up", () => {
  const state = createInitialPlayerState(89.6, -849.9, 200);
  assert.equal(state.y, 200);

  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 1,
        cameraYaw: 0,
        jumpPressed: i === 5,
        jumpHeld: i >= 5 && i < 25,
        respawnPressed: false,
      },
      1 / 60,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
      30,
    );
    assert.ok(
      state.y + PLAYER_PHYSICS_CONFIG.height <= 224.01,
      `Shadow Bear player clipped into Onett's Lid ceiling at y=${state.y}`,
    );
    assert.ok(state.y < 224, `Shadow Bear player snapped up to Onett's Lid: y=${state.y}`);
  }

  for (let i = 0; i < 60; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
      30,
    );
  }
  assert.equal(state.y, 200);

  // Standing atop Onett's Lid stays firmly on +230
  const onettPlayer = createInitialPlayerState(89.6, -849.9, 230);
  assert.equal(onettPlayer.y, 230);
});

test('multi-floor: player stands inside Noob Shop (+0.6) beneath Star Hall (+24) without snapping up', () => {
  const shopPlayer = createInitialPlayerState(184, -38, 0.6);
  assert.equal(shopPlayer.y, 0.6);

  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      shopPlayer,
      {
        forward: 0,
        right: 0,
        cameraYaw: 0,
        jumpPressed: i === 0,
        jumpHeld: i < 15,
        respawnPressed: false,
      },
      1 / 60,
    );
    assert.ok(shopPlayer.y + PLAYER_PHYSICS_CONFIG.height <= 20.01);
  }
  assert.ok(Math.abs(shopPlayer.y - 0.6) < 1e-5);

  const starHallPlayer = createInitialPlayerState(184, -38, 24);
  assert.equal(starHallPlayer.y, 24);
});

test('multi-floor: walking East down White Tunnel descends monotonically from 64.0 to 1.7 without roof snapping', () => {
  const state = createInitialPlayerState(376, -386, 64);
  assert.equal(state.y, 64);

  let prevY = state.y;
  for (let i = 0; i < 600; i++) {
    stepPlayerPhysics(
      state,
      {
        forward: 0,
        right: 1, // Walk East (+X) from instant_conv_10 (380, 64) down to Tunnel Bear (605.3, 1.7)
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.x,
      PLAYER_PHYSICS_CONFIG.defaultSpawn.z,
      10,
    );
    assert.ok(
      state.y <= prevY + 0.05,
      `White Tunnel snapped upward at x=${state.x.toFixed(1)}: y=${state.y.toFixed(2)} > prevY=${prevY.toFixed(2)}`,
    );
    prevY = state.y;
    if (state.x >= 605.3) break;
  }

  assert.ok(state.x >= 605.0, `expected player to reach Tunnel Bear arena, x=${state.x}`);
  assert.ok(
    Math.abs(state.y - 1.7) < 0.05,
    `expected Tunnel Bear arena floor 1.7, got y=${state.y}`,
  );
  assert.equal(state.grounded, true);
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

test('locked progression gates block passage, open center barrier at threshold, and keep stone pillars solid', () => {
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const isX = gate.passAxis === 'x';
    const startX = isX ? gate.x - 4.0 : gate.x;
    const startZ = isX ? gate.z : gate.z + 4.0;
    const makeState = (x = startX, z = startZ) => {
      const s = createInitialPlayerState(x, z, gate.y);
      s.y = gate.y;
      return s;
    };
    const input = {
      forward: isX ? 0 : 1,
      right: isX ? 1 : 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: false,
      respawnPressed: false,
    };

    // 1. Below required bees: center barrier blocks passage
    const locked = makeState();
    for (let i = 0; i < 45; i++) {
      locked.y = gate.y;
      locked.vy = 0;
      locked.grounded = true;
      stepPlayerPhysics(locked, input, 1 / 60, 0, -20, gate.requiredBees - 1);
    }
    if (isX) {
      assert.ok(
        locked.x <= gate.x - 1.1 - PLAYER_PHYSICS_CONFIG.radius + 0.2,
        `${gate.id} should block a player below ${gate.requiredBees} bees (x=${locked.x})`,
      );
    } else {
      assert.ok(
        locked.z >= gate.z + 1.1 + PLAYER_PHYSICS_CONFIG.radius - 0.2,
        `${gate.id} should block a player below ${gate.requiredBees} bees (z=${locked.z})`,
      );
    }

    // 2. At required bees: center barrier opens and allows clean passage
    const unlocked = makeState();
    for (let i = 0; i < 45; i++) {
      unlocked.y = gate.y;
      unlocked.vy = 0;
      unlocked.grounded = true;
      stepPlayerPhysics(unlocked, input, 1 / 60, 0, -20, gate.requiredBees);
    }
    if (isX) {
      assert.ok(
        unlocked.x > gate.x + 2.0,
        `${gate.id} should allow center passage at ${gate.requiredBees} bees (x=${unlocked.x})`,
      );
    } else {
      assert.ok(
        unlocked.z < gate.z - 2.0,
        `${gate.id} should allow center passage at ${gate.requiredBees} bees (z=${unlocked.z})`,
      );
    }

    // 3. Even when unlocked (35 bees), flanking stone pillars stay SOLID
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1.0;
    const pillarOffset = 8.5 * scale;
    const pillarProbeX = isX ? gate.x - 5.0 : gate.x - pillarOffset;
    const pillarProbeZ = isX ? gate.z - pillarOffset : gate.z + 5.0;
    const pillarState = makeState(pillarProbeX, pillarProbeZ);
    for (let i = 0; i < 45; i++) {
      pillarState.y = gate.y;
      pillarState.vy = 0;
      pillarState.grounded = true;
      stepPlayerPhysics(pillarState, input, 1 / 60, 0, -20, 35);
    }
    if (isX) {
      assert.ok(
        pillarState.x <= gate.x - 2.0 * scale - PLAYER_PHYSICS_CONFIG.radius + 0.25,
        `${gate.id} stone pillar should stay solid even at 35 bees (x=${pillarState.x})`,
      );
    } else {
      assert.ok(
        pillarState.z >= gate.z + 2.0 * scale + PLAYER_PHYSICS_CONFIG.radius - 0.25,
        `${gate.id} stone pillar should stay solid even at 35 bees (z=${pillarState.z})`,
      );
    }
  }
});

test('anti-bypass bounceback immediately returns player to Starter spawn when inside a locked zone', () => {
  const idle = {
    forward: 0,
    right: 0,
    cameraYaw: 0,
    jumpPressed: false,
    jumpHeld: false,
    respawnPressed: false,
  };

  // Bypass attempt into 5-Bee Spider Field with only 4 bees -> immediate bounce to spawn
  const spiderIntruder = createInitialPlayerState(40.8, -337.3, 16);
  const ev5 = stepPlayerPhysics(spiderIntruder, idle, 1 / 60, 0, -20, 4);
  assert.equal(ev5.justRespawned, true);
  assert.equal(ev5.bouncedFromZone, '5-Bee Zone');
  assert.equal(ev5.bouncedRequiredBees, 5);
  assert.equal(spiderIntruder.x, 0);
  assert.equal(spiderIntruder.z, -20);

  // Bypass attempt into 35-Bee Coconut Field with 34 bees -> immediate bounce to spawn
  const coconutIntruder = createInitialPlayerState(-157, 127, 68);
  const ev35 = stepPlayerPhysics(coconutIntruder, idle, 1 / 60, 0, -20, 34);
  assert.equal(ev35.justRespawned, true);
  assert.equal(ev35.bouncedFromZone, '35-Bee Zone');
  assert.equal(ev35.bouncedRequiredBees, 35);
  assert.equal(coconutIntruder.x, 0);
  assert.equal(coconutIntruder.z, -20);

  // With 35 bees, standing in Coconut Field is allowed with zero bounceback
  const coconutAllowed = createInitialPlayerState(-157, 127, 68);
  const evOk = stepPlayerPhysics(coconutAllowed, idle, 1 / 60, 0, -20, 35);
  assert.equal(evOk.justRespawned, false);
  assert.equal(evOk.bouncedFromZone, null);
  assert.equal(coconutAllowed.x, -157);
  assert.equal(coconutAllowed.z, 127);
});
