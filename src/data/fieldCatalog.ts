/**
 * Reconciled 23-Field Catalog & 7 Progression Gate Metadata Registry (Stage 2 — Task 2.1).
 *
 * Single source of spatial truth:
 * - Overworld field bounds & elevations are sourced directly from `ALL_OVERWORLD_FIELDS`
 *   in `src/game/world/worldTerrain.ts` (never duplicated).
 * - Progression gate landmark anchors are sourced directly from `INTERACTIVE_LANDMARKS`
 *   in `src/game/world/worldTerrain.ts`.
 * - Reference metadata, classifications, flower grid dimensions, and known source
 *   conflicts/uncertainties are cited against `docs/MAP_REFERENCE_DATABASE.md`,
 *   `docs/GAME_MECHANICS_DATABASE.md`, and `docs/VISUAL_REFERENCE_MANIFEST.md`.
 *
 * Policy: Never invent coordinates, requirements, or unverified distributions.
 * Missing or conflicting reference details are explicitly flagged as unverified.
 */

import {
  ALL_OVERWORLD_FIELDS,
  INTERACTIVE_LANDMARKS,
  PORTAL_INSTANCED_FIELDS,
  type FieldTheme,
  type OverworldFieldPlotDef,
  type PortalInstancedFieldDef,
} from '../game/world/worldTerrain';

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
  readonly shape: 'rect' | 'circle' | 'unknown';
  readonly verified: boolean;
  readonly conflictNote?: string;
}

export interface FieldColorDistributionMetadata {
  readonly primaryColor: PrimaryColorCategory;
  /** Exact documented ratios from local reference docs, or null when unverified. */
  readonly documentedRatios: FlowerColorRatios | null;
  /**
   * Visual-reference-guided fallback weights used only when rendering live fields whose
   * exact numeric ratios are not tabulated in local reference docs. Always paired with
   * `ratiosVerified: false`.
   */
  readonly visualFallbackRatios: FlowerColorRatios | null;
  readonly ratiosVerified: boolean;
  readonly note?: string;
}

export interface FieldEvidenceMetadata {
  readonly sources: readonly string[];
  readonly referenceAssets: readonly string[];
  readonly confidence: EvidenceConfidence;
  readonly notes?: string;
}

