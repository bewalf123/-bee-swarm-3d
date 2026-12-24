import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOWER_COLOR_DEFS,
  FLOWER_COLORS,
  FLOWER_SIMULATION_CONFIG,
  FLOWER_SIZE_DEFS,
  FLOWER_SIZES,
  MATCHING_COLOR_POLLEN_BONUS,
} from '../../data/flowerTypes.ts';
import { OVERWORLD_FIELD_CATALOG, STARTER_MEADOW_FIELD_CATALOG } from '../../data/fieldCatalog.ts';
import { WORLD_AABB_COLLIDERS } from './worldTerrain.ts';
import {
  FlowerFieldSystem,
  STARTER_PROP_EXCLUSIONS,
  getTileVisualSinkOffset,
} from './FlowerFieldSystem.ts';

test('centralized flower types match documented 3 colors, 5 sizes, and pollen values', () => {
  assert.deepEqual(FLOWER_COLORS, ['white', 'red', 'blue']);
  assert.deepEqual(FLOWER_SIZES, ['single', 'double', 'triple', 'large', 'star']);
  assert.equal(MATCHING_COLOR_POLLEN_BONUS, 0.5);

  assert.equal(FLOWER_COLOR_DEFS.white.petalHex, '#ffffff');
  assert.equal(FLOWER_COLOR_DEFS.red.petalHex, '#e53935');
  assert.equal(FLOWER_COLOR_DEFS.blue.petalHex, '#2979ff');

  assert.equal(FLOWER_SIZE_DEFS.single.pollenMultiplier, 1);
  assert.equal(FLOWER_SIZE_DEFS.single.basePollen, 30);
  assert.equal(FLOWER_SIZE_DEFS.double.pollenMultiplier, 2);
  assert.equal(FLOWER_SIZE_DEFS.double.basePollen, 45);
  assert.equal(FLOWER_SIZE_DEFS.triple.pollenMultiplier, 3);
  assert.equal(FLOWER_SIZE_DEFS.triple.basePollen, 60);
  assert.equal(FLOWER_SIZE_DEFS.large.pollenMultiplier, 4);
  assert.equal(FLOWER_SIZE_DEFS.large.basePollen, 75);
  assert.equal(FLOWER_SIZE_DEFS.star.pollenMultiplier, 5);
  assert.equal(FLOWER_SIZE_DEFS.star.basePollen, 90);

  // Larger tiers regrow faster per GAME_MECHANICS_DATABASE.md#L68
  assert.ok(FLOWER_SIZE_DEFS.double.regrowthPollenPerSecond > FLOWER_SIZE_DEFS.single.regrowthPollenPerSecond);
  assert.ok(FLOWER_SIZE_DEFS.triple.regrowthPollenPerSecond > FLOWER_SIZE_DEFS.double.regrowthPollenPerSecond);
  assert.ok(FLOWER_SIZE_DEFS.large.regrowthPollenPerSecond > FLOWER_SIZE_DEFS.triple.regrowthPollenPerSecond);
  assert.ok(FLOWER_SIZE_DEFS.star.regrowthPollenPerSecond > FLOWER_SIZE_DEFS.large.regrowthPollenPerSecond);
});

