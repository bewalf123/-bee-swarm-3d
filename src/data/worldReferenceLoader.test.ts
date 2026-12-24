import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CANONICAL_CANNON_LANDMARKS,
  CANONICAL_FLOWER_TILE_SIZE_STUDS,
  CANONICAL_GATE_LANDMARKS,
  HIVE_SLOT_IDS,
  OVERWORLD_WORLD_FIELDS,
  SUBPLACE_WORLD_FIELDS,
  WORLD_REFERENCE,
  WorldReferenceValidationError,
  getConnectionsByType,
  getFieldReference,
  getLandmarkReference,
  getZoneReference,
  validateWorldReference,
} from './worldReferenceLoader.ts';

test('canonical bss_world_reference.json passes strict schema validation with exact counts', () => {
  assert.equal(WORLD_REFERENCE.metadata.roblox_place_id, 1537690962);
  assert.equal(WORLD_REFERENCE.metadata.flower_tile_size_studs, CANONICAL_FLOWER_TILE_SIZE_STUDS);
  assert.equal(WORLD_REFERENCE.zones.length, 11);
  assert.equal(WORLD_REFERENCE.fields.length, 23);
  assert.equal(OVERWORLD_WORLD_FIELDS.length, 18);
  assert.equal(SUBPLACE_WORLD_FIELDS.length, 5);
  assert.equal(WORLD_REFERENCE.landmarks.length, 63);
  assert.equal(CANONICAL_GATE_LANDMARKS.length, 7);
  assert.equal(CANONICAL_CANNON_LANDMARKS.length, 4);
  assert.equal(WORLD_REFERENCE.connections.length, 17);
});

test('origin anchor, directional hive slots, and key measured/estimated landmarks preserve verbatim values', () => {
  assert.deepEqual(HIVE_SLOT_IDS, [
    'hive_slot_1_west',
    'hive_slot_2_west_mid',
    'hive_slot_3_center_west',
    'hive_slot_4_center_east',
    'hive_slot_5_east_mid',
    'hive_slot_6_east',
  ]);

  const hiveRow = getLandmarkReference('hive_row_array');
  assert.deepEqual(hiveRow?.coordinates_threejs, { x: 0, y: 0, z: 0 });
  assert.equal(hiveRow?.coordinate_status, 'measured');

  const rose = getFieldReference('rose_field');
  assert.equal(rose?.elevation_threejs, 16.0);
  assert.equal(rose?.coordinate_status, 'measured');

  const onett = getLandmarkReference('onett_npc');
  assert.deepEqual(onett?.coordinates_threejs, { x: 89.6, y: 230.0, z: -849.9 });

  const stump = getFieldReference('stump_field');
  assert.equal(stump?.shape, 'oval_flowers_in_rectangular_zone');
  assert.equal(stump?.dimensions_tiles, null);
  assert.equal(stump?.confidence_level, 'low');

  const hub = getFieldReference('hub_field');
  assert.equal(hub?.coordinate_status, 'instanced_subplace');
  assert.equal(hub?.coordinates_threejs, null);
  assert.equal(getZoneReference('30_bee_zone')?.field_count, 0);
  assert.equal(getConnectionsByType('teleporter').length, 2);
});

test('validateWorldReference fails closed on non-canonical 40-bee content, scale drift, and broken refs', () => {
  const clone = () => structuredClone(WORLD_REFERENCE) as unknown as Record<string, unknown>;

  // Reject tile scale != 4
  const badScale = clone();
  (badScale.metadata as Record<string, unknown>).flower_tile_size_studs = 2;
  assert.throws(() => validateWorldReference(badScale), WorldReferenceValidationError);

  // Reject non-canonical 40+ bee requirement
  const fanonGate = clone();
  ((fanonGate.landmarks as Record<string, unknown>[])[0]).required_bees = 40;
  assert.throws(() => validateWorldReference(fanonGate), WorldReferenceValidationError);

  // Reject broken connection reference
  const badConn = clone();
  ((badConn.connections as Record<string, unknown>[])[0]).via = 'nonexistent_gate';
  assert.throws(() => validateWorldReference(badConn), WorldReferenceValidationError);

  // Reject instanced subplace field with overworld coordinates
  const leakedSubplace = clone();
  const hubEntry = (leakedSubplace.fields as Record<string, unknown>[]).find(
    (f) => f.id === 'hub_field',
  )!;
  hubEntry.coordinates_threejs = { x: 10, y: 0, z: 10 };
  assert.throws(() => validateWorldReference(leakedSubplace), WorldReferenceValidationError);
});
