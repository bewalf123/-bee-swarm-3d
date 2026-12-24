/**
 * Typed Loader & Strict Validator for the Canonical Bee Swarm Simulator World Reference
 * (`src/data/bss_world_reference.json`).
 *
 * Unit System: 1:1 Roblox studs (1 Three.js unit = 1 stud; 4x4 studs per flower tile).
 * Origin (0, 0, 0): Starter Hive Row Center (Ground Tier) = Roblox (-98.0, 4.0, 332.0).
 *
 * Policy:
 * - Never round, coerce, or invent coordinates, tile dimensions, or confidence flags.
 * - Reject any non-canonical >35-bee content, broken ID references, or scale drift.
 */

import rawWorldReference from './bss_world_reference.json' with { type: 'json' };

export type CoordinateStatus = 'measured' | 'estimated' | 'instanced_subplace';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type NectarType =
  | 'Comforting'
  | 'Motivating'
  | 'Satisfying'
  | 'Refreshing'
  | 'Invigorating';
export type ConnectionType =
  | 'gate'
  | 'cannon'
  | 'teleporter'
  | 'one_way_dropoff'
  | 'portal';

export interface WorldVector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface WorldReferenceMetadata {
  readonly game: string;
  readonly developer: string;
  readonly roblox_place_id: number;
  readonly data_vintage: string;
  readonly unit_system: string;
  readonly flower_tile_size_studs: number;
  readonly visual_inspection_performed: boolean;
  readonly notes: string;
}

export interface WorldCoordinateSystem {
  readonly handedness: 'right-handed';
  readonly up_axis: '+Y';
  readonly north_uphill_axis: '-Z';
  readonly east_axis: '+X';
  readonly origin_name: string;
  readonly roblox_origin_anchor: WorldVector3;
  readonly transform_formula: {
    readonly threejs_x: string;
    readonly threejs_y: string;
    readonly threejs_z: string;
  };
  readonly measured_center_bounds_threejs: {
    readonly x_min: number;
    readonly x_max: number;
    readonly y_min: number;
    readonly y_max: number;
    readonly z_min: number;
    readonly z_max: number;
  };
}

export interface WorldZoneReference {
  readonly id: string;
  readonly name: string;
  readonly required_bees: number;
  readonly gate_id: string | null;
  readonly elevation_range_threejs: readonly [number, number] | null;
  readonly field_count: number;
  readonly is_subplace: boolean;
  readonly notes?: string;
}

export interface WorldFieldReference {
  readonly id: string;
  readonly name: string;
  readonly zone: string;
  readonly category: 'field' | 'challenge_field' | 'hub_field';
  readonly required_bees: number;
  readonly coordinate_status: CoordinateStatus;
  readonly coordinates_roblox: WorldVector3 | null;
  readonly coordinates_threejs: WorldVector3 | null;
  readonly elevation_threejs: number | null;
  readonly orientation_deg_y: number | null;
  readonly shape: string;
  readonly dimensions_tiles: { readonly w: number; readonly d: number } | null;
  readonly dimensions_studs: { readonly w: number; readonly d: number } | null;
  readonly flower_count: number;
  readonly dominant_color: string;
  readonly flower_colors_pct: {
    readonly white: number;
    readonly red: number;
    readonly blue: number;
  };
  readonly flower_sizes_pct: {
    readonly small: number;
    readonly medium: number;
    readonly triple: number;
  } | null;
  readonly nectar: NectarType | null;
  readonly mobs: readonly string[];
  readonly decorations_and_fences: readonly string[];
  readonly nearby_landmarks: readonly string[];
  readonly connected_paths: readonly string[];
  readonly reference_images: readonly string[];
  readonly source_urls: readonly string[];
  readonly confidence_level: ConfidenceLevel;
}

export interface WorldLandmarkReference {
  readonly id: string;
  readonly name: string;
  readonly zone: string;
  readonly category: string;
  readonly required_bees: number;
  readonly required_bee_types?: number;
  readonly required_gifted_types?: number;
  readonly required_blue_types?: number;
  readonly required_red_types?: number;
  readonly required_badges?: number;
  readonly coordinate_status: 'measured' | 'estimated';
  readonly coordinates_roblox: WorldVector3;
  readonly coordinates_threejs: WorldVector3;
  readonly elevation_threejs: number;
  readonly orientation: string;
  readonly dimensions_studs: Readonly<Record<string, number>> | null;
  readonly nearby_landmarks: readonly string[];
  readonly connected_paths: readonly string[];
  readonly reference_images: readonly string[];
  readonly source_urls: readonly string[];
  readonly confidence_level: ConfidenceLevel;
}