test('all 5 Starter Meadow fields populate with exact 4x4 stud tiles clear of colliders/props', () => {
  const system = new FlowerFieldSystem();
  const fields = system.getFields();
  assert.equal(fields.length, 5);

  const total = system.getTotalStats();
  // Canonical total across 5 Starter fields is 3,529; excluding giant prop stems keeps 3,449 (>3,400) live tiles.
  assert.ok(total.totalTiles >= 3400 && total.totalTiles <= 3529, `Unexpected tile count: ${total.totalTiles}`);
  assert.ok(total.totalExcludedByObstacles > 0, 'Expected prop clearance to exclude overlapping tiles');

  // Verify Dandelion Field excluded tiles overlapping its giant dandelion stems
  const dandelionStats = system.getFieldStats('dandelion');
  assert.ok(dandelionStats && dandelionStats.excludedByObstacleCount > 0);

  for (const cat of STARTER_MEADOW_FIELD_CATALOG) {
    const field = system.getField(cat.id);
    if (!field) {
      assert.fail(`Missing populated field '${cat.id}'`);
    }
    assert.equal(field.tileWidthWu, 4.0, `${cat.id} tileWidthWu must be 4.0 studs`);
    assert.equal(field.tileDepthWu, 4.0, `${cat.id} tileDepthWu must be 4.0 studs`);
    const halfW = field.tileWidthWu * 0.5;
    const halfD = field.tileDepthWu * 0.5;
    const props = STARTER_PROP_EXCLUSIONS[cat.id] ?? [];

    for (let i = 0; i < field.count; i++) {
      const cx: number = field.worldX[i];
      const cz: number = field.worldZ[i];
      // Strictly inside canonical field plot boundaries
      assert.ok(cx - halfW >= cat.geometry.minX - 1e-4, `${cat.id}[${i}] exceeds minX`);
      assert.ok(cx + halfW <= cat.geometry.maxX + 1e-4, `${cat.id}[${i}] exceeds maxX`);
      assert.ok(cz - halfD >= cat.geometry.minZ - 1e-4, `${cat.id}[${i}] exceeds minZ`);
      assert.ok(cz + halfD <= cat.geometry.maxZ + 1e-4, `${cat.id}[${i}] exceeds maxZ`);

      // Clear of blocking WORLD_AABB_COLLIDERS rising above field elevation
      for (const c of WORLD_AABB_COLLIDERS) {
        const minY = c.minY ?? 0;
        if (minY > field.elevation + 1.5 || c.maxY <= field.elevation + 0.25) continue;
        const overlaps: boolean =
          cx - halfW < c.maxX &&
          cx + halfW > c.minX &&
          cz - halfD < c.maxZ &&
          cz + halfD > c.minZ;
        assert.equal(overlaps, false, `${cat.id}[${i}] overlaps collider '${c.id}'`);
      }

      // Clear of blocking prop stems/stalks
      for (const ex of props) {
        const closestX = Math.max(cx - halfW, Math.min(ex.x, cx + halfW));
        const closestZ = Math.max(cz - halfD, Math.min(ex.z, cz + halfD));
        const distSq = (closestX - ex.x) ** 2 + (closestZ - ex.z) ** 2;
        assert.ok(distSq >= ex.radius * ex.radius - 1e-4, `${cat.id}[${i}] overlaps prop at (${ex.x},${ex.z})`);
      }
    }
  }
});

