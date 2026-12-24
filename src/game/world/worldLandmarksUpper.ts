import * as THREE from 'three';
import {
  CubeBeeRig,
  CubeBeeVariant,
  ProceduralAssetBag,
  createBlockyBearMesh,
  createCubeBeeMesh,
  createGateBarrierTexture,
  createRibbonEmblemTexture,
  createSignTexture,
} from './bssProceduralAssets';
import { PROGRESSION_GATE_CATALOG } from '../../data/fieldCatalog';
import { getLandmarkReference } from '../../data/worldReferenceLoader';
import { GATE_ARCH_DIMENSIONS } from './progressionGateAccess';
import { CANNON_DEFS, TELEPORTER_DEFS, type CannonDef, type TeleporterDef } from './worldTransport';
import type { SubPlaceDef } from './worldSubPlaces';

export interface AnimatedBeeEntry {
  rig: CubeBeeRig;
  baseY: number;
  phase: number;
  bobAmp: number;
  flapSpeed: number;
}

export interface UpperWorldContext {
  root: THREE.Group;
  bag: ProceduralAssetBag;
  animatedBees: AnimatedBeeEntry[];
  castShadow: boolean;
}

function buildGateArch(
  ctx: UpperWorldContext,
  x: number,
  y: number,
  z: number,
  archColor: number,
  numberLabel: string,
  beeVariant: CubeBeeVariant | 'ant' | 'bear_30',
  rotY = 0,
): void {
  const { root, bag, animatedBees, castShadow } = ctx;
  const gateGroup = new THREE.Group();
  gateGroup.position.set(x, y, z);
  gateGroup.rotation.y = rotY;

  const isBear30 = beeVariant === 'bear_30';
  const archMat = new THREE.MeshStandardMaterial({
    color: archColor,
    roughness: 0.54,
    metalness: isBear30 ? 0.14 : 0.04,
  });
  const barrierTex = createGateBarrierTexture(
    numberLabel,
    isBear30 ? 'rgba(234, 179, 8, 0.78)' : 'rgba(42, 168, 56, 0.78)',
  );
  bag.textures.push(barrierTex);
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barrierTex,
    transparent: true,
    opacity: 0.84,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  bag.materials.push(archMat, barrierMat);

  // 1:1 Roblox stud arch dimensions shared directly with PROGRESSION_GATE_BARRIER_COLLIDERS
  const scale = isBear30 ? GATE_ARCH_DIMENSIONS.bearGateScale : 1.0;
  const pW = GATE_ARCH_DIMENSIONS.pillarWidth * scale;
  const pH = GATE_ARCH_DIMENSIONS.pillarHeight * scale;
  const pD = GATE_ARCH_DIMENSIONS.pillarDepth * scale;
  const pOff = GATE_ARCH_DIMENSIONS.pillarOffset * scale;
  const lW = GATE_ARCH_DIMENSIONS.lintelWidth * scale;
  const lH = GATE_ARCH_DIMENSIONS.lintelHeight * scale;
  const lD = GATE_ARCH_DIMENSIONS.lintelDepth * scale;
  const bW = GATE_ARCH_DIMENSIONS.barrierWidth * scale;
  const bH = GATE_ARCH_DIMENSIONS.barrierHeight * scale;

  const pillarGeo = new THREE.BoxGeometry(pW, pH, pD);
  const lintelGeo = new THREE.BoxGeometry(lW, lH, lD);
  const barrierGeo = new THREE.PlaneGeometry(bW, bH);
  bag.geometries.push(pillarGeo, lintelGeo, barrierGeo);

  const leftPillar = new THREE.Mesh(pillarGeo, archMat);
  leftPillar.position.set(-pOff, pH * 0.5, 0);
  leftPillar.castShadow = castShadow;
  leftPillar.receiveShadow = true;
  const rightPillar = new THREE.Mesh(pillarGeo, archMat);
  rightPillar.position.set(pOff, pH * 0.5, 0);
  rightPillar.castShadow = castShadow;
  rightPillar.receiveShadow = true;
  const lintel = new THREE.Mesh(lintelGeo, archMat);
  lintel.position.set(0, pH + lH * 0.35, 0);
  lintel.castShadow = castShadow;
  lintel.receiveShadow = true;
  const barrier = new THREE.Mesh(barrierGeo, barrierMat);
  barrier.position.set(0, bH * 0.5, 0);
  gateGroup.add(leftPillar, rightPillar, lintel, barrier);

  const crownBaseY = pH + lH;

  if (beeVariant === 'ant') {
    const antMat = new THREE.MeshStandardMaterial({ color: 0x1e241b, roughness: 0.65 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2e, roughness: 0.55 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    bag.materials.push(antMat, helmetMat, eyeMat);

    const antGroup = new THREE.Group();
    antGroup.position.set(0, crownBaseY + 2.4, 0.3);
    const headGeo = new THREE.BoxGeometry(4.8, 3.8, 4.2);
    const bodyGeo = new THREE.BoxGeometry(3.8, 3.2, 7.2);
    const helmGeo = new THREE.BoxGeometry(5.2, 1.9, 4.8);
    const eyeGeo = new THREE.BoxGeometry(0.95, 0.95, 0.45);
    bag.geometries.push(headGeo, bodyGeo, helmGeo, eyeGeo);

    const antHead = new THREE.Mesh(headGeo, antMat);
    antHead.position.z = 2.6;
    const antBody = new THREE.Mesh(bodyGeo, antMat);
    antBody.position.z = -2.4;
    const helm = new THREE.Mesh(helmGeo, helmetMat);
    helm.position.set(0, 1.85, 2.6);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-1.25, 0.35, 4.8);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(1.25, 0.35, 4.8);
    antGroup.add(antHead, antBody, helm, eyeL, eyeR);
    gateGroup.add(antGroup);
  } else if (beeVariant === 'bear_30') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.22,
    });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
    const pomMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.5 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });
    bag.materials.push(goldMat, hatMat, pomMat, snoutMat);

    const headGeo = new THREE.BoxGeometry(15.0, 11.5, 9.8);
    const earGeo = new THREE.CylinderGeometry(3.1, 3.1, 2.0, 14);
    earGeo.rotateX(Math.PI / 2);
    const snoutGeo = new THREE.BoxGeometry(6.2, 4.0, 2.4);
    const hatGeo = new THREE.ConeGeometry(4.0, 9.6, 10);
    const pomGeo = new THREE.SphereGeometry(1.4, 10, 8);
    bag.geometries.push(headGeo, earGeo, snoutGeo, hatGeo, pomGeo);

    const bearHead = new THREE.Mesh(headGeo, goldMat);
    bearHead.position.set(0, crownBaseY + 5.5, 0);
    bearHead.castShadow = castShadow;
    const earL = new THREE.Mesh(earGeo, goldMat);
    earL.position.set(-6.4, crownBaseY + 11.6, 0);
    const earR = new THREE.Mesh(earGeo, goldMat);
    earR.position.set(6.4, crownBaseY + 11.6, 0);
    const snout = new THREE.Mesh(snoutGeo, snoutMat);
    snout.position.set(0, crownBaseY + 3.8, 5.4);
    const hat = new THREE.Mesh(hatGeo, hatMat);
    hat.position.set(1.8, crownBaseY + 15.2, 0);
    hat.rotation.z = -0.18;
    const pom = new THREE.Mesh(pomGeo, pomMat);
    pom.position.set(2.7, crownBaseY + 20.0, 0);

    gateGroup.add(bearHead, earL, earR, snout, hat, pom);
  } else {
    const beeRig = createCubeBeeMesh(beeVariant, 4.4, castShadow, bag);
    const beeY = crownBaseY + 3.6;
    beeRig.group.position.set(0, beeY, 0.4);
    animatedBees.push({
      rig: beeRig,
      baseY: beeY,
      phase: x * 0.2,
      bobAmp: 0.55,
      flapSpeed: 12,
    });
    gateGroup.add(beeRig.group);
  }

  root.add(gateGroup);
}

