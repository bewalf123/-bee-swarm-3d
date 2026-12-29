import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLUE_BEE_TYPES,
  CANNON_COOLDOWN_SECONDS,
  CANNON_DEFS,
  COLORLESS_BEE_TYPES,
  RED_BEE_TYPES,
  TELEPORTER_DEFS,
  checkCannonAccess,
  checkTeleporterAccess,
  countDiscoveredBeeTypesByColor,
  countUniqueDiscoveredBeeTypes,
  getCannonDef,
  getTeleporterDef,
} from './worldTransport.ts';
import {
  PLAYER_PHYSICS_CONFIG,
  createInitialPlayerState,
  launchPlayerFromCannon,
  stepPlayerPhysics,
  teleportPlayer,
} from '../player/playerPhysics.ts';
import { sampleGroundHeight } from './worldTerrain.ts';

const ALL_UNIQUE_BEE_TYPES: readonly string[] = [
  ...Array.from(COLORLESS_BEE_TYPES),
  ...Array.from(BLUE_BEE_TYPES),
  ...Array.from(RED_BEE_TYPES),
];

test('all 4 cannons enforce exact canonical discovered-bee-type thresholds (8, 12, 16, 25) and 5s cooldown', () => {
  assert.equal(CANNON_DEFS.length, 4);
  assert.equal(CANNON_COOLDOWN_SECONDS, 5.0);

  const expectedThresholds: Record<string, number> = {
    slingshot: 8,
    yellow_cannon: 12,
    blue_cannon: 16,
    red_cannon: 25,
  };

  for (const cannon of CANNON_DEFS) {
    const req = expectedThresholds[cannon.id];
    assert.equal(cannon.requiredDiscoveredTypes, req);
    assert.equal(cannon.cooldownSeconds, 5.0);

    // req - 1 unique discovered types (even padded with duplicates) must remain LOCKED
    const below = [
      ...ALL_UNIQUE_BEE_TYPES.slice(0, req - 1),
      'basic',
      'basic',
      'BASIC',
    ];
    const checkBelow = checkCannonAccess(cannon.id, below);
    assert.equal(checkBelow.allowed, false, `${cannon.id} must be locked at ${req - 1} unique types`);
    assert.equal(checkBelow.discoveredCount, req - 1);
    assert.equal(checkBelow.missingCount, 1);

    // Exact req unique types unlocks
    const exact = ALL_UNIQUE_BEE_TYPES.slice(0, req);
    const checkExact = checkCannonAccess(cannon.id, exact);
    assert.equal(checkExact.allowed, true, `${cannon.id} must unlock at ${req} unique types`);
    assert.equal(checkExact.discoveredCount, req);
    assert.equal(checkExact.missingCount, 0);
  }

  // Red Cannon specifically must NOT unlock at legacy 22 discovered types
  assert.equal(checkCannonAccess('red_cannon', ALL_UNIQUE_BEE_TYPES.slice(0, 22)).allowed, false);
  assert.equal(checkCannonAccess('red_cannon', ALL_UNIQUE_BEE_TYPES.slice(0, 24)).allowed, false);
  assert.equal(checkCannonAccess('red_cannon', ALL_UNIQUE_BEE_TYPES.slice(0, 25)).allowed, true);
});

test('simulated parabolic trajectories for all 4 cannons land cleanly near their canonical targets under gravity=-120', () => {
  assert.equal(PLAYER_PHYSICS_CONFIG.gravity, -120.0);

  const idleInput = {
    forward: 0,
    right: 0,
    cameraYaw: 0,
    jumpPressed: false,
    jumpHeld: false,
    respawnPressed: false,
  };

  for (const cannon of CANNON_DEFS) {
    const state = createInitialPlayerState(
      cannon.origin.x,
      cannon.origin.z,
      cannon.origin.y,
    );
    assert.ok(
      Math.abs(state.y - cannon.origin.y) < 0.25,
      `${cannon.id} launch pad elevation mismatch: grounded at ${state.y}, expected ${cannon.origin.y}`,
    );

    const lv = cannon.launchVelocity;
    launchPlayerFromCannon(state, lv.vx, lv.vy, lv.vz);
    assert.equal(state.cannonBallistic, true);
    assert.equal(state.grounded, false);

    let landed = false;
    let maxYReached = state.y;
    for (let tick = 0; tick < 600; tick++) {
      const ev = stepPlayerPhysics(state, idleInput, 1 / 60, 0, -20, 35);
      if (state.y > maxYReached) maxYReached = state.y;
      assert.equal(
        ev.justRespawned,
        false,
        `${cannon.id} triggered unexpected respawn during flight at tick ${tick} (${state.x.toFixed(1)}, ${state.y.toFixed(1)}, ${state.z.toFixed(1)})`,
      );
      if (state.grounded) {
        landed = true;
        break;
      }
    }

    assert.equal(landed, true, `${cannon.id} failed to land within 10s`);
    assert.equal(state.cannonBallistic, false, `${cannon.id} should clear cannonBallistic on landing`);

    const horizErr = Math.hypot(state.x - cannon.target.x, state.z - cannon.target.z);
    const elevErr = Math.abs(state.y - cannon.target.y);
    assert.ok(
      horizErr <= 18.0,
      `${cannon.id} landed too far from ${cannon.targetName}: err=${horizErr.toFixed(1)} studs (landed ${state.x.toFixed(1)},${state.y.toFixed(1)},${state.z.toFixed(1)} vs target ${cannon.target.x},${cannon.target.y},${cannon.target.z})`,
    );
    assert.ok(
      elevErr <= 1.5,
      `${cannon.id} landed on wrong elevation: y=${state.y.toFixed(1)} vs target y=${cannon.target.y}`,
    );
    assert.ok(
      maxYReached >= Math.max(cannon.origin.y, cannon.target.y) + 15.0,
      `${cannon.id} arc did not clear intermediate terrain (apex=${maxYReached.toFixed(1)})`,
    );
  }
});

