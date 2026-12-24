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
  ALL_FIELD_PROP_EXCLUSIONS,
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

test('all 5 Starter Meadow fields populate densely within calibrated bounds and clear of colliders/props', () => {
  const system = new FlowerFieldSystem();
  const fields = system.getFields();
  assert.equal(fields.length, 5);

  const total = system.getTotalStats();
  // Documented total across 5 Starter fields is 3,529; excluding leaderboard_frame & prop stems keeps >3,400 live tiles.
  assert.ok(total.totalTiles >= 3400 && total.totalTiles <= 3529, `Unexpected tile count: ${total.totalTiles}`);
  assert.ok(total.totalExcludedByObstacles > 0, 'Expected collider/prop clearance to exclude overlapping tiles');

  // Specifically verify Dandelion Field excluded tiles overlapping leaderboard_frame
  const dandelionStats = system.getFieldStats('dandelion');
  assert.ok(dandelionStats && dandelionStats.excludedByObstacleCount > 0);

  for (const cat of STARTER_MEADOW_FIELD_CATALOG) {
    const field = system.getField(cat.id);
    if (!field) {
      assert.fail(`Missing populated field '${cat.id}'`);
    }
    const halfW = field.tileWidthWu * 0.5;
    const halfD = field.tileDepthWu * 0.5;
    const props = STARTER_PROP_EXCLUSIONS[cat.id] ?? [];

    for (let i = 0; i < field.count; i++) {
      const cx: number = field.worldX[i];
      const cz: number = field.worldZ[i];
      // Strictly inside calibrated field plot boundaries
      assert.ok(cx - halfW >= cat.geometry.minX - 1e-4, `${cat.id}[${i}] exceeds minX`);
      assert.ok(cx + halfW <= cat.geometry.maxX + 1e-4, `${cat.id}[${i}] exceeds maxX`);
      assert.ok(cz - halfD >= cat.geometry.minZ - 1e-4, `${cat.id}[${i}] exceeds minZ`);
      assert.ok(cz + halfD <= cat.geometry.maxZ + 1e-4, `${cat.id}[${i}] exceeds maxZ`);

      // Clear of blocking WORLD_AABB_COLLIDERS at field elevation
      for (const c of WORLD_AABB_COLLIDERS) {
        const minY = c.minY ?? 0;
        if (minY > field.elevation + 1.5 || c.maxY < field.elevation - 0.1) continue;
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

test('Sunflower Field matches verified 70% White / 15% Red / 15% Blue distribution and deterministic seeding', () => {
  const sysA = new FlowerFieldSystem();
  const sysB = new FlowerFieldSystem();
  const sfA = sysA.getField('sunflower')!;
  const sfB = sysB.getField('sunflower')!;
  assert.equal(sfA.count, sfB.count);
  assert.deepEqual(Array.from(sfA.colorIndex), Array.from(sfB.colorIndex));
  assert.deepEqual(Array.from(sfA.sizeIndex), Array.from(sfB.sizeIndex));

  let white = 0;
  let red = 0;
  let blue = 0;
  for (let i = 0; i < sfA.count; i++) {
    if (sfA.colorIndex[i] === 0) white++;
    else if (sfA.colorIndex[i] === 1) red++;
    else blue++;
  }
  const wPct = white / sfA.count;
  const rPct = red / sfA.count;
  const bPct = blue / sfA.count;
  assert.ok(Math.abs(wPct - 0.7) < 0.05, `Sunflower white ratio ${wPct} drifted from 0.70`);
  assert.ok(Math.abs(rPct - 0.15) < 0.05, `Sunflower red ratio ${rPct} drifted from 0.15`);
  assert.ok(Math.abs(bPct - 0.15) < 0.05, `Sunflower blue ratio ${bPct} drifted from 0.15`);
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

test('area harvest targets only tiles within radius and respects field elevation', () => {
  const system = new FlowerFieldSystem({ regrowthDelaySeconds: 1.0 });

  // Center of Dandelion Field (X[-1.0, 23.2], Z[-16.8, -4.8], Y=0)
  const hit = system.harvestArea(10.0, -10.8, 2.0, 100, 0.0);
  assert.equal(hit.fieldId, 'dandelion');
  assert.ok(hit.tilesAffected >= 15, `Expected dense tiles inside r=2.0, got ${hit.tilesAffected}`);
  assert.equal(hit.depletedCount, hit.tilesAffected);
  assert.equal(
    Math.round(hit.totalPollen),
    Math.round(hit.pollenByColor.white + hit.pollenByColor.red + hit.pollenByColor.blue),
  );

  // Wrong elevation above Clover Field (+3.5) should NOT harvest Clover from Y=0
  const wrongElev = system.harvestArea(42.0, -16.0, 2.0, 50, 0.0);
  assert.equal(wrongElev.tilesAffected, 0);

  // Correct elevation (+3.5) DOES harvest Clover Field
  const cloverHit = system.harvestArea(42.0, -16.0, 2.0, 50, 3.5);
  assert.equal(cloverHit.fieldId, 'clover');
  assert.ok(cloverHit.tilesAffected >= 15);

  // Full timed regrowth restores both fields completely
  system.step(60.0);
  assert.equal(system.getTotalStats().totalDepletedOrRegenerating, 0);
});

test('all 5 Starter Meadow fields support isolated interactive depletion and full timed regrowth', () => {
  const system = new FlowerFieldSystem({ regrowthDelaySeconds: 1.0 });

  for (const cat of STARTER_MEADOW_FIELD_CATALOG) {
    const cx = (cat.geometry.minX + cat.geometry.maxX) * 0.5;
    const cz = (cat.geometry.minZ + cat.geometry.maxZ) * 0.5;

    const hit = system.harvestArea(cx, cz, 2.2, 45, cat.geometry.elevationWu);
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


test('all 18 continuous overworld fields populate with tile corners inside bounds and clear of colliders and props', () => {
  const system = new FlowerFieldSystem({
    fields: OVERWORLD_FIELD_CATALOG,
  });
  assert.equal(system.getFields().length, 18);
  for (const catalogField of OVERWORLD_FIELD_CATALOG) {
    const field = system.getField(catalogField.id);
    if (!field) {
      assert.fail(`missing live field ${catalogField.id}`);
    }
    assert.ok(field.count > 0, `${catalogField.id} should contain live flower tiles`);
    const halfW = field.tileWidthWu * 0.5;
    const halfD = field.tileDepthWu * 0.5;
    const props = ALL_FIELD_PROP_EXCLUSIONS[catalogField.id] ?? [];

    for (let i = 0; i < field.count; i++) {
      const cx: number = field.worldX[i];
      const cz: number = field.worldZ[i];
      // All 4 corners strictly inside calibrated bounds
      assert.ok(cx - halfW >= field.minX - 1e-4, `${field.fieldId}[${i}] crosses minX`);
      assert.ok(cx + halfW <= field.maxX + 1e-4, `${field.fieldId}[${i}] crosses maxX`);
      assert.ok(cz - halfD >= field.minZ - 1e-4, `${field.fieldId}[${i}] crosses minZ`);
      assert.ok(cz + halfD <= field.maxZ + 1e-4, `${field.fieldId}[${i}] crosses maxZ`);

      // Clear of blocking WORLD_AABB_COLLIDERS (including Ant walls and buildings)
      for (const c of WORLD_AABB_COLLIDERS) {
        const minY = c.minY ?? 0;
        if (minY > field.elevation + 1.5 || c.maxY < field.elevation - 0.1) continue;
        const overlaps: boolean =
          cx - halfW < c.maxX &&
          cx + halfW > c.minX &&
          cz - halfD < c.maxZ &&
          cz + halfD > c.minZ;
        assert.equal(overlaps, false, `${field.fieldId}[${i}] overlaps collider '${c.id}'`);
      }

      // Clear of authored field props
      for (const ex of props) {
        const closestX = Math.max(cx - halfW, Math.min(ex.x, cx + halfW));
        const closestZ = Math.max(cz - halfD, Math.min(ex.z, cz + halfD));
        const distSq = (closestX - ex.x) ** 2 + (closestZ - ex.z) ** 2;
        assert.ok(
          distSq >= ex.radius * ex.radius - 1e-4,
          `${field.fieldId}[${i}] overlaps prop at (${ex.x}, ${ex.z})`,
        );
      }
    }
  }
});

test('Stump Field flower tile corners stay inside its circular plot boundary', () => {
  const system = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });
  const field = system.getField('stump')!;
  const catalog = OVERWORLD_FIELD_CATALOG.find((item) => item.id === 'stump')!;
  const radius = catalog.geometry.radiusWu!;
  const cx = (field.minX + field.maxX) * 0.5;
  const cz = (field.minZ + field.maxZ) * 0.5;
  const halfW = field.tileWidthWu * 0.5;
  const halfD = field.tileDepthWu * 0.5;
  for (let i = 0; i < field.count; i++) {
    const farthestCorner = Math.hypot(
      Math.abs(field.worldX[i] - cx) + halfW,
      Math.abs(field.worldZ[i] - cz) + halfD,
    );
    assert.ok(farthestCorner <= radius + 1e-5, `Stump tile ${i} crosses circular boundary`);
  }
});

test('upper and Ant fields use non-white color distributions and tier-appropriate size weights', () => {
  const system = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });

  const countColors = (fieldId: string) => {
    const f = system.getField(fieldId)!;
    let white = 0;
    let red = 0;
    let blue = 0;
    for (let i = 0; i < f.count; i++) {
      if (f.colorIndex[i] === 0) white++;
      else if (f.colorIndex[i] === 1) red++;
      else blue++;
    }
    return { total: f.count, white, red, blue };
  };

  // Spider Field is white-only per GAME_MECHANICS_DATABASE.md#L79
  const spider = countColors('spider');
  assert.equal(spider.white, spider.total);

  // Red-primary upper fields must contain predominantly red flowers (not 100% white)
  for (const id of ['strawberry', 'rose', 'pepper']) {
    const c = countColors(id);
    assert.ok(c.red / c.total >= 0.6, `${id} should be predominantly red (red=${c.red}/${c.total})`);
  }

  // Blue-primary upper fields must contain predominantly blue flowers (not 100% white)
  for (const id of ['bamboo', 'stump', 'pine_tree']) {
    const c = countColors(id);
    assert.ok(c.blue / c.total >= 0.6, `${id} should be predominantly blue (blue=${c.blue}/${c.total})`);
  }

  // Mixed / red-blue / white-accented fields must contain non-white flowers
  for (const id of ['pineapple', 'cactus', 'pumpkin', 'coconut', 'ant']) {
    const c = countColors(id);
    assert.ok(
      c.red + c.blue > 0 && c.red > 0 && c.blue > 0,
      `${id} should contain both red and blue flowers (w=${c.white}, r=${c.red}, b=${c.blue})`,
    );
  }

  // Mountain Top: verified 50/50 Red/Blue + 100% Triple flowers (sizeIndex === 2)
  const mt = system.getField('mountain_top')!;
  const mtColors = countColors('mountain_top');
  assert.equal(mtColors.white, 0, 'Mountain Top must have zero white flowers');
  assert.ok(Math.abs(mtColors.red / mtColors.total - 0.5) < 0.08);
  for (let i = 0; i < mt.count; i++) {
    assert.equal(mt.sizeIndex[i], 2, 'Mountain Top must populate 100% Triple flowers');
  }

  // Endgame 35-Bee fields (Coconut & Pepper) must not use Starter Dandelion single-heavy weights
  for (const id of ['coconut', 'pepper']) {
    const f = system.getField(id)!;
    let singleCount = 0;
    let highTierCount = 0;
    for (let i = 0; i < f.count; i++) {
      if (f.sizeIndex[i] === 0) singleCount++;
      if (f.sizeIndex[i] >= 2) highTierCount++;
    }
    assert.equal(singleCount, 0, `${id} should not generate Starter single-tier tiles`);
    assert.ok(highTierCount / f.count >= 0.75, `${id} should skew heavily to Triple/Large/Star`);
  }
});

test('Ant Field keeps playable interior intact around X=22 and X=42 while staying clear of actual walls', () => {
  const system = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });
  const ant = system.getField('ant')!;

  // Verify interior coordinates previously punched out by misaligned circles (X=22, X=42, Z=56..63) now hold live flowers
  const hasWestInterior = system.harvestArea(22.0, 58.0, 1.0, 1, 1.0).tilesAffected > 0;
  const hasEastInterior = system.harvestArea(42.0, 58.0, 1.0, 1, 1.0).tilesAffected > 0;
  assert.equal(hasWestInterior, true, 'Ant Field playable interior near X=22 must not be cut out');
  assert.equal(hasEastInterior, true, 'Ant Field playable interior near X=42 must not be cut out');

  // Verify Ant Field walls (X=20.0, X=43.8, Z=67.2) have no overlapping tiles
  const halfW = ant.tileWidthWu * 0.5;
  const halfD = ant.tileDepthWu * 0.5;
  for (let i = 0; i < ant.count; i++) {
    assert.ok(ant.worldX[i] - halfW >= 20.45, `Ant tile ${i} clips into West wall`);
    assert.ok(ant.worldX[i] + halfW <= 43.35, `Ant tile ${i} clips into East wall`);
    assert.ok(ant.worldZ[i] + halfD <= 66.75, `Ant tile ${i} clips into South wall`);
  }
});

test('all 18 continuous overworld fields support deterministic depletion and regrowth', () => {
  const a = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG, regrowthDelaySeconds: 1 });
  const b = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG, regrowthDelaySeconds: 1 });
  for (const cat of OVERWORLD_FIELD_CATALOG) {
    const fieldA = a.getField(cat.id)!;
    const fieldB = b.getField(cat.id)!;
    assert.deepEqual(Array.from(fieldA.worldX), Array.from(fieldB.worldX));
    assert.deepEqual(Array.from(fieldA.colorIndex), Array.from(fieldB.colorIndex));
    assert.deepEqual(Array.from(fieldA.sizeIndex), Array.from(fieldB.sizeIndex));
    const harvested = a.harvestTile(cat.id, 0, 100000);
    assert.ok(harvested, `${cat.id} tile should be harvestable`);
    assert.ok(harvested.depleted, `${cat.id} tile should deplete`);
    const fullRegrowthSeconds =
      1 + fieldA.maxPollen[0] / fieldA.regrowthRate[0] + 0.01;
    a.step(fullRegrowthSeconds);
    assert.equal(fieldA.currentPollen[0], fieldA.maxPollen[0], `${cat.id} tile should fully regrow`);
  }
});
