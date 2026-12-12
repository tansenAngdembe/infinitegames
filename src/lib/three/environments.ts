import * as THREE from "three";
import {
  ENVIRONMENTS_BY_ID,
  type CountryEnvironmentId,
  type CountryEnvironmentSpec,
} from "@/lib/multiplayer/gameConfig";
import {
  MP_FLAPPY_HEIGHT,
  MP_FLAPPY_WIDTH,
  MP_GROUND_HEIGHT,
  MP_PILLAR_WIDTH,
  type SharedObstacle,
} from "@/lib/multiplayer/physics";
import {
  createMatteMaterial,
  createRoundedBoxGeometry,
  createSatinMaterial,
  disposeObject3D,
} from "./materials";

export const FLAPPY_WORLD_SCALE = 1 / 48;

export function flappyToWorldX(px: number): number {
  return (px - MP_FLAPPY_WIDTH / 2) * FLAPPY_WORLD_SCALE;
}

export function flappyToWorldY(py: number): number {
  return (MP_FLAPPY_HEIGHT / 2 - py) * FLAPPY_WORLD_SCALE;
}

interface FlameCluster {
  group: THREE.Group;
  tongues: Array<{
    mesh: THREE.Mesh;
    baseY: number;
    baseScaleY: number;
    phase: number;
    speed: number;
  }>;
}

interface ThemedPillarSlot {
  topBody: THREE.Mesh;
  topCap: THREE.Group;
  botBody: THREE.Mesh;
  botCap: THREE.Group;
  topFire: FlameCluster;
  botFire: FlameCluster;
}

interface AmbientDrifter {
  obj: THREE.Object3D;
  vx: number;
  vy: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  baseY: number;
  minX: number;
  maxX: number;
  minY?: number;
  maxY?: number;
}

export interface CountryEnvironmentStage3D {
  environmentId: CountryEnvironmentId;
  spec: CountryEnvironmentSpec;
  root: THREE.Group;
  /** Syncs pooled 3D obstacles + animated flames to authoritative obstacle list */
  syncObstacles: (obstacles: SharedObstacle[], elapsed: number) => void;
  /** Advances parallax clouds, ambient country particles, aurora, and flames */
  update: (dt: number, elapsed: number) => void;
  /** Cleanly disposes all GPU geometries and materials owned by this environment */
  dispose: () => void;
}

function createFlameCluster(
  width: number,
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  outerGeo: THREE.BufferGeometry,
  innerGeo: THREE.BufferGeometry,
  direction: 1 | -1
): FlameCluster {
  const group = new THREE.Group();
  const tongues: FlameCluster["tongues"] = [];

  // Place subtle sculpted 3D flame tongues along the OUTER sides of the pillar cap,
  // pointing away from the safe passage so flames never block the bird's flight lane.
  const offsets: Array<[number, number, number]> = [
    [-width * 0.48, 0.06 * direction, 0.42],
    [width * 0.48, 0.06 * direction, 0.42],
    [-width * 0.48, 0.06 * direction, -0.35],
    [width * 0.48, 0.06 * direction, -0.35],
    [-width * 0.2, 0.16 * direction, 0.56],
    [width * 0.2, 0.16 * direction, 0.56],
  ];

  offsets.forEach(([ox, oy, oz], idx) => {
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.position.set(ox, oy, oz);
    if (direction === -1) {
      outer.rotation.x = Math.PI;
    }
    group.add(outer);

    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.position.set(ox, oy - 0.04 * direction, oz + 0.02);
    if (direction === -1) {
      inner.rotation.x = Math.PI;
    }
    group.add(inner);

    tongues.push({
      mesh: outer,
      baseY: oy,
      baseScaleY: 0.92 + (idx % 3) * 0.14,
      phase: idx * 1.15,
      speed: 7.5 + (idx % 3) * 1.6,
    });
    tongues.push({
      mesh: inner,
      baseY: oy - 0.04 * direction,
      baseScaleY: 0.78 + (idx % 2) * 0.14,
      phase: idx * 1.45 + 0.6,
      speed: 9.2 + (idx % 2) * 1.5,
    });
  });

  group.visible = false;
  return { group, tongues };
}

