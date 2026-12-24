import assert from 'node:assert/strict';
import test from 'node:test';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog.ts';
import {
  canAccessProgressionGate,
  PROGRESSION_GATE_BARRIER_COLLIDERS,
} from './progressionGateAccess.ts';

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

test('seven physical barrier colliders derive from calibrated gate catalog entries', () => {
  assert.equal(PROGRESSION_GATE_BARRIER_COLLIDERS.length, 21);
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const pieces = PROGRESSION_GATE_BARRIER_COLLIDERS.filter((item) => item.id.startsWith(gate.id));
    assert.equal(pieces.length, 3, `expected two pillars and a center barrier for ${gate.id}`);
    for (const collider of pieces) {
      assert.equal(collider.requiredBees, gate.requiredBees);
      assert.ok(collider.minZ < gate.z && collider.maxZ > gate.z);
      assert.equal(collider.minY, gate.y);
    }
    const barrier = pieces.find((item) => item.id === `${gate.id}_barrier`);
    assert.ok(barrier, `missing center barrier for ${gate.id}`);
    assert.ok(barrier.minX < gate.x && barrier.maxX > gate.x);
  }
});