function buildCanonicalLauncherProp(ctx: UpperWorldContext, cannon: CannonDef): void {
  const { root, bag, castShadow } = ctx;
  const g = new THREE.Group();
  g.position.set(cannon.origin.x, cannon.origin.y, cannon.origin.z);

  // Aim launcher visually along its solved ballistic horizontal vector (vx, vz)
  g.rotation.y = Math.atan2(-cannon.launchVelocity.vx, -cannon.launchVelocity.vz);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d1e, roughness: 0.82 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: cannon.barrelColor, roughness: 0.45 });
  bag.materials.push(woodMat, barrelMat);

  if (cannon.id === 'slingshot') {
    // Classic wooden Y-frame Slingshot at 1:1 Roblox stud scale
    const postGeo = new THREE.BoxGeometry(1.1, 5.5, 1.1);
    const forkGeo = new THREE.BoxGeometry(0.9, 4.2, 0.9);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const bandGeo = new THREE.BoxGeometry(5.6, 0.45, 0.55);
    bag.materials.push(bandMat);
    bag.geometries.push(postGeo, forkGeo, bandGeo);

    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.y = 2.75;
    post.castShadow = castShadow;
    const forkL = new THREE.Mesh(forkGeo, woodMat);
    forkL.position.set(-2.1, 6.8, 0);
    forkL.rotation.z = 0.42;
    const forkR = new THREE.Mesh(forkGeo, woodMat);
    forkR.position.set(2.1, 6.8, 0);
    forkR.rotation.z = -0.42;
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.position.set(0, 8.2, 0.3);
    g.add(post, forkL, forkR, band);
  } else {
    // 1:1 Roblox stud cannon carriage & angled barrel
    const carriageGeo = new THREE.BoxGeometry(5.8, 2.2, 6.4);
    const wheelGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.72, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const barrelGeo = new THREE.CylinderGeometry(1.65, 2.1, 7.8, 16);
    barrelGeo.rotateX(Math.PI / 2);
    bag.geometries.push(carriageGeo, wheelGeo, barrelGeo);

    const carriage = new THREE.Mesh(carriageGeo, woodMat);
    carriage.position.y = 1.9;
    carriage.castShadow = castShadow;
    for (const sx of [-3.1, 3.1]) {
      for (const sz of [-2.1, 2.1]) {
        const w = new THREE.Mesh(wheelGeo, woodMat);
        w.position.set(sx, 1.5, sz);
        g.add(w);
      }
    }
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.position.set(0, 4.4, -0.5);
    barrel.rotation.x = 0.52;
    barrel.castShadow = castShadow;
    g.add(carriage, barrel);
  }

  root.add(g);
}

function buildFactionTeleporterPad(ctx: UpperWorldContext, tp: TeleporterDef): void {
  const { root, bag, castShadow } = ctx;
  const g = new THREE.Group();
  g.position.set(tp.origin.x, tp.origin.y, tp.origin.z);

  const ringMat = new THREE.MeshStandardMaterial({
    color: tp.padColor,
    roughness: 0.38,
    metalness: 0.18,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: tp.factionColor === 'blue' ? 0x60a5fa : 0xf87171,
    emissive: tp.padColor,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const signTex = createSignTexture(
    tp.factionColor === 'blue' ? 'Blue TP' : 'Red TP',
    tp.factionColor === 'blue' ? '#1e3a8a' : '#7f1d1d',
    '#ffffff',
    256,
    64,
    38,
  );
  bag.textures.push(signTex);
  const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex });
  bag.materials.push(ringMat, glowMat, signMat);

  const baseGeo = new THREE.CylinderGeometry(4.4, 4.9, 0.7, 20);
  const padGeo = new THREE.CylinderGeometry(3.5, 3.5, 0.85, 20);
  const postGeo = new THREE.BoxGeometry(0.6, 7.2, 0.6);
  const signGeo = new THREE.BoxGeometry(5.6, 1.6, 0.45);
  bag.geometries.push(baseGeo, padGeo, postGeo, signGeo);

  const base = new THREE.Mesh(baseGeo, ringMat);
  base.position.y = 0.35;
  base.castShadow = castShadow;
  base.receiveShadow = true;
  const pad = new THREE.Mesh(padGeo, glowMat);
  pad.position.y = 0.48;
  const post = new THREE.Mesh(postGeo, ringMat);
  post.position.set(0, 3.6, -4.6);
  const sign = new THREE.Mesh(signGeo, [ringMat, ringMat, ringMat, ringMat, signMat, ringMat]);
  sign.position.set(0, 7.4, -4.6);

  g.add(base, pad, post, sign);
  root.add(g);
}

function buildPortalRing(
  ctx: UpperWorldContext,
  x: number,
  y: number,
  z: number,
  frameColor: number,
  glowColor: number,
  label: string,
  rotY = 0,
): void {
  const { root, bag, castShadow } = ctx;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.45 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const signTex = createSignTexture(label, '#1e293b', '#fef08a', 256, 64, 34);
  bag.textures.push(signTex);
  const signMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex });
  bag.materials.push(frameMat, glowMat, signMat);

  const ringGeo = new THREE.TorusGeometry(2.6, 0.42, 10, 22);
  const discGeo = new THREE.CircleGeometry(2.25, 20);
  const baseGeo = new THREE.BoxGeometry(6.2, 0.55, 1.8);
  const signGeo = new THREE.BoxGeometry(5.2, 1.0, 0.3);
  bag.geometries.push(ringGeo, discGeo, baseGeo, signGeo);

  const base = new THREE.Mesh(baseGeo, frameMat);
  base.position.y = 0.28;
  const ring = new THREE.Mesh(ringGeo, frameMat);
  ring.position.y = 3.1;
  ring.castShadow = castShadow;
  const disc = new THREE.Mesh(discGeo, glowMat);
  disc.position.y = 3.1;
  const sign = new THREE.Mesh(signGeo, [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    signMat,
    frameMat,
  ]);
  sign.position.set(0, 6.4, 0);

  g.add(base, ring, disc, sign);
  root.add(g);
}

const GATE_VISUAL_STYLES: Readonly<
  Record<string, { color: number; variant: CubeBeeVariant | 'ant' | 'bear_30' }>
> = {
  gate_5_bee: { color: 0x4b87d6, variant: 'basic' },
  gate_10_bee: { color: 0x5c8ec4, variant: 'brave' },
  gate_15_bee: { color: 0x5c8ec4, variant: 'honey' },
  gate_20_bee: { color: 0x6b533b, variant: 'ant' },
  gate_25_bee: { color: 0x737b84, variant: 'lion' },
  gate_30_bee: { color: 0xdca722, variant: 'bear_30' },
  gate_35_bee: { color: 0x94a3b8, variant: 'windy' },
};

/**
 * Builds all 7 canonical Progression Gates, all 4 discovered-bee-type Launchers,
 * both Faction HQ Teleporter pads (Stage 4), and upper zone silhouettes (Stage 5).
 */
