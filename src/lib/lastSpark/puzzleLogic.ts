import type { LastSparkLevel } from "./types";

export interface PuzzleRuntimeState {
  collectedCells: string[];
  chargedAtDock: boolean;
  routingRots: Record<string, number>;
  cratePositions: Record<string, { x: number; z: number }>;
  batteryPositions: Record<string, { x: number; z: number }>;
  slottedBatteries: Record<string, string>; // slotId -> batteryId
  mirrorAngles: Record<string, number>; // mirrorId -> degrees
  sequenceProgress: number[];
  powerAllocations: Record<string, number>;
  reactorIgnited: boolean;
}

export function createInitialPuzzleState(level: LastSparkLevel): PuzzleRuntimeState {
  const routingRots: Record<string, number> = {};
  level.routingNodes?.forEach((n) => {
    routingRots[n.id] = n.initialRot;
  });

  const cratePositions: Record<string, { x: number; z: number }> = {};
  level.crates?.forEach((c) => {
    cratePositions[c.id] = { x: c.x, z: c.z };
  });

  const batteryPositions: Record<string, { x: number; z: number }> = {};
  level.portableBatteries?.forEach((b) => {
    batteryPositions[b.id] = { x: b.x, z: b.z };
  });

  const mirrorAngles: Record<string, number> = {};
  level.lightPuzzle?.mirrors.forEach((m) => {
    mirrorAngles[m.id] = m.initialAngleDeg;
  });

  const powerAllocations: Record<string, number> = {};
  level.powerBalance?.systems.forEach((s) => {
    powerAllocations[s.id] = s.initialPower;
  });

  return {
    collectedCells: [],
    chargedAtDock: false,
    routingRots,
    cratePositions,
    batteryPositions,
    slottedBatteries: {},
    mirrorAngles,
    sequenceProgress: [],
    powerAllocations,
    reactorIgnited: false,
  };
}

export function isRoutingSolved(level: LastSparkLevel, state: PuzzleRuntimeState): boolean {
  if (!level.routingNodes || level.routingNodes.length === 0) return true;
  return level.routingNodes.every((n) => {
    const rot = ((state.routingRots[n.id] ?? n.initialRot) % 4 + 4) % 4;
    if (n.shape === "straight") {
      return rot % 2 === n.targetRot % 2;
    }
    return rot === n.targetRot;
  });
}

export function isPressurePlatesSolved(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  if (!level.pressurePlates || level.pressurePlates.length === 0) return true;
  const crateList = Object.values(state.cratePositions);
  return level.pressurePlates.every((plate) =>
    crateList.some((c) => Math.hypot(c.x - plate.x, c.z - plate.z) <= plate.radius)
  );
}

export function isBatterySlotsSolved(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  if (!level.powerSlots || level.powerSlots.length === 0) return true;
  return level.powerSlots.every((slot) => {
    const batId = state.slottedBatteries[slot.id];
    if (!batId) return false;
    const bat = level.portableBatteries?.find((b) => b.id === batId);
    return Boolean(bat && bat.capacity >= slot.minCapacity);
  });
}

export function isLightReflectionSolved(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  if (!level.lightPuzzle) return true;
  return level.lightPuzzle.mirrors.every((m) => {
    const ang = (((state.mirrorAngles[m.id] ?? m.initialAngleDeg) % 180) + 180) % 180;
    const target = ((m.targetAngleDeg % 180) + 180) % 180;
    return ang === target;
  });
}

export function isSequenceSolved(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  if (!level.sequenceOrder || level.sequenceOrder.length === 0) return true;
  if (state.sequenceProgress.length !== level.sequenceOrder.length) return false;
  return level.sequenceOrder.every((val, i) => state.sequenceProgress[i] === val);
}

export function isPowerBalanceSolved(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  if (!level.powerBalance) return true;
  const total = level.powerBalance.systems.reduce(
    (sum, s) => sum + (state.powerAllocations[s.id] ?? s.initialPower),
    0
  );
  if (total > level.powerBalance.budget) return false;
  return level.powerBalance.systems.every(
    (s) => (state.powerAllocations[s.id] ?? s.initialPower) === s.targetPower
  );
}

export function isDoorUnlocked(level: LastSparkLevel, state: PuzzleRuntimeState): boolean {
  switch (level.mechanic) {
    case "charging_basics":
      return state.collectedCells.length >= 2 && state.chargedAtDock;
    case "energy_routing":
    case "irrigation_routing":
      return isRoutingSolved(level, state);
    case "pressure_plates":
      return isPressurePlatesSolved(level, state);
    case "battery_placement":
      return isBatterySlotsSolved(level, state);
    case "light_reflection":
      return isLightReflectionSolved(level, state);
    case "sequence_activation":
      return isSequenceSolved(level, state);
    case "power_balancing":
      return isPowerBalanceSolved(level, state);
    case "core_combined":
      return (
        isPressurePlatesSolved(level, state) &&
        isBatterySlotsSolved(level, state) &&
        isRoutingSolved(level, state)
      );
    case "final_reactor":
      return (
        isRoutingSolved(level, state) &&
        isPowerBalanceSolved(level, state) &&
        state.reactorIgnited
      );
  }
}

export function areReactorPrereqsReady(
  level: LastSparkLevel,
  state: PuzzleRuntimeState
): boolean {
  return isRoutingSolved(level, state) && isPowerBalanceSolved(level, state);
}
