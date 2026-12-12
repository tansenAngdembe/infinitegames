export type RenderQuality = "low" | "medium" | "high";

export interface DeviceRenderProfile {
  quality: RenderQuality;
  webglSupported: boolean;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  particleScale: number;
  antialias: boolean;
  reducedMotion: boolean;
}

let cachedWebglSupport: boolean | null = null;

export function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    cachedWebglSupport = Boolean(gl);
    return cachedWebglSupport;
  } catch {
    cachedWebglSupport = false;
    return false;
  }
}

export function getDeviceRenderProfile(): DeviceRenderProfile {
  if (typeof window === "undefined") {
    return {
      quality: "medium",
      webglSupported: true,
      maxDpr: 1.5,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      particleScale: 0.8,
      antialias: true,
      reducedMotion: false,
    };
  }

  const webglSupported = detectWebGLSupport();
  const reducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)"
  ).matches ?? false;

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  const isSmallScreen = window.innerWidth < 640;

  let quality: RenderQuality = "high";
  if (cores <= 2 || mem <= 2) {
    quality = "low";
  } else if (isSmallScreen || cores <= 4 || mem <= 4) {
    quality = "medium";
  }

  if (quality === "low") {
    return {
      quality,
      webglSupported,
      maxDpr: 1.25,
      shadowsEnabled: false,
      shadowMapSize: 512,
      particleScale: reducedMotion ? 0.25 : 0.45,
      antialias: false,
      reducedMotion,
    };
  }

  if (quality === "medium") {
    return {
      quality,
      webglSupported,
      maxDpr: 1.6,
      shadowsEnabled: true,
      shadowMapSize: 1024,
      particleScale: reducedMotion ? 0.35 : 0.75,
      antialias: true,
      reducedMotion,
    };
  }

  return {
    quality,
    webglSupported,
    maxDpr: 2,
    shadowsEnabled: true,
    shadowMapSize: 1536,
    particleScale: reducedMotion ? 0.45 : 1.0,
    antialias: true,
    reducedMotion,
  };
}
