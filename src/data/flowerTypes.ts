/**
 * Centralized Flower Color & Five-Size Definitions (Stage 2 — Task 2.2).
 *
 * Verified baseline rules from `docs/GAME_MECHANICS_DATABASE.md#L65-L68` and
 * `docs/VISUAL_DESIGN_GUIDE.md#L28-L34`:
 * - 3 flower colors: White, Red, Blue (`#ffffff`, `#e53935`, `#2979ff` with `#ffd600` centers).
 * - Matching-color bees receive a +50% pollen bonus (`MATCHING_COLOR_POLLEN_BONUS = 0.5`).
 * - 5 flower sizes & documented pollen multipliers / base pollen values:
 *   Single (1x, 30), Double (2x, 45), Triple (3x, 60), Large (4x, 75), Star (5x, 90).
 * - Harvesting visually sinks the square flower tile downward; depleted tiles smoothly
 *   regrow upward, accelerated by larger flower tiers.
 *
 * Honesty note: Exact Roblox server regrowth durations (seconds) and per-field flower size
 * roll percentages are not numerically tabulated in the local reference docs. The regrowth
 * rates and starter size-tier weights below are explicitly marked as tunable Stage 2
 * simulation defaults.
 */

export type FlowerColor = 'white' | 'red' | 'blue';
export type FlowerSize = 'single' | 'double' | 'triple' | 'large' | 'star';

export const FLOWER_COLORS: readonly FlowerColor[] = ['white', 'red', 'blue'] as const;
export const FLOWER_SIZES: readonly FlowerSize[] = [
  'single',
  'double',
  'triple',
  'large',
  'star',
] as const;

/** Verified +50% bonus when a bee's color matches the flower color (`GAME_MECHANICS_DATABASE.md#L67`). */
export const MATCHING_COLOR_POLLEN_BONUS = 0.5;

export interface FlowerColorDef {
  readonly id: FlowerColor;
  readonly index: 0 | 1 | 2;
  readonly label: string;
  readonly petalHex: string;
  readonly petalAccentHex: string;
  readonly centerHex: string;
}

export const FLOWER_COLOR_DEFS: Readonly<Record<FlowerColor, FlowerColorDef>> = {
  white: {
    id: 'white',
    index: 0,
    label: 'White',
    petalHex: '#ffffff',
    petalAccentHex: '#e2e8f0',
    centerHex: '#ffd600',
  },
  red: {
    id: 'red',
    index: 1,
    label: 'Red',
    petalHex: '#e53935',
    petalAccentHex: '#ff6f60',
    centerHex: '#ffd600',
  },
  blue: {
    id: 'blue',
    index: 2,
    label: 'Blue',
    petalHex: '#2979ff',
    petalAccentHex: '#64b5f6',
    centerHex: '#ffd600',
  },
} as const;

export interface FlowerSizeDef {
  readonly id: FlowerSize;
  readonly index: 0 | 1 | 2 | 3 | 4;
  readonly tier: 1 | 2 | 3 | 4 | 5;
  readonly label: string;
  /** Documented pollen multiplier (`GAME_MECHANICS_DATABASE.md#L66`). */
  readonly pollenMultiplier: 1 | 2 | 3 | 4 | 5;
  /** Documented base pollen capacity (`GAME_MECHANICS_DATABASE.md#L66`). */
  readonly basePollen: 30 | 45 | 60 | 75 | 90;
  /**
   * Tunable Stage 2 simulation default: pollen restored per second once regrowth starts.
   * Larger tiers regrow faster per `GAME_MECHANICS_DATABASE.md#L68` (exact server rates unverified).
   */
  readonly regrowthPollenPerSecond: number;
  readonly regrowthRateVerified: false;
}

export const FLOWER_SIZE_DEFS: Readonly<Record<FlowerSize, FlowerSizeDef>> = {
  single: {
    id: 'single',
    index: 0,
    tier: 1,
    label: 'Single',
    pollenMultiplier: 1,
    basePollen: 30,
    regrowthPollenPerSecond: 3.75,
    regrowthRateVerified: false,
  },
  double: {
    id: 'double',
    index: 1,
    tier: 2,
    label: 'Double',
    pollenMultiplier: 2,
    basePollen: 45,
    regrowthPollenPerSecond: 6.25,
    regrowthRateVerified: false,
  },
  triple: {
    id: 'triple',
    index: 2,
    tier: 3,
    label: 'Triple',
    pollenMultiplier: 3,
    basePollen: 60,
    regrowthPollenPerSecond: 9.0,
    regrowthRateVerified: false,
  },
  large: {
    id: 'large',
    index: 3,
    tier: 4,
    label: 'Large',
    pollenMultiplier: 4,
    basePollen: 75,
    regrowthPollenPerSecond: 12.5,
    regrowthRateVerified: false,
  },
  star: {
    id: 'star',
    index: 4,
    tier: 5,
    label: 'Star',
    pollenMultiplier: 5,
    basePollen: 90,
    regrowthPollenPerSecond: 16.5,
    regrowthRateVerified: false,
  },
} as const;

