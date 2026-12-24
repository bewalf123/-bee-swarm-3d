/**
 * Deterministic Individual Flower Tile Simulation & Narrow Harvest Interface (Tasks 2.2 & 2.3).
 *
 * Pure TypeScript (zero Three.js dependency) so unit tests run deterministically in Node
 * with injectable `dt` ticks and zero wall-clock flakiness.
 *
 * Memory & performance design:
 * - Compact typed arrays per field (`Float32Array` & `Uint8Array`) with per-tile dirty flags.
 * - Zero heap allocations inside `step(dt)` so dense multi-thousand-tile fields update in <0.1ms.
 * - Every tile is strictly bounded inside its calibrated field plot and excluded if it
 *   overlaps any `WORLD_AABB_COLLIDERS` or registered prop exclusion footprints.
 */

import {
  STARTER_MEADOW_FIELD_CATALOG,
  type FlowerColorRatios,
  type OverworldFieldCatalogEntry,
} from '../../data/fieldCatalog';
import {
  FLOWER_COLORS,
  FLOWER_SIMULATION_CONFIG,
  FLOWER_SIZE_DEFS,
  FLOWER_SIZES,
  type FlowerColor,
  type FlowerSize,
} from '../../data/flowerTypes';
import { CANONICAL_FLOWER_TILE_SIZE_STUDS } from '../../data/worldReferenceLoader';
import { WORLD_AABB_COLLIDERS, type AabbCollider } from './worldTerrain';

export interface CircularExclusionZone {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly minY?: number;
  readonly maxY?: number;
}

/**
 * Prop footprints (giant dandelion/sunflower/blue-flower/clover stems and mushroom stalks)
 * at canonical 1:1 Roblox stud coordinates inside each Starter field plot.
 * Shared directly with `WorldEnvironment.ts` so visual props and tile exclusions stay 1-to-1.
 */
export const STARTER_PROP_EXCLUSIONS: Readonly<Record<string, readonly CircularExclusionZone[]>> = {
  // Dandelion Field: X[-4..140], Z[-143..-71], Y=0
  dandelion: [
    { x: 118.0, z: -86.0, radius: 2.2 },
    { x: 126.0, z: -124.0, radius: 2.0 },
    { x: 14.0, z: -128.0, radius: 1.9 },
    { x: 74.0, z: -132.0, radius: 2.0 },
  ],
  // Sunflower Field: X[-150..-70], Z[-213..-81], Y=0
  sunflower: [
    { x: -138.0, z: -102.0, radius: 2.2 },
    { x: -136.0, z: -188.0, radius: 2.2 },
    { x: -82.0, z: -126.0, radius: 2.0 },
    { x: -84.0, z: -176.0, radius: 2.0 },
  ],
  // Mushroom Field: X[-60..68], Z[-262..-170], Y=1
  mushroom: [
    { x: -38.0, z: -202.0, radius: 4.5 },
    { x: 42.0, z: -236.0, radius: 3.8 },
    { x: 6.0, z: -186.0, radius: 3.2 },
  ],
  // Blue Flower Field: X[168..340], Z[-268..-200], Y=0
  blue_flower: [
    { x: 196.0, z: -252.0, radius: 2.0 },
    { x: 256.0, z: -250.0, radius: 2.2 },
    { x: 314.0, z: -222.0, radius: 2.0 },
  ],
  // Clover Field: X[214..330], Z[-195..-91], Y=30
  clover: [
    { x: 304.0, z: -172.0, radius: 2.4 },
    { x: 238.0, z: -112.0, radius: 2.1 },
  ],
} as const;

/**
 * Upper-zone prop footprints at canonical 1:1 Roblox stud coordinates inside each field plot.
 * Shared directly with `WorldEnvironment.ts` so visual props and tile exclusions stay 1-to-1.
 */