function buildCapWithCountryTrim(
  envId: CountryEnvironmentId,
  capGeo: THREE.BufferGeometry,
  capMat: THREE.Material,
  accentMat: THREE.Material,
  pw: number,
  isTop: boolean
): THREE.Group {
  const g = new THREE.Group();
  const baseCap = new THREE.Mesh(capGeo, capMat);
  baseCap.castShadow = true;
  baseCap.receiveShadow = true;
  g.add(baseCap);

  const trimY = isTop ? 0.18 : -0.18;

  try {
    switch (envId) {
      case "china": {
        // Curved upturned pagoda eaves / dragon gold corner fins
        const finGeo = new THREE.BoxGeometry(pw + 0.54, 0.09, 1.64);
        const fin = new THREE.Mesh(finGeo, accentMat);
        fin.position.y = trimY * 0.6;
        g.add(fin);
        // Side dragon pearl studs
        const studGeo = new THREE.SphereGeometry(0.11, 8, 8);
        for (const sx of [-pw * 0.54, pw * 0.54]) {
          const stud = new THREE.Mesh(studGeo, accentMat);
          stud.position.set(sx, 0, 0.78);
          g.add(stud);
        }
        break;
      }
      case "japan": {
        // Torii-inspired overhanging crossbeam
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(pw + 0.58, 0.11, 1.56),
          accentMat
        );
        beam.position.y = trimY * 0.75;
        g.add(beam);
        break;
      }
      case "egypt": {
        // Carved sandstone stepped temple cornice + gilded band
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(pw + 0.34, 0.1, 1.6),
          accentMat
        );
        band.position.y = trimY * 0.5;
        g.add(band);
        break;
      }
      case "nepal": {
        // Sloped Himalayan pagoda cap lip
        const lip = new THREE.Mesh(
          new THREE.CylinderGeometry(pw * 0.62, pw * 0.85, 0.16, 4),
          accentMat
        );
        lip.rotation.y = Math.PI / 4;
        lip.position.y = trimY * 0.8;
        g.add(lip);
        break;
      }
      case "india": {
        // Ornate gilded palace frieze band & corner finials
        const frieze = new THREE.Mesh(
          new THREE.BoxGeometry(pw + 0.38, 0.1, 1.6),
          accentMat
        );
        g.add(frieze);
        const finialGeo = new THREE.OctahedronGeometry(0.11, 0);
        for (const sx of [-pw * 0.45, pw * 0.45]) {
          const f = new THREE.Mesh(finialGeo, accentMat);
          f.position.set(sx, trimY * 0.9, 0.68);
          g.add(f);
        }
        break;
      }
      case "greece": {
        // Classic Doric abacus & azure Aegean band
        const abacus = new THREE.Mesh(
          new THREE.BoxGeometry(pw + 0.42, 0.11, 1.62),
          accentMat
        );
        abacus.position.y = trimY * 0.65;
        g.add(abacus);
        break;
      }
      case "brazil": {
        // Natural jungle vine collar with tropical gold blossom
        const vine = new THREE.Mesh(
          new THREE.TorusGeometry(pw * 0.58, 0.06, 6, 14),
          accentMat
        );
        vine.rotation.x = Math.PI / 2;
        vine.position.y = trimY * 0.4;
        g.add(vine);
        break;
      }
      case "norway": {
        // Faceted crystalline ice rim
        const crystal = new THREE.Mesh(
          new THREE.BoxGeometry(pw + 0.34, 0.09, 1.6),
          accentMat
        );
        crystal.position.y = trimY * 0.5;
        g.add(crystal);
        break;
      }
    }
  } catch {
    // Graceful fallback: keep clean base cap if ornament fails
  }

  return g;
}

/**
 * Builds ONLY the selected country environment's 3D world, sky mood, ground,
 * parallax landmarks, ambient particles, and themed obstacle/flame pool.
 */
