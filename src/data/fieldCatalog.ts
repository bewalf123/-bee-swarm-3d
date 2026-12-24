/**
 * Reconciled 23-Field Catalog & 7 Progression Gate Metadata Registry (Stage 3).
 *
 * Single source of spatial & mechanical truth:
 * - All 23 fields (17 regular + 1 Ant + 1 Hub + 4 Retro Brick = 13,735 flowers) bind directly
 *   to `WORLD_REFERENCE` (`src/data/bss_world_reference.json`) and `ALL_OVERWORLD_FIELDS`
 *   in `src/game/world/worldTerrain.ts`.
 * - Exact canonical `4.0 × 4.0` stud tile dimensions, `flower_colors_pct`, `nectar` assignments,
 *   and verified `flower_sizes_pct` (Sunflower, Dandelion, Mushroom, Blue Flower, Mountain Top).
 * - Fields with `flower_sizes_pct === null` in the JSON carry `sizesVerified: false` alongside
 *   an explicit tunable default weight vector rather than claiming verification.
 * - Stump Field decouples its 563-flower oval spawn mask from its rectangular `FlowerZone`
 *   trigger while preserving `cols: null, rows: null` and `referenceConfidence: 'low'`.
 */

import {
  ALL_OVERWORLD_FIELDS,
  INTERACTIVE_LANDMARKS,
  PORTAL_INSTANCED_FIELDS,
  type FieldTheme,
  type OverworldFieldPlotDef,
  type PortalInstancedFieldDef,
} from '../game/world/worldTerrain';
import {
  CANONICAL_FLOWER_TILE_SIZE_STUDS,
  getFieldReference,
  type ConfidenceLevel,
  type NectarType,
  type WorldFieldReference,
} from './worldReferenceLoader';
import {
  TUNABLE_DEFAULT_SIZE_WEIGHTS_BY_TIER,
  type FlowerSizeWeights,
} from './flowerTypes';

export type FieldCatalogCategory = 'regular' | 'ant' | 'hub' | 'retro_brick';
export type FieldPlacementKind = 'overworld' | 'instanced_portal';
export type PrimaryColorCategory =
  | 'white'
  | 'red'
  | 'blue'
  | 'mixed'
  | 'red_blue'
  | 'unverified';
export type EvidenceConfidence = 'verified' | 'partial' | 'unverified';

export interface FlowerColorRatios {
  readonly white: number;
  readonly red: number;
  readonly blue: number;
}

export interface FlowerGridMetadata {
  readonly cols: number | null;
  readonly rows: number | null;
  readonly totalFlowers: number | null;
  readonly tileSizeStuds: number;
  readonly shape: 'rect' | 'oval' | 'circle' | 'unknown';
  readonly verified: boolean;
  readonly conflictNote?: string;
}

export interface FieldColorDistributionMetadata {
  readonly primaryColor: PrimaryColorCategory;
  /** Exact canonical ratios normalized from `bss_world_reference.json` `flower_colors_pct`. */
  readonly documentedRatios: FlowerColorRatios | null;
  /** Visual fallback weights (null when canonical `documentedRatios` are verified). */
  readonly visualFallbackRatios: FlowerColorRatios | null;
  readonly ratiosVerified: boolean;
  readonly note?: string;
}

export interface FieldSizeDistributionMetadata {
  /** Exact verified flower size weights from `bss_world_reference.json`, or null when unverified. */
  readonly verifiedWeights: FlowerSizeWeights | null;
  /** Explicit tunable default used ONLY when `verifiedWeights` is null (`sizesVerified: false`). */
  readonly tunableDefaultWeights: FlowerSizeWeights;
  readonly sizesVerified: boolean;
  readonly note?: string;
}

export interface FieldEvidenceMetadata {
  readonly sources: readonly string[];
  readonly referenceAssets: readonly string[];
  readonly confidence: EvidenceConfidence;
  readonly referenceConfidence?: ConfidenceLevel;
  readonly notes?: string;
}

export interface OverworldGeometryMetadata {
  /** Rectangular `FlowerZone` detection trigger shape (Stump Field stays 'rect'). */
  readonly shape: 'rect' | 'circle';
  /** Visual/spawn tile mask shape (decouples Stump Field's 563-flower oval from its rect collider). */
  readonly flowerMaskShape: 'rect' | 'oval';
  readonly flowerMaskRadiusX: number | null;
  readonly flowerMaskRadiusZ: number | null;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly widthWu: number;
  readonly depthWu: number;
  readonly radiusWu: number | null;
  readonly elevationWu: number;
  readonly elevationConfidence: 'verified' | 'estimated';
}

