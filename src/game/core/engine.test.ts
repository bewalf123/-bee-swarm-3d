import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  clampDeltaTime,
  clampNumber,
  computeCameraOrbitPosition,
  dampValue,
} from './loopMath';
import { DEFAULT_SHADOW_MAP_TYPE } from './rendererSetup';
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
  const pos = computeCameraOrbitPosition({ x: 0, y: 2, z: 0 }, 0, 5, 200);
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

test('rendererSetup uses supported THREE.PCFShadowMap instead of removed PCFSoftShadowMap', () => {
  assert.equal(DEFAULT_SHADOW_MAP_TYPE, THREE.PCFShadowMap);
  assert.notEqual(DEFAULT_SHADOW_MAP_TYPE, THREE.PCFSoftShadowMap);
});

test('public/favicon.ico is a valid ICO asset linked by index.html', () => {
  const repoRoot = path.resolve(import.meta.dirname, '../../..');
  const icoPath = path.join(repoRoot, 'public/favicon.ico');
  const htmlPath = path.join(repoRoot, 'index.html');

  assert.equal(fs.existsSync(icoPath), true, 'public/favicon.ico must exist');
  const bytes = fs.readFileSync(icoPath);
  assert.ok(bytes.length >= 22, 'ICO file must contain header and directory entry');
  assert.equal(bytes.readUInt16LE(0), 0, 'ICO reserved field must be 0');
  assert.equal(bytes.readUInt16LE(2), 1, 'ICO image type must be 1 (icon)');
  assert.ok(bytes.readUInt16LE(4) >= 1, 'ICO must include at least one icon image');

  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.match(html, /<link[^>]+rel="icon"[^>]+href="\/favicon\.ico"/);
});

test('default save initializes documented 25 hive slots, starter equipment, and 1:1 stud spawn', () => {
  const save = createDefaultSave(1700000000000);
  assert.equal(save.schemaVersion, CURRENT_SAVE_VERSION);
  assert.equal(save.schemaVersion, 2);
  assert.equal(save.hive.unlockedSlots, 25);
  assert.equal(save.equipment.collectorId, 'scooper');
  assert.equal(save.equipment.backpackId, 'pouch');
  assert.equal(save.equipment.backpackCapacity, 200);
  assert.deepEqual(save.progression.discoveredBeeTypes, []);
  assert.deepEqual(save.player.position, GAME_CONFIG.worldScale.defaultSpawn);
  assert.equal(save.settings.cameraDistance, GAME_CONFIG.camera.defaultDistance);
});

