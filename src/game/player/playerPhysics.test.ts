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
  ALL_OVERWORLD_FIELDS,
  HIVE_PAD_Z,
  INTERACTIVE_LANDMARKS,
  WORLD_TIERS,
  getZoneNameAt,
  isInsideFieldPlot,
  sampleGroundHeight,
} from '../world/worldTerrain';
import {
  LAUNCHER_ACCESS_RULES,
  type LauncherKind,
} from '../world/progressionGateAccess';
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

test('jump launches player upward and gravity returns them cleanly to ground at spawn (0,0,0)', () => {
  const state = createInitialPlayerState(0, 0);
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

  for (let i = 0; i < 140; i++) {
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

  for (let i = 0; i < 190; i++) {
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
  const state = createInitialPlayerState(4, -36.5);
  assert.equal(state.y, 0);

  for (let i = 0; i < 60; i++) {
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

test('Six-Hive Row monolith blocks player from walking through back wall at Z=+11.3', () => {
  const state = createInitialPlayerState(0, HIVE_PAD_Z);
  for (let i = 0; i < 60; i++) {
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
  assert.ok(state.z <= 10.0, `player clipped into Six-Hive Row at z=${state.z}`);
});

test('Red Cannon launches player airborne with upward and northward velocity', () => {
  const state = createInitialPlayerState(-21.8, 6.4);
  launchPlayerFromCannon(state);
  assert.equal(state.grounded, false);
  assert.ok(state.vy > 18);
  assert.ok(state.vz < -15);
});

test('respawn resets player to calibrated spawn (0,0,0) and clears velocity', () => {
  const state = createInitialPlayerState(10, 2);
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
  respawnPlayer(state, 2, 1);
  assert.equal(state.x, 2);
  assert.equal(state.z, 1);
});


test('locked progression gates block passage from both directions and required bee count opens central passage', () => {
  for (const gate of PROGRESSION_GATE_CATALOG) {
    // South -> North approach (walking -Z)
    const fromSouthLocked = createInitialPlayerState(gate.x, gate.z + 3.0);
    const northInput = {
      forward: 1,
      right: 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: false,
      respawnPressed: false,
    };
    for (let i = 0; i < 120; i++) {
      stepPlayerPhysics(fromSouthLocked, northInput, 1 / 60, 0, 0, gate.requiredBees - 1);
    }
    assert.ok(
      fromSouthLocked.z >= gate.z + 0.42 + PLAYER_PHYSICS_CONFIG.radius - 0.18,
      `${gate.id} should block South->North below ${gate.requiredBees} bees (z=${fromSouthLocked.z})`,
    );

    const fromSouthUnlocked = createInitialPlayerState(gate.x, gate.z + 3.0);
    for (let i = 0; i < 120; i++) {
      stepPlayerPhysics(fromSouthUnlocked, northInput, 1 / 60, 0, 0, gate.requiredBees);
    }
    assert.ok(
      fromSouthUnlocked.z < gate.z - 1.0,
      `${gate.id} should allow South->North at ${gate.requiredBees} bees (z=${fromSouthUnlocked.z})`,
    );

    // North -> South approach (walking +Z — primary entry direction for Gates 20 & 35)
    const fromNorthLocked = createInitialPlayerState(gate.x, gate.z - 3.0);
    const southInput = {
      forward: -1,
      right: 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: false,
      respawnPressed: false,
    };
    for (let i = 0; i < 120; i++) {
      stepPlayerPhysics(fromNorthLocked, southInput, 1 / 60, 0, 0, gate.requiredBees - 1);
    }
    assert.ok(
      fromNorthLocked.z <= gate.z - 0.42 - PLAYER_PHYSICS_CONFIG.radius + 0.18,
      `${gate.id} should block North->South below ${gate.requiredBees} bees (z=${fromNorthLocked.z})`,
    );

    const fromNorthUnlocked = createInitialPlayerState(gate.x, gate.z - 3.0);
    for (let i = 0; i < 120; i++) {
      stepPlayerPhysics(fromNorthUnlocked, southInput, 1 / 60, 0, 0, gate.requiredBees);
    }
    assert.ok(
      fromNorthUnlocked.z > gate.z + 1.0,
      `${gate.id} should allow North->South at ${gate.requiredBees} bees (z=${fromNorthUnlocked.z})`,
    );
  }
});

test('permanent gate pillars remain solid even after gates are unlocked at 50 bees', () => {
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const scale = gate.id === 'gate_30_bee' ? 1.35 : 1;
    const pillarOffset = 3.3 * scale;
    const isSouthEntry = gate.id === 'gate_20_bee' || gate.id === 'gate_35_bee';
    for (const side of [-1, 1]) {
      const pillarX = gate.x + side * pillarOffset;
      const startZ = isSouthEntry ? gate.z - 2.6 : gate.z + 2.6;
      const state = createInitialPlayerState(pillarX, startZ);
      state.y = gate.y;
      const input = {
        forward: isSouthEntry ? -1 : 1,
        right: 0,
        cameraYaw: 0,
        jumpPressed: false,
        jumpHeld: false,
        respawnPressed: false,
      };
      for (let i = 0; i < 100; i++) {
        stepPlayerPhysics(state, input, 1 / 60, 0, 0, 50);
      }
      if (isSouthEntry) {
        assert.ok(
          state.z < gate.z,
          `${gate.id} ${side < 0 ? 'left' : 'right'} pillar became intangible when unlocked (z=${state.z})`,
        );
      } else {
        assert.ok(
          state.z > gate.z,
          `${gate.id} ${side < 0 ? 'left' : 'right'} pillar became intangible when unlocked (z=${state.z})`,
        );
      }
    }
  }
});

test('locked gates cannot be bypassed by walking around ledges, stepping/jumping over barriers, or crossing Gate 30 flanks', () => {
  const walkWithJump = (
    startX: number,
    startY: number,
    startZ: number,
    forward: number,
    right: number,
    beeCount: number,
    steps = 150,
  ) => {
    const st = createInitialPlayerState(startX, startZ);
    st.y = startY;
    for (let i = 0; i < steps; i++) {
      stepPlayerPhysics(
        st,
        {
          forward,
          right,
          cameraYaw: 0,
          jumpPressed: i % 35 === 5,
          jumpHeld: i % 35 >= 5 && i % 35 < 20,
          respawnPressed: false,
        },
        1 / 60,
        0,
        0,
        beeCount,
      );
    }
    return st;
  };

  // 1. Gate 5 lip walk-around (west & east of ramp crest at Z=-38.0) and jump-over attempt
  const g5West = walkWithJump(12.8, 4.5, -38.1, 1, -1, 4);
  assert.ok(g5West.z > -39.5, `Gate 5 west lip bypass succeeded (x=${g5West.x}, z=${g5West.z})`);
  const g5East = walkWithJump(18.8, 4.5, -38.1, 1, 1, 4);
  assert.ok(g5East.z > -39.5, `Gate 5 east lip bypass succeeded (x=${g5East.x}, z=${g5East.z})`);
  const g5Jump = walkWithJump(15.8, 4.5, -37.2, 1, 0, 4);
  assert.ok(g5Jump.z > -39.0, `Gate 5 barrier jump-over succeeded (z=${g5Jump.z})`);

  // 2. Gate 10 lip walk-around (west & east of ramp crest at Z=-60.4)
  const g10West = walkWithJump(52.8, 9.5, -60.5, 1, -1, 9);
  assert.ok(g10West.z > -61.8, `Gate 10 west lip bypass succeeded (x=${g10West.x}, z=${g10West.z})`);
  const g10East = walkWithJump(58.8, 9.5, -60.5, 1, 1, 9);
  assert.ok(g10East.z > -61.8, `Gate 10 east lip bypass succeeded (x=${g10East.x}, z=${g10East.z})`);

  // 3. Gate 15 West-Arm ramp step-off & East lip walk-around
  const g15West = walkWithJump(-26.8, 8.6, -57.8, 1, -1, 14);
  assert.ok(g15West.x > -27.4, `Gate 15 west ramp step-off onto 15-Bee West Arm succeeded (x=${g15West.x})`);
  const g15East = walkWithJump(-20.8, 9.5, -59.7, 1, 1, 14);
  assert.ok(g15East.z > -60.5, `Gate 15 east lip bypass succeeded (x=${g15East.x}, z=${g15East.z})`);

  // 4. Gate 20 step-up / jump-over bypass along tier_20_bee north edge (Y=1.0)
  const g20StepWest = walkWithJump(18.0, 0, 22.0, -1, 0, 19);
  assert.ok(g20StepWest.z < 24.4, `Gate 20 west step-up bypass succeeded (z=${g20StepWest.z})`);
  const g20StepEast = walkWithJump(42.0, 0, 22.0, -1, 0, 19);
  assert.ok(g20StepEast.z < 24.4, `Gate 20 east step-up bypass succeeded (z=${g20StepEast.z})`);

  // 5. Gate 30 red & blue flanking walls and pillar-wall seams
  const g30RedWall = walkWithJump(10.0, 18.5, -94.0, 1, 0, 29);
  assert.ok(g30RedWall.z > -96.2, `Gate 30 red flank wall bypass succeeded (z=${g30RedWall.z})`);
  const g30RedSeam = walkWithJump(15.8, 18.5, -94.0, 1, 0, 29);
  assert.ok(g30RedSeam.z > -96.2, `Gate 30 red flank-to-pillar seam bypass succeeded (z=${g30RedSeam.z})`);
  const g30BlueSeam = walkWithJump(29.4, 18.5, -94.0, 1, 0, 29);
  assert.ok(g30BlueSeam.z > -96.2, `Gate 30 blue flank-to-pillar seam bypass succeeded (z=${g30BlueSeam.z})`);

  // 6. Gate 35 flat-ground flanking west, east, and around South of Ticket Tent
  const g35West = walkWithJump(-52.5, 0, 15.0, -1, 0, 34);
  assert.ok(g35West.z < 18.5, `Gate 35 west flat-ground bypass succeeded (z=${g35West.z})`);
  const g35East = walkWithJump(-35.0, 0, 15.0, -1, 0, 34);
  assert.ok(g35East.z < 18.5, `Gate 35 east flat-ground bypass succeeded (z=${g35East.z})`);
  const g35SouthEast = walkWithJump(-12.0, 0, 30.0, 0, -1, 34);
  assert.ok(g35SouthEast.x > -16.0, `Gate 35 east Coconut Terrace jump bypass succeeded (x=${g35SouthEast.x})`);
});

function requiredBeesAtPosition(x: number, y: number, z: number): number {
  let maxReq = 0;
  for (const field of ALL_OVERWORLD_FIELDS) {
    if (isInsideFieldPlot(field, x, z) && Math.abs(y - field.elevation) <= 2.5) {
      if (field.requiredBees > maxReq) maxReq = field.requiredBees;
    }
  }
  for (const tier of WORLD_TIERS) {
    if (
      x >= tier.minX &&
      x <= tier.maxX &&
      z >= tier.minZ &&
      z <= tier.maxZ &&
      y >= tier.elevation - 0.6
    ) {
      if (tier.requiredBees > maxReq) maxReq = tier.requiredBees;
    }
  }
  return maxReq;
}

test('all four launchers follow researched destinations and cannot bypass any progression-locked zone under steering or offsets', () => {
  const launcherCases: readonly {
    kind: LauncherKind;
    activeBees: number;
    expectedPassiveZone?: string;
    minPassivePeakY?: number;
  }[] = [
    { kind: 'slingshot', activeBees: 0 },
    { kind: 'yellow_cannon', activeBees: 12, minPassivePeakY: 17.5 },
    { kind: 'blue_cannon', activeBees: 16, expectedPassiveZone: 'Clover Field' },
    { kind: 'red_cannon', activeBees: 25, expectedPassiveZone: 'Spider Field', minPassivePeakY: 17.0 },
  ];

  const steerYaws: (number | null)[] = [null];
  for (let i = 0; i < 16; i++) {
    steerYaws.push((i / 16) * Math.PI * 2);
  }

  for (const launcherCase of launcherCases) {
    const rule = LAUNCHER_ACCESS_RULES[launcherCase.kind];
    const landmark = INTERACTIVE_LANDMARKS.find((l) => l.kind === launcherCase.kind);
    assert.ok(landmark, `missing interactive landmark for ${launcherCase.kind}`);

    const r = Math.max(0, landmark.radius - 0.1);
    const offsets: [number, number][] = [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
      [r * 0.7, r * 0.7],
      [-r * 0.7, r * 0.7],
      [r * 0.7, -r * 0.7],
      [-r * 0.7, -r * 0.7],
    ];

    for (const preJumpY of [0, 2.5]) {
      for (const jumpHeld of [false, true]) {
        for (const [ox, oz] of offsets) {
          const probe = createInitialPlayerState(landmark.x + ox, landmark.z + oz);
          if (Math.abs(probe.y + preJumpY - landmark.y) > 3.5) continue;

          for (const yaw of steerYaws) {
            const st = createInitialPlayerState(landmark.x + ox, landmark.z + oz);
            st.y += preJumpY;
            launchPlayerFromCannon(st, rule.velocity.vx, rule.velocity.vy, rule.velocity.vz);

            let maxY = st.y;
            for (let step = 0; step < 420; step++) {
              stepPlayerPhysics(
                st,
                {
                  forward: yaw === null ? 0 : 1,
                  right: 0,
                  cameraYaw: yaw ?? 0,
                  jumpPressed: false,
                  jumpHeld,
                  respawnPressed: false,
                },
                1 / 60,
                0,
                0,
                launcherCase.activeBees,
              );
              if (st.y > maxY) maxY = st.y;
              if (step > 5 && st.grounded) break;
            }

            const landingReq = requiredBeesAtPosition(st.x, st.y, st.z);
            const landingZone = getZoneNameAt(st.x, st.z);
            assert.ok(
              landingReq <= launcherCase.activeBees,
              `${launcherCase.kind} bypassed locked zone "${landingZone}" (req ${landingReq} > ${launcherCase.activeBees} bees) at (${st.x.toFixed(1)}, ${st.y.toFixed(1)}, ${st.z.toFixed(1)}) [preJumpY=${preJumpY}, jumpHeld=${jumpHeld}, ox=${ox.toFixed(1)}, oz=${oz.toFixed(1)}, yaw=${yaw}]`,
            );

            // Check researched passive destinations on baseline center launch
            if (preJumpY === 0 && !jumpHeld && ox === 0 && oz === 0 && yaw === null) {
              if (launcherCase.expectedPassiveZone) {
                assert.equal(
                  landingZone,
                  launcherCase.expectedPassiveZone,
                  `${launcherCase.kind} passive launch landed in "${landingZone}" instead of "${launcherCase.expectedPassiveZone}"`,
                );
              }
              if (launcherCase.minPassivePeakY !== undefined) {
                assert.ok(
                  maxY >= launcherCase.minPassivePeakY,
                  `${launcherCase.kind} passive launch peak Y=${maxY.toFixed(1)} below glider-route minimum ${launcherCase.minPassivePeakY}`,
                );
              }
            }
          }
        }
      }
    }
  }
});

test('Ant Field perimeter walls physically block player from clipping outside arena bounds', () => {
  const insideWest = createInitialPlayerState(22.0, 56.7);
  for (let i = 0; i < 90; i++) {
    stepPlayerPhysics(
      insideWest,
      { forward: 0, right: -1, cameraYaw: 0, jumpPressed: false, jumpHeld: false, respawnPressed: false },
      1 / 60,
      0,
      0,
      20,
    );
  }
  assert.ok(insideWest.x >= 20.45, `Player clipped through Ant West wall (x=${insideWest.x})`);

  const insideEast = createInitialPlayerState(41.8, 56.7);
  for (let i = 0; i < 90; i++) {
    stepPlayerPhysics(
      insideEast,
      { forward: 0, right: 1, cameraYaw: 0, jumpPressed: false, jumpHeld: false, respawnPressed: false },
      1 / 60,
      0,
      0,
      20,
    );
  }
  assert.ok(insideEast.x <= 43.35, `Player clipped through Ant East wall (x=${insideEast.x})`);

  const insideSouth = createInitialPlayerState(31.9, 64.5);
  for (let i = 0; i < 90; i++) {
    stepPlayerPhysics(
      insideSouth,
      { forward: -1, right: 0, cameraYaw: 0, jumpPressed: false, jumpHeld: false, respawnPressed: false },
      1 / 60,
      0,
      0,
      20,
    );
  }
  assert.ok(insideSouth.z <= 66.75, `Player clipped through Ant South wall (z=${insideSouth.z})`);
});