export interface PortalGeometryMetadata {
  readonly portalId: string;
  readonly portalName: string;
  readonly portalX: number;
  readonly portalY: number;
  readonly portalZ: number;
  readonly legacyTerrainFieldId: string;
}

export interface BaseFieldCatalogEntry {
  readonly id: string;
  readonly referenceId: string;
  readonly canonicalName: string;
  readonly zone: string;
  readonly category: FieldCatalogCategory;
  readonly placement: FieldPlacementKind;
  readonly requiredBees: number;
  readonly gateId: ProgressionGateId | null;
  readonly nectar: NectarType | null;
  readonly flowerGrid: FlowerGridMetadata;
  readonly colorDistribution: FieldColorDistributionMetadata;
  readonly sizeDistribution: FieldSizeDistributionMetadata;
  readonly evidence: FieldEvidenceMetadata;
}

export interface OverworldFieldCatalogEntry extends BaseFieldCatalogEntry {
  readonly placement: 'overworld';
  readonly category: 'regular' | 'ant';
  readonly theme: FieldTheme;
  readonly accentColor: number;
  readonly geometry: OverworldGeometryMetadata;
  readonly portal: null;
}

export interface PortalFieldCatalogEntry extends BaseFieldCatalogEntry {
  readonly placement: 'instanced_portal';
  readonly category: 'hub' | 'retro_brick';
  readonly geometry: null;
  readonly portal: PortalGeometryMetadata;
}

export type FieldCatalogEntry = OverworldFieldCatalogEntry | PortalFieldCatalogEntry;

export type ProgressionGateId =
  | 'gate_5_bee'
  | 'gate_10_bee'
  | 'gate_15_bee'
  | 'gate_20_bee'
  | 'gate_25_bee'
  | 'gate_30_bee'
  | 'gate_35_bee';

export interface ProgressionGateCatalogEntry {
  readonly id: ProgressionGateId;
  readonly referenceId: string;
  readonly canonicalName: string;
  readonly mapDatabaseId: string;
  readonly requiredBees: number;
  readonly zoneUnlocked: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly interactionRadius: number;
  readonly passAxis: 'z' | 'x';
  readonly facing: string;
  readonly unlockedFieldIds: readonly string[];
  readonly evidence: FieldEvidenceMetadata;
}

export class FieldCatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FieldCatalogValidationError';
  }
}

const OVERWORLD_BY_ID = new Map<string, OverworldFieldPlotDef>(
  ALL_OVERWORLD_FIELDS.map((plot) => [plot.id, plot]),
);

const PORTAL_BY_ID = new Map<string, PortalInstancedFieldDef>(
  PORTAL_INSTANCED_FIELDS.map((portal) => [portal.id, portal]),
);

const GATE_LANDMARK_BY_ID = new Map(
  INTERACTIVE_LANDMARKS.filter((lm) => lm.kind === 'bee_gate').map((lm) => [lm.id, lm]),
);

function requireOverworldPlot(id: string): OverworldFieldPlotDef {
  const plot = OVERWORLD_BY_ID.get(id);
  if (!plot) {
    throw new FieldCatalogValidationError(
      `Missing overworld field plot '${id}' in worldTerrain.ts ALL_OVERWORLD_FIELDS.`,
    );
  }
  return plot;
}

function requirePortalField(legacyId: string): PortalInstancedFieldDef {
  const portal = PORTAL_BY_ID.get(legacyId);
  if (!portal) {
    throw new FieldCatalogValidationError(
      `Missing portal instanced field '${legacyId}' in worldTerrain.ts PORTAL_INSTANCED_FIELDS.`,
    );
  }
  return portal;
}

function requireGateLandmark(id: ProgressionGateId) {
  const landmark = GATE_LANDMARK_BY_ID.get(id);
  if (!landmark) {
    throw new FieldCatalogValidationError(
      `Missing progression gate landmark '${id}' in worldTerrain.ts INTERACTIVE_LANDMARKS.`,
    );
  }
  return landmark;
}

function requireCanonicalFieldRef(refId: string): WorldFieldReference {
  const ref = getFieldReference(refId);
  if (!ref) {
    throw new FieldCatalogValidationError(
      `Missing canonical field '${refId}' in WORLD_REFERENCE (bss_world_reference.json).`,
    );
  }
  return ref;
}