export const UPPER_FIELD_PROP_EXCLUSIONS: Readonly<Record<string, readonly CircularExclusionZone[]>> = {
  // Strawberry Field: X[-115.3..-27.3], Z[-387.2..-283.2], Y=16
  strawberry: [
    { x: -96.0, z: -366.0, radius: 4.2 },
    { x: -48.0, z: -362.0, radius: 4.2 },
  ],
  // Bamboo Field: X[113..269], Z[-393..-321], Y=16
  bamboo: Array.from({ length: 7 }, (_, i) => ({
    x: 132.0 + i * 20.0,
    z: -384.0,
    radius: 2.2,
  })),
  // Pineapple Patch: X[294..426], Z[-579..-487], Y=64
  pineapple: [
    { x: 400.0, z: -556.0, radius: 4.5 },
    { x: 324.0, z: -548.0, radius: 3.8 },
  ],
  // Cactus Field: X[-162..-30], Z[-475..-403], Y=64
  cactus: [
    { x: -138.0, z: -422.0, radius: 2.8 },
    { x: -54.0, z: -454.0, radius: 2.8 },
    { x: -96.0, z: -420.0, radius: 2.8 },
  ],
  // Pumpkin Patch: X[-162..-30], Z[-548..-480], Y=64
  pumpkin: [
    { x: -136.0, z: -528.0, radius: 3.8 },
    { x: -56.0, z: -526.0, radius: 3.8 },
    { x: -96.0, z: -498.0, radius: 3.8 },
  ],
  // Pine Tree Forest: X[-294..-170], Z[-563..-471], Y=64
  pine_tree: [
    { x: -274.0, z: -544.0, radius: 3.5 },
    { x: -190.0, z: -544.0, radius: 3.5 },
    { x: -274.0, z: -490.0, radius: 3.5 },
    { x: -190.0, z: -490.0, radius: 3.5 },
  ],
  // Coconut Field: X[-217..-97], Z[85..169], Y=68
  coconut: [
    { x: -196.0, z: 104.0, radius: 3.4 },
    { x: -118.0, z: 104.0, radius: 3.4 },
  ],
  // Pepper Patch: X[-442..-334], Z[143..227], Y=120
  pepper: [
    { x: -420.0, z: 162.0, radius: 3.4 },
    { x: -356.0, z: 206.0, radius: 3.4 },
    { x: -418.0, z: 204.0, radius: 3.4 },
  ],
} as const;

export const ALL_FIELD_PROP_EXCLUSIONS: Readonly<Record<string, readonly CircularExclusionZone[]>> = {
  ...STARTER_PROP_EXCLUSIONS,
  ...UPPER_FIELD_PROP_EXCLUSIONS,
};

export interface FlowerTileHarvestResult {
  readonly fieldId: string;
  readonly tileIndex: number;
  readonly color: FlowerColor;
  readonly size: FlowerSize;
  readonly harvestedPollen: number;
  readonly remainingPollen: number;
  readonly maxPollen: number;
  readonly fillRatio: number;
  readonly depleted: boolean;
}

export interface FlowerAreaHarvestResult {
  readonly fieldId: string | null;
  readonly tilesAffected: number;
  readonly depletedCount: number;
  readonly totalPollen: number;
  readonly pollenByColor: {
    readonly white: number;
    readonly red: number;
    readonly blue: number;
  };
}

export interface FieldPopulationStats {
  readonly fieldId: string;
  readonly tileCount: number;
  readonly excludedByObstacleCount: number;
  readonly fullCount: number;
  readonly regeneratingCount: number;
  readonly depletedCount: number;
  readonly averageFillRatio: number;
  readonly tileWidthWu: number;
  readonly tileDepthWu: number;
}

export interface TotalFlowerSystemStats {
  readonly fieldCount: number;
  readonly totalTiles: number;
  readonly totalExcludedByObstacles: number;
  readonly totalDepletedOrRegenerating: number;
  readonly totalFullyDepleted: number;
}

export interface FlowerFieldInstanceData {
  readonly fieldId: string;
  readonly elevation: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly tileWidthWu: number;
  readonly tileDepthWu: number;
  readonly count: number;
  readonly excludedByObstacleCount: number;
  readonly worldX: Float32Array;
  readonly worldZ: Float32Array;
  readonly colorIndex: Uint8Array;
  readonly sizeIndex: Uint8Array;
  readonly currentPollen: Float32Array;
  readonly maxPollen: Float32Array;
  readonly regrowthRate: Float32Array;
  readonly regrowDelay: Float32Array;
  /** 1 when matrix needs GPU sync, 0 when clean. */
  readonly dirty: Uint8Array;
  hasDirtyTiles: boolean;
  activeRegenCount: number;
}

