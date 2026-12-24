import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD_REFERENCE } from '../../data/worldReferenceLoader.ts';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog.ts';
import {
  SUB_PLACE_DEFS,
  checkSubPlaceAccess,
  getGumdropCount,
  getSubPlaceByEntryLandmark,
  getSubPlaceDef,
  hasGooHotshotBadge,
} from './worldSubPlaces.ts';
import {
  ALL_OVERWORLD_FIELDS,
  CANONICAL_LANDMARKS,
  INTERACTIVE_LANDMARKS,
  WORLD_AABB_COLLIDERS,
  WORLD_TIERS,
  sampleFloorHeightAt,
} from './worldTerrain.ts';
import { findLockedZoneViolation } from './progressionGateAccess.ts';
import { createInitialPlayerState, stepSubPlacePhysics } from '../player/playerPhysics.ts';

const MAX_CANONICAL_BEES = 35;

test('all 63 canonical landmarks are registered 1:1 with exact coordinates and provenance', () => {
  assert.equal(WORLD_REFERENCE.landmarks.length, 63);
  assert.equal(CANONICAL_LANDMARKS.length, 63);
  const byId = new Map(CANONICAL_LANDMARKS.map((lm) => [lm.id, lm]));
  for (const ref of WORLD_REFERENCE.landmarks) {
    const rec = byId.get(ref.id);
    assert.ok(rec, `missing canonical landmark ${ref.id}`);
    assert.equal(rec.x, ref.coordinates_threejs.x, `${ref.id}.x`);
    assert.equal(rec.y, ref.coordinates_threejs.y, `${ref.id}.y`);
    assert.equal(rec.z, ref.coordinates_threejs.z, `${ref.id}.z`);
    assert.equal(rec.coordinateStatus, ref.coordinate_status, `${ref.id}.coordinate_status`);
    assert.equal(rec.confidenceLevel, ref.confidence_level, `${ref.id}.confidence_level`);
    assert.equal(rec.requiredBees, ref.required_bees, `${ref.id}.required_bees`);
    if (ref.coordinate_status === 'estimated' || ref.confidence_level !== 'high') {
      assert.equal(rec.isPlaceholderVolume, true, `${ref.id} must be an honest placeholder`);
    }
  }
});

test('every canonical landmark is reachable via an interactive landmark entry', () => {
  const covered = new Set<string>();
  for (const lm of INTERACTIVE_LANDMARKS) {
    covered.add(lm.id);
    if (lm.referenceId) covered.add(lm.referenceId);
  }
  const missing = WORLD_REFERENCE.landmarks.filter((ref) => !covered.has(ref.id)).map((r) => r.id);
  assert.deepEqual(missing, []);
  const ids = INTERACTIVE_LANDMARKS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'interactive landmark ids must be unique');
});

test('zero >35-bee fanon content across tiers, fields, landmarks, gates, and zones', () => {
  const all: Array<[string, number]> = [
    ...WORLD_TIERS.map((t) => [`tier:${t.id}`, t.requiredBees] as [string, number]),
    ...ALL_OVERWORLD_FIELDS.map((f) => [`field:${f.id}`, f.requiredBees] as [string, number]),
    ...CANONICAL_LANDMARKS.map((l) => [`landmark:${l.id}`, l.requiredBees] as [string, number]),
    ...PROGRESSION_GATE_CATALOG.map((g) => [`gate:${g.id}`, g.requiredBees] as [string, number]),
    ...WORLD_REFERENCE.zones.map((z) => [`zone:${z.id}`, z.required_bees] as [string, number]),
    ...SUB_PLACE_DEFS.map((s) => [`sub:${s.id}`, s.requiredBees] as [string, number]),
    ...INTERACTIVE_LANDMARKS.filter((l) => l.requiredBees !== undefined).map(
      (l) => [`interactive:${l.id}`, l.requiredBees as number] as [string, number],
    ),
  ];
  const over = all.filter(([, bees]) => bees > MAX_CANONICAL_BEES);
  assert.deepEqual(over, []);
});

test('sub-place access predicates enforce bee, Goo Hotshot badge, and gumdrop boundaries', () => {
  assert.equal(SUB_PLACE_DEFS.length, 3);

  assert.equal(checkSubPlaceAccess('hive_hub_sub', 19, {}, {}).allowed, false);
  assert.equal(checkSubPlaceAccess('hive_hub_sub', 20, {}, {}).allowed, true);

  assert.equal(checkSubPlaceAccess('retro_swarm_sub', 9, {}, {}).allowed, false);
  assert.equal(checkSubPlaceAccess('retro_swarm_sub', 10, {}, {}).allowed, true);

  const badge = { goo_hotshot: 'earned' };
  const gum = { gumdrops: 1 };
  assert.equal(checkSubPlaceAccess('gummy_lair_sub', 19, badge, gum).allowed, false);
  assert.equal(checkSubPlaceAccess('gummy_lair_sub', 20, badge, gum).allowed, true);
  const noBadge = checkSubPlaceAccess('gummy_lair_sub', 30, {}, gum);
  assert.equal(noBadge.allowed, false);
  assert.match(noBadge.reason ?? '', /Goo Hotshot/);
  const noGum = checkSubPlaceAccess('gummy_lair_sub', 30, badge, { gumdrops: 0 });
  assert.equal(noGum.allowed, false);
  assert.match(noGum.reason ?? '', /Gumdrop/);

  // Fail-closed on invalid bee counts.
  assert.equal(checkSubPlaceAccess('hive_hub_sub', Number.NaN, {}, {}).allowed, false);
  assert.equal(checkSubPlaceAccess('hive_hub_sub', -5, {}, {}).allowed, false);

  assert.equal(hasGooHotshotBadge({ goo: 'bronze' }), false);
  assert.equal(hasGooHotshotBadge({ goo: 'Hotshot' }), true);
  assert.equal(hasGooHotshotBadge({ goo_hotshot: 'locked' }), false);
  assert.equal(getGumdropCount({ gumdrop: 2.7, other: 9 }), 2);
});