function normalizeColorPct(ref: WorldFieldReference): FlowerColorRatios {
  const { white, red, blue } = ref.flower_colors_pct;
  const total = white + red + blue;
  if (total <= 0) {
    throw new FieldCatalogValidationError(`Field '${ref.id}' has non-positive flower_colors_pct sum.`);
  }
  return {
    white: white / total,
    red: red / total,
    blue: blue / total,
  };
}

function mapPrimaryColor(ref: WorldFieldReference): PrimaryColorCategory {
  if (ref.dominant_color === 'white') return 'white';
  if (ref.dominant_color === 'red') return 'red';
  if (ref.dominant_color === 'blue') return 'blue';
  if (ref.dominant_color === 'red_blue_split') return 'red_blue';
  if (ref.dominant_color === 'mixed') return 'mixed';
  return 'unverified';
}

function buildSizeDistribution(ref: WorldFieldReference): FieldSizeDistributionMetadata {
  const tunableDefault =
    TUNABLE_DEFAULT_SIZE_WEIGHTS_BY_TIER[ref.required_bees] ??
    TUNABLE_DEFAULT_SIZE_WEIGHTS_BY_TIER[0];

  if (ref.flower_sizes_pct) {
    const sum =
      ref.flower_sizes_pct.small +
      ref.flower_sizes_pct.medium +
      ref.flower_sizes_pct.triple;
    const norm = sum > 0 ? sum : 100;
    return {
      verifiedWeights: {
        single: ref.flower_sizes_pct.small / norm,
        double: ref.flower_sizes_pct.medium / norm,
        triple: ref.flower_sizes_pct.triple / norm,
        large: 0,
        star: 0,
      },
      tunableDefaultWeights: tunableDefault,
      sizesVerified: true,
      note: 'Verified flower_sizes_pct bound directly from bss_world_reference.json.',
    };
  }

  return {
    verifiedWeights: null,
    tunableDefaultWeights: tunableDefault,
    sizesVerified: false,
    note: 'flower_sizes_pct is null in bss_world_reference.json; using explicit tunable Stage 3 tier default.',
  };
}

function mapEvidenceConfidence(ref: WorldFieldReference): EvidenceConfidence {
  if (ref.confidence_level === 'high') return 'verified';
  if (ref.confidence_level === 'medium') return 'partial';
  return 'unverified';
}

const GATE_ID_BY_BEES: Readonly<Record<number, ProgressionGateId | null>> = {
  0: null,
  5: 'gate_5_bee',
  10: 'gate_10_bee',
  15: 'gate_15_bee',
  20: 'gate_20_bee',
  25: 'gate_25_bee',
  30: 'gate_30_bee',
  35: 'gate_35_bee',
};

function makeOverworldEntryFromRef(
  terrainId: string,
  extraNotes?: string,
): OverworldFieldCatalogEntry {
  const plot = requireOverworldPlot(terrainId);
  const ref = requireCanonicalFieldRef(plot.referenceId);
  const isOvalMask = plot.flowerMaskShape === 'oval';

  return {
    id: plot.id,
    referenceId: ref.id,
    canonicalName: ref.name,
    zone: plot.zone,
    category: plot.fieldCategory === 'challenge' ? 'ant' : 'regular',
    placement: 'overworld',
    requiredBees: ref.required_bees,
    gateId: GATE_ID_BY_BEES[ref.required_bees] ?? null,
    nectar: ref.nectar,
    theme: plot.theme,
    accentColor: plot.accentColor,
    geometry: {
      shape: plot.shape,
      flowerMaskShape: isOvalMask ? 'oval' : 'rect',
      flowerMaskRadiusX: plot.flowerMaskRadiusX ?? null,
      flowerMaskRadiusZ: plot.flowerMaskRadiusZ ?? null,
      minX: plot.minX,
      maxX: plot.maxX,
      minZ: plot.minZ,
      maxZ: plot.maxZ,
      widthWu: Number((plot.maxX - plot.minX).toFixed(4)),
      depthWu: Number((plot.maxZ - plot.minZ).toFixed(4)),
      radiusWu: plot.shape === 'circle' ? (plot.radius ?? null) : null,
      elevationWu: plot.elevation,
      elevationConfidence: ref.coordinate_status === 'measured' ? 'verified' : 'estimated',
    },
    portal: null,
    flowerGrid: {
      cols: ref.dimensions_tiles?.w ?? null,
      rows: ref.dimensions_tiles?.d ?? null,
      totalFlowers: ref.flower_count,
      tileSizeStuds: CANONICAL_FLOWER_TILE_SIZE_STUDS,
      shape: isOvalMask ? 'oval' : ref.dimensions_tiles ? 'rect' : 'unknown',
      verified: ref.dimensions_tiles !== null,
      ...(isOvalMask
        ? {
            conflictNote:
              'Stump Field has dimensions_tiles: null and low confidence in bss_world_reference.json; 563 oval flower tiles are decoupled from its rectangular FlowerZone trigger.',
          }
        : {}),
    },
    colorDistribution: {
      primaryColor: mapPrimaryColor(ref),
      documentedRatios: normalizeColorPct(ref),
      visualFallbackRatios: null,
      ratiosVerified: true,
      note: 'Canonical flower_colors_pct bound directly from bss_world_reference.json.',
    },
    sizeDistribution: buildSizeDistribution(ref),
    evidence: {
      sources: ['src/data/bss_world_reference.json', ...ref.source_urls],
      referenceAssets: [...ref.reference_images],
      confidence: mapEvidenceConfidence(ref),
      referenceConfidence: ref.confidence_level,
      ...(extraNotes ? { notes: extraNotes } : {}),
    },
  };
}