export interface WorldConnectionReference {
  readonly from: string;
  readonly to: string;
  readonly type: ConnectionType;
  readonly via: string;
  readonly requirement: string;
  readonly landing?: string;
}

export interface BssWorldReference {
  readonly metadata: WorldReferenceMetadata;
  readonly coordinate_system: WorldCoordinateSystem;
  readonly zones: readonly WorldZoneReference[];
  readonly fields: readonly WorldFieldReference[];
  readonly landmarks: readonly WorldLandmarkReference[];
  readonly connections: readonly WorldConnectionReference[];
}

export const HIVE_SLOT_IDS = [
  'hive_slot_1_west',
  'hive_slot_2_west_mid',
  'hive_slot_3_center_west',
  'hive_slot_4_center_east',
  'hive_slot_5_east_mid',
  'hive_slot_6_east',
] as const;

export type HiveSlotId = (typeof HIVE_SLOT_IDS)[number];

export const CANONICAL_FLOWER_TILE_SIZE_STUDS = 4;
export const MAX_CANONICAL_BEE_REQUIREMENT = 35;

export class WorldReferenceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorldReferenceValidationError';
  }
}

const VALID_COORD_STATUS = new Set<string>([
  'measured',
  'estimated',
  'instanced_subplace',
]);
const VALID_CONFIDENCE = new Set<string>(['high', 'medium', 'low']);
const VALID_NECTARS = new Set<string>([
  'Comforting',
  'Motivating',
  'Satisfying',
  'Refreshing',
  'Invigorating',
]);
const VALID_CONNECTION_TYPES = new Set<string>([
  'gate',
  'cannon',
  'teleporter',
  'one_way_dropoff',
  'portal',
]);
const EXPECTED_GATE_THRESHOLDS: Readonly<Record<string, number>> = {
  basic_bee_gate: 5,
  brave_bee_gate: 10,
  honey_bee_gate: 15,
  ant_gate: 20,
  lion_bee_gate: 25,
  bear_gate: 30,
  windy_bee_gate: 35,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new WorldReferenceValidationError(`Expected finite number for ${label}.`);
  }
  return value;
}

function assertVec3(value: unknown, label: string): WorldVector3 {
  if (!isRecord(value)) {
    throw new WorldReferenceValidationError(`Expected Vector3 object for ${label}.`);
  }
  return {
    x: assertFiniteNumber(value.x, `${label}.x`),
    y: assertFiniteNumber(value.y, `${label}.y`),
    z: assertFiniteNumber(value.z, `${label}.z`),
  };
}

function assertBeeRequirement(value: unknown, label: string): number {
  const n = assertFiniteNumber(value, label);
  if (!Number.isInteger(n) || n < 0 || n > MAX_CANONICAL_BEE_REQUIREMENT) {
    throw new WorldReferenceValidationError(
      `${label} must be an integer in [0, ${MAX_CANONICAL_BEE_REQUIREMENT}] (no 40+ bee fanon), got ${n}.`,
    );
  }
  return n;
}

/**
 * Strictly validates a canonical BSS world reference JSON payload.
 * Fails closed on any schema drift, missing reference, scale mismatch, or non-canonical content.
 */