/** Deterministic Mulberry32 PRNG for reproducible flower layouts without Math.random(). */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStringSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildStratifiedIndexPool(
  totalSlots: number,
  weights: readonly number[],
  rng: () => number,
): Uint8Array {
  const pool = new Uint8Array(totalSlots);
  if (totalSlots <= 0) return pool;

  const counts = new Int32Array(weights.length);
  const remainders: { index: number; frac: number }[] = [];
  let assigned = 0;

  for (let i = 0; i < weights.length; i++) {
    const w = weights[i];
    if (w <= 0) continue;
    const exact = w * totalSlots;
    const base = Math.floor(exact);
    counts[i] = base;
    assigned += base;
    remainders.push({ index: i, frac: exact - base });
  }

  // Largest-remainder apportionment so sum(counts) === totalSlots and 0-weight buckets stay strictly 0
  remainders.sort((a, b) => b.frac - a.frac);
  let remIdx = 0;
  while (assigned < totalSlots && remainders.length > 0) {
    counts[remainders[remIdx % remainders.length].index]++;
    assigned++;
    remIdx++;
  }

  let cursor = 0;
  for (let i = 0; i < counts.length; i++) {
    const n = counts[i];
    for (let k = 0; k < n; k++) {
      pool[cursor++] = i;
    }
  }

  // Deterministic Fisher-Yates shuffle using Mulberry32 PRNG
  for (let i = totalSlots - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool;
}

function resolveColorRatios(field: OverworldFieldCatalogEntry): FlowerColorRatios {
  if (field.colorDistribution.documentedRatios) {
    return field.colorDistribution.documentedRatios;
  }
  if (field.colorDistribution.visualFallbackRatios) {
    return field.colorDistribution.visualFallbackRatios;
  }
  return { white: 1, red: 0, blue: 0 };
}

function tileOverlapsCollider(
  tileMinX: number,
  tileMaxX: number,
  tileMinZ: number,
  tileMaxZ: number,
  elevation: number,
  colliders: readonly AabbCollider[],
): boolean {
  const pad = 0.08;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const minY = c.minY ?? 0;
    // Ignore colliders entirely above the tile (ceilings) OR ending flush with / below the field floor
    // (such as overhang walls supporting Clover Field from King Beetle's Lair below).
    if (minY > elevation + 1.5 || c.maxY <= elevation + 0.25) continue;
    if (
      tileMinX < c.maxX + pad &&
      tileMaxX > c.minX - pad &&
      tileMinZ < c.maxZ + pad &&
      tileMaxZ > c.minZ - pad
    ) {
      return true;
    }
  }
  return false;
}

function tileOverlapsPropExclusion(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  exclusions: readonly CircularExclusionZone[],
): boolean {
  for (let i = 0; i < exclusions.length; i++) {
    const ex = exclusions[i];
    const closestX = Math.max(cx - halfW, Math.min(ex.x, cx + halfW));
    const closestZ = Math.max(cz - halfD, Math.min(ex.z, cz + halfD));
    const dx = closestX - ex.x;
    const dz = closestZ - ex.z;
    if (dx * dx + dz * dz < ex.radius * ex.radius) {
      return true;
    }
  }
  return false;
}

/**
 * Computes deterministic downward visual sink distance (world units) from normalized pollen ratio.
 * Full tile (1.0) -> 0.0 sink; depleted tile (0.0) -> maxTileSinkWu sink.
 */
export function getTileVisualSinkOffset(fillRatio: number): number {
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const depletion = 1 - clamped;
  return depletion * FLOWER_SIMULATION_CONFIG.maxTileSinkWu;
}

export interface FlowerFieldSystemOptions {
  readonly fields?: readonly OverworldFieldCatalogEntry[];
  readonly colliders?: readonly AabbCollider[];
  readonly propExclusions?: Readonly<Record<string, readonly CircularExclusionZone[]>>;
  readonly regrowthDelaySeconds?: number;
}

export class FlowerFieldSystem {
  private readonly fields: FlowerFieldInstanceData[] = [];
  private readonly fieldsById = new Map<string, FlowerFieldInstanceData>();
  private readonly regrowthDelaySeconds: number;
  private elapsedSeconds = 0;

  constructor(options: FlowerFieldSystemOptions = {}) {
    const targetFields = options.fields ?? STARTER_MEADOW_FIELD_CATALOG;
    const colliders = options.colliders ?? WORLD_AABB_COLLIDERS;
    const propExclusions = options.propExclusions ?? ALL_FIELD_PROP_EXCLUSIONS;
    this.regrowthDelaySeconds =
      options.regrowthDelaySeconds ?? FLOWER_SIMULATION_CONFIG.regrowthDelaySeconds;

    for (const field of targetFields) {
      const built = this.buildFieldData(field, colliders, propExclusions[field.id] ?? []);
      this.fields.push(built);
      this.fieldsById.set(field.id, built);
    }
  }

