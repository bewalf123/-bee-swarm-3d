export interface MountainTierDef {
  id: string;
  name: string;
  requiredBees: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
  cliffColor: number;
  grassColor: number;
  /** When true, cap renders as solid un-textured material (e.g. bright yellow 5-Bee floor, tan stone, brown 20-Bee deck). */
  solidCap?: boolean;
  trimColor?: number;
}

export interface WorldRampDef {
  id: string;
  /** Primary climb axis: 'z' (North/South, default) or 'x' (East/West). */
  axis?: 'z' | 'x';
  centerX: number;
  centerZ?: number;
  width: number;
  startX?: number;
  endX?: number;
  startZ: number;
  endZ: number;
  startY: number;
  endY: number;
  deckColor: number;
  curbColor: number;
}

export type FieldTheme =
  | 'dandelion'
  | 'sunflower'
  | 'mushroom'
  | 'blue_flower'
  | 'clover'
  | 'spider'
  | 'strawberry'
  | 'bamboo'
  | 'pineapple'
  | 'stump'
  | 'cactus'
  | 'pumpkin'
  | 'pine_tree'
  | 'rose'
  | 'mountain_top'
  | 'coconut'
  | 'pepper'
  | 'ant';

export interface OverworldFieldPlotDef {
  id: string;
  name: string;
  zone: string;
  requiredBees: number;
  fieldCategory: 'regular' | 'challenge';
  shape: 'rect' | 'circle';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius?: number;
  elevation: number;
  accentColor: number;
  theme: FieldTheme;
}

export interface StarterFieldPlotDef {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
  accentColor: number;
  theme: 'dandelion' | 'sunflower' | 'mushroom' | 'blue_flower' | 'clover';
}

export interface PortalInstancedFieldDef {
  id: string;
  name: string;
  portalId: string;
  portalName: string;
  portalX: number;
  portalY: number;
  portalZ: number;
  zone: string;
}

export interface AabbCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY: number;
  blocksCamera?: boolean;
}

export type InteractiveLandmarkKind =
  | 'hive_pad'
  | 'black_bear'
  | 'mother_bear'
  | 'brown_bear'
  | 'panda_bear'
  | 'science_bear'
  | 'polar_bear'
  | 'dapper_bear'
  | 'spirit_bear'
  | 'onett'
  | 'noob_shop'
  | 'pro_shop'
  | 'mountain_top_shop'
  | 'honey_dispenser'
  | 'bee_gate'
  | 'red_cannon'
  | 'blue_cannon'
  | 'yellow_cannon'
  | 'slingshot'
  | 'ticket_tent'
  | 'leaderboard'
  | 'portal';

import {
  HIVE_SLOT_IDS,
  type HiveSlotId,
  WORLD_REFERENCE,
} from '../../data/worldReferenceLoader';

export { HIVE_SLOT_IDS, type HiveSlotId };

export interface InteractiveLandmarkDef {
  id: string;
  kind: InteractiveLandmarkKind;
  title: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  hiveIndex?: number;
  hiveSlotId?: HiveSlotId;
  requiredBees?: number;
}

/**
 * Stage 1 (1:1 Roblox stud scale): playable overworld bounds derived from
 * `WORLD_REFERENCE.coordinate_system.measured_center_bounds_threejs` with outer
 * field/ridge clearance (Pepper Patch / Wind Shrine SW to White Tunnel E to Onett N).
 * Origin (0.0, 0.0, 0.0) = Starter Hive Row Center (Roblox [-98.0, 4.0, 332.0]).
 */
const _measuredBounds = WORLD_REFERENCE.coordinate_system.measured_center_bounds_threejs;
export const WORLD_PLAYABLE_BOUNDS = {
  minX: Math.min(-540, Math.floor(_measuredBounds.x_min - 150)),
  maxX: Math.max(660, Math.ceil(_measuredBounds.x_max + 54)),
  minZ: Math.min(-920, Math.floor(_measuredBounds.z_min - 70)),
  maxZ: Math.max(280, Math.ceil(_measuredBounds.z_max + 95)),
} as const;

export const WORLD_PLAYABLE_RADIUS = 920;
export const WORLD_TERRAIN_SIZE = 1800;

/**
 * Canonical 1:1 Roblox stud Starter Hive Row centered at Three.js origin (0, 0, 0)
 * facing North (-Z):
 * - 6 directional claim pads (`hive_slot_1_west` .. `hive_slot_6_east`) at Z = 0.0
 * - 6 honeycomb wall slabs immediately South at Z = +9.5 spanning ~225 studs E-W.
 */
export const HIVE_PAD_Z = 0.0;
export const HIVE_ROW_Z = 9.5;
export const HIVE_SLAB_X_COORDS: readonly number[] = [
  -90.0,
  -54.0,
  -18.0,
  18.0,
  54.0,
  90.0,
] as const;

/**
 * Calibrated asymmetric zone plateaus matching docs/MAP_REFERENCE_DATABASE.md
 * and default daytime non-Beesmas materials from bss-hive-roof-4k-panorama.png.
 */
