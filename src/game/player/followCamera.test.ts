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
    { x: 0, y: 4.2, z: HIVE_PAD_Z },
    0,
    0.22,
    FOLLOW_CAMERA_CONFIG.defaultDistance,
  );
  assert.ok(
    safeDist < 10.0,
    `expected camera to pull in before Hive wall at z=${HIVE_ROW_Z}, got safeDist=${safeDist}`,
  );
});

test('follow camera pulls in against sheer 16-stud mountain cliff when backed up against canonical 5-Bee wall', () => {
  const safeDist = resolveCameraCollisionDistance(
    { x: 60, y: 4.2, z: -270.0 },
    Math.PI, // camera arm points -Z directly into the 16-stud tall 5-Bee cliff wall (z = -274.0)
    0.16,
    FOLLOW_CAMERA_CONFIG.defaultDistance,
  );
  assert.ok(
    safeDist < 12.0,
    `expected camera to pull in before 5-Bee mountain cliff, got safeDist=${safeDist}`,
  );
});

test("follow camera stays inside King Beetle's Lair and Shadow Bear chamber without snapping above roof", () => {
  const lairCam = createFollowCameraState(300, -1, -165, FOLLOW_CAMERA_CONFIG.defaultDistance);
  stepFollowCamera(lairCam, 300, -1, -165, 1);
  assert.ok(
    lairCam.positionY >= -1 && lairCam.positionY < 22,
    `expected camera inside King Beetle's Lair [-1..22], got y=${lairCam.positionY}`,
  );

  const shadowCam = createFollowCameraState(89.6, 200, -849.9, FOLLOW_CAMERA_CONFIG.defaultDistance);
  stepFollowCamera(shadowCam, 89.6, 200, -849.9, 1);
  assert.ok(
    shadowCam.positionY >= 200 && shadowCam.positionY < 224,
    `expected camera under Onett's Lid [200..224], got y=${shadowCam.positionY}`,
  );
});

test('stepFollowCamera smoothly tracks moving player without snapping or overshooting', () => {
  const cam = createFollowCameraState(0, 0, -20, FOLLOW_CAMERA_CONFIG.defaultDistance);
  const startZ = cam.targetZ;
  stepFollowCamera(cam, 0, 0, -40, 0.05);
  assert.ok(cam.targetZ < startZ && cam.targetZ > -40);

  for (let i = 0; i < 60; i++) {
    stepFollowCamera(cam, 0, 0, -40, 1 / 60);
  }
  assert.ok(Math.abs(cam.targetZ + 40) < 0.05);
});