export function buildAllUpperZonesAndGates(ctx: UpperWorldContext): void {
  const { root, bag, animatedBees, castShadow } = ctx;

  // =========================================================================
  // 1. ALL 7 CANONICAL PROGRESSION GATES (bound to PROGRESSION_GATE_CATALOG / WORLD_REFERENCE)
  // =========================================================================
  for (const gate of PROGRESSION_GATE_CATALOG) {
    const style = GATE_VISUAL_STYLES[gate.id] ?? { color: 0x5c8ec4, variant: 'basic' as const };
    const rotY = gate.passAxis === 'x' ? Math.PI * 0.5 : 0;
    buildGateArch(
      ctx,
      gate.x,
      gate.y,
      gate.z,
      style.color,
      String(gate.requiredBees),
      style.variant,
      rotY,
    );
  }

  // =========================================================================
  // 1b. ALL 4 CANONICAL BALLISTIC LAUNCHERS & BOTH HQ TELEPORTER PADS (Stage 4)
  // =========================================================================
  for (const cannon of CANNON_DEFS) {
    buildCanonicalLauncherProp(ctx, cannon);
  }
  for (const tp of TELEPORTER_DEFS) {
    buildFactionTeleporterPad(ctx, tp);
  }

  const lmPos = (
    id: string,
    fallback: readonly [number, number, number],
  ): readonly [number, number, number] => {
    const c = getLandmarkReference(id)?.coordinates_threejs;
    return c ? [c.x, c.y, c.z] : fallback;
  };

  /**
   * Honest placeholder kiosk / marker volume used for estimated/low-confidence landmarks
   * whose fine interior geometry is `null` in `bss_world_reference.json`.
   */
  const buildKiosk = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    bodyColor: number,
    trimColor: number,
    label: string,
    rotY = 0,
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const bMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.68 });
    const tMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.45 });
    const sTex = createSignTexture(label, '#1e293b', '#fef08a', 256, 64, 30);
    bag.textures.push(sTex);
    const sMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: sTex });
    bag.materials.push(bMat, tMat, sMat);

    const bGeo = new THREE.BoxGeometry(w, h, d);
    const capGeo = new THREE.BoxGeometry(w + 0.8, 0.9, d + 0.8);
    const signGeo = new THREE.BoxGeometry(Math.min(w * 0.92, 9.0), 1.9, 0.35);
    bag.geometries.push(bGeo, capGeo, signGeo);

    const body = new THREE.Mesh(bGeo, bMat);
    body.position.y = h * 0.5;
    body.castShadow = castShadow;
    body.receiveShadow = true;
    const cap = new THREE.Mesh(capGeo, tMat);
    cap.position.y = h + 0.45;
    const sign = new THREE.Mesh(signGeo, [tMat, tMat, tMat, tMat, sMat, tMat]);
    sign.position.set(0, h + 1.85, d * 0.48);
    g.add(body, cap, sign);
    root.add(g);
    return g;
  };

  // Shared materials reused across upper landmarks
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 0.52,
    roughness: 0.32,
  });
  const tanCliffMat = new THREE.MeshStandardMaterial({ color: 0xa69b7b, roughness: 0.9 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.85 });
  const tunnelHoleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });
  const caveMat = new THREE.MeshStandardMaterial({ color: 0x5c5b57, roughness: 0.92 });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.38,
    metalness: 0.2,
  });
  bag.materials.push(moonMat, tanCliffMat, darkStoneMat, tunnelHoleMat, caveMat, goldAccentMat);

  // =========================================================================
  // 2. 5-BEE TERRACE LANDMARKS (Panda Bear, Moon Amulet, Vicious Claim, Gumdrop Shop)
  // =========================================================================
  const [pandaX, pandaY, pandaZ] = lmPos('panda_bear', [204.3, 31.0, -281.9]);
  const pandaBear = createBlockyBearMesh('panda', 1.65, castShadow, bag);
  pandaBear.position.set(pandaX, pandaY, pandaZ);
  pandaBear.rotation.y = Math.PI;
  root.add(pandaBear);

  const [moonX, moonY, moonZ] = lmPos('moon_amulet_gen', [105.0, 16.0, -345.0]);
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 5.2, 0.35, Math.PI * 1.65, false);
  moonShape.absarc(2.1, 0, 4.15, Math.PI * 1.5, 0.5, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 1.2, bevelEnabled: false });
  const moonPedGeo = new THREE.CylinderGeometry(4.4, 5.0, 1.4, 16);
  bag.geometries.push(moonGeo, moonPedGeo);
  const moonPed = new THREE.Mesh(moonPedGeo, darkStoneMat);
  moonPed.position.set(moonX, moonY + 0.7, moonZ);
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(moonX, moonY + 7.4, moonZ - 0.6);
  root.add(moonPed, moonMesh);

  const [vicX, vicY, vicZ] = lmPos('vicious_claim', [-120.0, 16.0, -300.0]);
  const spikeGeo = new THREE.ConeGeometry(1.15, 5.4, 6);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
  bag.geometries.push(spikeGeo);
  bag.materials.push(spikeMat);
  const viciousPed = new THREE.Mesh(moonPedGeo, darkStoneMat);
  viciousPed.position.set(vicX, vicY + 0.7, vicZ);
  const spikeMain = new THREE.Mesh(spikeGeo, spikeMat);
  spikeMain.position.set(vicX, vicY + 4.1, vicZ);
  root.add(viciousPed, spikeMain);

  const [gumShopX, gumShopY, gumShopZ] = lmPos('gumdrop_shop', [155.0, 24.0, -295.0]);
  buildKiosk(gumShopX, gumShopY, gumShopZ, 7.6, 5.4, 5.8, 0xec4899, 0xfde047, 'Gumdrop Shop', 0);

  // =========================================================================
  // 3. 10-BEE EAST PLATEAU (Pro Shop, 10-Bee Converter, Science Bear, White Tunnel, Dapper Shop, Retro Portal, Magic Bean)
  // =========================================================================
  const [proX, proY, proZ] = lmPos('pro_shop', [263.0, 65.0, -493.0]);
  const proGroup = new THREE.Group();
  proGroup.position.set(proX, proY - 1.0, proZ);
  const proYellowMat = new THREE.MeshStandardMaterial({ color: 0xf4c724, roughness: 0.55 });
  const proWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const proSignTex = createSignTexture('Pro Shop', '#f4c724', '#1e293b', 256, 96, 54);
  bag.textures.push(proSignTex);
  const proSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: proSignTex });
  bag.materials.push(proYellowMat, proWhiteMat, proSignMat);

  const proBodyGeo = new THREE.BoxGeometry(24.0, 12.0, 22.0);
  const proRoofGeo = new THREE.BoxGeometry(25.6, 2.2, 23.6);
  const proSignGeo = new THREE.BoxGeometry(14.0, 3.2, 0.5);
  bag.geometries.push(proBodyGeo, proRoofGeo, proSignGeo);

  const proBody = new THREE.Mesh(proBodyGeo, proWhiteMat);
  proBody.position.y = 6.0;
  proBody.castShadow = castShadow;
  proBody.receiveShadow = true;
  const proRoof = new THREE.Mesh(proRoofGeo, proYellowMat);
  proRoof.position.y = 13.0;
  const proSign = new THREE.Mesh(proSignGeo, [
    proYellowMat,
    proYellowMat,
    proYellowMat,
    proYellowMat,
    proSignMat,
    proYellowMat,
  ]);
  proSign.position.set(0, 9.2, 11.2);
  const proBear = createBlockyBearMesh('noob', 1.45, castShadow, bag);
  proBear.position.set(6.5, 0, 13.0);
  proGroup.add(proBody, proRoof, proSign, proBear);
  root.add(proGroup);

  const [conv10X, conv10Y, conv10Z] = lmPos('instant_conv_10', [380.0, 64.0, -394.0]);
  buildKiosk(conv10X, conv10Y, conv10Z, 8.0, 7.2, 6.2, 0xf8fafc, 0xfacc15, '10-Bee Conv', -Math.PI * 0.5);

  const [sciX, sciY, sciZ] = lmPos('science_bear', [365.0, 99.0, -312.0]);
  const scienceBear = createBlockyBearMesh('science', 1.65, castShadow, bag);
  scienceBear.position.set(sciX, sciY, sciZ);
  scienceBear.rotation.y = Math.PI * 0.12;
  root.add(scienceBear);

  const [tunX, tunY, tunZ] = lmPos('tunnel_bear_tunnel', [605.3, 1.7, -377.7]);
  const tunnelArchGeo = new THREE.BoxGeometry(4.2, 13.5, 22.0);
  const tunnelHoleGeo = new THREE.BoxGeometry(4.8, 10.5, 14.0);
  bag.geometries.push(tunnelArchGeo, tunnelHoleGeo);
  const tunnelBack = new THREE.Mesh(tunnelArchGeo, proWhiteMat);
  tunnelBack.position.set(tunX + 12.0, tunY + 6.75, tunZ);
  const tunnelEmblem = new THREE.Mesh(tunnelHoleGeo, tunnelHoleMat);
  tunnelEmblem.position.set(tunX + 11.4, tunY + 5.25, tunZ);
  root.add(tunnelBack, tunnelEmblem);

  const [dapX, dapY, dapZ] = lmPos('dapper_bear_shop', [435.0, 76.0, -445.0]);
  const dapperShopMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
  const dapperRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
  bag.materials.push(dapperShopMat, dapperRoofMat);
  const dapperBodyGeo = new THREE.BoxGeometry(20.0, 10.5, 16.0);
  const dapperRoofGeo = new THREE.BoxGeometry(21.6, 2.0, 17.6);
  bag.geometries.push(dapperBodyGeo, dapperRoofGeo);
  const dapperBody = new THREE.Mesh(dapperBodyGeo, dapperShopMat);
  dapperBody.position.set(dapX + 6.0, dapY + 5.25, dapZ);
  dapperBody.castShadow = castShadow;
  const dapperRoof = new THREE.Mesh(dapperRoofGeo, dapperRoofMat);
  dapperRoof.position.set(dapX + 6.0, dapY + 11.4, dapZ);
  const dapperBear = createBlockyBearMesh('dapper', 1.65, castShadow, bag);
  dapperBear.position.set(dapX - 6.0, dapY, dapZ);
  dapperBear.rotation.y = -Math.PI * 0.5;
  root.add(dapperBody, dapperRoof, dapperBear);

  const [retroX, retroY, retroZ] = lmPos('retro_swarm_portal', [420.0, 76.0, -455.0]);
  buildPortalRing(ctx, retroX, retroY, retroZ, 0x6366f1, 0x38bdf8, 'Retro Swarm', -Math.PI * 0.25);

  const [beanX, beanY, beanZ] = lmPos('magic_bean_shop', [315.0, 64.0, -450.0]);
  buildKiosk(beanX, beanY, beanZ, 8.8, 6.4, 6.8, 0x15803d, 0xfde047, 'Magic Bean', 0);

  // =========================================================================
  // 4. 15-BEE DUAL-TIER WEST (Lower +16: Red HQ, Red Booster, Robo Bear | Upper +64..+135: Badge Guild + Relocated Meteor, Sticker Stack + Relocated Honey Bee, Werewolf Cave, Polar Bear, Cloud Obby, Special Sprout, Royal Jelly)
  // =========================================================================
  const [redX, redY, redZ] = lmPos('red_hq', [-236.0, 17.0, -116.0]);
  const redHqGroup = new THREE.Group();
  redHqGroup.position.set(redX, redY - 1.0, redZ);
  const redBarnMat = new THREE.MeshStandardMaterial({ color: 0xeb4526, roughness: 0.62 });
  const whiteRoofMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.65 });
  const darkRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 });
  const scytheBladeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const scytheWoodMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.8 });
  const redHqSignTex = createSignTexture('Red HQ', '#b91c1c', '#ffffff', 220, 96, 54);
  bag.textures.push(redHqSignTex);
  const redHqSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: redHqSignTex });
  bag.materials.push(
    redBarnMat,
    whiteRoofMat,
    darkRedMat,
    scytheBladeMat,
    scytheWoodMat,
    redHqSignMat,
  );

  const redBodyGeo = new THREE.BoxGeometry(26.0, 13.0, 20.0);
  const redRoofHalfGeo = new THREE.BoxGeometry(28.0, 1.5, 13.5);
  const scytheHandleGeo = new THREE.BoxGeometry(0.95, 16.0, 0.95);
  const scytheBladeGeo = new THREE.BoxGeometry(9.2, 2.6, 0.65);
  const redSignGeo = new THREE.BoxGeometry(9.2, 3.0, 0.5);
  bag.geometries.push(redBodyGeo, redRoofHalfGeo, scytheHandleGeo, scytheBladeGeo, redSignGeo);

  const redBody = new THREE.Mesh(redBodyGeo, redBarnMat);
  redBody.position.y = 6.5;
  redBody.castShadow = castShadow;
  redBody.receiveShadow = true;
  const roofSlopeN = new THREE.Mesh(redRoofHalfGeo, whiteRoofMat);
  roofSlopeN.position.set(0, 15.8, -5.2);
  roofSlopeN.rotation.x = -0.58;
  const roofSlopeS = new THREE.Mesh(redRoofHalfGeo, whiteRoofMat);
  roofSlopeS.position.set(0, 15.8, 5.2);
  roofSlopeS.rotation.x = 0.58;
  const redSign = new THREE.Mesh(redSignGeo, [
    darkRedMat,
    darkRedMat,
    darkRedMat,
    darkRedMat,
    redHqSignMat,
    darkRedMat,
  ]);
  redSign.position.set(0, 10.2, -10.3);
  redSign.rotation.y = Math.PI;

  const scytheGroup = new THREE.Group();
  scytheGroup.position.set(14.0, 8.2, -7.2);
  scytheGroup.rotation.z = -0.25;
  const scytheHandle = new THREE.Mesh(scytheHandleGeo, scytheWoodMat);
  scytheHandle.position.y = 6.0;
  const scytheBlade = new THREE.Mesh(scytheBladeGeo, scytheBladeMat);
  scytheBlade.position.set(4.2, 13.4, 0);
  scytheBlade.rotation.z = -0.22;
  scytheGroup.add(scytheHandle, scytheBlade);

  const rileyRig = createCubeBeeMesh('riley', 2.8, castShadow, bag);
  rileyRig.group.position.set(6.0, 21.5, -3.5);
  rileyRig.group.rotation.y = Math.PI;
  animatedBees.push({
    rig: rileyRig,
    baseY: 21.5,
    phase: 2.6,
    bobAmp: 0.5,
    flapSpeed: 13,
  });
  redHqGroup.add(redBody, roofSlopeN, roofSlopeS, redSign, scytheGroup, rileyRig.group);
  root.add(redHqGroup);

  const [rfbX, rfbY, rfbZ] = lmPos('red_field_booster', [-234.0, 16.0, -88.0]);
  buildKiosk(rfbX, rfbY, rfbZ, 6.2, 6.0, 6.2, 0xb91c1c, 0xfef08a, 'Red Booster', Math.PI);

  // Robo Bear & Shop placed cleanly on tier_15_robo_ledge (Z[-166..-140], Y=24) within interaction range of canonical (-265, 24, -170)
  const [roboX, roboY] = lmPos('robo_bear_shop', [-265.0, 24.0, -170.0]);
  const roboMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
  const roboScreenMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.5,
  });
  bag.materials.push(roboMat, roboScreenMat);
  const roboBoxGeo = new THREE.BoxGeometry(10.5, 9.2, 8.2);
  const roboScrGeo = new THREE.BoxGeometry(6.4, 4.2, 0.45);
  bag.geometries.push(roboBoxGeo, roboScrGeo);
  const roboBox = new THREE.Mesh(roboBoxGeo, roboMat);
  roboBox.position.set(roboX, roboY + 4.6, -155.0);
  roboBox.castShadow = castShadow;
  const roboScr = new THREE.Mesh(roboScrGeo, roboScreenMat);
  roboScr.position.set(roboX, roboY + 5.2, -159.3);
  root.add(roboBox, roboScr);

  // Badge Bearer's Guild + RELOCATED 2024-2026 Mythic Meteor Shower Summoner on its roof!
  const [guildX, guildY, guildZ] = lmPos('badge_guild', [-235.0, 64.0, -415.0]);
  const guildGroup = new THREE.Group();
  guildGroup.position.set(guildX, guildY, guildZ);
  const guildYellowMat = new THREE.MeshStandardMaterial({ color: 0xe7ec3c, roughness: 0.58 });
  const guildGreenGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa3d977,
    transparent: true,
    opacity: 0.62,
    roughness: 0.2,
  });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x5c5c4a, roughness: 0.85 });
  const meteorPurpleMat = new THREE.MeshStandardMaterial({
    color: 0x9333ea,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const ribbonTex = createRibbonEmblemTexture();
  const meteorSignTex = createSignTexture('Mythic Meteor', '#581c87', '#f5d0fe', 256, 64, 30);
  bag.textures.push(ribbonTex, meteorSignTex);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ribbonTex });
  const meteorSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: meteorSignTex });
  bag.materials.push(
    guildYellowMat,
    guildGreenGlassMat,
    chimneyMat,
    meteorPurpleMat,
    ribbonMat,
    meteorSignMat,
  );

  const guildBodyGeo = new THREE.BoxGeometry(26.0, 14.0, 26.0);
  const guildChimneyGeo = new THREE.CylinderGeometry(2.1, 2.4, 18.0, 10);
  const guildGlassGeo = new THREE.BoxGeometry(0.6, 7.6, 13.0);
  const meteorBaseGeo = new THREE.CylinderGeometry(4.2, 5.0, 2.2, 8);
  const meteorOrbGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const meteorSignGeo = new THREE.BoxGeometry(8.8, 1.8, 0.4);
  bag.geometries.push(
    guildBodyGeo,
    guildChimneyGeo,
    guildGlassGeo,
    meteorBaseGeo,
    meteorOrbGeo,
    meteorSignGeo,
  );

  const guildBody = new THREE.Mesh(guildBodyGeo, [
    guildYellowMat,
    guildYellowMat,
    guildYellowMat,
    guildYellowMat,
    ribbonMat,
    guildYellowMat,
  ]);
  guildBody.position.y = 7.0;
  guildBody.castShadow = castShadow;
  guildBody.receiveShadow = true;
  const guildChimney = new THREE.Mesh(guildChimneyGeo, chimneyMat);
  guildChimney.position.set(-7.5, 22.0, -6.5);
  const guildGlass = new THREE.Mesh(guildGlassGeo, guildGreenGlassMat);
  guildGlass.position.set(13.2, 5.5, 0);
  // Relocated Mythic Meteor Shower Summoner mounted atop Badge Bearer's Guild roof (Jan 2024 update)
  const meteorBase = new THREE.Mesh(meteorBaseGeo, darkStoneMat);
  meteorBase.position.set(4.5, 15.1, 3.0);
  const meteorOrb = new THREE.Mesh(meteorOrbGeo, meteorPurpleMat);
  meteorOrb.position.set(4.5, 19.2, 3.0);
  const meteorSign = new THREE.Mesh(meteorSignGeo, [
    darkStoneMat,
    darkStoneMat,
    darkStoneMat,
    darkStoneMat,
    meteorSignMat,
    darkStoneMat,
  ]);
  meteorSign.position.set(4.5, 17.5, 8.2);
  guildGroup.add(guildBody, guildChimney, guildGlass, meteorBase, meteorOrb, meteorSign);
  root.add(guildGroup);

  // 2024-2026 Sticker Stack + RELOCATED Honey Bee NPC behind stone by Pine Tree Forest
  const [stackX, stackY, stackZ] = lmPos('sticker_stack', [-295.0, 64.0, -490.0]);
  const stackGroup = new THREE.Group();
  stackGroup.position.set(stackX, stackY, stackZ);
  const stackColors = [0xfef08a, 0x38bdf8, 0xf472b6, 0x4ade80, 0xfb923c];
  const stackLayerGeo = new THREE.BoxGeometry(7.2, 1.8, 7.2);
  const boulderGeo = new THREE.DodecahedronGeometry(3.6, 0);
  bag.geometries.push(stackLayerGeo, boulderGeo);
  for (let i = 0; i < stackColors.length; i++) {
    const lMat = new THREE.MeshStandardMaterial({ color: stackColors[i], roughness: 0.45 });
    bag.materials.push(lMat);
    const layer = new THREE.Mesh(stackLayerGeo, lMat);
    layer.position.y = 0.9 + i * 1.95;
    layer.rotation.y = (i - 2) * 0.14;
    layer.castShadow = castShadow;
    stackGroup.add(layer);
  }
  const stackSignTex = createSignTexture('Sticker Stack', '#1e293b', '#fef08a', 256, 64, 30);
  bag.textures.push(stackSignTex);
  const stackSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stackSignTex });
  bag.materials.push(stackSignMat);
  const stackSignGeo = new THREE.BoxGeometry(9.0, 2.0, 0.4);
  bag.geometries.push(stackSignGeo);
  const stackSign = new THREE.Mesh(stackSignGeo, [
    darkStoneMat,
    darkStoneMat,
    darkStoneMat,
    darkStoneMat,
    stackSignMat,
    darkStoneMat,
  ]);
  stackSign.position.set(0, 12.2, 0);
  // Relocated Honey Bee NPC tucked behind stone right beside Sticker Stack & Pine Tree
  const honeyStone = new THREE.Mesh(boulderGeo, caveMat);
  honeyStone.position.set(7.8, 2.6, 4.2);
  const honeyNpcRig = createCubeBeeMesh('honey', 2.4, castShadow, bag);
  honeyNpcRig.group.position.set(9.8, 5.2, 2.6);
  animatedBees.push({
    rig: honeyNpcRig,
    baseY: 5.2,
    phase: 0.9,
    bobAmp: 0.45,
    flapSpeed: 14,
  });
  stackGroup.add(stackSign, honeyStone, honeyNpcRig.group);
  root.add(stackGroup);

  const [wwX, wwY, wwZ] = lmPos('werewolf_cave', [-165.0, 64.0, -475.0]);
  const caveBodyGeo = new THREE.BoxGeometry(11.0, 10.5, 9.0);
  const caveMouthGeo = new THREE.BoxGeometry(6.8, 7.6, 9.4);
  bag.geometries.push(caveBodyGeo, caveMouthGeo);
  const wwCave = new THREE.Mesh(caveBodyGeo, caveMat);
  wwCave.position.set(wwX, wwY + 5.25, wwZ);
  const wwMouth = new THREE.Mesh(caveMouthGeo, tunnelHoleMat);
  wwMouth.position.set(wwX, wwY + 3.8, wwZ);
  root.add(wwCave, wwMouth);

  const [polarX, polarY, polarZ] = lmPos('polar_bear', [-8.0, 115.0, -409.0]);
  const polarBear = createBlockyBearMesh('polar', 1.65, castShadow, bag);
  polarBear.position.set(polarX, polarY, polarZ);
  polarBear.rotation.y = 0.25;
  root.add(polarBear);

  // Cloud Obby & Diamond Mask Room (estimated floating cloud stepping pads + translucent cyan Diamond Room placeholder)
  const [cloudX, cloudY, cloudZ] = lmPos('cloud_obby_diamond', [-65.0, 135.0, -390.0]);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
  const diamondMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.65,
    roughness: 0.15,
  });
  bag.materials.push(cloudMat, diamondMat);
  const cloudPadGeo = new THREE.BoxGeometry(9.5, 2.2, 7.5);
  const diamondRoomGeo = new THREE.BoxGeometry(12.0, 9.5, 12.0);
  bag.geometries.push(cloudPadGeo, diamondRoomGeo);
  for (let i = 0; i < 3; i++) {
    const t = i / 3;
    const pad = new THREE.Mesh(cloudPadGeo, cloudMat);
    pad.position.set(
      polarX + (cloudX - polarX) * (0.25 + t * 0.55),
      polarY + 5.0 + i * 5.2,
      polarZ + (cloudZ - polarZ) * (0.25 + t * 0.55),
    );
    root.add(pad);
  }
  const diamondRoom = new THREE.Mesh(diamondRoomGeo, diamondMat);
  diamondRoom.position.set(cloudX, cloudY + 4.75, cloudZ);
  root.add(diamondRoom);

  const [sprX, sprY, sprZ] = lmPos('special_sprout_summoner', [-185.0, 36.0, -65.0]);
  buildKiosk(sprX, sprY, sprZ, 7.2, 6.8, 7.2, 0x16a34a, 0xfacc15, 'Sprout Summoner', 0);

  const [rjX, rjY, rjZ] = lmPos('royal_jelly_shop', [-160.0, 64.0, -410.0]);
  buildKiosk(rjX, rjY, rjZ, 7.5, 6.2, 6.4, 0x7e22ce, 0xfacc15, 'Royal Jelly', 0);

  // =========================================================================
  // 5. 20-BEE EAST WING (Stinger Shop, Hive Hub Bright-Green Door, Gummy Bee Claim, Ant Field Walls)
  // =========================================================================
  const [stingX, stingY, stingZ] = lmPos('stinger_shop', [285.0, 2.0, -25.0]);
  buildKiosk(stingX, stingY, stingZ, 7.8, 6.2, 6.0, 0x991b1b, 0xfacc15, 'Stinger & Ant', -Math.PI * 0.5);

  // Iconic 2024-2026 Hive Hub Portal: bright green door with yellow frame!
  const [hubX, hubY, hubZ] = lmPos('hive_hub_portal', [270.0, 2.0, -5.0]);
  const hubFrameMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const hubDoorMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });
  const hubSignTex = createSignTexture('Hive Hub', '#15803d', '#fef08a', 256, 64, 38);
  bag.textures.push(hubSignTex);
  const hubSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hubSignTex });
  bag.materials.push(hubFrameMat, hubDoorMat, hubSignMat);

  const hubGroup = new THREE.Group();
  hubGroup.position.set(hubX, hubY, hubZ);
  const hubFrameGeo = new THREE.BoxGeometry(9.6, 13.0, 2.2);
  const hubDoorGeo = new THREE.BoxGeometry(6.8, 10.6, 2.5);
  const hubSignGeo = new THREE.BoxGeometry(9.6, 2.2, 0.5);
  bag.geometries.push(hubFrameGeo, hubDoorGeo, hubSignGeo);
  const hFrame = new THREE.Mesh(hubFrameGeo, hubFrameMat);
  hFrame.position.y = 6.5;
  hFrame.castShadow = castShadow;
  const hDoor = new THREE.Mesh(hubDoorGeo, hubDoorMat);
  hDoor.position.y = 5.3;
  const hSign = new THREE.Mesh(hubSignGeo, [
    hubFrameMat,
    hubFrameMat,
    hubFrameMat,
    hubFrameMat,
    hubSignMat,
    hubFrameMat,
  ]);
  hSign.position.set(0, 14.2, 0.9);
  hubGroup.add(hFrame, hDoor, hSign);
  root.add(hubGroup);

  const [gumX, gumY, gumZ] = lmPos('gummy_egg_claim', [260.0, 2.0, -45.0]);
  const gummyMat = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: 0xdb2777,
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });
  bag.materials.push(gummyMat);
  const gummyPedGeo = new THREE.CylinderGeometry(4.2, 4.8, 3.2, 16);
  const gummyBeeGeo = new THREE.BoxGeometry(4.4, 4.4, 5.2);
  bag.geometries.push(gummyPedGeo, gummyBeeGeo);
  const gummyPed = new THREE.Mesh(gummyPedGeo, gummyMat);
  gummyPed.position.set(gumX, gumY + 1.6, gumZ);
  const gummyStatue = new THREE.Mesh(gummyBeeGeo, gummyMat);
  gummyStatue.position.set(gumX, gumY + 5.6, gumZ);
  root.add(gummyPed, gummyStatue);

  // Enclosed perimeter walls framing the canonical Ant Field (X[259..387], Z[-46..2], Y=4)
  const antWallMat = new THREE.MeshStandardMaterial({ color: 0x5c442c, roughness: 0.88 });
  bag.materials.push(antWallMat);
  const antWallNS = new THREE.BoxGeometry(130.0, 5.4, 1.6);
  const antWallEast = new THREE.BoxGeometry(1.6, 5.4, 50.0);
  bag.geometries.push(antWallNS, antWallEast);
  const antNorth = new THREE.Mesh(antWallNS, antWallMat);
  antNorth.position.set(323.0, 6.7, -47.0);
  const antSouth = new THREE.Mesh(antWallNS, antWallMat);
  antSouth.position.set(323.0, 6.7, 3.0);
  const antEast = new THREE.Mesh(antWallEast, antWallMat);
  antEast.position.set(388.0, 6.7, -22.0);
  root.add(antNorth, antSouth, antEast);

  // =========================================================================
  // 6. 25-BEE SUMMIT (Mountain Top Shop + Striped Wing, 25-Bee Ticket Shop, 2024-2026 Sticker Printer + Converter)
  // =========================================================================
  const [mtX, mtY, mtZ] = lmPos('mountain_top_shop', [245.0, 172.0, -525.0]);
  const mtShopMat = new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.68 });
  const mtGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });
  const stripeBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
  const stripeGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  bag.materials.push(mtShopMat, mtGlassMat, stripeBlackMat, stripeGoldMat);

  const mtBodyGeo = new THREE.BoxGeometry(18.0, 14.0, 38.0);
  const mtGlassGeo = new THREE.BoxGeometry(0.6, 6.4, 24.0);
  bag.geometries.push(mtBodyGeo, mtGlassGeo);
  const mtBody = new THREE.Mesh(mtBodyGeo, mtShopMat);
  mtBody.position.set(mtX, mtY + 7.0, mtZ);
  mtBody.castShadow = castShadow;
  mtBody.receiveShadow = true;
  const mtGlass = new THREE.Mesh(mtGlassGeo, mtGlassMat);
  mtGlass.position.set(mtX - 9.2, mtY + 6.5, mtZ);
  root.add(mtBody, mtGlass);

  // Iconic black-and-yellow striped bee-wing overhang beside Mountain Top Shop
  const wingOverhang = new THREE.Group();
  wingOverhang.position.set(mtX - 11.5, mtY + 12.2, mtZ + 22.0);
  wingOverhang.rotation.z = 0.14;
  const wingBandGeo = new THREE.BoxGeometry(4.2, 1.6, 10.0);
  bag.geometries.push(wingBandGeo);
  for (let b = 0; b < 5; b++) {
    const band = new THREE.Mesh(wingBandGeo, b % 2 === 0 ? stripeBlackMat : stripeGoldMat);
    band.position.set(-8.4 + b * 4.2, 0, 0);
    wingOverhang.add(band);
  }
  root.add(wingOverhang);

  const [ts25X, ts25Y, ts25Z] = lmPos('ticket_shop_25', [85.2, 180.0, -554.2]);
  buildKiosk(ts25X, ts25Y, ts25Z, 8.2, 6.6, 6.8, 0xd97706, 0xfef08a, 'Ticket Shop', Math.PI * 0.25);

  // 2024-2026 Sticker Printer + 25-Bee Instant Converter along right road past Lion Bee Gate
  const [spX, spY, spZ] = lmPos('sticker_printer', [125.0, 172.0, -468.0]);
  buildKiosk(spX, spY, spZ, 8.4, 7.0, 6.6, 0x0f172a, 0xfacc15, 'Sticker Printer', 0);
  buildKiosk(spX - 11.0, spY, spZ, 6.2, 6.4, 5.6, 0xf8fafc, 0xfacc15, '25-Bee Conv', 0);

  // =========================================================================
  // 7. 30-BEE NORTHERN ASCENT (2024-2026 Nectar Pot + Robo Pass/Broken Drive, Onett's Lid, Shadow Bear + Diamond Egg, Night MM & BBM)
  // =========================================================================
  const [npX, npY, npZ] = lmPos('nectar_pot', [125.0, 188.0, -640.0]);
  const potMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42 });
  const nectarGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
  });
  bag.materials.push(potMat, nectarGlowMat);
  const potBodyGeo = new THREE.CylinderGeometry(4.6, 3.6, 6.2, 14);
  const potRimGeo = new THREE.TorusGeometry(4.5, 0.75, 10, 18);
  potRimGeo.rotateX(Math.PI / 2);
  bag.geometries.push(potBodyGeo, potRimGeo);
  const potBody = new THREE.Mesh(potBodyGeo, potMat);
  potBody.position.set(npX, npY + 3.1, npZ);
  potBody.castShadow = castShadow;
  const potRim = new THREE.Mesh(potRimGeo, nectarGlowMat);
  potRim.position.set(npX, npY + 6.2, npZ);
  root.add(potBody, potRim);
  buildKiosk(npX + 10.5, npY, npZ - 6.0, 6.6, 5.8, 5.4, 0x334155, 0x22d3ee, 'Robo Pass', -Math.PI * 0.5);

  // Onett & Giant Honeycomb Lid (+230 summit — ZERO flower fields!)
  const [onettX, onettY, onettZ] = lmPos('onett_npc', [89.6, 230.0, -849.9]);
  const onettPedMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const onettRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  bag.materials.push(onettPedMat, onettRedMat);
  const lidGeo = new THREE.CylinderGeometry(14.0, 15.2, 1.8, 24);
  const runnerGeo = new THREE.BoxGeometry(6.4, 0.35, 26.0);
  bag.geometries.push(lidGeo, runnerGeo);
  const lid = new THREE.Mesh(lidGeo, onettPedMat);
  lid.position.set(onettX, onettY + 0.9, onettZ);
  lid.receiveShadow = true;
  const runner = new THREE.Mesh(runnerGeo, onettRedMat);
  runner.position.set(onettX, onettY + 0.2, onettZ + 22.0);
  const onettNpc = createBlockyBearMesh('onett', 1.75, castShadow, bag);
  onettNpc.position.set(onettX, onettY + 1.8, onettZ);
  root.add(lid, runner, onettNpc);

  // Shadow Bear & collectible Diamond Egg directly underneath Onett's Lid (Y = +200)
  const [shX, shY, shZ] = lmPos('shadow_bear', [89.6, 200.0, -849.9]);
  const shadowBear = createBlockyBearMesh('black', 1.75, false, bag);
  shadowBear.position.set(shX, shY, shZ - 6.0);
  const diamondEggGeo = new THREE.SphereGeometry(2.2, 14, 12);
  diamondEggGeo.scale(0.82, 1.22, 0.82);
  bag.geometries.push(diamondEggGeo);
  const diamondEggPed = new THREE.Mesh(moonPedGeo, darkStoneMat);
  diamondEggPed.position.set(shX, shY + 0.7, shZ + 6.0);
  const diamondEgg = new THREE.Mesh(diamondEggGeo, diamondMat);
  diamondEgg.position.set(shX, shY + 3.8, shZ + 6.0);
  root.add(shadowBear, diamondEggPed, diamondEgg);

  // Night Memory Match & Bubble Bee Man (low-confidence elevated moon-platform placeholder)
  const [nmmX, nmmY, nmmZ] = lmPos('night_mm_bbm', [155.0, 235.0, -830.0]);
  const moonPlatGeo = new THREE.BoxGeometry(20.0, 2.0, 20.0);
  bag.geometries.push(moonPlatGeo);
  const moonPlat = new THREE.Mesh(moonPlatGeo, moonMat);
  moonPlat.position.set(nmmX, nmmY - 1.0, nmmZ);
  root.add(moonPlat);
  buildKiosk(nmmX, nmmY, nmmZ, 8.0, 6.2, 6.0, 0x1e1b4b, 0xfde047, 'Night MM & BBM', -Math.PI * 0.5);

  // =========================================================================
  // 8. 35-BEE SOUTH/SOUTHWEST CLIFF TERRACE (Coconut Crab Flank + Cave, Spirit Bear, Petal Shop Cave, Extreme MM, Wind Shrine + Nectar Condenser)
  // =========================================================================
  const [crabX, crabY, crabZ] = lmPos('coconut_crab_plate', [-80.68, 61.71, 154.57]);
  const cocoCave = new THREE.Mesh(caveBodyGeo, caveMat);
  cocoCave.position.set(crabX + 6.0, crabY + 5.25, crabZ);
  const cocoHole = new THREE.Mesh(caveMouthGeo, tunnelHoleMat);
  cocoHole.position.set(crabX + 4.8, crabY + 3.8, crabZ);
  root.add(cocoCave, cocoHole);

  const [spBearX, spBearY, spBearZ] = lmPos('spirit_bear', [-245.0, 76.0, 155.0]);
  const spiritBear = createBlockyBearMesh('spirit', 1.9, castShadow, bag);
  spiritBear.position.set(spBearX, spBearY, spBearZ);
  spiritBear.rotation.y = Math.PI * 0.85;
  root.add(spiritBear);

  // Petal Shop Cave alcove beside Spirit Bear
  const [petX, petY, petZ] = lmPos('petal_shop', [-230.0, 74.0, 185.0]);
  const petalCaveMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.7 });
  bag.materials.push(petalCaveMat);
  const petalArch = new THREE.Mesh(caveBodyGeo, petalCaveMat);
  petalArch.position.set(petX, petY + 5.25, petZ);
  const petalMouth = new THREE.Mesh(caveMouthGeo, tunnelHoleMat);
  petalMouth.position.set(petX, petY + 3.8, petZ - 0.6);
  root.add(petalArch, petalMouth);

  const [emmX, emmY, emmZ] = lmPos('extreme_mm', [-320.0, 120.0, 185.0]);
  buildKiosk(emmX, emmY, emmZ, 8.8, 6.8, 6.2, 0x991b1b, 0xfacc15, 'Extreme MM', -Math.PI * 0.5);

  // Wind Shrine + Nectar Condenser ridge west of Pepper Patch
  const [wsX, wsY, wsZ] = lmPos('wind_shrine', [-465.0, 128.0, 185.0]);
  const shrineWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const shrineCyanMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
  });
  bag.materials.push(shrineWhiteMat, shrineCyanMat);

  const shrineBaseGeo = new THREE.CylinderGeometry(8.5, 9.6, 1.8, 12);
  const shrinePillarGeo = new THREE.BoxGeometry(1.9, 11.2, 1.9);
  const shrineRoofGeo = new THREE.ConeGeometry(11.2, 5.2, 4);
  shrineRoofGeo.rotateY(Math.PI / 4);
  const chimeGeo = new THREE.CylinderGeometry(0.95, 0.95, 4.6, 10);
  bag.geometries.push(shrineBaseGeo, shrinePillarGeo, shrineRoofGeo, chimeGeo);

  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(wsX, wsY, wsZ);
  const sBase = new THREE.Mesh(shrineBaseGeo, shrineWhiteMat);
  sBase.position.y = 0.9;
  sBase.receiveShadow = true;
  shrineGroup.add(sBase);
  for (const [px, pz] of [
    [-4.8, -4.8],
    [4.8, -4.8],
    [-4.8, 4.8],
    [4.8, 4.8],
  ]) {
    const p = new THREE.Mesh(shrinePillarGeo, shrineWhiteMat);
    p.position.set(px, 7.2, pz);
    p.castShadow = castShadow;
    shrineGroup.add(p);
  }
  const sRoof = new THREE.Mesh(shrineRoofGeo, goldAccentMat);
  sRoof.position.y = 15.2;
  const chime = new THREE.Mesh(chimeGeo, shrineCyanMat);
  chime.position.y = 8.0;
  shrineGroup.add(sRoof, chime);
  root.add(shrineGroup);
  buildKiosk(wsX + 2.0, wsY, wsZ - 18.0, 6.8, 5.8, 5.6, 0x0369a1, 0xfde047, 'Nectar Cond.', Math.PI * 0.5);
}