  private buildFieldData(
    field: OverworldFieldCatalogEntry,
    colliders: readonly AabbCollider[],
    exclusions: readonly CircularExclusionZone[],
  ): FlowerFieldInstanceData {
    const g = field.geometry;
    const tileSizeStuds = field.flowerGrid.tileSizeStuds || CANONICAL_FLOWER_TILE_SIZE_STUDS;
    const cols = field.flowerGrid.cols ?? Math.max(4, Math.round(g.widthWu / tileSizeStuds));
    const rows = field.flowerGrid.rows ?? Math.max(4, Math.round(g.depthWu / tileSizeStuds));
    const tileWidthWu = g.widthWu / cols;
    const tileDepthWu = g.depthWu / rows;
    const halfW = tileWidthWu * 0.5;
    const halfD = tileDepthWu * 0.5;
    const centerX = (g.minX + g.maxX) * 0.5;
    const centerZ = (g.minZ + g.maxZ) * 0.5;

    const ratios = resolveColorRatios(field);
    const sizeWeights =
      field.sizeDistribution.verifiedWeights ?? field.sizeDistribution.tunableDefaultWeights;
    const rng = createSeededRng(hashStringSeed(`honeycomb_valley_field_${field.id}_v1`));

    const totalGridSlots = cols * rows;
    const colorPool = buildStratifiedIndexPool(
      totalGridSlots,
      [ratios.white, ratios.red, ratios.blue],
      rng,
    );
    const sizePool = buildStratifiedIndexPool(
      totalGridSlots,
      [
        sizeWeights.single,
        sizeWeights.double,
        sizeWeights.triple,
        sizeWeights.large,
        sizeWeights.star,
      ],
      rng,
    );

    const xs: number[] = [];
    const zs: number[] = [];
    const colors: number[] = [];
    const sizes: number[] = [];
    let excludedCount = 0;

    for (let r = 0; r < rows; r++) {
      const cz = g.minZ + (r + 0.5) * tileDepthWu;
      const tileMinZ = cz - halfD;
      const tileMaxZ = cz + halfD;

      for (let c = 0; c < cols; c++) {
        const gridSlot = r * cols + c;
        const cx = g.minX + (c + 0.5) * tileWidthWu;
        const tileMinX = cx - halfW;
        const tileMaxX = cx + halfW;

        const outsideRect =
          tileMinX < g.minX - 1e-6 ||
          tileMaxX > g.maxX + 1e-6 ||
          tileMinZ < g.minZ - 1e-6 ||
          tileMaxZ > g.maxZ + 1e-6;
        if (outsideRect) {
          excludedCount++;
          continue;
        }

        // Decoupled oval visual/spawn mask (Stump Field: 563-flower oval inside rectangular FlowerZone)
        if (g.flowerMaskShape === 'oval') {
          const rx = g.flowerMaskRadiusX ?? g.widthWu * 0.5;
          const rz = g.flowerMaskRadiusZ ?? g.depthWu * 0.5;
          const nx = (cx - centerX) / rx;
          const nz = (cz - centerZ) / rz;
          if (nx * nx + nz * nz > 1.0 + 1e-6) {
            continue;
          }
        }

        if (
          tileOverlapsCollider(tileMinX, tileMaxX, tileMinZ, tileMaxZ, g.elevationWu, colliders) ||
          tileOverlapsPropExclusion(cx, cz, halfW, halfD, exclusions)
        ) {
          excludedCount++;
          continue;
        }

        xs.push(cx);
        zs.push(cz);
        colors.push(colorPool[gridSlot]);
        sizes.push(sizePool[gridSlot]);
      }
    }

    const count = xs.length;
    const worldX = new Float32Array(count);
    const worldZ = new Float32Array(count);
    const colorIndex = new Uint8Array(count);
    const sizeIndex = new Uint8Array(count);
    const currentPollen = new Float32Array(count);
    const maxPollen = new Float32Array(count);
    const regrowthRate = new Float32Array(count);
    const regrowDelay = new Float32Array(count);
    const dirty = new Uint8Array(count);

    for (let i = 0; i < count; i++) {
      worldX[i] = xs[i];
      worldZ[i] = zs[i];
      colorIndex[i] = colors[i];
      sizeIndex[i] = sizes[i];
      const sizeDef = FLOWER_SIZE_DEFS[FLOWER_SIZES[sizes[i]]];
      maxPollen[i] = sizeDef.basePollen;
      currentPollen[i] = sizeDef.basePollen;
      regrowthRate[i] = sizeDef.regrowthPollenPerSecond;
      regrowDelay[i] = 0;
      dirty[i] = 1;
    }

    return {
      fieldId: field.id,
      elevation: g.elevationWu,
      minX: g.minX,
      maxX: g.maxX,
      minZ: g.minZ,
      maxZ: g.maxZ,
      tileWidthWu,
      tileDepthWu,
      count,
      excludedByObstacleCount: excludedCount,
      worldX,
      worldZ,
      colorIndex,
      sizeIndex,
      currentPollen,
      maxPollen,
      regrowthRate,
      regrowDelay,
      dirty,
      hasDirtyTiles: count > 0,
      activeRegenCount: 0,
    };
  }

