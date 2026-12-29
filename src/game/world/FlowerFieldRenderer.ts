/**
 * Instanced 3D Flower Tile Renderer (Stage 2 — Tasks 2.2 & 2.3).
 *
 * Renders thousands of live square BSS flower tiles across the Starter Meadow using
 * at most 15 shared `THREE.InstancedMesh` draw calls (3 colors x 5 documented sizes).
 *
 * Key engineering invariants:
 * - Single shared unit BoxGeometry with remapped UVs (top face = bright-green tile +
 *   crisp 2D flower bloom(s); vertical sides = darker shadow-green exposed on depletion).
 * - Zero per-frame heap allocations: pre-allocated scratch Matrix4/Vector3/Quaternion.
 * - Dirty-only matrix uploads: only tiles whose pollen state changed are recomputed and
 *   only buckets touched that frame set `instanceMatrix.needsUpdate = true`.
 * - Bounded resource lifecycle: `dispose()` cleans up every geometry, material, and texture.
 */

import * as THREE from 'three';
import {
  FLOWER_COLOR_DEFS,
  FLOWER_COLORS,
  FLOWER_SIMULATION_CONFIG,
  FLOWER_SIZES,
  type FlowerColor,
  type FlowerSize,
} from '../../data/flowerTypes';
import {
  FlowerFieldSystem,
  getTileVisualSinkOffset,
  type FlowerFieldInstanceData,
} from './FlowerFieldSystem';

const BUCKET_COUNT = FLOWER_COLORS.length * FLOWER_SIZES.length; // 3 x 5 = 15

interface TileBucketRef {
  readonly bucketIndex: number;
  readonly instanceIndex: number;
}

interface BucketRenderEntry {
  readonly color: FlowerColor;
  readonly size: FlowerSize;
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.MeshStandardMaterial;
  readonly texture: THREE.CanvasTexture;
}

export interface FlowerRendererMetrics {
  readonly totalInstances: number;
  readonly activeDrawCalls: number;
  readonly bucketCount: number;
  readonly lastSyncUpdatedInstances: number;
}

function getBucketIndex(colorIndex: number, sizeIndex: number): number {
  return colorIndex * FLOWER_SIZES.length + sizeIndex;
}

/**
 * Builds a single unit BoxGeometry whose top face (+Y) maps to the upper 75% of the
 * tile texture (bright green grass + flower bloom) and whose 4 side faces map to the
 * lower 25% dark-green strip so depleted tiles reveal crisp shadowed square pits.
 */
