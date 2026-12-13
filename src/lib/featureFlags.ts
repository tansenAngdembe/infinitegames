/**
 * Lightweight client/server-safe feature flags for incremental rollouts.
 * Defaults to enabled unless explicitly set to "false" via environment variable.
 */
export const FEATURE_FLAGS = {
  echoHeist: process.env.NEXT_PUBLIC_ENABLE_ECHO_HEIST !== "false",
  hollowOrbit: process.env.NEXT_PUBLIC_ENABLE_HOLLOW_ORBIT !== "false",
  lagstepMultiplayer: process.env.NEXT_PUBLIC_ENABLE_LAGSTEP_MULTIPLAYER !== "false",
  crease: process.env.NEXT_PUBLIC_ENABLE_CREASE !== "false",
  bounceDuel: process.env.NEXT_PUBLIC_ENABLE_BOUNCE_DUEL !== "false",
  baghChal: process.env.NEXT_PUBLIC_ENABLE_BAGH_CHAL !== "false",
  newUI: process.env.NEXT_PUBLIC_ENABLE_NEW_UI !== "false",
} as const;