test('save serialization round-trips cleanly', () => {
  const original = createDefaultSave(1700000000000);
  original.economy.honey = 1450;
  original.economy.pollen = 85;
  original.hive.unlockedSlots = 30;
  original.progression.discoveredBeeTypes = ['basic', 'rad'];
  original.settings.muted = true;

  const encoded = serializeSave(original);
  const { data, recoveredFromError } = deserializeSave(encoded);
  assert.equal(recoveredFromError, false);
  assert.equal(data.economy.honey, 1450);
  assert.equal(data.economy.pollen, 85);
  assert.equal(data.hive.unlockedSlots, 30);
  assert.deepEqual(data.progression.discoveredBeeTypes, ['basic', 'rad']);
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

test('v1 -> v2 migration preserves progression, derives discoveredBeeTypes, and resets compressed positions', () => {
  const migrated = migrateSaveData({
    schemaVersion: 1,
    savedAt: 1700001234567,
    economy: {
      honey: 12500,
      totalHoneyEarned: 25000,
      pollen: 140,
      pollenByColor: { white: 70, red: 40, blue: 30 },
      tickets: 15,
    },
    player: {
      position: { x: 10, y: 0, z: -12 },
      spawnPosition: { x: 0, y: 0, z: 0 },
      health: 95,
      maxHealth: 100,
    },
    equipment: {
      collectorId: 'rake',
      backpackId: 'jar',
      backpackCapacity: 750,
      bootsId: 'hiking_boots',
      beltId: 'belt_pocket',
      maskId: 'beekeeper_mask',
      leftGuardId: 'blue_guard',
      rightGuardId: 'red_guard',
      sprinklerId: 'basic_sprinkler',
      gliderId: 'parachute',
    },
    hive: {
      claimedHiveIndex: 2,
      unlockedSlots: 28,
      bees: [
        {
          instanceId: 'b1',
          beeTypeId: 'basic',
          slotIndex: 0,
          level: 3,
          bond: 120,
          energy: 20,
          gifted: false,
          mutationId: null,
        },
        {
          instanceId: 'b2',
          beeTypeId: 'bumble',
          slotIndex: 1,
          level: 2,
          bond: 50,
          energy: 35,
          gifted: true,
          mutationId: null,
        },
        {
          instanceId: 'b3',
          beeTypeId: 'basic',
          slotIndex: 2,
          level: 1,
          bond: 10,
          energy: 20,
          gifted: false,
          mutationId: null,
        },
      ],
    },
    inventory: {
      eggs: { basic_egg: 2 },
      items: { strawberry: 18 },
      stickers: ['simple_sun'],
      beequips: [],
      planters: { paper: 1 },
    },
    progression: {
      unlockedFieldIds: ['sunflower', 'dandelion', 'spider'],
      completedQuestIds: ['black_bear_1'],
      badges: { dandelion: 'bronze' },
      amulets: {},
    },
    settings: {
      muted: true,
      cameraDistance: 10,
    },
  });

  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.economy.honey, 12500);
  assert.equal(migrated.economy.pollen, 140);
  assert.equal(migrated.economy.tickets, 15);
  assert.equal(migrated.equipment.collectorId, 'rake');
  assert.equal(migrated.equipment.backpackCapacity, 750);
  assert.equal(migrated.equipment.leftGuardId, 'blue_guard');
  assert.equal(migrated.hive.claimedHiveIndex, 2);
  assert.equal(migrated.hive.unlockedSlots, 28);
  assert.equal(migrated.hive.bees.length, 3);
  assert.equal(migrated.inventory.eggs.basic_egg, 2);
  assert.equal(migrated.inventory.items.strawberry, 18);
  assert.deepEqual(migrated.progression.unlockedFieldIds, ['sunflower', 'dandelion', 'spider']);
  assert.deepEqual(migrated.progression.completedQuestIds, ['black_bear_1']);
  assert.deepEqual(migrated.progression.discoveredBeeTypes, ['basic', 'bumble']);
  assert.equal(migrated.settings.muted, true);
  // Compressed v1 coordinates and camera distance reset cleanly to 1:1 stud defaults
  assert.deepEqual(migrated.player.position, GAME_CONFIG.worldScale.defaultSpawn);
  assert.deepEqual(migrated.player.spawnPosition, GAME_CONFIG.worldScale.defaultSpawn);
  assert.equal(migrated.settings.cameraDistance, GAME_CONFIG.camera.defaultDistance);
});

test('v2 save preserves valid 1:1 stud player coordinates and rescues positions inside Six-Hive Row', () => {
  const validV2 = migrateSaveData({
    schemaVersion: 2,
    player: {
      position: { x: 68, y: 0, z: -107 },
      spawnPosition: { x: 0, y: 0, z: -20 },
      health: 100,
      maxHealth: 100,
    },
    settings: { muted: false, cameraDistance: 44 },
  });
  assert.deepEqual(validV2.player.position, { x: 68, y: 0, z: -107 });
  assert.equal(validV2.settings.cameraDistance, 44);

  const stuckInHive = migrateSaveData({
    schemaVersion: 2,
    player: {
      position: { x: 0, y: 2, z: 10 },
      spawnPosition: { x: 0, y: 0, z: -20 },
      health: 100,
      maxHealth: 100,
    },
  });
  assert.deepEqual(stuckInHive.player.position, GAME_CONFIG.worldScale.defaultSpawn);
});