function makePortalEntryFromRef(
  id: string,
  legacyTerrainId: string,
  referenceId: string,
  category: 'hub' | 'retro_brick',
  notes?: string,
): PortalFieldCatalogEntry {
  const portal = requirePortalField(legacyTerrainId);
  const ref = requireCanonicalFieldRef(referenceId);
  return {
    id,
    referenceId: ref.id,
    canonicalName: ref.name,
    zone: portal.zone,
    category,
    placement: 'instanced_portal',
    requiredBees: ref.required_bees,
    gateId: GATE_ID_BY_BEES[ref.required_bees] ?? null,
    nectar: ref.nectar,
    geometry: null,
    portal: {
      portalId: portal.portalId,
      portalName: portal.portalName,
      portalX: portal.portalX,
      portalY: portal.portalY,
      portalZ: portal.portalZ,
      legacyTerrainFieldId: portal.id,
    },
    flowerGrid: {
      cols: ref.dimensions_tiles?.w ?? null,
      rows: ref.dimensions_tiles?.d ?? null,
      totalFlowers: ref.flower_count,
      tileSizeStuds: CANONICAL_FLOWER_TILE_SIZE_STUDS,
      shape: ref.dimensions_tiles ? 'rect' : 'unknown',
      verified: ref.dimensions_tiles !== null,
    },
    colorDistribution: {
      primaryColor: mapPrimaryColor(ref),
      documentedRatios: normalizeColorPct(ref),
      visualFallbackRatios: null,
      ratiosVerified: true,
    },
    sizeDistribution: buildSizeDistribution(ref),
    evidence: {
      sources: ['src/data/bss_world_reference.json', ...ref.source_urls],
      referenceAssets: [...ref.reference_images],
      confidence: mapEvidenceConfidence(ref),
      referenceConfidence: ref.confidence_level,
      ...(notes ? { notes } : {}),
    },
  };
}

/**
 * All 18 continuous overworld fields (17 regular mountain fields + 1 enclosed Ant Field),
 * bound directly to `WORLD_REFERENCE` (`src/data/bss_world_reference.json`).
 */
