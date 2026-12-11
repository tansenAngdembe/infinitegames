import * as THREE from "three";

export interface SciFiTextureSet {
  floorMap: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  screenMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function configureTile(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates realistic, tileable procedural PBR textures (albedo, bump, roughness,
 * and holographic diagnostic displays) for AAA spacecraft interiors with zero external downloads.
 */
export function createSciFiTextures(baseFloorHex: string, baseWallHex: string, accentHex: string): SciFiTextureSet {
  // 1. Industrial Metallic Floor Plates + Bolted Seams + Grate Ribs
  const [fc, fctx] = makeCanvas(512, 512);
  fctx.fillStyle = baseFloorHex;
  fctx.fillRect(0, 0, 512, 512);

  // Brushed metal streaks
  for (let i = 0; i < 600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    fctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.06)";
    fctx.fillRect(x, y, 48, 2);
  }

  // Heavy panel seams (2x2 plates per tile)
  fctx.strokeStyle = "rgba(0,0,0,0.55)";
  fctx.lineWidth = 6;
  fctx.strokeRect(3, 3, 250, 250);
  fctx.strokeRect(259, 3, 250, 250);
  fctx.strokeRect(3, 259, 250, 250);
  fctx.strokeRect(259, 259, 250, 250);

  // Subtle metallic highlight edges
  fctx.strokeStyle = "rgba(255,255,255,0.08)";
  fctx.lineWidth = 2;
  fctx.strokeRect(8, 8, 240, 240);
  fctx.strokeRect(264, 264, 240, 240);

  // Recessed floor grate slots on top-right & bottom-left quadrants
  fctx.fillStyle = "rgba(4,8,16,0.65)";
  for (let gx = 276; gx < 490; gx += 18) {
    fctx.fillRect(gx, 24, 9, 210);
  }
  for (let gy = 276; gy < 490; gy += 18) {
    fctx.fillRect(24, gy, 210, 9);
  }

  // Corner bolts
  fctx.fillStyle = "rgba(200,220,255,0.22)";
  for (const [bx, by] of [
    [18, 18], [238, 18], [18, 238], [238, 238],
    [274, 274], [494, 274], [274, 494], [494, 494],
  ]) {
    fctx.beginPath();
    fctx.arc(bx, by, 4, 0, Math.PI * 2);
    fctx.fill();
  }

  // 2. Floor Roughness Map (scuffed matte patches + smoother metal edges)
  const [rc, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = "#8A8A8A";
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const x = (i * 61) % 256;
    const y = (i * 89) % 256;
    const w = 12 + (i % 28);
    rctx.fillStyle = i % 3 === 0 ? "#555555" : "#B0B0B0";
    rctx.fillRect(x, y, w, 4);
  }

  // 3. Ribbed Sci-Fi Bulkhead Wall Panels
  const [wc, wctx] = makeCanvas(512, 512);
  wctx.fillStyle = baseWallHex;
  wctx.fillRect(0, 0, 512, 512);

  // Horizontal armor ribs
  for (let y = 0; y < 512; y += 64) {
    wctx.fillStyle = "rgba(0,0,0,0.28)";
    wctx.fillRect(0, y, 512, 6);
    wctx.fillStyle = "rgba(255,255,255,0.06)";
    wctx.fillRect(0, y + 6, 512, 2);
  }
  // Vertical recessed panel seams & access hatch
  wctx.strokeStyle = "rgba(0,0,0,0.5)";
  wctx.lineWidth = 5;
  wctx.strokeRect(24, 96, 200, 280);
  wctx.strokeRect(288, 96, 200, 280);
  // Subtle industrial caution stripe along lower wall dado
  wctx.fillStyle = "rgba(0,0,0,0.45)";
  wctx.fillRect(0, 448, 512, 22);
  wctx.fillStyle = accentHex;
  for (let x = -32; x < 544; x += 48) {
    wctx.beginPath();
    wctx.moveTo(x, 470);
    wctx.lineTo(x + 18, 470);
    wctx.lineTo(x + 32, 448);
    wctx.lineTo(x + 14, 448);
    wctx.closePath();
    wctx.fill();
  }

  // 4. Wall Bump Map
  const [bc, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 256, 256);
  bctx.strokeStyle = "#202020";
  bctx.lineWidth = 4;
  bctx.strokeRect(12, 48, 100, 140);
  bctx.strokeRect(144, 48, 100, 140);

  // 5. Diagnostic Sci-Fi Monitor Screen Texture
  const [sc, sctx] = makeCanvas(256, 128);
  sctx.fillStyle = "#061322";
  sctx.fillRect(0, 0, 256, 128);
  sctx.strokeStyle = accentHex;
  sctx.lineWidth = 3;
  sctx.strokeRect(6, 6, 244, 116);
  // Waveform
  sctx.beginPath();
  for (let x = 16; x < 160; x += 6) {
    const y = 64 + Math.sin(x * 0.12) * 22;
    if (x === 16) sctx.moveTo(x, y);
    else sctx.lineTo(x, y);
  }
  sctx.stroke();
  // Telemetry bars
  sctx.fillStyle = accentHex;
  for (let i = 0; i < 5; i++) {
    sctx.fillRect(174, 24 + i * 18, 22 + ((i * 17) % 42), 10);
  }

  const floorMap = configureTile(new THREE.CanvasTexture(fc), 5, 5, true);
  const floorRoughness = configureTile(new THREE.CanvasTexture(rc), 5, 5, false);
  const wallMap = configureTile(new THREE.CanvasTexture(wc), 4, 1.5, true);
  const wallBump = configureTile(new THREE.CanvasTexture(bc), 4, 1.5, false);
  const screenMap = new THREE.CanvasTexture(sc);
  screenMap.colorSpace = THREE.SRGBColorSpace;
  screenMap.needsUpdate = true;

  return {
    floorMap,
    floorRoughness,
    wallMap,
    wallBump,
    screenMap,
    dispose: () => {
      floorMap.dispose();
      floorRoughness.dispose();
      wallMap.dispose();
      wallBump.dispose();
      screenMap.dispose();
    },
  };
}
