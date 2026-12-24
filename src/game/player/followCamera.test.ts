import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOLLOW_CAMERA_CONFIG,
  createFollowCameraState,
  raySegmentIntersectsAabb,
  resolveCameraCollisionDistance,
  stepFollowCamera,
} from './FollowCamera';
import { HIVE_PAD_Z, HIVE_ROW_Z } from '../world/worldTerrain';

test('raySegmentIntersectsAabb detects hits and misses accurately', () => {
  const box = {
    id: 'test_wall',
    minX: -5,
    maxX: 5,
    minZ: 10,
    maxZ: 12,
    minY: 0,
    maxY: 8,
    blocksCamera: true,
  };

  const hit = raySegmentIntersectsAabb(0, 2, 0, 0, 0, 20, box);
  assert.ok(hit !== null && Math.abs(hit - 0.5) < 1e-6);

  const miss = raySegmentIntersectsAabb(0, 2, 0, 0, 0, -20, box);
  assert.equal(miss, null);
});

test('follow camera pulls in smoothly before clipping into Six-Hive Row monolith wall', () => {
  const safeDist = resolveCameraCollisionDistance(
    { x: 0, y: 2.0, z: HIVE_PAD_Z },
    0,
    0.22,
    14.0,
  );
  assert.ok(
    safeDist < 4.0,
    `expected camera to pull in before Hive wall at z=${HIVE_ROW_Z}, got safeDist=${safeDist}`,
  );
});

test('follow camera pulls in against sheer mountain cliff when backed up against 5-Bee wall', () => {
  const safeDist = resolveCameraCollisionDistance(
    { x: 0, y: 1.8, z: -36.5 },
    Math.PI, // camera arm points -Z directly into the 4.5-unit tall 5-Bee cliff wall (z = -38.0)
    0.16,
    14.0,
  );
  assert.ok(
    safeDist < 8.0,
    `expected camera to pull in before 5-Bee mountain cliff, got safeDist=${safeDist}`,
  );
});

test('stepFollowCamera smoothly tracks moving player without snapping or overshooting', () => {
  const cam = createFollowCameraState(0, 0, 0, FOLLOW_CAMERA_CONFIG.defaultDistance);
  const startZ = cam.targetZ;
  stepFollowCamera(cam, 0, 0, -8, 0.05);
  assert.ok(cam.targetZ < startZ && cam.targetZ > -8);

  for (let i = 0; i < 60; i++) {
    stepFollowCamera(cam, 0, 0, -8, 1 / 60);
  }
  assert.ok(Math.abs(cam.targetZ + 8) < 0.05);
});

test('follow camera respects locked progression gate barrier and passes through once unlocked while permanent pillars stay solid', () => {
  // Player stands just north of 5-Bee Gate (x=15.8, y=4.5, z=-39.2) looking North (camera arm extends +Z through gate)
  const lockedDist = resolveCameraCollisionDistance(
    { x: 15.8, y: 6.3, z: -41.5 },
    0, // camera arm extends +Z toward z=-39.2
    0.16,
    12.0,
    undefined,
    4, // locked (< 5 bees)
  );
  const unlockedDist = resolveCameraCollisionDistance(
    { x: 15.8, y: 6.3, z: -41.5 },
    0,
    0.16,
    12.0,
    undefined,
    5, // unlocked (5 bees)
  );
  assert.ok(
    lockedDist < 4.0,
    `expected camera to pull in before locked 5-Bee Gate barrier, got ${lockedDist}`,
  );
  assert.ok(
    unlockedDist > lockedDist + 3.0,
    `expected camera arm to extend through unlocked 5-Bee Gate (locked=${lockedDist}, unlocked=${unlockedDist})`,
  );

  // Permanent Gate 5 left pillar (x=12.5, z=-39.2) must still block camera even at 50 bees
  const pillarDist = resolveCameraCollisionDistance(
    { x: 12.5, y: 6.3, z: -41.5 },
    0,
    0.16,
    12.0,
    undefined,
    50,
  );
  assert.ok(
    pillarDist < 4.0,
    `expected permanent gate pillar to still pull in camera at 50 bees, got ${pillarDist}`,
  );

  // Gate 30 red flanking wall (X[-4.5..17.5], Z[-97.7..-95.9], Y[18.5..28.0]) must pull in camera
  const gate30FlankDist = resolveCameraCollisionDistance(
    { x: 10.0, y: 20.5, z: -93.0 },
    Math.PI, // camera arm points -Z into Gate 30 red wall at z=-95.9
    0.15,
    12.0,
    undefined,
    50,
  );
  assert.ok(
    gate30FlankDist < 4.0,
    `expected Gate 30 red flank wall to pull in camera, got ${gate30FlankDist}`,
  );
});
