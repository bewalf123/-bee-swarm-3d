import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog.ts';
import {
  DEFAULT_LAUNCHER_ACCESS_RULES,
  LAUNCHER_ACCESS_RULES,
  PROGRESSION_GATE_BARRIER_COLLIDERS,
  PROGRESSION_GATE_FLANK_COLLIDERS,
  PROGRESSION_GATE_PERMANENT_COLLIDERS,
  PROGRESSION_GATE_PILLAR_COLLIDERS,
  PROGRESSION_GATE_UNLOCKABLE_BARRIERS,
  canAccessProgressionGate,
  canUseLauncher,
  createLauncherAccessRules,
  evaluateLauncherAccess,
  type LauncherKind,
} from './progressionGateAccess.ts';
import { WORLD_AABB_COLLIDERS } from './worldTerrain.ts';
import { WorldEnvironment } from './WorldEnvironment.ts';

function withMockCanvasDocument<T>(fn: () => T): T {
  const prevDoc = globalThis.document;
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx2d = new Proxy(
    {
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      measureText: () => ({ width: 20 }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        return noop;
      },
      set(target, prop: string, value: unknown) {
        target[prop] = value;
        return true;
      },
    },
  );
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => ctx2d,
    }),
  };
  try {
    return fn();
  } finally {
    (globalThis as unknown as { document: unknown }).document = prevDoc;
  }
}

test('all seven gates enforce the documented bee thresholds at boundary counts', () => {
  assert.deepEqual(
    PROGRESSION_GATE_CATALOG.map((gate) => gate.requiredBees),
    [5, 10, 15, 20, 25, 30, 35],
  );
  for (const gate of PROGRESSION_GATE_CATALOG) {
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees - 1), false);
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees), true);
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees + 1), true);
  }
});

test('invalid bee counts fail closed', () => {
  assert.equal(canAccessProgressionGate(5, -1), false);
  assert.equal(canAccessProgressionGate(5, 4.5), false);
  assert.equal(canAccessProgressionGate(5, Number.NaN), false);
  assert.equal(canAccessProgressionGate(-1, 10), false);
});

test('permanent pillars and unlockable central barriers are cleanly separated with no duplicate Gate 5 legacy pillars', () => {
  // No duplicate legacy gate_5_left / gate_5_right colliders remain in WORLD_AABB_COLLIDERS
  assert.equal(
    WORLD_AABB_COLLIDERS.some((c) => c.id === 'gate_5_left' || c.id === 'gate_5_right'),
    false,
    'Legacy duplicate Gate 5 pillars must be removed from WORLD_AABB_COLLIDERS',
  );

  // 14 permanent pillars (2 per gate) + 7 unlockable barriers
  assert.equal(PROGRESSION_GATE_PILLAR_COLLIDERS.length, 14);
  assert.equal(PROGRESSION_GATE_UNLOCKABLE_BARRIERS.length, 7);
  assert.equal(PROGRESSION_GATE_BARRIER_COLLIDERS.length, 7);
  assert.equal(
    PROGRESSION_GATE_PERMANENT_COLLIDERS.length,
    PROGRESSION_GATE_PILLAR_COLLIDERS.length + PROGRESSION_GATE_FLANK_COLLIDERS.length,
  );

  for (const gate of PROGRESSION_GATE_CATALOG) {
    const left = PROGRESSION_GATE_PILLAR_COLLIDERS.find((p) => p.id === `${gate.id}_left_pillar`);
    const right = PROGRESSION_GATE_PILLAR_COLLIDERS.find((p) => p.id === `${gate.id}_right_pillar`);
    const barrier = PROGRESSION_GATE_UNLOCKABLE_BARRIERS.find((b) => b.id === `${gate.id}_barrier`);
    assert.ok(left, `missing left pillar for ${gate.id}`);
    assert.ok(right, `missing right pillar for ${gate.id}`);
    assert.ok(barrier, `missing unlockable central barrier for ${gate.id}`);

    assert.equal(barrier.requiredBees, gate.requiredBees);
    assert.equal(barrier.minY, gate.y);
    assert.ok(barrier.minX < gate.x && barrier.maxX > gate.x);
    assert.ok(barrier.minZ < gate.z && barrier.maxZ > gate.z);

    // Central barrier overlaps inner pillar edges so zero walkable horizontal seam exists
    assert.ok(barrier.minX <= left.maxX, `${gate.id} has gap between left pillar and barrier`);
    assert.ok(barrier.maxX >= right.minX, `${gate.id} has gap between barrier and right pillar`);
  }
});

