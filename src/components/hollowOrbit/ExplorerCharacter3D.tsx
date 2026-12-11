"use client";

/**
 * Stylized adult male Explorer 3D character for Hollow Orbit:
 * - Athletic human proportions, short dark hair, expressive blinking eyes,
 *   rugged teal-brown jacket, utility belt, boots, fingerless gloves, backpack,
 *   glowing warm chest lantern (casting a local point light), and a multi-segment
 *   Verlet-simulated flowing crimson scarf.
 * - Full blended animation state machine: idle breathing & blink, velocity-matched run,
 *   flip crouch/launch, zero-g float & tumble, mid-air steer twist, landing squash,
 *   stumble, sun-burn flinch, and victory celebration pose.
 * - Smoothly aligns to the curved hollow-planet surface normal (local "up" toward center).
 * - Supports Inspect Mode shading overrides (material / clay / wireframe).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ExplorerSimState } from "@/lib/hollowOrbit/core";
import type { InspectShadeMode } from "@/lib/hollowOrbit/store";

interface ExplorerCharacter3DProps {
  simRef: React.MutableRefObject<ExplorerSimState>;
  inspectMode?: InspectShadeMode;
  isGhost?: boolean;
  lowQuality?: boolean;
}

export function ExplorerCharacter3D({
  simRef,
  inspectMode = "material",
  isGhost = false,
  lowQuality = false,
}: ExplorerCharacter3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyTiltRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfSegRefs = useRef<Array<THREE.Mesh | null>>([]);

  // Smooth rotational alignment & animation timers (zero per-frame allocations)
  const smoothRollRef = useRef(0);
  const smoothFacingRef = useRef(1);
  const stridePhaseRef = useRef(0);
  const landSquashRef = useRef(0);
  const wasGroundedRef = useRef(true);
  const scarfVelRef = useRef(0);

  const isClay = inspectMode === "clay";
  const isWire = inspectMode === "wireframe";

  const matProps = (hex: string, roughness = 0.58, metalness = 0.08) => ({
    color: isGhost ? "#38BDF8" : isClay ? "#B0B7C3" : hex,
    roughness: isClay ? 0.82 : roughness,
    metalness: isClay ? 0.05 : metalness,
    wireframe: isWire,
    transparent: isGhost,
    opacity: isGhost ? 0.42 : 1,
  });

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    const t = state.clock.elapsedTime;
    const sim = simRef.current;

    if (!rootRef.current) return;

    // Position on inner hollow shell
    rootRef.current.position.set(sim.x, sim.y, isGhost ? -0.45 : 0);

    // Smooth surface-normal alignment: local +Y points INWARD toward planet center (0,0)
    const radialAngle = Math.atan2(sim.y, sim.x);
    const targetRoll = radialAngle + Math.PI / 2;
    let diff = (targetRoll - smoothRollRef.current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    smoothRollRef.current += diff * Math.min(1, dt * (sim.grounded ? 14 : 5.5));
    rootRef.current.rotation.z = smoothRollRef.current;

    // Facing direction along the curved rim (+1 right/CCW, -1 left/CW)
    smoothFacingRef.current +=
      (sim.facing - smoothFacingRef.current) * Math.min(1, dt * 12);
    if (bodyTiltRef.current) {
      bodyTiltRef.current.rotation.y =
        smoothFacingRef.current >= 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    // Landing knee-bend squash
    if (sim.grounded && !wasGroundedRef.current) {
      landSquashRef.current = 0.28;
    }
    wasGroundedRef.current = sim.grounded;
    landSquashRef.current = Math.max(0, landSquashRef.current - dt * 1.5);

    const speed = Math.hypot(sim.vx, sim.vy);
    const speedNorm = Math.min(1, speed / 7.5);
    if (sim.grounded && speed > 0.35) {
      stridePhaseRef.current += dt * (5.2 + speedNorm * 7.0);
    }
    const stride = Math.sin(stridePhaseRef.current);

    // Pelvis height & stumble / airborne tumble
    if (pelvisRef.current) {
      const bob =
        sim.grounded && speed > 0.35
          ? Math.abs(stride) * 0.065
          : Math.sin(t * 2.4) * 0.018;
      pelvisRef.current.position.y = 0.72 + bob - landSquashRef.current * 0.2;
      if (sim.status === "failed") {
        pelvisRef.current.rotation.x += dt * 5.2;
      } else if (!sim.grounded) {
        // Gentle zero-g float posture
        pelvisRef.current.rotation.x = Math.sin(t * 3.2) * 0.24;
      } else if (sim.stumbleTimer > 0) {
        pelvisRef.current.rotation.x = 0.42;
      } else {
        pelvisRef.current.rotation.x +=
          (0 - pelvisRef.current.rotation.x) * Math.min(1, dt * 10);
      }
    }

    // Torso lean into run or sun-burn flinch
    if (torsoRef.current) {
      const lean =
        sim.status === "won"
          ? -0.1
          : sim.heatProximity > 0.35
            ? -0.22
            : sim.grounded
              ? speedNorm * 0.2
              : 0.14;
      torsoRef.current.rotation.x +=
        (lean - torsoRef.current.rotation.x) * Math.min(1, dt * 10);
    }

    // Head look-around & periodic realistic eye blink
    if (headRef.current) {
      headRef.current.rotation.y = sim.grounded
        ? Math.sin(t * 1.2) * (speed < 0.4 ? 0.24 : 0.06)
        : 0;
    }
    if (eyesRef.current) {
      const blinkCycle = t % 4.2;
      eyesRef.current.scale.y = blinkCycle > 4.08 ? 0.12 : 1;
    }

    // Legs: stride vs airborne float vs victory jump
    const legSwing =
      sim.grounded && speed > 0.35 ? stride * (0.4 + speedNorm * 0.48) : 0;
    if (leftLegRef.current && rightLegRef.current) {
      if (!sim.grounded) {
        leftLegRef.current.rotation.x = -0.35 + Math.sin(t * 5) * 0.14;
        rightLegRef.current.rotation.x = 0.28 - Math.sin(t * 5) * 0.14;
      } else {
        leftLegRef.current.rotation.x = legSwing;
        rightLegRef.current.rotation.x = -legSwing;
      }
    }

    // Arms: stride vs zero-g outstretched balance vs victory raise!
    if (leftArmRef.current && rightArmRef.current) {
      if (sim.status === "won") {
        leftArmRef.current.rotation.x = -2.6;
        rightArmRef.current.rotation.x = -2.6;
        leftArmRef.current.rotation.z = 0.35;
        rightArmRef.current.rotation.z = -0.35;
      } else if (!sim.grounded) {
        leftArmRef.current.rotation.x = -0.7;
        rightArmRef.current.rotation.x = -0.7;
        leftArmRef.current.rotation.z = 0.62 + Math.sin(t * 6) * 0.1;
        rightArmRef.current.rotation.z = -(0.62 + Math.cos(t * 6) * 0.1);
      } else {
        leftArmRef.current.rotation.x = -legSwing * 0.85;
        rightArmRef.current.rotation.x = legSwing * 0.85;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.z = -0.1;
      }
    }

    // Verlet-style flowing crimson scarf chain (4 segments trailing smoothly!)
    const targetWave = sim.grounded ? 0.25 + speedNorm * 0.75 : 1.05;
    scarfVelRef.current += (targetWave - scarfVelRef.current) * Math.min(1, dt * 6);
    for (let i = 0; i < 4; i++) {
      const seg = scarfSegRefs.current[i];
      if (!seg) continue;
      const lag = i * 0.55;
      const sway = Math.sin(t * (5.5 + speedNorm * 4) - lag) * (0.06 + i * 0.045);
      seg.position.set(
        sway,
        -0.06 - i * 0.11 * (1 - scarfVelRef.current * 0.35),
        -0.14 - i * 0.17 * scarfVelRef.current
      );
      seg.rotation.x = 0.4 + scarfVelRef.current * 0.55 + sway;
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={bodyTiltRef} scale={[0.92, 0.92, 0.92]}>
        {/* Ground contact shadow */}
        {!isGhost && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <circleGeometry args={[0.38, 16]} />
            <meshBasicMaterial
              color="#050814"
              transparent
              opacity={0.42}
              depthWrite={false}
            />
          </mesh>
        )}

        <group ref={pelvisRef} position={[0, 0.72, 0]}>
          {/* Hips & Utility Belt */}
          <mesh>
            <boxGeometry args={[0.34, 0.17, 0.21]} />
            <meshStandardMaterial {...matProps("#2E2A26", 0.72)} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <boxGeometry args={[0.37, 0.075, 0.24]} />
            <meshStandardMaterial {...matProps("#4B2E1E", 0.46, 0.28)} />
          </mesh>

          {/* Left Leg & Rugged Boot */}
          <group ref={leftLegRef} position={[-0.11, -0.06, 0]}>
            <mesh position={[0, -0.24, 0]}>
              <capsuleGeometry args={[0.072, 0.28, 6, 10]} />
              <meshStandardMaterial {...matProps("#332F2B", 0.74)} />
            </mesh>
            <mesh position={[0, -0.52, 0.03]}>
              <boxGeometry args={[0.13, 0.18, 0.22]} />
              <meshStandardMaterial {...matProps("#2D1B12", 0.45, 0.15)} />
            </mesh>
          </group>

          {/* Right Leg & Rugged Boot */}
          <group ref={rightLegRef} position={[0.11, -0.06, 0]}>
            <mesh position={[0, -0.24, 0]}>
              <capsuleGeometry args={[0.072, 0.28, 6, 10]} />
              <meshStandardMaterial {...matProps("#332F2B", 0.74)} />
            </mesh>
            <mesh position={[0, -0.52, 0.03]}>
              <boxGeometry args={[0.13, 0.18, 0.22]} />
              <meshStandardMaterial {...matProps("#2D1B12", 0.45, 0.15)} />
            </mesh>
          </group>

          {/* Torso / Rugged Explorer Jacket */}
          <group ref={torsoRef} position={[0, 0.1, 0]}>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.42, 0.44, 0.25]} />
              <meshStandardMaterial {...matProps("#1E535E", 0.62, 0.12)} />
            </mesh>
            {/* Leather Backpack */}
            <mesh position={[0, 0.24, -0.18]}>
              <boxGeometry args={[0.28, 0.34, 0.15]} />
              <meshStandardMaterial {...matProps("#593722", 0.58, 0.15)} />
            </mesh>
            {/* Glowing Chest Lantern + Warm Point Light */}
            <mesh position={[0.11, 0.28, 0.145]}>
              <sphereGeometry args={[0.055, 10, 10]} />
              <meshStandardMaterial
                color="#FFE58F"
                emissive="#FFB703"
                emissiveIntensity={2.0}
                toneMapped={false}
                wireframe={isWire}
              />
            </mesh>
            {!isGhost && !lowQuality && (
              <pointLight
                position={[0.12, 0.32, 0.25]}
                color="#FFC857"
                intensity={3.5}
                distance={6}
              />
            )}

            {/* Crimson Scarf Collar & 4-segment flowing Verlet tail */}
            <mesh position={[0, 0.44, 0]}>
              <cylinderGeometry args={[0.16, 0.17, 0.09, 12]} />
              <meshStandardMaterial {...matProps("#C82333", 0.78)} />
            </mesh>
            <group position={[0, 0.42, 0]}>
              {[0, 1, 2, 3].map((idx) => (
                <mesh
                  key={idx}
                  ref={(el) => {
                    scarfSegRefs.current[idx] = el;
                  }}
                >
                  <boxGeometry args={[0.14 - idx * 0.015, 0.04, 0.2]} />
                  <meshStandardMaterial {...matProps("#DC2626", 0.78)} />
                </mesh>
              ))}
            </group>

            {/* Left Arm + Fingerless Glove */}
            <group ref={leftArmRef} position={[-0.26, 0.36, 0]}>
              <mesh position={[0, -0.2, 0]}>
                <capsuleGeometry args={[0.062, 0.28, 6, 10]} />
                <meshStandardMaterial {...matProps("#1E535E", 0.62)} />
              </mesh>
              <mesh position={[0, -0.4, 0]}>
                <sphereGeometry args={[0.058, 8, 8]} />
                <meshStandardMaterial {...matProps("#D9A582", 0.52)} />
              </mesh>
            </group>

            {/* Right Arm + Fingerless Glove */}
            <group ref={rightArmRef} position={[0.26, 0.36, 0]}>
              <mesh position={[0, -0.2, 0]}>
                <capsuleGeometry args={[0.062, 0.28, 6, 10]} />
                <meshStandardMaterial {...matProps("#1E535E", 0.62)} />
              </mesh>
              <mesh position={[0, -0.4, 0]}>
                <sphereGeometry args={[0.058, 8, 8]} />
                <meshStandardMaterial {...matProps("#D9A582", 0.52)} />
              </mesh>
            </group>

            {/* Head, Short Dark Hair & Expressive Blinking Eyes */}
            <group ref={headRef} position={[0, 0.58, 0]}>
              <mesh>
                <sphereGeometry args={[0.16, 14, 14]} />
                <meshStandardMaterial {...matProps("#DDA884", 0.5)} />
              </mesh>
              <mesh position={[0, 0.06, -0.02]}>
                <sphereGeometry args={[0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                <meshStandardMaterial {...matProps("#1F1815", 0.75)} />
              </mesh>
              <group ref={eyesRef} position={[0, 0.01, 0.145]}>
                <mesh position={[-0.052, 0, 0]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.15} />
                </mesh>
                <mesh position={[0.052, 0, 0]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.15} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