export function buildCountryEnvironment3D(
  scene: THREE.Scene,
  environmentId: CountryEnvironmentId,
  poolSize = 6
): CountryEnvironmentStage3D {
  const spec = ENVIRONMENTS_BY_ID[environmentId] ?? ENVIRONMENTS_BY_ID.china;
  const root = new THREE.Group();
  scene.add(root);

  // Set scene sky background & matching atmospheric fog
  scene.background = new THREE.Color(spec.skyHex);
  scene.fog = new THREE.Fog(spec.skyHex, 16, 38);

  const groundWorldY = flappyToWorldY(MP_FLAPPY_HEIGHT - MP_GROUND_HEIGHT);
  const groundH = MP_GROUND_HEIGHT * FLAPPY_WORLD_SCALE;

  // Ground Deck + Country Surface Trim
  const groundDeck = new THREE.Mesh(
    new THREE.BoxGeometry(24, groundH, 5.2),
    createMatteMaterial(spec.groundHex, { roughness: 0.82 })
  );
  groundDeck.position.set(0, groundWorldY - groundH / 2, 0);
  groundDeck.receiveShadow = true;
  root.add(groundDeck);

  const turfCap = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.24, 5.3),
    createSatinMaterial(spec.turfHex, { roughness: 0.56, clearcoat: 0.12 })
  );
  turfCap.position.set(0, groundWorldY - 0.1, 0);
  turfCap.receiveShadow = true;
  root.add(turfCap);

  const drifters: AmbientDrifter[] = [];
  const auroraMeshes: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];

  // Shared clouds (tinted softly for night/sunset themes)
  const cloudColor = spec.isNight
    ? 0x2c4260
    : environmentId === "india"
    ? 0xffe4cc
    : environmentId === "japan"
    ? 0xfff5f8
    : 0xffffff;
  const cloudMat = createSatinMaterial(cloudColor, {
    roughness: 0.7,
    clearcoat: 0.04,
  });
  const puffBig = new THREE.SphereGeometry(0.48, 10, 8);
  const puffSmall = new THREE.SphereGeometry(0.34, 10, 8);

  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    const p0 = new THREE.Mesh(puffBig, cloudMat);
    const p1 = new THREE.Mesh(puffSmall, cloudMat);
    p1.position.set(-0.4, -0.07, 0.04);
    const p2 = new THREE.Mesh(puffSmall, cloudMat);
    p2.position.set(0.4, -0.06, -0.04);
    cg.add(p0, p1, p2);
    const depth = i % 2 === 0 ? -4.8 : -2.9;
    const baseY = 1.9 + (i % 3) * 1.05;
    cg.position.set(-7.5 + i * 3.6, baseY, depth);
    root.add(cg);
    drifters.push({
      obj: cg,
      vx: depth < -3.5 ? -0.38 : -0.78,
      vy: 0,
      bobAmp: 0.04,
      bobFreq: 1.2,
      phase: i * 1.1,
      baseY,
      minX: -9.5,
      maxX: 9.5,
    });
  }

  // Country-specific 3D Scenery & Ambient Atmosphere (defensive try/catch fallback)
  try {
    buildCountryScenery(environmentId, root, groundWorldY, drifters, auroraMeshes);
  } catch {
    // Graceful fallback: base sky, clouds, and ground remain cleanly rendered
  }

  // Pooled 3D Obstacles with Country Trim & Animated 3D Flame Rims
  const pillarMat = createSatinMaterial(spec.pillarHex, {
    roughness: environmentId === "norway" ? 0.2 : 0.36,
    clearcoat: environmentId === "norway" ? 0.65 : 0.28,
  });
  const capMat = createSatinMaterial(spec.capHex, {
    roughness: 0.32,
    clearcoat: 0.34,
  });
  const accentMat = createSatinMaterial(spec.accentHex, {
    roughness: 0.3,
    metalness:
      environmentId === "china" || environmentId === "india" || environmentId === "nepal"
        ? 0.35
        : 0.08,
    clearcoat: 0.32,
  });

  // Warm controlled 3D Flame Materials (glow without blinding brightness)
  const flameOuterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.flameTintHex),
    emissive: new THREE.Color("#E8531A"),
    emissiveIntensity: 0.9,
    roughness: 0.4,
    transparent: true,
    opacity: 0.88,
  });
  const flameInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#FFE066"),
    emissive: new THREE.Color("#FFB703"),
    emissiveIntensity: 1.05,
    roughness: 0.3,
    transparent: true,
    opacity: 0.92,
  });

  const pw = MP_PILLAR_WIDTH * FLAPPY_WORLD_SCALE;
  const unitBodyGeo =
    environmentId === "greece"
      ? new THREE.CylinderGeometry(pw * 0.5, pw * 0.52, 1, 12)
      : new THREE.BoxGeometry(pw, 1, 1.38);
  const capGeo = createRoundedBoxGeometry(pw + 0.22, 0.36, 1.54, 0.08, 0.04, 4);
  const flameOuterGeo = new THREE.ConeGeometry(0.14, 0.44, 7);
  const flameInnerGeo = new THREE.ConeGeometry(0.08, 0.28, 6);

  const pillarPool: ThemedPillarSlot[] = Array.from({ length: poolSize }, () => {
    const topBody = new THREE.Mesh(unitBodyGeo, pillarMat);
    const botBody = new THREE.Mesh(unitBodyGeo, pillarMat);
    const topCap = buildCapWithCountryTrim(
      environmentId,
      capGeo,
      capMat,
      accentMat,
      pw,
      true
    );
    const botCap = buildCapWithCountryTrim(
      environmentId,
      capGeo,
      capMat,
      accentMat,
      pw,
      false
    );

    const topFire = createFlameCluster(
      pw,
      flameOuterMat,
      flameInnerMat,
      flameOuterGeo,
      flameInnerGeo,
      1 // flames rise UP along upper pillar rim, away from safe passage!
    );
    const botFire = createFlameCluster(
      pw,
      flameOuterMat,
      flameInnerMat,
      flameOuterGeo,
      flameInnerGeo,
      -1 // flames point DOWN along lower pillar rim, away from safe passage!
    );

    for (const obj of [topBody, botBody]) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.visible = false;
      root.add(obj);
    }
    for (const grp of [topCap, botCap, topFire.group, botFire.group]) {
      grp.visible = false;
      root.add(grp);
    }

    return { topBody, topCap, botBody, botCap, topFire, botFire };
  });

  const topCeilingY = flappyToWorldY(0) + 1.6;

  const syncObstacles = (obstacles: SharedObstacle[], elapsed: number) => {
    for (let i = 0; i < pillarPool.length; i++) {
      const slot = pillarPool[i];
      const p = obstacles[i];
      if (!p) {
        slot.topBody.visible = false;
        slot.topCap.visible = false;
        slot.botBody.visible = false;
        slot.botCap.visible = false;
        slot.topFire.group.visible = false;
        slot.botFire.group.visible = false;
        continue;
      }

      const cx = flappyToWorldX(p.x + MP_PILLAR_WIDTH / 2);
      const gapTopY = flappyToWorldY(p.gapTop);
      const gapBotY = flappyToWorldY(p.gapTop + p.gapHeight);

      const topH = Math.max(0.2, topCeilingY - gapTopY);
      slot.topBody.visible = true;
      slot.topBody.scale.set(1, topH, 1);
      slot.topBody.position.set(cx, gapTopY + topH / 2, 0);

      slot.topCap.visible = true;
      slot.topCap.position.set(cx, gapTopY + 0.18, 0);

      const botH = Math.max(0.2, gapBotY - groundWorldY);
      slot.botBody.visible = true;
      slot.botBody.scale.set(1, botH, 1);
      slot.botBody.position.set(cx, groundWorldY + botH / 2, 0);

      slot.botCap.visible = true;
      slot.botCap.position.set(cx, gapBotY - 0.18, 0);

      if (p.hasFire) {
        slot.topFire.group.visible = true;
        slot.topFire.group.position.set(cx, gapTopY + 0.34, 0);
        slot.botFire.group.visible = true;
        slot.botFire.group.position.set(cx, gapBotY - 0.34, 0);

        for (const cluster of [slot.topFire, slot.botFire]) {
          for (const t of cluster.tongues) {
            const flicker =
              Math.sin(elapsed * t.speed + t.phase + p.id) * 0.22 +
              Math.cos(elapsed * (t.speed * 0.6) + t.phase) * 0.1;
            t.mesh.scale.set(
              1 + flicker * 0.25,
              Math.max(0.55, t.baseScaleY + flicker),
              1 + flicker * 0.25
            );
          }
        }
      } else {
        slot.topFire.group.visible = false;
        slot.botFire.group.visible = false;
      }
    }
  };

  const update = (dt: number, elapsed: number) => {
    for (const d of drifters) {
      d.obj.position.x += d.vx * dt;
      if (d.obj.position.x < d.minX) d.obj.position.x = d.maxX;
      if (d.obj.position.x > d.maxX) d.obj.position.x = d.minX;

      if (d.vy !== 0 && d.minY !== undefined && d.maxY !== undefined) {
        d.obj.position.y += d.vy * dt;
        if (d.obj.position.y < d.minY) {
          d.obj.position.y = d.maxY;
        }
      } else if (d.bobAmp > 0) {
        d.obj.position.y =
          d.baseY + Math.sin(elapsed * d.bobFreq + d.phase) * d.bobAmp;
      }
    }

    for (const a of auroraMeshes) {
      a.mesh.position.y = a.baseY + Math.sin(elapsed * 0.7 + a.phase) * 0.28;
      a.mesh.rotation.z = Math.sin(elapsed * 0.45 + a.phase) * 0.08;
    }
  };

  const dispose = () => {
    scene.remove(root);
    disposeObject3D(root);
  };

  return {
    environmentId,
    spec,
    root,
    syncObstacles,
    update,
    dispose,
  };
}

