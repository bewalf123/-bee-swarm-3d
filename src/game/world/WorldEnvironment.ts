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
  WORLD_RAMPS,
  WORLD_TERRAIN_SIZE,
  WORLD_TIERS,
  sampleFoothillHeight,
  sampleGroundHeight,
} from './worldTerrain';
import {
  AnimatedBeeEntry,
  ProgressionGateVisualEntry,
  buildAllUpperZonesAndGates,
} from './worldLandmarksUpper';
import { OVERWORLD_FIELD_CATALOG } from '../../data/fieldCatalog';
import { canAccessProgressionGate } from './progressionGateAccess';
import {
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
  private readonly gateVisuals: ProgressionGateVisualEntry[] = [];
  private readonly companionBee: CubeBeeRig;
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
    initialBeeCount: number = 0,
  ) {
    const castShadow = !isSoftwareGl;
    this.claimedHiveIndex = initialClaimedHiveIndex;

    // 1. Bright azure daytime Roblox BSS sky & horizon-matched fog (wide enough to see Mountain Top cleanly)
    scene.background = new THREE.Color(0x7acbff);
    scene.fog = new THREE.Fog(0xa8dff8, 160, 385);

    const skyTex = createSkyGradientTexture();
    this.bag.textures.push(skyTex);
    const skyGeo = new THREE.SphereGeometry(430, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.bag.geometries.push(skyGeo);
    this.bag.materials.push(skyMat);
    this.root.add(new THREE.Mesh(skyGeo, skyMat));

    // 2. Crisp daytime sunlight + cool sky/green ground hemisphere bounce
    const hemiLight = new THREE.HemisphereLight(0xa8e0ff, 0x4ca638, 0.78);
    hemiLight.position.set(0, 120, 0);
    this.root.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5d6, 1.32);
    sunLight.position.set(62, 115, 68);
    sunLight.castShadow = castShadow;
    if (castShadow) {
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 290;
      const d = 110;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.025;
    }
    this.root.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xffe7a8, 0.28);
    fillLight.position.set(-70, 48, -55);
    this.root.add(fillLight);

    // 3. Flat vibrant lime-green square-tiled overworld meadow & outer perimeter cliffs
    const grassTex = createBssGrassTexture(maxAnisotropy);
    this.bag.textures.push(grassTex);
    this.buildMeadowAndPerimeter(grassTex);

    // 4. Calibrated asymmetric zone plateaus & multi-axis walkable ramps
    this.buildMountainTiers(grassTex, castShadow);
    this.buildWalkableRamps(castShadow);

    // 5. Dark-grey rectangular stepping stones across the Starter Meadow
    this.buildSteppingStones();

    // 6. Calibrated Six-Hive Row (Z = +11.3, claim pads Z = +6.8)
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
      gateVisuals: this.gateVisuals,
      castShadow,
    });

    // 10. Stylized blocky clouds gliding across the bright azure sky
    this.buildSkyClouds();
    this.root.add(this.cloudGroup);

    // 11. Starter Companion Basic Bee hovering warmly off the player's right shoulder
    this.companionBee = createCubeBeeMesh('basic', 0.56, castShadow, this.bag);
    this.companionBee.group.position.set(1.85, 2.25, -0.4);
    this.root.add(this.companionBee.group);

    this.setClaimedHive(initialClaimedHiveIndex);
    this.syncProgressionGateVisuals(initialBeeCount);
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

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = sampleFoothillHeight(x, z);
      pos.setY(i, y);

      if (y < -2.0) {
        // Deep North void chasm under 30-Bee Bridge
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
    terrain.position.set(22, 0, -40);
    // Re-evaluate vertex heights with world-space offset so coordinates match sampleFoothillHeight
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + 22;
      const wz = pos.getZ(i) - 40;
      const y = sampleFoothillHeight(wx, wz);
      pos.setY(i, y);
      if (y < -2.0) tmpColor.setHex(0x090b0f);
      else if (y > 0.2) tmpColor.setHex(y > 6 ? 0x9c9271 : 0xb5aa85);
      else tmpColor.setHex(0xffffff);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    pos.needsUpdate = true;
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();

    terrain.receiveShadow = true;
    this.root.add(terrain);
  }

  private buildMountainTiers(
    grassTex: THREE.CanvasTexture,
    castShadow: boolean,
  ): void {
    const capThickness = 0.42;

    for (const tier of WORLD_TIERS) {
      const width = tier.maxX - tier.minX;
      const depth = tier.maxZ - tier.minZ;
      const centerX = (tier.minX + tier.maxX) * 0.5;
      const centerZ = (tier.minZ + tier.maxZ) * 0.5;

      // 30-Bee narrow stone bridge spans across the void chasm without a solid column underneath!
      if (tier.id === 'tier_30_bridge') {
        const bridgeGeo = new THREE.BoxGeometry(width, 1.1, depth);
        const bridgeMat = new THREE.MeshStandardMaterial({
          color: tier.grassColor,
          roughness: 0.72,
        });
        const railGeo = new THREE.BoxGeometry(0.45, 0.75, depth);
        const railMat = new THREE.MeshStandardMaterial({
          color: tier.cliffColor,
          roughness: 0.78,
        });
        this.bag.geometries.push(bridgeGeo, railGeo);
        this.bag.materials.push(bridgeMat, railMat);

        const bridge = new THREE.Mesh(bridgeGeo, bridgeMat);
        bridge.position.set(centerX, tier.elevation - 0.55, centerZ);
        bridge.receiveShadow = true;
        this.root.add(bridge);

        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(railGeo, railMat);
          rail.position.set(
            centerX + side * (width * 0.5 - 0.25),
            tier.elevation + 0.36,
            centerZ,
          );
          this.root.add(rail);
        }
        continue;
      }

      const bodyHeight = Math.max(0.55, tier.elevation - capThickness);
      const cliffGeo = new THREE.BoxGeometry(width, bodyHeight, depth);
      const cliffMat = new THREE.MeshStandardMaterial({
        color: tier.cliffColor,
        roughness: 0.92,
        metalness: 0.0,
        flatShading: true,
      });
      this.bag.geometries.push(cliffGeo);
      this.bag.materials.push(cliffMat);

      const cliff = new THREE.Mesh(cliffGeo, cliffMat);
      cliff.position.set(centerX, bodyHeight * 0.5, centerZ);
      cliff.castShadow = castShadow;
      cliff.receiveShadow = true;
      this.root.add(cliff);

      const capGeo = new THREE.BoxGeometry(width + 0.16, capThickness, depth + 0.16);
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
      this.bag.geometries.push(capGeo);
      this.bag.materials.push(capMat);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(centerX, tier.elevation - capThickness * 0.5, centerZ);
      cap.castShadow = castShadow;
      cap.receiveShadow = true;
      this.root.add(cap);

      if (tier.trimColor) {
        const trimGeo = new THREE.BoxGeometry(width + 0.3, 0.78, 1.35);
        const trimMat = new THREE.MeshStandardMaterial({
          color: tier.trimColor,
          roughness: 0.72,
          metalness: 0.04,
        });
        this.bag.geometries.push(trimGeo);
        this.bag.materials.push(trimMat);
        const trim = new THREE.Mesh(trimGeo, trimMat);
        trim.position.set(centerX, tier.elevation - 0.36, tier.maxZ - 0.5);
        trim.castShadow = castShadow;
        trim.receiveShadow = true;
        this.root.add(trim);
      }
    }

    // Seamless warm-tan central cliff wall beneath the 15->25 Leg 2 ramp (so zero dark gap shows beneath the slope)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xaba07e, roughness: 0.92 });
    const wallDarkMat = new THREE.MeshStandardMaterial({ color: 0x998f70, roughness: 0.94 });
    const rimBlueMat = new THREE.MeshStandardMaterial({ color: 0x7ab4df, roughness: 0.85 });
    this.bag.materials.push(wallMat, wallDarkMat, rimBlueMat);

    const centralSkirtGeo = new THREE.BoxGeometry(24.0, 9.6, 5.1);
    this.bag.geometries.push(centralSkirtGeo);
    const centralSkirt = new THREE.Mesh(centralSkirtGeo, wallMat);
    centralSkirt.position.set(19.0, 9.2, -61.6);
    centralSkirt.receiveShadow = true;
    this.root.add(centralSkirt);

    // Subtle low stepped outer boundary walls framing the East/West perimeter (matching BSS top-down border)
    const cliffBlocks: [number, number, number, number, number, number, boolean][] = [
      [-70, 8.5, -52, 8, 17, 78, false],
      [111, 9.0, -76, 8, 18, 34, false],
      [89, 5.5, -31, 8, 11, 28, false],
      // Iconic pale sky-blue outer boundary wall segments on West & South-West rim
      [-78, 4.5, -18, 4.5, 9, 128, true],
      [-5.0, 3.0, 38.0, 24.0, 6.0, 38.0, true],
    ];
    for (let i = 0; i < cliffBlocks.length; i++) {
      const [bx, by, bz, bw, bh, bd, isBlueRim] = cliffBlocks[i];
      const bGeo = new THREE.BoxGeometry(bw, bh, bd);
      this.bag.geometries.push(bGeo);
      const mat = isBlueRim ? rimBlueMat : i % 2 === 0 ? wallMat : wallDarkMat;
      const mesh = new THREE.Mesh(bGeo, mat);
      mesh.position.set(bx, by, bz);
      mesh.receiveShadow = true;
      this.root.add(mesh);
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
   * Calibrated Six-Hive Row along Z = +11.3 facing North (-Z),
   * complete with the iconic sky-blue hive-roof overhang visible in the 4K panorama foreground.
   */
  private buildSixHiveRow(castShadow: boolean): void {
    const slabW = 4.9;
    const slabH = 11.2;
    const slabD = 2.4;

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
    const pillarGeo = new THREE.BoxGeometry(1.0, slabH + 0.12, slabD - 0.1);
    const backWallGeo = new THREE.BoxGeometry(36.8, slabH + 0.1, 0.85);
    const blueRoofGeo = new THREE.BoxGeometry(37.4, 0.65, 8.6);
    const ringGeo = new THREE.CylinderGeometry(1.9, 1.98, 0.14, 22);
    const discGeo = new THREE.CylinderGeometry(1.48, 1.52, 0.17, 22);
    const shaftGeo = new THREE.BoxGeometry(0.28, 1.05, 0.28);
    const tipGeo = new THREE.ConeGeometry(0.54, 0.72, 4);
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
    backWall.position.set(-0.1, slabH * 0.5, HIVE_ROW_Z + slabD * 0.5 + 0.22);
    backWall.castShadow = castShadow;
    backWall.receiveShadow = true;
    this.root.add(backWall);

    // Sky-blue Hive Row back canopy deck (seen right in the foreground of bss-hive-roof-4k-panorama.png!)
    const blueRoof = new THREE.Mesh(blueRoofGeo, hiveRoofBlueMat);
    blueRoof.position.set(-0.1, slabH + 0.32, HIVE_ROW_Z + 4.4);
    blueRoof.receiveShadow = true;
    this.root.add(blueRoof);

    // 7 dark-brown vertical dividers flanking & separating the 6 calibrated slabs
    for (let i = 0; i <= 6; i++) {
      const px = -17.7 + i * 5.9;
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, slabH * 0.5, HIVE_ROW_Z + 0.08);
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
      ring.position.set(hx, 0.07, HIVE_PAD_Z);
      ring.receiveShadow = true;
      const disc = new THREE.Mesh(discGeo, padCenterMat);
      disc.position.set(hx, 0.085, HIVE_PAD_Z);
      disc.receiveShadow = true;
      this.root.add(ring, disc);

      const arrowGroup = new THREE.Group();
      arrowGroup.position.set(hx, 2.3, HIVE_PAD_Z);
      const shaft = new THREE.Mesh(shaftGeo, arrowMat);
      shaft.position.y = 0.5;
      const tip = new THREE.Mesh(tipGeo, arrowMat);
      tip.position.y = -0.22;
      arrowGroup.add(shaft, tip);
      this.unclaimedArrows.push(arrowGroup);
      this.unclaimedArrowGroup.add(arrowGroup);

      if (idx === 5) {
        const statue = createBlockyBearMesh('noob', 0.42, castShadow, this.bag);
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
    whiteMat: THREE.Material,
    castShadow: boolean,
  ): void {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const pickets = Math.max(2, Math.round(length / 0.85));

    const picketGeo = new THREE.BoxGeometry(0.14, 1.35, 0.3);
    const railGeo = new THREE.BoxGeometry(0.12, 0.16, length);
    this.bag.geometries.push(picketGeo, railGeo);

    const group = new THREE.Group();
    group.position.set((x1 + x2) * 0.5, yBase, (z1 + z2) * 0.5);
    group.rotation.y = angle;

    for (let i = 0; i <= pickets; i++) {
      const t = i / pickets - 0.5;
      const picket = new THREE.Mesh(picketGeo, whiteMat);
      picket.position.set(0, 0.68, t * length);
      picket.castShadow = castShadow;
      group.add(picket);
    }

    for (const ry of [0.38, 0.94]) {
      const rail = new THREE.Mesh(railGeo, whiteMat);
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

    const stemGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.6, 8);
    const globeGeo = new THREE.SphereGeometry(1.15, 14, 10);
    const sunDiscGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.32, 12);
    sunDiscGeo.rotateX(Math.PI / 2);
    const sunCoreGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.4, 12);
    sunCoreGeo.rotateX(Math.PI / 2);
    const mushCapGeo = new THREE.CylinderGeometry(1.9, 2.2, 0.95, 12);
    const mushSpotGeo = new THREE.BoxGeometry(0.52, 0.26, 0.52);
    const mushStalkGeo = new THREE.CylinderGeometry(0.55, 0.68, 2.5, 10);
    const leafGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.22, 10);
    const bambooGeo = new THREE.CylinderGeometry(0.32, 0.36, 7.2, 8);
    const pineBodyGeo = new THREE.ConeGeometry(2.6, 8.2, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.55, 0.72, 4.0, 8);
    const berryGeo = new THREE.ConeGeometry(1.1, 1.9, 8);
    berryGeo.rotateX(Math.PI);
    const pineappleGeo = new THREE.CylinderGeometry(1.45, 1.55, 3.2, 10);
    const cactusGeo = new THREE.BoxGeometry(0.95, 3.8, 0.95);
    const pumpkinGeo = new THREE.BoxGeometry(2.2, 1.8, 2.2);
    const chiliGeo = new THREE.ConeGeometry(0.95, 5.2, 8);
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
        // Live instanced flower tiles populate this field (full top at elevation + 0.30,
        // depleted top at elevation + 0.06); place a recessed soil bed (top at elevation + 0.04)
        // matching the plot's exact shape so depleted tiles stay visible with zero z-fighting.
        if (plot.shape === 'circle') {
          const r = plot.radius ?? w * 0.5;
          const bedGeo = new THREE.CylinderGeometry(r, r, 0.04, 28);
          const barkRingGeo = new THREE.TorusGeometry(r + 1.8, 2.2, 8, 20);
          barkRingGeo.rotateX(Math.PI / 2);
          this.bag.geometries.push(bedGeo, barkRingGeo);
          const bed = new THREE.Mesh(bedGeo, liveFieldSoilMat);
          bed.name = `${plot.id}_soil_bed`;
          bed.position.set(cx, plot.elevation + 0.02, cz);
          bed.receiveShadow = true;
          const barkRing = new THREE.Mesh(barkRingGeo, brownMat);
          barkRing.name = `${plot.id}_bark_ring`;
          barkRing.position.set(cx, plot.elevation + 1.1, cz);
          barkRing.scale.set(1, 0.85, 1);
          this.root.add(bed, barkRing);
          continue;
        }

        const bedGeo = new THREE.BoxGeometry(w, 0.04, d);
        this.bag.geometries.push(bedGeo);
        const bedMat = plot.theme === 'ant' ? antGreenMat : liveFieldSoilMat;
        const bed = new THREE.Mesh(bedGeo, bedMat);
        bed.name = `${plot.id}_soil_bed`;
        bed.position.set(cx, plot.elevation + 0.02, cz);
        bed.receiveShadow = true;
        this.root.add(bed);
        if (plot.theme === 'ant') continue;
      } else if (plot.theme === 'ant') {
        const bedGeo = new THREE.BoxGeometry(w, 0.16, d);
        this.bag.geometries.push(bedGeo);
        const bed = new THREE.Mesh(bedGeo, antGreenMat);
        bed.name = `${plot.id}_soil_bed`;
        bed.position.set(cx, plot.elevation + 0.08, cz);
        bed.receiveShadow = true;
        this.root.add(bed);
        continue;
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

        if (plot.shape === 'circle') {
          const r = plot.radius ?? w * 0.5;
          const bedGeo = new THREE.CylinderGeometry(r, r, 0.2, 24);
          const barkRingGeo = new THREE.TorusGeometry(r + 1.8, 2.2, 8, 20);
          barkRingGeo.rotateX(Math.PI / 2);
          this.bag.geometries.push(bedGeo, barkRingGeo);
          const bed = new THREE.Mesh(bedGeo, bedMat);
          bed.name = `${plot.id}_soil_bed`;
          bed.position.set(cx, plot.elevation + 0.1, cz);
          bed.receiveShadow = true;
          const barkRing = new THREE.Mesh(barkRingGeo, brownMat);
          barkRing.name = `${plot.id}_bark_ring`;
          barkRing.position.set(cx, plot.elevation + 1.1, cz);
          barkRing.scale.set(1, 0.85, 1);
          this.root.add(bed, barkRing);
          continue;
        }

        const bedGeo = new THREE.BoxGeometry(w, 0.16, d);
        this.bag.geometries.push(bedGeo);
        const bed = new THREE.Mesh(bedGeo, bedMat);
        bed.name = `${plot.id}_soil_bed`;
        bed.position.set(cx, plot.elevation + 0.08, cz);
        bed.receiveShadow = true;
        this.root.add(bed);
      }

      // Iconic oversized blocky field landmarks matching the 4K panorama & top-down map
      if (plot.theme === 'dandelion') {
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 6.5, plot.maxZ, plot.elevation, whiteMat, castShadow);
        this.buildWhitePicketFenceRun(plot.maxX - 6.5, plot.maxZ, plot.maxX, plot.maxZ, plot.elevation, whiteMat, castShadow);
        for (const [dx, dz, sc] of [
          [18.5, -6.4, 1.15],
          [20.2, -13.2, 1.0],
          [1.6, -15.4, 0.85],
          [12.5, -15.8, 0.9],
        ]) {
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(1, sc, 1);
          stem.position.set(dx, 2.3 * sc, dz);
          const globe = new THREE.Mesh(globeGeo, whiteMat);
          globe.scale.setScalar(sc);
          globe.position.set(dx, 4.7 * sc, dz);
          this.root.add(stem, globe);
        }
      } else if (plot.theme === 'sunflower') {
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 5.0, plot.maxZ, plot.elevation, whiteMat, castShadow);
        for (const [sx, sz, sc] of [
          [-24.8, -9.2, 1.1],
          [-24.4, -27.2, 1.05],
          [-14.2, -14.8, 0.95],
          [-14.4, -24.5, 0.9],
        ]) {
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(1.1, sc * 0.9, 1.1);
          stem.position.set(sx, 2.0 * sc, sz);
          const headGroup = new THREE.Group();
          headGroup.position.set(sx, 4.2 * sc, sz);
          headGroup.rotation.y = Math.PI * 0.25;
          headGroup.scale.setScalar(sc);
          headGroup.add(
            new THREE.Mesh(sunDiscGeo, yellowMat),
            new THREE.Mesh(sunCoreGeo, brownMat),
          );
          this.root.add(stem, headGroup);
        }
      } else if (plot.theme === 'mushroom') {
        for (const [mx, mz, sc] of [
          [-5.2, -26.8, 1.35],
          [6.8, -32.2, 1.05],
          [1.2, -24.4, 0.85],
        ]) {
          const mGroup = new THREE.Group();
          mGroup.position.set(mx, plot.elevation, mz);
          mGroup.scale.setScalar(sc);
          const stalk = new THREE.Mesh(mushStalkGeo, creamMat);
          stalk.position.y = 1.25;
          const cap = new THREE.Mesh(mushCapGeo, redMat);
          cap.position.y = 2.75;
          mGroup.add(stalk, cap);
          for (const [ox, oz] of [
            [1.0, 0.7],
            [-1.1, 0.6],
            [0.2, -1.2],
            [-0.6, -0.8],
          ]) {
            const spot = new THREE.Mesh(mushSpotGeo, whiteMat);
            spot.position.set(ox, 3.22, oz);
            mGroup.add(spot);
          }
          this.root.add(mGroup);
        }
      } else if (plot.theme === 'blue_flower') {
        for (const [bx, bz, sc] of [
          [29.0, -35.8, 0.95],
          [42.0, -35.5, 1.05],
          [52.4, -29.0, 0.9],
        ]) {
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(0.95, sc * 0.78, 0.95);
          stem.position.set(bx, 1.8 * sc, bz);
          const head = new THREE.Group();
          head.position.set(bx, 3.6 * sc, bz);
          head.rotation.y = -0.25;
          head.scale.setScalar(sc * 0.92);
          head.add(
            new THREE.Mesh(sunDiscGeo, blueMat),
            new THREE.Mesh(sunCoreGeo, yellowMat),
          );
          this.root.add(stem, head);
        }
      } else if (plot.theme === 'clover') {
        for (const [lx, lz, sc] of [
          [47.5, -22.2, 1.35],
          [35.8, -9.2, 1.05],
        ]) {
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.scale.set(0.9, sc * 0.78, 0.9);
          stem.position.set(lx, plot.elevation + 1.8 * sc, lz);
          const crown = new THREE.Group();
          crown.position.set(lx, plot.elevation + 3.6 * sc, lz);
          crown.scale.setScalar(sc);
          for (const [ox, oz] of [
            [0.58, 0],
            [-0.58, 0],
            [0, 0.58],
            [0, -0.58],
          ]) {
            const leaf = new THREE.Mesh(leafGeo, cloverMat);
            leaf.position.set(ox, 0, oz);
            crown.add(leaf);
          }
          this.root.add(stem, crown);
        }
      } else if (plot.theme === 'spider') {
        // White picket fence + iconic white Spiderweb frame mounted on cliff behind Spider Field
        this.buildWhitePicketFenceRun(plot.minX, plot.maxZ, plot.minX + 5.5, plot.maxZ, plot.elevation, whiteMat, castShadow);
        const webGroup = new THREE.Group();
        webGroup.position.set(2.5, plot.elevation + 3.8, -58.8);
        const spokeGeo = new THREE.BoxGeometry(0.18, 5.2, 0.14);
        const ringWebGeo = new THREE.TorusGeometry(1.8, 0.11, 6, 8);
        this.bag.geometries.push(spokeGeo, ringWebGeo);
        for (let s = 0; s < 4; s++) {
          const sp = new THREE.Mesh(spokeGeo, whiteMat);
          sp.rotation.z = (s * Math.PI) / 4;
          webGroup.add(sp);
        }
        webGroup.add(new THREE.Mesh(ringWebGeo, whiteMat));
        this.root.add(webGroup);
      } else if (plot.theme === 'strawberry') {
        for (const [bx, bz] of [
          [-17.2, -55.2],
          [-8.6, -54.0],
        ]) {
          const berry = new THREE.Mesh(berryGeo, redMat);
          berry.position.set(bx, plot.elevation + 1.05, bz);
          this.root.add(berry);
        }
      } else if (plot.theme === 'bamboo') {
        // Tall bamboo stalks lining North edge of Bamboo Field (visible in 4K panorama!)
        for (let b = 0; b < 7; b++) {
          const stalk = new THREE.Mesh(bambooGeo, bambooMat);
          stalk.position.set(26.8 + b * 3.8, plot.elevation + 3.6, -58.0);
          stalk.scale.y = 0.85 + (b % 3) * 0.22;
          this.root.add(stalk);
        }
      } else if (plot.theme === 'pineapple') {
        for (const [px, pz, sc] of [
          [66.4, -88.2, 1.25],
          [55.6, -86.5, 0.95],
        ]) {
          const pBody = new THREE.Mesh(pineappleGeo, yellowMat);
          pBody.position.set(px, plot.elevation + 1.6 * sc, pz);
          pBody.scale.setScalar(sc);
          const pCrown = new THREE.Mesh(leafGeo, cloverMat);
          pCrown.position.set(px, plot.elevation + 3.4 * sc, pz);
          pCrown.scale.set(sc * 1.9, sc * 3.5, sc * 1.9);
          this.root.add(pBody, pCrown);
        }
      } else if (plot.theme === 'cactus') {
        for (const [kx, kz] of [
          [-24.2, -62.4],
          [-7.4, -69.2],
          [-15.5, -62.0],
        ]) {
          const c = new THREE.Mesh(cactusGeo, cactusMat);
          c.position.set(kx, plot.elevation + 1.9, kz);
          this.root.add(c);
        }
      } else if (plot.theme === 'pumpkin') {
        for (const [px, pz] of [
          [-24.2, -83.2],
          [-7.2, -83.0],
          [-15.0, -75.8],
        ]) {
          const p = new THREE.Mesh(pumpkinGeo, orangeMat);
          p.position.set(px, plot.elevation + 0.95, pz);
          this.root.add(p);
        }
      } else if (plot.theme === 'pine_tree') {
        for (const [tx, tz] of [
          [-45.0, -88.0],
          [-33.5, -88.0],
          [-45.0, -72.0],
          [-33.8, -72.5],
        ]) {
          const trunk = new THREE.Mesh(trunkGeo, brownMat);
          trunk.position.set(tx, plot.elevation + 2.0, tz);
          const foliage = new THREE.Mesh(pineBodyGeo, pineMat);
          foliage.position.set(tx, plot.elevation + 6.4, tz);
          this.root.add(trunk, foliage);
        }
      } else if (plot.theme === 'coconut') {
        // Two iconic tall Coconut Palm Trees framing Coconut Field (verified in top-down map!)
        for (const [px, pz] of [
          [-34.6, 30.4],
          [-19.6, 30.4],
        ]) {
          const trunk = new THREE.Mesh(trunkGeo, brownMat);
          trunk.scale.set(0.9, 2.1, 0.9);
          trunk.position.set(px, plot.elevation + 4.2, pz);
          const crown = new THREE.Group();
          crown.position.set(px, plot.elevation + 8.4, pz);
          for (let a = 0; a < 5; a++) {
            const frond = new THREE.Mesh(leafGeo, cloverMat);
            const ang = (a * Math.PI * 2) / 5;
            frond.scale.set(2.4, 0.8, 1.1);
            frond.position.set(Math.cos(ang) * 1.9, 0, Math.sin(ang) * 1.9);
            frond.rotation.y = -ang;
            crown.add(frond);
          }
          this.root.add(trunk, crown);
        }
      } else if (plot.theme === 'pepper') {
        // Giant red & golden Chili Peppers framing Pepper Patch (verified in top-down map!)
        for (const [px, pz, rotY, isGold] of [
          [-68.0, 33.4, 0.2, false],
          [-61.5, 48.8, -0.4, false],
          [-70.2, 48.2, 0.8, true],
        ] as [number, number, number, boolean][]) {
          const pepper = new THREE.Mesh(chiliGeo, isGold ? yellowMat : redMat);
          pepper.position.set(px, plot.elevation + 1.0, pz);
          pepper.rotation.y = rotY;
          this.root.add(pepper);
        }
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

    const clusters: [number, number, number, number][] = [
      [-48, 46, -72, 1.55],
      [26, 52, -88, 1.65],
      [-68, 40, -14, 1.35],
      [74, 44, -22, 1.4],
      [-10, 58, -124, 1.75],
      [62, 48, -118, 1.5],
      [18, 44, 34, 1.3],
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
    this.cloudGroup.position.x = Math.sin(elapsed * 0.035) * 18;

    if (this.claimedHiveIndex === null) {
      for (let i = 0; i < this.unclaimedArrows.length; i++) {
        const arrow = this.unclaimedArrows[i];
        arrow.position.y = 2.35 + Math.sin(elapsed * 3.6 + i * 0.55) * 0.28;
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
      playerX + rightX * 1.75 + fwdX * 0.45 + Math.cos(orbitAngle) * 0.28;
    const targetZ =
      playerZ + rightZ * 1.75 + fwdZ * 0.45 + Math.sin(orbitAngle) * 0.28;
    const targetY =
      Math.max(playerY, sampleGroundHeight(targetX, targetZ)) +
      2.2 +
      Math.sin(elapsed * 4.0) * 0.16;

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

  public syncProgressionGateVisuals(beeCount: number): void {
    for (let i = 0; i < this.gateVisuals.length; i++) {
      const entry = this.gateVisuals[i];
      const unlocked = canAccessProgressionGate(entry.requiredBees, beeCount);
      entry.barrierMesh.visible = !unlocked;
    }
  }

  public getProgressionGateVisualStates(): readonly {
    readonly id: string;
    readonly requiredBees: number;
    readonly barrierVisible: boolean;
  }[] {
    return this.gateVisuals.map((entry) => ({
      id: entry.id,
      requiredBees: entry.requiredBees,
      barrierVisible: entry.barrierMesh.visible,
    }));
  }

  public dispose(scene: THREE.Scene): void {
    this.flowerFieldRenderer.dispose(scene);
    scene.remove(this.root);
    this.bag.geometries.forEach((g) => g.dispose());
    this.bag.materials.forEach((m) => m.dispose());
    this.bag.textures.forEach((t) => t.dispose());
  }
}