  public getFields(): readonly FlowerFieldInstanceData[] {
    return this.fields;
  }

  public getField(fieldId: string): FlowerFieldInstanceData | undefined {
    return this.fieldsById.get(fieldId);
  }

  public getElapsedSeconds(): number {
    return this.elapsedSeconds;
  }

  public getTileFillRatio(fieldId: string, tileIndex: number): number {
    const field = this.fieldsById.get(fieldId);
    if (!field || tileIndex < 0 || tileIndex >= field.count) return 0;
    const max = field.maxPollen[tileIndex];
    return max > 0 ? field.currentPollen[tileIndex] / max : 0;
  }

  /**
   * Narrow Stage 2 harvest/depletion API for a single tile (for future Stage 3 tools/bees).
   * Does not modify backpack, honey, or economy state.
   */
  public harvestTile(
    fieldId: string,
    tileIndex: number,
    amount: number,
  ): FlowerTileHarvestResult | null {
    const field = this.fieldsById.get(fieldId);
    if (!field || tileIndex < 0 || tileIndex >= field.count) return null;
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const prev = field.currentPollen[tileIndex];
    const max = field.maxPollen[tileIndex];
    const color = FLOWER_COLORS[field.colorIndex[tileIndex]];
    const size = FLOWER_SIZES[field.sizeIndex[tileIndex]];

    if (prev <= 0) {
      field.regrowDelay[tileIndex] = this.regrowthDelaySeconds;
      return {
        fieldId,
        tileIndex,
        color,
        size,
        harvestedPollen: 0,
        remainingPollen: 0,
        maxPollen: max,
        fillRatio: 0,
        depleted: true,
      };
    }

    const wasFull = prev >= max - 1e-6;
    const harvested = Math.min(prev, amount);
    const next = Math.max(0, prev - harvested);
    field.currentPollen[tileIndex] = next;
    field.regrowDelay[tileIndex] = this.regrowthDelaySeconds;
    field.dirty[tileIndex] = 1;
    field.hasDirtyTiles = true;
    if (wasFull && next < max) {
      field.activeRegenCount++;
    }

    return {
      fieldId,
      tileIndex,
      color,
      size,
      harvestedPollen: harvested,
      remainingPollen: next,
      maxPollen: max,
      fillRatio: max > 0 ? next / max : 0,
      depleted: next <= 1e-6,
    };
  }

  /**
   * Narrow Stage 2 spatial harvest/depletion API around `(worldX, worldZ)` within `radius`.
   */
  public harvestArea(
    worldX: number,
    worldZ: number,
    radius: number,
    powerPerTile: number,
    worldY?: number,
  ): FlowerAreaHarvestResult {
    if (
      !Number.isFinite(worldX) ||
      !Number.isFinite(worldZ) ||
      !Number.isFinite(radius) ||
      radius <= 0 ||
      !Number.isFinite(powerPerTile) ||
      powerPerTile <= 0
    ) {
      return {
        fieldId: null,
        tilesAffected: 0,
        depletedCount: 0,
        totalPollen: 0,
        pollenByColor: { white: 0, red: 0, blue: 0 },
      };
    }

    const rSq = radius * radius;
    let matchedFieldId: string | null = null;
    let tilesAffected = 0;
    let depletedCount = 0;
    let white = 0;
    let red = 0;
    let blue = 0;

    for (let f = 0; f < this.fields.length; f++) {
      const field = this.fields[f];
      if (worldY !== undefined && Math.abs(worldY - field.elevation) > 4.5) {
        continue;
      }
      if (
        worldX + radius < field.minX ||
        worldX - radius > field.maxX ||
        worldZ + radius < field.minZ ||
        worldZ - radius > field.maxZ
      ) {
        continue;
      }

      for (let i = 0; i < field.count; i++) {
        const dx = field.worldX[i] - worldX;
        const dz = field.worldZ[i] - worldZ;
        if (dx * dx + dz * dz > rSq) continue;

        const res = this.harvestTile(field.fieldId, i, powerPerTile);
        if (!res) continue;
        matchedFieldId = field.fieldId;
        if (res.harvestedPollen > 0) {
          tilesAffected++;
          if (res.color === 'white') white += res.harvestedPollen;
          else if (res.color === 'red') red += res.harvestedPollen;
          else blue += res.harvestedPollen;
        }
        if (res.depleted) {
          depletedCount++;
        }
      }
    }

    return {
      fieldId: matchedFieldId,
      tilesAffected,
      depletedCount,
      totalPollen: white + red + blue,
      pollenByColor: { white, red, blue },
    };
  }

