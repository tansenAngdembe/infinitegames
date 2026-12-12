"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import {
  getDeviceRenderProfile,
  type DeviceRenderProfile,
} from "@/lib/three/deviceCapabilities";
import { disposeObject3D } from "@/lib/three/materials";

export interface ThreeStageContext {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  container: HTMLDivElement;
  profile: DeviceRenderProfile;
  /** Register per-frame update callback (receives clamped dt in seconds & elapsed time) */
  onFrame: (cb: (dt: number, elapsed: number) => void) => void;
  /** Register resize callback when container dimensions change */
  onResize: (cb: (width: number, height: number) => void) => void;
}

interface ThreeStageProps {
  /** Setup callback returning an optional custom cleanup function */
  setup: (ctx: ThreeStageContext) => (() => void) | void;
  /** Fallback UI rendered automatically if WebGL is unavailable or context is lost */
  fallback?: ReactNode;
  className?: string;
  ariaLabel: string;
  fov?: number;
  children?: ReactNode;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onTouchStart?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchMove?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchEnd?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

/**
 * Production-grade responsive Three.js WebGL stage wrapper:
 * - Adaptive DPR & quality based on device profile
 * - Automatic ResizeObserver camera aspect sync
 * - Pauses rendering when browser tab is hidden to save battery
 * - Handles WebGL context loss & provides clean fallback
 * - Strictly disposes GPU geometries, materials, textures, and renderer on unmount
 */
export function ThreeStage({
  setup,
  fallback,
  className = "",
  ariaLabel,
  fov = 42,
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onClick,
}: ThreeStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef(setup);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    setupRef.current = setup;
  }, [setup]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const profile = getDeviceRenderProfile();
    if (!profile.webglSupported) {
      const id = window.requestAnimationFrame(() => setWebglFailed(true));
      return () => window.cancelAnimationFrame(id);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: profile.antialias,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      const id = window.requestAnimationFrame(() => setWebglFailed(true));
      return () => window.cancelAnimationFrame(id);
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 240);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 120);

    const frameCallbacks: Array<(dt: number, elapsed: number) => void> = [];
    const resizeCallbacks: Array<(w: number, h: number) => void> = [];

    const customCleanup = setupRef.current({
      scene,
      renderer,
      camera,
      container,
      profile,
      onFrame: (cb) => frameCallbacks.push(cb),
      onResize: (cb) => resizeCallbacks.push(cb),
    });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    const syncSize = (explicitW?: number, explicitH?: number) => {
      const nextW = Math.max(
        Math.floor(explicitW ?? container.clientWidth),
        160
      );
      const nextH = Math.max(
        Math.floor(explicitH ?? container.clientHeight),
        140
      );
      if (nextW <= 0 || nextH <= 0) return;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, profile.maxDpr)
      );
      renderer.setSize(nextW, nextH, false);
      for (const cb of resizeCallbacks) cb(nextW, nextH);
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        syncSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    resizeObserver.observe(container);

    const handleWindowResize = () => {
      syncSize();
    };
    window.addEventListener("resize", handleWindowResize);
    document.addEventListener("fullscreenchange", handleWindowResize);
    document.addEventListener("webkitfullscreenchange", handleWindowResize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;
    let firstFrameDone = false;

    const handleVisibilityChange = () => {
      // Reset timestamp so returning from a hidden tab never injects a huge dt jump
      lastTime = performance.now();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      // Pause GPU work when tab is hidden
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      for (const cb of frameCallbacks) {
        cb(dt, elapsed);
      }
      renderer.render(scene, camera);

      if (!firstFrameDone) {
        firstFrameDone = true;
        setSceneReady(true);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("resize", handleWindowResize);
      document.removeEventListener("fullscreenchange", handleWindowResize);
      document.removeEventListener("webkitfullscreenchange", handleWindowResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost
      );
      if (typeof customCleanup === "function") {
        customCleanup();
      }
      disposeObject3D(scene);
      if (scene.environment) {
        scene.environment.dispose();
        scene.environment = null;
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fov]);

  return (
    <div
      role="application"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onClick={onClick}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      {webglFailed ? (
        <div className="flex h-full w-full items-center justify-center bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
          {fallback ??
            "WebGL 3D rendering is unavailable on this browser. Please enable hardware acceleration."}
        </div>
      ) : (
        <>
          <div ref={hostRef} className="h-full w-full" />
          {!sceneReady && (
            <div
              aria-live="polite"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[var(--surface-subtle)]/80 backdrop-blur-[1px]"
            >
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] shadow-xs">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
                Loading 3D scene...
              </div>
            </div>
          )}
        </>
      )}
      {children}
    </div>
  );
}
