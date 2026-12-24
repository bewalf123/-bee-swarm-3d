import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog.ts';
import {
  LAUNCHER_ACCESS_RULES,
  PROGRESSION_GATE_BARRIER_COLLIDERS,
  PROGRESSION_GATE_FLANK_COLLIDERS,
  PROGRESSION_GATE_PERMANENT_COLLIDERS,
  PROGRESSION_GATE_PILLAR_COLLIDERS,
  PROGRESSION_GATE_UNLOCKABLE_BARRIERS,
  canAccessProgressionGate,
  canUseLauncher,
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

test('all four launchers enforce owner-approved bee-count progression rules', () => {
  const expected: Record<LauncherKind, number> = {
    slingshot: 5,
    yellow_cannon: 10,
    blue_cannon: 15,
    red_cannon: 25,
  };
  for (const [kind, req] of Object.entries(expected) as [LauncherKind, number][]) {
    assert.equal(LAUNCHER_ACCESS_RULES[kind].requiredBees, req);
    assert.equal(canUseLauncher(kind, 0), false);
    assert.equal(canUseLauncher(kind, req - 1), false);
    assert.equal(canUseLauncher(kind, req), true);
    assert.equal(canUseLauncher(kind, req + 1), true);
    assert.equal(canUseLauncher(kind, Number.NaN), false);
  }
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
