import * as THREE from 'three';
import { dampValue } from '../core/loopMath';
import { sampleFloorHeightAt } from '../world/worldTerrain';
import { PlayerPhysicsState, PlayerStepEvents } from './playerPhysics';

interface DustPuff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
}

const DUST_POOL_SIZE = 18;
const _dustDummy = new THREE.Object3D();

function createPlayerShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(18, 34, 12, 0.56)');
    grad.addColorStop(0.65, 'rgba(18, 34, 12, 0.22)');
    grad.addColorStop(1, 'rgba(18, 34, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRobloxBeekeeperFaceTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8d29c';
    ctx.fillRect(0, 0, size, size);

    // Classic crisp Roblox oval eyes with cheerful glint
    ctx.fillStyle = '#1b1714';
    ctx.beginPath();
    ctx.ellipse(44, 52, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(84, 52, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(46.5, 48, 2.5, 0, Math.PI * 2);
    ctx.arc(86.5, 48, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Cheerful arc smile
    ctx.strokeStyle = '#1b1714';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 68, 20, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PlayerCharacter {
  public readonly root = new THREE.Group();
  private readonly bodyScaleGroup = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();

  // Signature BSS 3D Backpack Pollen Fill Bar (mounted horizontally across Pouch back)
  private readonly gaugeFillMesh: THREE.Mesh;
  private readonly gaugeFillMat: THREE.MeshStandardMaterial;
  private readonly gaugeMaxWidth = 0.52;

  private readonly shadowMesh: THREE.Mesh;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly dustMesh: THREE.InstancedMesh;
  private readonly dustPool: DustPuff[] = [];

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private scaleX = 1;
  private scaleY = 1;
  private scaleZ = 1;
  private lastFootstepStep = 0;
  private scooperSwingTimer = 0;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    const castShadow = !isSoftwareGl;

    // Crisp blocky Roblox Beekeeper palette (distinct roughness contrast)
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xf7c92e,
      roughness: 0.65,
      metalness: 0.04,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x1e242b,
      roughness: 0.55,
      metalness: 0.08,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.78,
      metalness: 0.02,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x3b2615,
      roughness: 0.56,
      metalness: 0.08,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf8d29c,
      roughness: 0.62,
      metalness: 0.02,
    });
    const faceTex = createRobloxBeekeeperFaceTexture();
    this.textures.push(faceTex);
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: faceTex,
      roughness: 0.6,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.45,
      metalness: 0.05,
    });
    const pouchMat = new THREE.MeshStandardMaterial({
      color: 0xc89552,
      roughness: 0.72,
      metalness: 0.04,
    });
    const pouchTrimMat = new THREE.MeshStandardMaterial({
      color: 0x7c4d21,
      roughness: 0.78,
    });
    const gaugeFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.42,
      metalness: 0.12,
    });
    const gaugeBgMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.55,
    });
    this.gaugeFillMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const scooperHandleMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      roughness: 0.44,
      metalness: 0.2,
    });
    const scooperShaftMat = new THREE.MeshStandardMaterial({
      color: 0x7c4d21,
      roughness: 0.75,
    });
    const scooperBladeMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.36,
      metalness: 0.25,
    });

    this.materials.push(
      shirtMat,
      stripeMat,
      pantsMat,
      bootMat,
      skinMat,
      faceMat,
      capMat,
      pouchMat,
      pouchTrimMat,
      gaugeFrameMat,
      gaugeBgMat,
      this.gaugeFillMat,
      scooperHandleMat,
      scooperShaftMat,
      scooperBladeMat,
    );

    // Bottom-center pivot: feet rest flush on y = 0
    this.root.add(this.bodyScaleGroup);
    this.bodyScaleGroup.add(this.torsoGroup);

    // --- 1. Blocky Roblox Legs (pivoted at hip y = 0.76) ---
    const legGeo = new THREE.BoxGeometry(0.36, 0.58, 0.38);
    const bootGeo = new THREE.BoxGeometry(0.38, 0.18, 0.44);
    this.geometries.push(legGeo, bootGeo);

    const setupLeg = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.76, 0);
      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.set(0, -0.29, 0);
      leg.castShadow = castShadow;
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -0.67, 0.03);
      boot.castShadow = castShadow;
      pivot.add(leg, boot);
      this.bodyScaleGroup.add(pivot);
    };
    setupLeg(this.leftLegPivot, -0.2);
    setupLeg(this.rightLegPivot, 0.2);

    // --- 2. Blocky Torso (pivoted at waist y = 0.76) ---
    this.torsoGroup.position.set(0, 0.76, 0);

    const torsoGeo = new THREE.BoxGeometry(0.8, 0.84, 0.44);
    const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat);
    torsoMesh.position.y = 0.42;
    torsoMesh.castShadow = castShadow;
    this.torsoGroup.add(torsoMesh);

    const chestBandGeo = new THREE.BoxGeometry(0.83, 0.16, 0.46);
    const chestBand = new THREE.Mesh(chestBandGeo, stripeMat);
    chestBand.position.y = 0.46;
    const beltBand = new THREE.Mesh(chestBandGeo, stripeMat);
    beltBand.position.y = 0.12;
    this.torsoGroup.add(chestBand, beltBand);

    // --- 3. Starter Tan Pouch Backpack (-Z) + Signature 3D Horizontal Pollen Fill Bar ---
    const pouchGeo = new THREE.BoxGeometry(0.66, 0.68, 0.34);
    const pouch = new THREE.Mesh(pouchGeo, pouchMat);
    pouch.position.set(0, 0.45, -0.38);
    pouch.castShadow = castShadow;

    const flapGeo = new THREE.BoxGeometry(0.7, 0.18, 0.38);
    const flap = new THREE.Mesh(flapGeo, pouchTrimMat);
    flap.position.set(0, 0.74, -0.38);
    flap.castShadow = castShadow;

    const gaugeFrameGeo = new THREE.BoxGeometry(0.6, 0.18, 0.06);
    const gaugeFrame = new THREE.Mesh(gaugeFrameGeo, gaugeFrameMat);
    gaugeFrame.position.set(0, 0.42, -0.56);

    const gaugeBgGeo = new THREE.BoxGeometry(this.gaugeMaxWidth, 0.11, 0.04);
    const gaugeBg = new THREE.Mesh(gaugeBgGeo, gaugeBgMat);
    gaugeBg.position.set(0, 0.42, -0.585);

    const gaugeFillGeo = new THREE.BoxGeometry(this.gaugeMaxWidth, 0.1, 0.05);
    this.gaugeFillMesh = new THREE.Mesh(gaugeFillGeo, this.gaugeFillMat);
    this.gaugeFillMesh.position.set(0, 0.42, -0.595);

    this.torsoGroup.add(pouch, flap, gaugeFrame, gaugeBg, this.gaugeFillMesh);
    this.setPollenFillRatio(0);

    // --- 4. Blocky Arms + Chunky Low-Poly Starter Scooper in Right Hand ---
    const armGeo = new THREE.BoxGeometry(0.28, 0.68, 0.32);
    const handGeo = new THREE.BoxGeometry(0.26, 0.16, 0.28);
    this.geometries.push(armGeo, handGeo);

    const setupArm = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.76, 0);
      const sleeve = new THREE.Mesh(armGeo, shirtMat);
      sleeve.position.set(0, -0.3, 0);
      sleeve.castShadow = castShadow;
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.68, 0);
      hand.castShadow = castShadow;
      pivot.add(sleeve, hand);
      this.torsoGroup.add(pivot);
    };
    setupArm(this.leftArmPivot, -0.56);
    setupArm(this.rightArmPivot, 0.56);

    // Chunky BSS Scooper (items/tool-scooper.webp): D-handle + brown shaft + flat dark-grey spade
    const scooperGroup = new THREE.Group();
    scooperGroup.position.set(0, -0.68, 0.26);
    scooperGroup.rotation.x = Math.PI * 0.42;

    const handleCrossGeo = new THREE.BoxGeometry(0.32, 0.08, 0.08);
    const shaftGeo = new THREE.CylinderGeometry(0.055, 0.06, 1.05, 8);
    const bladeGeo = new THREE.BoxGeometry(0.46, 0.48, 0.08);
    const bladeLipGeo = new THREE.BoxGeometry(0.48, 0.1, 0.14);
    this.geometries.push(handleCrossGeo, shaftGeo, bladeGeo, bladeLipGeo);

    const handleCross = new THREE.Mesh(handleCrossGeo, scooperHandleMat);
    handleCross.position.y = -0.38;
    const shaft = new THREE.Mesh(shaftGeo, scooperShaftMat);
    shaft.position.y = 0.15;
    shaft.castShadow = castShadow;
    const blade = new THREE.Mesh(bladeGeo, scooperBladeMat);
    blade.position.y = 0.82;
    blade.castShadow = castShadow;
    const bladeLip = new THREE.Mesh(bladeLipGeo, scooperHandleMat);
    bladeLip.position.set(0, 0.6, 0.02);

    scooperGroup.add(handleCross, shaft, blade, bladeLip);
    this.rightArmPivot.add(scooperGroup);

    // --- 5. Blocky Head, 2D Roblox Face & Yellow Beekeeper Cap ---
    this.headGroup.position.set(0, 0.88, 0);
    this.torsoGroup.add(this.headGroup);

    const headGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const headMesh = new THREE.Mesh(headGeo, headMats);
    headMesh.position.y = 0.31;
    headMesh.castShadow = castShadow;

    const capCrownGeo = new THREE.BoxGeometry(0.68, 0.22, 0.68);
    const capCrown = new THREE.Mesh(capCrownGeo, capMat);
    capCrown.position.y = 0.66;
    capCrown.castShadow = castShadow;

    const capBrimGeo = new THREE.BoxGeometry(0.66, 0.07, 0.32);
    const capBrim = new THREE.Mesh(capBrimGeo, stripeMat);
    capBrim.position.set(0, 0.56, 0.42);
    capBrim.castShadow = castShadow;

    this.headGroup.add(headMesh, capCrown, capBrim);

    this.geometries.push(
      torsoGeo,
      chestBandGeo,
      pouchGeo,
      flapGeo,
      gaugeFrameGeo,
      gaugeBgGeo,
      gaugeFillGeo,
      headGeo,
      capCrownGeo,
      capBrimGeo,
    );

    // --- 6. Grounded Contact Shadow Disc (1:1 Roblox stud scale) ---
    const shadowTex = createPlayerShadowTexture();
    this.textures.push(shadowTex);
    const shadowGeo = new THREE.CircleGeometry(1.65, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.geometries.push(shadowGeo);
    this.materials.push(this.shadowMat);
    this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    scene.add(this.shadowMesh);

    // --- 7. Pooled Zero-GC Dust Puff Ring (1:1 Roblox stud scale) ---
    const dustGeo = new THREE.BoxGeometry(0.44, 0.44, 0.44);
    const dustMat = new THREE.MeshStandardMaterial({
      color: 0xf4ecd8,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.geometries.push(dustGeo);
    this.materials.push(dustMat);
    this.dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_POOL_SIZE);
    this.dustMesh.frustumCulled = false;

    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      this.dustPool.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.35,
        scale: 1,
      });
      _dustDummy.position.set(0, -100, 0);
      _dustDummy.scale.setScalar(0.0001);
      _dustDummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
    }
    this.dustMesh.instanceMatrix.needsUpdate = true;

    scene.add(this.dustMesh);
    scene.add(this.root);
  }

  /**
   * Updates the signature 3D horizontal green-to-red pollen capacity meter on the back of the Pouch.
   */
  public setPollenFillRatio(ratio: number): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    // Fill left-to-right from the third-person camera's view behind the Beekeeper (-Z face)
    const visualRatio = Math.max(0.14, clamped);
    this.gaugeFillMesh.scale.x = visualRatio;
    this.gaugeFillMesh.position.x =
      (this.gaugeMaxWidth * (1 - visualRatio)) * 0.5;

    if (clamped < 0.55) {
      this.gaugeFillMat.color.setHex(0x22c55e);
      this.gaugeFillMat.emissive.setHex(0x15803d);
    } else if (clamped < 0.85) {
      this.gaugeFillMat.color.setHex(0xfacc15);
      this.gaugeFillMat.emissive.setHex(0xb45309);
    } else {
      this.gaugeFillMat.color.setHex(0xef4444);
      this.gaugeFillMat.emissive.setHex(0x991b1b);
    }
  }

  public triggerScooperSwing(): void {
    this.scooperSwingTimer = 0.28;
  }

  private spawnDustBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.dustPool.length && spawned < count; i++) {
      const p = this.dustPool[i];
      if (!p.active) {
        const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.6;
        p.active = true;
        p.x = x + Math.cos(angle) * 0.55;
        p.y = y + 0.32;
        p.z = z + Math.sin(angle) * 0.55;
        p.vx = Math.cos(angle) * speed * (0.7 + Math.random() * 0.5);
        p.vy = 1.8 + Math.random() * 2.4;
        p.vz = Math.sin(angle) * speed * (0.7 + Math.random() * 0.5);
        p.age = 0;
        p.maxAge = 0.28 + Math.random() * 0.14;
        p.scale = 0.72 + Math.random() * 0.5;
        spawned++;
      }
    }
  }

  public sync(
    state: PlayerPhysicsState,
    events: PlayerStepEvents,
    dt: number,
    elapsed: number,
  ): boolean {
    const baseVisualScale = 2.2; // ~5.2 studs tall (authentic Roblox humanoid scale)
    this.root.position.set(state.x, state.y, state.z);
    this.root.rotation.y = state.facingYaw;

    if (this.scooperSwingTimer > 0) {
      this.scooperSwingTimer = Math.max(0, this.scooperSwingTimer - dt);
    }

    if (events.justJumped) {
      this.scaleX = 0.86;
      this.scaleY = 1.16;
      this.scaleZ = 0.86;
      this.spawnDustBurst(state.x, state.y, state.z, 6, 5.2);
    } else if (events.justLanded) {
      const impact = Math.min(1, events.landImpactSpeed / 44);
      this.scaleX = 1 + 0.2 * impact;
      this.scaleY = 1 - 0.2 * impact;
      this.scaleZ = 1 + 0.2 * impact;
      this.spawnDustBurst(state.x, state.y, state.z, 8, 6.4);
    } else if (events.justRespawned) {
      this.scaleX = 1.16;
      this.scaleY = 0.85;
      this.scaleZ = 1.16;
      this.lastFootstepStep = Math.floor(state.gaitDistance / 5.5);
      this.spawnDustBurst(state.x, state.y, state.z, 10, 7.2);
    }

    this.scaleX = dampValue(this.scaleX, 1, 12, dt);
    this.scaleY = dampValue(this.scaleY, 1, 12, dt);
    this.scaleZ = dampValue(this.scaleZ, 1, 12, dt);
    this.bodyScaleGroup.scale.set(
      this.scaleX * baseVisualScale,
      this.scaleY * baseVisualScale,
      this.scaleZ * baseVisualScale,
    );

    const speedRatio = Math.min(1, events.horizontalSpeed / 26.0);
    let triggeredFootstep = false;

    if (!state.grounded) {
      const airSwing = Math.max(-0.5, Math.min(0.6, state.vy * 0.015));
      this.leftLegPivot.rotation.x = dampValue(
        this.leftLegPivot.rotation.x,
        0.38 - airSwing * 0.2,
        12,
        dt,
      );
      this.rightLegPivot.rotation.x = dampValue(
        this.rightLegPivot.rotation.x,
        -0.32 + airSwing * 0.2,
        12,
        dt,
      );
      this.leftArmPivot.rotation.x = dampValue(
        this.leftArmPivot.rotation.x,
        -0.82,
        12,
        dt,
      );
      this.rightArmPivot.rotation.x = dampValue(
        this.rightArmPivot.rotation.x,
        -0.75,
        12,
        dt,
      );
      this.torsoGroup.position.y = dampValue(
        this.torsoGroup.position.y,
        0.76,
        10,
        dt,
      );
    } else if (speedRatio > 0.06) {
      const phase = state.gaitDistance * 1.15;
      const swing = Math.sin(phase) * 0.72 * speedRatio;
      const bob = Math.abs(Math.cos(phase)) * 0.07 * speedRatio;

      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.8;
      this.rightArmPivot.rotation.x = swing * 0.55 - 0.22;
      this.torsoGroup.position.y = 0.76 + bob;
      this.torsoGroup.rotation.z = Math.sin(phase) * 0.04 * speedRatio;

      const currentStep = Math.floor(state.gaitDistance / 5.5);
      if (currentStep > this.lastFootstepStep) {
        this.lastFootstepStep = currentStep;
        triggeredFootstep = true;
      }
    } else {
      const breath = Math.sin(elapsed * 2.5) * 0.02;
      this.leftLegPivot.rotation.x = dampValue(this.leftLegPivot.rotation.x, 0, 12, dt);
      this.rightLegPivot.rotation.x = dampValue(this.rightLegPivot.rotation.x, 0, 12, dt);
      this.leftArmPivot.rotation.x = dampValue(this.leftArmPivot.rotation.x, 0, 12, dt);
      this.rightArmPivot.rotation.x = dampValue(
        this.rightArmPivot.rotation.x,
        -0.18,
        12,
        dt,
      );
      this.torsoGroup.position.y = 0.76 + breath;
      this.torsoGroup.rotation.z = dampValue(this.torsoGroup.rotation.z, 0, 12, dt);
    }

    // Overlay crisp Scooper tool swing arc when active
    if (this.scooperSwingTimer > 0) {
      const swingT = 1 - this.scooperSwingTimer / 0.28;
      this.rightArmPivot.rotation.x = -1.25 + Math.sin(swingT * Math.PI) * 1.35;
    }

    // Grounded contact shadow disc (elevation-aware inside caves & overhangs)
    const groundY = sampleFloorHeightAt(state.x, state.y, state.z);
    const altitude = Math.max(0, state.y - groundY);
    const shadowScale = Math.max(0.42, 1 - altitude * 0.055);
    this.shadowMesh.position.set(state.x, groundY + 0.08, state.z);
    this.shadowMesh.scale.setScalar(shadowScale);
    this.shadowMat.opacity = Math.max(0.18, 0.72 - altitude * 0.055);

    // Pooled dust puffs
    let dirtyDust = false;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      dirtyDust = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _dustDummy.position.set(0, -100, 0);
        _dustDummy.scale.setScalar(0.0001);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 8.0 * dt;
        const life = 1 - p.age / p.maxAge;
        _dustDummy.position.set(p.x, p.y, p.z);
        _dustDummy.rotation.set(p.age * 3, p.age * 2, 0);
        _dustDummy.scale.setScalar(p.scale * life);
      }
      _dustDummy.updateMatrix();
      this.dustMesh.setMatrixAt(i, _dustDummy.matrix);
    }
    if (dirtyDust) {
      this.dustMesh.instanceMatrix.needsUpdate = true;
    }

    return triggeredFootstep;
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    scene.remove(this.shadowMesh);
    scene.remove(this.dustMesh);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