/**
 * Builds an isolated, self-contained placeholder stub room for a canonical sub-place
 * (`hive_hub_sub`, `retro_swarm_sub`, or `gummy_lair_sub`), including placeholder field beds
 * and a glowing Return-to-Mountain exit portal at `subPlace.roomReturnPortal`.
 */
export function buildSubPlaceRoom(
  subPlace: SubPlaceDef,
  bag: ProceduralAssetBag,
  castShadow: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.visible = false;

  const span = subPlace.roomHalfExtent * 2;
  const floorMat = new THREE.MeshStandardMaterial({ color: subPlace.floorColor, roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: subPlace.wallColor, roughness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 });
  const portalGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  bag.materials.push(floorMat, wallMat, trimMat, portalGlowMat);

  const floorGeo = new THREE.BoxGeometry(span, 2.0, span);
  const wallNSGeo = new THREE.BoxGeometry(span + 2.0, 12.0, 2.0);
  const wallEWGeo = new THREE.BoxGeometry(2.0, 12.0, span);
  bag.geometries.push(floorGeo, wallNSGeo, wallEWGeo);

  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(0, -1.0, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const wallN = new THREE.Mesh(wallNSGeo, wallMat);
  wallN.position.set(0, 6.0, -subPlace.roomHalfExtent);
  const wallS = new THREE.Mesh(wallNSGeo, wallMat);
  wallS.position.set(0, 6.0, subPlace.roomHalfExtent);
  const wallW = new THREE.Mesh(wallEWGeo, wallMat);
  wallW.position.set(-subPlace.roomHalfExtent, 6.0, 0);
  const wallE = new THREE.Mesh(wallEWGeo, wallMat);
  wallE.position.set(subPlace.roomHalfExtent, 6.0, 0);
  group.add(wallN, wallS, wallW, wallE);

  // Room banner sign above the North wall
  const bannerTex = createSignTexture(subPlace.name, '#0f172a', '#fef08a', 512, 96, 44);
  bag.textures.push(bannerTex);
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: bannerTex });
  bag.materials.push(bannerMat);
  const bannerGeo = new THREE.BoxGeometry(32.0, 5.2, 0.8);
  bag.geometries.push(bannerGeo);
  const banner = new THREE.Mesh(bannerGeo, [
    trimMat,
    trimMat,
    trimMat,
    trimMat,
    bannerMat,
    trimMat,
  ]);
  banner.position.set(0, 15.0, -subPlace.roomHalfExtent + 1.4);
  group.add(banner);

  // Placeholder field beds for sub-places with canonical fields (Hive Hub + Retro Swarm)
  for (const fieldStub of subPlace.fieldStubs) {
    const fMat = new THREE.MeshStandardMaterial({ color: fieldStub.accentColor, roughness: 0.72 });
    const fSignTex = createSignTexture(
      `${fieldStub.name} (${fieldStub.flowerCount})`,
      '#1e293b',
      '#ffffff',
      320,
      64,
      24,
    );
    bag.textures.push(fSignTex);
    const fSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: fSignTex });
    bag.materials.push(fMat, fSignMat);

    const fGeo = new THREE.BoxGeometry(fieldStub.width, 0.45, fieldStub.depth);
    const fSignGeo = new THREE.BoxGeometry(14.0, 2.6, 0.4);
    bag.geometries.push(fGeo, fSignGeo);

    const bed = new THREE.Mesh(fGeo, fMat);
    bed.position.set(fieldStub.offsetX, 0.22, fieldStub.offsetZ);
    bed.receiveShadow = true;
    const fSign = new THREE.Mesh(fSignGeo, [trimMat, trimMat, trimMat, trimMat, fSignMat, trimMat]);
    fSign.position.set(fieldStub.offsetX, 3.8, fieldStub.offsetZ - fieldStub.depth * 0.5 - 1.5);
    group.add(bed, fSign);
  }

  // Gummy Bear's Lair iconic pink throne & Glue Dispenser centerpiece
  if (subPlace.id === 'gummy_lair_sub') {
    const gummyPedMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 });
    const glueMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.25 });
    bag.materials.push(gummyPedMat, glueMat);
    const throneGeo = new THREE.BoxGeometry(12.0, 4.0, 10.0);
    const glueGeo = new THREE.CylinderGeometry(2.6, 3.0, 6.5, 14);
    bag.geometries.push(throneGeo, glueGeo);
    const throne = new THREE.Mesh(throneGeo, gummyPedMat);
    throne.position.set(0, 2.0, -14.0);
    const gummyBear = createBlockyBearMesh('spirit', 2.0, castShadow, bag);
    gummyBear.position.set(0, 4.0, -14.0);
    const glueDisp = new THREE.Mesh(glueGeo, glueMat);
    glueDisp.position.set(-14.0, 3.25, -8.0);
    group.add(throne, gummyBear, glueDisp);
  }

  // Return-to-Mountain glowing exit portal at subPlace.roomReturnPortal
  const ret = subPlace.roomReturnPortal;
  const retGroup = new THREE.Group();
  retGroup.position.set(ret.x, ret.y, ret.z);
  const retTex = createSignTexture('Return to Mountain', '#0f172a', '#7dd3fc', 320, 64, 28);
  bag.textures.push(retTex);
  const retSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: retTex });
  bag.materials.push(retSignMat);
  const retRingGeo = new THREE.TorusGeometry(4.2, 0.72, 10, 24);
  const retDiscGeo = new THREE.CircleGeometry(3.6, 20);
  const retSignGeo = new THREE.BoxGeometry(11.0, 2.2, 0.45);
  bag.geometries.push(retRingGeo, retDiscGeo, retSignGeo);

  const retRing = new THREE.Mesh(retRingGeo, trimMat);
  retRing.position.y = 5.2;
  retRing.castShadow = castShadow;
  const retDisc = new THREE.Mesh(retDiscGeo, portalGlowMat);
  retDisc.position.y = 5.2;
  const retSign = new THREE.Mesh(retSignGeo, [trimMat, trimMat, trimMat, trimMat, retSignMat, trimMat]);
  retSign.position.set(0, 10.6, 0);
  retSign.rotation.y = Math.PI;
  retGroup.add(retRing, retDisc, retSign);
  group.add(retGroup);

  return group;
}
