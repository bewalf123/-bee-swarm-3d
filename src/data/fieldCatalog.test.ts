import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD_CATALOG,
  FieldCatalogValidationError,
  OVERWORLD_FIELD_CATALOG,
  PORTAL_FIELD_CATALOG,
  PROGRESSION_GATE_CATALOG,
  STARTER_MEADOW_FIELD_CATALOG,
  getFieldById,
  getGateById,
  validateFieldCatalog,
} from './fieldCatalog.ts';

test('23-field catalog passes strict validation with exact 17/1/1/4 breakdown and 7 gates', () => {
  const summary = validateFieldCatalog(FIELD_CATALOG, PROGRESSION_GATE_CATALOG);
  assert.equal(summary.totalFields, 23);
  assert.equal(summary.regularCount, 17);
  assert.equal(summary.antCount, 1);
  assert.equal(summary.hubCount, 1);
  assert.equal(summary.retroBrickCount, 4);
  assert.equal(summary.overworldCount, 18);
  assert.equal(summary.instancedCount, 5);
  assert.equal(summary.gateCount, 7);
});

test('continuous overworld fields and instanced portal fields remain strictly separated', () => {
  assert.equal(OVERWORLD_FIELD_CATALOG.length, 18);
  assert.equal(PORTAL_FIELD_CATALOG.length, 5);
  for (const field of OVERWORLD_FIELD_CATALOG) {
    assert.equal(field.placement, 'overworld');
    assert.notEqual(field.geometry, null);
    assert.equal(field.portal, null);
  }
  for (const field of PORTAL_FIELD_CATALOG) {
    assert.equal(field.placement, 'instanced_portal');
    assert.equal(field.geometry, null);
    assert.notEqual(field.portal, null);
  }
});

test('Starter Meadow catalog contains all 5 documented 0-bee fields with verified grid counts', () => {
  assert.equal(STARTER_MEADOW_FIELD_CATALOG.length, 5);
  const expected: Record<string, [number, number, number]> = {
    dandelion: [36, 18, 648],
    sunflower: [20, 33, 660],
    mushroom: [32, 23, 736],
    blue_flower: [43, 17, 731],
    clover: [26, 29, 754],
  };
  for (const [id, [cols, rows, total]] of Object.entries(expected)) {
    const entry = getFieldById(id);
    assert.ok(entry && entry.placement === 'overworld', `Expected starter field '${id}'`);
    assert.equal(entry.requiredBees, 0);
    assert.equal(entry.gateId, null);
    assert.equal(entry.flowerGrid.cols, cols);
    assert.equal(entry.flowerGrid.rows, rows);
    assert.equal(entry.flowerGrid.totalFlowers, total);
  }

  // Only Sunflower and Mountain Top have verified exact numeric ratios in local docs;
  // other Starter fields must not pretend their fallback weights are verified.
  assert.equal(getFieldById('sunflower')?.colorDistribution.ratiosVerified, true);
  assert.equal(getFieldById('mountain_top')?.colorDistribution.ratiosVerified, true);
  assert.equal(getFieldById('dandelion')?.colorDistribution.ratiosVerified, false);
  assert.equal(getFieldById('clover')?.colorDistribution.ratiosVerified, false);
});

test('all 7 progression gates reconcile cleanly and 30-Bee gate unlocks 0 flower fields', () => {
  assert.equal(PROGRESSION_GATE_CATALOG.length, 7);
  const gate30 = getGateById('gate_30_bee');
  assert.ok(gate30);
  assert.equal(gate30.requiredBees, 30);
  assert.deepEqual(gate30.unlockedFieldIds, []);

  // Retro Brick naming conflict is transparently preserved as unverified rather than hidden.
  const mixed = getFieldById('mixed_brick');
  assert.ok(mixed && mixed.placement === 'instanced_portal');
  assert.equal(mixed.evidence.confidence, 'unverified');
  assert.ok(mixed.evidence.notes?.includes('CONFLICT'));
});

test('validateFieldCatalog fails closed on duplicate IDs, unknown categories, bad bounds, and invalid gates', () => {
  // Duplicate ID
  const dup = [...FIELD_CATALOG];
  dup[1] = { ...dup[0] };
  assert.throws(() => validateFieldCatalog(dup, PROGRESSION_GATE_CATALOG), FieldCatalogValidationError);

  // Unknown category (no silent coercion)
  const badCategory = [...FIELD_CATALOG];
  badCategory[0] = {
    ...badCategory[0],
    category: 'mystery',
  } as unknown as (typeof FIELD_CATALOG)[number];
  assert.throws(
    () => validateFieldCatalog(badCategory, PROGRESSION_GATE_CATALOG),
    FieldCatalogValidationError,
  );

  // Invalid gate reference
  const badGate = [...FIELD_CATALOG];
  badGate[5] = {
    ...badGate[5],
    gateId: 'gate_999_bee' as unknown as 'gate_5_bee',
  };
  assert.throws(
    () => validateFieldCatalog(badGate, PROGRESSION_GATE_CATALOG),
    FieldCatalogValidationError,
  );

  // Invalid bounds (minX >= maxX)
  const badBounds = [...FIELD_CATALOG];
  const f0 = badBounds[0];
  if (f0.placement === 'overworld') {
    badBounds[0] = {
      ...f0,
      geometry: { ...f0.geometry, minX: 50, maxX: 10 },
    };
  }
  assert.throws(
    () => validateFieldCatalog(badBounds, PROGRESSION_GATE_CATALOG),
    FieldCatalogValidationError,
  );

  // Invalid color ratio sum
  const badRatios = [...FIELD_CATALOG];
  badRatios[1] = {
    ...badRatios[1],
    colorDistribution: {
      ...badRatios[1].colorDistribution,
      documentedRatios: { white: 0.9, red: 0.9, blue: 0.1 },
    },
  };
  assert.throws(
    () => validateFieldCatalog(badRatios, PROGRESSION_GATE_CATALOG),
    FieldCatalogValidationError,
  );
});
