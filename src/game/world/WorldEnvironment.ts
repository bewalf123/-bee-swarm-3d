import * as THREE from 'three';
import {
  CubeBeeRig,
  ProceduralAssetBag,
  createBlockyBearMesh,
  createBssGrassTexture,
  createCubeBeeMesh,
  createFieldGridTexture,
  createHiveSlabTexture,
  createLeaderboardTexture,
  createSignTexture,
  createStripedAwningTexture,
} from './bssProceduralAssets';
import {
  ALL_OVERWORLD_FIELDS,
  HIVE_PAD_Z,
  HIVE_ROW_Z,
  HIVE_SLAB_X_COORDS,
  WORLD_OVERHANGS,
  WORLD_RAMPS,
  WORLD_TERRAIN_SIZE,
  WORLD_TIERS,
  sampleFloorHeightAt,
  sampleFoothillHeight,
} from './worldTerrain';
import {
  AnimatedBeeEntry,
  buildAllUpperZonesAndGates,
} from './worldLandmarksUpper';
import { OVERWORLD_FIELD_CATALOG } from '../../data/fieldCatalog';
import {
  ALL_FIELD_PROP_EXCLUSIONS,
  FlowerFieldSystem,
  type FlowerAreaHarvestResult,
  type TotalFlowerSystemStats,
} from './FlowerFieldSystem';
import {
  FlowerFieldRenderer,
  type FlowerRendererMetrics,
} from './FlowerFieldRenderer';

interface BubbleParticle {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

const _dummy = new THREE.Object3D();

function createSkyGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1e88e5');
    grad.addColorStop(0.32, '#4fc3f7');
    grad.addColorStop(0.55, '#9be0ff');
    grad.addColorStop(0.68, '#d4f3ff');
    grad.addColorStop(1.0, '#5dc447');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldEnvironment {
  public readonly root = new THREE.Group();
  private readonly bag: ProceduralAssetBag = {
    geometries: [],
    materials: [],
    textures: [],
  };

  private readonly cloudGroup = new THREE.Group();
  private readonly hiveFrontMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly unclaimedArrowGroup = new THREE.Group();
  private readonly unclaimedArrows: THREE.Group[] = [];
  private readonly animatedBees: AnimatedBeeEntry[] = [];
  private readonly companionBee: CubeBeeRig;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunLightOffset = new THREE.Vector3(240, 420, 260);
  private readonly bubbles: BubbleParticle[] = [];
  private blackBearGroup: THREE.Group | null = null;
  private claimedHiveIndex: number | null = null;
  private unclaimedHexTexture: THREE.CanvasTexture | null = null;
  private claimedHexTexture: THREE.CanvasTexture | null = null;
  private readonly flowerFieldSystem: FlowerFieldSystem;
  private readonly flowerFieldRenderer: FlowerFieldRenderer;

  constructor(
    scene: THREE.Scene,
    maxAnisotropy: number,
    isSoftwareGl: boolean,
    initialClaimedHiveIndex: number | null = null,
  ) {
    const castShadow = !isSoftwareGl;
    this.claimedHiveIndex = initialClaimedHiveIndex;

    // 1. Bright azure daytime Roblox BSS sky & horizon-matched fog (1:1 Roblox stud scale, sees full 1,035+ stud mountain)
    scene.background = new THREE.Color(0x7acbff);
    scene.fog = new THREE.Fog(0xa8dff8, 700, 1900);

    const skyTex = createSkyGradientTexture();
    this.bag.textures.push(skyTex);
    const skyGeo = new THREE.SphereGeometry(2100, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.bag.geometries.push(skyGeo);
    this.bag.materials.push(skyMat);
    this.root.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. Crisp daytime sunlight + cool sky/green ground hemisphere bounce (dynamic 1:1 stud shadow frustum)
    const hemiLight = new THREE.HemisphereLight(0xa8e0ff, 0x4ca638, 0.78);
    hemiLight.position.set(0, 420, 0);
    this.root.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d6, 1.32);
    this.sunLight.position.copy(this.sunLightOffset);
    this.sunLight.castShadow = castShadow;
    if (castShadow) {
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 40;
      this.sunLight.shadow.camera.far = 1400;
      const d = 260;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.08;
    }
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xffe7a8, 0.28);
    fillLight.position.set(-280, 190, -220);
    this.root.add(fillLight);

    // 3. Flat vibrant lime-green square-tiled overworld meadow & outer perimeter cliffs
    const grassTex = createBssGrassTexture(maxAnisotropy);
    this.bag.textures.push(grassTex);
    this.buildMeadowAndPerimeter(grassTex);

    // 4. Canonical Stage 2 asymmetric zone plateaus, multi-axis ramps & 4 true-3D overhangs
    this.buildMountainTiers(grassTex, castShadow);
    this.buildOverhangVolumes(castShadow);
    this.buildWalkableRamps(castShadow);

    // 5. Dark-grey rectangular stepping stones across the Starter Meadow
    this.buildSteppingStones();

    // 6. Canonical 1:1 stud Six-Hive Row centered at (0, 0, 0) (claim pads Z = 0, slabs Z = +14)
    this.buildSixHiveRow(castShadow);

    // 7. All 18 calibrated overworld flower fields (17 regular + enclosed Ant Field) & oversized props
    this.flowerFieldSystem = new FlowerFieldSystem({ fields: OVERWORLD_FIELD_CATALOG });
    this.buildAllOverworldFields(maxAnisotropy, castShadow);
    this.flowerFieldRenderer = new FlowerFieldRenderer(
      scene,
      this.flowerFieldSystem,
      maxAnisotropy,
    );

    // 8. Re-aligned Starter Zone landmarks (Noob Shop + Star Hall, Blue HQ @ Y=0, Mother Bear Tent,
    //    Basic Egg Shop, Slingshot, King Beetle Door, Brown Bear + Wealth Clock + Commando Chick,
    //    Black Bear, Red Cannon, SW Ticket Tent, Top Honeymakers)
    this.buildStarterZoneBuildings(castShadow);
    this.buildStarterPlazaLandmarks(castShadow);

    // 9. All 7 Progression Gates + 5/10/15/20/25/30/35-Bee upper zone landmarks
    buildAllUpperZonesAndGates({
      root: this.root,
      bag: this.bag,
      animatedBees: this.animatedBees,
      castShadow,
    });

    // 10. Stylized blocky clouds gliding across the bright azure sky
    this.buildSkyClouds();
    this.root.add(this.cloudGroup);

    // 11. Starter Companion Basic Bee hovering warmly off the player's right shoulder (1:1 stud scale)
    this.companionBee = createCubeBeeMesh('basic', 1.35, castShadow, this.bag);
    this.companionBee.group.position.set(4.2, 5.2, -20.0);
    this.root.add(this.companionBee.group);

    this.setClaimedHive(initialClaimedHiveIndex);
    scene.add(this.root);
  }

