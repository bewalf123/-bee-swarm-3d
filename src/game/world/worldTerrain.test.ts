import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_OVERWORLD_FIELDS,
  HIVE_PAD_Z,
  HIVE_SLAB_X_COORDS,
  HIVE_SLOT_IDS,
  INTERACTIVE_LANDMARKS,
  PORTAL_INSTANCED_FIELDS,
  STARTER_FIELD_PLOTS,
  WORLD_OVERHANGS,
  WORLD_PLAYABLE_BOUNDS,
  WORLD_RAMPS,
  WORLD_TIERS,
  clampToPlayableBounds,
  findNearestInteractiveLandmark,
  getZoneNameAt,
  isInsideFieldPlot,
  isInsideFlowerSpawnMask,
  sampleCeilingHeightAt,
  sampleFloorHeightAt,
  sampleFoothillHeight,
  sampleGroundHeight,
} from './worldTerrain';

test('origin (0,0,0) anchors the Six-Hive Row and starter spawn (0,0,-20) sits in Starter Zone', () => {
  assert.equal(HIVE_PAD_Z, 0);
  assert.equal(sampleGroundHeight(0, 0), 0);
  assert.equal(getZoneNameAt(0, HIVE_PAD_Z), 'Six-Hive Row');
  assert.equal(sampleGroundHeight(0, -20), 0);
  assert.equal(getZoneNameAt(0, -20), 'Starter Zone');
});

test('all 8 canonical asymmetric mountain zones match WORLD_REFERENCE elevations and directions', () => {
  // Starter Zone: Basin (0), Mushroom (+1), Clover (+30), Brown Bear (+42)
  assert.equal(sampleGroundHeight(68, -107), 0);
  assert.equal(sampleGroundHeight(4, -216), 1);
  assert.equal(sampleGroundHeight(272, -143), 30);
  assert.equal(sampleGroundHeight(380, -96), 42);

  // 5-Bee Terrace ascending North (-Z): Spider/Strawberry/Bamboo (+16), Panda (+31)
  assert.equal(sampleGroundHeight(40.8, -337.3), 16);
  assert.equal(sampleGroundHeight(-71.3, -335.2), 16);
  assert.equal(sampleGroundHeight(191, -357), 16);
  assert.equal(sampleGroundHeight(204.3, -281.9), 31);

  // 10-Bee East Plateau: Pineapple (+64), Dapper (+76), Stump (+96), Science Bear (+99) over Blue HQ (0)
  assert.equal(sampleGroundHeight(360, -533), 64);
  assert.equal(sampleGroundHeight(435, -445), 76);
  assert.equal(sampleGroundHeight(523, -507), 96);
  assert.equal(sampleGroundHeight(365, -312), 99);
  assert.equal(sampleGroundHeight(390, -234), 0);

  // 15-Bee Dual-Tier West: Rose/Red HQ lower shelf (+16), Robo (+24); Cactus/Pumpkin/Pine upper (+64), Blue Cannon (+69), Polar (+115)
  assert.equal(sampleGroundHeight(-224, -208), 16);
  assert.equal(sampleGroundHeight(-236, -116), 16);
  assert.equal(sampleGroundHeight(-265, -154), 24);
  assert.equal(sampleGroundHeight(-96, -439), 64);
  assert.equal(sampleGroundHeight(-96, -514), 64);
  assert.equal(sampleGroundHeight(-232, -517), 64);
  assert.equal(sampleGroundHeight(-189, -310), 69);
  assert.equal(sampleGroundHeight(-8, -409), 115);

  // 20-Bee East Wing branching East (+X) immediately right of Noob Shop
  assert.equal(sampleGroundHeight(230, -25), 2);
  assert.equal(sampleGroundHeight(323, -22), 4);

  // 25-Bee East-Offset Summit: Mountain Top (X=+174, Z=-513, Y=+172), Ticket Shop (+180)
  assert.equal(sampleGroundHeight(174, -513), 172);
  assert.equal(sampleGroundHeight(85.2, -554.2), 180);

  // 30-Bee Northern Ascent: Bear Gate (+176) -> Nectar Pot (+188) -> Shadow Bear (+200) -> Onett's Lid (+230)
  assert.equal(sampleGroundHeight(140, -595), 176);
  assert.equal(sampleGroundHeight(125, -640), 188);
  assert.equal(sampleGroundHeight(89.6, -849.9), 230);
  assert.equal(getZoneNameAt(89.6, -849.9, 230), '30-Bee Zone');

  // 35-Bee South/Southwest Cliff Terrace behind Hive Row (+Z, -X)
  assert.equal(sampleGroundHeight(-145, 65), 68);
  assert.equal(sampleGroundHeight(-157, 127), 68);
  assert.equal(sampleGroundHeight(-80.68, 154.57), 61.71);
  assert.equal(sampleGroundHeight(-245, 155), 76);
  assert.equal(sampleGroundHeight(-388, 185), 120);
  assert.equal(sampleGroundHeight(-465, 185), 128);
});