export const OVERWORLD_FIELD_CATALOG: readonly OverworldFieldCatalogEntry[] = [
  // Starter Zone (5 regular fields)
  makeOverworldEntryFromRef('dandelion'),
  makeOverworldEntryFromRef('sunflower'),
  makeOverworldEntryFromRef('mushroom'),
  makeOverworldEntryFromRef('blue_flower'),
  makeOverworldEntryFromRef('clover', "Overhangs King Beetle's Lair (Y=-1) by 31 studs."),
  // 5-Bee Zone (3 regular fields)
  makeOverworldEntryFromRef('spider'),
  makeOverworldEntryFromRef('strawberry'),
  makeOverworldEntryFromRef('bamboo'),
  // 10-Bee Zone (2 regular fields)
  makeOverworldEntryFromRef('pineapple'),
  makeOverworldEntryFromRef(
    'stump',
    'Estimated low-confidence oval (563 flowers) inside rectangular FlowerZone trigger; dimensions_tiles remains null.',
  ),
  // 15-Bee Zone (4 regular fields)
  makeOverworldEntryFromRef('cactus', 'Separated from Pumpkin Patch by exact 5.0-stud wooden fence divider.'),
  makeOverworldEntryFromRef('pumpkin', 'Immediately North of Cactus Field across 5.0-stud fence divider.'),
  makeOverworldEntryFromRef('pine_tree'),
  makeOverworldEntryFromRef('rose', 'Lower 15-Bee Red terrace (+16), flush with 5-Bee elevation.'),
  // 25-Bee Zone (1 regular field)
  makeOverworldEntryFromRef('mountain_top', 'Sole 0% white field (50R/50B) and 100% Level 3 (Triple) flowers.'),
  // 35-Bee Zone (2 regular fields)
  makeOverworldEntryFromRef('coconut'),
  makeOverworldEntryFromRef('pepper'),
  // 20-Bee Zone (1 enclosed challenge field)
  makeOverworldEntryFromRef('ant', 'Enclosed Ant Challenge arena; Invigorating nectar metadata (planters disabled).'),
] as const;

/**
 * All 5 separate instanced / sub-place portal fields (1 Hive Hub + 4 Retro Swarm Brick Fields),
 * bound directly to `WORLD_REFERENCE` (`src/data/bss_world_reference.json`).
 */
export const PORTAL_FIELD_CATALOG: readonly PortalFieldCatalogEntry[] = [
  makePortalEntryFromRef('hub_field', 'hub_field', 'hub_field', 'hub'),
  makePortalEntryFromRef(
    'mixed_brick',
    'retro_yellow_brick',
    'mixed_brick_field',
    'retro_brick',
    'CONFLICT: Legacy worldTerrain.ts id retro_yellow_brick reconciled to canonical Mixed Brick Field (Stage 5 migrates sub-place portals).',
  ),
  makePortalEntryFromRef('blue_brick', 'retro_blue_brick', 'blue_brick_field', 'retro_brick'),
  makePortalEntryFromRef('red_brick', 'retro_red_brick', 'red_brick_field', 'retro_brick'),
  makePortalEntryFromRef(
    'white_brick',
    'retro_green_brick',
    'white_brick_field',
    'retro_brick',
    'CONFLICT: Legacy worldTerrain.ts id retro_green_brick reconciled to canonical White Brick Field (Stage 5 migrates sub-place portals).',
  ),
] as const;

/** Complete 23-field reconciled catalog (17 regular + 1 ant + 1 hub + 4 retro_brick = 13,735 flowers). */
export const FIELD_CATALOG: readonly FieldCatalogEntry[] = [
  ...OVERWORLD_FIELD_CATALOG,
  ...PORTAL_FIELD_CATALOG,
] as const;

/** The 5 Starter Meadow overworld fields. */
export const STARTER_MEADOW_FIELD_CATALOG: readonly OverworldFieldCatalogEntry[] =
  OVERWORLD_FIELD_CATALOG.filter((f) => f.requiredBees === 0);

function makeGateEntry(
  id: ProgressionGateId,
  spec: {
    canonicalName: string;
    mapDatabaseId: string;
    zoneUnlocked: string;
    facing: string;
    unlockedFieldIds: readonly string[];
    evidence: FieldEvidenceMetadata;
  },
): ProgressionGateCatalogEntry {
  const landmark = requireGateLandmark(id);
  if (typeof landmark.requiredBees !== 'number') {
    throw new FieldCatalogValidationError(`Gate '${id}' is missing requiredBees in worldTerrain.ts.`);
  }
  return {
    id,
    referenceId: landmark.referenceId ?? id,
    canonicalName: spec.canonicalName,
    mapDatabaseId: spec.mapDatabaseId,
    requiredBees: landmark.requiredBees,
    zoneUnlocked: spec.zoneUnlocked,
    x: landmark.x,
    y: landmark.y,
    z: landmark.z,
    interactionRadius: landmark.radius,
    passAxis: landmark.passAxis ?? 'z',
    facing: spec.facing,
    unlockedFieldIds: spec.unlockedFieldIds,
    evidence: spec.evidence,
  };
}

/**
 * All 7 canonical progression gate metadata records bound directly to WORLD_REFERENCE (Stage 4).
 */