  private buildMeadowAndPerimeter(grassTex: THREE.CanvasTexture): void {
    const segs = 96;
    const geo = new THREE.PlaneGeometry(
      WORLD_TERRAIN_SIZE,
      WORLD_TERRAIN_SIZE,
      segs,
      segs,
    );
    geo.rotateX(-Math.PI / 2);

    const terrainOffsetX = 60;
    const terrainOffsetZ = -320;
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + terrainOffsetX;
      const wz = pos.getZ(i) + terrainOffsetZ;
      const y = sampleFoothillHeight(wx, wz);
      pos.setY(i, y);

      if (y < -2.0) {
        tmpColor.setHex(0x090b0f);
      } else if (y > 0.2) {
        tmpColor.setHex(y > 6 ? 0x9c9271 : 0xb5aa85);
      } else {
        tmpColor.setHex(0xffffff);
      }
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grassTex,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true,
    });
    this.bag.geometries.push(geo);
    this.bag.materials.push(mat);

    const terrain = new THREE.Mesh(geo, mat);
    terrain.position.set(terrainOffsetX, 0, terrainOffsetZ);
    terrain.receiveShadow = true;
    this.root.add(terrain);
  }

  private buildMountainTiers(
    grassTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    const capThickness = 0.8;

    interface Rect2D {
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
    }

    const subtractRect2D = (rects: Rect2D[], cut: Rect2D): Rect2D[] => {
      const out: Rect2D[] = [];
      for (const r of rects) {
        const ix0 = Math.max(r.minX, cut.minX);
        const ix1 = Math.min(r.maxX, cut.maxX);
        const iz0 = Math.max(r.minZ, cut.minZ);
        const iz1 = Math.min(r.maxZ, cut.maxZ);
        if (ix0 >= ix1 || iz0 >= iz1) {
          out.push(r);
          continue;
        }
        if (r.minX < ix0) out.push({ minX: r.minX, maxX: ix0, minZ: r.minZ, maxZ: r.maxZ });
        if (ix1 < r.maxX) out.push({ minX: ix1, maxX: r.maxX, minZ: r.minZ, maxZ: r.maxZ });
        if (r.minZ < iz0) out.push({ minX: ix0, maxX: ix1, minZ: r.minZ, maxZ: iz0 });
        if (iz1 < r.maxZ) out.push({ minX: ix0, maxX: ix1, minZ: iz1, maxZ: r.maxZ });
      }
      return out;
    };

    for (const tier of WORLD_TIERS) {
      const width = tier.maxX - tier.minX;
      const depth = tier.maxZ - tier.minZ;
      const centerX = (tier.minX + tier.maxX) * 0.5;
      const centerZ = (tier.minZ + tier.maxZ) * 0.5;

      const cliffMat = new THREE.MeshStandardMaterial({
        color: tier.cliffColor,
        roughness: 0.92,
        metalness: 0.0,
        flatShading: true,
      });
      const capMat = tier.solidCap
        ? new THREE.MeshStandardMaterial({
            color: tier.grassColor,
            roughness: 0.74,
            metalness: 0.02,
          })
        : new THREE.MeshStandardMaterial({
            color: new THREE.Color(tier.grassColor).lerp(new THREE.Color(0xffffff), 0.78),
            map: grassTex,
            roughness: 0.88,
            metalness: 0.0,
          });
      this.bag.materials.push(cliffMat, capMat);

      // Elevated floating deck slab (e.g., Onett's Lid west bridge) — no solid column down to Y=0
      if (tier.baseY !== undefined) {
        const slabH = Math.max(0.8, tier.elevation - tier.baseY);
        const slabGeo = new THREE.BoxGeometry(width, slabH, depth);
        this.bag.geometries.push(slabGeo);
        const slab = new THREE.Mesh(slabGeo, capMat);
        slab.position.set(centerX, tier.baseY + slabH * 0.5, centerZ);
        slab.castShadow = castShadow;
        slab.receiveShadow = true;
        this.root.add(slab);
        continue;
      }

      // Carve out any overlapping multi-floor overhang cavities (King Beetle's Lair, White Tunnel)
      // from the solid cliff base so cave/tunnel interiors and mouths stay visually open.
      let solidBaseRects: Rect2D[] = [
        { minX: tier.minX, maxX: tier.maxX, minZ: tier.minZ, maxZ: tier.maxZ },
      ];
      let capRects: Rect2D[] = [
        { minX: tier.minX, maxX: tier.maxX, minZ: tier.minZ, maxZ: tier.maxZ },
      ];

      for (const ov of WORLD_OVERHANGS) {
        if (
          ov.minX < tier.maxX &&
          ov.maxX > tier.minX &&
          ov.minZ < tier.maxZ &&
          ov.maxZ > tier.minZ &&
          ov.ceilingY < tier.elevation
        ) {
          solidBaseRects = subtractRect2D(solidBaseRects, ov);
          if (ov.roofedMinX !== undefined && ov.roofedMinX > ov.minX) {
            // Also open the top cap over White Tunnel's open entry trench [minX..roofedMinX]
            capRects = subtractRect2D(capRects, {
              minX: ov.minX,
              maxX: ov.roofedMinX,
              minZ: ov.minZ,
              maxZ: ov.maxZ,
            });
          }
        }
      }

      const bodyHeight = Math.max(0.6, tier.elevation - capThickness);
      for (const rect of solidBaseRects) {
        const rw = rect.maxX - rect.minX;
        const rd = rect.maxZ - rect.minZ;
        if (rw < 0.25 || rd < 0.25) continue;
        const cliffGeo = new THREE.BoxGeometry(rw, bodyHeight, rd);
        this.bag.geometries.push(cliffGeo);
        const cliff = new THREE.Mesh(cliffGeo, cliffMat);
        cliff.position.set(
          (rect.minX + rect.maxX) * 0.5,
          bodyHeight * 0.5,
          (rect.minZ + rect.maxZ) * 0.5,
        );
        cliff.castShadow = castShadow;
        cliff.receiveShadow = true;
        this.root.add(cliff);
      }

      for (const rect of capRects) {
        const rw = rect.maxX - rect.minX;
        const rd = rect.maxZ - rect.minZ;
        if (rw < 0.25 || rd < 0.25) continue;
        const capGeo = new THREE.BoxGeometry(rw + 0.16, capThickness, rd + 0.16);
        this.bag.geometries.push(capGeo);
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(
          (rect.minX + rect.maxX) * 0.5,
          tier.elevation - capThickness * 0.5,
          (rect.minZ + rect.maxZ) * 0.5,
        );
        cap.castShadow = castShadow;
        cap.receiveShadow = true;
        this.root.add(cap);
      }

      if (tier.trimColor) {
        const trimGeo = new THREE.BoxGeometry(width + 0.4, 1.4, 2.2);
        const trimMat = new THREE.MeshStandardMaterial({
          color: tier.trimColor,
          roughness: 0.72,
          metalness: 0.04,
        });
        this.bag.geometries.push(trimGeo);
        this.bag.materials.push(trimMat);
        const trim = new THREE.Mesh(trimGeo, trimMat);
        trim.position.set(centerX, tier.elevation - 0.7, tier.maxZ - 0.8);
        trim.castShadow = castShadow;
        trim.receiveShadow = true;
        this.root.add(trim);
      }
    }
  }

  /**
   * Builds all 4 canonical true-3D multi-floor overhang volumes (Stage 2):
   * King Beetle's Lair (-1 under Clover +30), Star Hall (+24 atop Noob Shop +0.6),
   * White Tunnel (+64 descending East to +1.7), and Shadow Bear (+200 under Onett's Lid +230).
   */
  private buildOverhangVolumes(castShadow: boolean): void {
    const wallT = 2.0;

    for (const ov of WORLD_OVERHANGS) {
      const width = ov.maxX - ov.minX;
      const depth = ov.maxZ - ov.minZ;
      const cx = (ov.minX + ov.maxX) * 0.5;
      const cz = (ov.minZ + ov.maxZ) * 0.5;

      const floorMat = new THREE.MeshStandardMaterial({
        color: ov.floorColor,
        roughness: 0.86,
        metalness: 0.02,
      });
      const wallMat = new THREE.MeshStandardMaterial({
        color: ov.wallColor,
        roughness: 0.88,
        metalness: 0.02,
      });
      const ceilMat = new THREE.MeshStandardMaterial({
        color: ov.ceilingColor,
        roughness: 0.78,
        metalness: 0.04,
      });
      this.bag.materials.push(floorMat, wallMat, ceilMat);

      // 1. Interior floor (sloped corridor + flat arena for White Tunnel, flat floor otherwise)
      if (ov.slope && ov.slope.axis === 'x') {
        const dx = ov.slope.endCoord - ov.slope.startCoord;
        const dy = ov.slope.endY - ov.slope.startY;
        const slopeLen = Math.hypot(dx, dy);
        const slopeFloorGeo = new THREE.BoxGeometry(slopeLen + 1.0, 1.2, depth);
        this.bag.geometries.push(slopeFloorGeo);
        const slopeFloor = new THREE.Mesh(slopeFloorGeo, floorMat);
        slopeFloor.position.set(
          (ov.slope.startCoord + ov.slope.endCoord) * 0.5,
          (ov.slope.startY + ov.slope.endY) * 0.5 - 0.6,
          cz,
        );
        slopeFloor.rotation.z = Math.atan2(dy, dx);
        slopeFloor.receiveShadow = true;
        this.root.add(slopeFloor);

        // Flat tail chamber (Tunnel Bear arena X[590..626])
        if (ov.maxX > ov.slope.endCoord) {
          const tailW = ov.maxX - ov.slope.endCoord;
          const tailGeo = new THREE.BoxGeometry(tailW, 1.2, depth);
          this.bag.geometries.push(tailGeo);
          const tailFloor = new THREE.Mesh(tailGeo, floorMat);
          tailFloor.position.set(
            (ov.slope.endCoord + ov.maxX) * 0.5,
            ov.floorY - 0.6,
            cz,
          );
          tailFloor.receiveShadow = true;
          this.root.add(tailFloor);
        }

        // Sloped tunnel ceiling East of roofDeckMaxX so tunnel stays visually enclosed
        const tunnelCeilStart = ov.roofDeckMaxX ?? ov.roofedMinX ?? ov.slope.startCoord;
        if (ov.ceilingClearance !== undefined && tunnelCeilStart < ov.maxX) {
          const span = ov.slope.endCoord - ov.slope.startCoord;
          const t0 = Math.min(1, Math.max(0, (tunnelCeilStart - ov.slope.startCoord) / span));
          const y0 = ov.slope.startY + dy * t0 + ov.ceilingClearance;
          const y1 = ov.slope.endY + ov.ceilingClearance;
          const cdx = ov.slope.endCoord - tunnelCeilStart;
          const cdy = y1 - y0;
          const cLen = Math.hypot(cdx, cdy);
          const cGeo = new THREE.BoxGeometry(cLen + 1.0, 2.0, depth + wallT * 2);
          this.bag.geometries.push(cGeo);
          const cMesh = new THREE.Mesh(cGeo, ceilMat);
          cMesh.position.set((tunnelCeilStart + ov.slope.endCoord) * 0.5, (y0 + y1) * 0.5 + 1.0, cz);
          cMesh.rotation.z = Math.atan2(cdy, cdx);
          cMesh.receiveShadow = true;
          this.root.add(cMesh);

          if (ov.maxX > ov.slope.endCoord) {
            const tailCW = ov.maxX - ov.slope.endCoord;
            const tailCGeo = new THREE.BoxGeometry(tailCW, 2.0, depth + wallT * 2);
            this.bag.geometries.push(tailCGeo);
            const tailCeil = new THREE.Mesh(tailCGeo, ceilMat);
            tailCeil.position.set(
              (ov.slope.endCoord + ov.maxX) * 0.5,
              ov.floorY + ov.ceilingClearance + 1.0,
              cz,
            );
            tailCeil.receiveShadow = true;
            this.root.add(tailCeil);
          }
        }
      } else {
        const floorGeo = new THREE.BoxGeometry(width, 1.2, depth);
        this.bag.geometries.push(floorGeo);
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.position.set(cx, ov.floorY - 0.6, cz);
        floor.receiveShadow = true;
        this.root.add(floor);
      }

      // 2. Perimeter walls on all closed sides (openSides stay unobstructed!)
      const minY = ov.slope ? Math.min(ov.slope.startY, ov.slope.endY) : ov.floorY;
      const wallTopY = ov.roofY !== null ? ov.roofY : ov.ceilingY;
      const wallH = Math.max(2.0, wallTopY - minY);
      const wallMidY = minY + wallH * 0.5;

      const addWall = (wx: number, wz: number, bw: number, bd: number) => {
        const wGeo = new THREE.BoxGeometry(bw, wallH, bd);
        this.bag.geometries.push(wGeo);
        const mesh = new THREE.Mesh(wGeo, wallMat);
        mesh.position.set(wx, wallMidY, wz);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        this.root.add(mesh);
      };

      if (!ov.openSides.includes('north')) addWall(cx, ov.minZ - wallT * 0.5, width, wallT);
      if (!ov.openSides.includes('south')) addWall(cx, ov.maxZ + wallT * 0.5, width, wallT);
      if (!ov.openSides.includes('west')) addWall(ov.minX - wallT * 0.5, cz, wallT, depth);
      if (!ov.openSides.includes('east')) addWall(ov.maxX + wallT * 0.5, cz, wallT, depth);

      // 3. Overhead roof / ceiling deck slab [ceilingY..roofY]
      if (ov.roofY !== null) {
        const slabMinX = ov.roofedMinX ?? ov.minX;
        const slabMaxX = ov.roofDeckMaxX ?? ov.maxX;
        const slabW = slabMaxX - slabMinX;
        const slabH = Math.max(1.0, ov.roofY - ov.ceilingY);
        if (slabW > 0.25) {
          const roofGeo = new THREE.BoxGeometry(slabW, slabH, depth);
          this.bag.geometries.push(roofGeo);
          const roofMesh = new THREE.Mesh(roofGeo, ceilMat);
          roofMesh.position.set(
            (slabMinX + slabMaxX) * 0.5,
            ov.ceilingY + slabH * 0.5,
            cz,
          );
          roofMesh.castShadow = castShadow;
          roofMesh.receiveShadow = true;
          this.root.add(roofMesh);
        }
      }
    }
  }

  private buildWalkableRamps(castShadow: boolean): void {
    const wedgeMat = new THREE.MeshStandardMaterial({
      color: 0x9b9070,
      roughness: 0.9,
      metalness: 0.0,
    });
    this.bag.materials.push(wedgeMat);

    for (const ramp of WORLD_RAMPS) {
      const isX = ramp.axis === 'x';
      const dy = ramp.endY - ramp.startY;
      const sx = isX ? (ramp.startX ?? ramp.centerX) : ramp.centerX;
      const ex = isX ? (ramp.endX ?? ramp.centerX) : ramp.centerX;
      const sz = isX ? (ramp.centerZ ?? (ramp.startZ + ramp.endZ) * 0.5) : ramp.startZ;
      const ez = isX ? sz : ramp.endZ;

      const dx = ex - sx;
      const dz = ez - sz;
      const horizLen = Math.hypot(dx, dz);
      const slopeLen = Math.hypot(horizLen, dy);
      const midX = (sx + ex) * 0.5;
      const midZ = (sz + ez) * 0.5;
      const midY = (ramp.startY + ramp.endY) * 0.5;

      const deckMat = new THREE.MeshStandardMaterial({
        color: ramp.deckColor,
        roughness: 0.72,
        metalness: 0.02,
      });
      const curbMat = new THREE.MeshStandardMaterial({
        color: ramp.curbColor,
        roughness: 0.76,
        metalness: 0.02,
      });
      this.bag.materials.push(deckMat, curbMat);

      const deckThickness = 0.54;
      const deckGeo = isX
        ? new THREE.BoxGeometry(slopeLen + 0.4, deckThickness, ramp.width)
        : new THREE.BoxGeometry(ramp.width, deckThickness, slopeLen + 0.4);
      const curbGeo = isX
        ? new THREE.BoxGeometry(slopeLen + 0.35, 0.32, 0.32)
        : new THREE.BoxGeometry(0.32, 0.32, slopeLen + 0.35);
      this.bag.geometries.push(deckGeo, curbGeo);

      const deck = new THREE.Mesh(deckGeo, deckMat);
      deck.position.set(midX, midY - deckThickness * 0.45, midZ);
      if (isX) {
        deck.rotation.z = (dx > 0 ? 1 : -1) * Math.atan2(dy, Math.abs(dx));
      } else {
        deck.rotation.x = (dz < 0 ? 1 : -1) * Math.atan2(dy, Math.abs(dz));
      }
      deck.castShadow = castShadow;
      deck.receiveShadow = true;
      this.root.add(deck);

      // Seamless triangular support wedge aligned cleanly along the ramp's cardinal climb vector
      const wedgeShape = new THREE.Shape();
      wedgeShape.moveTo(0, 0);
      wedgeShape.lineTo(horizLen, 0);
      wedgeShape.lineTo(horizLen, Math.max(0.1, dy - 0.1));
      wedgeShape.closePath();

      const wedgeWidth = ramp.width - 0.16;
      const supportGeo = new THREE.ExtrudeGeometry(wedgeShape, {
        depth: wedgeWidth,
        bevelEnabled: false,
      });
      supportGeo.translate(0, 0, -wedgeWidth * 0.5);
      const dirX = horizLen > 1e-5 ? dx / horizLen : 0;
      const dirZ = horizLen > 1e-5 ? dz / horizLen : -1;
      supportGeo.rotateY(Math.atan2(-dirZ, dirX));
      this.bag.geometries.push(supportGeo);

      const support = new THREE.Mesh(supportGeo, wedgeMat);
      support.position.set(sx, ramp.startY, sz);
      support.castShadow = castShadow;
      support.receiveShadow = true;
      this.root.add(support);

      // Crisp border curbs
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        if (isX) {
          curb.position.set(midX, midY + 0.1, midZ + side * (ramp.width * 0.5 - 0.16));
          curb.rotation.z = deck.rotation.z;
        } else {
          curb.position.set(midX + side * (ramp.width * 0.5 - 0.16), midY + 0.1, midZ);
          curb.rotation.x = deck.rotation.x;
        }
        curb.castShadow = castShadow;
        this.root.add(curb);
      }
    }
  }

  private buildSteppingStones(): void {
    // Calibrated dark-grey stepping stones connecting Hive Row (Z=6.8) -> Spawn (0,0) -> Dandelion, Sunflower, Noob Shop, Yellow Ramp
    const stones: [number, number, number, number, number][] = [
      // Hive Promenade (Z = +3.2)
      [-15, 3.2, 2.8, 1.3, 0],
      [-12, 3.2, 2.2, 1.3, 0],
      [-9, 3.2, 2.8, 1.3, 0],
      [-6, 3.2, 2.2, 1.3, 0],
      [-3, 3.2, 2.6, 1.3, 0],
      [0, 3.2, 2.8, 1.4, 0],
      [3, 3.2, 2.6, 1.3, 0],
      [6, 3.2, 2.2, 1.3, 0],
      [9, 3.2, 2.8, 1.3, 0],
      [12, 3.2, 2.2, 1.3, 0],
      [15, 3.2, 2.8, 1.3, 0],
      // Spawn hub (0, 0) northward around West side of Dandelion into Mushroom & Yellow 0->5 Ramp
      [0, 0.2, 3.4, 1.8, 0],
      [-3.5, -2.5, 2.4, 1.4, 0],
      [-3.8, -5.2, 2.2, 1.4, 0],
      [-3.8, -8.2, 2.2, 1.4, 0],
      [-3.8, -11.5, 2.2, 1.4, 0],
      [-3.8, -15.0, 2.2, 1.4, 0],
      [-2.0, -18.5, 2.4, 1.4, 0],
      [1.8, -19.2, 2.4, 1.4, 0],
      [5.8, -19.2, 2.4, 1.4, 0],
      [10.0, -19.2, 2.4, 1.4, 0],
      [14.8, -19.5, 2.8, 1.5, 0],
      // West stepping stones toward Black Bear, Red Cannon & Sunflower
      [-6.5, 0.5, 2.2, 1.3, 0],
      [-10.2, 0.2, 2.2, 1.3, 0],
      [-14.2, -0.2, 2.2, 1.3, 0],
      [-18.2, -0.4, 2.2, 1.3, 0],
      [-21.5, -0.6, 2.2, 1.3, 0],
      // East stepping stones toward Noob Shop & Honey Dispenser
      [4.2, 0.4, 2.4, 1.3, 0],
      [8.2, 0.4, 2.4, 1.3, 0],
      [12.2, 0.4, 2.4, 1.3, 0],
      [16.2, 0.4, 2.4, 1.3, 0],
      [20.2, 0.4, 2.4, 1.3, 0],
      [24.0, 0.4, 2.6, 1.4, 0],
    ];

    const stoneGeo = new THREE.BoxGeometry(1, 0.08, 1);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x5c6066,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.bag.geometries.push(stoneGeo);
    this.bag.materials.push(stoneMat);

    const mesh = new THREE.InstancedMesh(stoneGeo, stoneMat, stones.length);
    mesh.receiveShadow = true;

    stones.forEach(([x, z, sx, sz, rotY], i) => {
      _dummy.position.set(x, 0.045, z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(sx, 1, sz);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
  }

  /**
   * Canonical 1:1 stud Six-Hive Row centered at origin (0, 0, 0):
   * - 6 directional claim pads (hive_slot_1_west..hive_slot_6_east) along Z = 0.0
   * - 6 honeycomb monolith slabs along Z = +14.0 facing North (-Z)
   * - Iconic sky-blue hive-roof overhang deck behind the slabs
   */
  private buildSixHiveRow(castShadow: boolean): void {
    const slabW = 28.0;
    const slabH = 52.0;
    const slabD = 6.0;

    const sideGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b826,
      roughness: 0.62,
      metalness: 0.06,
    });
    const topGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf0d235,
      roughness: 0.54,
      metalness: 0.06,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x5c4328,
      roughness: 0.84,
      metalness: 0.02,
    });
    const hiveRoofBlueMat = new THREE.MeshStandardMaterial({
      color: 0x4db8ff,
      roughness: 0.52,
      metalness: 0.04,
    });
    const padRingMat = new THREE.MeshStandardMaterial({
      color: 0xf2cf2d,
      roughness: 0.48,
      metalness: 0.05,
    });
    const padCenterMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.65,
      metalness: 0.02,
    });
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.35,
      roughness: 0.42,
    });
    this.bag.materials.push(
      sideGoldMat,
      topGoldMat,
      pillarMat,
      hiveRoofBlueMat,
      padRingMat,
      padCenterMat,
      arrowMat,
    );

    this.unclaimedHexTexture = createHiveSlabTexture(false, false);
    this.claimedHexTexture = createHiveSlabTexture(true, true);
    this.bag.textures.push(this.unclaimedHexTexture, this.claimedHexTexture);

    const slabGeo = new THREE.BoxGeometry(slabW, slabH, slabD);
    const pillarGeo = new THREE.BoxGeometry(7.0, slabH + 0.6, slabD - 0.3);
    const backWallGeo = new THREE.BoxGeometry(225.0, slabH + 0.5, 2.0);
    const blueRoofGeo = new THREE.BoxGeometry(228.0, 2.8, 28.0);
    const ringGeo = new THREE.CylinderGeometry(5.5, 5.7, 0.45, 24);
    const discGeo = new THREE.CylinderGeometry(4.2, 4.4, 0.55, 24);
    const shaftGeo = new THREE.BoxGeometry(1.1, 4.2, 1.1);
    const tipGeo = new THREE.ConeGeometry(2.1, 2.8, 4);
    tipGeo.rotateX(Math.PI);
    this.bag.geometries.push(
      slabGeo,
      pillarGeo,
      backWallGeo,
      blueRoofGeo,
      ringGeo,
      discGeo,
      shaftGeo,
      tipGeo,
    );

    const backWall = new THREE.Mesh(backWallGeo, pillarMat);
    backWall.position.set(0, slabH * 0.5, HIVE_ROW_Z + slabD * 0.5 + 0.6);
    backWall.castShadow = castShadow;
    backWall.receiveShadow = true;
    this.root.add(backWall);

    // Sky-blue Hive Row back canopy deck
    const blueRoof = new THREE.Mesh(blueRoofGeo, hiveRoofBlueMat);
    blueRoof.position.set(0, slabH + 1.4, HIVE_ROW_Z + 15.0);
    blueRoof.receiveShadow = true;
    this.root.add(blueRoof);

    // 7 dark-brown vertical dividers flanking & separating the 6 canonical slabs
    for (let i = 0; i <= 6; i++) {
      const px = -108.0 + i * 36.0;
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, slabH * 0.5, HIVE_ROW_Z + 0.4);
      pillar.castShadow = castShadow;
      pillar.receiveShadow = true;
      this.root.add(pillar);
    }

    HIVE_SLAB_X_COORDS.forEach((hx, idx) => {
      const frontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.unclaimedHexTexture,
        roughness: 0.58,
        metalness: 0.04,
      });
      this.bag.materials.push(frontMat);
      this.hiveFrontMaterials.push(frontMat);

      const slab = new THREE.Mesh(slabGeo, [
        sideGoldMat,
        sideGoldMat,
        topGoldMat,
        sideGoldMat,
        sideGoldMat,
        frontMat,
      ]);
      slab.position.set(hx, slabH * 0.5, HIVE_ROW_Z);
      slab.castShadow = castShadow;
      slab.receiveShadow = true;
      this.root.add(slab);

      const ring = new THREE.Mesh(ringGeo, padRingMat);
      ring.position.set(hx, 0.25, HIVE_PAD_Z);
      ring.receiveShadow = true;
      const disc = new THREE.Mesh(discGeo, padCenterMat);
      disc.position.set(hx, 0.31, HIVE_PAD_Z);
      disc.receiveShadow = true;
      this.root.add(ring, disc);

      const arrowGroup = new THREE.Group();
      arrowGroup.position.set(hx, 11.0, HIVE_PAD_Z);
      const shaft = new THREE.Mesh(shaftGeo, arrowMat);
      shaft.position.y = 2.0;
      const tip = new THREE.Mesh(tipGeo, arrowMat);
      tip.position.y = -0.9;
      arrowGroup.add(shaft, tip);
      this.unclaimedArrows.push(arrowGroup);
      this.unclaimedArrowGroup.add(arrowGroup);

      if (idx === 5) {
        const statue = createBlockyBearMesh('noob', 1.8, castShadow, this.bag);
        statue.position.set(hx, slabH, HIVE_ROW_Z);
        statue.rotation.y = Math.PI;
        this.root.add(statue);
      }
    });

    this.root.add(this.unclaimedArrowGroup);
  }

  public setClaimedHive(hiveIndex: number | null): void {
    this.claimedHiveIndex = hiveIndex;
    this.hiveFrontMaterials.forEach((mat, idx) => {
      mat.map =
        hiveIndex !== null && idx === hiveIndex
          ? this.claimedHexTexture
          : this.unclaimedHexTexture;
      mat.needsUpdate = true;
    });
    this.unclaimedArrowGroup.visible = hiveIndex === null;
  }

  private buildWhitePicketFenceRun(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    yBase: number,
    fenceMat: THREE.Material,
    castShadow: boolean,
  ): void {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const pickets = Math.max(2, Math.round(length / 2.6));

    const picketGeo = new THREE.BoxGeometry(0.4, 3.6, 0.85);
    const railGeo = new THREE.BoxGeometry(0.32, 0.42, length);
    this.bag.geometries.push(picketGeo, railGeo);

    const group = new THREE.Group();
    group.position.set((x1 + x2) * 0.5, yBase, (z1 + z2) * 0.5);
    group.rotation.y = angle;

    for (let i = 0; i <= pickets; i++) {
      const t = i / pickets - 0.5;
      const picket = new THREE.Mesh(picketGeo, fenceMat);
      picket.position.set(0, 1.8, t * length);
      picket.castShadow = castShadow;
      group.add(picket);
    }

    for (const ry of [1.0, 2.55]) {
      const rail = new THREE.Mesh(railGeo, fenceMat);
      rail.position.set(0, ry, 0);
      group.add(rail);
    }

    this.root.add(group);
  }

  private buildAllOverworldFields(
    maxAnisotropy: number,
    castShadow: boolean,
  ): void {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x1d7032, roughness: 0.74 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const brownMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.84 });
    const woodFenceMat = new THREE.MeshStandardMaterial({ color: 0x8d5d33, roughness: 0.82 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.52 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xe7d6b5, roughness: 0.78 });
    const blueMat = new THREE.MeshStandardMaterial({ color: 0x2979ff, roughness: 0.52 });
    const cloverMat = new THREE.MeshStandardMaterial({ color: 0x6dd450, roughness: 0.58 });
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.62 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.78 });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });
    const antGreenMat = new THREE.MeshStandardMaterial({ color: 0x76d63e, roughness: 0.8 });
    this.bag.materials.push(
      whiteMat,
      stemMat,
      yellowMat,
      brownMat,
      woodFenceMat,
      redMat,
      creamMat,
      blueMat,
      cloverMat,
      bambooMat,
      orangeMat,
      pineMat,
      cactusMat,
      antGreenMat,
    );

    // 1:1 Roblox stud oversized field prop geometries (scaled cleanly alongside 4x4 stud flower tiles)
    const stemGeo = new THREE.CylinderGeometry(0.42, 0.54, 13.5, 8);
    const globeGeo = new THREE.SphereGeometry(3.4, 14, 10);
    const sunDiscGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.9, 12);
    sunDiscGeo.rotateX(Math.PI / 2);
    const sunCoreGeo = new THREE.CylinderGeometry(1.75, 1.75, 1.15, 12);
    sunCoreGeo.rotateX(Math.PI / 2);
    const mushCapGeo = new THREE.CylinderGeometry(5.2, 6.2, 2.7, 12);
    const mushSpotGeo = new THREE.BoxGeometry(1.45, 0.7, 1.45);
    const mushStalkGeo = new THREE.CylinderGeometry(1.6, 2.0, 7.2, 10);
    const leafGeo = new THREE.CylinderGeometry(1.9, 1.9, 0.62, 10);
    const bambooGeo = new THREE.CylinderGeometry(0.95, 1.1, 21.0, 8);
    const pineBodyGeo = new THREE.ConeGeometry(7.2, 24.0, 6);
    const trunkGeo = new THREE.CylinderGeometry(1.6, 2.1, 11.5, 8);
    const berryGeo = new THREE.ConeGeometry(3.2, 5.5, 8);
    berryGeo.rotateX(Math.PI);
    const pineappleGeo = new THREE.CylinderGeometry(4.2, 4.5, 9.2, 10);
    const cactusGeo = new THREE.BoxGeometry(2.6, 11.2, 2.6);
    const pumpkinGeo = new THREE.BoxGeometry(6.2, 5.2, 6.2);
    const chiliGeo = new THREE.ConeGeometry(2.8, 14.5, 8);
    chiliGeo.rotateZ(Math.PI * 0.46);
    this.bag.geometries.push(
      stemGeo,
      globeGeo,
      sunDiscGeo,
      sunCoreGeo,
      mushCapGeo,
      mushSpotGeo,
      mushStalkGeo,
      leafGeo,
      bambooGeo,
      pineBodyGeo,
      trunkGeo,
      berryGeo,
      pineappleGeo,
      cactusGeo,
      pumpkinGeo,
      chiliGeo,
    );

    const liveFieldSoilMat = new THREE.MeshStandardMaterial({
      color: 0x24651c,
      roughness: 0.92,
    });
    this.bag.materials.push(liveFieldSoilMat);

    for (const plot of ALL_OVERWORLD_FIELDS) {
      const w = plot.maxX - plot.minX;
      const d = plot.maxZ - plot.minZ;
      const cx = (plot.minX + plot.maxX) * 0.5;
      const cz = (plot.minZ + plot.maxZ) * 0.5;

      const accentHex = `#${plot.accentColor.toString(16).padStart(6, '0')}`;
      const secondaryHex =
        plot.theme === 'mountain_top'
          ? '#3b82f6'
          : plot.theme === 'clover'
            ? '#ef4444'
            : undefined;
      const repX = Math.max(2, Math.round(w / 9));
      const repY = Math.max(2, Math.round(d / 9));

      if (this.flowerFieldSystem.getField(plot.id)) {
        // Stage 3: live 4x4 stud instanced flower tiles populate all 18 overworld fields
        // (full tile top at elevation + 1.15, depleted tile top at elevation + 0.20).
        // Place a recessed soil bed (top at elevation + 0.10) beneath the tiles with zero z-fighting.
        if (plot.flowerMaskShape === 'oval') {
          const rx = plot.flowerMaskRadiusX ?? w * 0.5;
          const rz = plot.flowerMaskRadiusZ ?? d * 0.5;
          const bedGeo = new THREE.CylinderGeometry(1, 1, 0.1, 32);
          const barkRingGeo = new THREE.TorusGeometry(rx + 4.5, 4.8, 10, 32);
          barkRingGeo.rotateX(Math.PI / 2);
          this.bag.geometries.push(bedGeo, barkRingGeo);

          const bed = new THREE.Mesh(bedGeo, liveFieldSoilMat);
          bed.position.set(cx, plot.elevation + 0.05, cz);
          bed.scale.set(rx + 1.5, 1, rz + 1.5);
          bed.receiveShadow = true;

          const barkRing = new THREE.Mesh(barkRingGeo, brownMat);
          barkRing.position.set(cx, plot.elevation + 2.4, cz);
          barkRing.scale.set(1, 0.72, rz / rx);
          barkRing.castShadow = castShadow;
          barkRing.receiveShadow = true;
          this.root.add(bed, barkRing);
        } else {
          const bedMat = plot.theme === 'ant' ? antGreenMat : liveFieldSoilMat;
          const bedGeo = new THREE.BoxGeometry(w, 0.1, d);
          this.bag.geometries.push(bedGeo);
          const bed = new THREE.Mesh(bedGeo, bedMat);
          bed.position.set(cx, plot.elevation + 0.05, cz);
          bed.receiveShadow = true;
          this.root.add(bed);
        }
      } else {
        const fieldTex = createFieldGridTexture(
          accentHex,
          maxAnisotropy,
          repX,
          repY,
          secondaryHex,
        );
        this.bag.textures.push(fieldTex);
        const bedMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: fieldTex,
          roughness: 0.85,
        });
        this.bag.materials.push(bedMat);

        const bedGeo = new THREE.BoxGeometry(w, 0.16, d);
        this.bag.geometries.push(bedGeo);
        const bed = new THREE.Mesh(bedGeo, bedMat);
        bed.position.set(cx, plot.elevation + 0.08, cz);
        bed.receiveShadow = true;
        this.root.add(bed);
      }

      const propSpecs = ALL_FIELD_PROP_EXCLUSIONS[plot.id] ?? [];

      // Iconic oversized blocky field landmarks placed 1-to-1 with FlowerFieldSystem prop exclusions
      if (plot.theme === 'dandelion') {
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 26.0, plot.maxZ, plot.elevation, whiteMat, castShadow);
        this.buildWhitePicketFenceRun(plot.maxX - 26.0, plot.maxZ, plot.maxX, plot.maxZ, plot.elevation, whiteMat, castShadow);
        const scales = [1.15, 1.0, 0.88, 0.94];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(1, sc, 1);
          stem.position.set(p.x, plot.elevation + 6.75 * sc, p.z);
          const globe = new THREE.Mesh(globeGeo, whiteMat);
          globe.scale.setScalar(sc);
          globe.position.set(p.x, plot.elevation + 13.8 * sc, p.z);
          this.root.add(stem, globe);
        });
      } else if (plot.theme === 'sunflower') {
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 20.0, plot.maxZ, plot.elevation, whiteMat, castShadow);
        const scales = [1.1, 1.05, 0.95, 0.9];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(1.1, sc * 0.9, 1.1);
          stem.position.set(p.x, plot.elevation + 6.0 * sc, p.z);
          const headGroup = new THREE.Group();
          headGroup.position.set(p.x, plot.elevation + 12.2 * sc, p.z);
          headGroup.rotation.y = Math.PI * 0.25;
          headGroup.scale.setScalar(sc);
          headGroup.add(
            new THREE.Mesh(sunDiscGeo, yellowMat),
            new THREE.Mesh(sunCoreGeo, brownMat),
          );
          this.root.add(stem, headGroup);
        });
      } else if (plot.theme === 'mushroom') {
        const scales = [1.22, 1.0, 0.86];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const mGroup = new THREE.Group();
          mGroup.position.set(p.x, plot.elevation, p.z);
          mGroup.scale.setScalar(sc);
          const stalk = new THREE.Mesh(mushStalkGeo, creamMat);
          stalk.position.y = 3.6;
          const cap = new THREE.Mesh(mushCapGeo, redMat);
          cap.position.y = 7.9;
          mGroup.add(stalk, cap);
          for (const [ox, oz] of [
            [2.8, 2.0],
            [-3.0, 1.7],
            [0.6, -3.2],
            [-1.7, -2.2],
          ]) {
            const spot = new THREE.Mesh(mushSpotGeo, whiteMat);
            spot.position.set(ox, 9.25, oz);
            mGroup.add(spot);
          }
          this.root.add(mGroup);
        });
      } else if (plot.theme === 'blue_flower') {
        const scales = [0.95, 1.08, 0.92];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(0.95, sc * 0.78, 0.95);
          stem.position.set(p.x, plot.elevation + 5.2 * sc, p.z);
          const head = new THREE.Group();
          head.position.set(p.x, plot.elevation + 10.6 * sc, p.z);
          head.rotation.y = -0.25;
          head.scale.setScalar(sc * 0.94);
          head.add(
            new THREE.Mesh(sunDiscGeo, blueMat),
            new THREE.Mesh(sunCoreGeo, yellowMat),
          );
          this.root.add(stem, head);
        });
      } else if (plot.theme === 'clover') {
        const scales = [1.28, 1.02];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(0.9, sc * 0.78, 0.9);
          stem.position.set(p.x, plot.elevation + 5.2 * sc, p.z);
          const crown = new THREE.Group();
          crown.position.set(p.x, plot.elevation + 10.6 * sc, p.z);
          crown.scale.setScalar(sc);
          for (const [ox, oz] of [
            [1.65, 0],
            [-1.65, 0],
            [0, 1.65],
            [0, -1.65],
          ]) {
            const leaf = new THREE.Mesh(leafGeo, cloverMat);
            leaf.position.set(ox, 0, oz);
            crown.add(leaf);
          }
          this.root.add(stem, crown);
        });
      } else if (plot.theme === 'spider') {
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 22.0, plot.maxZ, plot.elevation, whiteMat, castShadow);
        const webGroup = new THREE.Group();
        webGroup.position.set(cx, plot.elevation + 11.5, plot.minZ - 3.5);
        const spokeGeo = new THREE.BoxGeometry(0.48, 15.0, 0.36);
        const ringWebGeo = new THREE.TorusGeometry(5.2, 0.3, 6, 8);
        this.bag.geometries.push(spokeGeo, ringWebGeo);
        for (let s = 0; s < 4; s++) {
          const sp = new THREE.Mesh(spokeGeo, whiteMat);
          sp.rotation.z = (s * Math.PI) / 4;
          webGroup.add(sp);
        }
        webGroup.add(new THREE.Mesh(ringWebGeo, whiteMat));
        this.root.add(webGroup);
      } else if (plot.theme === 'strawberry') {
        propSpecs.forEach((p) => {
          const berry = new THREE.Mesh(berryGeo, redMat);
          berry.position.set(p.x, plot.elevation + 3.0, p.z);
          this.root.add(berry);
        });
      } else if (plot.theme === 'bamboo') {
        propSpecs.forEach((p, b) => {
          const stalk = new THREE.Mesh(bambooGeo, bambooMat);
          stalk.position.set(p.x, plot.elevation + 10.5, p.z);
          stalk.scale.y = 0.85 + (b % 3) * 0.22;
          this.root.add(stalk);
        });
      } else if (plot.theme === 'pineapple') {
        const scales = [1.22, 0.96];
        propSpecs.forEach((p, idx) => {
          const sc = scales[idx % scales.length];
          const pBody = new THREE.Mesh(pineappleGeo, yellowMat);
          pBody.position.set(p.x, plot.elevation + 4.6 * sc, p.z);
          pBody.scale.setScalar(sc);
          const pCrown = new THREE.Mesh(leafGeo, cloverMat);
          pCrown.position.set(p.x, plot.elevation + 9.8 * sc, p.z);
          pCrown.scale.set(sc * 1.9, sc * 3.5, sc * 1.9);
          this.root.add(pBody, pCrown);
        });
      } else if (plot.theme === 'cactus') {
        // Canonical 5.0-stud wooden divider fence between Cactus Field (minZ=-475) and Pumpkin Patch (maxZ=-480)
        this.buildWhitePicketFenceRun(
          plot.minX + 4.0,
          plot.minZ - 2.5,
          plot.maxX - 4.0,
          plot.minZ - 2.5,
          plot.elevation,
          woodFenceMat,
          castShadow,
        );
        propSpecs.forEach((p) => {
          const c = new THREE.Mesh(cactusGeo, cactusMat);
          c.position.set(p.x, plot.elevation + 5.6, p.z);
          this.root.add(c);
        });
      } else if (plot.theme === 'pumpkin') {
        propSpecs.forEach((p) => {
          const pumpkin = new THREE.Mesh(pumpkinGeo, orangeMat);
          pumpkin.position.set(p.x, plot.elevation + 2.6, p.z);
          this.root.add(pumpkin);
        });
      } else if (plot.theme === 'pine_tree') {
        propSpecs.forEach((p) => {
          const trunk = new THREE.Mesh(trunkGeo, brownMat);
          trunk.position.set(p.x, plot.elevation + 5.75, p.z);
          const foliage = new THREE.Mesh(pineBodyGeo, pineMat);
          foliage.position.set(p.x, plot.elevation + 18.5, p.z);
          this.root.add(trunk, foliage);
        });
      } else if (plot.theme === 'rose') {
        // Outer perimeter fence framing Rose Field on lower +16 shelf
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ + 1.5, plot.maxX, plot.maxZ + 1.5, plot.elevation, whiteMat, castShadow);
      } else if (plot.theme === 'coconut') {
        propSpecs.forEach((p) => {
          const trunk = new THREE.Mesh(trunkGeo, brownMat);
          trunk.scale.set(0.95, 2.1, 0.95);
          trunk.position.set(p.x, plot.elevation + 12.0, p.z);
          const crown = new THREE.Group();
          crown.position.set(p.x, plot.elevation + 24.0, p.z);
          for (let a = 0; a < 5; a++) {
            const frond = new THREE.Mesh(leafGeo, cloverMat);
            const ang = (a * Math.PI * 2) / 5;
            frond.scale.set(2.5, 0.85, 1.15);
            frond.position.set(Math.cos(ang) * 5.4, 0, Math.sin(ang) * 5.4);
            frond.rotation.y = -ang;
            crown.add(frond);
          }
          this.root.add(trunk, crown);
        });
      } else if (plot.theme === 'pepper') {
        const rots = [0.2, -0.4, 0.8];
        propSpecs.forEach((p, idx) => {
          const isGold = idx === 2;
          const pepper = new THREE.Mesh(chiliGeo, isGold ? yellowMat : redMat);
          pepper.position.set(p.x, plot.elevation + 3.0, p.z);
          pepper.rotation.y = rots[idx % rots.length];
          this.root.add(pepper);
        });
      }
    }
  }

  /**
   * Re-aligned Starter Zone buildings:
   * - Noob Shop (East side, facing West) + Rooftop Star Hall (+7.5)
   * - Honey Dispenser
   * - Blue HQ dropped to Y = 0 at East end of Blue Flower Field + Bubble Wand + Bucko Bee + Bubbles
   * - Mother Bear's Red-and-White Striped Tent & Treat Shop
   * - Basic Egg Shop / Instant Converter
   * - King Beetle Door
   */
  private buildStarterZoneBuildings(castShadow: boolean): void {
    // -----------------------------------------------------------------------
    // 1. NOOB SHOP + ROOFTOP STAR HALL (X[27..43], Z[-4.2..5.4], facing West)
    // -----------------------------------------------------------------------
    const shopGroup = new THREE.Group();
    shopGroup.position.set(35.0, 0, 0.6);
    shopGroup.rotation.y = -Math.PI / 2;

    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f33, roughness: 0.78 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0x7c4627, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x4c5942,
      roughness: 0.16,
      transparent: true,
      opacity: 0.45,
    });
    const doormatMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.85 });
    const signTex = createSignTexture('Shop', '#3f4f33', '#f4f6f2', 320, 128, 86);
    this.bag.textures.push(signTex);
    const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex });
    const starWallMat = new THREE.MeshStandardMaterial({ color: 0x383e4a, roughness: 0.52 });
    const starGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    this.bag.materials.push(
      oliveMat,
      interiorMat,
      glassMat,
      doormatMat,
      signMat,
      starWallMat,
      starGoldMat,
    );

    const floorGeo = new THREE.BoxGeometry(9.6, 0.25, 15.6);
    const roofGeo = new THREE.BoxGeometry(9.8, 0.75, 15.8);
    const backWallGeo = new THREE.BoxGeometry(9.6, 6.8, 0.6);
    const sideWallGeo = new THREE.BoxGeometry(0.6, 6.8, 15.4);
    const fasciaGeo = new THREE.BoxGeometry(9.6, 2.0, 0.65);
    const pillarGeo = new THREE.BoxGeometry(0.45, 7.0, 0.55);
    const topGlassGeo = new THREE.BoxGeometry(8.6, 1.85, 0.16);
    const botGlassGeo = new THREE.BoxGeometry(2.5, 2.4, 0.16);
    const doormatGeo = new THREE.BoxGeometry(2.6, 0.08, 1.5);
    const starBodyGeo = new THREE.BoxGeometry(8.2, 4.8, 11.4);
    const starCrestGeo = new THREE.OctahedronGeometry(1.4, 0);
    this.bag.geometries.push(
      floorGeo,
      roofGeo,
      backWallGeo,
      sideWallGeo,
      fasciaGeo,
      pillarGeo,
      topGlassGeo,
      botGlassGeo,
      doormatGeo,
      starBodyGeo,
      starCrestGeo,
    );

    const floor = new THREE.Mesh(floorGeo, interiorMat);
    floor.position.set(0, 0.12, 0);
    const roof = new THREE.Mesh(roofGeo, oliveMat);
    roof.position.set(0, 7.1, 0);
    roof.castShadow = castShadow;
    const backWall = new THREE.Mesh(backWallGeo, oliveMat);
    backWall.position.set(0, 3.5, -7.5);
    const leftWall = new THREE.Mesh(sideWallGeo, oliveMat);
    leftWall.position.set(-4.5, 3.5, 0);
    const rightWall = new THREE.Mesh(sideWallGeo, oliveMat);
    rightWall.position.set(4.5, 3.5, 0);

    const fascia = new THREE.Mesh(fasciaGeo, [
      oliveMat,
      oliveMat,
      oliveMat,
      oliveMat,
      signMat,
      oliveMat,
    ]);
    fascia.position.set(0, 3.6, 7.5);
    for (const mx of [-4.5, -1.45, 1.45, 4.5]) {
      const m = new THREE.Mesh(pillarGeo, oliveMat);
      m.position.set(mx, 3.5, 7.5);
      shopGroup.add(m);
    }
    const topGlass = new THREE.Mesh(topGlassGeo, glassMat);
    topGlass.position.set(0, 5.55, 7.5);
    const leftGlass = new THREE.Mesh(botGlassGeo, glassMat);
    leftGlass.position.set(-3.0, 1.35, 7.5);
    const rightGlass = new THREE.Mesh(botGlassGeo, glassMat);
    rightGlass.position.set(3.0, 1.35, 7.5);
    const doormat = new THREE.Mesh(doormatGeo, doormatMat);
    doormat.position.set(0, 0.05, 8.2);

    const noobBear = createBlockyBearMesh('noob', 0.92, false, this.bag);
    noobBear.position.set(2.0, 0.24, 3.6);

    // Rooftop Star Hall crowning Noob Shop at Y = +7.5
    const starHall = new THREE.Mesh(starBodyGeo, starWallMat);
    starHall.position.set(0, 9.8, -1.2);
    const starCrest = new THREE.Mesh(starCrestGeo, starGoldMat);
    starCrest.position.set(0, 13.0, 4.5);

    shopGroup.add(
      floor,
      roof,
      backWall,
      leftWall,
      rightWall,
      fascia,
      topGlass,
      leftGlass,
      rightGlass,
      doormat,
      noobBear,
      starHall,
      starCrest,
    );
    this.root.add(shopGroup);

    // Honey Dispenser right beside Noob Shop SW corner (+24.2, 0, +4.4)
    const dispGroup = new THREE.Group();
    dispGroup.position.set(24.2, 0, 4.4);
    const dispBaseMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.65 });
    const dispJarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const greenRingMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
    const whitePadMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    this.bag.materials.push(dispBaseMat, dispJarMat, greenRingMat, whitePadMat);

    const baseGeo = new THREE.BoxGeometry(1.8, 1.5, 1.8);
    const jarGeo = new THREE.CylinderGeometry(1.05, 1.05, 1.75, 14);
    const lidGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.36, 14);
    const padRingGeo = new THREE.CylinderGeometry(1.45, 1.5, 0.12, 18);
    const padInnerGeo = new THREE.CylinderGeometry(1.15, 1.18, 0.15, 18);
    this.bag.geometries.push(baseGeo, jarGeo, lidGeo, padRingGeo, padInnerGeo);

    const dBase = new THREE.Mesh(baseGeo, dispBaseMat);
    dBase.position.y = 0.75;
    const dJar = new THREE.Mesh(jarGeo, dispJarMat);
    dJar.position.y = 2.35;
    const dLid = new THREE.Mesh(lidGeo, whitePadMat);
    dLid.position.y = 3.35;
    const dRing = new THREE.Mesh(padRingGeo, greenRingMat);
    dRing.position.set(-2.0, 0.06, 0);
    const dInner = new THREE.Mesh(padInnerGeo, whitePadMat);
    dInner.position.set(-2.0, 0.08, 0);
    dispGroup.add(dBase, dJar, dLid, dRing, dInner);
    this.root.add(dispGroup);

    // -----------------------------------------------------------------------
    // 2. BLUE HQ AT Y = 0 AT EAST END OF BLUE FLOWER FIELD (X[59..84], Z[-39.6..-22.4])
    // -----------------------------------------------------------------------
    const hqGroup = new THREE.Group();
    hqGroup.position.set(70.5, 0, -31.0);
    hqGroup.rotation.y = -Math.PI * 0.5;

    const blueGlassMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.64,
    });
    const blueFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
    const hqSignTex = createSignTexture('HQ', '#1d4ed8', '#ffffff', 160, 96, 64);
    this.bag.textures.push(hqSignTex);
    const hqSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hqSignTex });
    this.bag.materials.push(blueGlassMat, blueFrameMat, hqSignMat);

    const hqBodyGeo = new THREE.BoxGeometry(15.2, 6.0, 18.0);
    const hqRoofGeo = new THREE.ConeGeometry(11.6, 5.2, 4);
    hqRoofGeo.rotateY(Math.PI / 4);
    const hqSignGeo = new THREE.BoxGeometry(3.4, 1.6, 0.4);
    const wandStemGeo = new THREE.CylinderGeometry(0.32, 0.32, 6.2, 10);
    const wandRingGeo = new THREE.TorusGeometry(2.0, 0.32, 10, 20);
    this.bag.geometries.push(hqBodyGeo, hqRoofGeo, hqSignGeo, wandStemGeo, wandRingGeo);

    const hqBody = new THREE.Mesh(hqBodyGeo, blueGlassMat);
    hqBody.position.y = 3.0;
    const hqRoof = new THREE.Mesh(hqRoofGeo, blueGlassMat);
    hqRoof.position.y = 8.6;
    const hqSign = new THREE.Mesh(hqSignGeo, [
      blueFrameMat,
      blueFrameMat,
      blueFrameMat,
      blueFrameMat,
      hqSignMat,
      blueFrameMat,
    ]);
    hqSign.position.set(0, 5.2, 9.1);

    const wandGroup = new THREE.Group();
    wandGroup.position.set(3.4, 8.6, 4.0);
    wandGroup.rotation.z = -0.3;
    const wandStem = new THREE.Mesh(wandStemGeo, blueFrameMat);
    wandStem.position.y = 2.8;
    const wandRing = new THREE.Mesh(wandRingGeo, blueFrameMat);
    wandRing.position.y = 7.1;
    wandGroup.add(wandStem, wandRing);

    const buckoRig = createCubeBeeMesh('bucko', 1.6, castShadow, this.bag);
    buckoRig.group.position.set(-2.2, 11.4, 4.5);
    this.animatedBees.push({
      rig: buckoRig,
      baseY: 11.4,
      phase: 1.4,
      bobAmp: 0.32,
      flapSpeed: 14,
    });

    hqGroup.add(hqBody, hqRoof, hqSign, wandGroup, buckoRig.group);
    this.root.add(hqGroup);

    // Rising cyan bubbles above Blue HQ (visible on far right of 4K panorama!)
    const bubbleGeo = new THREE.SphereGeometry(0.48, 10, 8);
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.56,
      roughness: 0.1,
    });
    this.bag.geometries.push(bubbleGeo);
    this.bag.materials.push(bubbleMat);
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
      const bx = 66 + ((i * 2.4) % 8) - 4;
      const bz = -31 + ((i * 1.9) % 6) - 3;
      mesh.position.set(bx, 9 + i * 1.5, bz);
      this.root.add(mesh);
      this.bubbles.push({
        mesh,
        baseX: bx,
        baseY: 8.5,
        baseZ: bz,
        phase: i * 1.15,
        speed: 0.85 + (i % 3) * 0.25,
      });
    }

    // -----------------------------------------------------------------------
    // 3. MOTHER BEAR'S RED-AND-WHITE STRIPED TENT & TREAT SHOP (X[-25.8..-12.0], Z[-37.2..-31.0])
    // -----------------------------------------------------------------------
    const stripeTex = createStripedAwningTexture('#e13426', '#f8fafc', 12);
    this.bag.textures.push(stripeTex);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stripeTex, roughness: 0.65 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.82 });
    this.bag.materials.push(stripeMat, woodMat);

    const tentGroup = new THREE.Group();
    tentGroup.position.set(-18.8, 0, -34.0);
    const awningGeo = new THREE.BoxGeometry(13.6, 0.55, 6.2);
    const poleGeo = new THREE.BoxGeometry(0.32, 4.0, 0.32);
    const counterGeo = new THREE.BoxGeometry(8.5, 1.25, 1.4);
    this.bag.geometries.push(awningGeo, poleGeo, counterGeo);

    const awning = new THREE.Mesh(awningGeo, stripeMat);
    awning.position.set(0, 4.15, 0);
    awning.rotation.x = 0.22;
    awning.castShadow = castShadow;
    tentGroup.add(awning);

    for (const [px, pz] of [
      [-6.2, -2.5],
      [6.2, -2.5],
      [-6.2, 2.5],
      [6.2, 2.5],
    ]) {
      const pole = new THREE.Mesh(poleGeo, woodMat);
      pole.position.set(px, 2.0, pz);
      tentGroup.add(pole);
    }
    const treatCounter = new THREE.Mesh(counterGeo, woodMat);
    treatCounter.position.set(1.2, 0.62, -1.2);
    const motherBear = createBlockyBearMesh('mother', 1.15, castShadow, this.bag);
    motherBear.position.set(-2.5, 0, 1.4);
    tentGroup.add(treatCounter, motherBear);
    this.root.add(tentGroup);

    // -----------------------------------------------------------------------
    // 4. BASIC EGG SHOP & INSTANT CONVERTER (-7.0, 0, -9.9)
    // -----------------------------------------------------------------------
    const eggGroup = new THREE.Group();
    eggGroup.position.set(-7.0, 0, -9.9);
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0x8a6437, roughness: 0.78 });
    const kioskTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const eggMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.38 });
    const eggSignTex = createSignTexture('Basic Egg', '#5c3d1e', '#fef08a', 256, 80, 44);
    this.bag.textures.push(eggSignTex);
    const eggSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: eggSignTex });
    this.bag.materials.push(kioskMat, kioskTrimMat, eggMat, eggSignMat);

    const kioskGeo = new THREE.BoxGeometry(3.4, 2.3, 2.6);
    const kioskCapGeo = new THREE.BoxGeometry(3.7, 0.35, 2.9);
    const eggGeo = new THREE.SphereGeometry(0.92, 14, 12);
    eggGeo.scale(0.82, 1.18, 0.82);
    this.bag.geometries.push(kioskGeo, kioskCapGeo, eggGeo);

    const kiosk = new THREE.Mesh(kioskGeo, [
      kioskMat,
      kioskMat,
      kioskMat,
      kioskMat,
      eggSignMat,
      kioskMat,
    ]);
    kiosk.position.y = 1.15;
    const kioskCap = new THREE.Mesh(kioskCapGeo, kioskTrimMat);
    kioskCap.position.y = 2.45;
    const bigEgg = new THREE.Mesh(eggGeo, eggMat);
    bigEgg.position.y = 3.55;
    eggGroup.add(kiosk, kioskCap, bigEgg);
    this.root.add(eggGroup);

    // -----------------------------------------------------------------------
    // 5. KING BEETLE DOOR (East cliff beside Blue Flower, +56.0, 0, -26.0)
    // -----------------------------------------------------------------------
    const kbDoorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const kbFrameMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
    this.bag.materials.push(kbDoorMat, kbFrameMat);
    const kbFrameGeo = new THREE.BoxGeometry(4.2, 4.2, 1.0);
    const kbDoorGeo = new THREE.BoxGeometry(2.8, 3.4, 1.15);
    this.bag.geometries.push(kbFrameGeo, kbDoorGeo);
    const kbFrame = new THREE.Mesh(kbFrameGeo, kbFrameMat);
    kbFrame.position.set(56.0, 2.1, -26.0);
    const kbDoor = new THREE.Mesh(kbDoorGeo, kbDoorMat);
    kbDoor.position.set(56.0, 1.7, -26.0);
    this.root.add(kbFrame, kbDoor);
  }

  private buildStarterPlazaLandmarks(castShadow: boolean): void {
    const whitePadMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xf2cf2d, roughness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d1e, roughness: 0.82 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.46 });
    const clockMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.42 });
    const caveMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.92 });
    this.bag.materials.push(whitePadMat, goldRimMat, woodMat, redMat, clockMat, caveMat);

    const padRingGeo = new THREE.CylinderGeometry(2.2, 2.28, 0.12, 22);
    const padDiscGeo = new THREE.CylinderGeometry(1.75, 1.8, 0.15, 22);
    this.bag.geometries.push(padRingGeo, padDiscGeo);

    // 1. Black Bear NPC on circular pad at calibrated (-24.8, 0, -0.8)
    const bearPadRing = new THREE.Mesh(padRingGeo, goldRimMat);
    bearPadRing.position.set(-24.8, 0.06, -0.8);
    const bearPadDisc = new THREE.Mesh(padDiscGeo, whitePadMat);
    bearPadDisc.position.set(-24.8, 0.08, -0.8);
    this.root.add(bearPadRing, bearPadDisc);

    this.blackBearGroup = createBlockyBearMesh('black', 1.15, castShadow, this.bag);
    this.blackBearGroup.position.set(-24.8, 0.14, -0.8);
    this.blackBearGroup.rotation.y = Math.PI * 0.45;
    this.root.add(this.blackBearGroup);

    // 2. Global Top Honeymakers wooden leaderboard East of Dandelion (+23.8, 0, -12.4)
    const lbTex = createLeaderboardTexture();
    this.bag.textures.push(lbTex);
    const lbFaceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lbTex, roughness: 0.65 });
    this.bag.materials.push(lbFaceMat);

    const lbGroup = new THREE.Group();
    lbGroup.position.set(23.8, 0, -12.4);
    lbGroup.rotation.y = -Math.PI * 0.45;
    const lbBoardGeo = new THREE.BoxGeometry(3.8, 4.3, 0.35);
    this.bag.geometries.push(lbBoardGeo);
    const lbBoard = new THREE.Mesh(lbBoardGeo, [
      woodMat,
      woodMat,
      woodMat,
      woodMat,
      lbFaceMat,
      woodMat,
    ]);
    lbBoard.position.set(0, 2.35, 0);
    lbBoard.castShadow = castShadow;
    lbGroup.add(lbBoard);
    this.root.add(lbGroup);

    // 3. Red Cannon at calibrated (-24.2, 0, +6.4)
    const cannonGroup = new THREE.Group();
    cannonGroup.position.set(-24.2, 0, 6.4);
    cannonGroup.rotation.y = -0.52;
    const carriageGeo = new THREE.BoxGeometry(2.6, 1.0, 2.8);
    const wheelGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.32, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const barrelGeo = new THREE.CylinderGeometry(0.72, 0.92, 3.4, 14);
    barrelGeo.rotateX(Math.PI / 2);
    this.bag.geometries.push(carriageGeo, wheelGeo, barrelGeo);

    const carriage = new THREE.Mesh(carriageGeo, woodMat);
    carriage.position.y = 0.85;
    carriage.castShadow = castShadow;
    for (const sx of [-1.42, 1.42]) {
      for (const sz of [-0.95, 0.95]) {
        const w = new THREE.Mesh(wheelGeo, woodMat);
        w.position.set(sx, 0.65, sz);
        cannonGroup.add(w);
      }
    }
    const barrel = new THREE.Mesh(barrelGeo, redMat);
    barrel.position.set(0, 1.95, -0.2);
    barrel.rotation.x = 0.55;
    barrel.castShadow = castShadow;
    cannonGroup.add(carriage, barrel);
    this.root.add(cannonGroup);

    // 4. Ticket Shop Tent moved to calibrated SW corner (-23.4, 0, +17.6)
    const tentGroup = new THREE.Group();
    tentGroup.position.set(-23.4, 0, 17.6);
    tentGroup.rotation.y = Math.PI;
    const ticketStripeTex = createStripedAwningTexture('#d97706', '#fef3c7', 8);
    this.bag.textures.push(ticketStripeTex);
    const ticketRoofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ticketStripeTex });
    const tentSignTex = createSignTexture('Tickets', '#d97706', '#ffffff', 220, 80, 48);
    this.bag.textures.push(tentSignTex);
    const tentSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tentSignTex });
    this.bag.materials.push(ticketRoofMat, tentSignMat);

    const tentPoleGeo = new THREE.BoxGeometry(0.32, 3.6, 0.32);
    const tentRoofGeo = new THREE.ConeGeometry(5.6, 2.5, 4);
    tentRoofGeo.rotateY(Math.PI / 4);
    const tentSignGeo = new THREE.BoxGeometry(4.0, 1.0, 0.28);
    this.bag.geometries.push(tentPoleGeo, tentRoofGeo, tentSignGeo);

    for (const [px, pz] of [
      [-3.4, -3.2],
      [3.4, -3.2],
      [-3.4, 3.2],
      [3.4, 3.2],
    ]) {
      const pole = new THREE.Mesh(tentPoleGeo, whitePadMat);
      pole.position.set(px, 1.8, pz);
      tentGroup.add(pole);
    }
    const tRoof = new THREE.Mesh(tentRoofGeo, ticketRoofMat);
    tRoof.position.y = 4.6;
    const tSign = new THREE.Mesh(tentSignGeo, [
      goldRimMat,
      goldRimMat,
      goldRimMat,
      goldRimMat,
      tentSignMat,
      goldRimMat,
    ]);
    tSign.position.set(0, 3.0, 3.5);
    tentGroup.add(tRoof, tSign);
    this.root.add(tentGroup);

    // 5. Slingshot near West edge of Blue Flower (+29.0, 0, -24.0)
    const slingGroup = new THREE.Group();
    slingGroup.position.set(29.0, 0, -24.0);
    const slingStemGeo = new THREE.BoxGeometry(0.55, 2.4, 0.55);
    const slingArmGeo = new THREE.BoxGeometry(0.45, 2.0, 0.45);
    const slingBandGeo = new THREE.BoxGeometry(2.0, 0.25, 0.22);
    this.bag.geometries.push(slingStemGeo, slingArmGeo, slingBandGeo);
    const sStem = new THREE.Mesh(slingStemGeo, woodMat);
    sStem.position.y = 1.2;
    const sLeft = new THREE.Mesh(slingArmGeo, woodMat);
    sLeft.position.set(-0.7, 2.9, 0);
    sLeft.rotation.z = 0.42;
    const sRight = new THREE.Mesh(slingArmGeo, woodMat);
    sRight.position.set(0.7, 2.9, 0);
    sRight.rotation.z = -0.42;
    const sBand = new THREE.Mesh(slingBandGeo, redMat);
    sBand.position.set(0, 3.5, 0);
    slingGroup.add(sStem, sLeft, sRight, sBand);
    this.root.add(slingGroup);

    // 6. Elevated Clover Terrace East (+3.5): Brown Bear + Wealth Clock + Commando Chick Cave
    const brownBear = createBlockyBearMesh('brown', 1.15, castShadow, this.bag);
    brownBear.position.set(56.5, 3.5, -14.5);
    brownBear.rotation.y = -Math.PI * 0.45;
    this.root.add(brownBear);

    const clockTowerGeo = new THREE.BoxGeometry(2.4, 6.2, 2.4);
    const clockFaceGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.3, 14);
    clockFaceGeo.rotateZ(Math.PI / 2);
    const commandoGeo = new THREE.BoxGeometry(4.4, 4.0, 3.6);
    this.bag.geometries.push(clockTowerGeo, clockFaceGeo, commandoGeo);

    const clockTower = new THREE.Mesh(clockTowerGeo, clockMat);
    clockTower.position.set(64.5, 6.6, -10.5);
    const clockFace = new THREE.Mesh(clockFaceGeo, whitePadMat);
    clockFace.position.set(63.25, 8.2, -10.5);
    const commandoCave = new THREE.Mesh(commandoGeo, caveMat);
    commandoCave.position.set(72.0, 5.5, -18.5);
    this.root.add(clockTower, clockFace, commandoCave);
  }

  private buildSkyClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
    });
    const blockGeo = new THREE.BoxGeometry(8.5, 2.2, 5.2);
    this.bag.geometries.push(blockGeo);
    this.bag.materials.push(cloudMat);

    // Positioned cleanly above Onett's +230-stud summit across the 1:1 stud mountain footprint
    const clusters: [number, number, number, number][] = [
      [-360, 278, -520, 4.4],
      [180, 298, -680, 5.0],
      [-420, 264, -120, 3.9],
      [480, 282, -260, 4.6],
      [-80, 315, -820, 5.4],
      [340, 290, -560, 4.5],
      [120, 270, 180, 4.0],
      [-260, 276, 160, 4.1],
    ];

    for (const [cx, cy, cz, scale] of clusters) {
      const cloud = new THREE.Group();
      cloud.position.set(cx, cy, cz);
      cloud.scale.setScalar(scale);

      const main = new THREE.Mesh(blockGeo, cloudMat);
      const upper = new THREE.Mesh(blockGeo, cloudMat);
      upper.position.set(1.0, 1.3, 0.4);
      upper.scale.set(0.65, 0.8, 0.72);
      const side = new THREE.Mesh(blockGeo, cloudMat);
      side.position.set(-4.0, -0.4, -0.5);
      side.scale.set(0.55, 0.75, 0.8);

      cloud.add(main, upper, side);
      this.cloudGroup.add(cloud);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerFacingYaw: number,
  ): void {
    this.cloudGroup.position.x = Math.sin(elapsed * 0.025) * 48;

    // Texel-snapped directional shadow frustum tracking so shadows stay crisp across all 1,035+ studs
    const snap = 4.0;
    const focusX = Math.round(playerX / snap) * snap;
    const focusY = Math.round(playerY / snap) * snap;
    const focusZ = Math.round(playerZ / snap) * snap;
    this.sunLight.target.position.set(focusX, focusY, focusZ);
    this.sunLight.position.set(
      focusX + this.sunLightOffset.x,
      focusY + this.sunLightOffset.y,
      focusZ + this.sunLightOffset.z,
    );
    this.sunLight.target.updateMatrixWorld();

    if (this.claimedHiveIndex === null) {
      for (let i = 0; i < this.unclaimedArrows.length; i++) {
        const arrow = this.unclaimedArrows[i];
        arrow.position.y = 11.0 + Math.sin(elapsed * 3.6 + i * 0.55) * 1.4;
        arrow.rotation.y = elapsed * 1.4 + i * 0.3;
      }
    }

    for (let i = 0; i < this.animatedBees.length; i++) {
      const entry = this.animatedBees[i];
      entry.rig.group.position.y =
        entry.baseY + Math.sin(elapsed * 2.2 + entry.phase) * entry.bobAmp;
      const flap = Math.sin(elapsed * entry.flapSpeed + entry.phase) * 0.42;
      entry.rig.leftWing.rotation.z = -flap;
      entry.rig.rightWing.rotation.z = flap;
    }

    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      const cycle = ((elapsed * b.speed + b.phase) % 10) / 10;
      b.mesh.position.set(
        b.baseX + Math.sin(elapsed * 1.4 + b.phase) * 0.75,
        b.baseY + cycle * 12.5,
        b.baseZ + Math.cos(elapsed * 1.2 + b.phase) * 0.65,
      );
      const s = 0.7 + Math.sin(cycle * Math.PI) * 0.48;
      b.mesh.scale.setScalar(s);
    }

    if (this.blackBearGroup) {
      this.blackBearGroup.position.y = 0.14 + Math.sin(elapsed * 2.1) * 0.04;
    }

    const orbitAngle = elapsed * 1.4;
    const rightX = -Math.cos(playerFacingYaw);
    const rightZ = Math.sin(playerFacingYaw);
    const fwdX = Math.sin(playerFacingYaw);
    const fwdZ = Math.cos(playerFacingYaw);
    const targetX =
      playerX + rightX * 4.2 + fwdX * 1.1 + Math.cos(orbitAngle) * 0.9;
    const targetZ =
      playerZ + rightZ * 4.2 + fwdZ * 1.1 + Math.sin(orbitAngle) * 0.9;
    const targetY =
      Math.max(playerY, sampleFloorHeightAt(targetX, playerY, targetZ)) +
      5.2 +
      Math.sin(elapsed * 4.0) * 0.5;

    const blend = 1 - Math.exp(-5.2 * dt);
    const beePos = this.companionBee.group.position;
    const prevX = beePos.x;
    const prevZ = beePos.z;
    beePos.x += (targetX - beePos.x) * blend;
    beePos.y += (targetY - beePos.y) * blend;
    beePos.z += (targetZ - beePos.z) * blend;

    const vx = beePos.x - prevX;
    const vz = beePos.z - prevZ;
    if (vx * vx + vz * vz > 1e-6) {
      this.companionBee.group.rotation.y = Math.atan2(vx, vz);
    } else {
      this.companionBee.group.rotation.y = playerFacingYaw;
    }

    const compFlap = Math.sin(elapsed * 26) * 0.52;
    this.companionBee.leftWing.rotation.z = -compFlap;
    this.companionBee.rightWing.rotation.z = compFlap;

    this.flowerFieldSystem.step(dt);
    this.flowerFieldRenderer.syncDirty();
  }

  public harvestFlowersAt(
    worldX: number,
    worldZ: number,
    radiusWu: number,
    harvestPower: number,
    worldY?: number,
  ): FlowerAreaHarvestResult {
    return this.flowerFieldSystem.harvestArea(
      worldX,
      worldZ,
      radiusWu,
      harvestPower,
      worldY,
    );
  }

  public getFlowerSystemStats(): TotalFlowerSystemStats {
    return this.flowerFieldSystem.getTotalStats();
  }

  public getFlowerRendererMetrics(): FlowerRendererMetrics {
    return this.flowerFieldRenderer.getMetrics();
  }

  public getFlowerFieldSystem(): FlowerFieldSystem {
    return this.flowerFieldSystem;
  }

  public dispose(scene: THREE.Scene): void {
    this.flowerFieldRenderer.dispose(scene);
    scene.remove(this.root);
    this.bag.geometries.forEach((g) => g.dispose());
    this.bag.materials.forEach((m) => m.dispose());
    this.bag.textures.forEach((t) => t.dispose());
  }
}