  /**
   * Deterministically advances regrowth delays and smoothly regenerates depleted tiles.
   * Zero allocations; skips fields with `activeRegenCount === 0` in O(1).
   */
  public step(dtSeconds: number): void {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return;
    this.elapsedSeconds += dtSeconds;

    for (let f = 0; f < this.fields.length; f++) {
      const field = this.fields[f];
      if (field.activeRegenCount === 0) continue;

      let stillRegenerating = 0;
      const curArr = field.currentPollen;
      const maxArr = field.maxPollen;
      const rateArr = field.regrowthRate;
      const delayArr = field.regrowDelay;
      const dirtyArr = field.dirty;

      for (let i = 0; i < field.count; i++) {
        const max = maxArr[i];
        const cur = curArr[i];
        if (cur >= max) continue;

        let remainingDt = dtSeconds;
        const delay = delayArr[i];
        if (delay > 0) {
          if (remainingDt <= delay) {
            delayArr[i] = delay - remainingDt;
            stillRegenerating++;
            continue;
          }
          remainingDt -= delay;
          delayArr[i] = 0;
        }

        const next = Math.min(max, cur + rateArr[i] * remainingDt);
        if (next !== cur) {
          curArr[i] = next;
          dirtyArr[i] = 1;
          field.hasDirtyTiles = true;
        }
        if (next < max) {
          stillRegenerating++;
        }
      }

      field.activeRegenCount = stillRegenerating;
    }
  }

  public getFieldStats(fieldId: string): FieldPopulationStats | null {
    const field = this.fieldsById.get(fieldId);
    if (!field) return null;
    let fullCount = 0;
    let regeneratingCount = 0;
    let depletedCount = 0;
    let sumRatio = 0;
    for (let i = 0; i < field.count; i++) {
      const max = field.maxPollen[i];
      const cur = field.currentPollen[i];
      const ratio = max > 0 ? cur / max : 0;
      sumRatio += ratio;
      if (cur >= max - 1e-6) fullCount++;
      else if (cur <= 1e-6) depletedCount++;
      else regeneratingCount++;
    }
    return {
      fieldId: field.fieldId,
      tileCount: field.count,
      excludedByObstacleCount: field.excludedByObstacleCount,
      fullCount,
      regeneratingCount,
      depletedCount,
      averageFillRatio: field.count > 0 ? sumRatio / field.count : 0,
      tileWidthWu: field.tileWidthWu,
      tileDepthWu: field.tileDepthWu,
    };
  }

  public getTotalStats(): TotalFlowerSystemStats {
    let totalTiles = 0;
    let totalExcluded = 0;
    let totalDepletedOrRegen = 0;
    let totalFullyDepleted = 0;
    for (let f = 0; f < this.fields.length; f++) {
      const field = this.fields[f];
      totalTiles += field.count;
      totalExcluded += field.excludedByObstacleCount;
      for (let i = 0; i < field.count; i++) {
        const cur = field.currentPollen[i];
        const max = field.maxPollen[i];
        if (cur < max - 1e-6) {
          totalDepletedOrRegen++;
          if (cur <= 1e-6) totalFullyDepleted++;
        }
      }
    }
    return {
      fieldCount: this.fields.length,
      totalTiles,
      totalExcludedByObstacles: totalExcluded,
      totalDepletedOrRegenerating: totalDepletedOrRegen,
      totalFullyDepleted,
    };
  }
}