export const PROGRESSION_GATE_CATALOG: readonly ProgressionGateCatalogEntry[] = [
  makeGateEntry('gate_5_bee', {
    canonicalName: 'Basic Bee Gate (5 Bees)',
    mapDatabaseId: 'G05_BASIC',
    zoneUnlocked: '5-Bee Zone',
    facing: 'South (+Z)',
    unlockedFieldIds: ['spider', 'strawberry', 'bamboo'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L119', 'docs/GAME_MECHANICS_DATABASE.md#L79-L81'],
      referenceAssets: ['public/references/world-map/gates/05-basic-bee-gate.webp'],
      confidence: 'partial',
    },
  }),
  makeGateEntry('gate_10_bee', {
    canonicalName: 'Brave Bee Gate (10 Bees)',
    mapDatabaseId: 'G10_BRAVE',
    zoneUnlocked: '10-Bee Zone',
    facing: 'South (+Z)',
    unlockedFieldIds: ['pineapple', 'stump', 'mixed_brick', 'blue_brick', 'red_brick', 'white_brick'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L120'],
      referenceAssets: ['public/references/world-map/gates/10-brave-bee-gate.webp'],
      confidence: 'partial',
    },
  }),
  makeGateEntry('gate_15_bee', {
    canonicalName: 'Honey Bee Gate (15 Bees)',
    mapDatabaseId: 'G15_HONEY',
    zoneUnlocked: '15-Bee Zone',
    facing: 'South (+Z)',
    unlockedFieldIds: ['cactus', 'pumpkin', 'pine_tree', 'rose'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L121'],
      referenceAssets: ['public/references/world-map/gates/15-honey-bee-gate.webp'],
      confidence: 'partial',
    },
  }),
  makeGateEntry('gate_20_bee', {
    canonicalName: 'Ant Gate (20 Bees)',
    mapDatabaseId: 'G20_ANT',
    zoneUnlocked: '20-Bee Zone',
    facing: 'North-West (-Z/-X)',
    unlockedFieldIds: ['ant', 'hub_field'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L122'],
      referenceAssets: ['public/references/world-map/gates/20-ant-gate.webp'],
      confidence: 'partial',
    },
  }),
  makeGateEntry('gate_25_bee', {
    canonicalName: 'Lion Bee Gate (25 Bees)',
    mapDatabaseId: 'G25_LION',
    zoneUnlocked: 'Mountain Top',
    facing: 'South (+Z)',
    unlockedFieldIds: ['mountain_top'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L123', 'docs/GAME_MECHANICS_DATABASE.md#L82'],
      referenceAssets: ['public/references/world-map/gates/25-lion-bee-gate.webp'],
      confidence: 'partial',
    },
  }),
  makeGateEntry('gate_30_bee', {
    canonicalName: 'Bear Gate (30 Bees)',
    mapDatabaseId: 'G30_BEAR',
    zoneUnlocked: '30-Bee Zone',
    facing: 'South (+Z)',
    unlockedFieldIds: [],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L105', 'docs/MAP_REFERENCE_DATABASE.md#L124'],
      referenceAssets: [
        'public/references/world-map/gates/30-bear-gate.webp',
        'public/references/world-map/full-map/bear-gate-30bee-birdseye.webp',
      ],
      confidence: 'verified',
      notes: '30-Bee zone intentionally has 0 flower fields.',
    },
  }),
  makeGateEntry('gate_35_bee', {
    canonicalName: 'Windy Bee Gate (35 Bees)',
    mapDatabaseId: 'G35_WINDY',
    zoneUnlocked: '35-Bee Zone',
    facing: 'North-East (+X/-Z)',
    unlockedFieldIds: ['coconut', 'pepper'],
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L125'],
      referenceAssets: ['public/references/world-map/gates/35-windy-bee-gate.webp'],
      confidence: 'verified',
    },
  }),
] as const;

const VALID_CATEGORIES = new Set<string>(['regular', 'ant', 'hub', 'retro_brick']);
const EXPECTED_GATE_BEES = [5, 10, 15, 20, 25, 30, 35] as const;

function validateRatios(ratios: FlowerColorRatios, label: string): void {
  const { white, red, blue } = ratios;
  for (const [k, v] of [
    ['white', white],
    ['red', red],
    ['blue', blue],
  ] as const) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
      throw new FieldCatalogValidationError(`${label}: invalid color ratio '${k}'=${String(v)}.`);
    }
  }
  const sum = white + red + blue;
  if (Math.abs(sum - 1) > 1e-6) {
    throw new FieldCatalogValidationError(`${label}: color ratios must sum to 1.0 (got ${sum}).`);
  }
}