test('Blue HQ and Red HQ teleporters enforce exact faction predicates and warp cleanly to canonical targets', () => {
  assert.equal(TELEPORTER_DEFS.length, 2);

  const blueTypes = Array.from(BLUE_BEE_TYPES);
  const redTypes = Array.from(RED_BEE_TYPES);
  const colorlessTypes = Array.from(COLORLESS_BEE_TYPES);

  assert.equal(countUniqueDiscoveredBeeTypes(['cool', 'COOL', 'bumble']), 2);
  assert.equal(countDiscoveredBeeTypesByColor(['cool', 'bumble', 'rad', 'basic'], 'blue'), 2);
  assert.equal(countDiscoveredBeeTypesByColor(['cool', 'bumble', 'rad', 'basic'], 'red'), 1);

  // Blue HQ Teleporter: 4 discovered Blue bee types -> Red Cannon pad
  const blueFail = checkTeleporterAccess('blue_hq_teleporter', 35, [
    ...blueTypes.slice(0, 3),
    ...redTypes.slice(0, 6),
    ...colorlessTypes.slice(0, 10),
  ]);
  assert.equal(blueFail.allowed, false);
  assert.equal(blueFail.discoveredColorTypes, 3);

  const bluePass = checkTeleporterAccess('blue_hq_teleporter', 0, blueTypes.slice(0, 4));
  assert.equal(bluePass.allowed, true);
  assert.equal(bluePass.discoveredColorTypes, 4);

  const blueTp = getTeleporterDef('blue_hq_teleporter');
  const pBlue = createInitialPlayerState(blueTp.origin.x, blueTp.origin.z, blueTp.origin.y);
  assert.equal(pBlue.y, 0);
  teleportPlayer(
    pBlue,
    blueTp.destination.x,
    blueTp.destination.y,
    blueTp.destination.z,
    blueTp.destinationFacingYaw,
  );
  const redCannon = getCannonDef('red_cannon');
  assert.ok(
    Math.hypot(pBlue.x - redCannon.origin.x, pBlue.z - redCannon.origin.z) <= 10.0,
    'Blue HQ Teleporter should land at Red Cannon pad',
  );
  assert.equal(pBlue.y, redCannon.origin.y);

  // Red HQ Teleporter: 15 bees AND 4 discovered Red bee types -> Science Bear ledge
  const redFailBees = checkTeleporterAccess('red_hq_teleporter', 14, redTypes.slice(0, 6));
  assert.equal(redFailBees.allowed, false);

  const redFailTypes = checkTeleporterAccess('red_hq_teleporter', 20, [
    ...redTypes.slice(0, 3),
    ...blueTypes.slice(0, 6),
  ]);
  assert.equal(redFailTypes.allowed, false);

  const redPass = checkTeleporterAccess('red_hq_teleporter', 15, redTypes.slice(0, 4));
  assert.equal(redPass.allowed, true);

  const redTp = getTeleporterDef('red_hq_teleporter');
  const pRed = createInitialPlayerState(redTp.origin.x, redTp.origin.z, redTp.origin.y);
  assert.equal(pRed.y, 16);
  teleportPlayer(
    pRed,
    redTp.destination.x,
    redTp.destination.y,
    redTp.destination.z,
    redTp.destinationFacingYaw,
  );
  assert.equal(pRed.x, 365);
  assert.equal(pRed.y, 99);
  assert.equal(pRed.z, -312);
});

test('one-way Science Bear -> Blue HQ roof drop-off lands safely without triggering fall-respawn', () => {
  // Start near south rim of Science Bear terrace (Y=+99) facing South toward Blue HQ Roof (Y=+22, Z[-262..-240])
  const state = createInitialPlayerState(384, -295, 99);
  assert.equal(state.y, 99);

  let landedOnRoof = false;
  for (let i = 0; i < 180; i++) {
    const ev = stepPlayerPhysics(
      state,
      {
        forward: -1, // Walk South (+Z) off Science Bear ledge toward Blue HQ Roof
        right: 0,
        cameraYaw: 0,
        jumpPressed: i === 6,
        jumpHeld: i >= 6 && i < 22,
        respawnPressed: false,
      },
      1 / 60,
      0,
      -20,
      10,
    );
    assert.equal(ev.justRespawned, false, 'Science Bear drop-off must not trigger fall-respawn');
    if (state.grounded && Math.abs(state.y - 22) < 0.05) {
      landedOnRoof = true;
      break;
    }
  }

  assert.equal(
    landedOnRoof,
    true,
    `Expected landing on Blue HQ Roof (Y=22), ended at (${state.x.toFixed(1)}, ${state.y.toFixed(1)}, ${state.z.toFixed(1)})`,
  );

  // Dropping from Blue HQ Roof (+22) down to Blue HQ courtyard (Y=0) is also safe and one-way
  let landedOnGround = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepPlayerPhysics(
      state,
      {
        forward: -1, // Walk South off Blue HQ roof onto Blue HQ ground entrance (Z=-234)
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      },
      1 / 60,
      0,
      -20,
      10,
    );
    assert.equal(ev.justRespawned, false, 'Blue HQ roof drop to ground must not trigger fall-respawn');
    if (state.grounded && Math.abs(state.y) < 0.05) {
      landedOnGround = true;
      break;
    }
  }
  assert.equal(landedOnGround, true);
  assert.equal(sampleGroundHeight(390, -234), 0);
});
