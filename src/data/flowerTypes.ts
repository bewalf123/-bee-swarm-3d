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
 * Tunable simulation defaults used ONLY when a field's `flower_sizes_pct` is `null` in
 * `src/data/bss_world_reference.json` (`sizesVerified: false`). Fields with verified
 * percentages in the canonical JSON (Sunflower, Dandelion, Mushroom, Blue Flower,
 * Mountain Top) always use their exact verified weights instead.
 */
export const TUNABLE_DEFAULT_SIZE_WEIGHTS_BY_TIER: Readonly<Record<number, FlowerSizeWeights>> = {
  0: { single: 0.72, double: 0.22, triple: 0.05, large: 0.008, star: 0.002 },
  5: { single: 0.52, double: 0.34, triple: 0.12, large: 0.015, star: 0.005 },
  10: { single: 0.35, double: 0.40, triple: 0.21, large: 0.03, star: 0.01 },
  15: { single: 0.28, double: 0.38, triple: 0.28, large: 0.045, star: 0.015 },
  20: { single: 0.22, double: 0.38, triple: 0.32, large: 0.06, star: 0.02 },
  25: { single: 0.0, double: 0.0, triple: 1.0, large: 0.0, star: 0.0 },
  35: { single: 0.10, double: 0.25, triple: 0.50, large: 0.11, star: 0.04 },
} as const;

/** Backward-compatible starter-field tunable fallback map (used only when JSON `flower_sizes_pct` is null). */
export const STARTER_FIELD_SIZE_WEIGHTS: Readonly<Record<string, FlowerSizeWeights>> = {
  dandelion: { single: 0.85, double: 0.15, triple: 0.0, large: 0.0, star: 0.0 },
  sunflower: { single: 0.92, double: 0.08, triple: 0.0, large: 0.0, star: 0.0 },
  mushroom: { single: 0.88, double: 0.12, triple: 0.0, large: 0.0, star: 0.0 },
  blue_flower: { single: 0.90, double: 0.10, triple: 0.0, large: 0.0, star: 0.0 },
  clover: { single: 0.45, double: 0.35, triple: 0.14, large: 0.045, star: 0.015 },
} as const;

/**
 * Stage 3 simulation constants calibrated for canonical 1:1 Roblox studs (`4.0 × 4.0` studs per flower tile).
 */
export const FLOWER_SIMULATION_CONFIG = {
  /** Canonical Bee Swarm Simulator square flower tile footprint (4 × 4 studs). */
  tileSizeStuds: 4.0,
  /** Short pause after harvest before smooth upward regrowth begins (seconds). */
  regrowthDelaySeconds: 1.5,
  /** Full vertical height of a raised 4×4 stud square flower tile block (studs). */
  tileBlockHeightWu: 1.1,
  /** Vertical clearance above field elevation for a full tile top face (studs). */
  fullTileTopOffsetWu: 1.15,
  /** Maximum downward sink distance when pollen reaches 0 (exposes dark shadowed sides). */
  maxTileSinkWu: 0.95,
  /** Slight horizontal inset between adjacent 4×4 square tiles to show crisp BSS grid seams. */
  tileSeamScale: 0.96,
} as const;

export function getFlowerColorByIndex(index: number): FlowerColor {
  return FLOWER_COLORS[index] ?? 'white';
}

export function getFlowerSizeByIndex(index: number): FlowerSize {
  return FLOWER_SIZES[index] ?? 'single';
}