export interface OverworldGeometryMetadata {
  readonly shape: 'rect' | 'circle';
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
  readonly canonicalName: string;
  readonly zone: string;
  readonly category: FieldCatalogCategory;
  readonly placement: FieldPlacementKind;
  readonly requiredBees: number;
  readonly gateId: ProgressionGateId | null;
  readonly flowerGrid: FlowerGridMetadata;
  readonly colorDistribution: FieldColorDistributionMetadata;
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
  readonly canonicalName: string;
  readonly mapDatabaseId: string;
  readonly requiredBees: number;
  readonly zoneUnlocked: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly interactionRadius: number;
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

function makeOverworldEntry(
  terrainId: string,
  spec: {
    canonicalName: string;
    category: 'regular' | 'ant';
    gateId: ProgressionGateId | null;
    elevationConfidence: 'verified' | 'estimated';
    flowerGrid: FlowerGridMetadata;
    colorDistribution: FieldColorDistributionMetadata;
    evidence: FieldEvidenceMetadata;
  },
): OverworldFieldCatalogEntry {
  const plot = requireOverworldPlot(terrainId);
  return {
    id: plot.id,
    canonicalName: spec.canonicalName,
    zone: plot.zone,
    category: spec.category,
    placement: 'overworld',
    requiredBees: plot.requiredBees,
    gateId: spec.gateId,
    theme: plot.theme,
    accentColor: plot.accentColor,
    geometry: {
      shape: plot.shape,
      minX: plot.minX,
      maxX: plot.maxX,
      minZ: plot.minZ,
      maxZ: plot.maxZ,
      widthWu: Number((plot.maxX - plot.minX).toFixed(4)),
      depthWu: Number((plot.maxZ - plot.minZ).toFixed(4)),
      radiusWu: plot.shape === 'circle' ? (plot.radius ?? null) : null,
      elevationWu: plot.elevation,
      elevationConfidence: spec.elevationConfidence,
    },
    portal: null,
    flowerGrid: spec.flowerGrid,
    colorDistribution: spec.colorDistribution,
    evidence: spec.evidence,
  };
}

function makePortalEntry(
  id: string,
  legacyTerrainId: string,
  spec: {
    canonicalName: string;
    category: 'hub' | 'retro_brick';
    requiredBees: number;
    gateId: ProgressionGateId;
    flowerGrid: FlowerGridMetadata;
    colorDistribution: FieldColorDistributionMetadata;
    evidence: FieldEvidenceMetadata;
  },
): PortalFieldCatalogEntry {
  const portal = requirePortalField(legacyTerrainId);
  return {
    id,
    canonicalName: spec.canonicalName,
    zone: portal.zone,
    category: spec.category,
    placement: 'instanced_portal',
    requiredBees: spec.requiredBees,
    gateId: spec.gateId,
    geometry: null,
    portal: {
      portalId: portal.portalId,
      portalName: portal.portalName,
      portalX: portal.portalX,
      portalY: portal.portalY,
      portalZ: portal.portalZ,
      legacyTerrainFieldId: portal.id,
    },
    flowerGrid: spec.flowerGrid,
    colorDistribution: spec.colorDistribution,
    evidence: spec.evidence,
  };
}

/**
 * All 18 continuous overworld fields: 17 regular open-world fields + 1 enclosed Ant Field.
 */
export const OVERWORLD_FIELD_CATALOG: readonly OverworldFieldCatalogEntry[] = [
  // --- Starter Zone (0 Bees, 5 regular fields) ---
  makeOverworldEntry('dandelion', {
    canonicalName: 'Dandelion Field',
    category: 'regular',
    gateId: null,
    elevationConfidence: 'verified',
    flowerGrid: { cols: 36, rows: 18, totalFlowers: 648, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.88, red: 0.06, blue: 0.06 },
      ratiosVerified: false,
      note: 'Primary color White verified in GAME_MECHANICS_DATABASE.md; exact R/B fleck ratios not numerically tabulated and estimated from public/references/fields/dandelion-field.webp.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L81', 'docs/GAME_MECHANICS_DATABASE.md#L75'],
      referenceAssets: [
        'public/references/fields/dandelion-field.webp',
        'public/references/world-map/fields/00-dandelion-field.webp',
      ],
      confidence: 'partial',
      notes: 'Grid 36x18 (648) and calibrated bounds verified; exact flower color/size percentages unverified.',
    },
  }),
  makeOverworldEntry('sunflower', {
    canonicalName: 'Sunflower Field',
    category: 'regular',
    gateId: null,
    elevationConfidence: 'verified',
    flowerGrid: { cols: 20, rows: 33, totalFlowers: 660, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: { white: 0.7, red: 0.15, blue: 0.15 },
      visualFallbackRatios: null,
      ratiosVerified: true,
      note: 'Verified 70% White / 15% Red / 15% Blue in docs/GAME_MECHANICS_DATABASE.md#L74.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L82', 'docs/GAME_MECHANICS_DATABASE.md#L74'],
      referenceAssets: [
        'public/references/fields/sunflower-field.webp',
        'public/references/world-map/fields/00-sunflower-field.webp',
      ],
      confidence: 'verified',
      notes: 'Grid 20x33 (660), bounds, and 70/15/15 color ratio verified; per-size ratios remain unverified.',
    },
  }),
  makeOverworldEntry('mushroom', {
    canonicalName: 'Mushroom Field',
    category: 'regular',
    gateId: null,
    elevationConfidence: 'verified',
    flowerGrid: { cols: 32, rows: 23, totalFlowers: 736, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.3, red: 0.7, blue: 0.0 },
      ratiosVerified: false,
      note: 'Primary color Red verified in GAME_MECHANICS_DATABASE.md; exact R/W split estimated from public/references/fields/mushroom-field.webp.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L83', 'docs/GAME_MECHANICS_DATABASE.md#L76'],
      referenceAssets: [
        'public/references/fields/mushroom-field.webp',
        'public/references/world-map/fields/00-mushroom-field.webp',
      ],
      confidence: 'partial',
      notes: 'Grid 32x23 (736) and bounds verified; exact color/size percentages unverified.',
    },
  }),
  makeOverworldEntry('blue_flower', {
    canonicalName: 'Blue Flower Field',
    category: 'regular',
    gateId: null,
    elevationConfidence: 'verified',
    flowerGrid: { cols: 43, rows: 17, totalFlowers: 731, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'blue',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.35, red: 0.0, blue: 0.65 },
      ratiosVerified: false,
      note: 'Primary color Blue verified in GAME_MECHANICS_DATABASE.md; exact B/W split estimated from public/references/fields/blue-flower-field-gameplay-wide.webp.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L84', 'docs/GAME_MECHANICS_DATABASE.md#L77'],
      referenceAssets: [
        'public/references/fields/blue-flower-field-gameplay-wide.webp',
        'public/references/world-map/fields/00-blue-flower-field.webp',
      ],
      confidence: 'partial',
      notes: 'Grid 43x17 (731) and bounds verified; exact color/size percentages unverified.',
    },
  }),
  makeOverworldEntry('clover', {
    canonicalName: 'Clover Field',
    category: 'regular',
    gateId: null,
    elevationConfidence: 'verified',
    flowerGrid: {
      cols: 26,
      rows: 29,
      totalFlowers: 754,
      shape: 'rect',
      verified: true,
      conflictNote:
        'MAP_REFERENCE_DATABASE.md#L85 specifies 26x29 (E-W x N-S) matching the 17.6x19.0 wu plot; GAME_MECHANICS_DATABASE.md#L78 lists transposed 29x26 with identical 754 total.',
    },
    colorDistribution: {
      primaryColor: 'mixed',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.34, red: 0.33, blue: 0.33 },
      ratiosVerified: false,
      note: 'Mixed (R/B/W) verified in GAME_MECHANICS_DATABASE.md; exact numeric ratios not tabulated and approximated evenly from public/references/fields/clover-field.webp.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L85', 'docs/GAME_MECHANICS_DATABASE.md#L78'],
      referenceAssets: [
        'public/references/fields/clover-field.webp',
        'public/references/world-map/fields/00-clover-field.webp',
      ],
      confidence: 'partial',
      notes: 'Total 754 and +3.5 wu plateau verified; axis transpose noted between map & mechanics docs; exact color/size percentages unverified.',
    },
  }),

  // --- 5-Bee Zone (3 regular fields) ---
  makeOverworldEntry('spider', {
    canonicalName: 'Spider Field',
    category: 'regular',
    gateId: 'gate_5_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 28, rows: 26, totalFlowers: 728, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: null,
      visualFallbackRatios: { white: 1.0, red: 0.0, blue: 0.0 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from GAME_MECHANICS_DATABASE.md#L79 (Primary White) & 05-spider-field.webp; exact numeric percentages unverified in local docs.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L86', 'docs/GAME_MECHANICS_DATABASE.md#L79'],
      referenceAssets: ['public/references/world-map/fields/05-spider-field.webp'],
      confidence: 'partial',
    },
  }),
  makeOverworldEntry('strawberry', {
    canonicalName: 'Strawberry Field',
    category: 'regular',
    gateId: 'gate_5_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 22, rows: 26, totalFlowers: 572, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.25, red: 0.75, blue: 0.0 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from GAME_MECHANICS_DATABASE.md#L80 (Primary Red) & 05-strawberry-field.webp; exact numeric percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L87', 'docs/GAME_MECHANICS_DATABASE.md#L80'],
      referenceAssets: ['public/references/world-map/fields/05-strawberry-field.webp'],
      confidence: 'partial',
      notes: 'Minor minX delta preserved from worldTerrain.ts (-19.6 vs -21.4 in MAP_REFERENCE_DATABASE.md#L87).',
    },
  }),
  makeOverworldEntry('bamboo', {
    canonicalName: 'Bamboo Field',
    category: 'regular',
    gateId: 'gate_5_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 39, rows: 18, totalFlowers: 702, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'blue',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.25, red: 0.0, blue: 0.75 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from GAME_MECHANICS_DATABASE.md#L81 (Primary Blue) & 05-bamboo-field.webp; exact numeric percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L88', 'docs/GAME_MECHANICS_DATABASE.md#L81'],
      referenceAssets: ['public/references/world-map/fields/05-bamboo-field.webp'],
      confidence: 'partial',
    },
  }),

  // --- 10-Bee Zone (2 regular fields) ---
  makeOverworldEntry('pineapple', {
    canonicalName: 'Pineapple Patch',
    category: 'regular',
    gateId: 'gate_10_bee',
    elevationConfidence: 'verified',
    flowerGrid: {
      cols: 33,
      rows: 23,
      totalFlowers: 759,
      shape: 'rect',
      verified: true,
      conflictNote: 'NW/NE edges are roof-overhung in top-down render; unobstructed visible footprint is 17.0x15.6 wu.',
    },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.85, red: 0.08, blue: 0.07 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/fields/pineapple-patch.webp (predominantly white with sparse red/blue); 10-Bee color table deferred in GAME_MECHANICS_DATABASE.md#L84.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L89'],
      referenceAssets: [
        'public/references/fields/pineapple-patch.webp',
        'public/references/world-map/fields/10-pineapple-patch.webp',
      ],
      confidence: 'partial',
    },
  }),
  makeOverworldEntry('stump', {
    canonicalName: 'Stump Field',
    category: 'regular',
    gateId: 'gate_10_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: null, rows: null, totalFlowers: 563, shape: 'circle', verified: true },
    colorDistribution: {
      primaryColor: 'blue',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.16, red: 0.06, blue: 0.78 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/10-stump-field.webp (predominantly blue with white and sparse red); 10-Bee color table deferred in GAME_MECHANICS_DATABASE.md#L84.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L90'],
      referenceAssets: ['public/references/world-map/fields/10-stump-field.webp'],
      confidence: 'partial',
    },
  }),

  // --- 15-Bee Zone (4 regular fields) ---
  makeOverworldEntry('cactus', {
    canonicalName: 'Cactus Field',
    category: 'regular',
    gateId: 'gate_15_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 33, rows: 18, totalFlowers: 594, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red_blue',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.1, red: 0.45, blue: 0.45 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/15-cactus-field.webp (split red/blue with sparse white); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L91'],
      referenceAssets: ['public/references/world-map/fields/15-cactus-field.webp'],
      confidence: 'partial',
      notes: 'Minor maxZ delta preserved from worldTerrain.ts (-60.2 vs -59.6 in MAP_REFERENCE_DATABASE.md#L91).',
    },
  }),
  makeOverworldEntry('pumpkin', {
    canonicalName: 'Pumpkin Patch',
    category: 'regular',
    gateId: 'gate_15_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 33, rows: 17, totalFlowers: 561, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.65, red: 0.18, blue: 0.17 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/15-pumpkin-patch.webp (predominantly white with red/blue accents); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L92'],
      referenceAssets: ['public/references/world-map/fields/15-pumpkin-patch.webp'],
      confidence: 'partial',
    },
  }),
  makeOverworldEntry('pine_tree', {
    canonicalName: 'Pine Tree Forest',
    category: 'regular',
    gateId: 'gate_15_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 23, rows: 31, totalFlowers: 713, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'blue',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.2, red: 0.0, blue: 0.8 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/fields/pine-tree-forest.webp (predominantly blue with white); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L93'],
      referenceAssets: [
        'public/references/fields/pine-tree-forest.webp',
        'public/references/world-map/fields/15-pine-tree-forest.webp',
      ],
      confidence: 'partial',
    },
  }),
  makeOverworldEntry('rose', {
    canonicalName: 'Rose Field',
    category: 'regular',
    gateId: 'gate_15_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 31, rows: 20, totalFlowers: 620, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.2, red: 0.8, blue: 0.0 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/15-rose-field.webp (predominantly red with white); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L94'],
      referenceAssets: ['public/references/world-map/fields/15-rose-field.webp'],
      confidence: 'partial',
    },
  }),

  // --- 25-Bee Zone (1 regular field) ---
  makeOverworldEntry('mountain_top', {
    canonicalName: 'Mountain Top Field',
    category: 'regular',
    gateId: 'gate_25_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 24, rows: 28, totalFlowers: 672, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red_blue',
      documentedRatios: { white: 0.0, red: 0.5, blue: 0.5 },
      visualFallbackRatios: null,
      ratiosVerified: true,
      note: 'Verified 50/50 Red/Blue Triple flowers in docs/GAME_MECHANICS_DATABASE.md#L82.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L95', 'docs/GAME_MECHANICS_DATABASE.md#L82'],
      referenceAssets: [
        'public/references/fields/mountain-top-field.webp',
        'public/references/world-map/fields/25-mountain-top-field.webp',
      ],
      confidence: 'verified',
    },
  }),

  // --- 35-Bee Zone (2 regular fields; estimated Y per MAP_REFERENCE_DATABASE.md#L206) ---
  makeOverworldEntry('coconut', {
    canonicalName: 'Coconut Field',
    category: 'regular',
    gateId: 'gate_35_bee',
    elevationConfidence: 'estimated',
    flowerGrid: { cols: 30, rows: 21, totalFlowers: 630, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'white',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.8, red: 0.1, blue: 0.1 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/35-coconut-field.webp (predominantly white with sparse red/blue); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L96', 'docs/MAP_REFERENCE_DATABASE.md#L206'],
      referenceAssets: ['public/references/world-map/fields/35-coconut-field.webp'],
      confidence: 'partial',
      notes: 'X/Z pixel-verified; elevation +2.0 wu marked EST-Y in MAP_REFERENCE_DATABASE.md#L206.',
    },
  }),
  makeOverworldEntry('pepper', {
    canonicalName: 'Pepper Patch',
    category: 'regular',
    gateId: 'gate_35_bee',
    elevationConfidence: 'estimated',
    flowerGrid: { cols: 21, rows: 27, totalFlowers: 567, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'red',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.18, red: 0.82, blue: 0.0 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/35-pepper-patch.webp (predominantly red with white); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L97', 'docs/MAP_REFERENCE_DATABASE.md#L206'],
      referenceAssets: ['public/references/world-map/fields/35-pepper-patch.webp'],
      confidence: 'partial',
      notes: 'X/Z pixel-verified; elevation +6.0 wu marked EST-Y in MAP_REFERENCE_DATABASE.md#L206.',
    },
  }),

  // --- 20-Bee Enclosed Challenge Field (1 ant field) ---
  makeOverworldEntry('ant', {
    canonicalName: 'Ant Field',
    category: 'ant',
    gateId: 'gate_20_bee',
    elevationConfidence: 'verified',
    flowerGrid: { cols: 32, rows: 12, totalFlowers: 384, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'mixed',
      documentedRatios: null,
      visualFallbackRatios: { white: 0.34, red: 0.33, blue: 0.33 },
      ratiosVerified: false,
      note: 'Provisional visual fallback from public/references/world-map/fields/20-ant-field.webp (mixed red/blue/white); exact percentages unverified.',
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L98', 'docs/MAP_REFERENCE_DATABASE.md#L205'],
      referenceAssets: ['public/references/world-map/fields/20-ant-field.webp'],
      confidence: 'partial',
      notes: 'Enclosed challenge arena box on continuous overworld; southern edge cropped +-1 wu in primary top-down render.',
    },
  }),
] as const;