test('all 18 overworld fields match canonical color ratios, 4x4 stud tile scale, and verified size distributions', () => {
  const sysA = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });
  const sysB = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });

  for (const cat of OVERWORLD_FIELD_CATALOG) {
    const fA = sysA.getField(cat.id)!;
    const fB = sysB.getField(cat.id)!;
    assert.equal(fA.count, fB.count);
    assert.deepEqual(Array.from(fA.colorIndex), Array.from(fB.colorIndex));
    assert.deepEqual(Array.from(fA.sizeIndex), Array.from(fB.sizeIndex));

    // Exact 4.0 x 4.0 stud tile dimensions across all 18 fields
    assert.equal(fA.tileWidthWu, 4.0, `${cat.id} tileWidthWu must be 4.0`);
    assert.equal(fA.tileDepthWu, 4.0, `${cat.id} tileDepthWu must be 4.0`);

    // Verify canonical color ratios within Monte Carlo sampling tolerance (0% shares must be strictly 0)
    const ratios = cat.colorDistribution.documentedRatios!;
    let white = 0;
    let red = 0;
    let blue = 0;
    for (let i = 0; i < fA.count; i++) {
      if (fA.colorIndex[i] === 0) white++;
      else if (fA.colorIndex[i] === 1) red++;
      else blue++;
    }
    const wPct = white / fA.count;
    const rPct = red / fA.count;
    const bPct = blue / fA.count;
    if (ratios.white === 0) assert.equal(white, 0, `${cat.id} must have 0% white flowers`);
    else assert.ok(Math.abs(wPct - ratios.white) < 0.06, `${cat.id} white ${wPct.toFixed(3)} vs ${ratios.white}`);
    if (ratios.red === 0) assert.equal(red, 0, `${cat.id} must have 0% red flowers`);
    else assert.ok(Math.abs(rPct - ratios.red) < 0.06, `${cat.id} red ${rPct.toFixed(3)} vs ${ratios.red}`);
    if (ratios.blue === 0) assert.equal(blue, 0, `${cat.id} must have 0% blue flowers`);
    else assert.ok(Math.abs(bPct - ratios.blue) < 0.06, `${cat.id} blue ${bPct.toFixed(3)} vs ${ratios.blue}`);
  }

  // Mountain Top Field is strictly 0% white (50R/50B) and 100% Lvl 3 (triple, sizeIndex === 2)
  const mt = sysA.getField('mountain_top')!;
  for (let i = 0; i < mt.count; i++) {
    assert.notEqual(mt.colorIndex[i], 0, 'Mountain Top must never spawn white flowers');
    assert.equal(mt.sizeIndex[i], 2, 'Mountain Top must spawn 100% triple flowers');
  }

  // Verified Starter size splits (single/double only; no triple/large/star)
  for (const id of ['sunflower', 'dandelion', 'mushroom', 'blue_flower'] as const) {
    const cat = OVERWORLD_FIELD_CATALOG.find((c) => c.id === id)!;
    const f = sysA.getField(id)!;
    let singleCount = 0;
    for (let i = 0; i < f.count; i++) {
      assert.ok(f.sizeIndex[i] === 0 || f.sizeIndex[i] === 1, `${id} should only spawn small/medium flowers`);
      if (f.sizeIndex[i] === 0) singleCount++;
    }
    const expectedSingle = cat.sizeDistribution.verifiedWeights!.single;
    assert.ok(
      Math.abs(singleCount / f.count - expectedSingle) < 0.05,
      `${id} single ratio ${(singleCount / f.count).toFixed(3)} drifted from ${expectedSingle}`,
    );
  }
});

test('deterministic tile depletion, visible sink offset, delay, and smooth regrowth cycle', () => {
  const system = new FlowerFieldSystem({ regrowthDelaySeconds: 1.5 });
  const field = system.getField('dandelion')!;
  const idx = 10;
  const maxPollen = field.maxPollen[idx];

  // Initially full -> zero visual sink
  assert.equal(system.getTileFillRatio('dandelion', idx), 1);
  assert.equal(getTileVisualSinkOffset(1), 0);

  // Partial harvest reduces pollen and sinks tile proportionally
  const partial = system.harvestTile('dandelion', idx, maxPollen * 0.5)!;
  assert.ok(partial);
  assert.equal(partial.depleted, false);
  assert.ok(Math.abs(partial.fillRatio - 0.5) < 1e-5);
  assert.ok(
    Math.abs(getTileVisualSinkOffset(partial.fillRatio) - FLOWER_SIMULATION_CONFIG.maxTileSinkWu * 0.5) < 1e-5,
  );

  // Depleting completely clamps at 0 and reaches full sink offset
  const depleted = system.harvestTile('dandelion', idx, maxPollen * 2)!;
  assert.equal(depleted.depleted, true);
  assert.equal(depleted.remainingPollen, 0);
  assert.equal(depleted.fillRatio, 0);
  assert.equal(getTileVisualSinkOffset(depleted.fillRatio), FLOWER_SIMULATION_CONFIG.maxTileSinkWu);

  // Re-harvesting already-depleted tile yields 0 pollen
  const emptyRetry = system.harvestTile('dandelion', idx, 10)!;
  assert.equal(emptyRetry.harvestedPollen, 0);
  assert.equal(emptyRetry.depleted, true);

  // During regrowDelaySeconds (1.5s), tile remains depleted
  system.step(1.0);
  assert.equal(system.getTileFillRatio('dandelion', idx), 0);
  system.step(0.5);
  assert.equal(system.getTileFillRatio('dandelion', idx), 0);

  // After delay passes, tile smoothly regrows upward without overshooting 1.0
  system.step(2.0);
  const midRatio = system.getTileFillRatio('dandelion', idx);
  assert.ok(midRatio > 0 && midRatio < 1, `Expected smooth partial regrowth, got ${midRatio}`);
  assert.ok(
    getTileVisualSinkOffset(midRatio) > 0 &&
      getTileVisualSinkOffset(midRatio) < FLOWER_SIMULATION_CONFIG.maxTileSinkWu,
  );

  // Completing regrowth clamps cleanly to 1.0 and clears activeRegenCount
  system.step(30.0);
  assert.equal(system.getTileFillRatio('dandelion', idx), 1);
  assert.equal(getTileVisualSinkOffset(1), 0);
  assert.equal(field.activeRegenCount, 0);

  // Non-positive or NaN dt is safely ignored
  system.step(0);
  system.step(-5);
  system.step(Number.NaN);
  assert.equal(system.getTileFillRatio('dandelion', idx), 1);
});

