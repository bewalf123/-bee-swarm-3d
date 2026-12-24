import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Three.js 0.188+ removed PCFSoftShadowMap (deprecated since r186) in favor of
 * PCFShadowMap, which provides the equivalent PCF shadow filtering without warnings.
 */
export const DEFAULT_SHADOW_MAP_TYPE: THREE.ShadowMapType = THREE.PCFShadowMap;

export interface RendererContext {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  envTexture: THREE.Texture;
  dispose: () => void;
}

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  }
}

export function createGameRenderer(
  container: HTMLElement,
  scene: THREE.Scene,
  onContextLost?: () => void,
  onContextRestored?: () => void,
): RendererContext {
  const isSoftwareGl = detectSoftwareWebGL();
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = DEFAULT_SHADOW_MAP_TYPE;

  const width = Math.max(1, container.clientWidth || window.innerWidth);
  const height = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(width, height);

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.dataset.testid = 'game-canvas';
  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  const envTexture = envTarget.texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.35;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onContextLost?.();
  };
  const handleContextRestored = () => {
    onContextRestored?.();
  };

  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener(
    'webglcontextrestored',
    handleContextRestored,
  );

  const dispose = () => {
    renderer.domElement.removeEventListener(
      'webglcontextlost',
      handleContextLost,
    );
    renderer.domElement.removeEventListener(
      'webglcontextrestored',
      handleContextRestored,
    );
    envTarget.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    isSoftwareGl,
    envTexture,
    dispose,
  };
}
