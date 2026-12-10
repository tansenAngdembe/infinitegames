import type {
  EchoHeistSimulation,
  PowerUpType,
  RawInput,
  ReplayRecording,
} from "@/lib/echoheist/core";

export interface ParticleSpawnRequest {
  x: number;
  y: number; // world Z
  height?: number;
  color: string;
  count: number;
  speed?: number;
  spreadY?: number;
  size?: number;
  life?: number;
}

export interface FloatingPopup {
  id: number;
  x: number;
  z: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface PhaseEffectState {
  active: boolean;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  wallX: number | null;
  wallZ: number | null;
  age: number;
  maxAge: number;
}

/**
 * Mutable 60-144 Hz runtime container shared across R3F meshes, camera rig,
 * particle pool, and input listeners without triggering React re-renders.
 */
export interface EchoRuntimeRef {
  sim: EchoHeistSimulation;
  alpha: number; // 0..1 interpolation factor between prevTick and currentTick
  elapsed: number; // monotonic visual seconds
  accumulator: number;
  lastStuckProgressTime: number;
  lastLootCollectedCount: number;

  // Live merged input (keyboard + mobile joystick + gamepad)
  keys: Set<string>;
  mobileMoveX: number;
  mobileMoveY: number;
  mobileSneak: boolean;
  queuedPowerUpPress: boolean;
  liveInput: RawInput;

  // Cinematic & juice timers
  hitStopRemaining: number; // ~0.4s slow-mo freeze on catch
  cameraShake: number; // decays to 0
  chromaticCatchPulse: number; // 0..1 chromatic aberration ONLY on catch
  winFlashPulse: number; // vault lights flash on exit win
  echoBirthRevealTime: number; // > 0 during "Meet your echo" cinematic
  echoBirthMaxTime: number;
  pendingNextRoundReplay: ReplayRecording | null;
  roundWinDelay: number;

  // Active VFX cues
  particleQueue: ParticleSpawnRequest[];
  popups: FloatingPopup[];
  phaseVfx: PhaseEffectState;
  smokeShockwaveAge: number;

  // Quality & FPS rolling tracker
  fpsSamples: number[];
  fpsCheckTimer: number;

  // Callback hooks
  enqueueParticles: (req: ParticleSpawnRequest) => void;
  enqueuePopup: (x: number, z: number, text: string, color: string) => void;
  triggerPowerUp: () => void;
  setActivePowerUpVisual?: (type: PowerUpType) => void;
}