export interface FlowerSizeWeights {
  readonly single: number;
  readonly double: number;
  readonly triple: number;
  readonly large: number;
  readonly star: number;
}

/**
 * Tunable Stage 2 simulation defaults for Starter Meadow field size distributions.
 * Exact per-field flower size percentages are not numerically tabulated in local docs
 * (`verified: false`); starter fields skew toward Single/Double with rarer Triple/Large/Star tiles.
 */
export const STARTER_FIELD_SIZE_WEIGHTS: Readonly<Record<string, FlowerSizeWeights>> = {
  dandelion: { single: 0.72, double: 0.22, triple: 0.05, large: 0.008, star: 0.002 },
  sunflower: { single: 0.68, double: 0.24, triple: 0.06, large: 0.015, star: 0.005 },
  mushroom: { single: 0.66, double: 0.25, triple: 0.07, large: 0.015, star: 0.005 },
  blue_flower: { single: 0.65, double: 0.26, triple: 0.07, large: 0.015, star: 0.005 },
  clover: { single: 0.45, double: 0.35, triple: 0.14, large: 0.045, star: 0.015 },
} as const;

/**
 * Field-specific size distributions for mid/upper mountain and Ant fields.
 * - `mountain_top`: documented 100% Triple flowers (`docs/GAME_MECHANICS_DATABASE.md#L82`).
 * - Other upper/Ant fields: provisional tier-appropriate visual defaults (`verified: false`)
 *   grounded in the inspected reference screenshots rather than Starter Dandelion weights.
 */
export const UPPER_FIELD_SIZE_WEIGHTS: Readonly<Record<string, FlowerSizeWeights>> = {
  // 5-Bee Zone (provisional visual defaults)
  spider: { single: 0.15, double: 0.55, triple: 0.24, large: 0.05, star: 0.01 },
  strawberry: { single: 0.25, double: 0.50, triple: 0.20, large: 0.04, star: 0.01 },
  bamboo: { single: 0.25, double: 0.50, triple: 0.20, large: 0.04, star: 0.01 },
  // 10-Bee Zone (provisional visual defaults)
  pineapple: { single: 0.10, double: 0.45, triple: 0.34, large: 0.09, star: 0.02 },
  stump: { single: 0.05, double: 0.35, triple: 0.42, large: 0.14, star: 0.04 },
  // 15-Bee Zone (provisional visual defaults)
  cactus: { single: 0.08, double: 0.38, triple: 0.40, large: 0.11, star: 0.03 },
  pumpkin: { single: 0.06, double: 0.34, triple: 0.44, large: 0.12, star: 0.04 },
  pine_tree: { single: 0.05, double: 0.32, triple: 0.45, large: 0.14, star: 0.04 },
  rose: { single: 0.05, double: 0.32, triple: 0.45, large: 0.14, star: 0.04 },
  // 20-Bee Enclosed Challenge Field (provisional visual defaults)
  ant: { single: 0.25, double: 0.45, triple: 0.24, large: 0.05, star: 0.01 },
  // 25-Bee Zone — verified Triple flowers (docs/GAME_MECHANICS_DATABASE.md#L82)
  mountain_top: { single: 0.0, double: 0.0, triple: 1.0, large: 0.0, star: 0.0 },
  // 35-Bee Zone (provisional visual defaults)
  coconut: { single: 0.0, double: 0.14, triple: 0.48, large: 0.28, star: 0.10 },
  pepper: { single: 0.0, double: 0.12, triple: 0.48, large: 0.28, star: 0.12 },
} as const;

export const FIELD_SIZE_WEIGHTS: Readonly<Record<string, FlowerSizeWeights>> = {
  ...STARTER_FIELD_SIZE_WEIGHTS,
  ...UPPER_FIELD_SIZE_WEIGHTS,
} as const;

/** Simulation tuning constants (explicitly marked as Stage 2 defaults, not server-exact). */
export const FLOWER_SIMULATION_CONFIG = {
  /** Short pause after harvest before smooth upward regrowth begins (seconds). */
  regrowthDelaySeconds: 1.5,
  /** Full height of a raised square flower tile block (world units). */
  tileBlockHeightWu: 0.28,
  /** Vertical clearance above field elevation for a full tile top face (world units). */
  fullTileTopOffsetWu: 0.30,
  /** Maximum downward sink distance when pollen reaches 0 (exposes dark recessed sides). */
  maxTileSinkWu: 0.24,
  /** Slight horizontal inset between adjacent square tiles to show crisp BSS grid seams. */
  tileSeamScale: 0.96,
} as const;

export function getFlowerColorByIndex(index: number): FlowerColor {
  return FLOWER_COLORS[index] ?? 'white';
}

export function getFlowerSizeByIndex(index: number): FlowerSize {
  return FLOWER_SIZES[index] ?? 'single';
}
