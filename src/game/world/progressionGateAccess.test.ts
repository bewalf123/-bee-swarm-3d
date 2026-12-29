import assert from 'node:assert/strict';
import test from 'node:test';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog.ts';
import { getLandmarkReference } from '../../data/worldReferenceLoader.ts';
import {
  PROGRESSION_GATE_BARRIER_COLLIDERS,
  canAccessProgressionGate,
  findLockedZoneViolation,
} from './progressionGateAccess.ts';

test('all seven gates enforce canonical bee thresholds and match WORLD_REFERENCE coordinates', () => {
  assert.deepEqual(
    PROGRESSION_GATE_CATALOG.map((gate) => gate.requiredBees),
    [5, 10, 15, 20, 25, 30, 35],
  );
  assert.deepEqual(
    PROGRESSION_GATE_CATALOG.map((gate) => gate.referenceId),
    [
      'basic_bee_gate',
      'brave_bee_gate',
      'honey_bee_gate',
      'ant_gate',
      'lion_bee_gate',
      'bear_gate',
      'windy_bee_gate',
    ],
  );

  for (const gate of PROGRESSION_GATE_CATALOG) {
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees - 1), false);
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees), true);
    assert.equal(canAccessProgressionGate(gate.requiredBees, gate.requiredBees + 1), true);

    const ref = getLandmarkReference(gate.referenceId);
    assert.ok(ref && ref.coordinates_threejs, `missing WORLD_REFERENCE for ${gate.referenceId}`);
    assert.equal(gate.x, ref.coordinates_threejs.x, `${gate.id} X mismatch`);
    assert.equal(gate.z, ref.coordinates_threejs.z, `${gate.id} Z mismatch`);
  }
});

test('invalid bee counts fail closed', () => {
  assert.equal(canAccessProgressionGate(5, -1), false);
  assert.equal(canAccessProgressionGate(5, 4.5), false);
  assert.equal(canAccessProgressionGate(5, Number.NaN), false);
  assert.equal(canAccessProgressionGate(-1, 10), false);
});

test('seven physical barrier colliders derive from canonical gate catalog with solid pillars and oriented barriers', () => {
  assert.equal(PROGRESSION_GATE_BARRIER_COLLIDERS.length, 21);
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const pieces = PROGRESSION_GATE_BARRIER_COLLIDERS.filter((item) => item.gateId === gate.id);
    assert.equal(pieces.length, 3, `expected two pillars and a center barrier for ${gate.id}`);
    const pillars = pieces.filter((p) => p.pieceKind === 'pillar');
    const barriers = pieces.filter((p) => p.pieceKind === 'barrier');
    assert.equal(pillars.length, 2);
    assert.equal(barriers.length, 1);

    const barrier = barriers[0];
    assert.equal(barrier.requiredBees, gate.requiredBees);
    assert.equal(barrier.minY, gate.y);
    assert.ok(barrier.minX < gate.x && barrier.maxX > gate.x);
    assert.ok(barrier.minZ < gate.z && barrier.maxZ > gate.z);

    if (gate.passAxis === 'x') {
      // Arch spans Z, thin along X
      assert.ok(barrier.maxZ - barrier.minZ > barrier.maxX - barrier.minX);
    } else {
      // Arch spans X, thin along Z
      assert.ok(barrier.maxX - barrier.minX > barrier.maxZ - barrier.minZ);
    }
  }
});

test('anti-bypass locked zone volumes trigger inside all 7 locked zones and allow front gate porches', () => {
  const probes: readonly { label: string; x: number; y: number; z: number; req: number }[] = [
    { label: '5-Bee Spider Field', x: 40.8, y: 16, z: -337.3, req: 5 },
    { label: '10-Bee Pineapple Patch', x: 360, y: 64, z: -533, req: 10 },
    { label: '15-Bee Rose Field', x: -224, y: 16, z: -208, req: 15 },
    { label: '15-Bee Cactus Field', x: -96, y: 64, z: -439, req: 15 },
    { label: '20-Bee Ant Field', x: 323, y: 4, z: -22, req: 20 },
    { label: '25-Bee Mountain Top', x: 174, y: 172, z: -513, req: 25 },
    { label: '30-Bee Onett Lid', x: 89.6, y: 230, z: -849.9, req: 30 },
    { label: '35-Bee Coconut Field', x: -157, y: 68, z: 127, req: 35 },
    { label: '35-Bee Pepper Patch', x: -388, y: 120, z: 185, req: 35 },
  ];

  for (const probe of probes) {
    const locked = findLockedZoneViolation(probe.x, probe.y, probe.z, probe.req - 1);
    assert.ok(locked, `${probe.label} should violate anti-bypass at ${probe.req - 1} bees`);
    assert.equal(locked.requiredBees, probe.req);

    const unlocked = findLockedZoneViolation(probe.x, probe.y, probe.z, probe.req);
    assert.equal(unlocked, null, `${probe.label} should allow access at ${probe.req} bees`);
  }

  // Front porches outside locked gates must NOT prematurely bounce players inspecting a locked gate
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const frontX = gate.passAxis === 'x' ? gate.x - 3.0 : gate.x;
    const frontZ = gate.passAxis === 'z' ? gate.z + 3.0 : gate.z;
    const violation = findLockedZoneViolation(frontX, gate.y, frontZ, 0);
    assert.equal(
      violation,
      null,
      `Front porch of ${gate.id} (${frontX}, ${gate.y}, ${frontZ}) should not bounce player`,
    );
  }
});
