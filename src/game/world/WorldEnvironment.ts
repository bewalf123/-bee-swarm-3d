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
  createRingPadTexture,
  createRobloxStudTexture,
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
  buildSubPlaceRoom,
} from './worldLandmarksUpper';
import { getLandmarkReference } from '../../data/worldReferenceLoader';
import { OVERWORLD_FIELD_CATALOG } from '../../data/fieldCatalog';
import {
  SUB_PLACE_DEFS,
  getSubPlaceDef,
  type SubPlaceId,
} from './worldSubPlaces';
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
  private readonly lightingRoot = new THREE.Group();
  private readonly subPlaceGroups = new Map<SubPlaceId, THREE.Group>();
  private activeSubPlace: SubPlaceId | null = null;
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
  private readonly skyMesh: THREE.Mesh;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunLightOffset = new THREE.Vector3(240, 420, 260);
  private readonly bubbles: BubbleParticle[] = [];
  private blackBearGroup: THREE.Group | null = null;
  private blackBearBaseY = 1.0;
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

    // 1. Bright azure daytime Roblox BSS sky & crisp high-key horizon fog (no muddy dark haze)
    scene.background = new THREE.Color(0x7ad0ff);
    scene.fog = new THREE.Fog(0xb6e6ff, 950, 2400);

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
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(60, 0, -320);
    this.root.add(this.skyMesh);

    // 2. High-key cheerful midday BSS lighting + warm sky/grass hemisphere bounce
    const hemiLight = new THREE.HemisphereLight(0xc8eeff, 0x5cc444, 0.94);
    hemiLight.position.set(0, 420, 0);
    this.lightingRoot.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffaf0, 1.46);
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
      this.sunLight.shadow.radius = 2.4;
    }
    this.lightingRoot.add(this.sunLight);
    this.lightingRoot.add(this.sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xfff0c2, 0.36);
    fillLight.position.set(-280, 190, -220);
    this.lightingRoot.add(fillLight);

    // 3. Vibrant emerald/lime Roblox-stud overworld meadow, outer perimeter cliffs & shared stud textures
    const grassTex = createBssGrassTexture(maxAnisotropy);
    const studTex = createRobloxStudTexture(maxAnisotropy, 5, 5);
    this.bag.textures.push(grassTex, studTex);
    this.buildMeadowAndPerimeter(grassTex);

    // 4. Canonical Stage 2 asymmetric zone plateaus, multi-axis ramps & 4 true-3D overhangs
    this.buildMountainTiers(grassTex, studTex, castShadow);
    this.buildOverhangVolumes(castShadow);
    this.buildWalkableRamps(studTex, castShadow);

    // 5. Dark-grey rectangular stepping stones & blocky Roblox perimeter trees
    this.buildSteppingStones();
    this.buildBlockyPerimeterTrees(studTex, castShadow);

    // 6. Canonical 1:1 stud Six-Hive Row centered at (0, 0, 0) (claim pads Z = 0, slabs Z = +14)
    this.buildSixHiveRow(studTex, castShadow);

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

    // 11. Starter Companion Basic Bee hovering warmly off the player's right shoulder (shared across overworld & sub-places)
    this.companionBee = createCubeBeeMesh('basic', 1.35, castShadow, this.bag);
    this.companionBee.group.position.set(4.2, 5.2, -20.0);
    this.lightingRoot.add(this.companionBee.group);

    // 12. Stage 5 isolated sub-place stub scenes (hidden until player enters portal)
    for (const subPlace of SUB_PLACE_DEFS) {
      const room = buildSubPlaceRoom(subPlace, this.bag, castShadow);
      this.subPlaceGroups.set(subPlace.id, room);
      scene.add(room);
    }

    this.setClaimedHive(initialClaimedHiveIndex);
    scene.add(this.lightingRoot);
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
    studTex: THREE.CanvasTexture,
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
        map: studTex,
        roughness: 0.58,
        metalness: 0.04,
      });
      const capMat = tier.solidCap
        ? new THREE.MeshStandardMaterial({
            color: tier.grassColor,
            map: studTex,
            roughness: 0.50,
            metalness: 0.04,
          })
        : new THREE.MeshStandardMaterial({
            color: new THREE.Color(tier.grassColor).lerp(new THREE.Color(0xffffff), 0.82),
            map: grassTex,
            roughness: 0.56,
            metalness: 0.02,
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

  private buildWalkableRamps(
    studTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    const wedgeMat = new THREE.MeshStandardMaterial({
      color: 0x8f7e60,
      map: studTex,
      roughness: 0.62,
      metalness: 0.03,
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
        map: studTex,
        roughness: 0.48,
        metalness: 0.04,
      });
      const curbMat = new THREE.MeshStandardMaterial({
        color: ramp.curbColor,
        map: studTex,
        roughness: 0.52,
        metalness: 0.04,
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
    // Canonical 1:1 Roblox stud stepping stones connecting Six-Hive Row (Z=0), Spawn (0,-20),
    // Basic Egg Shop (-38.8,-88.6), Dandelion, Sunflower, Black Bear (-160,-32), Honey Dispenser (143,-12), and Noob Shop (184,-38).
    const stones: [number, number, number, number, number][] = [
      // Hive Promenade along Z = -12
      [-90, -12, 11.0, 5.0, 0],
      [-72, -12, 11.0, 5.0, 0],
      [-54, -12, 11.0, 5.0, 0],
      [-36, -12, 11.0, 5.0, 0],
      [-18, -12, 11.0, 5.0, 0],
      [0, -12, 12.0, 5.2, 0],
      [18, -12, 11.0, 5.0, 0],
      [36, -12, 11.0, 5.0, 0],
      [54, -12, 11.0, 5.0, 0],
      [72, -12, 11.0, 5.0, 0],
      [90, -12, 11.0, 5.0, 0],
      // Northward corridor from Spawn (0, -20) toward Basic Egg Shop (-38.8, -88.6) and Mushroom
      [0, -24, 12.0, 6.0, 0],
      [-12, -38, 10.0, 5.5, 0],
      [-24, -52, 10.0, 5.5, 0],
      [-34, -68, 10.0, 5.5, 0],
      [-38, -110, 10.0, 5.5, 0],
      [-36, -132, 10.0, 5.5, 0],
      [-24, -152, 10.0, 5.5, 0],
      [-6, -162, 10.0, 5.5, 0],
      // West stepping stones toward Black Bear (-160.1, -32.3) & Red Cannon ramp
      [-108, -18, 10.0, 5.0, 0],
      [-124, -22, 10.0, 5.0, 0],
      [-140, -28, 10.0, 5.0, 0],
      // East stepping stones toward Leaderboard (122,-22), Honey Dispenser (142.8,-12.4) & Noob Shop (184,-38)
      [108, -16, 10.0, 5.0, 0],
      [124, -14, 10.0, 5.0, 0],
      [142, -26, 10.0, 5.0, 0],
      [152, -36, 10.0, 5.0, 0],
    ];

    const stoneGeo = new THREE.BoxGeometry(1, 0.22, 1);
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
      _dummy.position.set(x, 0.12, z);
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
  private buildBlockyPerimeterTrees(
    studTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    // Classic chunky Roblox stacked-voxel trees (chocolate trunks + stacked emerald/lime cubes, zero spheres/cones)
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      map: studTex,
      roughness: 0.62,
      metalness: 0.02,
    });
    const leafDarkMat = new THREE.MeshStandardMaterial({
      color: 0x2f8f2e,
      map: studTex,
      roughness: 0.54,
      metalness: 0.02,
    });
    const leafMidMat = new THREE.MeshStandardMaterial({
      color: 0x3da834,
      map: studTex,
      roughness: 0.52,
      metalness: 0.02,
    });
    const leafBrightMat = new THREE.MeshStandardMaterial({
      color: 0x56c242,
      map: studTex,
      roughness: 0.5,
      metalness: 0.02,
    });
    this.bag.materials.push(trunkMat, leafDarkMat, leafMidMat, leafBrightMat);

    const trunkGeo = new THREE.BoxGeometry(4.2, 14.0, 4.2);
    const tier1Geo = new THREE.BoxGeometry(15.0, 6.2, 15.0);
    const tier2Geo = new THREE.BoxGeometry(11.4, 5.4, 11.4);
    const tier3Geo = new THREE.BoxGeometry(7.2, 4.4, 7.2);
    this.bag.geometries.push(trunkGeo, tier1Geo, tier2Geo, tier3Geo);

    // Placed strictly outside all 18 flower fields and walkways along the Starter perimeter & outer ledges
    const treePlacements: Array<[number, number, number]> = [
      [-235, -30, 1.05],
      [-245, -105, 1.15],
      [-225, -245, 1.0],
      [-195, -295, 0.95],
      [-195, 45, 1.1],
      [-125, 48, 0.95],
      [118, 48, 1.05],
      [195, 42, 1.15],
      [255, 38, 1.0],
      [340, 35, 1.1],
      [425, -30, 1.05],
      [445, -135, 1.2],
      [455, -235, 1.1],
      [450, -340, 1.0],
      [165, -290, 0.92],
      [-180, -380, 1.05],
    ];

    for (const [tx, tz, scale] of treePlacements) {
      const groundY = sampleFloorHeightAt(tx, 10, tz);
      const tree = new THREE.Group();
      tree.position.set(tx, groundY, tz);
      tree.scale.setScalar(scale);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 7.0;
      trunk.castShadow = castShadow;
      trunk.receiveShadow = true;

      const t1 = new THREE.Mesh(tier1Geo, leafDarkMat);
      t1.position.y = 14.5;
      t1.castShadow = castShadow;
      t1.receiveShadow = true;

      const t2 = new THREE.Mesh(tier2Geo, leafMidMat);
      t2.position.y = 19.6;
      t2.castShadow = castShadow;
      t2.receiveShadow = true;

      const t3 = new THREE.Mesh(tier3Geo, leafBrightMat);
      t3.position.y = 23.8;
      t3.castShadow = castShadow;
      t3.receiveShadow = true;

      tree.add(trunk, t1, t2, t3);
      this.root.add(tree);
    }
  }

  private buildSixHiveRow(
    studTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    const slabW = 28.0;
    const slabH = 52.0;
    const slabD = 6.0;

    const sideGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe6be20,
      map: studTex,
      roughness: 0.48,
      metalness: 0.06,
    });
    const topGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfad634,
      map: studTex,
      roughness: 0.44,
      metalness: 0.06,
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      map: studTex,
      roughness: 0.58,
      metalness: 0.03,
    });
    const frameDarkMat = new THREE.MeshStandardMaterial({
      color: 0x262c38,
      roughness: 0.52,
      metalness: 0.08,
    });
    const hiveRoofBlueMat = new THREE.MeshStandardMaterial({
      color: 0x4db8ff,
      map: studTex,
      roughness: 0.46,
      metalness: 0.04,
    });
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.48,
      roughness: 0.35,
    });
    this.bag.materials.push(
      sideGoldMat,
      topGoldMat,
      pillarMat,
      frameDarkMat,
      hiveRoofBlueMat,
      arrowMat,
    );

    this.unclaimedHexTexture = createHiveSlabTexture(false, false);
    this.claimedHexTexture = createHiveSlabTexture(true, true);
    this.bag.textures.push(this.unclaimedHexTexture, this.claimedHexTexture);

    const slabGeo = new THREE.BoxGeometry(slabW, slabH, slabD);
    const frameTopGeo = new THREE.BoxGeometry(slabW + 1.4, 2.2, 1.4);
    const frameSideGeo = new THREE.BoxGeometry(1.5, slabH - 1.2, 1.4);
    const overhangGeo = new THREE.BoxGeometry(slabW + 2.8, 2.4, 4.8);
    const pillarGeo = new THREE.BoxGeometry(7.0, slabH + 0.8, slabD + 0.4);
    const backWallGeo = new THREE.BoxGeometry(225.0, slabH + 0.5, 2.0);
    const blueRoofGeo = new THREE.BoxGeometry(228.0, 2.8, 28.0);
    const padGeo = new THREE.CylinderGeometry(5.8, 6.0, 0.42, 28);
    const shaftGeo = new THREE.BoxGeometry(1.1, 4.2, 1.1);
    const tipGeo = new THREE.ConeGeometry(2.1, 2.8, 4);
    tipGeo.rotateX(Math.PI);
    this.bag.geometries.push(
      slabGeo,
      frameTopGeo,
      frameSideGeo,
      overhangGeo,
      pillarGeo,
      backWallGeo,
      blueRoofGeo,
      padGeo,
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

    // 7 chocolate-brown vertical dividers flanking & separating the 6 canonical slabs
    for (let i = 0; i <= 6; i++) {
      const px = -108.0 + i * 36.0;
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, slabH * 0.5, HIVE_ROW_Z + 0.2);
      pillar.castShadow = castShadow;
      pillar.receiveShadow = true;
      this.root.add(pillar);
    }

    HIVE_SLAB_X_COORDS.forEach((hx, idx) => {
      const frontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.unclaimedHexTexture,
        roughness: 0.48,
        metalness: 0.05,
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

      // Recessed dark border frame + stepped golden roof overhang lip on front face
      const frontZ = HIVE_ROW_Z - slabD * 0.5 - 0.55;
      const topBar = new THREE.Mesh(frameTopGeo, frameDarkMat);
      topBar.position.set(hx, slabH - 1.1, frontZ);
      const botBar = new THREE.Mesh(frameTopGeo, frameDarkMat);
      botBar.position.set(hx, 1.1, frontZ);
      const leftBar = new THREE.Mesh(frameSideGeo, frameDarkMat);
      leftBar.position.set(hx - slabW * 0.5 + 0.6, slabH * 0.5, frontZ);
      const rightBar = new THREE.Mesh(frameSideGeo, frameDarkMat);
      rightBar.position.set(hx + slabW * 0.5 - 0.6, slabH * 0.5, frontZ);
      const overhang = new THREE.Mesh(overhangGeo, topGoldMat);
      overhang.position.set(hx, slabH + 1.2, HIVE_ROW_Z - slabD * 0.5 - 1.2);
      overhang.castShadow = castShadow;
      this.root.add(topBar, botBar, leftBar, rightBar, overhang);

      // Glossy BSS circular claim pad with crisp golden ring & hive number
      const padTex = createRingPadTexture('#f59e0b', `H${idx + 1}`, '#ffffff');
      const padTopMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: padTex,
        roughness: 0.42,
        metalness: 0.04,
      });
      this.bag.textures.push(padTex);
      this.bag.materials.push(padTopMat);
      const pad = new THREE.Mesh(padGeo, [topGoldMat, padTopMat, topGoldMat]);
      pad.position.set(hx, 0.24, HIVE_PAD_Z);
      pad.receiveShadow = true;
      this.root.add(pad);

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
   * Canonical 1:1 Roblox stud Starter Zone buildings bound directly to `WORLD_REFERENCE`:
   * - Noob Shop (184, 0.6, -38) inside `star_hall_overhang` + Star Hall (184, 24, -38) on roof
   * - Honey Dispenser (142.8, 1.0, -12.4)
   * - Traveling Bear Platform (132, 10, 39) & Lava Obby / Demon Mask entrance (165, 2, 15)
   * - Blue HQ (390, 0, -234) + Bubble Wand + Bucko Bee + rising cyan bubbles
   * - Mother Bear's Striped Tent & Treat Shop (-160, 0, -145)
   * - Basic Egg Shop (-38.8, 0.6, -88.6) centered in the 66-stud Sunflower–Dandelion corridor
   * - King Beetle's Lair (316, -1, -192) green entrance walls & giant blue flower markers
   */
  private buildStarterZoneBuildings(castShadow: boolean): void {
    const lmPos = (
      id: string,
      fallback: readonly [number, number, number],
    ): readonly [number, number, number] => {
      const c = getLandmarkReference(id)?.coordinates_threejs;
      return c ? [c.x, c.y, c.z] : fallback;
    };

    // -----------------------------------------------------------------------
    // 1. NOOB SHOP (184, 0.6, -38) + ROOFTOP STAR HALL (184, 24, -38)
    //    Fits inside `star_hall_overhang` (X[156..212], Z[-62..-14], floorY=0.6, roofY=24)
    // -----------------------------------------------------------------------
    const [noobX, noobY, noobZ] = lmPos('noob_shop', [184.0, 0.6, -38.0]);
    const [starX, starY, starZ] = lmPos('star_hall', [184.0, 24.0, -38.0]);

    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f33, roughness: 0.78 });
    const doormatMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.85 });
    const signTex = createSignTexture('Noob Shop', '#3f4f33', '#f4f6f2', 320, 128, 60);
    const starSignTex = createSignTexture('Star Hall', '#1e293b', '#facc15', 320, 96, 54);
    this.bag.textures.push(signTex, starSignTex);
    const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex });
    const starSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: starSignTex });
    const starWallMat = new THREE.MeshStandardMaterial({ color: 0x383e4a, roughness: 0.52 });
    const starGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.3,
      roughness: 0.35,
    });
    this.bag.materials.push(oliveMat, doormatMat, signMat, starSignMat, starWallMat, starGoldMat);

    const fasciaGeo = new THREE.BoxGeometry(1.2, 4.2, 22.0);
    const doormatGeo = new THREE.BoxGeometry(5.5, 0.16, 10.0);
    const starTempleGeo = new THREE.BoxGeometry(22.0, 11.0, 24.0);
    const starCrestGeo = new THREE.OctahedronGeometry(3.8, 0);
    const starSignGeo = new THREE.BoxGeometry(1.0, 3.2, 14.0);
    this.bag.geometries.push(fasciaGeo, doormatGeo, starTempleGeo, starCrestGeo, starSignGeo);

    // West-facing Noob Shop entrance banner & doormat (leaves interior walkable!)
    const fascia = new THREE.Mesh(fasciaGeo, [
      oliveMat,
      signMat,
      oliveMat,
      oliveMat,
      oliveMat,
      oliveMat,
    ]);
    fascia.position.set(156.2, 16.0, noobZ);
    const doormat = new THREE.Mesh(doormatGeo, doormatMat);
    doormat.position.set(154.0, 0.68, noobZ);
    const noobBear = createBlockyBearMesh('noob', 1.65, castShadow, this.bag);
    noobBear.position.set(noobX + 6.0, noobY, noobZ);
    noobBear.rotation.y = -Math.PI * 0.5;
    this.root.add(fascia, doormat, noobBear);

    // Star Hall temple crowning the Y = +24 roof deck directly above Noob Shop
    const starHall = new THREE.Mesh(starTempleGeo, starWallMat);
    starHall.position.set(starX + 6.0, starY + 5.5, starZ);
    starHall.castShadow = castShadow;
    starHall.receiveShadow = true;
    const starCrest = new THREE.Mesh(starCrestGeo, starGoldMat);
    starCrest.position.set(starX - 6.0, starY + 13.8, starZ);
    const starSign = new THREE.Mesh(starSignGeo, [
      starWallMat,
      starSignMat,
      starWallMat,
      starWallMat,
      starWallMat,
      starWallMat,
    ]);
    starSign.position.set(starX - 5.2, starY + 7.2, starZ);
    this.root.add(starHall, starCrest, starSign);

    // -----------------------------------------------------------------------
    // 2. HONEY DISPENSER (142.8, 1.0, -12.4) & LAVA OBBY / TRAVELING BEAR PAD
    // -----------------------------------------------------------------------
    const [hdX, hdY, hdZ] = lmPos('honey_dispenser', [142.8, 1.0, -12.4]);
    const dispGroup = new THREE.Group();
    dispGroup.position.set(hdX, hdY - 1.0, hdZ);
    const dispBaseMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.65 });
    const dispJarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    const greenRingMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
    const whitePadMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    this.bag.materials.push(dispBaseMat, dispJarMat, greenRingMat, whitePadMat);

    const baseGeo = new THREE.BoxGeometry(5.2, 4.2, 5.2);
    const jarGeo = new THREE.CylinderGeometry(3.0, 3.0, 5.0, 16);
    const lidGeo = new THREE.CylinderGeometry(3.35, 3.35, 0.9, 16);
    const padRingGeo = new THREE.CylinderGeometry(4.0, 4.2, 0.28, 20);
    const padInnerGeo = new THREE.CylinderGeometry(3.1, 3.2, 0.35, 20);
    this.bag.geometries.push(baseGeo, jarGeo, lidGeo, padRingGeo, padInnerGeo);

    const dBase = new THREE.Mesh(baseGeo, dispBaseMat);
    dBase.position.y = 2.1;
    dBase.castShadow = castShadow;
    const dJar = new THREE.Mesh(jarGeo, dispJarMat);
    dJar.position.y = 6.7;
    const dLid = new THREE.Mesh(lidGeo, whitePadMat);
    dLid.position.y = 9.5;
    const dRing = new THREE.Mesh(padRingGeo, greenRingMat);
    dRing.position.set(-5.8, 0.14, 0);
    const dInner = new THREE.Mesh(padInnerGeo, whitePadMat);
    dInner.position.set(-5.8, 0.18, 0);
    dispGroup.add(dBase, dJar, dLid, dRing, dInner);
    this.root.add(dispGroup);

    // Legacy Traveling Bear Platform (132, 10, 39)
    const [tbX, tbY, tbZ] = lmPos('traveling_bear_pad', [132.0, 10.0, 39.0]);
    const tbPlatGeo = new THREE.BoxGeometry(16.0, tbY, 16.0);
    const tbSignTex = createSignTexture('Event Pad', '#7c2d12', '#fef08a', 256, 64, 34);
    this.bag.textures.push(tbSignTex);
    const tbMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
    const tbSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tbSignTex });
    this.bag.materials.push(tbMat, tbSignMat);
    const tbSignGeo = new THREE.BoxGeometry(9.0, 2.2, 0.4);
    this.bag.geometries.push(tbPlatGeo, tbSignGeo);
    const tbPlat = new THREE.Mesh(tbPlatGeo, tbMat);
    tbPlat.position.set(tbX, tbY * 0.5, tbZ);
    tbPlat.receiveShadow = true;
    const tbSign = new THREE.Mesh(tbSignGeo, [tbMat, tbMat, tbMat, tbMat, tbSignMat, tbMat]);
    tbSign.position.set(tbX, tbY + 3.2, tbZ - 7.5);
    tbSign.rotation.y = Math.PI;
    this.root.add(tbPlat, tbSign);

    // Lava Obby & Demon Mask entrance behind Honey Dispenser / Noob Shop (165, 2, 15)
    const [lavaX, lavaY, lavaZ] = lmPos('lava_obby_demon', [165.0, 2.0, 15.0]);
    const lavaRockMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 });
    const lavaGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.7,
    });
    this.bag.materials.push(lavaRockMat, lavaGlowMat);
    const lavaArchGeo = new THREE.BoxGeometry(10.0, 9.5, 4.0);
    const lavaCoreGeo = new THREE.BoxGeometry(6.2, 6.8, 4.4);
    this.bag.geometries.push(lavaArchGeo, lavaCoreGeo);
    const lavaArch = new THREE.Mesh(lavaArchGeo, lavaRockMat);
    lavaArch.position.set(lavaX, lavaY + 2.75, lavaZ);
    const lavaCore = new THREE.Mesh(lavaCoreGeo, lavaGlowMat);
    lavaCore.position.set(lavaX, lavaY + 1.4, lavaZ);
    this.root.add(lavaArch, lavaCore);

    // -----------------------------------------------------------------------
    // 3. BLUE HQ (390, 0, -234) + BUBBLE WAND + BUCKO BEE + RISING BUBBLES
    // -----------------------------------------------------------------------
    const [bhqX, bhqY, bhqZ] = lmPos('blue_hq', [390.0, 0.0, -234.0]);
    const hqGroup = new THREE.Group();
    hqGroup.position.set(bhqX, bhqY, bhqZ);
    hqGroup.rotation.y = -Math.PI * 0.5;

    const blueGlassMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.16,
      metalness: 0.12,
      transparent: true,
      opacity: 0.64,
    });
    const blueFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
    const hqSignTex = createSignTexture('Blue HQ', '#1d4ed8', '#ffffff', 220, 96, 52);
    this.bag.textures.push(hqSignTex);
    const hqSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hqSignTex });
    this.bag.materials.push(blueGlassMat, blueFrameMat, hqSignMat);

    const hqBodyGeo = new THREE.BoxGeometry(26.0, 15.0, 26.0);
    const hqRoofGeo = new THREE.ConeGeometry(20.0, 9.5, 4);
    hqRoofGeo.rotateY(Math.PI / 4);
    const hqSignGeo = new THREE.BoxGeometry(10.0, 3.4, 0.6);
    const wandStemGeo = new THREE.CylinderGeometry(0.65, 0.65, 13.0, 10);
    const wandRingGeo = new THREE.TorusGeometry(4.2, 0.65, 10, 20);
    this.bag.geometries.push(hqBodyGeo, hqRoofGeo, hqSignGeo, wandStemGeo, wandRingGeo);

    const hqBody = new THREE.Mesh(hqBodyGeo, blueGlassMat);
    hqBody.position.y = 7.5;
    hqBody.castShadow = castShadow;
    const hqRoof = new THREE.Mesh(hqRoofGeo, blueGlassMat);
    hqRoof.position.y = 19.8;
    const hqSign = new THREE.Mesh(hqSignGeo, [
      blueFrameMat,
      blueFrameMat,
      blueFrameMat,
      blueFrameMat,
      hqSignMat,
      blueFrameMat,
    ]);
    hqSign.position.set(0, 11.2, 13.3);

    const wandGroup = new THREE.Group();
    wandGroup.position.set(6.5, 19.0, 6.5);
    wandGroup.rotation.z = -0.3;
    const wandStem = new THREE.Mesh(wandStemGeo, blueFrameMat);
    wandStem.position.y = 6.0;
    const wandRing = new THREE.Mesh(wandRingGeo, blueFrameMat);
    wandRing.position.y = 15.2;
    wandGroup.add(wandStem, wandRing);

    const buckoRig = createCubeBeeMesh('bucko', 3.0, castShadow, this.bag);
    buckoRig.group.position.set(-4.5, 25.0, 7.5);
    this.animatedBees.push({
      rig: buckoRig,
      baseY: 25.0,
      phase: 1.4,
      bobAmp: 0.6,
      flapSpeed: 14,
    });
    hqGroup.add(hqBody, hqRoof, hqSign, wandGroup, buckoRig.group);
    this.root.add(hqGroup);

    // Rising cyan bubbles above Blue HQ (390, 22..44, -234)
    const bubbleGeo = new THREE.SphereGeometry(1.1, 10, 8);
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
      const bx = bhqX + ((i * 5.2) % 18) - 9;
      const bz = bhqZ + ((i * 4.1) % 14) - 7;
      mesh.position.set(bx, 22 + i * 2.6, bz);
      this.root.add(mesh);
      this.bubbles.push({
        mesh,
        baseX: bx,
        baseY: 20.0,
        baseZ: bz,
        phase: i * 1.15,
        speed: 0.85 + (i % 3) * 0.25,
      });
    }

    // -----------------------------------------------------------------------
    // 4. MOTHER BEAR'S RED-AND-WHITE STRIPED TENT & TREAT SHOP (-160, 0, -145)
    // -----------------------------------------------------------------------
    const [mbX, mbY, mbZ] = lmPos('mother_bear', [-160.0, 0.0, -145.0]);
    const stripeTex = createStripedAwningTexture('#e13426', '#f8fafc', 12);
    this.bag.textures.push(stripeTex);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stripeTex, roughness: 0.65 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.82 });
    this.bag.materials.push(stripeMat, woodMat);

    const tentGroup = new THREE.Group();
    tentGroup.position.set(mbX - 2.0, mbY, mbZ);
    const awningGeo = new THREE.BoxGeometry(19.0, 1.1, 15.0);
    const poleGeo = new THREE.BoxGeometry(0.65, 9.2, 0.65);
    const counterGeo = new THREE.BoxGeometry(11.0, 2.8, 2.8);
    this.bag.geometries.push(awningGeo, poleGeo, counterGeo);

    const awning = new THREE.Mesh(awningGeo, stripeMat);
    awning.position.set(0, 9.4, 0);
    awning.rotation.x = 0.16;
    awning.castShadow = castShadow;
    tentGroup.add(awning);

    for (const [px, pz] of [
      [-8.5, -6.2],
      [8.5, -6.2],
      [-8.5, 6.2],
      [8.5, 6.2],
    ]) {
      const pole = new THREE.Mesh(poleGeo, woodMat);
      pole.position.set(px, 4.6, pz);
      tentGroup.add(pole);
    }
    const treatCounter = new THREE.Mesh(counterGeo, woodMat);
    treatCounter.position.set(0, 1.4, -3.5);
    const motherBear = createBlockyBearMesh('mother', 1.65, castShadow, this.bag);
    motherBear.position.set(2.0, 0, 2.5);
    motherBear.rotation.y = Math.PI * 0.5;
    tentGroup.add(treatCounter, motherBear);
    this.root.add(tentGroup);

    // -----------------------------------------------------------------------
    // 5. BASIC EGG SHOP (-38.8, 0.6, -88.6) IN 66-STUD SUNFLOWER–DANDELION CORRIDOR
    // -----------------------------------------------------------------------
    const [eggX, eggY, eggZ] = lmPos('basic_egg_shop', [-38.8, 0.6, -88.6]);
    const eggGroup = new THREE.Group();
    eggGroup.position.set(eggX, eggY - 0.6, eggZ);
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0x8a6437, roughness: 0.78 });
    const kioskTrimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const eggMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.38 });
    const eggSignTex = createSignTexture('Basic Egg', '#5c3d1e', '#fef08a', 256, 80, 44);
    this.bag.textures.push(eggSignTex);
    const eggSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: eggSignTex });
    this.bag.materials.push(kioskMat, kioskTrimMat, eggMat, eggSignMat);

    const kioskGeo = new THREE.BoxGeometry(9.0, 6.2, 6.8);
    const kioskCapGeo = new THREE.BoxGeometry(9.8, 0.9, 7.6);
    const eggGeo = new THREE.SphereGeometry(2.6, 14, 12);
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
    kiosk.position.y = 3.1;
    kiosk.castShadow = castShadow;
    const kioskCap = new THREE.Mesh(kioskCapGeo, kioskTrimMat);
    kioskCap.position.y = 6.6;
    const bigEgg = new THREE.Mesh(eggGeo, eggMat);
    bigEgg.position.y = 9.8;
    eggGroup.add(kiosk, kioskCap, bigEgg);
    this.root.add(eggGroup);

    // -----------------------------------------------------------------------
    // 6. KING BEETLE'S LAIR (316, -1, -192) GREEN CAVE PORTAL FRAME BESIDE BLUE HQ
    // -----------------------------------------------------------------------
    const [kbX, kbY, kbZ] = lmPos('king_beetle_lair', [316.0, -1.0, -192.0]);
    const kbWallMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
    const kbCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
    });
    this.bag.materials.push(kbWallMat, kbCrystalMat);
    const kbPillarGeo = new THREE.BoxGeometry(3.2, 16.0, 3.2);
    const kbPedGeo = new THREE.CylinderGeometry(4.5, 5.2, 1.2, 14);
    const kbOrbGeo = new THREE.OctahedronGeometry(2.6, 0);
    this.bag.geometries.push(kbPillarGeo, kbPedGeo, kbOrbGeo);

    // Two green entry pillars flanking the open North mouth at Z = -204 (keeps passage wide open!)
    const kbLeft = new THREE.Mesh(kbPillarGeo, kbWallMat);
    kbLeft.position.set(276.0, 7.0, -204.0);
    const kbRight = new THREE.Mesh(kbPillarGeo, kbWallMat);
    kbRight.position.set(304.0, 7.0, -204.0);
    // King Beetle inner boss shrine marker at canonical (316, -1, -192)
    const kbPed = new THREE.Mesh(kbPedGeo, kbWallMat);
    kbPed.position.set(kbX, kbY + 0.6, kbZ);
    const kbOrb = new THREE.Mesh(kbOrbGeo, kbCrystalMat);
    kbOrb.position.set(kbX, kbY + 4.4, kbZ);
    this.root.add(kbLeft, kbRight, kbPed, kbOrb);
  }

  private buildStarterPlazaLandmarks(castShadow: boolean): void {
    const lmPos = (
      id: string,
      fallback: readonly [number, number, number],
    ): readonly [number, number, number] => {
      const c = getLandmarkReference(id)?.coordinates_threejs;
      return c ? [c.x, c.y, c.z] : fallback;
    };

    const whitePadMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xf2cf2d, roughness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d1e, roughness: 0.82 });
    const clockMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.42 });
    const caveMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.92 });
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });
    const shroomCapMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const shroomStalkMat = new THREE.MeshStandardMaterial({ color: 0xe7d6b5, roughness: 0.8 });
    this.bag.materials.push(
      whitePadMat,
      goldRimMat,
      woodMat,
      clockMat,
      caveMat,
      vineMat,
      shroomCapMat,
      shroomStalkMat,
    );

    const padRingGeo = new THREE.CylinderGeometry(5.2, 5.5, 0.35, 24);
    const padDiscGeo = new THREE.CylinderGeometry(4.2, 4.3, 0.42, 24);
    this.bag.geometries.push(padRingGeo, padDiscGeo);

    // 1. Black Bear NPC on canonical circular pad (-160.1, 1.0, -32.3)
    const [bbX, bbY, bbZ] = lmPos('black_bear', [-160.1, 1.0, -32.3]);
    const bearPadRing = new THREE.Mesh(padRingGeo, goldRimMat);
    bearPadRing.position.set(bbX, 0.18, bbZ);
    const bearPadDisc = new THREE.Mesh(padDiscGeo, whitePadMat);
    bearPadDisc.position.set(bbX, 0.22, bbZ);
    this.root.add(bearPadRing, bearPadDisc);

    this.blackBearBaseY = bbY;
    this.blackBearGroup = createBlockyBearMesh('black', 1.7, castShadow, this.bag);
    this.blackBearGroup.position.set(bbX, bbY, bbZ);
    this.blackBearGroup.rotation.y = Math.PI * 0.45;
    this.root.add(this.blackBearGroup);

    // 2. Global Top Honeymakers wooden leaderboard East of Hive Row (+122.0, 0, -22.0)
    const lbTex = createLeaderboardTexture();
    this.bag.textures.push(lbTex);
    const lbFaceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lbTex, roughness: 0.65 });
    this.bag.materials.push(lbFaceMat);

    const lbGroup = new THREE.Group();
    lbGroup.position.set(122.0, 0, -22.0);
    lbGroup.rotation.y = -Math.PI * 0.25;
    const lbBoardGeo = new THREE.BoxGeometry(10.5, 11.8, 1.0);
    this.bag.geometries.push(lbBoardGeo);
    const lbBoard = new THREE.Mesh(lbBoardGeo, [
      woodMat,
      woodMat,
      woodMat,
      woodMat,
      lbFaceMat,
      woodMat,
    ]);
    lbBoard.position.set(0, 6.2, 0);
    lbBoard.castShadow = castShadow;
    lbGroup.add(lbBoard);
    this.root.add(lbGroup);

    // 3. Red Cannon & Slingshot are rendered at canonical 1:1 stud coordinates via CANNON_DEFS in worldLandmarksUpper.ts.

    // 4. Ticket Shop Tent at canonical (-175.0, 0, +5.0) beside Red Cannon & Black Bear
    const [ttX, ttY, ttZ] = lmPos('ticket_tent', [-175.0, 0.0, 5.0]);
    const tentGroup = new THREE.Group();
    tentGroup.position.set(ttX, ttY, ttZ);
    tentGroup.rotation.y = Math.PI * 0.5;
    const ticketStripeTex = createStripedAwningTexture('#d97706', '#fef3c7', 8);
    this.bag.textures.push(ticketStripeTex);
    const ticketRoofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ticketStripeTex });
    const tentSignTex = createSignTexture('Tickets', '#d97706', '#ffffff', 220, 80, 48);
    this.bag.textures.push(tentSignTex);
    const tentSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tentSignTex });
    this.bag.materials.push(ticketRoofMat, tentSignMat);

    const tentPoleGeo = new THREE.BoxGeometry(0.75, 8.8, 0.75);
    const tentRoofGeo = new THREE.ConeGeometry(13.0, 6.2, 4);
    tentRoofGeo.rotateY(Math.PI / 4);
    const tentSignGeo = new THREE.BoxGeometry(9.6, 2.4, 0.55);
    this.bag.geometries.push(tentPoleGeo, tentRoofGeo, tentSignGeo);

    for (const [px, pz] of [
      [-7.8, -7.2],
      [7.8, -7.2],
      [-7.8, 7.2],
      [7.8, 7.2],
    ]) {
      const pole = new THREE.Mesh(tentPoleGeo, whitePadMat);
      pole.position.set(px, 4.4, pz);
      tentGroup.add(pole);
    }
    const tRoof = new THREE.Mesh(tentRoofGeo, ticketRoofMat);
    tRoof.position.y = 11.4;
    tRoof.castShadow = castShadow;
    const tSign = new THREE.Mesh(tentSignGeo, [
      goldRimMat,
      goldRimMat,
      goldRimMat,
      goldRimMat,
      tentSignMat,
      goldRimMat,
    ]);
    tSign.position.set(0, 7.4, 8.0);
    tentGroup.add(tRoof, tSign);
    this.root.add(tentGroup);

    // 5. Elevated Clover Ridge East: Brown Bear (380, 42, -96), Wealth Clock (335, 36, -120), Commando Hideout (355, 16, -180)
    const [brX, brY, brZ] = lmPos('brown_bear', [380.0, 42.0, -96.0]);
    const brownBear = createBlockyBearMesh('brown', 1.65, castShadow, this.bag);
    brownBear.position.set(brX, brY, brZ);
    brownBear.rotation.y = -Math.PI * 0.45;
    this.root.add(brownBear);

    const [wcX, wcY, wcZ] = lmPos('wealth_clock', [335.0, 36.0, -120.0]);
    const clockTowerGeo = new THREE.BoxGeometry(6.4, 15.0, 6.4);
    const clockFaceGeo = new THREE.CylinderGeometry(2.6, 2.6, 0.7, 16);
    clockFaceGeo.rotateZ(Math.PI / 2);
    this.bag.geometries.push(clockTowerGeo, clockFaceGeo);
    const clockTower = new THREE.Mesh(clockTowerGeo, clockMat);
    clockTower.position.set(wcX, wcY + 1.5, wcZ);
    clockTower.castShadow = castShadow;
    const clockFace = new THREE.Mesh(clockFaceGeo, whitePadMat);
    clockFace.position.set(wcX - 3.3, wcY + 5.6, wcZ);
    this.root.add(clockTower, clockFace);

    const [chX, chY, chZ] = lmPos('commando_hideout', [355.0, 16.0, -180.0]);
    const commandoGeo = new THREE.BoxGeometry(11.5, 10.0, 9.0);
    const vineGeo = new THREE.BoxGeometry(1.1, 8.5, 0.5);
    this.bag.geometries.push(commandoGeo, vineGeo);
    const commandoCave = new THREE.Mesh(commandoGeo, caveMat);
    commandoCave.position.set(chX, chY + 5.0, chZ);
    this.root.add(commandoCave);
    for (let v = -2; v <= 2; v++) {
      const vine = new THREE.Mesh(vineGeo, vineMat);
      vine.position.set(chX + v * 1.9, chY + 5.0, chZ - 4.7);
      this.root.add(vine);
    }

    // 6. Stick Bug Giant Mushroom (100, 26, -210) in Starter Zone near Mushroom / Blue Flower / Clover
    const [sbX, sbY, sbZ] = lmPos('stick_bug_shroom', [100.0, 26.0, -210.0]);
    const sbStalkGeo = new THREE.CylinderGeometry(3.2, 4.2, sbY - 2.0, 12);
    const sbCapGeo = new THREE.CylinderGeometry(10.5, 12.2, 4.2, 14);
    const sbBodyGeo = new THREE.BoxGeometry(1.4, 5.2, 1.4);
    this.bag.geometries.push(sbStalkGeo, sbCapGeo, sbBodyGeo);
    const sbStalk = new THREE.Mesh(sbStalkGeo, shroomStalkMat);
    sbStalk.position.set(sbX, (sbY - 2.0) * 0.5, sbZ);
    sbStalk.castShadow = castShadow;
    const sbCap = new THREE.Mesh(sbCapGeo, shroomCapMat);
    sbCap.position.set(sbX, sbY - 0.8, sbZ);
    sbCap.castShadow = castShadow;
    const stickBug = new THREE.Mesh(sbBodyGeo, woodMat);
    stickBug.position.set(sbX, sbY + 3.8, sbZ);
    this.root.add(sbStalk, sbCap, stickBug);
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
      this.blackBearGroup.position.y = this.blackBearBaseY + Math.sin(elapsed * 2.1) * 0.12;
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
    const floorRefY =
      this.activeSubPlace !== null
        ? playerY
        : Math.max(playerY, sampleFloorHeightAt(targetX, playerY, targetZ));
    const targetY = floorRefY + 5.2 + Math.sin(elapsed * 4.0) * 0.5;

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

    if (this.activeSubPlace === null) {
      this.flowerFieldSystem.step(dt);
      this.flowerFieldRenderer.syncDirty();
    }
  }

  /**
   * Switches cleanly between the main mountain overworld (`null`) and an isolated Stage 5
   * sub-place stub room (`hive_hub_sub`, `retro_swarm_sub`, `gummy_lair_sub`).
   */
  public setActiveSubPlace(subPlaceId: SubPlaceId | null, scene: THREE.Scene): void {
    this.activeSubPlace = subPlaceId;
    const inOverworld = subPlaceId === null;
    this.root.visible = inOverworld;
    this.flowerFieldRenderer.setVisible(inOverworld);

    for (const [id, room] of this.subPlaceGroups.entries()) {
      room.visible = id === subPlaceId;
    }

    if (subPlaceId === null) {
      scene.background = new THREE.Color(0x7acbff);
      scene.fog = new THREE.Fog(0xa8dff8, 700, 1900);
    } else {
      const def = getSubPlaceDef(subPlaceId);
      scene.background = new THREE.Color(def.skyColor);
      scene.fog = new THREE.Fog(def.skyColor, 90, 260);
    }
  }

  public getActiveSubPlace(): SubPlaceId | null {
    return this.activeSubPlace;
  }

  public setSkyDomeVisible(visible: boolean): void {
    this.skyMesh.visible = visible;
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
    scene.remove(this.lightingRoot);
    for (const room of this.subPlaceGroups.values()) {
      scene.remove(room);
    }
    this.subPlaceGroups.clear();
    this.bag.geometries.forEach((g) => g.dispose());
    this.bag.materials.forEach((m) => m.dispose());
    this.bag.textures.forEach((t) => t.dispose());
  }
}