test('all 4 true-3D multi-floor overhangs return distinct floor, ceiling, and roof elevations', () => {
  assert.equal(WORLD_OVERHANGS.length, 4);

  // 1. King Beetle's Lair (-1) directly beneath Clover Field (+30)
  assert.equal(sampleFloorHeightAt(316, -1, -192), -1);
  assert.equal(sampleCeilingHeightAt(316, -1, -192), 22);
  assert.equal(sampleFloorHeightAt(316, 30, -192), 30);
  assert.equal(getZoneNameAt(316, -192, -1), "King Beetle's Lair");

  // 2. Star Hall (+24) directly atop Noob Shop (+0.6)
  assert.equal(sampleFloorHeightAt(184, 0.6, -38), 0.6);
  assert.equal(sampleCeilingHeightAt(184, 0.6, -38), 20);
  assert.equal(sampleFloorHeightAt(184, 24, -38), 24);

  // 3. White Tunnel descending from instant_conv_10 (380, 64, -394) to Tunnel Bear (605.3, 1.7, -377.7)
  assert.equal(sampleFloorHeightAt(380, 64, -394), 64);
  assert.equal(sampleCeilingHeightAt(380, 64, -394), null);
  const midTunnelY = sampleFloorHeightAt(446, 45, -386);
  assert.ok(midTunnelY > 40 && midTunnelY < 50, `expected sloped mid-tunnel floor, got ${midTunnelY}`);
  assert.equal(sampleFloorHeightAt(446, 64, -386), 64);
  assert.equal(sampleCeilingHeightAt(446, midTunnelY, -386), 60);
  assert.equal(sampleFloorHeightAt(605.3, 1.7, -377.7), 1.7);
  assert.ok(Math.abs((sampleCeilingHeightAt(605.3, 1.7, -377.7) ?? 0) - 21.7) < 1e-6);

  // 4. Shadow Bear (+200) directly beneath Onett's Giant Honeycomb Lid (+230)
  assert.equal(sampleFloorHeightAt(89.6, 200, -849.9), 200);
  assert.equal(sampleCeilingHeightAt(89.6, 200, -849.9), 224);
  assert.equal(sampleFloorHeightAt(89.6, 230, -849.9), 230);
});

test('all 23 documented fields remain accounted for and all 18 overworld fields sit flush on terraces', () => {
  const regular = ALL_OVERWORLD_FIELDS.filter((f) => f.fieldCategory === 'regular');
  const challenge = ALL_OVERWORLD_FIELDS.filter((f) => f.fieldCategory === 'challenge');
  assert.equal(STARTER_FIELD_PLOTS.length, 5);
  assert.equal(regular.length, 17);
  assert.equal(challenge.length, 1);
  assert.equal(challenge[0].id, 'ant');
  assert.equal(PORTAL_INSTANCED_FIELDS.length, 5);
  assert.equal(regular.length + challenge.length + PORTAL_INSTANCED_FIELDS.length, 23);

  // Every canonical overworld field footprint sits 100% flush on its Stage 2 elevation terrace
  for (const plot of ALL_OVERWORLD_FIELDS) {
    const cx = (plot.minX + plot.maxX) * 0.5;
    const cz = (plot.minZ + plot.maxZ) * 0.5;
    const samples: [number, number][] = [
      [cx, cz],
      [plot.minX + 1, plot.minZ + 1],
      [plot.maxX - 1, plot.minZ + 1],
      [plot.minX + 1, plot.maxZ - 1],
      [plot.maxX - 1, plot.maxZ - 1],
    ];
    for (const [sx, sz] of samples) {
      assert.equal(
        sampleFloorHeightAt(sx, plot.elevation, sz),
        plot.elevation,
        `Field '${plot.id}' corner (${sx}, ${sz}) not flush at Y=${plot.elevation}`,
      );
    }
  }

  // Exact 5.0-stud wooden divider gap between Cactus Field and Pumpkin Patch
  const cactus = ALL_OVERWORLD_FIELDS.find((f) => f.id === 'cactus')!;
  const pumpkin = ALL_OVERWORLD_FIELDS.find((f) => f.id === 'pumpkin')!;
  assert.equal(cactus.minZ - pumpkin.maxZ, 5.0);

  // Stump Field decouples its rectangular FlowerZone trigger from its oval flower spawn mask
  const stump = ALL_OVERWORLD_FIELDS.find((f) => f.id === 'stump')!;
  assert.equal(stump.shape, 'rect');
  assert.equal(stump.flowerMaskShape, 'oval');
  // Center is inside both rect trigger and oval spawn mask
  assert.equal(isInsideFieldPlot(stump, 523, -507), true);
  assert.equal(isInsideFlowerSpawnMask(stump, 523, -507), true);
  // Rectangular NW corner is inside rectangular FlowerZone trigger, but OUTSIDE oval spawn mask
  assert.equal(isInsideFieldPlot(stump, 473, -557), true);
  assert.equal(getZoneNameAt(473, -557, 96), 'Stump Field');
  assert.equal(isInsideFlowerSpawnMask(stump, 473, -557), false);
});