test('area harvest targets only 4x4 stud tiles within radius and respects multi-floor elevation', () => {
  const system = new FlowerFieldSystem({ regrowthDelaySeconds: 1.0 });

  // Center of canonical Dandelion Field (68, 0, -107)
  const hit = system.harvestArea(68.0, -107.0, 9.0, 100, 0.0);
  assert.equal(hit.fieldId, 'dandelion');
  assert.ok(hit.tilesAffected >= 12, `Expected >= 12 4x4 tiles inside r=9.0, got ${hit.tilesAffected}`);
  assert.equal(hit.depletedCount, hit.tilesAffected);
  assert.equal(
    Math.round(hit.totalPollen),
    Math.round(hit.pollenByColor.white + hit.pollenByColor.red + hit.pollenByColor.blue),
  );

  // Standing inside King Beetle's Lair (Y=-1) beneath Clover Field (+30) must NOT harvest Clover
  const wrongElev = system.harvestArea(272.0, -143.0, 9.0, 50, -1.0);
  assert.equal(wrongElev.tilesAffected, 0);

  // Correct elevation (+30) DOES harvest canonical Clover Field (272, 30, -143)
  const cloverHit = system.harvestArea(272.0, -143.0, 9.0, 50, 30.0);
  assert.equal(cloverHit.fieldId, 'clover');
  assert.ok(cloverHit.tilesAffected >= 12);

  // Full timed regrowth restores both fields completely
  system.step(60.0);
  assert.equal(system.getTotalStats().totalDepletedOrRegenerating, 0);
});

test('all 5 Starter Meadow fields support isolated interactive depletion and full timed regrowth', () => {
  const system = new FlowerFieldSystem({ regrowthDelaySeconds: 1.0 });

  for (const cat of STARTER_MEADOW_FIELD_CATALOG) {
    const cx = (cat.geometry.minX + cat.geometry.maxX) * 0.5;
    const cz = (cat.geometry.minZ + cat.geometry.maxZ) * 0.5;

    const hit = system.harvestArea(cx, cz, 9.0, 45, cat.geometry.elevationWu);
    assert.equal(hit.fieldId, cat.id, `Expected harvest hit on '${cat.id}'`);
    assert.ok(hit.tilesAffected >= 10, `Expected >= 10 tiles affected in '${cat.id}', got ${hit.tilesAffected}`);
    assert.ok(hit.totalPollen > 0, `Expected positive pollen harvested in '${cat.id}'`);

    const statsAfterHit = system.getFieldStats(cat.id);
    assert.ok(statsAfterHit);
    assert.equal(
      statsAfterHit.depletedCount + statsAfterHit.regeneratingCount,
      hit.tilesAffected,
    );
    assert.ok(statsAfterHit.depletedCount > 0, `Expected depleted tiles in '${cat.id}'`);

    // Other 4 Starter fields remain untouched
    for (const other of STARTER_MEADOW_FIELD_CATALOG) {
      if (other.id === cat.id) continue;
      const otherStats = system.getFieldStats(other.id);
      assert.ok(otherStats);
      assert.equal(
        otherStats.depletedCount + otherStats.regeneratingCount,
        0,
        `Harvesting '${cat.id}' leaked into '${other.id}'`,
      );
    }

    // Regrow completely before testing next Starter field
    system.step(60.0);
    const statsAfterRegrow = system.getFieldStats(cat.id);
    assert.ok(statsAfterRegrow);
    assert.equal(statsAfterRegrow.regeneratingCount, 0);
    assert.equal(statsAfterRegrow.depletedCount, 0);
    assert.equal(statsAfterRegrow.averageFillRatio, 1);
  }
});

