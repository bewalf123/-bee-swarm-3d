export interface MountainTierDef {
  id: string;
  name: string;
  requiredBees: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
  /** Optional underside Y for floating/overhanging deck slabs (undefined = solid rock to base). */
  baseY?: number;
  cliffColor: number;
  grassColor: number;
  /** When true, cap renders as solid un-textured material (e.g. bright yellow 5-Bee floor, tan stone, brown 20-Bee deck). */
  solidCap?: boolean;
  trimColor?: number;
  /** Provenance confidence from bss_world_reference.json ('low' marks estimated placeholders like Stump +96). */
  confidenceLevel?: 'high' | 'medium' | 'low';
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

export type CardinalSide = 'north' | 'south' | 'east' | 'west';

export interface OverhangSlopeDef {
  axis: 'x' | 'z';
  startCoord: number;
  endCoord: number;
  startY: number;
  endY: number;
}

/**
 * True 3D multi-floor volume (cave, building interior under rooftop deck, subterranean tunnel,
 * or under-lid chamber) with distinct lower floor, interior ceiling underside, and upper roof deck.
 */
export interface OverhangVolumeDef {
  id: string;
  name: string;
  zone: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Base lower floor elevation (used when `slope` is omitted, or as flat tail elevation). */
  floorY: number;
  /** Optional sloped interior floor (e.g., White Tunnel descending East +64 -> +1.7). */
  slope?: OverhangSlopeDef;
  /** Interior ceiling underside Y (or minimum clearance above sloped floor when `ceilingClearance` is set). */
  ceilingY: number;
  /** Optional dynamic headroom above a sloped floor (clamped <= ceilingY where covered by roof). */
  ceilingClearance?: number;
  /** Top deck elevation above the ceiling slab, or null if only an enclosed tunnel ceiling. */
  roofY: number | null;
  /** Optional sub-range where the roof/ceiling starts (e.g., White Tunnel open entry chute before ceiling). */
  roofedMinX?: number;
  /** Optional sub-range where the outer upper-terrace roof ends (e.g., White Tunnel exiting beneath 10-Bee deck). */
  roofDeckMaxX?: number;
  /** Sides left open as walkable entrances; all other sides generate solid wall colliders + meshes. */
  openSides: readonly CardinalSide[];
  floorColor: number;
  wallColor: number;
  ceilingColor: number;
  confidenceLevel: 'high' | 'medium' | 'low';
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
  referenceId: string;
  name: string;
  zone: string;
  requiredBees: number;
  fieldCategory: 'regular' | 'challenge';
  /** Detection trigger (`FlowerZone`) collider shape: always 'rect' for Stump Field (decoupled from oval flowers). */
  shape: 'rect' | 'circle';
  /** Visual/spawn tile mask shape (decouples Stump Field's 563-flower oval from its rectangular FlowerZone). */
  flowerMaskShape?: 'rect' | 'oval';
  flowerMaskRadiusX?: number;
  flowerMaskRadiusZ?: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius?: number;
  elevation: number;
  accentColor: number;
  theme: FieldTheme;
  nectar: 'Comforting' | 'Motivating' | 'Satisfying' | 'Refreshing' | 'Invigorating' | null;
  coordinateStatus: 'measured' | 'estimated';
  confidenceLevel: 'high' | 'medium' | 'low';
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
  | 'teleporter'
  | 'ticket_tent'
  | 'leaderboard'
  | 'portal'
  | 'landmark'
  | 'sub_place_return';

import {
  HIVE_SLOT_IDS,
  type HiveSlotId,
  WORLD_REFERENCE,
  getFieldReference,
  getLandmarkReference,
} from '../../data/worldReferenceLoader';
import { getCannonDef, getTeleporterDef } from './worldTransport';
import { getSubPlaceByEntryLandmark, type SubPlaceId } from './worldSubPlaces';

export { HIVE_SLOT_IDS, type HiveSlotId };

export interface InteractiveLandmarkDef {
  id: string;
  referenceId?: string;
  kind: InteractiveLandmarkKind;
  title: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  hiveIndex?: number;
  hiveSlotId?: HiveSlotId;
  requiredBees?: number;
  /** Travel axis passing through a progression gate arch ('z' = N/S passage, 'x' = E/W passage). */
  passAxis?: 'z' | 'x';
  category?: string;
  coordinateStatus?: 'measured' | 'estimated';
  confidenceLevel?: 'high' | 'medium' | 'low';
  isPlaceholderVolume?: boolean;
  subPlaceId?: SubPlaceId;
}

/**
 * Stage 1/2 (1:1 Roblox stud scale): playable overworld bounds derived from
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

function refFieldElev(id: string, fallback: number): number {
  return getFieldReference(id)?.elevation_threejs ?? fallback;
}

function refLandmarkElev(id: string, fallback: number): number {
  return getLandmarkReference(id)?.elevation_threejs ?? fallback;
}

/**
 * Stage 2 Canonical Asymmetric Mountain Terraces (1:1 Roblox studs),
 * driven directly by `WORLD_REFERENCE` (`src/data/bss_world_reference.json`):
 * - Starter Basin (Y = 0..1), Clover Plateau (+30), Brown Bear Ridge (+42)
 * - 5-Bee Terrace (+16, Panda Bear Ridge +31) climbing North (-Z)
 * - 10-Bee East Plateau (+64, Dapper +76, Stump +96 [low-conf], Science Bear +99)
 * - 15-Bee Dual-Tier West (Lower Rose/Red HQ +16..+24; Upper Cactus/Pumpkin/Pine +64..+69; Polar +115)
 * - 20-Bee East Wing (+2..+4) branching East (+X) immediately right of Noob Shop
 * - 25-Bee East-Offset Summit (+172..+180) centered on Mountain Top (X=+174, Z=-513)
 * - 30-Bee Northern Ascent (+176..+230) climbing North to Onett's Lid (+89.6, +230, -849.9)
 * - 35-Bee South/Southwest Cliff Terrace (+61.71..+128) behind the Hive Row
 */
export const WORLD_TIERS: readonly MountainTierDef[] = [
  // --- Zone 1: Starter Zone ---
  {
    id: 'tier_mushroom_pad',
    name: 'Starter Zone',
    requiredBees: 0,
    minX: -66.0,
    maxX: 74.0,
    minZ: -266.0,
    maxZ: -166.0,
    elevation: refFieldElev('mushroom_field', 1.0),
    cliffColor: 0xaba07e,
    grassColor: 0x56bd3e,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_starter_red_cannon_pad',
    name: 'Starter Zone',
    requiredBees: 0,
    minX: -152.0,
    maxX: -132.0,
    minZ: 4.0,
    maxZ: 22.0,
    elevation: refLandmarkElev('red_cannon', 13.0),
    cliffColor: 0xaba07e,
    grassColor: 0x8f96a0,
    solidCap: true,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_starter_slingshot_ledge',
    name: 'Starter Zone',
    requiredBees: 0,
    minX: 210.0,
    maxX: 230.0,
    minZ: -199.5,
    maxZ: -195.1,
    elevation: refLandmarkElev('slingshot', 12.0),
    cliffColor: 0xaba07e,
    grassColor: 0x58bf40,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_starter_blue_hq_roof',
    name: 'Blue HQ',
    requiredBees: 0,
    minX: 358.0,
    maxX: 416.0,
    minZ: -262.0,
    maxZ: -240.0,
    elevation: 22.0,
    baseY: 20.0,
    cliffColor: 0x1d4ed8,
    grassColor: 0x3b82f6,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_clover',
    name: 'Clover Plateau',
    requiredBees: 0,
    minX: 206.0,
    maxX: 346.0,
    minZ: -195.0,
    maxZ: -84.0,
    elevation: refFieldElev('clover_field', 30.0),
    cliffColor: 0xaba07e,
    grassColor: 0x58bf40,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_brown_bear',
    name: 'Brown Bear Ridge',
    requiredBees: 0,
    minX: 346.0,
    maxX: 418.0,
    minZ: -146.0,
    maxZ: -68.0,
    elevation: refLandmarkElev('brown_bear', 42.0),
    cliffColor: 0x9c9271,
    grassColor: 0x55b83e,
    confidenceLevel: 'high',
  },

  // --- Zone 2: 5-Bee Terrace (North -Z from Mushroom) ---
  {
    id: 'tier_5_bee',
    name: '5-Bee Zone',
    requiredBees: 5,
    minX: -128.0,
    maxX: 284.0,
    minZ: -402.0,
    maxZ: -274.0,
    elevation: refFieldElev('spider_field', 16.0),
    cliffColor: 0xaba07e,
    grassColor: 0xedd02f,
    solidCap: true,
    trimColor: 0xd9b81e,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_5_panda',
    name: '5-Bee Zone',
    requiredBees: 5,
    minX: 166.0,
    maxX: 246.0,
    minZ: -314.0,
    maxZ: -274.0,
    elevation: refLandmarkElev('panda_bear', 31.0),
    cliffColor: 0x9c9271,
    grassColor: 0x62bd49,
    confidenceLevel: 'high',
  },

  // --- Zone 3: 10-Bee East Plateau (+64, Dapper +76, Stump +96, Science +99) ---
  {
    id: 'tier_10_bee_main',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 230.0,
    maxX: 468.0,
    minZ: -592.0,
    maxZ: -414.0,
    elevation: refFieldElev('pineapple_patch', 64.0),
    cliffColor: 0x9c9271,
    grassColor: 0x47b834,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_10_bee_south_apron',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 288.0,
    maxX: 468.0,
    minZ: -414.0,
    maxZ: -358.0,
    elevation: refLandmarkElev('instant_conv_10', 64.0),
    cliffColor: 0x9c9271,
    grassColor: 0x47b834,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_10_dapper',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 406.0,
    maxX: 468.0,
    minZ: -476.0,
    maxZ: -424.0,
    elevation: refLandmarkElev('dapper_bear_shop', 76.0),
    cliffColor: 0x8a8268,
    grassColor: 0x8e8679,
    solidCap: true,
    confidenceLevel: 'low',
  },
  {
    id: 'tier_10_stump',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 468.0,
    maxX: 584.0,
    minZ: -568.0,
    maxZ: -446.0,
    elevation: refFieldElev('stump_field', 96.0),
    cliffColor: 0x7c5a3c,
    grassColor: 0x9b7653,
    solidCap: true,
    confidenceLevel: 'low',
  },
  {
    id: 'tier_10_science',
    name: '10-Bee Zone',
    requiredBees: 10,
    minX: 326.0,
    maxX: 404.0,
    minZ: -358.0,
    maxZ: -292.0,
    elevation: refLandmarkElev('science_bear', 99.0),
    cliffColor: 0x8f8567,
    grassColor: 0x949ba3,
    solidCap: true,
    confidenceLevel: 'high',
  },

  // --- Zone 4: 15-Bee Dual-Tier West (Lower Rose/Red HQ +16..+24; Upper +64..+115) ---
  {
    id: 'tier_15_lower_connector',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -158.0,
    maxX: -128.0,
    minZ: -322.0,
    maxZ: -274.0,
    elevation: refFieldElev('rose_field', 16.0),
    cliffColor: 0x9c9271,
    grassColor: 0x5ab840,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_15_lower_red',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -302.0,
    maxX: -158.0,
    minZ: -292.0,
    maxZ: -74.0,
    elevation: refFieldElev('rose_field', 16.0),
    cliffColor: 0x9c9271,
    grassColor: 0x4fb53b,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_15_robo_ledge',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -308.0,
    maxX: -260.0,
    minZ: -166.0,
    maxZ: -140.0,
    elevation: refLandmarkElev('robo_bear_shop', 24.0),
    cliffColor: 0x7b838e,
    grassColor: 0x9ba3ad,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_15_upper',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -316.0,
    maxX: -28.0,
    minZ: -578.0,
    maxZ: -392.0,
    elevation: refFieldElev('cactus_field', 64.0),
    cliffColor: 0x9c9271,
    grassColor: 0x45b532,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_15_east_apron',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -28.0,
    maxX: 16.0,
    minZ: -548.0,
    maxZ: -454.0,
    elevation: refFieldElev('cactus_field', 64.0),
    cliffColor: 0x9c9271,
    grassColor: 0x45b532,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_15_blue_cannon_cliff',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -222.0,
    maxX: -158.0,
    minZ: -378.0,
    maxZ: -292.0,
    elevation: refLandmarkElev('blue_cannon', 69.0),
    cliffColor: 0x8f8567,
    grassColor: 0x5cb846,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_15_polar',
    name: '15-Bee Zone',
    requiredBees: 15,
    minX: -28.0,
    maxX: 26.0,
    minZ: -454.0,
    maxZ: -392.0,
    elevation: refLandmarkElev('polar_bear', 115.0),
    cliffColor: 0x948b6e,
    grassColor: 0xc2b99b,
    solidCap: true,
    confidenceLevel: 'high',
  },

  // --- Zone 5: 20-Bee East Wing (East +X right of Noob Shop) ---
  {
    id: 'tier_20_bee_plaza',
    name: '20-Bee Zone',
    requiredBees: 20,
    minX: 224.0,
    maxX: 258.0,
    minZ: -62.0,
    maxZ: 20.0,
    elevation: refLandmarkElev('stinger_shop', 2.0),
    cliffColor: 0x6b533b,
    grassColor: 0x7d6347,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_20_ant_arena',
    name: '20-Bee Zone',
    requiredBees: 20,
    minX: 258.0,
    maxX: 396.0,
    minZ: -52.0,
    maxZ: 12.0,
    elevation: refFieldElev('ant_field', 4.0),
    cliffColor: 0x634b35,
    grassColor: 0x735b43,
    solidCap: true,
    confidenceLevel: 'medium',
  },

  // --- Zone 6: 25-Bee East-Offset Summit (Mountain Top X=+174, Z=-513, Y=+172) ---
  {
    id: 'tier_25_mountain_top',
    name: '25-Bee Zone',
    requiredBees: 25,
    minX: 88.0,
    maxX: 256.0,
    minZ: -582.0,
    maxZ: -434.0,
    elevation: refFieldElev('mountain_top_field', 172.0),
    cliffColor: 0x8e8569,
    grassColor: 0x56b640,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_25_ticket_ledge',
    name: '25-Bee Zone',
    requiredBees: 25,
    minX: 68.0,
    maxX: 108.0,
    minZ: -576.0,
    maxZ: -536.0,
    elevation: refLandmarkElev('ticket_shop_25', 180.0),
    cliffColor: 0x8a8268,
    grassColor: 0x9ea2a8,
    solidCap: true,
    confidenceLevel: 'high',
  },

  // --- Zone 7: 30-Bee Northern Ascent (+176..+230 to Onett's Lid, 0 fields) ---
  {
    id: 'tier_30_bear_gate_entry',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 112.0,
    maxX: 172.0,
    minZ: -618.0,
    maxZ: -582.0,
    elevation: refLandmarkElev('bear_gate', 176.0),
    cliffColor: 0x847b62,
    grassColor: 0x9ea2a8,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_30_nectar_terrace',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 98.0,
    maxX: 164.0,
    minZ: -670.0,
    maxZ: -632.0,
    elevation: refLandmarkElev('nectar_pot', 188.0),
    cliffColor: 0x847b62,
    grassColor: 0xc2b99b,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_30_mid_landing',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 18.0,
    maxX: 146.0,
    minZ: -802.0,
    maxZ: -700.0,
    elevation: refLandmarkElev('shadow_bear', 200.0),
    cliffColor: 0x7a725a,
    grassColor: 0xd4dbe3,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_30_lid_west_bridge',
    name: '30-Bee Zone',
    requiredBees: 30,
    minX: 18.0,
    maxX: 40.0,
    minZ: -866.0,
    maxZ: -834.0,
    elevation: refLandmarkElev('onett_npc', 230.0),
    baseY: 224.0,
    cliffColor: 0xc79e1c,
    grassColor: 0xf2cf2d,
    solidCap: true,
    confidenceLevel: 'high',
  },

  // --- Zone 8: 35-Bee South/Southwest Cliff Terrace (+61.71..+128 behind Hive Row) ---
  {
    id: 'tier_35_switchback_mid',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -244.0,
    maxX: -196.0,
    minZ: 24.0,
    maxZ: 74.0,
    elevation: 34.0,
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_35_gate_pad',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -154.0,
    maxX: -124.0,
    minZ: 56.0,
    maxZ: 76.0,
    elevation: refLandmarkElev('windy_bee_gate', 68.0),
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_35_coconut',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -222.0,
    maxX: -96.0,
    minZ: 76.0,
    maxZ: 182.0,
    elevation: refFieldElev('coconut_field', 68.0),
    cliffColor: 0xb6ae97,
    grassColor: 0xd8d2be,
    solidCap: true,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_35_crab_flank',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -86.0,
    maxX: -64.0,
    minZ: 132.0,
    maxZ: 176.0,
    elevation: refLandmarkElev('coconut_crab_plate', 61.71),
    cliffColor: 0xa89f88,
    grassColor: 0xcbc4ae,
    solidCap: true,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_35_spirit_petal',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -272.0,
    maxX: -222.0,
    minZ: 132.0,
    maxZ: 204.0,
    elevation: refLandmarkElev('spirit_bear', 76.0),
    cliffColor: 0xb6ae97,
    grassColor: 0xe3dfd3,
    solidCap: true,
    confidenceLevel: 'medium',
  },
  {
    id: 'tier_35_pepper',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -454.0,
    maxX: -308.0,
    minZ: 136.0,
    maxZ: 236.0,
    elevation: refFieldElev('pepper_patch', 120.0),
    cliffColor: 0xb08b72,
    grassColor: 0xd8d2be,
    solidCap: true,
    confidenceLevel: 'high',
  },
  {
    id: 'tier_35_wind_shrine',
    name: '35-Bee Zone',
    requiredBees: 35,
    minX: -492.0,
    maxX: -454.0,
    minZ: 152.0,
    maxZ: 218.0,
    elevation: refLandmarkElev('wind_shrine', 128.0),
    cliffColor: 0x99a3a8,
    grassColor: 0xdce2e6,
    solidCap: true,
    confidenceLevel: 'medium',
  },
] as const;

/**
 * Four Canonical True-3D Multi-Floor Overhang Volumes (Stage 2):
 * 1. King Beetle's Lair (Y = -1) directly beneath Clover Field (Y = +30)
 * 2. Star Hall (Y = +24) directly atop Noob Shop (Y = +0.6)
 * 3. White Tunnel descending East from instant_conv_10 (380, 64, -394) to Tunnel Bear (605.3, 1.7, -377.7)
 * 4. Shadow Bear ledge (Y = +200) directly beneath Onett's Giant Honeycomb Lid (Y = +230)
 */
export const WORLD_OVERHANGS: readonly OverhangVolumeDef[] = [
  {
    id: 'king_beetle_lair',
    name: "King Beetle's Lair",
    zone: 'Starter Zone',
    minX: 244.0,
    maxX: 336.0,
    minZ: -200.0,
    maxZ: -120.0,
    floorY: refLandmarkElev('king_beetle_lair', -1.0),
    ceilingY: 22.0,
    roofY: refFieldElev('clover_field', 30.0),
    openSides: ['north'],
    floorColor: 0x26342a,
    wallColor: 0x2f4d34,
    ceilingColor: 0x3b4a3e,
    confidenceLevel: 'high',
  },
  {
    id: 'star_hall_overhang',
    name: 'Star Hall & Noob Shop',
    zone: 'Starter Zone',
    minX: 156.0,
    maxX: 212.0,
    minZ: -62.0,
    maxZ: -14.0,
    floorY: refLandmarkElev('noob_shop', 0.6),
    ceilingY: 20.0,
    roofY: refLandmarkElev('star_hall', 24.0),
    openSides: ['west', 'south'],
    floorColor: 0x5c6638,
    wallColor: 0x4f5a30,
    ceilingColor: 0xf0d235,
    confidenceLevel: 'medium',
  },
  {
    id: 'white_tunnel',
    name: 'White Tunnel (Tunnel Bear)',
    zone: '10-Bee Zone',
    minX: 380.0,
    maxX: 626.0,
    minZ: -406.0,
    maxZ: -366.0,
    floorY: refLandmarkElev('tunnel_bear_tunnel', 1.7),
    slope: {
      axis: 'x',
      startCoord: 380.0,
      endCoord: 590.0,
      startY: refLandmarkElev('instant_conv_10', 64.0),
      endY: refLandmarkElev('tunnel_bear_tunnel', 1.7),
    },
    ceilingY: 60.0,
    ceilingClearance: 20.0,
    roofY: refLandmarkElev('instant_conv_10', 64.0),
    roofedMinX: 424.0,
    roofDeckMaxX: 468.0,
    openSides: ['west'],
    floorColor: 0xe8edf2,
    wallColor: 0xf4f7fa,
    ceilingColor: 0xdde4ec,
    confidenceLevel: 'high',
  },
  {
    id: 'shadow_bear_under_onett',
    name: "Shadow Bear & Onett's Lid",
    zone: '30-Bee Zone',
    minX: 40.0,
    maxX: 140.0,
    minZ: -898.0,
    maxZ: -802.0,
    floorY: refLandmarkElev('shadow_bear', 200.0),
    ceilingY: 224.0,
    roofY: refLandmarkElev('onett_npc', 230.0),
    openSides: ['south', 'west', 'east'],
    floorColor: 0x2c303a,
    wallColor: 0x232730,
    ceilingColor: 0xf2cf2d,
    confidenceLevel: 'high',
  },
] as const;

/**
 * Canonical 1:1 Roblox stud walkable ramps & staircases connecting all 8 elevation zones.
 * Every ramp matches its start/end terrace elevations monotonically with gentle climb slopes.
 */
export const WORLD_RAMPS: readonly WorldRampDef[] = [
  // Starter Hive Row West -> Red Cannon Pad (+0 -> +13)
  {
    id: 'ramp_hive_to_red_cannon',
    axis: 'z',
    centerX: -142.0,
    width: 14.0,
    startZ: -12.0,
    endZ: 4.0,
    startY: 0.0,
    endY: 13.0,
    deckColor: 0x9ea2a8,
    curbColor: 0x7a7f87,
  },
  // Starter Basin -> Slingshot Ledge beside Blue Flower below Clover (+0 -> +12)
  {
    id: 'ramp_starter_to_slingshot',
    axis: 'x',
    centerX: 202.0,
    centerZ: -197.3,
    width: 4.4,
    startX: 194.0,
    endX: 210.0,
    startZ: -199.5,
    endZ: -195.1,
    startY: 0.0,
    endY: 12.0,
    deckColor: 0x58bf40,
    curbColor: 0x3b9129,
  },
  // Starter -> Clover Plateau (+0 -> +30)
  {
    id: 'ramp_starter_to_clover',
    axis: 'x',
    centerX: 177.0,
    centerZ: -140.0,
    width: 16.0,
    startX: 148.0,
    endX: 206.0,
    startZ: -148.0,
    endZ: -132.0,
    startY: 0.0,
    endY: 30.0,
    deckColor: 0x58bf40,
    curbColor: 0x3b9129,
  },
  // Clover Plateau -> Brown Bear Ridge (+30 -> +42)
  {
    id: 'ramp_clover_to_brown_bear',
    axis: 'x',
    centerX: 336.0,
    centerZ: -104.0,
    width: 14.0,
    startX: 326.0,
    endX: 346.0,
    startZ: -111.0,
    endZ: -97.0,
    startY: 30.0,
    endY: 42.0,
    deckColor: 0x58bf40,
    curbColor: 0x3b9129,
  },
  // Starter Mushroom -> 5-Bee Basic Bee Gate (+1 -> +16)
  {
    id: 'ramp_0_to_5_basic_gate',
    axis: 'z',
    centerX: 25.0,
    width: 16.0,
    startZ: -250.0,
    endZ: -274.0,
    startY: 1.0,
    endY: 16.0,
    deckColor: 0xedd02f,
    curbColor: 0xc9ab1a,
  },
  // 5-Bee Terrace -> Panda Bear Ridge (+16 -> +31)
  {
    id: 'ramp_5_to_panda',
    axis: 'x',
    centerX: 153.0,
    centerZ: -296.0,
    width: 14.0,
    startX: 140.0,
    endX: 166.0,
    startZ: -303.0,
    endZ: -289.0,
    startY: 16.0,
    endY: 31.0,
    deckColor: 0xedd02f,
    curbColor: 0xc9ab1a,
  },
  // 5-Bee East (beside Bamboo) -> 10-Bee Brave Bee Gate (+16 -> +64)
  {
    id: 'ramp_5_to_10_brave_gate',
    axis: 'z',
    centerX: 276.0,
    width: 14.0,
    startZ: -342.0,
    endZ: -414.0,
    startY: 16.0,
    endY: 64.0,
    deckColor: 0xd94848,
    curbColor: 0xa82e2e,
  },
  // 10-Bee Main -> Dapper Bear Nook (+64 -> +76)
  {
    id: 'ramp_10_to_dapper',
    axis: 'x',
    centerX: 395.0,
    centerZ: -450.0,
    width: 14.0,
    startX: 384.0,
    endX: 406.0,
    startZ: -457.0,
    endZ: -443.0,
    startY: 64.0,
    endY: 76.0,
    deckColor: 0x9d947b,
    curbColor: 0x7a725d,
  },
  // Dapper Bear Nook -> Stump Field Plateau (+76 -> +96)
  {
    id: 'ramp_dapper_to_stump',
    axis: 'x',
    centerX: 451.0,
    centerZ: -462.0,
    width: 14.0,
    startX: 434.0,
    endX: 468.0,
    startZ: -469.0,
    endZ: -455.0,
    startY: 76.0,
    endY: 96.0,
    deckColor: 0x8b6340,
    curbColor: 0x69492c,
  },
  // 10-Bee South Apron -> Science Bear & Yellow Cannon Ledge (+64 -> +99)
  {
    id: 'ramp_10_to_science',
    axis: 'z',
    centerX: 338.0,
    width: 14.0,
    startZ: -414.0,
    endZ: -358.0,
    startY: 64.0,
    endY: 99.0,
    deckColor: 0x9da3aa,
    curbColor: 0x7b828a,
  },
  // 5-Bee West -> 15-Bee Upper Shelf / Honey Bee Gate (+16 -> +64)
  {
    id: 'ramp_5_to_15_honey_gate',
    axis: 'z',
    centerX: -122.0,
    width: 12.0,
    startZ: -320.0,
    endZ: -392.0,
    startY: 16.0,
    endY: 64.0,
    deckColor: 0x4b87d6,
    curbColor: 0x3569b0,
  },
  // 15-Bee Upper -> Blue Cannon Cliff Overlook (+64 -> +69)
  {
    id: 'ramp_15_to_blue_cannon',
    axis: 'z',
    centerX: -189.0,
    width: 14.0,
    startZ: -392.0,
    endZ: -378.0,
    startY: 64.0,
    endY: 69.0,
    deckColor: 0x5cb846,
    curbColor: 0x3f8f2d,
  },
  // 15-Bee Lower Rose/Red Shelf -> Robo Bear Shop Ledge (+16 -> +24)
  {
    id: 'ramp_rose_to_robo',
    axis: 'x',
    centerX: -252.0,
    centerZ: -158.0,
    width: 12.0,
    startX: -244.0,
    endX: -260.0,
    startZ: -164.0,
    endZ: -152.0,
    startY: 16.0,
    endY: 24.0,
    deckColor: 0x8d9196,
    curbColor: 0x6c7075,
  },
  // 15-Bee Upper East Apron -> Polar Bear Ridge (+64 -> +115)
  {
    id: 'ramp_15_to_polar',
    axis: 'z',
    centerX: -6.0,
    width: 16.0,
    startZ: -526.0,
    endZ: -454.0,
    startY: 64.0,
    endY: 115.0,
    deckColor: 0x8d9196,
    curbColor: 0x6c7075,
  },
  // Polar Bear Ridge -> 25-Bee Mountain Top / Lion Bee Gate (+115 -> +172)
  {
    id: 'ramp_polar_to_25_lion_gate',
    axis: 'x',
    centerX: 49.0,
    centerZ: -444.0,
    width: 16.0,
    startX: 10.0,
    endX: 88.0,
    startZ: -452.0,
    endZ: -436.0,
    startY: 115.0,
    endY: 172.0,
    deckColor: 0x8d9196,
    curbColor: 0x6c7075,
  },
  // 25-Bee Mountain Top -> 25-Bee Ticket Shop Rim (+172 -> +180)
  {
    id: 'ramp_25_to_ticket_shop',
    axis: 'x',
    centerX: 115.0,
    centerZ: -554.0,
    width: 14.0,
    startX: 122.0,
    endX: 108.0,
    startZ: -561.0,
    endZ: -547.0,
    startY: 172.0,
    endY: 180.0,
    deckColor: 0x9ea2a8,
    curbColor: 0x7a7f87,
  },
  // Starter East (beside Noob Shop) -> 20-Bee Ant Gate Plaza (+0 -> +2)
  {
    id: 'ramp_0_to_20_ant_gate',
    axis: 'x',
    centerX: 220.0,
    centerZ: -25.0,
    width: 14.0,
    startX: 216.0,
    endX: 224.0,
    startZ: -32.0,
    endZ: -18.0,
    startY: 0.0,
    endY: 2.0,
    deckColor: 0x8a6d4f,
    curbColor: 0x6b533b,
  },
  // 20-Bee Plaza -> Ant Challenge Field (+2 -> +4)
  {
    id: 'ramp_20_plaza_to_ant',
    axis: 'x',
    centerX: 254.0,
    centerZ: -22.0,
    width: 14.0,
    startX: 250.0,
    endX: 258.0,
    startZ: -29.0,
    endZ: -15.0,
    startY: 2.0,
    endY: 4.0,
    deckColor: 0x7d6347,
    curbColor: 0x5c4630,
  },
  // 25-Bee Mountain Top -> 30-Bee Bear Gate Entry (+172 -> +176)
  {
    id: 'ramp_25_to_30_entry',
    axis: 'z',
    centerX: 140.0,
    width: 18.0,
    startZ: -574.0,
    endZ: -582.0,
    startY: 172.0,
    endY: 176.0,
    deckColor: 0x9ea2a8,
    curbColor: 0x7a7f87,
  },
  // 30-Bee Bear Gate -> Nectar Pot Terrace (+176 -> +188)
  {
    id: 'ramp_30_gate_to_nectar',
    axis: 'z',
    centerX: 132.0,
    width: 18.0,
    startZ: -614.0,
    endZ: -632.0,
    startY: 176.0,
    endY: 188.0,
    deckColor: 0xb8c0ca,
    curbColor: 0x8e98a4,
  },
  // 30-Bee Nectar Pot Terrace -> Shadow Bear Level Landing (+188 -> +200)
  {
    id: 'ramp_30_nectar_to_mid',
    axis: 'z',
    centerX: 114.0,
    width: 18.0,
    startZ: -670.0,
    endZ: -700.0,
    startY: 188.0,
    endY: 200.0,
    deckColor: 0xcad2dc,
    curbColor: 0x94a3b8,
  },
  // 30-Bee Shadow Bear Landing -> Onett's Giant Honeycomb Lid (+200 -> +230)
  {
    id: 'ramp_30_to_onett_lid',
    axis: 'z',
    centerX: 29.0,
    width: 16.0,
    startZ: -784.0,
    endZ: -834.0,
    startY: 200.0,
    endY: 230.0,
    deckColor: 0xf2cf2d,
    curbColor: 0xc9ab1a,
  },
  // Starter South-West -> 35-Bee Switchback Mid Landing (+0 -> +34)
  {
    id: 'ramp_0_to_35_lower',
    axis: 'x',
    centerX: -168.0,
    centerZ: 34.0,
    width: 16.0,
    startX: -140.0,
    endX: -196.0,
    startZ: 26.0,
    endZ: 42.0,
    startY: 0.0,
    endY: 34.0,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee Switchback Mid -> Windy Bee Gate / Coconut Plateau (+34 -> +68)
  {
    id: 'ramp_35_mid_to_gate',
    axis: 'x',
    centerX: -178.0,
    centerZ: 65.0,
    width: 16.0,
    startX: -206.0,
    endX: -150.0,
    startZ: 57.0,
    endZ: 73.0,
    startY: 34.0,
    endY: 68.0,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee Coconut Crab Flank (+61.71) <-> Coconut Field Plateau (+68)
  {
    id: 'ramp_coconut_to_crab_flank',
    axis: 'x',
    centerX: -91.0,
    centerZ: 154.0,
    width: 14.0,
    startX: -86.0,
    endX: -96.0,
    startZ: 147.0,
    endZ: 161.0,
    startY: 61.71,
    endY: 68.0,
    deckColor: 0xcbc4ae,
    curbColor: 0xa89f88,
  },
  // 35-Bee Coconut Plateau -> Spirit Bear & Petal Shop (+68 -> +76)
  {
    id: 'ramp_coconut_to_spirit',
    axis: 'x',
    centerX: -215.0,
    centerZ: 176.0,
    width: 12.0,
    startX: -208.0,
    endX: -222.0,
    startZ: 170.0,
    endZ: 182.0,
    startY: 68.0,
    endY: 76.0,
    deckColor: 0xe3dfd3,
    curbColor: 0xb6ae97,
  },
  // 35-Bee Spirit Bear Alcove -> Pepper Patch Plateau (+76 -> +120)
  {
    id: 'ramp_spirit_to_pepper',
    axis: 'x',
    centerX: -279.0,
    centerZ: 174.0,
    width: 14.0,
    startX: -250.0,
    endX: -308.0,
    startZ: 167.0,
    endZ: 181.0,
    startY: 76.0,
    endY: 120.0,
    deckColor: 0xd4ceba,
    curbColor: 0xb2ab95,
  },
  // 35-Bee Pepper Patch -> Wind Shrine Ridge (+120 -> +128)
  {
    id: 'ramp_pepper_to_shrine',
    axis: 'x',
    centerX: -448.0,
    centerZ: 185.0,
    width: 16.0,
    startX: -442.0,
    endX: -454.0,
    startZ: 177.0,
    endZ: 193.0,
    startY: 120.0,
    endY: 128.0,
    deckColor: 0xcbd5df,
    curbColor: 0x9aa8b6,
  },
] as const;

const ZONE_DISPLAY_NAME_BY_REF_ID: Readonly<Record<string, string>> = {
  starter_zone: 'Starter Zone',
  '5_bee_zone': '5-Bee Zone',
  '10_bee_zone': '10-Bee Zone',
  '15_bee_zone': '15-Bee Zone',
  '20_bee_zone': '20-Bee Zone',
  '25_bee_zone': '25-Bee Zone',
  '30_bee_zone': '30-Bee Zone',
  '35_bee_zone': '35-Bee Zone',
};

function buildOverworldFieldFromReference(spec: {
  id: FieldTheme;
  referenceId: string;
  accentColor: number;
  fallbackStuds?: { w: number; d: number };
  flowerMaskShape?: 'rect' | 'oval';
  flowerMaskRadiusX?: number;
  flowerMaskRadiusZ?: number;
}): OverworldFieldPlotDef {
  const ref = getFieldReference(spec.referenceId);
  if (!ref || !ref.coordinates_threejs || ref.elevation_threejs === null) {
    throw new Error(`Missing canonical overworld field reference '${spec.referenceId}'.`);
  }
  const dims = ref.dimensions_studs ?? spec.fallbackStuds;
  if (!dims) {
    throw new Error(`Missing stud dimensions for field reference '${spec.referenceId}'.`);
  }
  const cx = ref.coordinates_threejs.x;
  const cz = ref.coordinates_threejs.z;
  const halfW = dims.w * 0.5;
  const halfD = dims.d * 0.5;
  const isOvalMask = spec.flowerMaskShape === 'oval';

  return {
    id: spec.id,
    referenceId: ref.id,
    name: ref.name,
    zone: ZONE_DISPLAY_NAME_BY_REF_ID[ref.zone] ?? ref.zone,
    requiredBees: ref.required_bees,
    fieldCategory: ref.category === 'challenge_field' ? 'challenge' : 'regular',
    // Stump Field uses a rectangular FlowerZone trigger collider decoupled from its 563-flower oval mask
    shape: 'rect',
    flowerMaskShape: isOvalMask ? 'oval' : 'rect',
    ...(isOvalMask
      ? {
          flowerMaskRadiusX: spec.flowerMaskRadiusX ?? halfW,
          flowerMaskRadiusZ: spec.flowerMaskRadiusZ ?? halfD,
        }
      : {}),
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
    elevation: ref.elevation_threejs,
    accentColor: spec.accentColor,
    theme: spec.id,
    nectar: ref.nectar,
    coordinateStatus: ref.coordinate_status === 'measured' ? 'measured' : 'estimated',
    confidenceLevel: ref.confidence_level,
  };
}

/**
 * All 17 regular open-world fields + 1 enclosed Ant Challenge Field (18 overworld beds),
 * bound directly to `WORLD_REFERENCE` (`src/data/bss_world_reference.json`) at 1:1 Roblox studs
 * (`4.0 × 4.0` studs per flower tile).
 */
export const ALL_OVERWORLD_FIELDS: readonly OverworldFieldPlotDef[] = [
  // Starter Zone (5 regular fields)
  buildOverworldFieldFromReference({ id: 'dandelion', referenceId: 'dandelion_field', accentColor: 0xffffff }),
  buildOverworldFieldFromReference({ id: 'sunflower', referenceId: 'sunflower_field', accentColor: 0xfacc15 }),
  buildOverworldFieldFromReference({ id: 'mushroom', referenceId: 'mushroom_field', accentColor: 0xe53935 }),
  buildOverworldFieldFromReference({ id: 'blue_flower', referenceId: 'blue_flower_field', accentColor: 0x2979ff }),
  buildOverworldFieldFromReference({ id: 'clover', referenceId: 'clover_field', accentColor: 0x4ade80 }),
  // 5-Bee Zone (3 regular fields)
  buildOverworldFieldFromReference({ id: 'spider', referenceId: 'spider_field', accentColor: 0xf8fafc }),
  buildOverworldFieldFromReference({ id: 'strawberry', referenceId: 'strawberry_field', accentColor: 0xef4444 }),
  buildOverworldFieldFromReference({ id: 'bamboo', referenceId: 'bamboo_field', accentColor: 0x3b82f6 }),
  // 10-Bee Zone (2 regular fields; Stump decouples 563-flower oval mask from 108x108 rectangular FlowerZone)
  buildOverworldFieldFromReference({ id: 'pineapple', referenceId: 'pineapple_patch', accentColor: 0xfde047 }),
  buildOverworldFieldFromReference({
    id: 'stump',
    referenceId: 'stump_field',
    accentColor: 0x38bdf8,
    fallbackStuds: { w: 108, d: 108 },
    flowerMaskShape: 'oval',
    flowerMaskRadiusX: 56.0,
    flowerMaskRadiusZ: 51.75,
  }),
  // 15-Bee Zone (4 regular fields; Rose on lower +16 shelf, Cactus/Pumpkin/Pine on upper +64 shelf)
  buildOverworldFieldFromReference({ id: 'cactus', referenceId: 'cactus_field', accentColor: 0x86efac }),
  buildOverworldFieldFromReference({ id: 'pumpkin', referenceId: 'pumpkin_patch', accentColor: 0xf97316 }),
  buildOverworldFieldFromReference({ id: 'pine_tree', referenceId: 'pine_tree_forest', accentColor: 0x2563eb }),
  buildOverworldFieldFromReference({ id: 'rose', referenceId: 'rose_field', accentColor: 0xdc2626 }),
  // 25-Bee Zone (1 regular field, East-offset summit at X=+174, Z=-513, Y=+172)
  buildOverworldFieldFromReference({ id: 'mountain_top', referenceId: 'mountain_top_field', accentColor: 0xef4444 }),
  // 35-Bee Zone (2 regular fields, South/Southwest behind Hive Row)
  buildOverworldFieldFromReference({ id: 'coconut', referenceId: 'coconut_field', accentColor: 0xf8fafc }),
  buildOverworldFieldFromReference({ id: 'pepper', referenceId: 'pepper_patch', accentColor: 0xdc2626 }),
  // 20-Bee Enclosed Challenge Field (East +X right of Noob Shop)
  buildOverworldFieldFromReference({ id: 'ant', referenceId: 'ant_field', accentColor: 0x84cc16 }),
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

const _hiveHubPortalRef = getLandmarkReference('hive_hub_portal')?.coordinates_threejs ?? { x: 270, y: 2, z: -5 };
const _retroPortalRef = getLandmarkReference('retro_swarm_portal')?.coordinates_threejs ?? { x: 420, y: 76, z: -455 };

/**
 * Separate instanced / portal fields (NOT placed on the continuous overworld terrain).
 * Completes the 23/23 canonical fields (17 regular + 1 Ant + 5 instanced = 23) with
 * legacy retro_yellow_brick / retro_green_brick naming drift resolved cleanly to WORLD_REFERENCE.
 */
export const PORTAL_INSTANCED_FIELDS: readonly PortalInstancedFieldDef[] = [
  {
    id: 'hub_field',
    name: 'Hub Field',
    portalId: 'hive_hub_portal',
    portalName: 'Hive Hub Portal',
    portalX: _hiveHubPortalRef.x,
    portalY: _hiveHubPortalRef.y,
    portalZ: _hiveHubPortalRef.z,
    zone: '20-Bee Zone',
  },
  {
    id: 'mixed_brick_field',
    name: 'Mixed Brick Field',
    portalId: 'retro_swarm_portal',
    portalName: 'Retro Swarm Challenge Portal',
    portalX: _retroPortalRef.x,
    portalY: _retroPortalRef.y,
    portalZ: _retroPortalRef.z,
    zone: '10-Bee Zone',
  },
  {
    id: 'blue_brick_field',
    name: 'Blue Brick Field',
    portalId: 'retro_swarm_portal',
    portalName: 'Retro Swarm Challenge Portal',
    portalX: _retroPortalRef.x,
    portalY: _retroPortalRef.y,
    portalZ: _retroPortalRef.z,
    zone: '10-Bee Zone',
  },
  {
    id: 'red_brick_field',
    name: 'Red Brick Field',
    portalId: 'retro_swarm_portal',
    portalName: 'Retro Swarm Challenge Portal',
    portalX: _retroPortalRef.x,
    portalY: _retroPortalRef.y,
    portalZ: _retroPortalRef.z,
    zone: '10-Bee Zone',
  },
  {
    id: 'white_brick_field',
    name: 'White Brick Field',
    portalId: 'retro_swarm_portal',
    portalName: 'Retro Swarm Challenge Portal',
    portalX: _retroPortalRef.x,
    portalY: _retroPortalRef.y,
    portalZ: _retroPortalRef.z,
    zone: '10-Bee Zone',
  },
] as const;

export interface CanonicalLandmarkRecord {
  readonly id: string;
  readonly name: string;
  readonly zone: string;
  readonly category: string;
  readonly requiredBees: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly coordinateStatus: 'measured' | 'estimated';
  readonly confidenceLevel: 'high' | 'medium' | 'low';
  readonly isPlaceholderVolume: boolean;
  readonly notes?: string;
}

/**
 * Complete 63-landmark canonical registry derived 1-to-1 from `WORLD_REFERENCE.landmarks`
 * (`src/data/bss_world_reference.json`). Zero invented 40+ bee content; estimated / low-confidence
 * landmarks carry `isPlaceholderVolume: true` so rendering and inspection stay honest.
 */
export const CANONICAL_LANDMARKS: readonly CanonicalLandmarkRecord[] =
  WORLD_REFERENCE.landmarks.map((lm) => {
    const c = lm.coordinates_threejs ?? { x: 0, y: 0, z: 0 };
    const status: 'measured' | 'estimated' =
      lm.coordinate_status === 'measured' ? 'measured' : 'estimated';
    return {
      id: lm.id,
      name: lm.name,
      zone: ZONE_DISPLAY_NAME_BY_REF_ID[lm.zone] ?? lm.zone,
      category: lm.category,
      requiredBees: lm.required_bees,
      x: c.x,
      y: c.y,
      z: c.z,
      coordinateStatus: status,
      confidenceLevel: lm.confidence_level,
      isPlaceholderVolume: status === 'estimated' || lm.confidence_level !== 'high',
      notes: `${lm.name} (${lm.category}) — ${ZONE_DISPLAY_NAME_BY_REF_ID[lm.zone] ?? lm.zone}, faces ${lm.orientation}.`,
    };
  });

/**
 * Auto-generated solid perimeter wall & roof-slab AABB colliders for all 4 canonical
 * multi-floor overhangs (leaving `openSides` unobstructed for player & camera entry).
 */
export const WORLD_OVERHANG_COLLIDERS: readonly AabbCollider[] = WORLD_OVERHANGS.flatMap(
  (ov): AabbCollider[] => {
    const wallT = 2.0;
    const baseWallMinY = ov.slope
      ? Math.min(ov.slope.startY, ov.slope.endY)
      : ov.floorY;
    const wallTopY = ov.roofY !== null ? ov.roofY : ov.ceilingY;
    const boxes: AabbCollider[] = [];

    if (!ov.openSides.includes('north')) {
      boxes.push({
        id: `${ov.id}_wall_north`,
        minX: ov.minX,
        maxX: ov.maxX,
        minZ: ov.minZ - wallT,
        maxZ: ov.minZ,
        minY: baseWallMinY,
        maxY: wallTopY,
        blocksCamera: true,
      });
    }
    if (!ov.openSides.includes('south')) {
      boxes.push({
        id: `${ov.id}_wall_south`,
        minX: ov.minX,
        maxX: ov.maxX,
        minZ: ov.maxZ,
        maxZ: ov.maxZ + wallT,
        minY: baseWallMinY,
        maxY: wallTopY,
        blocksCamera: true,
      });
    }
    if (!ov.openSides.includes('west')) {
      boxes.push({
        id: `${ov.id}_wall_west`,
        minX: ov.minX - wallT,
        maxX: ov.minX,
        minZ: ov.minZ,
        maxZ: ov.maxZ,
        minY: baseWallMinY,
        maxY: wallTopY,
        blocksCamera: true,
      });
    }
    if (!ov.openSides.includes('east')) {
      boxes.push({
        id: `${ov.id}_wall_east`,
        minX: ov.maxX,
        maxX: ov.maxX + wallT,
        minZ: ov.minZ,
        maxZ: ov.maxZ,
        minY: baseWallMinY,
        maxY: wallTopY,
        blocksCamera: true,
      });
    }
    if (ov.roofY !== null) {
      boxes.push({
        id: `${ov.id}_ceiling_slab`,
        minX: ov.roofedMinX ?? ov.minX,
        maxX: ov.roofDeckMaxX ?? ov.maxX,
        minZ: ov.minZ,
        maxZ: ov.maxZ,
        minY: ov.ceilingY,
        maxY: ov.roofY,
        blocksCamera: true,
      });
    }
    return boxes;
  },
);

/**
 * Solid canonical 1:1 Roblox stud world AABB colliders shared by player physics AND
 * follow-camera wall pull-in (strictly clear of all 18 canonical flower fields and ramps).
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
  // Starter Basic Egg Shop kiosk (-38.8, 0.6, -88.6) dead center in Sunflower-Dandelion corridor
  {
    id: 'basic_egg_shop',
    minX: -45.0,
    maxX: -32.6,
    minZ: -94.0,
    maxZ: -83.0,
    minY: 0,
    maxY: 12.0,
    blocksCamera: false,
  },
  // Starter Honey Dispenser (142.8, 1.0, -12.4) at East end of Hive Row
  {
    id: 'honey_dispenser',
    minX: 138.0,
    maxX: 147.6,
    minZ: -17.0,
    maxZ: -7.8,
    minY: 0,
    maxY: 11.0,
    blocksCamera: false,
  },
  // Starter Top Honeymakers Leaderboard (122, 0, -22) flanking East Hive Row
  {
    id: 'leaderboard_frame',
    minX: 119.0,
    maxX: 125.0,
    minZ: -25.0,
    maxZ: -19.0,
    minY: 0,
    maxY: 14.0,
    blocksCamera: false,
  },
  // Starter Mother Bear Striped Tent (-160, 0, -145) West of Sunflower Field (minX=-150)
  {
    id: 'mother_bear_tent',
    minX: -178.0,
    maxX: -154.0,
    minZ: -156.0,
    maxZ: -134.0,
    minY: 0,
    maxY: 14.0,
    blocksCamera: true,
  },
  // Starter Ticket Tent (-175, 0, 5) West of Red Cannon pad
  {
    id: 'ticket_tent',
    minX: -186.0,
    maxX: -164.0,
    minZ: -5.0,
    maxZ: 15.0,
    minY: 0,
    maxY: 14.0,
    blocksCamera: true,
  },
  // Starter Blue HQ glass hall behind front doorway & Blue HQ Teleporter (390, 0, -234)
  {
    id: 'blue_hq',
    minX: 398.0,
    maxX: 424.0,
    minZ: -256.0,
    maxZ: -212.0,
    minY: 0,
    maxY: 22.0,
    blocksCamera: true,
  },
  // 10-Bee Pro Shop (263, 65, -493) West of Pineapple Patch, clear of Slingshot landing plaza
  {
    id: 'pro_shop',
    minX: 256.5,
    maxX: 268.0,
    minZ: -508.0,
    maxZ: -478.0,
    minY: 64.0,
    maxY: 86.0,
    blocksCamera: true,
  },
  // 15-Bee Lower Red HQ barn South of front courtyard & Red HQ Teleporter (-236, 16, -116)
  {
    id: 'red_hq',
    minX: -258.0,
    maxX: -214.0,
    minZ: -110.0,
    maxZ: -86.0,
    minY: 16.0,
    maxY: 42.0,
    blocksCamera: true,
  },
  // 15-Bee Upper Badge Bearer's Guild (-235, 64, -415) with Mythic Meteor Summoner on roof
  {
    id: 'badge_guild',
    minX: -256.0,
    maxX: -214.0,
    minZ: -434.0,
    maxZ: -396.0,
    minY: 64.0,
    maxY: 92.0,
    blocksCamera: true,
  },
  // 25-Bee Mountain Top Shop (245, 172, -525) East of Mountain Top Field (maxX=222)
  {
    id: 'mountain_top_shop',
    minX: 234.0,
    maxX: 254.0,
    minZ: -546.0,
    maxZ: -504.0,
    minY: 172.0,
    maxY: 196.0,
    blocksCamera: true,
  },
  ...WORLD_OVERHANG_COLLIDERS,
] as const;

function buildGateLandmarkFromRef(spec: {
  id: string;
  referenceId: string;
  title: string;
  requiredBees: number;
  passAxis: 'z' | 'x';
  yOverride?: number;
  radius?: number;
}): InteractiveLandmarkDef {
  const ref = getLandmarkReference(spec.referenceId);
  if (!ref || !ref.coordinates_threejs) {
    throw new Error(`Missing canonical gate landmark '${spec.referenceId}' in WORLD_REFERENCE.`);
  }
  return {
    id: spec.id,
    referenceId: ref.id,
    kind: 'bee_gate',
    title: spec.title,
    x: ref.coordinates_threejs.x,
    y: spec.yOverride ?? ref.coordinates_threejs.y,
    z: ref.coordinates_threejs.z,
    radius: spec.radius ?? 12.0,
    requiredBees: spec.requiredBees,
    passAxis: spec.passAxis,
    category: ref.category,
    coordinateStatus: ref.coordinate_status === 'measured' ? 'measured' : 'estimated',
    confidenceLevel: ref.confidence_level,
    isPlaceholderVolume: ref.coordinate_status !== 'measured',
  };
}

const _redCannon = getCannonDef('red_cannon');
const _slingshot = getCannonDef('slingshot');
const _yellowCannon = getCannonDef('yellow_cannon');
const _blueCannon = getCannonDef('blue_cannon');
const _blueHqTp = getTeleporterDef('blue_hq_teleporter');
const _redHqTp = getTeleporterDef('red_hq_teleporter');

/** Specific landmark IDs already mapped to specialized interactive kinds or sub-place portals. */
const SPECIALIZED_LANDMARK_REF_IDS = new Set<string>([
  'hive_row_array',
  'red_cannon',
  'slingshot',
  'yellow_cannon',
  'blue_cannon',
  'basic_bee_gate',
  'brave_bee_gate',
  'honey_bee_gate',
  'ant_gate',
  'lion_bee_gate',
  'bear_gate',
  'windy_bee_gate',
]);

const LANDMARK_KIND_BY_REF_ID: Readonly<Record<string, InteractiveLandmarkKind>> = {
  black_bear: 'black_bear',
  mother_bear: 'mother_bear',
  brown_bear: 'brown_bear',
  panda_bear: 'panda_bear',
  science_bear: 'science_bear',
  polar_bear: 'polar_bear',
  dapper_bear_shop: 'dapper_bear',
  spirit_bear: 'spirit_bear',
  onett_npc: 'onett',
  noob_shop: 'noob_shop',
  pro_shop: 'pro_shop',
  mountain_top_shop: 'mountain_top_shop',
  honey_dispenser: 'honey_dispenser',
  ticket_tent: 'ticket_tent',
  hive_hub_portal: 'portal',
  retro_swarm_portal: 'portal',
  gummy_egg_claim: 'portal',
};

const LANDMARK_INTERACTION_ID_BY_REF_ID: Readonly<Record<string, string>> = {
  dapper_bear_shop: 'dapper_bear',
  onett_npc: 'onett',
};

const CANONICAL_REMAINING_INTERACTIVE_LANDMARKS: readonly InteractiveLandmarkDef[] =
  CANONICAL_LANDMARKS.filter((lm) => !SPECIALIZED_LANDMARK_REF_IDS.has(lm.id)).map((lm) => {
    const subPlace = getSubPlaceByEntryLandmark(lm.id);
    const kind: InteractiveLandmarkKind =
      LANDMARK_KIND_BY_REF_ID[lm.id] ?? (subPlace ? 'portal' : 'landmark');
    const id = LANDMARK_INTERACTION_ID_BY_REF_ID[lm.id] ?? lm.id;
    // Preserve ground floor elevation for Red HQ (16.0) & Noob Shop (0.6) so proximity check matches player feet
    const y = lm.id === 'red_hq' ? 16.0 : lm.y;
    const radius =
      kind === 'portal'
        ? 10.0
        : lm.category === 'shop' || lm.category === 'hq' || lm.category === 'building'
          ? 11.0
          : 9.0;
    return {
      id,
      referenceId: lm.id,
      kind,
      title: lm.name,
      x: lm.x,
      y,
      z: lm.z,
      radius,
      requiredBees: lm.requiredBees,
      category: lm.category,
      coordinateStatus: lm.coordinateStatus,
      confidenceLevel: lm.confidenceLevel,
      isPlaceholderVolume: lm.isPlaceholderVolume,
      ...(subPlace ? { subPlaceId: subPlace.id } : {}),
    };
  });

/**
 * Complete canonical interactive landmark registry:
 * - 6 directional Starter Hive claim pads (`hive_row_array`)
 * - 7 canonical Progression Gates (`basic_bee_gate` .. `windy_bee_gate`)
 * - 4 canonical Discovered-Type Ballistic Launchers (`slingshot`, `yellow_cannon`, `blue_cannon`, `red_cannon`)
 * - 2 canonical Faction HQ Teleporters (`blue_hq_teleporter`, `red_hq_teleporter`)
 * - All remaining 51 canonical landmarks from `WORLD_REFERENCE.landmarks` (total = all 63 landmarks covered!)
 * - Starter Top Honeymakers Leaderboard (`leaderboard`)
 */
export const INTERACTIVE_LANDMARKS: readonly InteractiveLandmarkDef[] = [
  ...HIVE_SLAB_X_COORDS.map((x, idx) => ({
    id: HIVE_SLOT_IDS[idx],
    referenceId: 'hive_row_array',
    kind: 'hive_pad' as const,
    title: `Hive #${idx + 1}`,
    x,
    y: 0,
    z: HIVE_PAD_Z,
    radius: 12.0,
    hiveIndex: idx,
    hiveSlotId: HIVE_SLOT_IDS[idx],
    coordinateStatus: 'measured' as const,
    confidenceLevel: 'high' as const,
  })),
  {
    id: 'leaderboard',
    kind: 'leaderboard',
    title: 'Top Honeymakers Board',
    x: 122.0,
    y: 0,
    z: -22.0,
    radius: 8.5,
  },
  // Stage 4 Canonical Ballistic Launchers
  {
    id: 'red_cannon',
    referenceId: _redCannon.referenceId,
    kind: 'red_cannon',
    title: _redCannon.title,
    x: _redCannon.origin.x,
    y: _redCannon.origin.y,
    z: _redCannon.origin.z,
    radius: 9.0,
    coordinateStatus: 'measured',
    confidenceLevel: 'high',
  },
  {
    id: 'slingshot',
    referenceId: _slingshot.referenceId,
    kind: 'slingshot',
    title: _slingshot.title,
    x: _slingshot.origin.x,
    y: _slingshot.origin.y,
    z: _slingshot.origin.z,
    radius: 8.5,
    coordinateStatus: 'estimated',
    confidenceLevel: 'medium',
  },
  {
    id: 'yellow_cannon',
    referenceId: _yellowCannon.referenceId,
    kind: 'yellow_cannon',
    title: _yellowCannon.title,
    x: _yellowCannon.origin.x,
    y: _yellowCannon.origin.y,
    z: _yellowCannon.origin.z,
    radius: 9.0,
    coordinateStatus: 'estimated',
    confidenceLevel: 'medium',
  },
  {
    id: 'blue_cannon',
    referenceId: _blueCannon.referenceId,
    kind: 'blue_cannon',
    title: _blueCannon.title,
    x: _blueCannon.origin.x,
    y: _blueCannon.origin.y,
    z: _blueCannon.origin.z,
    radius: 9.0,
    coordinateStatus: 'measured',
    confidenceLevel: 'high',
  },
  // Stage 4 Canonical Faction HQ Teleporters
  {
    id: _blueHqTp.id,
    referenceId: _blueHqTp.referenceId,
    kind: 'teleporter',
    title: _blueHqTp.title,
    x: _blueHqTp.origin.x,
    y: _blueHqTp.origin.y,
    z: _blueHqTp.origin.z,
    radius: 9.5,
    coordinateStatus: 'measured',
    confidenceLevel: 'high',
  },
  {
    id: _redHqTp.id,
    referenceId: _redHqTp.referenceId,
    kind: 'teleporter',
    title: _redHqTp.title,
    x: _redHqTp.origin.x,
    y: _redHqTp.origin.y,
    z: _redHqTp.origin.z,
    radius: 9.5,
    coordinateStatus: 'measured',
    confidenceLevel: 'high',
  },
  // All 7 Canonical Progression Gates bound directly to WORLD_REFERENCE
  buildGateLandmarkFromRef({
    id: 'gate_5_bee',
    referenceId: 'basic_bee_gate',
    title: '5-Bee Basic Bee Gate',
    requiredBees: 5,
    passAxis: 'z',
  }),
  buildGateLandmarkFromRef({
    id: 'gate_10_bee',
    referenceId: 'brave_bee_gate',
    title: '10-Bee Brave Bee Gate',
    requiredBees: 10,
    passAxis: 'z',
  }),
  buildGateLandmarkFromRef({
    id: 'gate_15_bee',
    referenceId: 'honey_bee_gate',
    title: '15-Bee Honey Bee Gate',
    requiredBees: 15,
    passAxis: 'z',
  }),
  buildGateLandmarkFromRef({
    id: 'gate_20_bee',
    referenceId: 'ant_gate',
    title: '20-Bee Ant Gate',
    requiredBees: 20,
    passAxis: 'x',
    // Sit flush on tier_20_plaza (+2.0) immediately East of Noob Shop
    yOverride: 2.0,
  }),
  buildGateLandmarkFromRef({
    id: 'gate_25_bee',
    referenceId: 'lion_bee_gate',
    title: '25-Bee Lion Bee Gate',
    requiredBees: 25,
    passAxis: 'x',
  }),
  buildGateLandmarkFromRef({
    id: 'gate_30_bee',
    referenceId: 'bear_gate',
    title: '30-Bee Bear Gate',
    requiredBees: 30,
    passAxis: 'z',
    radius: 14.0,
  }),
  buildGateLandmarkFromRef({
    id: 'gate_35_bee',
    referenceId: 'windy_bee_gate',
    title: '35-Bee Windy Bee Gate',
    requiredBees: 35,
    passAxis: 'x',
  }),
  // All remaining 51 canonical landmarks (NPCs, 2024-2026 structures, shops, machines, caves, portals)
  ...CANONICAL_REMAINING_INTERACTIVE_LANDMARKS,
] as const;

/**
 * Base terrain height beneath the zone plateaus:
 * - Flat 0.0 across the canonical 1:1 Roblox stud mountain footprint
 * - Outer perimeter cliffs rising smoothly beyond WORLD_PLAYABLE_BOUNDS
 */
export function sampleFoothillHeight(x: number, z: number): number {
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

export function isInsideOverhang(
  ov: OverhangVolumeDef,
  x: number,
  z: number,
): boolean {
  return x >= ov.minX && x <= ov.maxX && z >= ov.minZ && z <= ov.maxZ;
}

/**
 * Evaluates the lower interior floor elevation inside an overhang volume (flat or sloped).
 */
export function sampleOverhangFloorY(
  ov: OverhangVolumeDef,
  x: number,
  z: number,
): number {
  if (!ov.slope) {
    return ov.floorY;
  }
  const coord = ov.slope.axis === 'x' ? x : z;
  const span = ov.slope.endCoord - ov.slope.startCoord;
  if (span === 0) return ov.slope.startY;
  const t = (coord - ov.slope.startCoord) / span;
  if (t <= 0) return ov.slope.startY;
  if (t >= 1) return ov.slope.endY;
  return ov.slope.startY + (ov.slope.endY - ov.slope.startY) * t;
}

/**
 * Evaluates the interior ceiling underside Y inside an overhang volume,
 * or null in open-top entry trenches (e.g., White Tunnel mouth X in [380..424)).
 */
export function sampleOverhangCeilingY(
  ov: OverhangVolumeDef,
  x: number,
  z: number,
): number | null {
  if (ov.roofedMinX !== undefined && x < ov.roofedMinX) {
    return null;
  }
  if (ov.ceilingClearance !== undefined) {
    const dynCeiling = sampleOverhangFloorY(ov, x, z) + ov.ceilingClearance;
    if (ov.roofDeckMaxX !== undefined && x <= ov.roofDeckMaxX) {
      return Math.min(ov.ceilingY, dynCeiling);
    }
    return dynCeiling;
  }
  return ov.ceilingY;
}

/**
 * Evaluates the walkable upper roof deck elevation above an overhang volume,
 * or null if no upper terrace deck exists at (x, z).
 */
export function sampleOverhangRoofY(
  ov: OverhangVolumeDef,
  x: number,
  z: number,
): number | null {
  if (!isInsideOverhang(ov, x, z)) return null;
  if (ov.roofY === null) return null;
  if (ov.roofedMinX !== undefined && x < ov.roofedMinX) return null;
  if (ov.roofDeckMaxX !== undefined && x > ov.roofDeckMaxX) return null;
  return ov.roofY;
}

/**
 * Elevation-aware multi-floor ground query (Stage 2).
 * Resolves the authoritative walkable floor elevation at (x, z) for an entity currently at `currentY`
 * without snapping cave/tunnel/under-overhang entities up to the roof deck above them.
 *
 * Solid mountain terraces (`tier.baseY === undefined`) continue to act as sheer impassable walls
 * unless an overhang volume carves a hollow interior space beneath them.
 */
export function sampleFloorHeightAt(
  x: number,
  currentY: number,
  z: number,
  stepTolerance: number = 2.6,
): number {
  // 1. Check true-3D multi-floor overhangs first (caves, shop interior, White Tunnel, Shadow Bear)
  for (let i = 0; i < WORLD_OVERHANGS.length; i++) {
    const ov = WORLD_OVERHANGS[i];
    if (!isInsideOverhang(ov, x, z)) continue;

    const lowerFloor = sampleOverhangFloorY(ov, x, z);
    const roofY = sampleOverhangRoofY(ov, x, z);

    if (roofY !== null && currentY + stepTolerance >= roofY) {
      let topFloor = roofY;
      for (let r = 0; r < WORLD_RAMPS.length; r++) {
        const rampY = sampleRampHeight(WORLD_RAMPS[r], x, z);
        if (rampY !== null && rampY >= roofY - 0.5 && rampY <= currentY + stepTolerance) {
          if (rampY > topFloor) topFloor = rampY;
        }
      }
      return topFloor;
    }

    return lowerFloor;
  }

  // 2. Outside overhang footprints: solid mountain columns + optional floating deck slabs + ramps
  let height = sampleFoothillHeight(x, z);

  for (let i = 0; i < WORLD_TIERS.length; i++) {
    const tier = WORLD_TIERS[i];
    if (x < tier.minX || x > tier.maxX || z < tier.minZ || z > tier.maxZ) continue;

    if (tier.baseY === undefined) {
      // Solid mountain plateau: replaces lower ground cleanly (blocks horizontal cliff clipping)
      if (tier.elevation > height) {
        height = tier.elevation;
      }
    } else if (currentY + stepTolerance >= tier.elevation) {
      // Elevated floating slab (e.g., Onett's Lid west bridge): walkable when on/above top surface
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

/**
 * Queries the lowest overhead ceiling underside strictly above `currentY` at (x, z),
 * or null when under open sky. Prevents jumping or camera-lifting through cave/tunnel roofs.
 */
export function sampleCeilingHeightAt(
  x: number,
  currentY: number,
  z: number,
): number | null {
  let lowestCeiling: number | null = null;

  for (let i = 0; i < WORLD_OVERHANGS.length; i++) {
    const ov = WORLD_OVERHANGS[i];
    if (!isInsideOverhang(ov, x, z)) continue;
    const ceilY = sampleOverhangCeilingY(ov, x, z);
    if (ceilY !== null && currentY < ceilY) {
      if (lowestCeiling === null || ceilY < lowestCeiling) {
        lowestCeiling = ceilY;
      }
    }
  }

  for (let i = 0; i < WORLD_TIERS.length; i++) {
    const tier = WORLD_TIERS[i];
    if (tier.baseY === undefined) continue;
    if (x < tier.minX || x > tier.maxX || z < tier.minZ || z > tier.maxZ) continue;
    if (currentY < tier.baseY) {
      if (lowestCeiling === null || tier.baseY < lowestCeiling) {
        lowestCeiling = tier.baseY;
      }
    }
  }

  return lowestCeiling;
}

/**
 * Backward-compatible top-surface ground height query (returns the highest walkable surface
 * at (x, z), e.g., Clover +30 over King Beetle's Lair, Onett's Lid +230 over Shadow Bear).
 * For physics, cameras, and interior-aware queries, use `sampleFloorHeightAt(x, currentY, z)`.
 */
export function sampleGroundHeight(x: number, z: number): number {
  for (let i = 0; i < WORLD_OVERHANGS.length; i++) {
    const ov = WORLD_OVERHANGS[i];
    if (!isInsideOverhang(ov, x, z)) continue;
    const roofY = sampleOverhangRoofY(ov, x, z);
    if (roofY !== null) {
      let top = roofY;
      for (let r = 0; r < WORLD_RAMPS.length; r++) {
        const rampY = sampleRampHeight(WORLD_RAMPS[r], x, z);
        if (rampY !== null && rampY > top) top = rampY;
      }
      return top;
    }
    return sampleOverhangFloorY(ov, x, z);
  }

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

/**
 * Decoupled visual/spawn flower mask query: for rectangular fields this matches
 * `isInsideFieldPlot`; for Stump Field it evaluates the 563-flower oval mask strictly
 * inside the rectangular `FlowerZone` detection box.
 */
export function isInsideFlowerSpawnMask(
  plot: OverworldFieldPlotDef,
  x: number,
  z: number,
): boolean {
  if (!isInsideFieldPlot(plot, x, z)) {
    return false;
  }
  if (plot.flowerMaskShape === 'oval') {
    const cx = (plot.minX + plot.maxX) * 0.5;
    const cz = (plot.minZ + plot.maxZ) * 0.5;
    const rx = plot.flowerMaskRadiusX ?? (plot.maxX - plot.minX) * 0.5;
    const rz = plot.flowerMaskRadiusZ ?? (plot.maxZ - plot.minZ) * 0.5;
    const nx = (x - cx) / rx;
    const nz = (z - cz) / rz;
    return nx * nx + nz * nz <= 1.0 + 1e-6;
  }
  return true;
}

export function getZoneNameAt(x: number, z: number, currentY?: number): string {
  // 0. If elevation is known and inside a multi-floor overhang interior, report the interior chamber
  if (currentY !== undefined) {
    for (let i = 0; i < WORLD_OVERHANGS.length; i++) {
      const ov = WORLD_OVERHANGS[i];
      if (!isInsideOverhang(ov, x, z)) continue;
      const ceilY = sampleOverhangCeilingY(ov, x, z);
      if (ceilY === null || currentY < ceilY) {
        return ov.name;
      }
    }
  }

  // 1. Check all 18 overworld fields first so field HUD banners are immediate and exact
  for (let i = 0; i < ALL_OVERWORLD_FIELDS.length; i++) {
    const plot = ALL_OVERWORLD_FIELDS[i];
    if (isInsideFieldPlot(plot, x, z)) {
      if (currentY === undefined || Math.abs(currentY - plot.elevation) <= 6.0) {
        return plot.name;
      }
    }
  }

  // 2. Check overhang roof decks (e.g., Onett's Lid, Star Hall, Clover over King Beetle)
  for (let i = 0; i < WORLD_OVERHANGS.length; i++) {
    const ov = WORLD_OVERHANGS[i];
    const roofY = sampleOverhangRoofY(ov, x, z);
    if (roofY !== null && (currentY === undefined || currentY >= ov.ceilingY)) {
      return ov.zone;
    }
  }

  // 3. Check upper zone plateaus (highest matching elevation wins)
  let bestTier: MountainTierDef | null = null;
  for (let i = 0; i < WORLD_TIERS.length; i++) {
    const tier = WORLD_TIERS[i];
    if (x >= tier.minX && x <= tier.maxX && z >= tier.minZ && z <= tier.maxZ) {
      if (currentY !== undefined && tier.baseY !== undefined && currentY < tier.baseY) {
        continue;
      }
      if (!bestTier || tier.elevation >= bestTier.elevation) {
        bestTier = tier;
      }
    }
  }
  if (bestTier) {
    return bestTier.name;
  }

  // 4. Starter Zone named sub-areas (Six-Hive Row anchored at origin Z = 0, slabs at Z = +9.5)
  if (x >= -114 && x <= 114 && z >= -10 && z <= 22) {
    return 'Six-Hive Row';
  }
  if (x >= 156 && x <= 212 && z >= -62 && z <= -14) {
    return 'Noob Shop Plaza';
  }
  if (x >= 355 && x <= 425 && z >= -265 && z <= -200) {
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