export interface FieldCatalogValidationSummary {
  readonly totalFields: number;
  readonly regularCount: number;
  readonly antCount: number;
  readonly hubCount: number;
  readonly retroBrickCount: number;
  readonly overworldCount: number;
  readonly instancedCount: number;
  readonly gateCount: number;
}

/**
 * Strictly validates field & gate catalogs without silently coercing unknown/malformed data.
 */
export function validateFieldCatalog(
  fields: readonly FieldCatalogEntry[] = FIELD_CATALOG,
  gates: readonly ProgressionGateCatalogEntry[] = PROGRESSION_GATE_CATALOG,
): FieldCatalogValidationSummary {
  if (gates.length !== 7) {
    throw new FieldCatalogValidationError(`Expected exactly 7 progression gates, got ${gates.length}.`);
  }
  const gateMap = new Map<string, ProgressionGateCatalogEntry>();
  for (let i = 0; i < gates.length; i++) {
    const gate = gates[i];
    if (!gate.id || gateMap.has(gate.id)) {
      throw new FieldCatalogValidationError(`Duplicate or empty gate id '${gate.id}'.`);
    }
    if (gate.requiredBees !== EXPECTED_GATE_BEES[i]) {
      throw new FieldCatalogValidationError(
        `Gate '${gate.id}' requiredBees=${gate.requiredBees} does not match expected ${EXPECTED_GATE_BEES[i]}.`,
      );
    }
    if (
      !Number.isFinite(gate.x) ||
      !Number.isFinite(gate.y) ||
      !Number.isFinite(gate.z) ||
      !Number.isFinite(gate.interactionRadius) ||
      gate.interactionRadius <= 0
    ) {
      throw new FieldCatalogValidationError(`Gate '${gate.id}' has invalid coordinates or radius.`);
    }
    gateMap.set(gate.id, gate);
  }

  if (fields.length !== 23) {
    throw new FieldCatalogValidationError(`Expected exactly 23 distinct fields, got ${fields.length}.`);
  }

  const fieldIds = new Set<string>();
  let regularCount = 0;
  let antCount = 0;
  let hubCount = 0;
  let retroBrickCount = 0;
  let overworldCount = 0;
  let instancedCount = 0;

  for (const field of fields) {
    if (!field.id || !field.id.trim()) {
      throw new FieldCatalogValidationError('Field entry has empty id.');
    }
    if (fieldIds.has(field.id)) {
      throw new FieldCatalogValidationError(`Duplicate field id '${field.id}'.`);
    }
    fieldIds.add(field.id);

    if (!VALID_CATEGORIES.has(field.category)) {
      throw new FieldCatalogValidationError(
        `Field '${field.id}' has unknown category '${String(field.category)}'.`,
      );
    }
    if (!field.canonicalName || !field.canonicalName.trim()) {
      throw new FieldCatalogValidationError(`Field '${field.id}' has empty canonicalName.`);
    }
    if (!Number.isInteger(field.requiredBees) || field.requiredBees < 0) {
      throw new FieldCatalogValidationError(`Field '${field.id}' has invalid requiredBees.`);
    }

    if (field.requiredBees === 0) {
      if (field.gateId !== null) {
        throw new FieldCatalogValidationError(
          `Starter field '${field.id}' (0 bees) must have gateId=null.`,
        );
      }
    } else {
      if (field.gateId === null || !gateMap.has(field.gateId)) {
        throw new FieldCatalogValidationError(
          `Field '${field.id}' references unknown gateId '${String(field.gateId)}'.`,
        );
      }
      const gate = gateMap.get(field.gateId)!;
      if (gate.requiredBees !== field.requiredBees) {
        throw new FieldCatalogValidationError(
          `Field '${field.id}' requiredBees (${field.requiredBees}) != gate '${gate.id}' (${gate.requiredBees}).`,
        );
      }
    }

    const fieldId = field.id;
    if (field.placement === 'overworld') {
      overworldCount++;
      if (field.category !== 'regular' && field.category !== 'ant') {
        throw new FieldCatalogValidationError(
          `Overworld field '${fieldId}' cannot have instanced category '${String(field.category)}'.`,
        );
      }
      if (!field.geometry || field.portal !== null) {
        throw new FieldCatalogValidationError(
          `Overworld field '${fieldId}' must have geometry and portal=null.`,
        );
      }
      const g = field.geometry;
      if (
        !Number.isFinite(g.minX) ||
        !Number.isFinite(g.maxX) ||
        !Number.isFinite(g.minZ) ||
        !Number.isFinite(g.maxZ) ||
        g.minX >= g.maxX ||
        g.minZ >= g.maxZ ||
        !Number.isFinite(g.elevationWu)
      ) {
        throw new FieldCatalogValidationError(`Overworld field '${fieldId}' has invalid bounds.`);
      }
      if (g.shape === 'circle' && (g.radiusWu === null || !Number.isFinite(g.radiusWu) || g.radiusWu <= 0)) {
        throw new FieldCatalogValidationError(`Circular field '${fieldId}' must define positive radiusWu.`);
      }
    } else if (field.placement === 'instanced_portal') {
      instancedCount++;
      if (field.category !== 'hub' && field.category !== 'retro_brick') {
        throw new FieldCatalogValidationError(
          `Portal field '${fieldId}' cannot have overworld category '${String(field.category)}'.`,
        );
      }
      if (field.geometry !== null || !field.portal) {
        throw new FieldCatalogValidationError(
          `Portal field '${fieldId}' must have geometry=null and valid portal anchor.`,
        );
      }
    } else {
      const unknownField = field as unknown as { id?: string; placement?: unknown };
      throw new FieldCatalogValidationError(
        `Field '${String(unknownField.id)}' has unknown placement '${String(unknownField.placement)}'.`,
      );
    }

    if (field.category === 'regular') regularCount++;
    else if (field.category === 'ant') antCount++;
    else if (field.category === 'hub') hubCount++;
    else if (field.category === 'retro_brick') retroBrickCount++;

    const fg = field.flowerGrid;
    if (fg.shape === 'rect' && fg.cols !== null && fg.rows !== null) {
      if (!Number.isInteger(fg.cols) || fg.cols <= 0 || !Number.isInteger(fg.rows) || fg.rows <= 0) {
        throw new FieldCatalogValidationError(`Field '${field.id}' has invalid grid dimensions.`);
      }
      if (fg.totalFlowers !== null && fg.cols * fg.rows !== fg.totalFlowers) {
        throw new FieldCatalogValidationError(
          `Field '${field.id}' grid mismatch: ${fg.cols}x${fg.rows} != ${fg.totalFlowers}.`,
        );
      }
    }
    if (fg.totalFlowers !== null && (!Number.isInteger(fg.totalFlowers) || fg.totalFlowers <= 0)) {
      throw new FieldCatalogValidationError(`Field '${field.id}' has invalid totalFlowers.`);
    }

    if (field.colorDistribution.documentedRatios !== null) {
      validateRatios(field.colorDistribution.documentedRatios, `${field.id}.documentedRatios`);
    }
    if (field.colorDistribution.visualFallbackRatios !== null) {
      validateRatios(field.colorDistribution.visualFallbackRatios, `${field.id}.visualFallbackRatios`);
    }
    if (field.colorDistribution.ratiosVerified && field.colorDistribution.documentedRatios === null) {
      throw new FieldCatalogValidationError(
        `Field '${field.id}' marks ratiosVerified=true without documentedRatios.`,
      );
    }
  }

  for (const gate of gates) {
    for (const fid of gate.unlockedFieldIds) {
      if (!fieldIds.has(fid)) {
        throw new FieldCatalogValidationError(
          `Gate '${gate.id}' references unknown unlockedFieldId '${fid}'.`,
        );
      }
    }
  }

  if (regularCount !== 17 || antCount !== 1 || hubCount !== 1 || retroBrickCount !== 4) {
    throw new FieldCatalogValidationError(
      `Invalid field category breakdown: expected 17 regular + 1 ant + 1 hub + 4 retro_brick, ` +
        `got ${regularCount} regular + ${antCount} ant + ${hubCount} hub + ${retroBrickCount} retro_brick.`,
    );
  }

  return {
    totalFields: fields.length,
    regularCount,
    antCount,
    hubCount,
    retroBrickCount,
    overworldCount,
    instancedCount,
    gateCount: gates.length,
  };
}

export function getFieldById(id: string): FieldCatalogEntry | undefined {
  return FIELD_CATALOG.find((f) => f.id === id);
}

export function getGateById(id: ProgressionGateId): ProgressionGateCatalogEntry | undefined {
  return PROGRESSION_GATE_CATALOG.find((g) => g.id === id);
}