export const WORLD_TIERS: readonly MountainTierDef[] = [
  // 20-Bee SE Wing (warm brown earth terrace behind East Hive Row)
  {
    id: 'tier_20_bee',
    name: '20-Bee Zone',
    requiredBees: 20,
    minX: 15.0,
    maxX: 62.0,
    minZ: 24.4,
    maxZ: 67.2,
    elevation: 1.0,
    cliffColor: 0x6b533b,
    grassColor: 0x7d6347,
    solidCap: true,
  },
  // 35-Bee SW Lower Coconut Terrace
  {
    id: 'tier_35_coconut',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -42.0,
    maxX: -16.0,
    minZ: 22.4,
    maxZ: 39.0,
    elevation: 2.0,
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
  },
  // Starter Zone Elevated Clover & Brown Bear Terrace (+3.5)
  {
    id: 'tier_clover',
    name: 'Clover Terrace',
    requiredBees: 0,
    minX: 32.0,
    maxX: 77.0,
    minZ: -25.8,
    maxZ: -5.0,
    elevation: 3.5,
    cliffColor: 0xaba07e,
    grassColor: 0x58bf40,
  },
  // 5-Bee Terrace: iconic SOLID BRIGHT YELLOW floor (#edd02f) verified in 4K panorama
  {
    id: 'tier_5_bee',
    name: '5-Bee Zone',
    requiredBees: 5,
    minX: -27.4,
    maxX: 61.6,
    minZ: -59.6,
    maxZ: -38.0,
    elevation: 4.5,
    cliffColor: 0xaba07e,
    grassColor: 0xedd02f,
    solidCap: true,
    trimColor: 0xd9b81e,
  },
  // 35-Bee SW Spirit Bear Plaza (+4.5)
  {
    id: 'tier_35_spirit',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -56.0,
    maxX: -42.0,
    minZ: 28.0,
    maxZ: 48.0,
    elevation: 4.5,
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
  },
  // 20-Bee Gummy Claim upper ledge (+5.5)
  {
    id: 'tier_20_gummy',
    name: '20-Bee Zone',
    requiredBees: 20,
    minX: 15.0,
    maxX: 20.5,
    minZ: 28.6,
    maxZ: 35.6,
    elevation: 5.5,
    cliffColor: 0x735b43,
    grassColor: 0x9c8266,
    solidCap: true,
  },
  // 35-Bee SW Pepper Patch Terrace (+6.0)
  {
    id: 'tier_35_pepper',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -75.5,
    maxX: -56.0,
    minZ: 30.0,
    maxZ: 52.0,
    elevation: 6.0,
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
  },
  // 35-Bee SW Wind Shrine Deck atop Petal Shop Cave (+7.5)
  {
    id: 'tier_35_shrine',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -75.2,
    maxX: -57.2,
    minZ: 10.6,
    maxZ: 29.2,
    elevation: 7.5,
    cliffColor: 0x99a3a8,
    grassColor: 0xdce2e6,
    solidCap: true,
  },
  // 10-Bee NE Main Deck (+9.5)
  {
    id: 'tier_10_bee',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 38.0,
    maxX: 106.0,
    minZ: -92.0,
    maxZ: -60.4,
    elevation: 9.5,
    cliffColor: 0x9c9271,
    grassColor: 0x47b834,
  },
  // 15-Bee North Main Deck (+9.5)
  {
    id: 'tier_15_bee_north',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -64.0,
    maxX: 7.4,
    minZ: -92.0,
    maxZ: -59.6,
    elevation: 9.5,
    cliffColor: 0x9c9271,
    grassColor: 0x45b532,
  },
  // 15-Bee West Arm Deck (+9.5) hosting Blue Cannon, Rose Field, Robo Bear, Red HQ
  {
    id: 'tier_15_bee_west',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -64.0,
    maxX: -27.4,
    minZ: -59.6,
    maxZ: -4.0,
    elevation: 9.5,
    cliffColor: 0x9c9271,
    grassColor: 0x45b532,
  },
  // 15-Bee Badge Bearer's Guild Elevated Platform (+11.0)
  {
    id: 'tier_15_badge_guild',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -63.8,
    maxX: -43.0,
    minZ: -60.8,
    maxZ: -35.4,
    elevation: 11.0,
    cliffColor: 0x8f8567,
    grassColor: 0x62bd49,
  },
  // 10-Bee Science Bear & Yellow Cannon Terrace (+11.5) directly above Blue HQ
  {
    id: 'tier_10_science',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 59.8,
    maxX: 72.0,
    minZ: -57.4,
    maxZ: -41.4,
    elevation: 11.5,
    cliffColor: 0x8f8567,
    grassColor: 0x949ba3,
    solidCap: true,
  },
  // 10-Bee Dapper Bear Hilltop & Retro Portal (+12.5)
  {
    id: 'tier_10_dapper',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 72.0,
    maxX: 123.6,
    minZ: -114.4,
    maxZ: -92.0,
    elevation: 12.5,
    cliffColor: 0x8a8268,
    grassColor: 0x8e8679,
    solidCap: true,
  },
  // 15-Bee Polar Bear Mid-Cliff Ledge & L-Ramp Elbow (+14.0)
  {
    id: 'tier_15_polar_ledge',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -4.6,
    maxX: 1.4,
    minZ: -65.6,
    maxZ: -58.8,
    elevation: 14.0,
    cliffColor: 0x948b6e,
    grassColor: 0xc2b99b,
    solidCap: true,
  },
  {
    id: 'tier_15_ramp_elbow',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: 1.4,
    maxX: 7.0,
    minZ: -61.6,
    maxZ: -58.8,
    elevation: 14.0,
    cliffColor: 0x8d8f94,
    grassColor: 0x9ea2a8,
    solidCap: true,
  },
  // 25-Bee Mountain Top Entry Ledge (top of Leg 2 right before Lion Bee Gate)
  {
    id: 'tier_25_entry',
    name: 'Mountain Top',
    requiredBees: 25,
    minX: 31.0,
    maxX: 38.0,
    minZ: -64.2,
    maxZ: -59.0,
    elevation: 18.5,
    cliffColor: 0x8e8569,
    grassColor: 0x9ea2a8,
    solidCap: true,
  },
  // 25-Bee Dead-Center North Summit (+18.5)
  {
    id: 'tier_25_bee',
    name: 'Mountain Top',
    requiredBees: 25,
    minX: 7.5,
    maxX: 38.0,
    minZ: -96.8,
    maxZ: -64.2,
    elevation: 18.5,
    cliffColor: 0x8e8569,
    grassColor: 0x56b640,
  },
  // 30-Bee Narrow White Stone Bridge over Void Chasm (+18.5)
  {
    id: 'tier_30_bridge',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 19.4,
    maxX: 25.6,
    minZ: -115.4,
    maxZ: -96.8,
    elevation: 18.5,
    cliffColor: 0x94a3b8,
    grassColor: 0xd4dbe3,
    solidCap: true,
  },
  // 30-Bee Onett's Platform (+18.5, zero flower fields)
  {
    id: 'tier_30_bee',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 12.2,
    maxX: 33.2,
    minZ: -148.4,
    maxZ: -115.4,
    elevation: 18.5,
    cliffColor: 0x7a725a,
    grassColor: 0x45b833,
  },
] as const;

