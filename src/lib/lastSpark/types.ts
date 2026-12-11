export type SparkExpression =
  | "normal"
  | "happy"
  | "confused"
  | "worried"
  | "surprised"
  | "low_energy";

export type SparkAnimState =
  | "idle"
  | "walk"
  | "run"
  | "jump"
  | "carry"
  | "interact"
  | "celebrate"
  | "low_energy";

export type WorldId = 1 | 2 | 3 | 4 | 5;

export type EnergyCellSize = "small" | "medium" | "large";

export type CollectibleKind =
  | "memory_fragment"
  | "energy_crystal"
  | "robot_badge"
  | "station_log";

export type PuzzleMechanic =
  | "charging_basics"
  | "energy_routing"
  | "pressure_plates"
  | "battery_placement"
  | "irrigation_routing"
  | "light_reflection"
  | "sequence_activation"
  | "power_balancing"
  | "core_combined"
  | "final_reactor";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface RoomBox {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color?: string;
  kind?: "wall" | "platform" | "pillar" | "glass" | "machinery";
}

export interface EnergyCellDef {
  id: string;
  x: number;
  y: number;
  z: number;
  size: EnergyCellSize;
}

export interface ChargingDockDef {
  id: string;
  x: number;
  z: number;
}

export interface RoutingNodeDef {
  id: string;
  x: number;
  z: number;
  shape: "straight" | "corner";
  initialRot: number; // 0..3 (x 90 deg)
  targetRot: number; // 0..3 (for straight, targetRot % 2 === rot % 2)
}

export interface CrateDef {
  id: string;
  x: number;
  z: number;
}

export interface PressurePlateDef {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface PortableBatteryDef {
  id: string;
  x: number;
  z: number;
  capacity: number; // e.g. 50 or 100
  color: string;
}

export interface PowerSlotDef {
  id: string;
  x: number;
  z: number;
  minCapacity: number;
  label: string;
}

export interface MirrorDef {
  id: string;
  x: number;
  z: number;
  initialAngleDeg: number;
  targetAngleDeg: number;
}

export interface LightBeamPuzzleDef {
  emitterX: number;
  emitterZ: number;
  receiverX: number;
  receiverZ: number;
  mirrors: MirrorDef[];
}

export interface SequenceSwitchDef {
  id: string;
  index: number; // 0..3
  x: number;
  z: number;
  color: string;
  label: string;
}

export interface PowerBalanceSystemDef {
  id: string;
  name: string;
  targetPower: number; // 0..100
  initialPower: number;
}

export interface CollectibleDef {
  id: string;
  kind: CollectibleKind;
  title: string;
  lore: string;
  x: number;
  y: number;
  z: number;
}

export interface MovingPlatformDef {
  id: string;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  w: number;
  d: number;
  speed: number;
}

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  bgColor: string;
  fogColor: string;
  floorColor: string;
  wallColor: string;
  accentColor: string;
  ambientColor: string;
  keyLightColor: string;
}

export interface LastSparkLevel {
  id: number; // 1..10
  worldId: WorldId;
  name: string;
  objective: string;
  mechanic: PuzzleMechanic;
  storyHint: string;
  parTimeSec: number;
  roomWidth: number;
  roomDepth: number;
  spawn: Vec3;
  exitDoor: { x: number; z: number };
  geometry: RoomBox[];
  movingPlatforms?: MovingPlatformDef[];
  energyCells: EnergyCellDef[];
  chargingDocks: ChargingDockDef[];
  routingNodes?: RoutingNodeDef[];
  crates?: CrateDef[];
  pressurePlates?: PressurePlateDef[];
  portableBatteries?: PortableBatteryDef[];
  powerSlots?: PowerSlotDef[];
  lightPuzzle?: LightBeamPuzzleDef;
  sequenceSwitches?: SequenceSwitchDef[];
  sequenceOrder?: number[];
  powerBalance?: {
    budget: number;
    systems: PowerBalanceSystemDef[];
  };
  hasReactor?: boolean;
  collectibles: CollectibleDef[];
}

export interface LevelProgressRecord {
  completed: boolean;
  stars: number;
  bestTimeSec: number;
  bestBatteryPct: number;
}

export interface LastSparkSaveData {
  version: 1;
  highestUnlockedLevel: number;
  introSeen: boolean;
  endingSeen: boolean;
  levels: Record<number, LevelProgressRecord>;
  collectedIds: string[];
  settings: {
    musicVolume: number;
    sfxVolume: number;
    muted: boolean;
    quality: "low" | "medium" | "high" | "ultra";
  };
}