test('all four launchers enforce researched BSS discovered-bee-type rules without inventing a Slingshot requirement', () => {
  // Slingshot is starter transport with no established bee-count requirement
  const slingshotRule = LAUNCHER_ACCESS_RULES.slingshot;
  assert.equal(slingshotRule.requirementMetric, 'none');
  assert.equal(slingshotRule.requiredDiscoveredBeeTypes, null);

  const slingshotEval = evaluateLauncherAccess('slingshot', {
    savedHiveBeeCount: 0,
  });
  assert.equal(slingshotEval.allowed, true);
  assert.equal(slingshotEval.enforcementBasis, 'unrestricted');
  assert.equal(slingshotEval.isProvisionalApproximation, false);
  assert.equal(canUseLauncher('slingshot', { savedHiveBeeCount: 0 }), true);

  // Cannons use researched discovered-bee-type thresholds (12 / 16 / 25)
  const gatedExpected: Record<Exclude<LauncherKind, 'slingshot'>, number> = {
    yellow_cannon: 12,
    blue_cannon: 16,
    red_cannon: 25,
  };

  for (const [kind, req] of Object.entries(gatedExpected) as [
    Exclude<LauncherKind, 'slingshot'>,
    number,
  ][]) {
    const rule = LAUNCHER_ACCESS_RULES[kind];
    assert.equal(rule.requirementMetric, 'discovered_bee_types');
    assert.equal(rule.requiredDiscoveredBeeTypes, req);

    // 1. Authoritative discovered bee types count takes precedence and does NOT conflate with hive count
    const discoveredBelowWithLargeHive = evaluateLauncherAccess(kind, {
      savedHiveBeeCount: 50,
      discoveredBeeTypesCount: req - 1,
    });
    assert.equal(discoveredBelowWithLargeHive.allowed, false);
    assert.equal(discoveredBelowWithLargeHive.enforcementBasis, 'discovered_bee_types');
    assert.equal(discoveredBelowWithLargeHive.isProvisionalApproximation, false);
    assert.equal(discoveredBelowWithLargeHive.currentCount, req - 1);

    const discoveredAtThreshold = evaluateLauncherAccess(kind, {
      savedHiveBeeCount: 1,
      discoveredBeeTypesCount: req,
    });
    assert.equal(discoveredAtThreshold.allowed, true);
    assert.equal(discoveredAtThreshold.enforcementBasis, 'discovered_bee_types');
    assert.equal(discoveredAtThreshold.isProvisionalApproximation, false);

    // 2. When discoveredBeeTypesCount is unavailable (SaveData v1), savedHiveBeeCount is used
    //    strictly as a documented provisional approximation
    const provisionalBelow = evaluateLauncherAccess(kind, {
      savedHiveBeeCount: req - 1,
    });
    assert.equal(provisionalBelow.allowed, false);
    assert.equal(provisionalBelow.enforcementBasis, 'provisional_saved_hive_bee_count');
    assert.equal(provisionalBelow.isProvisionalApproximation, true);
    assert.equal(provisionalBelow.currentCount, req - 1);

    const provisionalExact = evaluateLauncherAccess(kind, {
      savedHiveBeeCount: req,
      discoveredBeeTypesCount: null,
    });
    assert.equal(provisionalExact.allowed, true);
    assert.equal(provisionalExact.enforcementBasis, 'provisional_saved_hive_bee_count');
    assert.equal(provisionalExact.isProvisionalApproximation, true);

    assert.equal(canUseLauncher(kind, { savedHiveBeeCount: 0 }), false);
    assert.equal(canUseLauncher(kind, { savedHiveBeeCount: req + 1 }), true);
    assert.equal(canUseLauncher(kind, { savedHiveBeeCount: Number.NaN }), false);
    assert.equal(canUseLauncher(kind, { savedHiveBeeCount: -1 }), false);
    assert.equal(
      canUseLauncher(kind, { savedHiveBeeCount: 25, discoveredBeeTypesCount: Number.NaN }),
      false,
    );
  }
});

