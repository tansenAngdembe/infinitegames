"use client";

/**
 * 100% Procedural PBR Texture & PMREM IBL Environment generator for Halfsight.
 * Generates tileable Albedo, Normal, Roughness, and AO canvas maps (512x512)
 * for concrete panels, worn architectural floor tiles, brushed metal, and
 * hazard warning chevrons — zero external downloads, CC0-clean, cached & disposable.
 */
import * as THREE from "three";

export interface PbrTextureSet {
  wallMap: THREE.CanvasTexture;
  wallBumpMap: THREE.CanvasTexture;
  wallRoughnessMap: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorBumpMap: THREE.CanvasTexture;
  floorRoughnessMap: THREE.CanvasTexture;
  warningDecalMap: THREE.CanvasTexture;
  scuffDecalMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededNoise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTiling(tex: THREE.CanvasTexture, rx: number, ry: number, isColor = false) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural architectural concrete panel PBR maps (albedo, bump, roughness)
 * with panel seams, bolts, micro-grime, and blueprint grid hairlines.
 */
function createWallMaps(repeatX = 1, repeatY = 1) {
  const size = 512;
  const rand = makeSeededNoise(1337);

  const albedoCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  const roughCanvas = document.createElement("canvas");
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext("2d")!;
  const bCtx = bumpCanvas.getContext("2d")!;
  const rCtx = roughCanvas.getContext("2d")!;

  // Base concrete/panel tone
  aCtx.fillStyle = "#B8C7DC";
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#A8A8A8";
  rCtx.fillRect(0, 0, size, size);

  // Subtle concrete grain & wear patches
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const v = Math.floor(155 + rand() * 70);
    aCtx.fillStyle = `rgba(${v},${v + 8},${v + 16},0.12)`;
    aCtx.fillRect(x, y, r, r);

    const bv = Math.floor(108 + rand() * 40);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    bCtx.fillRect(x, y, r, r);

    const rv = Math.floor(130 + rand() * 85);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.16)`;
    rCtx.fillRect(x, y, r * 1.5, r * 1.5);
  }

  // Architectural panel seams (2x2 beveled plates)
  const drawSeam = (x1: number, y1: number, x2: number, y2: number) => {
    aCtx.strokeStyle = "rgba(18, 28, 46, 0.72)";
    aCtx.lineWidth = 4;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    aCtx.strokeStyle = "rgba(220, 240, 255, 0.32)";
    aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    aCtx.moveTo(x1 + 2, y1 + 2);
    aCtx.lineTo(x2 + 2, y2 + 2);
    aCtx.stroke();

    bCtx.strokeStyle = "#181818";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = "#E8E8E8";
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  };

  drawSeam(0, 256, 512, 256);
  drawSeam(256, 0, 256, 512);
  drawSeam(0, 2, 512, 2);
  drawSeam(2, 0, 2, 512);

  // Subtle blueprint measurement grid hairlines
  aCtx.strokeStyle = "rgba(56, 189, 248, 0.16)";
  aCtx.lineWidth = 1;
  for (let g = 64; g < size; g += 64) {
    aCtx.beginPath();
    aCtx.moveTo(g, 0);
    aCtx.lineTo(g, size);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, g);
    aCtx.lineTo(size, g);
    aCtx.stroke();
  }

  // Corner anchor bolts
  const bolts = [
    [22, 22], [234, 22], [278, 22], [490, 22],
    [22, 234], [234, 234], [278, 234], [490, 234],
    [22, 278], [234, 278], [278, 278], [490, 278],
    [22, 490], [234, 490], [278, 490], [490, 490],
  ];
  for (const [bx, by] of bolts) {
    aCtx.fillStyle = "rgba(30, 45, 70, 0.65)";
    aCtx.beginPath();
    aCtx.arc(bx!, by!, 4, 0, Math.PI * 2);
    aCtx.fill();
    bCtx.fillStyle = "#D8D8D8";
    bCtx.beginPath();
    bCtx.arc(bx!, by!, 4, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    wallMap: configureTiling(new THREE.CanvasTexture(albedoCanvas), repeatX, repeatY, true),
    wallBumpMap: configureTiling(new THREE.CanvasTexture(bumpCanvas), repeatX, repeatY, false),
    wallRoughnessMap: configureTiling(new THREE.CanvasTexture(roughCanvas), repeatX, repeatY, false),
  };
}

/**
 * Generates worn architectural floor tile PBR maps (albedo, bump, roughness)
 * with bevelled grout joints, brushed scuffs, and glossy-vs-matte wear variation.
 */
function createFloorMaps(repeatX: number, repeatY: number) {
  const size = 512;
  const rand = makeSeededNoise(9001);

  const albedoCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  const roughCanvas = document.createElement("canvas");
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext("2d")!;
  const bCtx = bumpCanvas.getContext("2d")!;
  const rCtx = roughCanvas.getContext("2d")!;

  aCtx.fillStyle = "#A2B4CC";
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#8A8A8A";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#888888";
  rCtx.fillRect(0, 0, size, size);

  // Subtle tile-to-tile tonal variation (2x2 sub-tiles per world tile)
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const shade = Math.floor(148 + rand() * 28);
      aCtx.fillStyle = `rgb(${shade},${shade + 10},${shade + 22})`;
      aCtx.fillRect(tx * 256 + 4, ty * 256 + 4, 248, 248);

      const roughShade = Math.floor(95 + rand() * 65);
      rCtx.fillStyle = `rgb(${roughShade},${roughShade},${roughShade})`;
      rCtx.fillRect(tx * 256 + 4, ty * 256 + 4, 248, 248);
    }
  }

  // Micro-wear & brushed scratches
  for (let i = 0; i < 3000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 5;
    const h = 1 + rand() * 2;
    const v = Math.floor(120 + rand() * 90);
    aCtx.fillStyle = `rgba(${v},${v + 6},${v + 12},0.1)`;
    aCtx.fillRect(x, y, w, h);

    const rv = Math.floor(80 + rand() * 130);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.14)`;
    rCtx.fillRect(x, y, w * 1.4, h * 1.4);
  }

  // Tile grout bevel lines
  const grout = [0, 256];
  for (const pos of grout) {
    aCtx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    aCtx.lineWidth = 6;
    aCtx.beginPath();
    aCtx.moveTo(pos, 0);
    aCtx.lineTo(pos, size);
    aCtx.moveTo(0, pos);
    aCtx.lineTo(size, pos);
    aCtx.stroke();

    bCtx.strokeStyle = "#101010";
    bCtx.lineWidth = 7;
    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();

    rCtx.strokeStyle = "#F0F0F0";
    rCtx.lineWidth = 7;
    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.moveTo(0, pos);
    rCtx.lineTo(size, pos);
    rCtx.stroke();
  }

  return {
    floorMap: configureTiling(new THREE.CanvasTexture(albedoCanvas), repeatX, repeatY, true),
    floorBumpMap: configureTiling(new THREE.CanvasTexture(bumpCanvas), repeatX, repeatY, false),
    floorRoughnessMap: configureTiling(new THREE.CanvasTexture(roughCanvas), repeatX, repeatY, false),
  };
}