function createFlowerTileBoxGeometry(): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uv = geo.getAttribute('uv');
  // Three.js BoxGeometry face order: 0:+X, 1:-X, 2:+Y(top), 3:-Y(bottom), 4:+Z, 5:-Z
  // Each face occupies 4 vertices (indices face*4 .. face*4+3).
  for (let face = 0; face < 6; face++) {
    const base = face * 4;
    if (face === 2) {
      // Top face -> upper [0.25, 1.0] V band (canvas y = 0..96)
      uv.setXY(base + 0, 0.01, 0.99);
      uv.setXY(base + 1, 0.99, 0.99);
      uv.setXY(base + 2, 0.01, 0.26);
      uv.setXY(base + 3, 0.99, 0.26);
    } else {
      // Sides & bottom -> lower [0.02, 0.22] V band (canvas y = 100..125, dark grass side)
      uv.setXY(base + 0, 0.05, 0.21);
      uv.setXY(base + 1, 0.95, 0.21);
      uv.setXY(base + 2, 0.05, 0.03);
      uv.setXY(base + 3, 0.95, 0.03);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function drawFourPetalBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  petalOffset: number,
  petalRadius: number,
  centerRadius: number,
  petalHex: string,
  centerHex: string,
): void {
  // Subtle dark-green drop shadow beneath the bloom for crisp 3D depth
  ctx.fillStyle = 'rgba(14, 52, 12, 0.34)';
  ctx.beginPath();
  ctx.arc(cx + 1.5, cy + 2.2, petalOffset + petalRadius * 0.72, 0, Math.PI * 2);
  ctx.fill();

  const offsets = [
    [-petalOffset, 0],
    [petalOffset, 0],
    [0, -petalOffset],
    [0, petalOffset],
  ];

  // Crisp dark outline ring + saturated glossy petal fill
  for (const [ox, oy] of offsets) {
    ctx.fillStyle = 'rgba(16, 28, 16, 0.38)';
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, petalRadius + 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = petalHex;
  for (const [ox, oy] of offsets) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, petalRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy plastic top-left highlight dots on petals
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  for (const [ox, oy] of offsets) {
    ctx.beginPath();
    ctx.arc(cx + ox - petalRadius * 0.28, cy + oy - petalRadius * 0.28, petalRadius * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Contrasting center bud with crisp ring
  ctx.fillStyle = 'rgba(20, 24, 16, 0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius + 1.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = centerHex;
  ctx.beginPath();
  ctx.arc(cx, cy, centerRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.arc(cx - centerRadius * 0.28, cy - centerRadius * 0.28, centerRadius * 0.32, 0, Math.PI * 2);
  ctx.fill();
}

function drawStarBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  petalHex: string,
  centerHex: string,
): void {
  // Golden halo behind Star (Tier 5) blooms
  ctx.fillStyle = 'rgba(255, 224, 64, 0.52)';
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius + 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = petalHex;
  ctx.strokeStyle = 'rgba(20, 32, 16, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = centerHex;
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius * 0.68, 0, Math.PI * 2);
  ctx.fill();
}

function createFlowerTileTexture(
  color: FlowerColor,
  size: FlowerSize,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Upper 128x96 region: lush emerald/lime BSS square grass tile top
    ctx.fillStyle = '#48b836';
    ctx.fillRect(0, 0, 128, 96);

    // Crisp beveled glossy inset tile face
    ctx.fillStyle = '#56c942';
    ctx.fillRect(5, 4, 118, 88);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 5, 116, 86);
    ctx.strokeStyle = '#2b7d20';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 92);

    // Lower 128x32 region: deeper emerald-shadow side wall exposed on depletion
    ctx.fillStyle = '#27701e';
    ctx.fillRect(0, 96, 128, 32);
    ctx.fillStyle = '#1b5214';
    ctx.fillRect(0, 114, 128, 14);

    const colorDef = FLOWER_COLOR_DEFS[color];
    const petal = colorDef.petalHex;
    const center = colorDef.centerHex;

    // Draw distinct, readable BSS bloom count/pattern for all 5 flower sizes (top region 128x96)
    if (size === 'single') {
      drawFourPetalBloom(ctx, 64, 48, 12.2, 9.8, 7.4, petal, center);
    } else if (size === 'double') {
      drawFourPetalBloom(ctx, 41, 33, 10.0, 8.0, 6.0, petal, center);
      drawFourPetalBloom(ctx, 87, 63, 10.0, 8.0, 6.0, petal, center);
    } else if (size === 'triple') {
      drawFourPetalBloom(ctx, 64, 25, 9.2, 7.4, 5.5, petal, center);
      drawFourPetalBloom(ctx, 37, 64, 9.2, 7.4, 5.5, petal, center);
      drawFourPetalBloom(ctx, 91, 64, 9.2, 7.4, 5.5, petal, center);
    } else if (size === 'large') {
      ctx.fillStyle = 'rgba(14, 52, 12, 0.32)';
      ctx.beginPath();
      ctx.arc(66, 51, 31, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.fillStyle = 'rgba(16, 28, 16, 0.38)';
        ctx.beginPath();
        ctx.arc(64 + Math.cos(a) * 18.5, 48 + Math.sin(a) * 14.5, 13.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = petal;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(64 + Math.cos(a) * 18.5, 48 + Math.sin(a) * 14.5, 12.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = center;
      ctx.beginPath();
      ctx.arc(64, 48, 11.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Star (Tier 5) flower
      drawStarBloom(ctx, 64, 48, 31, 13.5, petal, center);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export class FlowerFieldRenderer {
  private readonly system: FlowerFieldSystem;
  private readonly root = new THREE.Group();
  private readonly sharedGeometry: THREE.BoxGeometry;
  private readonly buckets: (BucketRenderEntry | null)[] = new Array(BUCKET_COUNT).fill(null);
  private readonly fieldTileMappings: TileBucketRef[][] = [];
  private readonly bucketDirtyFlags = new Uint8Array(BUCKET_COUNT);
  private readonly totalInstances: number;
  private readonly activeDrawCalls: number;
  private lastSyncUpdatedInstances = 0;

  // Pre-allocated scratch math objects (zero per-frame heap allocations)
  private readonly scratchMatrix = new THREE.Matrix4();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchScale = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    system: FlowerFieldSystem,
    maxAnisotropy: number,
  ) {
    this.system = system;
    this.root.name = 'CanonicalOverworldFlowerFields';
    this.sharedGeometry = createFlowerTileBoxGeometry();

    // Pass 1: count instances per (color, size) bucket across all managed fields
    const bucketCounts = new Int32Array(BUCKET_COUNT);
    const fields = system.getFields();
    let total = 0;
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      for (let i = 0; i < field.count; i++) {
        bucketCounts[getBucketIndex(field.colorIndex[i], field.sizeIndex[i])]++;
        total++;
      }
    }
    this.totalInstances = total;

    // Pass 2: create one InstancedMesh per non-empty (color, size) bucket
    let drawCalls = 0;
    for (let ci = 0; ci < FLOWER_COLORS.length; ci++) {
      for (let si = 0; si < FLOWER_SIZES.length; si++) {
        const bIdx = getBucketIndex(ci, si);
        const count = bucketCounts[bIdx];
        if (count <= 0) continue;

        const color = FLOWER_COLORS[ci];
        const size = FLOWER_SIZES[si];
        const texture = createFlowerTileTexture(color, size, maxAnisotropy);
        const material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: texture,
          roughness: 0.46,
          metalness: 0.04,
        });
        const mesh = new THREE.InstancedMesh(this.sharedGeometry, material, count);
        mesh.name = `FlowerTiles_${color}_${size}`;
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.frustumCulled = false; // Spans multiple Starter Meadow plots; avoids incorrect bounding-sphere cull
        this.root.add(mesh);
        this.buckets[bIdx] = { color, size, mesh, material, texture };
        drawCalls++;
      }
    }
    this.activeDrawCalls = drawCalls;

    // Pass 3: map every (fieldIndex, tileIndex) -> (bucketIndex, instanceIndex)
    const bucketCursors = new Int32Array(BUCKET_COUNT);
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      const mapping: TileBucketRef[] = new Array(field.count);
      for (let i = 0; i < field.count; i++) {
        const bIdx = getBucketIndex(field.colorIndex[i], field.sizeIndex[i]);
        const instIdx = bucketCursors[bIdx]++;
        mapping[i] = { bucketIndex: bIdx, instanceIndex: instIdx };
      }
      this.fieldTileMappings.push(mapping);
    }

    scene.add(this.root);
    this.syncDirty();
  }

  private writeTileMatrix(
    field: FlowerFieldInstanceData,
    tileIndex: number,
    ref: TileBucketRef,
  ): void {
    const bucket = this.buckets[ref.bucketIndex];
    if (!bucket) return;

    const max = field.maxPollen[tileIndex];
    const ratio = max > 0 ? field.currentPollen[tileIndex] / max : 0;
    const sinkOffset = getTileVisualSinkOffset(ratio);
    const sizeIdx = field.sizeIndex[tileIndex];
    const tierHeightBonus = sizeIdx * 0.16 * ratio;
    const blockH = FLOWER_SIMULATION_CONFIG.tileBlockHeightWu + tierHeightBonus;
    const topY =
      field.elevation +
      FLOWER_SIMULATION_CONFIG.fullTileTopOffsetWu +
      tierHeightBonus -
      sinkOffset;
    const centerY = topY - blockH * 0.5;
    const seam = FLOWER_SIMULATION_CONFIG.tileSeamScale;

    this.scratchPos.set(field.worldX[tileIndex], centerY, field.worldZ[tileIndex]);
    this.scratchScale.set(field.tileWidthWu * seam, blockH, field.tileDepthWu * seam);
    this.scratchMatrix.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
    bucket.mesh.setMatrixAt(ref.instanceIndex, this.scratchMatrix);
    this.bucketDirtyFlags[ref.bucketIndex] = 1;
  }

  /**
   * Uploads only dirty tile matrices to the GPU. Zero allocations when clean or dirty.
   */
  public syncDirty(): number {
    const fields = this.system.getFields();
    let updated = 0;
    this.bucketDirtyFlags.fill(0);

    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      if (!field.hasDirtyTiles) continue;

      const mapping = this.fieldTileMappings[f];
      const dirtyArr = field.dirty;
      for (let i = 0; i < field.count; i++) {
        if (dirtyArr[i] === 0) continue;
        this.writeTileMatrix(field, i, mapping[i]);
        dirtyArr[i] = 0;
        updated++;
      }
      field.hasDirtyTiles = false;
    }

    if (updated > 0) {
      for (let b = 0; b < BUCKET_COUNT; b++) {
        if (this.bucketDirtyFlags[b] !== 0) {
          const entry = this.buckets[b];
          if (entry) {
            entry.mesh.instanceMatrix.needsUpdate = true;
          }
        }
      }
    }

    this.lastSyncUpdatedInstances = updated;
    return updated;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  public getMetrics(): FlowerRendererMetrics {
    return {
      totalInstances: this.totalInstances,
      activeDrawCalls: this.activeDrawCalls,
      bucketCount: BUCKET_COUNT,
      lastSyncUpdatedInstances: this.lastSyncUpdatedInstances,
    };
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    this.sharedGeometry.dispose();
    for (let b = 0; b < BUCKET_COUNT; b++) {
      const entry = this.buckets[b];
      if (!entry) continue;
      entry.mesh.dispose();
      entry.material.dispose();
      entry.texture.dispose();
      this.buckets[b] = null;
    }
  }
}