/**
 * All 5 instanced / portal fields (1 Hub + 4 Retro Brick), strictly separated from overworld geometry.
 */
export const PORTAL_FIELD_CATALOG: readonly PortalFieldCatalogEntry[] = [
  makePortalEntry('hub_field', 'hub_field', {
    canonicalName: 'Hub Field',
    category: 'hub',
    requiredBees: 20,
    gateId: 'gate_20_bee',
    flowerGrid: { cols: null, rows: null, totalFlowers: 697, shape: 'unknown', verified: true },
    colorDistribution: {
      primaryColor: 'unverified',
      documentedRatios: null,
      visualFallbackRatios: null,
      ratiosVerified: false,
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L99', 'docs/MAP_REFERENCE_DATABASE.md#L173'],
      referenceAssets: ['public/references/world-map/fields/20-hub-field.webp'],
      confidence: 'partial',
      notes: 'Accessed via Hive Hub Portal in 20-Bee Zone; exact row/col layout unverified.',
    },
  }),
  makePortalEntry('mixed_brick', 'retro_yellow_brick', {
    canonicalName: 'Mixed Brick Field',
    category: 'retro_brick',
    requiredBees: 10,
    gateId: 'gate_10_bee',
    flowerGrid: { cols: 19, rows: 19, totalFlowers: 361, shape: 'rect', verified: true },
    colorDistribution: {
      primaryColor: 'unverified',
      documentedRatios: null,
      visualFallbackRatios: null,
      ratiosVerified: false,
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L100', 'docs/MAP_REFERENCE_DATABASE.md#L172'],
      referenceAssets: ['public/references/world-map/transport/retro-brick-arena.webp'],
      confidence: 'unverified',
      notes:
        'CONFLICT: docs/MAP_REFERENCE_DATABASE.md#L100 names this "Mixed Brick Field" (19x19 = 361), whereas worldTerrain.ts PORTAL_INSTANCED_FIELDS uses legacy id "retro_yellow_brick" ("Yellow Brick Field"). Preserved worldTerrain.ts untouched; flagged for reconciliation.',
    },
  }),
  makePortalEntry('blue_brick', 'retro_blue_brick', {
    canonicalName: 'Blue Brick Field',
    category: 'retro_brick',
    requiredBees: 10,
    gateId: 'gate_10_bee',
    flowerGrid: { cols: null, rows: null, totalFlowers: null, shape: 'unknown', verified: false },
    colorDistribution: {
      primaryColor: 'unverified',
      documentedRatios: null,
      visualFallbackRatios: null,
      ratiosVerified: false,
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L101', 'docs/MAP_REFERENCE_DATABASE.md#L172'],
      referenceAssets: ['public/references/world-map/transport/retro-brick-arena.webp'],
      confidence: 'unverified',
      notes: 'Grid count and color ratios not documented in local references.',
    },
  }),
  makePortalEntry('red_brick', 'retro_red_brick', {
    canonicalName: 'Red Brick Field',
    category: 'retro_brick',
    requiredBees: 10,
    gateId: 'gate_10_bee',
    flowerGrid: { cols: null, rows: null, totalFlowers: null, shape: 'unknown', verified: false },
    colorDistribution: {
      primaryColor: 'unverified',
      documentedRatios: null,
      visualFallbackRatios: null,
      ratiosVerified: false,
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L102', 'docs/MAP_REFERENCE_DATABASE.md#L172'],
      referenceAssets: ['public/references/world-map/transport/retro-brick-arena.webp'],
      confidence: 'unverified',
      notes: 'Grid count and color ratios not documented in local references.',
    },
  }),
  makePortalEntry('white_brick', 'retro_green_brick', {
    canonicalName: 'White Brick Field',
    category: 'retro_brick',
    requiredBees: 10,
    gateId: 'gate_10_bee',
    flowerGrid: { cols: null, rows: null, totalFlowers: null, shape: 'unknown', verified: false },
    colorDistribution: {
      primaryColor: 'unverified',
      documentedRatios: null,
      visualFallbackRatios: null,
      ratiosVerified: false,
    },
    evidence: {
      sources: ['docs/MAP_REFERENCE_DATABASE.md#L103', 'docs/MAP_REFERENCE_DATABASE.md#L172'],
      referenceAssets: ['public/references/world-map/transport/retro-brick-arena.webp'],
      confidence: 'unverified',
      notes:
        'CONFLICT: docs/MAP_REFERENCE_DATABASE.md#L103 names this "White Brick Field", whereas worldTerrain.ts PORTAL_INSTANCED_FIELDS uses legacy id "retro_green_brick" ("Green Brick Field"). Preserved worldTerrain.ts untouched; flagged for reconciliation.',
    },
  }),
] as const;

