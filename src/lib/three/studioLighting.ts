import * as THREE from "three";
import type { DeviceRenderProfile } from "./deviceCapabilities";

export interface StudioLightOptions {
  /** Scene background color */
  backgroundColor?: number;
  /** Shadow frustum half-extent */
  shadowBounds?: number;
  /** Key light position */
  keyPosition?: [number, number, number];
  /** Key light intensity */
  keyIntensity?: number;
  /** Soft fog distance [near, far] */
  fog?: [number, number];
}

/**
 * Generates a lightweight procedural studio environment reflection map via
 * PMREMGenerator so PBR materials get soft natural studio highlights without
 * downloading heavy HDRI files.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xeef2f7);

  // Soft studio overhead softbox
  const topPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  topPanel.position.set(0, 7, 0);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  // Warm key reflector card
  const warmCard = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff5e4, side: THREE.DoubleSide })
  );
  warmCard.position.set(6, 3, 5);
  warmCard.lookAt(0, 0, 0);
  envScene.add(warmCard);

  // Cool sky fill card
  const coolCard = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 6),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, side: THREE.DoubleSide })
  );
  coolCard.position.set(-6, 2.5, -4);
  coolCard.lookAt(0, 0, 0);
  envScene.add(coolCard);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  // Clean up temporary env scene geometries/materials
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });

  return renderTarget.texture;
}

/**
 * Configures consistent commercial casual-arcade studio lighting:
 * - Soft warm-to-cool hemisphere ambient fill
 * - Crisp soft-shadow key directional light
 * - Subtle cool rim light for object separation & depth
 * - Procedural studio PMREM environment reflection
 */
export function setupStudioScene(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  profile: DeviceRenderProfile,
  options: StudioLightOptions = {}
): {
  keyLight: THREE.DirectionalLight;
  envTexture: THREE.Texture;
} {
  const bg = options.backgroundColor ?? 0xf0f4f8;
  scene.background = new THREE.Color(bg);
  if (options.fog) {
    scene.fog = new THREE.Fog(bg, options.fog[0], options.fog[1]);
  }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = profile.shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const envTexture = createStudioEnvironment(renderer);
  scene.environment = envTexture;

  // Soft ambient hemisphere
  const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.92);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  // Warm key directional light casting soft studio shadows
  const [kx, ky, kz] = options.keyPosition ?? [8, 15, 10];
  const keyLight = new THREE.DirectionalLight(
    0xfffaf0,
    options.keyIntensity ?? 1.45
  );
  keyLight.position.set(kx, ky, kz);
  if (profile.shadowsEnabled) {
    const b = options.shadowBounds ?? 12;
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -b;
    keyLight.shadow.camera.right = b;
    keyLight.shadow.camera.top = b;
    keyLight.shadow.camera.bottom = -b;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.025;
  }
  scene.add(keyLight);

  // Subtle cool back-rim light to lift rounded silhouettes
  const rimLight = new THREE.DirectionalLight(0xd8e8ff, 0.55);
  rimLight.position.set(-9, 8, -8);
  scene.add(rimLight);

  return { keyLight, envTexture };
}