export function validateWorldReference(raw: unknown): BssWorldReference {
  if (!isRecord(raw)) {
    throw new WorldReferenceValidationError('World reference root must be an object.');
  }

  // 1. Metadata & unit system
  const meta = raw.metadata;
  if (!isRecord(meta)) {
    throw new WorldReferenceValidationError('Missing metadata block.');
  }
  if (meta.flower_tile_size_studs !== CANONICAL_FLOWER_TILE_SIZE_STUDS) {
    throw new WorldReferenceValidationError(
      `Expected flower_tile_size_studs=${CANONICAL_FLOWER_TILE_SIZE_STUDS}, got ${String(meta.flower_tile_size_studs)}.`,
    );
  }
  if (meta.roblox_place_id !== 1537690962) {
    throw new WorldReferenceValidationError(
      `Unexpected roblox_place_id=${String(meta.roblox_place_id)}.`,
    );
  }

  // 2. Coordinate system
  const cs = raw.coordinate_system;
  if (!isRecord(cs)) {
    throw new WorldReferenceValidationError('Missing coordinate_system block.');
  }
  if (
    cs.handedness !== 'right-handed' ||
    cs.up_axis !== '+Y' ||
    cs.north_uphill_axis !== '-Z' ||
    cs.east_axis !== '+X'
  ) {
    throw new WorldReferenceValidationError('Coordinate system axes do not match canonical right-handed Y-up convention.');
  }
  const anchor = assertVec3(cs.roblox_origin_anchor, 'coordinate_system.roblox_origin_anchor');
  if (anchor.x !== -98.0 || anchor.y !== 4.0 || anchor.z !== 332.0) {
    throw new WorldReferenceValidationError(
      `Unexpected roblox_origin_anchor (${anchor.x}, ${anchor.y}, ${anchor.z}).`,
    );
  }
  const bounds = cs.measured_center_bounds_threejs;
  if (!isRecord(bounds)) {
    throw new WorldReferenceValidationError('Missing measured_center_bounds_threejs.');
  }
  const xMin = assertFiniteNumber(bounds.x_min, 'bounds.x_min');
  const xMax = assertFiniteNumber(bounds.x_max, 'bounds.x_max');
  const yMin = assertFiniteNumber(bounds.y_min, 'bounds.y_min');
  const yMax = assertFiniteNumber(bounds.y_max, 'bounds.y_max');
  const zMin = assertFiniteNumber(bounds.z_min, 'bounds.z_min');
  const zMax = assertFiniteNumber(bounds.z_max, 'bounds.z_max');
  if (xMin >= xMax || yMin >= yMax || zMin >= zMax) {
    throw new WorldReferenceValidationError('Invalid measured_center_bounds_threejs min/max ordering.');
  }

  // 3. Zones (11: 8 main mountain + 3 sub-places)
  if (!Array.isArray(raw.zones) || raw.zones.length !== 11) {
    throw new WorldReferenceValidationError(
      `Expected exactly 11 zones, got ${Array.isArray(raw.zones) ? raw.zones.length : 'non-array'}.`,
    );
  }
  const zoneIds = new Set<string>();
  let mainZoneCount = 0;
  let subplaceZoneCount = 0;
  for (const z of raw.zones) {
    if (!isRecord(z) || typeof z.id !== 'string' || !z.id.trim()) {
      throw new WorldReferenceValidationError('Zone entry missing valid id.');
    }
    if (zoneIds.has(z.id)) {
      throw new WorldReferenceValidationError(`Duplicate zone id '${z.id}'.`);
    }
    zoneIds.add(z.id);
    assertBeeRequirement(z.required_bees, `zone.${z.id}.required_bees`);
    if (z.is_subplace === true) {
      subplaceZoneCount++;
    } else if (z.is_subplace === false) {
      mainZoneCount++;
      if (
        !Array.isArray(z.elevation_range_threejs) ||
        z.elevation_range_threejs.length !== 2 ||
        assertFiniteNumber(z.elevation_range_threejs[0], `zone.${z.id}.elev[0]`) >
          assertFiniteNumber(z.elevation_range_threejs[1], `zone.${z.id}.elev[1]`)
      ) {
        throw new WorldReferenceValidationError(`Invalid elevation_range_threejs on zone '${z.id}'.`);
      }
    } else {
      throw new WorldReferenceValidationError(`Zone '${z.id}' missing boolean is_subplace.`);
    }
  }
  if (mainZoneCount !== 8 || subplaceZoneCount !== 3) {
    throw new WorldReferenceValidationError(
      `Expected 8 main zones + 3 sub-places, got ${mainZoneCount} + ${subplaceZoneCount}.`,
    );
  }

  // 4. Landmarks (unique IDs, valid zones, canonical 7 gates, origin Hive Row)
  if (!Array.isArray(raw.landmarks) || raw.landmarks.length === 0) {
    throw new WorldReferenceValidationError('Expected non-empty landmarks array.');
  }
  const landmarkIds = new Set<string>();
  const gateBeesFound = new Map<string, number>();
  let foundHiveRow = false;

  for (const lm of raw.landmarks) {
    if (!isRecord(lm) || typeof lm.id !== 'string' || !lm.id.trim()) {
      throw new WorldReferenceValidationError('Landmark entry missing valid id.');
    }
    if (landmarkIds.has(lm.id)) {
      throw new WorldReferenceValidationError(`Duplicate landmark id '${lm.id}'.`);
    }
    landmarkIds.add(lm.id);

    if (typeof lm.zone !== 'string' || !zoneIds.has(lm.zone)) {
      throw new WorldReferenceValidationError(`Landmark '${lm.id}' references unknown zone '${String(lm.zone)}'.`);
    }
    const reqBees = assertBeeRequirement(lm.required_bees, `landmark.${lm.id}.required_bees`);
    if (lm.coordinate_status !== 'measured' && lm.coordinate_status !== 'estimated') {
      throw new WorldReferenceValidationError(
        `Landmark '${lm.id}' has invalid coordinate_status '${String(lm.coordinate_status)}'.`,
      );
    }
    if (typeof lm.confidence_level !== 'string' || !VALID_CONFIDENCE.has(lm.confidence_level)) {
      throw new WorldReferenceValidationError(
        `Landmark '${lm.id}' has invalid confidence_level '${String(lm.confidence_level)}'.`,
      );
    }
    const pos = assertVec3(lm.coordinates_threejs, `landmark.${lm.id}.coordinates_threejs`);
    assertVec3(lm.coordinates_roblox, `landmark.${lm.id}.coordinates_roblox`);
    assertFiniteNumber(lm.elevation_threejs, `landmark.${lm.id}.elevation_threejs`);

    if (lm.id === 'hive_row_array') {
      foundHiveRow = true;
      if (pos.x !== 0 || pos.y !== 0 || pos.z !== 0) {
        throw new WorldReferenceValidationError(
          `hive_row_array must be anchored at Three.js origin (0, 0, 0), got (${pos.x}, ${pos.y}, ${pos.z}).`,
        );
      }
    }
    if (lm.category === 'gate') {
      gateBeesFound.set(lm.id, reqBees);
    }
  }
  if (!foundHiveRow) {
    throw new WorldReferenceValidationError('Missing required hive_row_array origin landmark.');
  }
  if (gateBeesFound.size !== 7) {
    throw new WorldReferenceValidationError(`Expected exactly 7 canonical gates, got ${gateBeesFound.size}.`);
  }
  for (const [gateId, expectedBees] of Object.entries(EXPECTED_GATE_THRESHOLDS)) {
    if (gateBeesFound.get(gateId) !== expectedBees) {
      throw new WorldReferenceValidationError(
        `Gate '${gateId}' threshold mismatch: expected ${expectedBees}, got ${String(gateBeesFound.get(gateId))}.`,
      );
    }
  }

  // Verify zone gate_id referential integrity
  for (const z of raw.zones as WorldZoneReference[]) {
    if (z.gate_id !== null && !landmarkIds.has(z.gate_id)) {
      throw new WorldReferenceValidationError(
        `Zone '${z.id}' references unknown gate_id '${z.gate_id}'.`,
      );
    }
  }

  // 5. Fields (23 total: 18 overworld + 5 instanced_subplace, 13,735 total flowers)
  if (!Array.isArray(raw.fields) || raw.fields.length !== 23) {
    throw new WorldReferenceValidationError(
      `Expected exactly 23 canonical fields, got ${Array.isArray(raw.fields) ? raw.fields.length : 'non-array'}.`,
    );
  }
  const fieldIds = new Set<string>();
  let overworldFieldCount = 0;
  let subplaceFieldCount = 0;
  let totalFlowers = 0;

  for (const f of raw.fields) {
    if (!isRecord(f) || typeof f.id !== 'string' || !f.id.trim()) {
      throw new WorldReferenceValidationError('Field entry missing valid id.');
    }
    if (fieldIds.has(f.id)) {
      throw new WorldReferenceValidationError(`Duplicate field id '${f.id}'.`);
    }
    fieldIds.add(f.id);

    if (typeof f.zone !== 'string' || !zoneIds.has(f.zone)) {
      throw new WorldReferenceValidationError(`Field '${f.id}' references unknown zone '${String(f.zone)}'.`);
    }
    assertBeeRequirement(f.required_bees, `field.${f.id}.required_bees`);
    if (typeof f.coordinate_status !== 'string' || !VALID_COORD_STATUS.has(f.coordinate_status)) {
      throw new WorldReferenceValidationError(
        `Field '${f.id}' has invalid coordinate_status '${String(f.coordinate_status)}'.`,
      );
    }
    if (typeof f.confidence_level !== 'string' || !VALID_CONFIDENCE.has(f.confidence_level)) {
      throw new WorldReferenceValidationError(
        `Field '${f.id}' has invalid confidence_level '${String(f.confidence_level)}'.`,
      );
    }

    if (f.coordinate_status === 'instanced_subplace') {
      subplaceFieldCount++;
      if (f.coordinates_threejs !== null || f.elevation_threejs !== null) {
        throw new WorldReferenceValidationError(
          `Instanced subplace field '${f.id}' must keep coordinates_threejs and elevation_threejs as null.`,
        );
      }
    } else {
      overworldFieldCount++;
      assertVec3(f.coordinates_threejs, `field.${f.id}.coordinates_threejs`);
      assertVec3(f.coordinates_roblox, `field.${f.id}.coordinates_roblox`);
      assertFiniteNumber(f.elevation_threejs, `field.${f.id}.elevation_threejs`);
    }

    const flowerCount = assertFiniteNumber(f.flower_count, `field.${f.id}.flower_count`);
    if (!Number.isInteger(flowerCount) || flowerCount <= 0) {
      throw new WorldReferenceValidationError(`Field '${f.id}' flower_count must be positive integer.`);
    }
    totalFlowers += flowerCount;

    if (f.dimensions_tiles !== null && f.dimensions_studs !== null) {
      if (!isRecord(f.dimensions_tiles) || !isRecord(f.dimensions_studs)) {
        throw new WorldReferenceValidationError(`Field '${f.id}' has malformed dimensions.`);
      }
      const tw = assertFiniteNumber(f.dimensions_tiles.w, `field.${f.id}.dimensions_tiles.w`);
      const td = assertFiniteNumber(f.dimensions_tiles.d, `field.${f.id}.dimensions_tiles.d`);
      const sw = assertFiniteNumber(f.dimensions_studs.w, `field.${f.id}.dimensions_studs.w`);
      const sd = assertFiniteNumber(f.dimensions_studs.d, `field.${f.id}.dimensions_studs.d`);
      if (sw !== tw * CANONICAL_FLOWER_TILE_SIZE_STUDS || sd !== td * CANONICAL_FLOWER_TILE_SIZE_STUDS) {
        throw new WorldReferenceValidationError(
          `Field '${f.id}' stud dimensions (${sw}x${sd}) do not match ${CANONICAL_FLOWER_TILE_SIZE_STUDS}x tile scale (${tw}x${td}).`,
        );
      }
      if (tw * td !== flowerCount) {
        throw new WorldReferenceValidationError(
          `Field '${f.id}' tile product ${tw}*${td} != flower_count ${flowerCount}.`,
        );
      }
    }

    if (!isRecord(f.flower_colors_pct)) {
      throw new WorldReferenceValidationError(`Field '${f.id}' missing flower_colors_pct.`);
    }
    const cw = assertFiniteNumber(f.flower_colors_pct.white, `field.${f.id}.white`);
    const cr = assertFiniteNumber(f.flower_colors_pct.red, `field.${f.id}.red`);
    const cb = assertFiniteNumber(f.flower_colors_pct.blue, `field.${f.id}.blue`);
    const pctSum = cw + cr + cb;
    if (cw < 0 || cr < 0 || cb < 0 || Math.abs(pctSum - 100) > 0.15) {
      throw new WorldReferenceValidationError(
        `Field '${f.id}' flower_colors_pct must sum to ~100 (got ${pctSum}).`,
      );
    }

    if (f.nectar !== null && (typeof f.nectar !== 'string' || !VALID_NECTARS.has(f.nectar))) {
      throw new WorldReferenceValidationError(`Field '${f.id}' has invalid nectar '${String(f.nectar)}'.`);
    }
  }

  if (overworldFieldCount !== 18 || subplaceFieldCount !== 5) {
    throw new WorldReferenceValidationError(
      `Expected 18 overworld + 5 subplace fields, got ${overworldFieldCount} + ${subplaceFieldCount}.`,
    );
  }
  if (totalFlowers !== 13735) {
    throw new WorldReferenceValidationError(
      `Expected canonical 13,735 total flowers across 23 fields, got ${totalFlowers}.`,
    );
  }

  // 6. Connections (referential integrity across zones and landmarks)
  if (!Array.isArray(raw.connections) || raw.connections.length === 0) {
    throw new WorldReferenceValidationError('Expected non-empty connections array.');
  }
  for (const conn of raw.connections) {
    if (!isRecord(conn)) {
      throw new WorldReferenceValidationError('Connection entry must be an object.');
    }
    if (typeof conn.from !== 'string' || !zoneIds.has(conn.from)) {
      throw new WorldReferenceValidationError(`Connection references unknown 'from' zone '${String(conn.from)}'.`);
    }
    if (typeof conn.to !== 'string' || !zoneIds.has(conn.to)) {
      throw new WorldReferenceValidationError(`Connection references unknown 'to' zone '${String(conn.to)}'.`);
    }
    if (typeof conn.via !== 'string' || !landmarkIds.has(conn.via)) {
      throw new WorldReferenceValidationError(`Connection references unknown 'via' landmark '${String(conn.via)}'.`);
    }
    if (typeof conn.type !== 'string' || !VALID_CONNECTION_TYPES.has(conn.type)) {
      throw new WorldReferenceValidationError(`Connection has invalid type '${String(conn.type)}'.`);
    }
  }

  return raw as unknown as BssWorldReference;
}

