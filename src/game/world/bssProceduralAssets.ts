import * as THREE from 'three';

export interface CubeBeeRig {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
}

export type CubeBeeVariant =
  | 'basic'
  | 'brave'
  | 'bucko'
  | 'honey'
  | 'lion'
  | 'windy'
  | 'riley';

export type BlockyBearVariant =
  | 'black'
  | 'noob'
  | 'panda'
  | 'mother'
  | 'brown'
  | 'science'
  | 'polar'
  | 'dapper'
  | 'spirit'
  | 'onett';

export interface ProceduralAssetBag {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

/**
 * Bright lush emerald/lime Roblox-stud grass texture matching original Bee Swarm Simulator.
 */
export function createBssGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4cb83a';
    ctx.fillRect(0, 0, size, size);

    const tile = 64;
    for (let gx = 0; gx < 4; gx++) {
      for (let gy = 0; gy < 4; gy++) {
        const checker = (gx + gy) % 2 === 0;
        ctx.fillStyle = checker ? '#51be3e' : '#48b336';
        ctx.fillRect(gx * tile, gy * tile, tile, tile);

        ctx.strokeStyle = 'rgba(26, 98, 20, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx * tile + 0.75, gy * tile + 0.75, tile - 1.5, tile - 1.5);

        // Classic subtle Roblox stud circle per 1x1 stud cell (2x2 per tile)
        const sub = tile / 2;
        for (let sx = 0; sx < 2; sx++) {
          for (let sy = 0; sy < 2; sy++) {
            const cx = gx * tile + sx * sub + sub * 0.5;
            const cy = gy * tile + sy * sub + sub * 0.5;
            const r = 7.2;

            ctx.fillStyle = 'rgba(24, 92, 18, 0.14)';
            ctx.beginPath();
            ctx.arc(cx + 1.1, cy + 1.2, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = checker ? '#57c644' : '#4ebb3c';
            ctx.beginPath();
            ctx.arc(cx, cy, r - 0.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(cx - 0.6, cy - 0.6, r - 1.5, Math.PI * 0.9, Math.PI * 1.85);
            ctx.stroke();
          }
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Neutral toy-plastic Roblox Classic Stud surface texture that multiplies cleanly onto
 * any colored MeshStandardMaterial (yellow ramps, blue ramps, cliffs, walls, hives).
 */
export function createRobloxStudTexture(
  maxAnisotropy: number,
  repeatX = 4,
  repeatY = 4,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f2f3f5';
    ctx.fillRect(0, 0, size, size);

    const cell = 32;
    for (let gx = 0; gx < 4; gx++) {
      for (let gy = 0; gy < 4; gy++) {
        const x = gx * cell;
        const y = gy * cell;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

        const cx = x + cell * 0.5;
        const cy = y + cell * 0.5;
        const r = 8.4;

        // Soft bottom-right stud shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.beginPath();
        ctx.arc(cx + 1.2, cy + 1.3, r, 0, Math.PI * 2);
        ctx.fill();

        // Raised stud cap
        ctx.fillStyle = '#fafafa';
        ctx.beginPath();
        ctx.arc(cx, cy, r - 0.8, 0, Math.PI * 2);
        ctx.fill();

        // Top-left plastic highlight crescent
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx - 0.6, cy - 0.6, r - 2.0, Math.PI * 0.9, Math.PI * 1.85);
        ctx.stroke();

        // Inner stud rim
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 0.9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Iconic BSS circular white interaction pad with thick saturated border ring and optional bold number/label.
 */
export function createRingPadTexture(
  ringHex: string,
  labelText = '',
  fillHex = '#ffffff',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.5;

    // Outer dark crisp outline
    ctx.fillStyle = 'rgba(24, 28, 36, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();

    // Thick colored ring
    ctx.fillStyle = ringHex;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    // Glossy white inner disc
    ctx.fillStyle = fillHex;
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fill();

    if (labelText) {
      ctx.fillStyle = ringHex;
      const fontSize = labelText.length <= 2 ? 96 : labelText.length <= 5 ? 52 : 34;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, cx, cy + 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Checkered square-tile field bed texture for flower field plots.
 */
export function createFieldGridTexture(
  accentHex: string,
  maxAnisotropy: number,
  repeatX = 2,
  repeatY = 2,
  secondaryHex?: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cell = 32;
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        const alt = (gx + gy) % 2 === 0;
        ctx.fillStyle = alt ? '#49bc36' : '#3dad2c';
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
        ctx.strokeStyle = 'rgba(26, 84, 18, 0.30)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx * cell + 0.5, gy * cell + 0.5, cell - 1, cell - 1);

        const cx = gx * cell + cell * 0.5;
        const cy = gy * cell + cell * 0.5;
        const useSecondary = secondaryHex && (gx * 3 + gy * 5) % 3 === 0;
        ctx.fillStyle = useSecondary ? secondaryHex : accentHex;
        const petalOffsets = [
          [-4.5, 0],
          [4.5, 0],
          [0, -4.5],
          [0, 4.5],
        ];
        for (const [ox, oy] of petalOffsets) {
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, 3.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffd600';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Crisp vertical stripes texture for Mother Bear's red/white tent and Ticket Tent awning.
 */
export function createStripedAwningTexture(
  stripeA: string,
  stripeB: string,
  stripes = 10,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Green ribbon badge emblem for Badge Bearer's Guild yellow hall (visible in 4K panorama).
 */
export function createRibbonEmblemTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e7ec3c';
    ctx.fillRect(0, 0, size, size);

    // Two trailing green ribbon tails
    ctx.fillStyle = '#539e4b';
    ctx.beginPath();
    ctx.moveTo(96, 150);
    ctx.lineTo(74, 232);
    ctx.lineTo(106, 212);
    ctx.lineTo(122, 234);
    ctx.lineTo(126, 156);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(160, 150);
    ctx.lineTo(182, 232);
    ctx.lineTo(150, 212);
    ctx.lineTo(134, 234);
    ctx.lineTo(130, 156);
    ctx.closePath();
    ctx.fill();

    // Scalloped green rosette ring
    ctx.fillStyle = '#488d42';
    ctx.beginPath();
    ctx.arc(128, 108, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d6e35c';
    ctx.beginPath();
    ctx.arc(128, 108, 42, 0, Math.PI * 2);
    ctx.fill();

    // Inner star icon
    ctx.fillStyle = '#488d42';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 28 : 13;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = 128 + Math.cos(a) * r;
      const py = 108 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Staggered 5x5 (25-slot) recessed hexagonal honeycomb face texture.
 */
export function createHiveSlabTexture(
  claimed: boolean,
  hasStarterBee: boolean,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, claimed ? '#f0d33a' : '#e0c12d');
    grad.addColorStop(0.55, claimed ? '#e8c82e' : '#d8b726');
    grad.addColorStop(1, '#c3a21e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (claimed) {
      ctx.fillStyle = '#2c2214';
      ctx.fillRect(20, 26, w - 40, 46);
      ctx.strokeStyle = '#fff59d';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 26, w - 40, 46);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('YOUR HIVE', w / 2, 50);
    }

    const cols = 5;
    const rows = 5;
    const hexR = 20;
    const stepX = hexR * 1.72;
    const stepY = hexR * 1.88;
    const startX = w / 2 - ((cols - 1) * stepX) / 2;
    const baseY = h - 38;

    const drawHex = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = startX + c * stepX;
        const stagger = c % 2 === 1 ? -stepY * 0.48 : 0;
        const cy = baseY - r * stepY + stagger;
        const isCenterBottom = r === 0 && c === 2;

        drawHex(cx, cy, hexR * 0.94);
        if (claimed && hasStarterBee && isCenterBottom) {
          ctx.fillStyle = '#b47435';
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3.2;
          ctx.stroke();

          ctx.fillStyle = '#1b2631';
          ctx.fillRect(cx - 10, cy - 9, 20, 18);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx - 6, cy - 5, 3.5, 6);
          ctx.fillRect(cx + 2.5, cy - 5, 3.5, 6);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy + 4);
          ctx.lineTo(cx, cy + 7.5);
          ctx.lineTo(cx + 4, cy + 4);
          ctx.stroke();
        } else {
          ctx.fillStyle = claimed ? '#8f751b' : '#9c8322';
          ctx.fill();
          ctx.strokeStyle = '#b89a25';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeeFaceTexture(variant: CubeBeeVariant): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (variant === 'basic') {
      ctx.fillStyle = '#1b2631';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(30, 34, 18, 32, 8);
      ctx.roundRect(80, 34, 18, 32, 8);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(46, 82);
      ctx.lineTo(64, 98);
      ctx.lineTo(82, 82);
      ctx.stroke();
    } else if (variant === 'brave') {
      ctx.fillStyle = '#d9c598';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#201812';
      ctx.fillRect(28, 46, 22, 16);
      ctx.fillRect(78, 46, 22, 16);
      ctx.strokeStyle = '#201812';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(22, 34);
      ctx.lineTo(54, 48);
      ctx.moveTo(106, 34);
      ctx.lineTo(74, 48);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(42, 88);
      ctx.lineTo(86, 88);
      ctx.stroke();
    } else if (variant === 'honey') {
      // Iconic Handsome Honey Bee face (golden yellow with smirk)
      ctx.fillStyle = '#f5c527';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#1e1b16';
      ctx.beginPath();
      ctx.ellipse(42, 46, 9, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(86, 46, 9, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(45, 42, 3, 0, Math.PI * 2);
      ctx.arc(89, 42, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3c0e';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(36, 84);
      ctx.quadraticCurveTo(64, 104, 94, 76);
      ctx.stroke();
    } else if (variant === 'lion') {
      ctx.fillStyle = '#e5a336';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#5c3214';
      ctx.fillRect(0, 0, size, 16);
      ctx.fillRect(0, 112, size, 16);
      ctx.fillStyle = '#1f160c';
      ctx.fillRect(30, 42, 18, 18);
      ctx.fillRect(80, 42, 18, 18);
      ctx.beginPath();
      ctx.moveTo(52, 72);
      ctx.lineTo(76, 72);
      ctx.lineTo(64, 86);
      ctx.closePath();
      ctx.fill();
    } else if (variant === 'windy') {
      ctx.fillStyle = '#edf6fb';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(40, 52, 12, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(88, 52, 12, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(64, 80, 16, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (variant === 'riley') {
      ctx.fillStyle = '#c82323';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(24, 42, 30, 16);
      ctx.fillRect(74, 42, 30, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(30, 46, 16, 8);
      ctx.fillRect(82, 46, 16, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(44, 88);
      ctx.lineTo(84, 82);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2155b8';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#0d1b36';
      ctx.fillRect(16, 36, 96, 26);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(22, 42, 36, 14);
      ctx.fillRect(70, 42, 36, 14);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(46, 88);
      ctx.quadraticCurveTo(64, 98, 84, 82);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BEE_PALETTES: Record<
  CubeBeeVariant,
  { front: number; stripe1: number; stripe2: number; rear: number }
> = {
  basic: { front: 0x1b2631, stripe1: 0xe7c626, stripe2: 0x1b2631, rear: 0xe7c626 },
  brave: { front: 0xd9c598, stripe1: 0x8f7448, stripe2: 0xd9c598, rear: 0x705836 },
  bucko: { front: 0x2155b8, stripe1: 0x3b82f6, stripe2: 0x17377d, rear: 0x60a5fa },
  honey: { front: 0xf5c527, stripe1: 0xd99b18, stripe2: 0x452b0d, rear: 0xf5c527 },
  lion: { front: 0xe5a336, stripe1: 0x8f4e1b, stripe2: 0xf5c869, rear: 0x8f4e1b },
  windy: { front: 0xedf6fb, stripe1: 0xc2e2f7, stripe2: 0xf8fafc, rear: 0x93c5fd },
  riley: { front: 0xc82323, stripe1: 0xef4444, stripe2: 0x7f1d1d, rear: 0xf87171 },
};

export function createCubeBeeMesh(
  variant: CubeBeeVariant,
  scale: number,
  castShadow: boolean,
  bag: ProceduralAssetBag,
): CubeBeeRig {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const faceTex = createBeeFaceTexture(variant);
  bag.textures.push(faceTex);

  const palette = BEE_PALETTES[variant];

  const frontMat = new THREE.MeshStandardMaterial({
    color: palette.front,
    roughness: 0.45,
    metalness: 0.05,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: faceTex,
    roughness: 0.42,
    metalness: 0.02,
  });
  const stripe1Mat = new THREE.MeshStandardMaterial({
    color: palette.stripe1,
    roughness: 0.42,
    metalness: 0.05,
  });
  const stripe2Mat = new THREE.MeshStandardMaterial({
    color: palette.stripe2,
    roughness: 0.45,
    metalness: 0.05,
  });
  const rearMat = new THREE.MeshStandardMaterial({
    color: palette.rear,
    roughness: 0.42,
    metalness: 0.05,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: variant === 'windy' ? 0xdbeafe : 0xa8cde0,
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.68,
  });
  bag.materials.push(frontMat, faceMat, stripe1Mat, stripe2Mat, rearMat, wingMat);

  const segFrontGeo = new THREE.BoxGeometry(1.0, 1.0, 0.36);
  const segMid1Geo = new THREE.BoxGeometry(1.0, 1.0, 0.34);
  const segMid2Geo = new THREE.BoxGeometry(1.0, 1.0, 0.34);
  const segRearGeo = new THREE.BoxGeometry(1.0, 1.0, 0.32);
  const wingGeo = new THREE.BoxGeometry(0.92, 0.05, 0.34);
  wingGeo.translate(0.46, 0, 0);
  const leftWingGeo = new THREE.BoxGeometry(0.92, 0.05, 0.34);
  leftWingGeo.translate(-0.46, 0, 0);
  bag.geometries.push(
    segFrontGeo,
    segMid1Geo,
    segMid2Geo,
    segRearGeo,
    wingGeo,
    leftWingGeo,
  );

  const segFront = new THREE.Mesh(segFrontGeo, [
    frontMat,
    frontMat,
    frontMat,
    frontMat,
    faceMat,
    frontMat,
  ]);
  segFront.position.z = 0.5;
  segFront.castShadow = castShadow;

  const segMid1 = new THREE.Mesh(segMid1Geo, stripe1Mat);
  segMid1.position.z = 0.15;
  segMid1.castShadow = castShadow;

  const segMid2 = new THREE.Mesh(segMid2Geo, stripe2Mat);
  segMid2.position.z = -0.19;
  segMid2.castShadow = castShadow;

  const segRear = new THREE.Mesh(segRearGeo, rearMat);
  segRear.position.z = -0.52;
  segRear.castShadow = castShadow;

  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.48, 0.34, 0.06);
  const leftWing = new THREE.Mesh(leftWingGeo, wingMat);
  leftWing.position.set(-0.48, 0.34, 0.06);

  group.add(segFront, segMid1, segMid2, segRear, leftWing, rightWing);
  if (scale < 3.5) {
    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 96;
    badgeCanvas.height = 96;
    const bctx = badgeCanvas.getContext('2d');
    if (bctx) {
      bctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      bctx.beginPath();
      bctx.roundRect(12, 16, 72, 64, 18);
      bctx.fill();
      bctx.strokeStyle = '#fde047';
      bctx.lineWidth = 6;
      bctx.stroke();
      bctx.fillStyle = '#ffffff';
      bctx.font = '900 42px system-ui, -apple-system, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText('1', 48, 50);
    }
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthWrite: false,
    });
    bag.textures.push(badgeTex);
    bag.materials.push(badgeMat);
    const badgeSprite = new THREE.Sprite(badgeMat);
    badgeSprite.position.set(0, 1.05, 0);
    badgeSprite.scale.set(0.68, 0.68, 1);
    group.add(badgeSprite);
  }

  return { group, leftWing, rightWing };
}

const BEAR_COLORS: Record<
  BlockyBearVariant,
  { fur: number; ear: number; torso: number; leg: number; snout: string; furHex: string }
> = {
  black: {
    fur: 0x25262b,
    ear: 0x25262b,
    torso: 0x222328,
    leg: 0x1c1d22,
    snout: '#c8a982',
    furHex: '#25262b',
  },
  noob: {
    fur: 0xf5cd30,
    ear: 0xf5cd30,
    torso: 0x2368c4,
    leg: 0x8cc63f,
    snout: '#f5cd30',
    furHex: '#f5cd30',
  },
  panda: {
    fur: 0xf5f5f5,
    ear: 0x18181b,
    torso: 0x18181b,
    leg: 0x18181b,
    snout: '#f5f5f5',
    furHex: '#f5f5f5',
  },
  mother: {
    fur: 0x8d5a3b,
    ear: 0x73472c,
    torso: 0xd94664,
    leg: 0x73472c,
    snout: '#e6ccb2',
    furHex: '#8d5a3b',
  },
  brown: {
    fur: 0x7c4d2b,
    ear: 0x623b1e,
    torso: 0x704324,
    leg: 0x5c361c,
    snout: '#d6b28b',
    furHex: '#7c4d2b',
  },
  science: {
    fur: 0xd6b88e,
    ear: 0xb89668,
    torso: 0xf8fafc,
    leg: 0x475569,
    snout: '#f0dec2',
    furHex: '#d6b88e',
  },
  polar: {
    fur: 0xf1f5f9,
    ear: 0xe2e8f0,
    torso: 0xffffff,
    leg: 0xe2e8f0,
    snout: '#e2e8f0',
    furHex: '#f1f5f9',
  },
  dapper: {
    fur: 0x9c6e46,
    ear: 0x7a5332,
    torso: 0x2e5e3e,
    leg: 0x3b2f24,
    snout: '#e0c4a4',
    furHex: '#9c6e46',
  },
  spirit: {
    fur: 0xd4eef7,
    ear: 0xaed9eb,
    torso: 0xeaf6fb,
    leg: 0xb6dfee,
    snout: '#ffffff',
    furHex: '#d4eef7',
  },
  onett: {
    fur: 0xf5d6a6,
    ear: 0xf5d6a6,
    torso: 0x1d4ed8,
    leg: 0x1e293b,
    snout: '#f5d6a6',
    furHex: '#f5d6a6',
  },
};

function createBearFaceTexture(variant: BlockyBearVariant): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = BEAR_COLORS[variant];
    ctx.fillStyle = c.furHex;
    ctx.fillRect(0, 0, size, size);

    if (variant === 'noob' || variant === 'onett') {
      ctx.fillStyle = '#1e1b16';
      ctx.beginPath();
      ctx.arc(44, 48, 6.5, 0, Math.PI * 2);
      ctx.arc(84, 48, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b16';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(64, 62, 24, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    } else if (variant === 'panda') {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(38, 50, 17, 20, -0.25, 0, Math.PI * 2);
      ctx.ellipse(90, 50, 17, 20, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(41, 46, 4, 0, Math.PI * 2);
      ctx.arc(87, 46, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.ellipse(64, 78, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(50, 96);
      ctx.lineTo(78, 96);
      ctx.stroke();
    } else {
      // Standard warm BSS Bear snout + eyes + smile (+ glasses for Science Bear)
      ctx.fillStyle = c.snout;
      ctx.beginPath();
      ctx.ellipse(64, 84, 34, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#141416';
      ctx.beginPath();
      ctx.ellipse(64, 74, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#141416';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(64, 82);
      ctx.lineTo(64, 92);
      ctx.moveTo(52, 92);
      ctx.quadraticCurveTo(64, 100, 76, 92);
      ctx.stroke();

      for (const ex of [42, 86]) {
        ctx.fillStyle = '#0e0f12';
        ctx.beginPath();
        ctx.ellipse(ex, 48, 8.5, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 3, 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      if (variant === 'science') {
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 5;
        ctx.strokeRect(24, 34, 34, 26);
        ctx.strokeRect(70, 34, 34, 26);
        ctx.beginPath();
        ctx.moveTo(58, 46);
        ctx.lineTo(70, 46);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBlockyBearMesh(
  variant: BlockyBearVariant,
  scale: number,
  castShadow: boolean,
  bag: ProceduralAssetBag,
): THREE.Group {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const faceTex = createBearFaceTexture(variant);
  bag.textures.push(faceTex);

  const c = BEAR_COLORS[variant];
  const furMat = new THREE.MeshStandardMaterial({ color: c.fur, roughness: 0.72 });
  const earMat = new THREE.MeshStandardMaterial({ color: c.ear, roughness: 0.72 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: c.torso, roughness: 0.68 });
  const legMat = new THREE.MeshStandardMaterial({ color: c.leg, roughness: 0.74 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: faceTex,
    roughness: 0.65,
  });
  bag.materials.push(furMat, earMat, torsoMat, legMat, faceMat);

  const legGeo = new THREE.BoxGeometry(0.46, 0.9, 0.48);
  const torsoGeo = new THREE.BoxGeometry(1.06, 1.05, 0.62);
  const armGeo = new THREE.BoxGeometry(0.36, 0.92, 0.42);
  const headGeo = new THREE.BoxGeometry(1.16, 0.88, 0.86);
  const earGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  earGeo.rotateX(Math.PI / 2);
  bag.geometries.push(legGeo, torsoGeo, armGeo, headGeo, earGeo);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(side * 0.28, 0.45, 0);
    leg.castShadow = castShadow;
    group.add(leg);
  }

  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.set(0, 1.42, 0);
  torso.castShadow = castShadow;
  group.add(torso);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, variant === 'panda' ? earMat : furMat);
    arm.position.set(side * 0.72, 1.4, 0);
    arm.castShadow = castShadow;
    group.add(arm);
  }

  const head = new THREE.Mesh(headGeo, [
    furMat,
    furMat,
    furMat,
    furMat,
    faceMat,
    furMat,
  ]);
  head.position.set(0, 2.38, 0);
  head.castShadow = castShadow;
  group.add(head);

  if (variant !== 'onett') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.position.set(side * 0.46, 2.86, 0);
      ear.castShadow = castShadow;
      group.add(ear);
    }
  } else {
    // Classic Onett yellow-and-black bee visor cap
    const capMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const brimGeo = new THREE.BoxGeometry(1.24, 0.16, 1.05);
    const crownGeo = new THREE.BoxGeometry(1.18, 0.42, 0.9);
    bag.materials.push(capMat);
    bag.geometries.push(brimGeo, crownGeo);
    const brim = new THREE.Mesh(brimGeo, capMat);
    brim.position.set(0, 2.86, 0.14);
    const crown = new THREE.Mesh(crownGeo, capMat);
    crown.position.set(0, 3.06, 0);
    group.add(brim, crown);
  }

  if (variant === 'polar') {
    // Chef toque hat for Polar Bear
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const hatGeo = new THREE.CylinderGeometry(0.45, 0.36, 0.75, 10);
    bag.materials.push(hatMat);
    bag.geometries.push(hatGeo);
    const hat = new THREE.Mesh(hatGeo, hatMat);
    hat.position.set(0, 3.16, 0);
    group.add(hat);
  } else if (variant === 'dapper') {
    // Dapper top hat
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const hatGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.68, 12);
    const brimGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.1, 12);
    bag.materials.push(hatMat);
    bag.geometries.push(hatGeo, brimGeo);
    const brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.set(0, 2.86, 0);
    const hat = new THREE.Mesh(hatGeo, hatMat);
    hat.position.set(0, 3.2, 0);
    group.add(brim, hat);
  }

  const bearNames: Record<BlockyBearVariant, string> = {
    black: 'Black Bear',
    noob: 'Noob Bear',
    panda: 'Panda Bear',
    mother: 'Mother Bear',
    brown: 'Brown Bear',
    science: 'Science Bear',
    polar: 'Polar Bear',
    dapper: 'Dapper Bear',
    spirit: 'Spirit Bear',
    onett: 'Onett',
  };
  const label = bearNames[variant];
  if (label) {
    const plate = createNameplateSprite(label, '#fde047', bag);
    plate.position.set(0, variant === 'polar' || variant === 'dapper' ? 4.25 : 3.75, 0);
    plate.scale.set(2.8, 0.72, 1);
    group.add(plate);
  }

  return group;
}

/**
 * Crisp dark-outlined Roblox BSS floating nameplate billboard sprite.
 */
export function createNameplateSprite(
  title: string,
  accentHex: string,
  bag: ProceduralAssetBag,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(18, 22, 30, 0.84)';
    ctx.beginPath();
    ctx.roundRect(8, 10, 304, 64, 18);
    ctx.fill();
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 160, 44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  bag.textures.push(tex);
  bag.materials.push(mat);
  return new THREE.Sprite(mat);
}

export function createSignTexture(
  text: string,
  bgHex: string,
  textHex: string,
  width = 256,
  height = 128,
  fontSize = 72,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = textHex;
    ctx.font = `bold ${fontSize}px "Fredoka", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGateBarrierTexture(
  numberText: string,
  tintRgba = 'rgba(42, 168, 56, 0.78)',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = tintRgba;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(215, 255, 210, 0.70)';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, size - 16, size - 16);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 132px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numberText, size / 2, size / 2 + 8);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLeaderboardTexture(): THREE.CanvasTexture {
  const w = 384;
  const h = 448;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#4e351a';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#f2c938';
    ctx.fillRect(14, 14, w - 28, 48);
    ctx.fillStyle = '#1b140b';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Global Top Honeymakers', w / 2, 39);

    const rows = [
      { rank: '1: HoneyKing', val: '462,201,833', bg: '#4cc9f0', fg: '#0c1d2b' },
      { rank: '2: BeeMaster', val: '284,119,420', bg: '#eab308', fg: '#1f1606' },
      { rank: '3: PollenPro', val: '192,408,900', bg: '#cbd5e1', fg: '#111827' },
      { rank: '4: CloverAce', val: '128,940,150', bg: '#6b532f', fg: '#fffbeb' },
      { rank: '5: SunScout', val: '89,412,300', bg: '#5a4526', fg: '#fffbeb' },
      { rank: '6: HiveGuard', val: '61,205,740', bg: '#6b532f', fg: '#fffbeb' },
      { rank: '7: BlueNectar', val: '42,880,110', bg: '#5a4526', fg: '#fffbeb' },
      { rank: '8: You', val: '0', bg: '#3e6b2c', fg: '#fef08a' },
    ];

    rows.forEach((row, i) => {
      const ry = 72 + i * 44;
      ctx.fillStyle = row.bg;
      ctx.fillRect(16, ry, w - 32, 38);
      ctx.fillStyle = row.fg;
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(row.rank, 26, ry + 20);
      ctx.textAlign = 'right';
      ctx.fillText(row.val, w - 26, ry + 20);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
