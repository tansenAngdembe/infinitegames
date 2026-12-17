/**
 * Structured English i18n catalog for Echo Heist.
 * All UI copy, tooltips, tutorial prompts, hints, and audio captions live here
 * so additional locales can be plugged in without modifying game components.
 */
export const EN_STRINGS = {
  "game.title": "ECHO HEIST",
  "game.tagline": "Outsmart your own past runs.",
  "game.subtitle":
    "Steal every amber gem and reach the exit. Next round, your exact previous run becomes a patrolling ghost guard.",

  // Menu
  "menu.playEndless": "Play Endless",
  "menu.dailyVault": "Daily Vault",
  "menu.practice": "Practice Mode",
  "menu.tutorial": "Interactive Tutorial",
  "menu.howToPlay": "How to Play",
  "menu.settings": "Settings",
  "menu.bestScores": "My Best Scores",
  "menu.resume": "Resume Heist",
  "menu.restart": "Restart Run",
  "menu.mainMenu": "Main Menu",

  // Modes
  "mode.endless": "Endless",
  "mode.daily": "Daily Vault",
  "mode.practice": "Practice",
  "mode.tutorial": "Tutorial",

  // HUD
  "hud.round": "Round",
  "hud.loot": "Loot",
  "hud.score": "Score",
  "hud.timer": "Time",
  "hud.echoes": "Echoes",
  "hud.powerUp": "Gadget",
  "hud.powerUpEmpty": "None",
  "hud.sneaking": "SNEAKING",
  "hud.exitOpen": "EXIT UNLOCKED",
  "hud.cameraFollow": "Follow Cam",
  "hud.cameraMap": "Full Map",
  "hud.slowMo": "Slow-Mo",
  "hud.echoPaths": "Echo Paths",
  "hud.pause": "Pause",
  "hud.mute": "Mute",
  "hud.unmute": "Unmute",
  "hud.dangerAlert": "ECHO NEARBY",

  // Power-ups
  "powerup.smoke.name": "Smoke Bomb",
  "powerup.smoke.short": "Blinds all Echoes for 3s",
  "powerup.decoy.name": "Holo Decoy",
  "powerup.decoy.short": "Attracts Echo vision for 4s",
  "powerup.phase.name": "Phase Step",
  "powerup.phase.short": "Dash through one thin wall",

  // Combos
  "combo.loot": "+100 LOOT",
  "combo.slick": "SLICK x2 · +100",
  "combo.ghostly": "GHOSTLY x3 · +100",
  "combo.mastermind": "MASTERMIND x4 · +100",

  // Banners
  "banner.meetEcho": "MEET YOUR ECHO",
  "banner.meetEchoSub": "Your previous run now patrols the vault.",
  "banner.vaultCleared": "VAULT CLEARED!",
  "banner.nextRound": "Deploying next Echo...",
  "banner.caught": "SPOTTED BY YOUR ECHO!",
  "banner.caughtTouch": "INTERCEPTED BY YOUR ECHO!",
  "banner.mostDangerous": "Most Dangerous Echo",

  // Catch hints (plain language)
  "hint.wall_east": "Try looping around the east wall to break line of sight.",
  "hint.wall_west": "Try looping around the west wall to break line of sight.",
  "hint.wall_north": "Slip behind the north cover wall before crossing.",
  "hint.wall_south": "Slip behind the south cover wall before crossing.",
  "hint.use_sneak": "Hold Shift (or Sneak) for tight turns around narrow corridors.",
  "hint.use_smoke": "You had a Smoke Bomb ready—press Space or E to blind Echoes for 3 seconds!",
  "hint.use_decoy": "Drop your Holo Decoy (Space or E) to pull Echo vision cones away from your path.",
  "hint.use_phase": "Use Phase Step (Space or E) to dash straight through a thin cover wall.",
  "hint.keep_distance": "Leave extra space on corners—touching an Echo catches you even outside its cone.",

  // Contextual stuck hints (after 15s idle/stuck)
  "stuck.collectLoot": "Collect every glowing amber gem to unlock the green exit portal.",
  "stuck.reachExit": "All loot collected! Head for the glowing green exit portal on the east side.",
  "stuck.useCover": "Dark cover walls block Echo vision cones. Wait behind a pillar until the beam passes.",

  // Interactive 5-step Tutorial
  "tutorial.badge": "Guided Tutorial",
  "tutorial.skip": "Skip Tutorial",
  "tutorial.step1.title": "1 / 5 · Move & Grab Loot",
  "tutorial.step1.body":
    "Use WASD, Arrow keys, or the touch stick to move to the glowing amber gem.",
  "tutorial.step2.title": "2 / 5 · Reach the Exit",
  "tutorial.step2.body":
    "Nice! The exit portal just turned green. Head into the glowing portal to complete Round 1.",
  "tutorial.step3.title": "3 / 5 · Meet Your First Echo",
  "tutorial.step3.body":
    "That neon ghost is YOUR exact Round 1 run! Watch its highlighted path and step forward.",
  "tutorial.step4.title": "4 / 5 · Hide Behind a Wall",
  "tutorial.step4.body":
    "Walls block Echo vision cones. Duck behind the center cover wall while your Echo sweeps past.",
  "tutorial.step5.title": "5 / 5 · Deploy Smoke Bomb",
  "tutorial.step5.body":
    "Press Space, E, or tap the Gadget button to trigger a Smoke Bomb and blind your Echo for 3 seconds!",
  "tutorial.done.title": "You're Ready for the Vault!",
  "tutorial.done.body":
    "Every round you survive creates another Echo (up to 6). Ready for Endless Mode?",
  "tutorial.done.cta": "Start Endless Heist",

  // Game Over & Share
  "gameover.replayLabel": "Catch Replay (Last 2.5s)",
  "gameover.retry": "One-Tap Retry",
  "gameover.copyResult": "Copy Result",
  "gameover.copied": "Result Copied!",
  "gameover.newBest": "NEW PERSONAL BEST!",

  // Settings
  "settings.sound": "Sound Effects & Ambience",
  "settings.volume": "Volume",
  "settings.quality": "Graphics Quality",
  "settings.colorBlind": "Color-Blind Symbols (Distinct Echo Shapes)",
  "settings.reducedMotion": "Reduced Motion (Disable Shake & Heavy Swoops)",
  "settings.captions": "Visual Audio Captions",
  "settings.uiScale": "HUD Scale",
  "settings.camera": "Fixed Full-Map Camera",
  "settings.replayTutorial": "Replay Interactive Tutorial",

  // Visual Audio Captions
  "caption.loot": "[SFX] Amber gem collected (+100)",
  "caption.exit": "[SFX] Exit portal unlocked",
  "caption.alert": "[SFX] Alert! Echo vision cone flared",
  "caption.caught": "[SFX] Caught by Echo",
  "caption.smoke": "[SFX] Smoke Bomb — Echoes blinded 3s",
  "caption.decoy": "[SFX] Holo Decoy deployed — 4s",
  "caption.phase": "[SFX] Phase Step dash through wall",
  "caption.powerup": "[SFX] Vault gadget picked up",
  "caption.echoBorn": "[SFX] New Echo materialized",
  "caption.victory": "[SFX] Vault cleared!",
} as const;

export type I18nKey = keyof typeof EN_STRINGS;

export function t(key: I18nKey): string {
  return EN_STRINGS[key];
}

export function formatShareResult(params: {
  round: number;
  score: number;
  mode: string;
  url: string;
}): string {
  const modePrefix =
    params.mode === "daily" ? "Echo Heist (Daily Vault)" : "Echo Heist";
  return `${modePrefix} - Round ${params.round} - ${params.score.toLocaleString()} pts - Beat my echoes! ${params.url}`;
}
