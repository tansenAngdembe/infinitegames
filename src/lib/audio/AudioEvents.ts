import type { GameSlug } from "@/types/game";

export type AudioGroup = GameSlug | "ui" | "flappy-multiplayer";

export type UiSfxEvent = "click" | "toggle";

export type SnakeSfxEvent =
  | "start"
  | "eat"
  | "bonusEat"
  | "move"
  | "collision"
  | "gameOver"
  | "newRecord";

export type TicTacToeSfxEvent =
  | "placeX"
  | "placeO"
  | "turn"
  | "opponentMove"
  | "win"
  | "draw";

export type Game2048SfxEvent =
  | "move"
  | "merge"
  | "spawn"
  | "invalid"
  | "achievement"
  | "gameOver";

export type MemoryMatchSfxEvent =
  | "flip"
  | "match"
  | "mismatch"
  | "pairComplete"
  | "complete";

export type RpsSfxEvent =
  | "countdown"
  | "reveal"
  | "win"
  | "loss"
  | "draw"
  | "newRound"
  | "opponentJoined"
  | "opponentDisconnected";

export type BrickBreakerSfxEvent =
  | "launch"
  | "paddleHit"
  | "brickHit"
  | "brickBreak"
  | "powerUp"
  | "lifeLost"
  | "levelComplete"
  | "gameOver";

export type SudokuSfxEvent =
  | "select"
  | "correct"
  | "incorrect"
  | "hint"
  | "complete";

export type SlidingPuzzleSfxEvent =
  | "slide"
  | "invalid"
  | "tilePlaced"
  | "solved";

export type WordGuessSfxEvent =
  | "keyInput"
  | "submit"
  | "correctLetter"
  | "incorrectLetter"
  | "correctWord"
  | "failedAttempt"
  | "complete";

export type FlappySfxEvent =
  | "flap"
  | "score"
  | "collision"
  | "gameOver"
  | "newHighScore";

export type FlappyMultiplayerSfxEvent =
  | "roomCreated"
  | "playerJoined"
  | "opponentReady"
  | "countdown"
  | "matchStart"
  | "flap"
  | "score"
  | "collision"
  | "elimination"
  | "opponentDisconnected"
  | "opponentReconnected"
  | "victory"
  | "defeat"
  | "draw"
  | "rematch";

export type EchoHeistSfxEvent = "uiClick";
export type ShadowPuzzleSfxEvent = "uiClick";
export type HalfsightSfxEvent = "uiClick";
export type HollowOrbitSfxEvent = "uiClick";
export type LagstepSfxEvent = "uiClick" | "key" | "laserHit" | "bladeHit" | "doorOpen" | "victory";
export type LastSparkSfxEvent = "uiClick";
export type CreaseSfxEvent = "uiClick";
export type BounceDuelSfxEvent = "uiClick";
export type BaghChalSfxEvent = "uiClick";

export interface GameSfxEventMap {
  ui: UiSfxEvent;
  snake: SnakeSfxEvent;
  "tic-tac-toe": TicTacToeSfxEvent;
  "2048": Game2048SfxEvent;
  "memory-match": MemoryMatchSfxEvent;
  "rock-paper-scissors": RpsSfxEvent;
  "brick-breaker": BrickBreakerSfxEvent;
  sudoku: SudokuSfxEvent;
  "sliding-puzzle": SlidingPuzzleSfxEvent;
  "word-guess": WordGuessSfxEvent;
  "flappy-game": FlappySfxEvent;
  "flappy-multiplayer": FlappyMultiplayerSfxEvent;
  "echo-heist": EchoHeistSfxEvent;
  "shadow-puzzle": ShadowPuzzleSfxEvent;
  halfsight: HalfsightSfxEvent;
  "hollow-orbit": HollowOrbitSfxEvent;
  lagstep: LagstepSfxEvent;
  "last-spark": LastSparkSfxEvent;
  crease: CreaseSfxEvent;
  "bounce-duel": BounceDuelSfxEvent;
  "bagh-chal": BaghChalSfxEvent;
}

export type SoundId = {
  [K in keyof GameSfxEventMap]: `${K}:${GameSfxEventMap[K]}`;
}[keyof GameSfxEventMap];

export type MusicTrackId = GameSlug;

export interface PlaySoundOptions {
  /** Playback pitch/rate multiplier (e.g. 0.85 to 1.5 for 2048 merges) */
  rate?: number;
  /** Per-trigger relative volume multiplier (0 to 1.2) */
  volume?: number;
  /** Skip cooldown throttle when strictly necessary */
  force?: boolean;
}
