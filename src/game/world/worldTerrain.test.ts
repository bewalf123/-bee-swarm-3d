import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_OVERWORLD_FIELDS,
  HIVE_PAD_Z,
  HIVE_SLAB_X_COORDS,
  INTERACTIVE_LANDMARKS,
  PORTAL_INSTANCED_FIELDS,
  STARTER_FIELD_PLOTS,
  WORLD_PLAYABLE_BOUNDS,
  WORLD_RAMPS,
  WORLD_TIERS,
  clampToPlayableBounds,
  findNearestInteractiveLandmark,
  getZoneNameAt,
  sampleFoothillHeight,
  sampleGroundHeight,
} from './worldTerrain';

test('starter spawn origin (0,0,0), fields, and Six-Hive Row align with calibrated coordinates', () => {
  assert.equal(sampleGroundHeight(0, 0), 0);
  assert.equal(getZoneNameAt(0, 0), 'Starter Zone');
  assert.equal(getZoneNameAt(10, -10), 'Dandelion Field');
  assert.equal(getZoneNameAt(-20, -18), 'Sunflower Field');
  assert.equal(getZoneNameAt(0, -28), 'Mushroom Field');
  assert.equal(getZoneNameAt(40, -32), 'Blue Flower Field');
  assert.equal(getZoneNameAt(42, -16), 'Clover Field');
  assert.equal(sampleGroundHeight(42, -16), 3.5);
  assert.equal(getZoneNameAt(0, HIVE_PAD_Z), 'Six-Hive Row');
});

test('all 23 documented fields are accounted for (17 regular + 1 Ant + 5 instanced portals)', () => {
  const regular = ALL_OVERWORLD_FIELDS.filter((f) => f.fieldCategory === 'regular');
  const challenge = ALL_OVERWORLD_FIELDS.filter((f) => f.fieldCategory === 'challenge');
  assert.equal(STARTER_FIELD_PLOTS.length, 5);
  assert.equal(regular.length, 17);
  assert.equal(challenge.length, 1);
  assert.equal(challenge[0].id, 'ant');
  assert.equal(PORTAL_INSTANCED_FIELDS.length, 5);
  assert.equal(regular.length + challenge.length + PORTAL_INSTANCED_FIELDS.length, 23);

  // Circular Stump Field check
  const stump = ALL_OVERWORLD_FIELDS.find((f) => f.id === 'stump');
  assert.equal(stump?.shape, 'circle');
  assert.equal(getZoneNameAt(86.2, -77.8), 'Stump Field');
  assert.notEqual(getZoneNameAt(77.3, -86.7), 'Stump Field');

  // Onett's Platform has 0 flower fields
  assert.equal(getZoneNameAt(22.6, -132.0), '30-Bee Zone');
  assert.equal(sampleGroundHeight(22.6, -132.0), 18.5);
});

test('all 7 progression gates exist at their calibrated positions', () => {
  const gates = INTERACTIVE_LANDMARKS.filter((l) => l.kind === 'bee_gate');
  assert.equal(gates.length, 7);
  assert.deepEqual(
    gates.map((g) => g.requiredBees),
    [5, 10, 15, 20, 25, 30, 35],
  );
});

test('all calibrated zone plateaus return their expected elevations', () => {
  for (const tier of WORLD_TIERS) {
    const midX = (tier.minX + tier.maxX) * 0.5;
    const midZ = (tier.minZ + tier.maxZ) * 0.5;
    assert.ok(
      sampleGroundHeight(midX, midZ) >= tier.elevation,
      `tier ${tier.id} height below expected ${tier.elevation}`,
    );
  }
});

test('every multi-axis ramp rises monotonically from startY to endY without clipping', () => {
  for (const ramp of WORLD_RAMPS) {
    const isX = ramp.axis === 'x';
    const sx = isX ? (ramp.startX ?? ramp.centerX) : ramp.centerX;
    const ex = isX ? (ramp.endX ?? ramp.centerX) : ramp.centerX;
    const sz = isX ? (ramp.centerZ ?? (ramp.startZ + ramp.endZ) * 0.5) : ramp.startZ;
    const ez = isX ? sz : ramp.endZ;

    let prevY = -Infinity;
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = sx + (ex - sx) * t;
      const z = sz + (ez - sz) * t;
      const y = sampleGroundHeight(x, z);
      assert.ok(
        y >= prevY - 1e-6,
        `ramp ${ramp.id} dropped height at step ${i}: ${y} < ${prevY}`,
      );
      prevY = y;
    }
    assert.ok(
      Math.abs(sampleGroundHeight(sx, sz) - ramp.startY) < 0.25,
      `ramp ${ramp.id} startY mismatch: got ${sampleGroundHeight(sx, sz)}, expected ${ramp.startY}`,
    );
    assert.ok(
      Math.abs(sampleGroundHeight(ex, ez) - ramp.endY) < 0.25,
      `ramp ${ramp.id} endY mismatch: got ${sampleGroundHeight(ex, ez)}, expected ${ramp.endY}`,
    );
  }
});

test('void chasm drops below 30-Bee Bridge while outer perimeter cliffs rise outside playable basin', () => {
  assert.equal(sampleFoothillHeight(0, 0), 0);
  assert.equal(sampleFoothillHeight(10, -110), -14.0);
  assert.equal(sampleGroundHeight(22.5, -108), 18.5);
  assert.ok(sampleFoothillHeight(140, 10) > 3, 'east perimeter cliff should rise');
  assert.ok(sampleFoothillHeight(-95, 10) > 3, 'west perimeter cliff should rise');
  assert.ok(sampleFoothillHeight(0, 85) > 3, 'south perimeter cliff should rise');
});

test('interactive landmark proximity detects calibrated Starter & Upper Zone landmarks', () => {
  const hive3 = findNearestInteractiveLandmark(HIVE_SLAB_X_COORDS[2], 0, HIVE_PAD_Z);
  assert.equal(hive3?.kind, 'hive_pad');
  assert.equal(hive3?.hiveIndex, 2);

  const bear = findNearestInteractiveLandmark(-24.8, 0, -0.8);
  assert.equal(bear?.kind, 'black_bear');

  const shop = findNearestInteractiveLandmark(25.4, 0, 0.4);
  assert.equal(shop?.kind, 'noob_shop');

  const gate5 = findNearestInteractiveLandmark(15.8, 4.5, -39.2);
  assert.equal(gate5?.kind, 'bee_gate');
  assert.equal(gate5?.requiredBees, 5);

  const gate25 = findNearestInteractiveLandmark(34.2, 18.5, -64.2);
  assert.equal(gate25?.kind, 'bee_gate');
  assert.equal(gate25?.requiredBees, 25);

  // Open center spawn (0, 0, 0) should not trigger an accidental interaction
  assert.equal(findNearestInteractiveLandmark(0, 0, 0), null);
});

test('clampToPlayableBounds keeps coordinates inside the calibrated overworld footprint', () => {
  const clamped = clampToPlayableBounds(220, -240);
  assert.equal(clamped.x, WORLD_PLAYABLE_BOUNDS.maxX);
  assert.equal(clamped.z, WORLD_PLAYABLE_BOUNDS.minZ);
});
