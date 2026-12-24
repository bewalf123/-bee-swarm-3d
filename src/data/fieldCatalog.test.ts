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

test('Starter Meadow catalog contains all 5 canonical 0-bee fields with 4x4 stud grids and verified splits', () => {
  assert.equal(STARTER_MEADOW_FIELD_CATALOG.length, 5);
  const expected: Record<string, [number, number, number]> = {
    dandelion: [36, 18, 648],
    sunflower: [20, 33, 660],
    mushroom: [32, 23, 736],
    blue_flower: [43, 17, 731],
    clover: [29, 26, 754],
  };
  for (const [id, [cols, rows, total]] of Object.entries(expected)) {
    const entry = getFieldById(id);
    assert.ok(entry && entry.placement === 'overworld', `Expected starter field '${id}'`);
    assert.equal(entry.requiredBees, 0);
    assert.equal(entry.gateId, null);
    assert.equal(entry.flowerGrid.cols, cols);
    assert.equal(entry.flowerGrid.rows, rows);
    assert.equal(entry.flowerGrid.totalFlowers, total);
    assert.equal(entry.flowerGrid.tileSizeStuds, 4);
    assert.equal(entry.geometry.widthWu, cols * 4);
    assert.equal(entry.geometry.depthWu, rows * 4);
    assert.equal(entry.colorDistribution.ratiosVerified, true);
    assert.equal(entry.colorDistribution.visualFallbackRatios, null);
  }

  // Canonical starter color ratios from bss_world_reference.json
  const sf = getFieldById('sunflower')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(sf.white - 0.7) < 1e-6 && Math.abs(sf.red - 0.15) < 1e-6 && Math.abs(sf.blue - 0.15) < 1e-6);
  const dan = getFieldById('dandelion')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(dan.white - 0.85) < 1e-6 && Math.abs(dan.red - 0.05) < 1e-6 && Math.abs(dan.blue - 0.1) < 1e-6);
  const mush = getFieldById('mushroom')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(mush.white - 0.3) < 1e-6 && Math.abs(mush.red - 0.7) < 1e-6 && Math.abs(mush.blue) < 1e-6);
  const bf = getFieldById('blue_flower')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(bf.white - 0.3) < 1e-6 && Math.abs(bf.red) < 1e-6 && Math.abs(bf.blue - 0.7) < 1e-6);
  const clv = getFieldById('clover')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(clv.white - 1 / 3) < 1e-3 && Math.abs(clv.red - 1 / 3) < 1e-3 && Math.abs(clv.blue - 1 / 3) < 1e-3);
  const mt = getFieldById('mountain_top')!.colorDistribution.documentedRatios!;
  assert.ok(Math.abs(mt.white) < 1e-6 && Math.abs(mt.red - 0.5) < 1e-6 && Math.abs(mt.blue - 0.5) < 1e-6);
});

test('all 18 overworld fields bind canonical Nectar types, verified vs tunable sizes, and Stump metadata', () => {
  const expectedNectar: Record<string, string> = {
    dandelion: 'Comforting',
    bamboo: 'Comforting',
    pine_tree: 'Comforting',
    mushroom: 'Motivating',
    spider: 'Motivating',
    stump: 'Motivating',
    rose: 'Motivating',
    sunflower: 'Satisfying',
    pineapple: 'Satisfying',
    pumpkin: 'Satisfying',
    blue_flower: 'Refreshing',
    strawberry: 'Refreshing',
    coconut: 'Refreshing',
    clover: 'Invigorating',
    cactus: 'Invigorating',
    mountain_top: 'Invigorating',
    pepper: 'Invigorating',
    ant: 'Invigorating',
  };

  for (const field of OVERWORLD_FIELD_CATALOG) {
    assert.equal(field.nectar, expectedNectar[field.id], `Nectar mismatch for '${field.id}'`);
    assert.equal(field.flowerGrid.tileSizeStuds, 4);
    assert.equal(field.colorDistribution.ratiosVerified, true);
    assert.ok(field.colorDistribution.documentedRatios !== null);

    // Verified vs tunable size weights
    if (['sunflower', 'dandelion', 'mushroom', 'blue_flower', 'mountain_top'].includes(field.id)) {
      assert.equal(field.sizeDistribution.sizesVerified, true, `'${field.id}' should have verified flower sizes`);
      assert.ok(field.sizeDistribution.verifiedWeights !== null);
    } else {
      assert.equal(field.sizeDistribution.sizesVerified, false, `'${field.id}' should stay tunable (unverified)`);
      assert.equal(field.sizeDistribution.verifiedWeights, null);
    }
    const tw = field.sizeDistribution.tunableDefaultWeights;
    assert.ok(Math.abs(tw.single + tw.double + tw.triple + tw.large + tw.star - 1) < 1e-6);
  }

  // Mountain Top is 100% triple (Lvl 3)
  const mtSizes = getFieldById('mountain_top')!.sizeDistribution.verifiedWeights!;
  assert.equal(mtSizes.triple, 1.0);
  assert.equal(mtSizes.single, 0);

  // Stump Field preserves cols=null, rows=null, confidence_level='low', and oval-vs-rect decoupling
  const stump = getFieldById('stump')!;
  assert.equal(stump.placement, 'overworld');
  assert.equal(stump.flowerGrid.cols, null);
  assert.equal(stump.flowerGrid.rows, null);
  assert.equal(stump.flowerGrid.totalFlowers, 563);
  assert.equal(stump.flowerGrid.shape, 'oval');
  assert.equal(stump.geometry.shape, 'rect');
  assert.equal(stump.geometry.flowerMaskShape, 'oval');
  assert.equal(stump.evidence.referenceConfidence, 'low');
});

test('all 7 progression gates reconcile cleanly and 30-Bee gate unlocks 0 flower fields', () => {
  assert.equal(PROGRESSION_GATE_CATALOG.length, 7);
  const gate30 = getGateById('gate_30_bee');
  assert.ok(gate30);
  assert.equal(gate30.requiredBees, 30);
  assert.deepEqual(gate30.unlockedFieldIds, []);

  // Stage 5: Mixed Brick Field legacy CONFLICT is resolved to the canonical JSON id.
  const mixed = getFieldById('mixed_brick');
  assert.ok(mixed && mixed.placement === 'instanced_portal');
  assert.equal(mixed.canonicalName, 'Mixed Brick Field');
  assert.equal(mixed.flowerGrid.totalFlowers, 361);
  assert.ok(!mixed.evidence.notes?.includes('CONFLICT'));
  assert.ok(mixed.evidence.notes?.includes('Resolved canonical'));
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