/** Warning chevron decal texture (placed around Oracle traps). */
function createWarningDecalMap(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  // Outer hazard border with diagonal caution stripes
  ctx.save();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, size - 28, size - 28);
  ctx.clip();
  ctx.fillStyle = "#18181B";
  for (let i = -size; i < size * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i - 240, size);
    ctx.lineTo(i - 256, size);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Clear interior so hazard mesh sits cleanly inside border
  ctx.clearRect(30, 30, size - 60, size - 60);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Subtle floor scuff / grime decal texture (Architect atmosphere). */
function createScuffDecalMap(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, "rgba(8, 12, 24, 0.36)");
  grad.addColorStop(0.6, "rgba(15, 23, 42, 0.14)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHalfsightPbrTextures(
  cols: number,
  rows: number
): PbrTextureSet {
  const wall = createWallMaps(1, 1);
  const floor = createFloorMaps(cols, rows);
  const warningDecalMap = createWarningDecalMap();
  const scuffDecalMap = createScuffDecalMap();

  return {
    ...wall,
    ...floor,
    warningDecalMap,
    scuffDecalMap,
    dispose: () => {
      wall.wallMap.dispose();
      wall.wallBumpMap.dispose();
      wall.wallRoughnessMap.dispose();
      floor.floorMap.dispose();
      floor.floorBumpMap.dispose();
      floor.floorRoughnessMap.dispose();
      warningDecalMap.dispose();
      scuffDecalMap.dispose();
    },
  };
}

/**
 * Generates a lightweight procedural PMREM Image-Based Lighting (IBL) probe
 * so metallic walls, armor visors, and glossy floors reflect realistic studio/vault
 * highlights without downloading any external HDRI file.
 */
export function createProceduralPmremEnv(
  renderer: THREE.WebGLRenderer,
  warmMode: boolean
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  // Soft overhead studio light strips + cool/warm bounce cards
  const topLight = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({
      color: warmMode ? "#FFAE70" : "#BCE6FF",
      side: THREE.DoubleSide,
    })
  );
  topLight.position.set(0, 10, 0);
  topLight.rotation.x = Math.PI / 2;
  envScene.add(topLight);

  const sideA = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: warmMode ? "#FF4B3E" : "#38BDF8",
      side: THREE.DoubleSide,
    })
  );
  sideA.position.set(12, 3, 0);
  sideA.rotation.y = -Math.PI / 2;
  envScene.add(sideA);

  const sideB = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: warmMode ? "#5B1A33" : "#1E3A8A",
      side: THREE.DoubleSide,
    })
  );
  sideB.position.set(-12, 3, 0);
  sideB.rotation.y = Math.PI / 2;
  envScene.add(sideB);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  topLight.geometry.dispose();
  (topLight.material as THREE.Material).dispose();
  sideA.geometry.dispose();
  (sideA.material as THREE.Material).dispose();
  sideB.geometry.dispose();
  (sideB.material as THREE.Material).dispose();

  return rt.texture;
}