test('all 7 progression gates exist in INTERACTIVE_LANDMARKS', () => {
  const gates = INTERACTIVE_LANDMARKS.filter((l) => l.kind === 'bee_gate');
  assert.equal(gates.length, 7);
  assert.deepEqual(
    gates.map((g) => g.requiredBees),
    [5, 10, 15, 20, 25, 30, 35],
  );
});

test('all canonical zone plateaus return their expected elevations', () => {
  for (const tier of WORLD_TIERS) {
    const midX = (tier.minX + tier.maxX) * 0.5;
    const midZ = (tier.minZ + tier.maxZ) * 0.5;
    assert.ok(
      sampleGroundHeight(midX, midZ) >= tier.elevation,
      `tier ${tier.id} height below expected ${tier.elevation}`,
    );
  }
});

test('every canonical multi-axis ramp rises monotonically from startY to endY without clipping', () => {
  for (const ramp of WORLD_RAMPS) {
    const isX = ramp.axis === 'x';
    const sx = isX ? (ramp.startX ?? ramp.centerX) : ramp.centerX;
    const ex = isX ? (ramp.endX ?? ramp.centerX) : ramp.centerX;
    const sz = isX ? (ramp.centerZ ?? (ramp.startZ + ramp.endZ) * 0.5) : ramp.startZ;
    const ez = isX ? sz : ramp.endZ;

    let prevY = -Infinity;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = sx + (ex - sx) * t;
      const z = sz + (ez - sz) * t;
      const y = sampleFloorHeightAt(x, Math.max(ramp.startY, prevY), z);
      assert.ok(
        y >= prevY - 1e-6,
        `ramp ${ramp.id} dropped height at step ${i}: ${y} < ${prevY}`,
      );
      prevY = y;
    }
    assert.ok(
      Math.abs(sampleFloorHeightAt(sx, ramp.startY, sz) - ramp.startY) < 0.25,
      `ramp ${ramp.id} startY mismatch: got ${sampleFloorHeightAt(sx, ramp.startY, sz)}, expected ${ramp.startY}`,
    );
    assert.ok(
      Math.abs(sampleFloorHeightAt(ex, ramp.endY, ez) - ramp.endY) < 0.25,
      `ramp ${ramp.id} endY mismatch: got ${sampleFloorHeightAt(ex, ramp.endY, ez)}, expected ${ramp.endY}`,
    );
  }
});

test('outer perimeter cliffs rise smoothly outside 1:1 stud canonical basin', () => {
  assert.equal(sampleFoothillHeight(0, 0), 0);
  assert.equal(sampleFoothillHeight(68, -107), 0);
  assert.ok(sampleFoothillHeight(710, 10) > 10, 'east perimeter cliff should rise');
  assert.ok(sampleFoothillHeight(-590, 10) > 10, 'west perimeter cliff should rise');
  assert.ok(sampleFoothillHeight(0, 330) > 10, 'south perimeter cliff should rise');
  assert.ok(sampleFoothillHeight(0, -970) > 10, 'north perimeter cliff should rise');
});

test('interactive landmark proximity detects directional Hive Slots and Upper Zone landmarks', () => {
  const hivePads = INTERACTIVE_LANDMARKS.filter((l) => l.kind === 'hive_pad');
  assert.deepEqual(
    hivePads.map((h) => h.id),
    [...HIVE_SLOT_IDS],
  );

  const hive3 = findNearestInteractiveLandmark(HIVE_SLAB_X_COORDS[2], 0, HIVE_PAD_Z);
  assert.equal(hive3?.kind, 'hive_pad');
  assert.equal(hive3?.id, 'hive_slot_3_center_west');
  assert.equal(hive3?.hiveSlotId, 'hive_slot_3_center_west');
  assert.equal(hive3?.hiveIndex, 2);

  // Open center spawn (0, 0, -20) should not trigger an accidental interaction
  assert.equal(findNearestInteractiveLandmark(0, 0, -20), null);
});

test('clampToPlayableBounds keeps coordinates inside the 1:1 stud canonical overworld footprint', () => {
  const clamped = clampToPlayableBounds(900, -1200);
  assert.equal(clamped.x, WORLD_PLAYABLE_BOUNDS.maxX);
  assert.equal(clamped.z, WORLD_PLAYABLE_BOUNDS.minZ);
});