test('sub-place entry landmarks resolve to canonical WORLD_REFERENCE entries', () => {
  for (const def of SUB_PLACE_DEFS) {
    assert.ok(
      WORLD_REFERENCE.landmarks.some((l) => l.id === def.entryLandmarkId),
      `${def.id} entry landmark ${def.entryLandmarkId} must be canonical`,
    );
    assert.equal(getSubPlaceByEntryLandmark(def.entryLandmarkId)?.id, def.id);
    assert.equal(getSubPlaceDef(def.id), def);
    assert.equal(def.isPlaceholderGeometry, true);
  }
});

test('sub-place return warps land flush on walkable overworld terrain outside colliders and locked zones', () => {
  for (const def of SUB_PLACE_DEFS) {
    const a = def.returnAnchor;
    const floor = sampleFloorHeightAt(a.x, a.y + 1, a.z);
    assert.ok(Math.abs(floor - a.y) < 1.5, `${def.id} return anchor y=${a.y} vs floor ${floor}`);
    assert.equal(findLockedZoneViolation(a.x, floor, a.z, 35), null, `${def.id} anchor inside locked zone`);
    const inside = WORLD_AABB_COLLIDERS.find(
      (c) =>
        a.x > c.minX && a.x < c.maxX && a.z > c.minZ && a.z < c.maxZ &&
        floor + 1 > (c.minY ?? -Infinity) && floor < c.maxY,
    );
    assert.equal(inside, undefined, `${def.id} anchor is inside collider ${inside?.id}`);
    // Return portal must sit inside the room and away from the spawn so players don't instantly bounce out.
    assert.ok(Math.abs(def.roomReturnPortal.z) < def.roomHalfExtent);
    const spawnGap = Math.hypot(
      def.roomSpawn.x - def.roomReturnPortal.x,
      def.roomSpawn.z - def.roomReturnPortal.z,
    );
    assert.ok(spawnGap > def.roomReturnRadius, `${def.id} spawn overlaps return portal`);
  }
});

test('stepSubPlacePhysics keeps the player flat at Y=0 and clamped inside the isolated room', () => {
  for (const def of SUB_PLACE_DEFS) {
    const state = createInitialPlayerState(0, 0, 0);
    state.x = def.roomSpawn.x;
    state.y = 0;
    state.z = def.roomSpawn.z;
    state.grounded = true;
    for (let i = 0; i < 600; i++) {
      stepSubPlacePhysics(
        state,
        { forward: 1, right: 1, cameraYaw: 0, jumpPressed: i % 90 === 0, jumpHeld: false, respawnPressed: false },
        1 / 60,
        def.roomHalfExtent,
      );
      assert.ok(Number.isFinite(state.x) && Number.isFinite(state.y) && Number.isFinite(state.z));
      assert.ok(Math.abs(state.x) <= def.roomHalfExtent, `${def.id} x escaped: ${state.x}`);
      assert.ok(Math.abs(state.z) <= def.roomHalfExtent, `${def.id} z escaped: ${state.z}`);
      assert.ok(state.y >= 0, `${def.id} fell through floor`);
    }
    // Settle and verify it returns to the flat floor.
    for (let i = 0; i < 240; i++) {
      stepSubPlacePhysics(
        state,
        { forward: 0, right: 0, cameraYaw: 0, jumpPressed: false, jumpHeld: false, respawnPressed: false },
        1 / 60,
        def.roomHalfExtent,
      );
    }
    assert.equal(state.y, 0);
    assert.equal(state.grounded, true);
  }
});

test('Stage 5 AABB colliders never overlap the 18 overworld flower fields at field elevation', () => {
  const overlaps: string[] = [];
  for (const c of WORLD_AABB_COLLIDERS) {
    for (const f of ALL_OVERWORLD_FIELDS) {
      const xOverlap = c.minX < f.maxX && c.maxX > f.minX;
      const zOverlap = c.minZ < f.maxZ && c.maxZ > f.minZ;
      if (!xOverlap || !zOverlap) continue;
      const cMinY = c.minY ?? -Infinity;
      const yOverlap = cMinY < f.elevation + 4 && c.maxY > f.elevation + 0.25;
      if (yOverlap) overlaps.push(`${c.id} x ${f.id}`);
    }
  }
  assert.deepEqual(overlaps, []);
});