/**
 * Color-coded walkable cardinal ramps (North/South and East/West),
 * including the sole bright yellow 0->5 ramp, bright blue 5->10 and 5->15 ramps,
 * and the two-leg L-shaped 15->25 stone ramp climbing past Polar Bear into Lion Bee Gate.
 */
export const WORLD_RAMPS: readonly WorldRampDef[] = [
  // Sole 0->5 bright yellow ramp between Mushroom and Blue Flower
  {
    id: 'ramp_0_to_5_yellow',
    axis: 'z',
    centerX: 15.8,
    width: 7.4,
    startZ: -21.6,
    endZ: -38.0,
    startY: 0,
    endY: 4.5,
    deckColor: 0xedd02f,
    curbColor: 0xc9ab1a,
  },
  // Grassy Starter->Clover ramp climbing East onto Clover Terrace (+3.5)
  {
    id: 'ramp_0_to_clover',
    axis: 'x',
    centerX: 28.8,
    centerZ: -16.2,
    width: 5.0,
    startX: 25.6,
    endX: 32.0,
    startZ: -18.7,
    endZ: -13.7,
    startY: 0,
    endY: 3.5,
    deckColor: 0x58bf40,
    curbColor: 0x3b9129,
  },
  // Bright royal-blue 5->10 ramp East of Bamboo climbing North into 10-Bee Brave Gate
  {
    id: 'ramp_5_to_10_blue',
    axis: 'z',
    centerX: 55.8,
    width: 7.2,
    startZ: -51.4,
    endZ: -60.4,
    startY: 4.5,
    endY: 9.5,
    deckColor: 0x4b87d6,
    curbColor: 0x3569b0,
  },
  // Bright royal-blue 5->15 ramp West of Strawberry climbing North into 15-Bee Honey Gate
  {
    id: 'ramp_5_to_15_blue',
    axis: 'z',
    centerX: -23.8,
    width: 7.2,
    startZ: -49.6,
    endZ: -59.6,
    startY: 4.5,
    endY: 9.5,
    deckColor: 0x4b87d6,
    curbColor: 0x3569b0,
  },
  // 10-Bee -> Science Bear & Yellow Cannon ramp climbing South
  {
    id: 'ramp_10_to_science',
    axis: 'z',
    centerX: 65.0,
    width: 4.8,
    startZ: -60.4,
    endZ: -57.4,
    startY: 9.5,
    endY: 11.5,
    deckColor: 0x9da3aa,
    curbColor: 0x7b828a,
  },
  // 10-Bee -> Dapper Bear Hilltop ramp climbing North (West of Stump Field)
  {
    id: 'ramp_10_to_dapper',
    axis: 'z',
    centerX: 75.2,
    width: 4.8,
    startZ: -86.2,
    endZ: -92.0,
    startY: 9.5,
    endY: 12.5,
    deckColor: 0x9d947b,
    curbColor: 0x7a725d,
  },
  // L-shaped 15->25 Stone Ramp Leg 1: climbs South (+Z) from 15-Bee Deck to Polar Bear Ledge (+14.0)
  {
    id: 'ramp_15_to_25_leg1',
    axis: 'z',
    centerX: 4.2,
    width: 5.4,
    startZ: -85.4,
    endZ: -61.6,
    startY: 9.5,
    endY: 14.0,
    deckColor: 0x8d9196,
    curbColor: 0x6c7075,
  },
  // L-shaped 15->25 Stone Ramp Leg 2: climbs East (+X) across central cliff face into 25-Bee Lion Gate (+18.5)
  {
    id: 'ramp_15_to_25_leg2',
    axis: 'x',
    centerX: 19.0,
    centerZ: -61.6,
    width: 5.2,
    startX: 7.0,
    endX: 31.0,
    startZ: -64.2,
    endZ: -59.0,
    startY: 14.0,
    endY: 18.5,
    deckColor: 0x8d9196,
    curbColor: 0x6c7075,
  },
  // Starter -> 20-Bee SE Wing entry ramp (+1.0)
  {
    id: 'ramp_0_to_20',
    axis: 'z',
    centerX: 25.6,
    width: 6.4,
    startZ: 20.0,
    endZ: 24.4,
    startY: 0,
    endY: 1.0,
    deckColor: 0x8a6d4f,
    curbColor: 0x6b533b,
  },
  // 35-Bee SW Entry -> Coconut Terrace (+2.0)
  {
    id: 'ramp_35_to_coconut',
    axis: 'x',
    centerX: -44.0,
    centerZ: 26.5,
    width: 4.8,
    startX: -46.0,
    endX: -42.0,
    startZ: 24.1,
    endZ: 28.9,
    startY: 0,
    endY: 2.0,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee SW Entry -> Spirit Bear Plaza (+4.5)
  {
    id: 'ramp_35_to_spirit',
    axis: 'z',
    centerX: -50.2,
    width: 4.8,
    startZ: 21.0,
    endZ: 28.0,
    startY: 0,
    endY: 4.5,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee Spirit Plaza -> Pepper Patch Terrace (+4.5 -> +6.0)
  {
    id: 'ramp_spirit_to_pepper',
    axis: 'x',
    centerX: -54.0,
    centerZ: 40.0,
    width: 4.8,
    startX: -52.0,
    endX: -56.0,
    startZ: 37.6,
    endZ: 42.4,
    startY: 4.5,
    endY: 6.0,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee Pepper Terrace -> Wind Shrine Deck (+6.0 -> +7.5)
  {
    id: 'ramp_pepper_to_shrine',
    axis: 'z',
    centerX: -61.5,
    width: 4.6,
    startZ: 32.0,
    endZ: 29.2,
    startY: 6.0,
    endY: 7.5,
    deckColor: 0xcbd5df,
    curbColor: 0x9aa8b6,
  },
] as const;

/**
 * All 17 regular open-world fields + 1 enclosed Ant Challenge Field (18 overworld beds).
 * Dimensions and coordinates calibrated directly to docs/MAP_REFERENCE_DATABASE.md.
 */
export const ALL_OVERWORLD_FIELDS: readonly OverworldFieldPlotDef[] = [
  // Starter Zone (5 regular fields)
  {
    id: 'dandelion',
    name: 'Dandelion Field',
    zone: 'Starter Zone',
    requiredBees: 0,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -1.0,
    maxX: 23.2,
    minZ: -16.8,
    maxZ: -4.8,
    elevation: 0,
    accentColor: 0xffffff,
    theme: 'dandelion',
  },
  {
    id: 'sunflower',
    name: 'Sunflower Field',
    zone: 'Starter Zone',
    requiredBees: 0,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -26.2,
    maxX: -12.8,
    minZ: -29.4,
    maxZ: -7.2,
    elevation: 0,
    accentColor: 0xfacc15,
    theme: 'sunflower',
  },
  {
    id: 'mushroom',
    name: 'Mushroom Field',
    zone: 'Starter Zone',
    requiredBees: 0,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -10.2,
    maxX: 11.4,
    minZ: -37.2,
    maxZ: -21.6,
    elevation: 0,
    accentColor: 0xe53935,
    theme: 'mushroom',
  },
  {
    id: 'blue_flower',
    name: 'Blue Flower Field',
    zone: 'Starter Zone',
    requiredBees: 0,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: 26.6,
    maxX: 55.4,
    minZ: -37.8,
    maxZ: -26.4,
    elevation: 0,
    accentColor: 0x2979ff,
    theme: 'blue_flower',
  },
  {
    id: 'clover',
    name: 'Clover Field',
    zone: 'Clover Terrace',
    requiredBees: 0,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: 33.6,
    maxX: 51.2,
    minZ: -25.6,
    maxZ: -6.6,
    elevation: 3.5,
    accentColor: 0x4ade80,
    theme: 'clover',
  },
  // 5-Bee Zone (3 regular fields)
  {
    id: 'spider',
    name: 'Spider Field',
    zone: '5-Bee Zone',
    requiredBees: 5,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -1.0,
    maxX: 17.8,
    minZ: -58.4,
    maxZ: -41.2,
    elevation: 4.5,
    accentColor: 0xf8fafc,
    theme: 'spider',
  },
  {
    id: 'strawberry',
    name: 'Strawberry Field',
    zone: '5-Bee Zone',
    requiredBees: 5,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -19.6,
    maxX: -6.6,
    minZ: -58.4,
    maxZ: -41.2,
    elevation: 4.5,
    accentColor: 0xef4444,
    theme: 'strawberry',
  },
  {
    id: 'bamboo',
    name: 'Bamboo Field',
    zone: '5-Bee Zone',
    requiredBees: 5,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: 25.0,
    maxX: 51.2,
    minZ: -59.0,
    maxZ: -46.8,
    elevation: 4.5,
    accentColor: 0x3b82f6,
    theme: 'bamboo',
  },
  // 10-Bee Zone (2 regular fields, including circular Stump Field)
  {
    id: 'pineapple',
    name: 'Pineapple Patch',
    zone: '10-Bee Zone',
    requiredBees: 10,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: 52.6,
    maxX: 69.6,
    minZ: -90.8,
    maxZ: -75.2,
    elevation: 9.5,
    accentColor: 0xfde047,
    theme: 'pineapple',
  },
  {
    id: 'stump',
    name: 'Stump Field',
    zone: '10-Bee Zone',
    requiredBees: 10,
    fieldCategory: 'regular',
    shape: 'circle',
    minX: 77.2,
    maxX: 95.2,
    minZ: -86.8,
    maxZ: -68.8,
    radius: 9.0,
    elevation: 9.5,
    accentColor: 0x38bdf8,
    theme: 'stump',
  },
  // 15-Bee Zone (4 regular fields)
  {
    id: 'cactus',
    name: 'Cactus Field',
    zone: '15-Bee Zone',
    requiredBees: 15,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -26.8,
    maxX: -4.6,
    minZ: -71.6,
    maxZ: -60.2,
    elevation: 9.5,
    accentColor: 0x86efac,
    theme: 'cactus',
  },
  {
    id: 'pumpkin',
    name: 'Pumpkin Patch',
    zone: '15-Bee Zone',
    requiredBees: 15,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -26.8,
    maxX: -4.6,
    minZ: -85.2,
    maxZ: -73.8,
    elevation: 9.5,
    accentColor: 0xf97316,
    theme: 'pumpkin',
  },
  {
    id: 'pine_tree',
    name: 'Pine Tree Forest',
    zone: '15-Bee Zone',
    requiredBees: 15,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -47.0,
    maxX: -31.4,
    minZ: -90.6,
    maxZ: -69.8,
    elevation: 9.5,
    accentColor: 0x2563eb,
    theme: 'pine_tree',
  },
  {
    id: 'rose',
    name: 'Rose Field',
    zone: '15-Bee Zone',
    requiredBees: 15,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -49.0,
    maxX: -28.4,
    minZ: -33.0,
    maxZ: -19.6,
    elevation: 9.5,
    accentColor: 0xdc2626,
    theme: 'rose',
  },
  // 25-Bee Zone (1 regular field)
  {
    id: 'mountain_top',
    name: 'Mountain Top Field',
    zone: 'Mountain Top',
    requiredBees: 25,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: 20.8,
    maxX: 36.8,
    minZ: -85.8,
    maxZ: -66.8,
    elevation: 18.5,
    accentColor: 0xef4444,
    theme: 'mountain_top',
  },
  // 35-Bee Zone (2 regular fields)
  {
    id: 'coconut',
    name: 'Coconut Field',
    zone: '35-Bee Zone',
    requiredBees: 35,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -37.2,
    maxX: -17.0,
    minZ: 23.4,
    maxZ: 37.4,
    elevation: 2.0,
    accentColor: 0xf8fafc,
    theme: 'coconut',
  },
  {
    id: 'pepper',
    name: 'Pepper Patch',
    zone: '35-Bee Zone',
    requiredBees: 35,
    fieldCategory: 'regular',
    shape: 'rect',
    minX: -72.8,
    maxX: -58.6,
    minZ: 32.2,
    maxZ: 50.4,
    elevation: 6.0,
    accentColor: 0xdc2626,
    theme: 'pepper',
  },
  // 20-Bee Enclosed Challenge Field (1 enclosed field)
  {
    id: 'ant',
    name: 'Ant Field',
    zone: '20-Bee Zone',
    requiredBees: 20,
    fieldCategory: 'challenge',
    shape: 'rect',
    minX: 20.2,
    maxX: 43.6,
    minZ: 46.2,
    maxZ: 67.2,
    elevation: 1.0,
    accentColor: 0x84cc16,
    theme: 'ant',
  },
] as const;

/**
 * Backward-compatible list of the 5 Starter Zone fields.
 */
export const STARTER_FIELD_PLOTS: readonly StarterFieldPlotDef[] =
  ALL_OVERWORLD_FIELDS.filter(
    (f): f is OverworldFieldPlotDef & {
      theme: 'dandelion' | 'sunflower' | 'mushroom' | 'blue_flower' | 'clover';
    } =>
      f.theme === 'dandelion' ||
      f.theme === 'sunflower' ||
      f.theme === 'mushroom' ||
      f.theme === 'blue_flower' ||
      f.theme === 'clover',
  );

/**
 * Separate instanced / portal fields (NOT placed on the continuous overworld terrain).
 * Completes the 23/23 documented fields (17 regular + 1 Ant + 5 instanced = 23).
 */
export const PORTAL_INSTANCED_FIELDS: readonly PortalInstancedFieldDef[] = [
  {
    id: 'hub_field',
    name: 'Hub Field',
    portalId: 'portal_hive_hub',
    portalName: 'Hive Hub Portal',
    portalX: 51.6,
    portalY: 1.0,
    portalZ: 38.0,
    zone: '20-Bee Zone',
  },
  {
    id: 'retro_red_brick',
    name: 'Red Brick Field (Retro Swarm)',
    portalId: 'portal_retro_swarm',
    portalName: 'Retro Swarm Portal',
    portalX: 89.6,
    portalY: 12.5,
    portalZ: -103.6,
    zone: '10-Bee Zone',
  },
  {
    id: 'retro_blue_brick',
    name: 'Blue Brick Field (Retro Swarm)',
    portalId: 'portal_retro_swarm',
    portalName: 'Retro Swarm Portal',
    portalX: 89.6,
    portalY: 12.5,
    portalZ: -103.6,
    zone: '10-Bee Zone',
  },
  {
    id: 'retro_yellow_brick',
    name: 'Yellow Brick Field (Retro Swarm)',
    portalId: 'portal_retro_swarm',
    portalName: 'Retro Swarm Portal',
    portalX: 89.6,
    portalY: 12.5,
    portalZ: -103.6,
    zone: '10-Bee Zone',
  },
  {
    id: 'retro_green_brick',
    name: 'Green Brick Field (Retro Swarm)',
    portalId: 'portal_retro_swarm',
    portalName: 'Retro Swarm Portal',
    portalX: 89.6,
    portalY: 12.5,
    portalZ: -103.6,
    zone: '10-Bee Zone',
  },
] as const;

/**
 * Solid world AABB colliders shared by player physics AND follow-camera wall pull-in.
 */
export const WORLD_AABB_COLLIDERS: readonly AabbCollider[] = [
  // Six-Hive Row monolith wall (1:1 Roblox stud scale, ~225 studs E-W behind Z=0 claim pads)
  {
    id: 'six_hive_row',
    minX: -112.5,
    maxX: 112.5,
    minZ: HIVE_ROW_Z - 3.3,
    maxZ: HIVE_ROW_Z + 4.0,
    minY: 0,
    maxY: 54.0,
    blocksCamera: true,
  },
  // Noob Shop dark olive building + Rooftop Star Hall (East side of Starter Meadow)
  {
    id: 'noob_shop',
    minX: 27.0,
    maxX: 43.0,
    minZ: -4.2,
    maxZ: 5.4,
    minY: 0,
    maxY: 13.0,
    blocksCamera: true,
  },
  // Honey Dispenser base near Noob Shop
  {
    id: 'honey_dispenser',
    minX: 23.0,
    maxX: 25.4,
    minZ: 3.4,
    maxZ: 5.6,
    minY: 0,
    maxY: 4.0,
    blocksCamera: false,
  },
  // Basic Egg Shop / Instant Converter kiosk
  {
    id: 'basic_egg_shop',
    minX: -9.0,
    maxX: -5.2,
    minZ: -11.4,
    maxZ: -8.2,
    minY: 0,
    maxY: 4.2,
    blocksCamera: false,
  },
  // Mother Bear Red/White Striped Tent & Treat Shop
  {
    id: 'mother_bear_tent',
    minX: -25.8,
    maxX: -12.0,
    minZ: -37.2,
    maxZ: -31.0,
    minY: 0,
    maxY: 5.2,
    blocksCamera: true,
  },
  // Ticket Tent awning pavilion (SW corner behind Hive #1)
  {
    id: 'ticket_tent',
    minX: -28.0,
    maxX: -18.8,
    minZ: 13.4,
    maxZ: 21.8,
    minY: 0,
    maxY: 5.0,
    blocksCamera: true,
  },
  // Red Cannon carriage (West of Hive Row)
  {
    id: 'red_cannon',
    minX: -26.2,
    maxX: -22.2,
    minZ: 4.6,
    maxZ: 8.2,
    minY: 0,
    maxY: 3.0,
    blocksCamera: false,
  },
  // Global Top Honeymakers leaderboard frame (East of Dandelion Field)
  {
    id: 'leaderboard_frame',
    minX: 22.8,
    maxX: 25.2,
    minZ: -14.2,
    maxZ: -10.8,
    minY: 0,
    maxY: 4.8,
    blocksCamera: false,
  },
  // Blue HQ translucent royal-blue glass hall at East end of Blue Flower Field (Y = 0)
  {
    id: 'blue_hq',
    minX: 59.0,
    maxX: 84.0,
    minZ: -39.6,
    maxZ: -22.4,
    minY: 0,
    maxY: 11.2,
    blocksCamera: true,
  },
  // 5-Bee Gate left & right pillars (wide pass-through gap in center)
  {
    id: 'gate_5_left',
    minX: 11.4,
    maxX: 13.0,
    minZ: -40.0,
    maxZ: -38.4,
    minY: 4.5,
    maxY: 10.5,
    blocksCamera: true,
  },
  {
    id: 'gate_5_right',
    minX: 18.6,
    maxX: 20.2,
    minZ: -40.0,
    maxZ: -38.4,
    minY: 4.5,
    maxY: 10.5,
    blocksCamera: true,
  },
  // Pro Shop on 10-Bee Deck
  {
    id: 'pro_shop',
    minX: 39.2,
    maxX: 51.0,
    minZ: -88.4,
    maxZ: -73.0,
    minY: 9.5,
    maxY: 18.0,
    blocksCamera: true,
  },
  // Red HQ barn on 15-Bee West Arm
  {
    id: 'red_hq',
    minX: -46.8,
    maxX: -30.8,
    minZ: -17.6,
    maxZ: -5.2,
    minY: 9.5,
    maxY: 20.5,
    blocksCamera: true,
  },
  // Badge Bearer's Guild yellow hall on 15-Bee West Arm
  {
    id: 'badge_guild',
    minX: -62.0,
    maxX: -45.0,
    minZ: -57.6,
    maxZ: -40.0,
    minY: 11.0,
    maxY: 21.0,
    blocksCamera: true,
  },
  // Mountain Top Shop dark charcoal silhouette on 25-Bee Summit
  {
    id: 'mountain_top_shop',
    minX: 9.0,
    maxX: 19.6,
    minZ: -85.0,
    maxZ: -66.0,
    minY: 18.5,
    maxY: 26.5,
    blocksCamera: true,
  },
] as const;

/**
 * Calibrated interactive landmarks across the Starter Zone and all 7 Progression Gates + Bears/Portals.
 */
export const INTERACTIVE_LANDMARKS: readonly InteractiveLandmarkDef[] = [
  ...HIVE_SLAB_X_COORDS.map((x, idx) => ({
    id: HIVE_SLOT_IDS[idx],
    kind: 'hive_pad' as const,
    title: `Hive #${idx + 1}`,
    x,
    y: 0,
    z: HIVE_PAD_Z,
    radius: 12.0,
    hiveIndex: idx,
    hiveSlotId: HIVE_SLOT_IDS[idx],
  })),
  {
    id: 'black_bear',
    kind: 'black_bear',
    title: 'Black Bear',
    x: -24.8,
    y: 0,
    z: -0.8,
    radius: 3.8,
  },
  {
    id: 'mother_bear',
    kind: 'mother_bear',
    title: 'Mother Bear',
    x: -18.5,
    y: 0,
    z: -29.8,
    radius: 3.8,
  },
  {
    id: 'brown_bear',
    kind: 'brown_bear',
    title: 'Brown Bear',
    x: 56.5,
    y: 3.5,
    z: -14.5,
    radius: 3.8,
  },
  {
    id: 'noob_shop',
    kind: 'noob_shop',
    title: 'Noob Shop',
    x: 25.4,
    y: 0,
    z: 0.4,
    radius: 4.2,
  },
  {
    id: 'honey_dispenser',
    kind: 'honey_dispenser',
    title: 'Honey Dispenser',
    x: 22.8,
    y: 0,
    z: 4.5,
    radius: 3.2,
  },
  {
    id: 'red_cannon',
    kind: 'red_cannon',
    title: 'Red Cannon',
    x: -21.8,
    y: 0,
    z: 6.4,
    radius: 3.5,
  },
  {
    id: 'slingshot',
    kind: 'slingshot',
    title: 'Slingshot',
    x: 29.0,
    y: 0,
    z: -24.0,
    radius: 3.2,
  },
  {
    id: 'ticket_tent',
    kind: 'ticket_tent',
    title: 'Ticket Shop Tent',
    x: -23.4,
    y: 0,
    z: 12.2,
    radius: 3.6,
  },
  {
    id: 'leaderboard',
    kind: 'leaderboard',
    title: 'Top Honeymakers Board',
    x: 22.2,
    y: 0,
    z: -12.4,
    radius: 3.4,
  },
  // All 7 Progression Gates
  {
    id: 'gate_5_bee',
    kind: 'bee_gate',
    title: '5-Bee Basic Bee Gate',
    x: 15.8,
    y: 4.5,
    z: -39.2,
    radius: 4.4,
    requiredBees: 5,
  },
  {
    id: 'gate_10_bee',
    kind: 'bee_gate',
    title: '10-Bee Brave Bee Gate',
    x: 55.8,
    y: 9.5,
    z: -61.4,
    radius: 4.4,
    requiredBees: 10,
  },
  {
    id: 'gate_15_bee',
    kind: 'bee_gate',
    title: '15-Bee Honey Bee Gate',
    x: -23.8,
    y: 9.5,
    z: -60.6,
    radius: 4.4,
    requiredBees: 15,
  },
  {
    id: 'gate_20_bee',
    kind: 'bee_gate',
    title: '20-Bee Ant Gate',
    x: 25.6,
    y: 1.0,
    z: 24.8,
    radius: 4.4,
    requiredBees: 20,
  },
  {
    id: 'gate_25_bee',
    kind: 'bee_gate',
    title: '25-Bee Lion Bee Gate',
    x: 34.2,
    y: 18.5,
    z: -64.2,
    radius: 4.6,
    requiredBees: 25,
  },
  {
    id: 'gate_30_bee',
    kind: 'bee_gate',
    title: '30-Bee Bear Gate',
    x: 22.6,
    y: 18.5,
    z: -96.8,
    radius: 4.8,
    requiredBees: 30,
  },
  {
    id: 'gate_35_bee',
    kind: 'bee_gate',
    title: '35-Bee Windy Bee Gate',
    x: -45.8,
    y: 0.0,
    z: 18.6,
    radius: 4.6,
    requiredBees: 35,
  },
  // Upper Zone Bears, Shops & Portals
  {
    id: 'panda_bear',
    kind: 'panda_bear',
    title: 'Panda Bear',
    x: 36.6,
    y: 4.5,
    z: -42.8,
    radius: 3.8,
  },
  {
    id: 'science_bear',
    kind: 'science_bear',
    title: 'Science Bear',
    x: 65.5,
    y: 11.5,
    z: -48.5,
    radius: 3.8,
  },
  {
    id: 'yellow_cannon',
    kind: 'yellow_cannon',
    title: 'Yellow Cannon',
    x: 64.5,
    y: 11.5,
    z: -53.8,
    radius: 3.4,
  },
  {
    id: 'pro_shop',
    kind: 'pro_shop',
    title: 'Pro Shop',
    x: 52.0,
    y: 9.5,
    z: -80.0,
    radius: 4.2,
  },
  {
    id: 'polar_bear',
    kind: 'polar_bear',
    title: 'Polar Bear',
    x: -1.4,
    y: 14.0,
    z: -62.4,
    radius: 3.8,
  },
  {
    id: 'blue_cannon',
    kind: 'blue_cannon',
    title: 'Blue Cannon',
    x: -32.8,
    y: 9.5,
    z: -47.0,
    radius: 3.5,
  },
  {
    id: 'dapper_bear',
    kind: 'dapper_bear',
    title: 'Dapper Bear',
    x: 102.0,
    y: 12.5,
    z: -102.0,
    radius: 3.8,
  },
  {
    id: 'mountain_top_shop',
    kind: 'mountain_top_shop',
    title: 'Mountain Top Shop',
    x: 20.5,
    y: 18.5,
    z: -75.5,
    radius: 4.2,
  },
  {
    id: 'onett',
    kind: 'onett',
    title: 'Onett',
    x: 22.6,
    y: 18.5,
    z: -136.0,
    radius: 4.2,
  },
  {
    id: 'spirit_bear',
    kind: 'spirit_bear',
    title: 'Spirit Bear',
    x: -46.8,
    y: 4.5,
    z: 35.0,
    radius: 4.2,
  },
  {
    id: 'portal_hive_hub',
    kind: 'portal',
    title: 'Hive Hub Portal (Hub Field)',
    x: 51.6,
    y: 1.0,
    z: 38.0,
    radius: 4.0,
  },
  {
    id: 'portal_retro_swarm',
    kind: 'portal',
    title: 'Retro Swarm Portal (4 Brick Fields)',
    x: 89.6,
    y: 12.5,
    z: -103.6,
    radius: 4.0,
  },
] as const;

/**
 * Base terrain height beneath the zone plateaus:
 * - Flat 0.0 across the active overworld valley
 * - Deep dark void chasm (-14.0) flanking the 30-Bee Bridge & Onett's Platform
 * - Gentle outer perimeter cliffs beyond the playable overworld
 */
export function sampleFoothillHeight(x: number, z: number): number {
  // Deep void chasm surrounding the legacy 30-Bee bridge (replaced in Stage 2)
  if (z < -96.8 && z > -150 && x >= -44 && x <= 71.8) {
    return -14.0;
  }

  // Flat playable basin across the canonical 1:1 Roblox stud mountain footprint
  if (
    x >= WORLD_PLAYABLE_BOUNDS.minX &&
    x <= WORLD_PLAYABLE_BOUNDS.maxX &&
    z >= WORLD_PLAYABLE_BOUNDS.minZ &&
    z <= WORLD_PLAYABLE_BOUNDS.maxZ
  ) {
    return 0;
  }

  const dxWest = Math.max(0, WORLD_PLAYABLE_BOUNDS.minX - x);
  const dxEast = Math.max(0, x - WORLD_PLAYABLE_BOUNDS.maxX);
  const dzNorth = Math.max(0, WORLD_PLAYABLE_BOUNDS.minZ - z);
  const dzSouth = Math.max(0, z - WORLD_PLAYABLE_BOUNDS.maxZ);
  const distOut = Math.hypot(Math.max(dxWest, dxEast), Math.max(dzNorth, dzSouth));

  if (distOut <= 48) {
    return (distOut / 48) * 18.0;
  }
  return Math.min(48.0, 18.0 + (distOut - 48) * 0.2);
}

/**
 * Evaluates a single cardinal ramp height at (x, z), or null if outside its footprint.
 */
export function sampleRampHeight(ramp: WorldRampDef, x: number, z: number): number | null {
  const halfW = ramp.width * 0.5;
  if (ramp.axis === 'x') {
    const cz = ramp.centerZ ?? (ramp.startZ + ramp.endZ) * 0.5;
    if (z < cz - halfW || z > cz + halfW) return null;
    const sx = ramp.startX ?? ramp.centerX;
    const ex = ramp.endX ?? ramp.centerX;
    const minX = Math.min(sx, ex);
    const maxX = Math.max(sx, ex);
    if (x < minX || x > maxX) return null;
    const span = ex - sx;
    const t = span === 0 ? 0 : Math.min(1, Math.max(0, (x - sx) / span));
    return ramp.startY + (ramp.endY - ramp.startY) * t;
  }

  if (x < ramp.centerX - halfW || x > ramp.centerX + halfW) {
    return null;
  }
  const minZ = Math.min(ramp.startZ, ramp.endZ);
  const maxZ = Math.max(ramp.startZ, ramp.endZ);
  if (z < minZ || z > maxZ) {
    return null;
  }
  const span = ramp.endZ - ramp.startZ;
  const t = span === 0 ? 0 : Math.min(1, Math.max(0, (z - ramp.startZ) / span));
  return ramp.startY + (ramp.endY - ramp.startY) * t;
}

/**
 * Authoritative deterministic ground height query used for rendering, prop placement,
 * player physics/gravity, follow-camera terrain collision, and flower beds.
 */
export function sampleGroundHeight(x: number, z: number): number {
  let height = sampleFoothillHeight(x, z);

  for (let i = 0; i < WORLD_TIERS.length; i++) {
    const tier = WORLD_TIERS[i];
    if (x >= tier.minX && x <= tier.maxX && z >= tier.minZ && z <= tier.maxZ) {
      if (tier.elevation > height) {
        height = tier.elevation;
      }
    }
  }

  for (let i = 0; i < WORLD_RAMPS.length; i++) {
    const rampY = sampleRampHeight(WORLD_RAMPS[i], x, z);
    if (rampY !== null && rampY > height) {
      height = rampY;
    }
  }

  return height;
}

export function isInsideFieldPlot(
  plot: OverworldFieldPlotDef,
  x: number,
  z: number,
): boolean {
  if (plot.shape === 'circle') {
    const cx = (plot.minX + plot.maxX) * 0.5;
    const cz = (plot.minZ + plot.maxZ) * 0.5;
    const r = plot.radius ?? (plot.maxX - plot.minX) * 0.5;
    const dx = x - cx;
    const dz = z - cz;
    return dx * dx + dz * dz <= r * r;
  }
  return x >= plot.minX && x <= plot.maxX && z >= plot.minZ && z <= plot.maxZ;
}

export function getZoneNameAt(x: number, z: number): string {
  // 1. Check all 18 overworld fields first so field HUD banners are immediate and exact
  for (let i = 0; i < ALL_OVERWORLD_FIELDS.length; i++) {
    const plot = ALL_OVERWORLD_FIELDS[i];
    if (isInsideFieldPlot(plot, x, z)) {
      return plot.name;
    }
  }

  // 2. Check upper zone plateaus (highest elevation wins)
  let bestTier: MountainTierDef | null = null;
  for (let i = 0; i < WORLD_TIERS.length; i++) {
    const tier = WORLD_TIERS[i];
    if (x >= tier.minX && x <= tier.maxX && z >= tier.minZ && z <= tier.maxZ) {
      if (!bestTier || tier.elevation >= bestTier.elevation) {
        bestTier = tier;
      }
    }
  }
  if (bestTier) {
    return bestTier.name;
  }

  // 3. Starter Zone named sub-areas (Six-Hive Row anchored at origin Z = 0, slabs at Z = +14)
  if (x >= -114 && x <= 114 && z >= -10 && z <= 22) {
    return 'Six-Hive Row';
  }
  if (x >= 23 && x <= 46 && z >= -5 && z <= 7) {
    return 'Noob Shop Plaza';
  }
  if (x >= 57 && x <= 86 && z >= -41 && z <= -21) {
    return 'Blue HQ';
  }
  if (
    x >= WORLD_PLAYABLE_BOUNDS.minX &&
    x <= WORLD_PLAYABLE_BOUNDS.maxX &&
    z >= WORLD_PLAYABLE_BOUNDS.minZ &&
    z <= WORLD_PLAYABLE_BOUNDS.maxZ
  ) {
    return 'Starter Zone';
  }
  return 'Mountain Rim';
}

export function clampToPlayableBounds(
  x: number,
  z: number,
): { x: number; z: number } {
  const clampedX = Math.max(
    WORLD_PLAYABLE_BOUNDS.minX,
    Math.min(WORLD_PLAYABLE_BOUNDS.maxX, x),
  );
  const clampedZ = Math.max(
    WORLD_PLAYABLE_BOUNDS.minZ,
    Math.min(WORLD_PLAYABLE_BOUNDS.maxZ, z),
  );
  return { x: clampedX, z: clampedZ };
}

export function findNearestInteractiveLandmark(
  x: number,
  y: number,
  z: number,
): InteractiveLandmarkDef | null {
  let nearest: InteractiveLandmarkDef | null = null;
  let bestDistSq = Infinity;

  for (let i = 0; i < INTERACTIVE_LANDMARKS.length; i++) {
    const landmark = INTERACTIVE_LANDMARKS[i];
    const dy = Math.abs(y - landmark.y);
    if (dy > 8.0) continue;
    const dx = x - landmark.x;
    const dz = z - landmark.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= landmark.radius * landmark.radius && distSq < bestDistSq) {
      bestDistSq = distSq;
      nearest = landmark;
    }
  }

  return nearest;
}