test('launcher requirements are configurable via createLauncherAccessRules without mutating defaults', () => {
  const customRules = createLauncherAccessRules({
    yellow_cannon: 14,
    blue_cannon: 18,
    red_cannon: 28,
    slingshot: null,
  });

  assert.equal(customRules.yellow_cannon.requiredDiscoveredBeeTypes, 14);
  assert.equal(customRules.blue_cannon.requiredDiscoveredBeeTypes, 18);
  assert.equal(customRules.red_cannon.requiredDiscoveredBeeTypes, 28);
  assert.equal(customRules.slingshot.requiredDiscoveredBeeTypes, null);

  // Defaults remain unchanged
  assert.equal(DEFAULT_LAUNCHER_ACCESS_RULES.yellow_cannon.requiredDiscoveredBeeTypes, 12);
  assert.equal(DEFAULT_LAUNCHER_ACCESS_RULES.blue_cannon.requiredDiscoveredBeeTypes, 16);
  assert.equal(DEFAULT_LAUNCHER_ACCESS_RULES.red_cannon.requiredDiscoveredBeeTypes, 25);

  // Evaluator honors custom thresholds
  assert.equal(
    canUseLauncher('yellow_cannon', { savedHiveBeeCount: 12 }, customRules),
    false,
  );
  assert.equal(
    canUseLauncher('yellow_cannon', { savedHiveBeeCount: 14 }, customRules),
    true,
  );

  // Invalid thresholds fail fast
  assert.throws(() => createLauncherAccessRules({ yellow_cannon: -1 }), RangeError);
  assert.throws(() => createLauncherAccessRules({ blue_cannon: 12.5 }), RangeError);
  assert.throws(() => createLauncherAccessRules({ red_cannon: Number.NaN }), RangeError);
});

test('WorldEnvironment synchronizes visual gate barriers with bee count and preserves Stump circular bed + bark ring and Ant recessed bed', () => {
  withMockCanvasDocument(() => {
    const scene = new THREE.Scene();
    const env = new WorldEnvironment(scene, 1, true, null, 0);
    try {
      // 1. Visual gate barriers: all 7 visible at 0 bees
      const atZero = env.getProgressionGateVisualStates();
      assert.equal(atZero.length, 7);
      assert.ok(atZero.every((g) => g.barrierVisible === true), 'All 7 gate barriers must be visible at 0 bees');

      // Unlock step-by-step across exact thresholds
      for (const threshold of [4, 5, 9, 10, 14, 15, 19, 20, 24, 25, 29, 30, 34, 35]) {
        env.syncProgressionGateVisuals(threshold);
        for (const gate of env.getProgressionGateVisualStates()) {
          const expectedVisible = threshold < gate.requiredBees;
          assert.equal(
            gate.barrierVisible,
            expectedVisible,
            `${gate.id} visual barrier mismatch at beeCount=${threshold}`,
          );
        }
      }

      // 2. Stump Field geometry: circular CylinderGeometry recessed soil bed + TorusGeometry bark ring
      const stumpBed = env.root.getObjectByName('stump_soil_bed') as THREE.Mesh | undefined;
      const stumpBark = env.root.getObjectByName('stump_bark_ring') as THREE.Mesh | undefined;
      assert.ok(stumpBed, 'Stump Field must render a named circular soil bed');
      assert.ok(
        stumpBed.geometry instanceof THREE.CylinderGeometry,
        `Stump Field soil bed must be CylinderGeometry (not BoxGeometry), got ${stumpBed.geometry.type}`,
      );
      assert.ok(
        Math.abs(stumpBed.position.y - (9.5 + 0.02)) < 1e-4,
        `Stump soil bed Y should be recessed at 9.52, got ${stumpBed.position.y}`,
      );
      assert.ok(stumpBark, 'Stump Field bark ring must be present in scene');
      assert.ok(
        stumpBark.geometry instanceof THREE.TorusGeometry,
        `Stump bark ring must be TorusGeometry, got ${stumpBark.geometry.type}`,
      );

      // 3. Ant Field geometry: recessed soil bed top (1.04) stays below depleted flower top (1.06)
      const antBed = env.root.getObjectByName('ant_soil_bed') as THREE.Mesh | undefined;
      assert.ok(antBed, 'Ant Field must render a named recessed soil bed');
      assert.ok(antBed.geometry instanceof THREE.BoxGeometry);
      const antBoxParams = antBed.geometry.parameters;
      const antTopY = antBed.position.y + antBoxParams.height * 0.5;
      assert.ok(
        antTopY <= 1.045,
        `Ant Field recessed bed top (${antTopY}) must sit below depleted flower top (1.06)`,
      );
    } finally {
      env.dispose(scene);
    }
  });
});
