"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  THEMES,
  WALL_H,
  WALL_W,
  type LanternState,
  type LevelDef,
} from "@/lib/shadowpuzzle/core";
import { shadowAudio } from "@/lib/shadowpuzzle/audio";

interface ShadowRoomProps {
  level: LevelDef;
  lantern: LanternState;
  lanternRatio: number; // 0..1
  lanternSelected: boolean;
  interactive: boolean;
  doorOpen: boolean;
  lowQuality: boolean;
  onSelectLantern: () => void;
  onMoveLantern: (patch: Partial<LanternState>, countMove: boolean) => void;
}

const DUST_COUNT_HIGH = 64;
const DUST_COUNT_LOW = 24;

/**
 * Full 3D themed room environment:
 * - Large shadow-receiving wall (z = 0)
 * - Wooden floorboards / stone floor + patterned rug + baseboard trim
 * - Theme-specific side decor (attic shelves & plants, temple pillars, forest mushrooms, castle banners, library bookcases)
 * - Glowing hanging lantern with animated flame & dynamic SpotLight casting real shadows
 * - Static wall shelves (platforms) + golden glowing arched Exit Door
 * - Pooled atmospheric dust motes
 */
export function ShadowRoom({
  level,
  lantern,
  lanternRatio,
  lanternSelected,
  interactive,
  doorOpen,
  lowQuality,
  onSelectLantern,
  onMoveLantern,
}: ShadowRoomProps) {
  const theme = THEMES[level.theme];
  const flameRef = useRef<THREE.Mesh>(null);
  const lanternGroupRef = useRef<THREE.Group>(null);
  const lanternHaloRef = useRef<THREE.Mesh>(null);
  const spotRef = useRef<THREE.SpotLight>(null);
  const spotTargetRef = useRef<THREE.Object3D>(null);
  const doorLeafRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);

  const [lanternHovered, setLanternHovered] = useState(false);
  const draggingLanternRef = useRef(false);
  const lanternDragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    startX: 0,
    startY: 0,
    moved: false,
  });

  const lanternMovable = Boolean(level.lanternConfig?.movable);

  const dustCount = lowQuality ? DUST_COUNT_LOW : DUST_COUNT_HIGH;

  const dustSeeds = useMemo(() => {
    const arr = new Float32Array(dustCount * 4);
    let s = (level.index * 2654435761) >>> 0;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < dustCount; i++) {
      arr[i * 4 + 0] = 0.6 + next() * (WALL_W - 1.2);
      arr[i * 4 + 1] = 0.8 + next() * (WALL_H - 1.4);
      arr[i * 4 + 2] = 0.4 + next() * 3.8;
      arr[i * 4 + 3] = next() * Math.PI * 2;
    }
    return arr;
  }, [dustCount, level.index]);

  const dustResources = useMemo(() => {
    const geo = new THREE.OctahedronGeometry(0.04, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: theme.dustColor,
      transparent: true,
      opacity: 0.52,
    });
    return { geo, mat };
  }, [theme.dustColor]);

  useEffect(() => {
    return () => {
      dustResources.geo.dispose();
      dustResources.mat.dispose();
    };
  }, [dustResources]);

  // Attach SpotLight target cleanly & update whenever aim changes
  useEffect(() => {
    if (spotRef.current && spotTargetRef.current) {
      spotTargetRef.current.position.set(lantern.aimX, lantern.aimY, 0);
      spotTargetRef.current.updateMatrixWorld();
      spotRef.current.target = spotTargetRef.current;
    }
  }, [level.id, lantern.aimX, lantern.aimY]);

  // Mouse & touch dragging for the 3D lantern (horizontal X & vertical Y movement)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingLanternRef.current) return;
      const d = lanternDragStartRef.current;
      const dx = (e.clientX - d.clientX) * 0.022;
      const dy = -(e.clientY - d.clientY) * 0.022;
      if (Math.hypot(dx, dy) > 0.08) {
        d.moved = true;
      }
      onMoveLantern(
        {
          x: Math.round((d.startX + dx) * 10) / 10,
          y: Math.round((d.startY + dy) * 10) / 10,
        },
        false
      );
    };

    const onPointerUp = () => {
      if (!draggingLanternRef.current) return;
      draggingLanternRef.current = false;
      if (lanternDragStartRef.current.moved) {
        shadowAudio.play("rotate", 1.15);
        onMoveLantern({}, true);
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [onMoveLantern]);

  const tempDummyRef = useRef(new THREE.Object3D());
  const doorAngleRef = useRef(0);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const lowEnergy = lanternRatio < 0.25;
    const flicker =
      1 +
      Math.sin(t * 9.5) * 0.04 +
      (lowEnergy ? Math.sin(t * 28) * 0.18 : 0);

    // Subtle lantern sway & flame pulse
    if (lanternGroupRef.current) {
      lanternGroupRef.current.rotation.z = draggingLanternRef.current
        ? 0
        : Math.sin(t * 1.4) * 0.035;
    }
    if (lanternHaloRef.current) {
      lanternHaloRef.current.rotation.z = t * 0.9;
    }
    if (flameRef.current) {
      const fScale = Math.max(0.35, 0.55 + lanternRatio * 0.55) * flicker;
      flameRef.current.scale.set(fScale, fScale * 1.25, fScale);
    }
    if (spotRef.current) {
      const baseIntensity =
        215 * lantern.intensity * (0.45 + 0.55 * lanternRatio);
      spotRef.current.intensity = baseIntensity * flicker;
    }

    // Smooth exit door swing-open animation on victory
    const targetDoor = doorOpen ? -1.15 : 0;
    doorAngleRef.current +=
      (targetDoor - doorAngleRef.current) * Math.min(1, delta * 5.5);
    if (doorLeafRef.current) {
      doorLeafRef.current.rotation.y = doorAngleRef.current;
    }

    // Floating atmospheric dust particles (pooled InstancedMesh)
    if (dustRef.current) {
      const dummy = tempDummyRef.current;
      for (let i = 0; i < dustCount; i++) {
        const bx = dustSeeds[i * 4 + 0];
        const by = dustSeeds[i * 4 + 1];
        const bz = dustSeeds[i * 4 + 2];
        const ph = dustSeeds[i * 4 + 3];
        dummy.position.set(
          bx + Math.sin(t * 0.4 + ph) * 0.28,
          by + Math.cos(t * 0.55 + ph) * 0.22,
          bz
        );
        dummy.rotation.set(t * 0.5, ph, 0);
        dummy.scale.setScalar(0.85 + Math.sin(t * 2.2 + ph) * 0.25);
        dummy.updateMatrix();
        dustRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Visual lantern tracks live movable lantern X/Y and reflects depth Z cleanly
  const lanternVisualX = Math.max(1.2, Math.min(WALL_W - 1.2, lantern.x));
  const lanternVisualY = Math.max(2.0, Math.min(WALL_H - 0.6, lantern.y));
  const lanternVisualZ = Math.max(1.8, Math.min(4.2, lantern.z * 0.32));

  const handleLanternPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive || !lanternMovable) return;
    e.stopPropagation();
    shadowAudio.unlock();
    shadowAudio.play("select", 1.15);
    onSelectLantern();
    draggingLanternRef.current = true;
    lanternDragStartRef.current = {
      clientX: e.nativeEvent.clientX,
      clientY: e.nativeEvent.clientY,
      startX: lantern.x,
      startY: lantern.y,
      moved: false,
    };
  };

  return (
    <group>
      {/* Ambient & Soft Rim Fill Lighting */}
      <ambientLight color={theme.ambientColor} intensity={theme.ambientIntensity} />
      <directionalLight
        position={[WALL_W * 0.5, WALL_H + 4, 12]}
        intensity={0.34}
        color="#E6DBFF"
      />

      {/* PRIMARY MOVABLE LANTERN SPOTLIGHT (Exact live lantern coords -> synced 1:1 with collision!) */}
      <object3D ref={spotTargetRef} position={[lantern.aimX, lantern.aimY, 0]} />
      <spotLight
        ref={spotRef}
        position={[lantern.x, lantern.y, lantern.z]}
        color={theme.lanternColor}
        intensity={215 * lantern.intensity}
        distance={40}
        angle={1.22}
        penumbra={0.36}
        decay={1.35}
        castShadow
        shadow-mapSize-width={lowQuality ? 1024 : 2048}
        shadow-mapSize-height={lowQuality ? 1024 : 2048}
        shadow-camera-near={1.2}
        shadow-camera-far={26}
        shadow-bias={-0.0005}
        shadow-radius={2.5}
      />

      {/* MAIN SHADOW-RECEIVING WALL (z = 0) */}
      <mesh position={[WALL_W * 0.5, WALL_H * 0.5, -0.15]} receiveShadow>
        <boxGeometry args={[WALL_W + 6, WALL_H + 4, 0.3]} />
        <meshStandardMaterial
          color={theme.wallColor}
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Subtle architectural wainscoting / dado trim */}
      <mesh position={[WALL_W * 0.5, 0.25, 0.04]} receiveShadow>
        <boxGeometry args={[WALL_W + 6, 0.5, 0.14]} />
        <meshStandardMaterial color={theme.trimColor} roughness={0.75} />
      </mesh>

      {/* WOODEN FLOOR + PATTERNED RUG */}
      <mesh
        position={[WALL_W * 0.5, -0.05, 4.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[WALL_W + 8, 10]} />
        <meshStandardMaterial color={theme.floorColor} roughness={0.78} />
      </mesh>
      <mesh position={[WALL_W * 0.5, -0.02, 2.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12.4, 3.6]} />
        <meshStandardMaterial color={theme.rugColor} roughness={0.94} />
      </mesh>

      {/* STATIC WALL SHELVES (Guaranteed walkable start & exit ledges) */}
      {level.platforms.map((p, idx) => (
        <group
          key={idx}
          position={[p.x + p.w * 0.5, p.y + p.h * 0.5, 0.18]}
        >
          <mesh receiveShadow castShadow={false}>
            <boxGeometry args={[p.w, p.h, 0.44]} />
            <meshStandardMaterial
              color={theme.trimColor}
              roughness={0.7}
              metalness={0.08}
            />
          </mesh>
          {/* Subtle glowing top edge strip */}
          <mesh position={[0, p.h * 0.5 + 0.01, 0.18]}>
            <boxGeometry args={[p.w - 0.08, 0.04, 0.08]} />
            <meshBasicMaterial color={theme.lanternEmissive} transparent opacity={0.45} />
          </mesh>
        </group>
      ))}

      {/* CHECKPOINT CRYSTALS */}
      {level.checkpoints.map((cp, idx) => (
        <group key={idx} position={[cp.x, cp.y + 0.35, 0.22]}>
          <mesh rotation={[0, Math.PI / 4, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={1.2}
              transparent
              opacity={0.75}
            />
          </mesh>
        </group>
      ))}

      {/* GOLDEN GLOWING ARCHED EXIT DOOR */}
      <group position={[level.exit.x, level.exit.y, 0.12]}>
        {/* Outer carved stone/wood arch frame */}
        <mesh position={[-0.54, 0.65, 0]}>
          <boxGeometry args={[0.16, 1.32, 0.22]} />
          <meshStandardMaterial color="#E5CFA8" roughness={0.65} />
        </mesh>
        <mesh position={[0.54, 0.65, 0]}>
          <boxGeometry args={[0.16, 1.32, 0.22]} />
          <meshStandardMaterial color="#E5CFA8" roughness={0.65} />
        </mesh>
        <mesh position={[0, 1.32, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.54, 0.09, 10, 24, Math.PI]} />
          <meshStandardMaterial color="#E5CFA8" roughness={0.65} />
        </mesh>

        {/* Bright inner portal glow behind door leaf */}
        <mesh position={[0, 0.72, -0.02]}>
          <planeGeometry args={[0.96, 1.44]} />
          <meshBasicMaterial color="#FFF6C2" />
        </mesh>

        {/* Hinged Glowing Golden Door Leaf */}
        <group ref={doorLeafRef} position={[-0.46, 0, 0.04]}>
          <mesh position={[0.46, 0.68, 0]}>
            <boxGeometry args={[0.92, 1.34, 0.08]} />
            <meshStandardMaterial
              color={theme.doorGlow}
              emissive={theme.doorGlow}
              emissiveIntensity={1.65}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0.78, 0.62, 0.07]}>
            <sphereGeometry args={[0.06, 12, 12]} />
            <meshStandardMaterial color="#B87414" metalness={0.8} roughness={0.25} />
          </mesh>
        </group>

        {/* Warm local exit spill light */}
        <pointLight
          position={[0, 0.85, 0.9]}
          color={theme.doorGlow}
          intensity={3.5}
          distance={5.5}
        />
      </group>

      {/* HANGING BRASS LANTERN (Draggable in 3D when lanternMovable is enabled!) */}
      <group
        ref={lanternGroupRef}
        position={[lanternVisualX, lanternVisualY, lanternVisualZ]}
        onPointerDown={handleLanternPointerDown}
        onPointerOver={(e) => {
          if (!interactive || !lanternMovable) return;
          e.stopPropagation();
          setLanternHovered(true);
          if (typeof document !== "undefined") {
            document.body.style.cursor = "move";
          }
        }}
        onPointerOut={() => {
          setLanternHovered(false);
          if (typeof document !== "undefined") {
            document.body.style.cursor = "auto";
          }
        }}
      >
        {/* Glowing Selection / Hover Ring around Draggable Lantern */}
        {lanternMovable && (lanternSelected || lanternHovered) && interactive && (
          <mesh ref={lanternHaloRef} position={[0, -0.04, -0.1]}>
            <ringGeometry args={[0.52, 0.64, 32]} />
            <meshBasicMaterial
              color={lanternSelected ? "#FACC15" : "#FDE68A"}
              transparent
              opacity={lanternSelected ? 0.92 : 0.55}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}
        {/* Suspension chain */}
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 1.6, 8]} />
          <meshStandardMaterial color="#3B3028" metalness={0.75} roughness={0.4} />
        </mesh>
        {/* Lantern cap & base */}
        <mesh position={[0, 0.25, 0]}>
          <coneGeometry args={[0.32, 0.22, 6]} />
          <meshStandardMaterial color="#593B1F" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <cylinderGeometry args={[0.26, 0.22, 0.1, 6]} />
          <meshStandardMaterial color="#593B1F" metalness={0.7} roughness={0.35} />
        </mesh>
        {/* Glowing glass core */}
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[0.2, 0.18, 0.46, 6]} />
          <meshStandardMaterial
            color={theme.lanternEmissive}
            emissive={theme.lanternEmissive}
            emissiveIntensity={2.2 * (0.4 + 0.6 * lanternRatio)}
            transparent
            opacity={0.85}
          />
        </mesh>
        {/* Animated Inner Flame */}
        <mesh ref={flameRef} position={[0, -0.05, 0]}>
          <octahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial color="#FFF7CC" />
        </mesh>
      </group>

      {/* THEME-SPECIFIC ROOM DECOR ON LEFT & RIGHT WALL EDGES */}
      {/* Left Bookshelf / Column / Tree Decor */}
      <group position={[-0.3, 0, 0.55]}>
        {level.theme === "attic" || level.theme === "library" ? (
          <>
            {[2.8, 4.6, 6.4].map((sy, idx) => (
              <group key={idx} position={[0, sy, 0]}>
                <mesh>
                  <boxGeometry args={[1.3, 0.14, 0.6]} />
                  <meshStandardMaterial color="#683C20" roughness={0.75} />
                </mesh>
                <mesh position={[-0.3, 0.36, 0]}>
                  <boxGeometry args={[0.18, 0.58, 0.38]} />
                  <meshStandardMaterial color="#A82A36" roughness={0.65} />
                </mesh>
                <mesh position={[-0.08, 0.32, 0]}>
                  <boxGeometry args={[0.16, 0.5, 0.36]} />
                  <meshStandardMaterial color="#2D5B9E" roughness={0.65} />
                </mesh>
                <mesh position={[0.14, 0.38, 0]}>
                  <boxGeometry args={[0.18, 0.62, 0.38]} />
                  <meshStandardMaterial color="#2D7A52" roughness={0.65} />
                </mesh>
              </group>
            ))}
            {/* Potted Plant on top shelf */}
            <mesh position={[0.1, 6.72, 0]}>
              <cylinderGeometry args={[0.22, 0.16, 0.32, 10]} />
              <meshStandardMaterial color="#9E4B2D" roughness={0.8} />
            </mesh>
            <mesh position={[0.1, 7.05, 0]}>
              <dodecahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial color="#2E8B57" roughness={0.75} />
            </mesh>
          </>
        ) : level.theme === "forest" ? (
          <>
            <mesh position={[-0.1, 4.5, 0]}>
              <cylinderGeometry args={[0.35, 0.52, 9.2, 8]} />
              <meshStandardMaterial color="#4A3222" roughness={0.9} />
            </mesh>
            <mesh position={[0.35, 1.4, 0.25]}>
              <sphereGeometry args={[0.45, 10, 8]} />
              <meshStandardMaterial
                color="#34D399"
                emissive="#10B981"
                emissiveIntensity={0.9}
              />
            </mesh>
          </>
        ) : (
          /* Temple & Castle decorative flanking stone pillar */
          <mesh position={[-0.05, 4.5, 0]}>
            <cylinderGeometry args={[0.42, 0.46, 9.2, 12]} />
            <meshStandardMaterial color={theme.wallAccent} roughness={0.8} />
          </mesh>
        )}
      </group>

      {/* Right Edge Decor: Potted Plant & Picture Frame / Pillar */}
      <group position={[WALL_W + 0.35, 0, 0.5]}>
        <mesh position={[-0.2, 7.6, -0.35]}>
          <boxGeometry args={[1.2, 1.5, 0.08]} />
          <meshStandardMaterial color="#59351C" roughness={0.7} />
        </mesh>
        <mesh position={[-0.2, 7.6, -0.3]}>
          <planeGeometry args={[0.96, 1.24]} />
          <meshStandardMaterial color="#3B5B8A" roughness={0.6} />
        </mesh>
        {/* Floor Potted Plant */}
        <mesh position={[-0.1, 0.45, 0.3]}>
          <cylinderGeometry args={[0.28, 0.2, 0.55, 10]} />
          <meshStandardMaterial color="#8F482B" roughness={0.82} />
        </mesh>
        <mesh position={[-0.1, 0.95, 0.3]}>
          <dodecahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#2D7D4E" roughness={0.75} />
        </mesh>
      </group>

      {/* POOLED FLOATING ATMOSPHERIC DUST MOTES */}
      <instancedMesh
        ref={dustRef}
        args={[dustResources.geo, dustResources.mat, dustCount]}
      />
    </group>
  );
}