function buildCountryScenery(
  envId: CountryEnvironmentId,
  root: THREE.Group,
  groundWorldY: number,
  drifters: AmbientDrifter[],
  auroraMeshes: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }>
): void {
  switch (envId) {
    case "china": {
      // Mist karst mountains + pagoda temple silhouette + floating red lanterns
      const mtnMat = createMatteMaterial(0x889e92, { roughness: 0.9 });
      const mtnGeo = new THREE.ConeGeometry(2.1, 4.4, 7);
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(mtnGeo, mtnMat);
        m.position.set(-8 + i * 4.1, groundWorldY + 1.2, -7.2);
        m.scale.set(1.2, 0.8 + (i % 3) * 0.25, 0.6);
        root.add(m);
      }

      // Traditional Red Pagoda Silhouette
      const pagRed = createSatinMaterial(0xb4322a, { roughness: 0.5 });
      const pagGold = createSatinMaterial(0xdca944, { roughness: 0.35 });
      for (const px of [-3.6, 4.2]) {
        const pg = new THREE.Group();
        for (let tier = 0; tier < 3; tier++) {
          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(1.1 - tier * 0.22, 0.55, 0.7),
            pagRed
          );
          wall.position.y = tier * 0.68;
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(0.95 - tier * 0.18, 0.32, 4),
            pagGold
          );
          roof.rotation.y = Math.PI / 4;
          roof.position.y = tier * 0.68 + 0.38;
          pg.add(wall, roof);
        }
        pg.position.set(px, groundWorldY + 0.25, -4.5);
        root.add(pg);
      }

      // Drifting Red Lanterns
      const lanternGeo = new THREE.SphereGeometry(0.22, 10, 8);
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xd93829,
        emissive: 0x991b1b,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      });
      for (let i = 0; i < 6; i++) {
        const l = new THREE.Mesh(lanternGeo, lanternMat);
        l.scale.set(0.85, 1.15, 0.85);
        const by = 0.2 + (i % 3) * 1.3;
        l.position.set(-7 + i * 2.9, by, -2.5);
        root.add(l);
        drifters.push({
          obj: l,
          vx: -0.45,
          vy: 0,
          bobAmp: 0.14,
          bobFreq: 1.8,
          phase: i * 0.9,
          baseY: by,
          minX: -9,
          maxX: 9,
        });
      }
      break;
    }

    case "japan": {
      // Snow-capped Mt. Fuji + Sakura Trees + Arched Red Bridge + Falling Sakura Petals
      const fuji = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 4.8, 12),
        createMatteMaterial(0x7c8ea6, { roughness: 0.88 })
      );
      fuji.position.set(1.2, groundWorldY + 1.8, -8.5);
      root.add(fuji);

      const snowCap = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.65, 12),
        createMatteMaterial(0xf8fafc, { roughness: 0.7 })
      );
      snowCap.position.set(1.2, groundWorldY + 3.45, -8.45);
      root.add(snowCap);

      // Sakura Cherry Blossom Trees
      const trunkMat = createMatteMaterial(0x6b4b3e);
      const blossomMat = createSatinMaterial(0xf5a7c0, { roughness: 0.65 });
      const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.2, 6);
      const canopyGeo = new THREE.SphereGeometry(0.72, 10, 8);
      for (const tx of [-5.2, -1.6, 3.2, 6.2]) {
        const tg = new THREE.Group();
        const tr = new THREE.Mesh(trunkGeo, trunkMat);
        tr.position.y = 0.55;
        const c1 = new THREE.Mesh(canopyGeo, blossomMat);
        c1.position.set(0, 1.3, 0);
        const c2 = new THREE.Mesh(canopyGeo, blossomMat);
        c2.scale.setScalar(0.75);
        c2.position.set(0.45, 1.1, 0.1);
        tg.add(tr, c1, c2);
        tg.position.set(tx, groundWorldY - 0.1, -3.8);
        root.add(tg);
      }

      // Red Arched Bridge Silhouette
      const bridge = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.14, 6, 18, Math.PI),
        createSatinMaterial(0xc83e32, { roughness: 0.45 })
      );
      bridge.position.set(-0.2, groundWorldY - 0.35, -3.2);
      root.add(bridge);

      // Gently Falling Cherry Blossom Petals
      const petalGeo = new THREE.BoxGeometry(0.11, 0.05, 0.08);
      const petalMat = createSatinMaterial(0xffb7ce, { roughness: 0.5 });
      for (let i = 0; i < 14; i++) {
        const p = new THREE.Mesh(petalGeo, petalMat);
        p.position.set(-7 + i * 1.15, -1 + (i % 6) * 1.1, -1.8 - (i % 3) * 0.6);
        p.rotation.set(i, i * 0.6, 0.4);
        root.add(p);
        drifters.push({
          obj: p,
          vx: -0.65 - (i % 3) * 0.2,
          vy: -0.55 - (i % 2) * 0.25,
          bobAmp: 0,
          bobFreq: 0,
          phase: i,
          baseY: 3.5,
          minX: -9,
          maxX: 9,
          minY: groundWorldY,
          maxY: 4.8,
        });
      }
      break;
    }

    case "egypt": {
      // Monumental Pyramids + Warm Dunes + Drifting Sand Motes
      const pyrMat = createMatteMaterial(0xd7ae6a, { roughness: 0.85 });
      const pyrDark = createMatteMaterial(0xc49852, { roughness: 0.88 });
      const p1 = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.6, 4), pyrMat);
      p1.rotation.y = Math.PI / 4;
      p1.position.set(-2.4, groundWorldY + 1.5, -7.2);
      root.add(p1);

      const p2 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.7, 4), pyrDark);
      p2.rotation.y = Math.PI / 4;
      p2.position.set(1.6, groundWorldY + 1.1, -6.2);
      root.add(p2);

      const p3 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.9, 4), pyrMat);
      p3.rotation.y = Math.PI / 4;
      p3.position.set(4.8, groundWorldY + 0.75, -5.6);
      root.add(p3);

      // Warm Desert Sun
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe49c })
      );
      sun.position.set(4.5, 3.1, -10);
      root.add(sun);

      // Subtle Sand Particles
      const sandGeo = new THREE.SphereGeometry(0.05, 5, 5);
      const sandMat = createMatteMaterial(0xe8c78a);
      for (let i = 0; i < 12; i++) {
        const s = new THREE.Mesh(sandGeo, sandMat);
        const by = groundWorldY + 0.6 + (i % 5) * 0.9;
        s.position.set(-7 + i * 1.4, by, -2.0);
        root.add(s);
        drifters.push({
          obj: s,
          vx: -1.4 - (i % 3) * 0.35,
          vy: 0,
          bobAmp: 0.08,
          bobFreq: 2.2,
          phase: i,
          baseY: by,
          minX: -9,
          maxX: 9,
        });
      }
      break;
    }

    case "nepal": {
      // Snow-covered Himalayan Peaks + Pagoda + Colorful Prayer Flags
      const rockMat = createMatteMaterial(0x6c7c8e, { roughness: 0.9 });
      const snowMat = createMatteMaterial(0xf4f8fc, { roughness: 0.72 });
      const peakPositions: Array<[number, number, number]> = [
        [-5.2, 4.4, -7.8],
        [-1.0, 5.4, -8.6],
        [3.4, 4.8, -8.0],
        [6.8, 3.9, -7.4],
      ];
      for (const [x, h, z] of peakPositions) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(2.8, h, 5), rockMat);
        m.position.set(x, groundWorldY + h * 0.42, z);
        root.add(m);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(1.25, h * 0.42, 5),
          snowMat
        );
        cap.position.set(x, groundWorldY + h * 0.71, z + 0.05);
        root.add(cap);
      }

      // Colorful Himalayan Prayer Flags strung across background
      const flagColors = [0x2b6cb0, 0xf8fafc, 0xc53030, 0x2f855a, 0xd69e2e];
      const flagGeo = new THREE.BoxGeometry(0.28, 0.34, 0.04);
      for (let i = 0; i < 10; i++) {
        const flag = new THREE.Mesh(
          flagGeo,
          createMatteMaterial(flagColors[i % flagColors.length])
        );
        const fx = -5.4 + i * 1.2;
        const fy = 1.65 - Math.sin((i / 9) * Math.PI) * 0.55;
        flag.position.set(fx, fy, -3.5);
        root.add(flag);
        drifters.push({
          obj: flag,
          vx: 0,
          vy: 0,
          bobAmp: 0.05,
          bobFreq: 3.4,
          phase: i * 0.65,
          baseY: fy,
          minX: -10,
          maxX: 10,
        });
      }
      break;
    }

    case "india": {
      // Royal Palace with Onion Domes, Minarets & Warm Sunset Sun
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(1.4, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xffd59e })
      );
      sun.position.set(0, 1.9, -10.5);
      root.add(sun);

      const palaceMat = createSatinMaterial(0xdfa375, { roughness: 0.6 });
      const domeMat = createSatinMaterial(0xf7eee3, { roughness: 0.4 });
      const palace = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.6, 1.2), palaceMat);
      base.position.y = 0.8;
      palace.add(base);

      const mainDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 14, 12),
        domeMat
      );
      mainDome.scale.set(1, 1.18, 0.9);
      mainDome.position.set(0, 2.1, 0);
      palace.add(mainDome);

      for (const sx of [-1.85, 1.85]) {
        const sideDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 10, 10),
          domeMat
        );
        sideDome.position.set(sx, 1.85, 0);
        const minaret = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.2, 2.6, 8),
          palaceMat
        );
        minaret.position.set(sx * 1.55, 1.3, 0.1);
        palace.add(sideDome, minaret);
      }
      palace.position.set(0, groundWorldY - 0.1, -6.4);
      root.add(palace);
      break;
    }

    case "greece": {
      // Sparkling Aegean Sea + Whitewashed Island Villas with Blue Domes
      const sea = new THREE.Mesh(
        new THREE.BoxGeometry(24, 1.4, 2.5),
        createSatinMaterial(0x2878c4, { roughness: 0.22, clearcoat: 0.55 })
      );
      sea.position.set(0, groundWorldY + 0.15, -5.8);
      root.add(sea);

      const wallMat = createMatteMaterial(0xfaf8f2, { roughness: 0.65 });
      const domeMat = createSatinMaterial(0x2164b0, { roughness: 0.35 });
      for (const [vx, vh] of [
        [-4.8, 1.3],
        [-2.2, 1.65],
        [2.6, 1.5],
        [5.2, 1.2],
      ]) {
        const villa = new THREE.Group();
        const w = new THREE.Mesh(new THREE.BoxGeometry(1.4, vh, 1.1), wallMat);
        w.position.y = vh / 2;
        const d = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          domeMat
        );
        d.position.y = vh;
        villa.add(w, d);
        villa.position.set(vx, groundWorldY + 0.1, -4.4);
        root.add(villa);
      }
      break;
    }

    case "brazil": {
      // Tropical Cliffs + Shimmering Waterfall + Lush Canopy + Soaring Colorful Birds
      const cliffMat = createMatteMaterial(0x5b7f64, { roughness: 0.88 });
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.6, 2.0), cliffMat);
      cliff.position.set(2.4, groundWorldY + 1.9, -7.2);
      root.add(cliff);

      const waterfall = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 4.4, 0.25),
        createSatinMaterial(0xa7e3f5, { roughness: 0.15, clearcoat: 0.7 })
      );
      waterfall.position.set(2.4, groundWorldY + 1.85, -6.1);
      root.add(waterfall);

      // Dense Rainforest Canopy
      const leafMat = createMatteMaterial(0x2f7d4a, { roughness: 0.8 });
      const leafGeo = new THREE.SphereGeometry(1.15, 10, 8);
      for (let i = 0; i < 7; i++) {
        const c = new THREE.Mesh(leafGeo, leafMat);
        c.scale.set(1.25, 0.75, 0.7);
        c.position.set(-7 + i * 2.4, groundWorldY + 0.35, -3.9);
        root.add(c);
      }

      // Distant Soaring Tropical Macaw Silhouettes
      const birdColors = [0xe53e3e, 0xecc94b, 0x3182ce];
      const macawGeo = new THREE.ConeGeometry(0.14, 0.38, 4);
      for (let i = 0; i < 4; i++) {
        const mb = new THREE.Mesh(
          macawGeo,
          createSatinMaterial(birdColors[i % birdColors.length])
        );
        mb.rotation.z = Math.PI / 2;
        const by = 1.4 + i * 0.65;
        mb.position.set(-6 + i * 4.0, by, -4.5);
        root.add(mb);
        drifters.push({
          obj: mb,
          vx: -1.1 - (i % 2) * 0.3,
          vy: 0,
          bobAmp: 0.12,
          bobFreq: 3.5,
          phase: i * 1.3,
          baseY: by,
          minX: -9.5,
          maxX: 9.5,
        });
      }
      break;
    }

    case "norway": {
      // Glowing Aurora Borealis Ribbons + Snowy Mountains + Pine Forest + Snowflakes
      const auroraColors = [0x42e8a8, 0x38bdf8, 0x7c5cfc];
      for (let i = 0; i < 3; i++) {
        const ribbon = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 1.35),
          new THREE.MeshBasicMaterial({
            color: auroraColors[i],
            transparent: true,
            opacity: 0.28 - i * 0.05,
            side: THREE.DoubleSide,
          })
        );
        const by = 2.4 + i * 0.75;
        ribbon.position.set(0, by, -8.5 - i * 0.4);
        root.add(ribbon);
        auroraMeshes.push({ mesh: ribbon, phase: i * 1.4, baseY: by });
      }

      // Snowy Fjord Mountains & Pine Forest
      const fjordMat = createMatteMaterial(0x3a526e, { roughness: 0.85 });
      const pineMat = createMatteMaterial(0x274c43, { roughness: 0.85 });
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.4, 5), fjordMat);
        m.position.set(-7.5 + i * 3.8, groundWorldY + 1.6, -7.2);
        root.add(m);
      }
      const pineGeo = new THREE.ConeGeometry(0.42, 1.3, 6);
      for (let i = 0; i < 9; i++) {
        const pine = new THREE.Mesh(pineGeo, pineMat);
        pine.position.set(-7.2 + i * 1.8, groundWorldY + 0.55, -3.5);
        root.add(pine);
      }

      // Gentle Falling Snowflakes
      const flakeGeo = new THREE.SphereGeometry(0.06, 6, 6);
      const flakeMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
      for (let i = 0; i < 16; i++) {
        const f = new THREE.Mesh(flakeGeo, flakeMat);
        f.position.set(-7.5 + i * 1.0, -1 + (i % 6) * 1.0, -1.6 - (i % 3) * 0.5);
        root.add(f);
        drifters.push({
          obj: f,
          vx: -0.35,
          vy: -0.6 - (i % 3) * 0.15,
          bobAmp: 0,
          bobFreq: 0,
          phase: i,
          baseY: 4,
          minX: -9,
          maxX: 9,
          minY: groundWorldY,
          maxY: 4.8,
        });
      }
      break;
    }
  }
}