test('all 18 continuous overworld fields populate cleanly and Cactus-Pumpkin maintains exact 5.0-stud gap', () => {
  const system = new FlowerFieldSystem({
    fields: OVERWORLD_FIELD_CATALOG,
  });
  assert.equal(system.getFields().length, 18);
  for (const catalogField of OVERWORLD_FIELD_CATALOG) {
    const field = system.getField(catalogField.id);
    assert.ok(field, `missing live field ${catalogField.id}`);
    assert.ok(field.count > 0, `${catalogField.id} should contain live flower tiles`);
    for (let i = 0; i < field.count; i++) {
      const x = field.worldX[i];
      const z = field.worldZ[i];
      assert.ok(x >= field.minX && x <= field.maxX, `${field.fieldId} tile outside X bounds`);
      assert.ok(z >= field.minZ && z <= field.maxZ, `${field.fieldId} tile outside Z bounds`);
    }
  }

  // Canonical 5.0-stud wooden divider gap between Cactus Field (minZ=-475) and Pumpkin Patch (maxZ=-480)
  const cactus = system.getField('cactus')!;
  const pumpkin = system.getField('pumpkin')!;
  assert.equal(cactus.minZ - pumpkin.maxZ, 5.0);
});

test('Stump Field spawns exact 563 oval flower tiles decoupled from its 108x108 rectangular FlowerZone', () => {
  const system = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });
  const field = system.getField('stump')!;
  const catalog = OVERWORLD_FIELD_CATALOG.find((item) => item.id === 'stump')!;
  assert.equal(catalog.geometry.shape, 'rect');
  assert.equal(catalog.geometry.flowerMaskShape, 'oval');
  assert.equal(field.count, 563, `Expected exact 563 oval tiles in Stump Field, got ${field.count}`);
  assert.equal(field.tileWidthWu, 4.0);
  assert.equal(field.tileDepthWu, 4.0);

  const rx = catalog.geometry.flowerMaskRadiusX!;
  const rz = catalog.geometry.flowerMaskRadiusZ!;
  const cx = (field.minX + field.maxX) * 0.5;
  const cz = (field.minZ + field.maxZ) * 0.5;
  const halfW = field.tileWidthWu * 0.5;
  const halfD = field.tileDepthWu * 0.5;

  for (let i = 0; i < field.count; i++) {
    const tx = field.worldX[i];
    const tz = field.worldZ[i];
    // Strictly inside oval spawn mask
    const nx = (tx - cx) / rx;
    const nz = (tz - cz) / rz;
    assert.ok(nx * nx + nz * nz <= 1.0 + 1e-6, `Stump tile ${i} escapes oval spawn mask`);
    // Strictly inside rectangular FlowerZone
    assert.ok(tx - halfW >= field.minX - 1e-5 && tx + halfW <= field.maxX + 1e-5);
    assert.ok(tz - halfD >= field.minZ - 1e-5 && tz + halfD <= field.maxZ + 1e-5);
  }
});

test('upper and Ant fields support deterministic depletion and regrowth', () => {
  const a = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG, regrowthDelaySeconds: 1 });
  const b = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG, regrowthDelaySeconds: 1 });
  for (const id of ['spider', 'pineapple', 'mountain_top', 'coconut', 'pepper', 'ant']) {
    const fieldA = a.getField(id)!;
    const fieldB = b.getField(id)!;
    assert.deepEqual(Array.from(fieldA.worldX), Array.from(fieldB.worldX));
    assert.deepEqual(Array.from(fieldA.colorIndex), Array.from(fieldB.colorIndex));
    const harvested = a.harvestTile(id, 0, 100000);
    assert.ok(harvested, `${id} tile should be harvestable`);
    assert.ok(harvested.depleted, `${id} tile should deplete`);
    const fullRegrowthSeconds =
      1 + fieldA.maxPollen[0] / fieldA.regrowthRate[0] + 0.01;
    a.step(fullRegrowthSeconds);
    assert.equal(fieldA.currentPollen[0], fieldA.maxPollen[0]);
  }
});