/** Complete 23-field reconciled catalog (17 regular + 1 ant + 1 hub + 4 retro_brick). */
export const FIELD_CATALOG: readonly FieldCatalogEntry[] = [
  ...OVERWORLD_FIELD_CATALOG,
  ...PORTAL_FIELD_CATALOG,
] as const;

/** The 5 Starter Meadow overworld fields populated in Task 2.3. */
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
    canonicalName: spec.canonicalName,
    mapDatabaseId: spec.mapDatabaseId,
    requiredBees: landmark.requiredBees,
    zoneUnlocked: spec.zoneUnlocked,
    x: landmark.x,
    y: landmark.y,
    z: landmark.z,
    interactionRadius: landmark.radius,
    facing: spec.facing,
    unlockedFieldIds: spec.unlockedFieldIds,
    evidence: spec.evidence,
  };
}

/**
 * All 7 progression gate metadata records reconciled between worldTerrain.ts and MAP_REFERENCE_DATABASE.md.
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
      notes: 'worldTerrain.ts anchor (15.8, 4.5, -39.2) vs MAP_REFERENCE_DATABASE.md (15.6, 4.5, -38.4); terrain anchor preserved.',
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
      notes: 'worldTerrain.ts anchor (55.8, 9.5, -61.4) vs MAP_REFERENCE_DATABASE.md (55.8, 9.5, -61.6); Retro Swarm Portal sits inside 10-Bee Zone.',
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
      notes: 'worldTerrain.ts anchor (-23.8, 9.5, -60.6) vs MAP_REFERENCE_DATABASE.md (-23.8, 9.5, -59.6).',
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
      notes: 'worldTerrain.ts anchor (25.6, 1.0, 24.8) vs MAP_REFERENCE_DATABASE.md (25.6, 1.0, 24.4); Hive Hub Portal sits inside 20-Bee Zone.',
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
      notes: 'worldTerrain.ts anchor (34.2, 18.5, -64.2) vs MAP_REFERENCE_DATABASE.md (33.4, 18.5, -63.6).',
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
      notes: '30-Bee Onett platform intentionally has 0 flower fields (verified in MAP_REFERENCE_DATABASE.md#L105). Exact coordinates match (22.6, 18.5, -96.8).',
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
      notes: 'Exact coordinates match (-45.8, 0.0, 18.6).',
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
