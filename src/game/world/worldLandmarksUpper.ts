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
import { GATE_ARCH_DIMENSIONS } from './progressionGateAccess';
import { CANNON_DEFS, TELEPORTER_DEFS, type CannonDef, type TeleporterDef } from './worldTransport';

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

  // =========================================================================
  // 2. 5-BEE TERRACE LANDMARKS (Moon Amulet Cliff, Vicious Claim, Panda Bear)
  // =========================================================================
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfacc15,
    emissiveIntensity: 0.52,
    roughness: 0.32,
  });
  const tanCliffMat = new THREE.MeshStandardMaterial({ color: 0xa69b7b, roughness: 0.9 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.85 });
  bag.materials.push(moonMat, tanCliffMat, darkStoneMat);

  // Glowing Moon Amulet crescent mounted right on the central tan cliff face (exact match to 4K panorama!)
  const moonShape = new THREE.Shape();
  moonShape.absarc(0, 0, 2.35, 0.35, Math.PI * 1.65, false);
  moonShape.absarc(0.95, 0, 1.88, Math.PI * 1.5, 0.5, true);
  const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.55, bevelEnabled: false });
  const obbyGeo = new THREE.BoxGeometry(2.6, 0.55, 1.5);
  const pedGeo = new THREE.CylinderGeometry(1.9, 2.2, 0.6, 14);
  bag.geometries.push(moonGeo, obbyGeo, pedGeo);

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(16.0, 11.4, -58.9);
  root.add(moonMesh);

  for (const [ox, oy, oz] of [
    [12.4, 6.2, -58.8],
    [14.8, 7.8, -58.8],
    [17.6, 9.2, -58.8],
  ]) {
    const step = new THREE.Mesh(obbyGeo, tanCliffMat);
    step.position.set(ox, oy, oz);
    root.add(step);
  }

  // Vicious Bee Claim dark stone monument West of Spider Field
  const viciousPed = new THREE.Mesh(pedGeo, darkStoneMat);
  viciousPed.position.set(-4.4, 4.8, -54.4);
  const spikeGeo = new THREE.ConeGeometry(0.45, 2.2, 6);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3 });
  bag.geometries.push(spikeGeo);
  bag.materials.push(spikeMat);
  const spike = new THREE.Mesh(spikeGeo, spikeMat);
  spike.position.set(-4.4, 6.2, -54.4);
  root.add(viciousPed, spike);

  // Panda Bear on East side of 5-Bee Terrace beside Bamboo Field (exact match to 4K panorama!)
  const pandaBear = createBlockyBearMesh('panda', 1.15, castShadow, bag);
  pandaBear.position.set(36.6, 4.5, -42.8);
  pandaBear.rotation.y = -0.22;
  root.add(pandaBear);

  // =========================================================================
  // 3. 10-BEE NE WING (Pro Shop, Science Bear + Yellow Cannon, White Tunnel, Dapper Bear + Retro Portal)
  // =========================================================================
  // Pro Shop (yellow & white glass building West of Pineapple Patch)
  const proGroup = new THREE.Group();
  proGroup.position.set(45.2, 9.5, -80.5);
  proGroup.rotation.y = Math.PI * 0.5;
  const proYellowMat = new THREE.MeshStandardMaterial({ color: 0xf4c724, roughness: 0.55 });
  const proWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const proSignTex = createSignTexture('Shop', '#f4c724', '#ffffff', 256, 96, 68);
  bag.textures.push(proSignTex);
  const proSignMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: proSignTex });
  bag.materials.push(proYellowMat, proWhiteMat, proSignMat);

  const proBodyGeo = new THREE.BoxGeometry(14.5, 6.8, 10.8);
  const proRoofGeo = new THREE.BoxGeometry(15.2, 1.4, 11.4);
  const proSignGeo = new THREE.BoxGeometry(8.5, 2.0, 0.35);
  bag.geometries.push(proBodyGeo, proRoofGeo, proSignGeo);

  const proBody = new THREE.Mesh(proBodyGeo, proWhiteMat);
  proBody.position.y = 3.4;
  proBody.castShadow = castShadow;
  const proRoof = new THREE.Mesh(proRoofGeo, proYellowMat);
  proRoof.position.y = 7.4;
  const proSign = new THREE.Mesh(proSignGeo, [
    proYellowMat,
    proYellowMat,
    proYellowMat,
    proYellowMat,
    proSignMat,
    proYellowMat,
  ]);
  proSign.position.set(0, 5.2, 5.55);
  proGroup.add(proBody, proRoof, proSign);
  root.add(proGroup);

  // Science Bear & Yellow Cannon directly above Blue HQ (+11.5)
  const scienceBear = createBlockyBearMesh('science', 1.15, castShadow, bag);
  scienceBear.position.set(65.5, 11.5, -48.5);
  scienceBear.rotation.y = -Math.PI * 0.35;
  root.add(scienceBear);

  // White Tunnel mouth between Pineapple and Stump Field
  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 });
  const tunnelHoleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 });
  bag.materials.push(tunnelMat, tunnelHoleMat);
  const tunnelArchGeo = new THREE.BoxGeometry(5.6, 5.2, 3.2);
  const tunnelHoleGeo = new THREE.BoxGeometry(3.4, 3.8, 3.4);
  bag.geometries.push(tunnelArchGeo, tunnelHoleGeo);
  const tunnelArch = new THREE.Mesh(tunnelArchGeo, tunnelMat);
  tunnelArch.position.set(71.4, 12.1, -80.4);
  const tunnelHole = new THREE.Mesh(tunnelHoleGeo, tunnelHoleMat);
  tunnelHole.position.set(71.4, 11.4, -80.4);
  root.add(tunnelArch, tunnelHole);

  // Dapper Bear's Shop & Retro Swarm Portal on NE Hilltop (+12.5)
  const dapperShopMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 });
  const dapperRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
  bag.materials.push(dapperShopMat, dapperRoofMat);
  const dapperBodyGeo = new THREE.BoxGeometry(16.0, 6.2, 12.0);
  const dapperRoofGeo = new THREE.BoxGeometry(17.0, 1.2, 13.0);
  bag.geometries.push(dapperBodyGeo, dapperRoofGeo);
  const dapperBody = new THREE.Mesh(dapperBodyGeo, dapperShopMat);
  dapperBody.position.set(108.0, 15.6, -104.0);
  const dapperRoof = new THREE.Mesh(dapperRoofGeo, dapperRoofMat);
  dapperRoof.position.set(108.0, 19.2, -104.0);
  root.add(dapperBody, dapperRoof);

  const dapperBear = createBlockyBearMesh('dapper', 1.15, castShadow, bag);
  dapperBear.position.set(102.0, 12.5, -96.5);
  dapperBear.rotation.y = Math.PI * 0.15;
  root.add(dapperBear);

  buildPortalRing(ctx, 89.6, 12.5, -103.6, 0x6366f1, 0x38bdf8, 'Retro Swarm', 0.25);

  // =========================================================================
  // 4. 15-BEE NW/W WING (Badge Guild, Red HQ + Scythe, Blue Cannon, Polar Bear, Werewolf Cave, Robo Bear)
  // =========================================================================
  // Badge Bearer's Guild: bright yellow hall with tall dark chimney & green ribbon emblem (iconic in 4K panorama!)
  const guildGroup = new THREE.Group();
  guildGroup.position.set(-53.5, 11.0, -48.8);
  const guildYellowMat = new THREE.MeshStandardMaterial({ color: 0xe7ec3c, roughness: 0.58 });
  const guildGreenGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa3d977,
    transparent: true,
    opacity: 0.6,
    roughness: 0.2,
  });
  const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x5c5c4a, roughness: 0.85 });
  const ribbonTex = createRibbonEmblemTexture();
  bag.textures.push(ribbonTex);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: ribbonTex });
  bag.materials.push(guildYellowMat, guildGreenGlassMat, chimneyMat, ribbonMat);

  const guildBodyGeo = new THREE.BoxGeometry(16.6, 8.2, 16.6);
  const guildChimneyGeo = new THREE.CylinderGeometry(1.15, 1.35, 11.0, 10);
  const guildGlassGeo = new THREE.BoxGeometry(0.4, 4.4, 8.2);
  bag.geometries.push(guildBodyGeo, guildChimneyGeo, guildGlassGeo);

  const guildBody = new THREE.Mesh(guildBodyGeo, [
    guildYellowMat,
    guildYellowMat,
    guildYellowMat,
    guildYellowMat,
    ribbonMat, // South-facing wall displays green ribbon crest visible from Hive Roof!
    guildYellowMat,
  ]);
  guildBody.position.y = 4.1;
  guildBody.castShadow = castShadow;
  const guildChimney = new THREE.Mesh(guildChimneyGeo, chimneyMat);
  guildChimney.position.set(-4.2, 13.0, -3.5);
  const guildGlass = new THREE.Mesh(guildGlassGeo, guildGreenGlassMat);
  guildGlass.position.set(8.4, 3.2, 0);
  guildGroup.add(guildBody, guildChimney, guildGlass);
  root.add(guildGroup);

  // Red HQ: iconic bright red barn with white pitched roof & giant scythe (left foreground of 4K panorama!)
  const redHqGroup = new THREE.Group();
  redHqGroup.position.set(-38.8, 9.5, -11.4);
  const redBarnMat = new THREE.MeshStandardMaterial({ color: 0xeb4526, roughness: 0.62 });
  const whiteRoofMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.65 });
  const darkRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.72 });
  const scytheBladeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const scytheWoodMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.8 });
  const redHqSignTex = createSignTexture('HQ', '#b91c1c', '#ffffff', 160, 96, 62);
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

  const redBodyGeo = new THREE.BoxGeometry(15.2, 6.2, 12.2);
  const redRoofHalfGeo = new THREE.BoxGeometry(16.2, 0.9, 8.6);
  const redGableGeo = new THREE.CylinderGeometry(0.1, 6.4, 4.4, 3);
  const scytheHandleGeo = new THREE.BoxGeometry(0.45, 7.6, 0.45);
  const scytheBladeGeo = new THREE.BoxGeometry(4.4, 1.3, 0.32);
  const redSignGeo = new THREE.BoxGeometry(3.2, 1.5, 0.35);
  bag.geometries.push(
    redBodyGeo,
    redRoofHalfGeo,
    redGableGeo,
    scytheHandleGeo,
    scytheBladeGeo,
    redSignGeo,
  );

  const redBody = new THREE.Mesh(redBodyGeo, redBarnMat);
  redBody.position.y = 3.1;
  redBody.castShadow = castShadow;
  const roofSlopeN = new THREE.Mesh(redRoofHalfGeo, whiteRoofMat);
  roofSlopeN.position.set(0, 8.2, -3.1);
  roofSlopeN.rotation.x = -0.62;
  const roofSlopeS = new THREE.Mesh(redRoofHalfGeo, whiteRoofMat);
  roofSlopeS.position.set(0, 8.2, 3.1);
  roofSlopeS.rotation.x = 0.62;
  const redSign = new THREE.Mesh(redSignGeo, [
    darkRedMat,
    darkRedMat,
    darkRedMat,
    darkRedMat,
    redHqSignMat,
    darkRedMat,
  ]);
  redSign.position.set(7.7, 4.2, 0);
  redSign.rotation.y = Math.PI * 0.5;

  // Oversized iconic Scythe mounted at East corner of Red HQ (visible in 4K panorama!)
  const scytheGroup = new THREE.Group();
  scytheGroup.position.set(7.8, 4.6, -4.6);
  scytheGroup.rotation.z = -0.25;
  const scytheHandle = new THREE.Mesh(scytheHandleGeo, scytheWoodMat);
  scytheHandle.position.y = 3.2;
  const scytheBlade = new THREE.Mesh(scytheBladeGeo, scytheBladeMat);
  scytheBlade.position.set(2.0, 6.6, 0);
  scytheBlade.rotation.z = -0.22;
  scytheGroup.add(scytheHandle, scytheBlade);

  const rileyRig = createCubeBeeMesh('riley', 1.45, castShadow, bag);
  rileyRig.group.position.set(4.0, 11.4, 2.2);
  rileyRig.group.rotation.y = Math.PI * 0.45;
  animatedBees.push({
    rig: rileyRig,
    baseY: 11.4,
    phase: 2.6,
    bobAmp: 0.28,
    flapSpeed: 13,
  });

  redHqGroup.add(redBody, roofSlopeN, roofSlopeS, redSign, scytheGroup, rileyRig.group);
  root.add(redHqGroup);

  // Blue Cannon is rendered at canonical (-189, 69, -310) via CANNON_DEFS above.

  // Polar Bear on +14.0 mid-cliff ledge right beside L-shaped 15->25 stone ramp
  const polarBear = createBlockyBearMesh('polar', 1.15, castShadow, bag);
  polarBear.position.set(-1.4, 14.0, -62.4);
  polarBear.rotation.y = 0.25;
  root.add(polarBear);

  // Werewolf Cave mouth between Cactus & Pumpkin
  const caveMat = new THREE.MeshStandardMaterial({ color: 0x5c5b57, roughness: 0.92 });
  bag.materials.push(caveMat);
  const caveBodyGeo = new THREE.BoxGeometry(4.8, 4.6, 3.8);
  const caveMouthGeo = new THREE.BoxGeometry(2.8, 3.2, 4.0);
  bag.geometries.push(caveBodyGeo, caveMouthGeo);
  const caveBody = new THREE.Mesh(caveBodyGeo, caveMat);
  caveBody.position.set(-4.2, 11.8, -73.4);
  const caveMouth = new THREE.Mesh(caveMouthGeo, tunnelHoleMat);
  caveMouth.position.set(-4.2, 11.1, -73.4);
  root.add(caveBody, caveMouth);

  // Robo Bear mechanical terminal West of Rose Field
  const roboMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
  const roboScreenMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.45,
  });
  bag.materials.push(roboMat, roboScreenMat);
  const roboBoxGeo = new THREE.BoxGeometry(5.6, 4.8, 4.2);
  const roboScrGeo = new THREE.BoxGeometry(3.2, 2.2, 0.3);
  bag.geometries.push(roboBoxGeo, roboScrGeo);
  const roboBox = new THREE.Mesh(roboBoxGeo, roboMat);
  roboBox.position.set(-56.5, 11.9, -26.5);
  const roboScr = new THREE.Mesh(roboScrGeo, roboScreenMat);
  roboScr.position.set(-53.6, 12.2, -26.5);
  roboScr.rotation.y = Math.PI * 0.5;
  root.add(roboBox, roboScr);

  // =========================================================================
  // 5. 20-BEE SE WING (Gummy Claim, Hive Hub Portal, Ant Field Walls)
  // =========================================================================
  const gummyMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.4 });
  bag.materials.push(gummyMat);
  const gummyGeo = new THREE.CylinderGeometry(1.8, 2.1, 1.4, 12);
  bag.geometries.push(gummyGeo);
  const gummyPed = new THREE.Mesh(gummyGeo, gummyMat);
  gummyPed.position.set(17.5, 6.2, 32.0);
  root.add(gummyPed);

  buildPortalRing(ctx, 51.6, 1.0, 38.0, 0xf59e0b, 0xfef08a, 'Hive Hub', -0.45);

  // Enclosed perimeter walls around the Ant Field challenge arena
  const antWallMat = new THREE.MeshStandardMaterial({ color: 0x5c442c, roughness: 0.88 });
  bag.materials.push(antWallMat);
  const antWallNS = new THREE.BoxGeometry(24.2, 2.4, 0.9);
  const antWallEW = new THREE.BoxGeometry(0.9, 2.4, 21.8);
  bag.geometries.push(antWallNS, antWallEW);
  const antSouth = new THREE.Mesh(antWallNS, antWallMat);
  antSouth.position.set(31.9, 2.2, 67.2);
  const antWest = new THREE.Mesh(antWallEW, antWallMat);
  antWest.position.set(20.0, 2.2, 56.7);
  const antEast = new THREE.Mesh(antWallEW, antWallMat);
  antEast.position.set(43.8, 2.2, 56.7);
  root.add(antSouth, antWest, antEast);

  // =========================================================================
  // 6. 25-BEE MOUNTAIN TOP SHOP (+ STRIPED BEE WING!) & 30-BEE ONETT PLATFORM
  // =========================================================================
  const mtShopMat = new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.68 });
  const mtGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.22,
    roughness: 0.18,
  });
  const stripeBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55 });
  const stripeGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  bag.materials.push(mtShopMat, mtGlassMat, stripeBlackMat, stripeGoldMat);

  const mtBodyGeo = new THREE.BoxGeometry(10.6, 7.6, 19.0);
  const mtGlassGeo = new THREE.BoxGeometry(0.35, 3.2, 11.5);
  bag.geometries.push(mtBodyGeo, mtGlassGeo);

  const mtBody = new THREE.Mesh(mtBodyGeo, mtShopMat);
  mtBody.position.set(14.3, 22.3, -75.5);
  mtBody.castShadow = castShadow;
  const mtGlass = new THREE.Mesh(mtGlassGeo, mtGlassMat);
  mtGlass.position.set(19.65, 22.0, -75.5);
  root.add(mtBody, mtGlass);

  // Iconic cohesive black-and-yellow striped bee-wing overhang sweeping above the 15->25 stone ramp
  const wingOverhang = new THREE.Group();
  wingOverhang.position.set(14.5, 20.6, -63.4);
  wingOverhang.rotation.z = 0.14;
  const wingBandGeo = new THREE.BoxGeometry(2.15, 0.9, 5.2);
  bag.geometries.push(wingBandGeo);
  for (let b = 0; b < 5; b++) {
    const band = new THREE.Mesh(
      wingBandGeo,
      b % 2 === 0 ? stripeBlackMat : stripeGoldMat,
    );
    band.position.set(-4.3 + b * 2.15, 0, 0);
    wingOverhang.add(band);
  }
  root.add(wingOverhang);

  // Red & Blue flanking barrier walls alongside 30-Bee Bear Gate (exact match to top-down & 4K panorama!)
  const wallRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });
  const wallBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.62 });
  bag.materials.push(wallRedMat, wallBlueMat);
  const flankWallGeo = new THREE.BoxGeometry(19.0, 9.5, 1.8);
  bag.geometries.push(flankWallGeo);

  const wallRed = new THREE.Mesh(flankWallGeo, wallRedMat);
  wallRed.position.set(5.0, 23.2, -96.8);
  const wallBlue = new THREE.Mesh(flankWallGeo, wallBlueMat);
  wallBlue.position.set(40.2, 23.2, -96.8);
  root.add(wallRed, wallBlue);

  // Dark black Void Chasm floor beneath 30-Bee Bridge & Onett's Platform
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const voidGeo = new THREE.PlaneGeometry(116, 56);
  voidGeo.rotateX(-Math.PI / 2);
  bag.materials.push(voidMat);
  bag.geometries.push(voidGeo);
  const voidFloor = new THREE.Mesh(voidGeo, voidMat);
  voidFloor.position.set(14.0, -13.9, -124.8);
  root.add(voidFloor);

  // Onett's Platform monument (white lid pedestal + Star Amulet arch + Onett NPC — ZERO flower fields!)
  const onettPedMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const onettRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  bag.materials.push(onettPedMat, onettRedMat);
  const lidGeo = new THREE.CylinderGeometry(5.2, 5.6, 0.7, 20);
  const runnerGeo = new THREE.BoxGeometry(2.6, 0.2, 12.0);
  bag.geometries.push(lidGeo, runnerGeo);
  const lid = new THREE.Mesh(lidGeo, onettPedMat);
  lid.position.set(22.6, 18.85, -136.0);
  const runner = new THREE.Mesh(runnerGeo, onettRedMat);
  runner.position.set(22.6, 18.62, -128.0);
  const onettNpc = createBlockyBearMesh('onett', 1.2, castShadow, bag);
  onettNpc.position.set(22.6, 19.2, -136.0);
  root.add(lid, runner, onettNpc);

  // =========================================================================
  // 7. 35-BEE SW WING (Coconut Cave, Spirit Bear, Wind Shrine atop Petal Cave)
  // =========================================================================
  // Coconut Cave dark archway West of Coconut Field
  const cocoCave = new THREE.Mesh(caveBodyGeo, caveMat);
  cocoCave.position.set(-39.6, 4.3, 33.5);
  const cocoHole = new THREE.Mesh(caveMouthGeo, tunnelHoleMat);
  cocoHole.position.set(-39.0, 3.6, 33.5);
  root.add(cocoCave, cocoHole);

  // Spirit Bear on Spirit Plaza (+4.5)
  const spiritBear = createBlockyBearMesh('spirit', 1.35, castShadow, bag);
  spiritBear.position.set(-46.8, 4.5, 35.0);
  spiritBear.rotation.y = Math.PI * 0.85;
  root.add(spiritBear);

  // Wind Shrine white-and-gold shrine atop Petal Shop Cave (+7.5)
  const shrineWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const shrineGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.22 });
  const shrineCyanMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
  });
  bag.materials.push(shrineWhiteMat, shrineGoldMat, shrineCyanMat);

  const shrineBaseGeo = new THREE.CylinderGeometry(4.2, 4.8, 0.9, 12);
  const shrinePillarGeo = new THREE.BoxGeometry(0.95, 5.4, 0.95);
  const shrineRoofGeo = new THREE.ConeGeometry(5.4, 2.6, 4);
  shrineRoofGeo.rotateY(Math.PI / 4);
  const chimeGeo = new THREE.CylinderGeometry(0.45, 0.45, 2.2, 10);
  bag.geometries.push(shrineBaseGeo, shrinePillarGeo, shrineRoofGeo, chimeGeo);

  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(-66.2, 7.5, 19.8);
  const sBase = new THREE.Mesh(shrineBaseGeo, shrineWhiteMat);
  sBase.position.y = 0.45;
  shrineGroup.add(sBase);
  for (const [px, pz] of [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ]) {
    const p = new THREE.Mesh(shrinePillarGeo, shrineWhiteMat);
    p.position.set(px, 3.4, pz);
    shrineGroup.add(p);
  }
  const sRoof = new THREE.Mesh(shrineRoofGeo, shrineGoldMat);
  sRoof.position.y = 7.4;
  const chime = new THREE.Mesh(chimeGeo, shrineCyanMat);
  chime.position.y = 3.8;
  shrineGroup.add(sRoof, chime);
  root.add(shrineGroup);
}