/** Validated canonical Bee Swarm Simulator world spatial reference (1:1 Roblox studs). */
export const WORLD_REFERENCE: BssWorldReference = validateWorldReference(rawWorldReference);

export const WORLD_ZONES_BY_ID: ReadonlyMap<string, WorldZoneReference> = new Map(
  WORLD_REFERENCE.zones.map((z) => [z.id, z]),
);

export const WORLD_FIELDS_BY_ID: ReadonlyMap<string, WorldFieldReference> = new Map(
  WORLD_REFERENCE.fields.map((f) => [f.id, f]),
);

export const WORLD_LANDMARKS_BY_ID: ReadonlyMap<string, WorldLandmarkReference> = new Map(
  WORLD_REFERENCE.landmarks.map((lm) => [lm.id, lm]),
);

export const OVERWORLD_WORLD_FIELDS: readonly WorldFieldReference[] =
  WORLD_REFERENCE.fields.filter((f) => f.coordinate_status !== 'instanced_subplace');

export const SUBPLACE_WORLD_FIELDS: readonly WorldFieldReference[] =
  WORLD_REFERENCE.fields.filter((f) => f.coordinate_status === 'instanced_subplace');

export const CANONICAL_GATE_LANDMARKS: readonly WorldLandmarkReference[] =
  WORLD_REFERENCE.landmarks.filter((lm) => lm.category === 'gate');

export const CANONICAL_CANNON_LANDMARKS: readonly WorldLandmarkReference[] =
  WORLD_REFERENCE.landmarks.filter((lm) => lm.category === 'cannon');

export function getZoneReference(id: string): WorldZoneReference | undefined {
  return WORLD_ZONES_BY_ID.get(id);
}

export function getFieldReference(id: string): WorldFieldReference | undefined {
  return WORLD_FIELDS_BY_ID.get(id);
}

export function getLandmarkReference(id: string): WorldLandmarkReference | undefined {
  return WORLD_LANDMARKS_BY_ID.get(id);
}

export function getConnectionsFromZone(zoneId: string): readonly WorldConnectionReference[] {
  return WORLD_REFERENCE.connections.filter((c) => c.from === zoneId);
}

export function getConnectionsByType(type: ConnectionType): readonly WorldConnectionReference[] {
  return WORLD_REFERENCE.connections.filter((c) => c.type === type);
}
