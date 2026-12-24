import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDeltaTime,
  clampNumber,
  computeCameraOrbitPosition,
  dampValue,
} from './loopMath';
import {
  CURRENT_SAVE_VERSION,
  createDefaultSave,
  deserializeSave,
  migrateSaveData,
  serializeSave,
} from '../save/saveSchema';
import { GAME_CONFIG } from '../../data/gameConfig';

test('clampDeltaTime clamps spikes and rejects invalid values', () => {
  assert.equal(clampDeltaTime(0.016), 0.016);
  assert.equal(clampDeltaTime(0.25), GAME_CONFIG.maxDeltaSeconds);
  assert.equal(clampDeltaTime(-0.5), 0);
  assert.equal(clampDeltaTime(Number.NaN), 0);
});

test('dampValue approaches target monotonically without overshooting', () => {
  let value = 0;
  for (let i = 0; i < 60; i++) {
    value = dampValue(value, 10, 6, 1 / 60);
    assert.ok(value >= 0 && value <= 10);
  }
  assert.ok(value > 9.9, `expected value close to 10, got ${value}`);
});

test('computeCameraOrbitPosition respects pitch and distance clamps', () => {
  const pos = computeCameraOrbitPosition({ x: 0, y: 2, z: 0 }, 0, 5, 100);
  const expectedHorizontal =
    Math.cos(GAME_CONFIG.camera.maxPitch) * GAME_CONFIG.camera.maxDistance;
  const expectedY =
    2 + Math.sin(GAME_CONFIG.camera.maxPitch) * GAME_CONFIG.camera.maxDistance;
  assert.ok(Math.abs(pos.x) < 1e-6);
  assert.ok(Math.abs(pos.z - expectedHorizontal) < 1e-6);
  assert.ok(Math.abs(pos.y - expectedY) < 1e-6);
});

test('clampNumber bounds out-of-range values', () => {
  assert.equal(clampNumber(5, 0, 10), 5);
  assert.equal(clampNumber(-2, 0, 10), 0);
  assert.equal(clampNumber(99, 0, 10), 10);
});

test('default save initializes documented 25 hive slots and starter equipment', () => {
  const save = createDefaultSave(1700000000000);
  assert.equal(save.schemaVersion, CURRENT_SAVE_VERSION);
  assert.equal(save.hive.unlockedSlots, 25);
  assert.equal(save.equipment.collectorId, 'scooper');
  assert.equal(save.equipment.backpackId, 'pouch');
  assert.equal(save.equipment.backpackCapacity, 200);
});

test('save serialization round-trips cleanly', () => {
  const original = createDefaultSave(1700000000000);
  original.economy.honey = 1450;
  original.economy.pollen = 85;
  original.hive.unlockedSlots = 30;
  original.settings.muted = true;

  const encoded = serializeSave(original);
  const { data, recoveredFromError } = deserializeSave(encoded);
  assert.equal(recoveredFromError, false);
  assert.equal(data.economy.honey, 1450);
  assert.equal(data.economy.pollen, 85);
  assert.equal(data.hive.unlockedSlots, 30);
  assert.equal(data.settings.muted, true);
});

test('corrupted JSON save recovers gracefully to default save', () => {
  const { data, recoveredFromError } = deserializeSave('{not-valid-json');
  assert.equal(recoveredFromError, true);
  assert.equal(data.schemaVersion, CURRENT_SAVE_VERSION);
  assert.equal(data.hive.unlockedSlots, 25);
});

test('migrateSaveData preserves legacy fields and clamps invalid slot counts', () => {
  const migrated = migrateSaveData({
    schemaVersion: 0,
    honey: 500,
    pollen: 9999,
    hive: { unlockedSlots: 999 },
  });
  assert.equal(migrated.schemaVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.economy.honey, 500);
  assert.equal(migrated.economy.pollen, GAME_CONFIG.starterEquipment.backpackCapacity);
  assert.equal(migrated.hive.unlockedSlots, GAME_CONFIG.hive.maxSlots);
});
