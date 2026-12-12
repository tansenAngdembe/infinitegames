export type RpsChoice = "rock" | "paper" | "scissors";
export type RpsOutcome = "win" | "lose" | "draw";

export interface RpsRound {
  id: number;
  player: RpsChoice;
  computer: RpsChoice;
  outcome: RpsOutcome;
}

export const RPS_CHOICES: RpsChoice[] = ["rock", "paper", "scissors"];

export const RPS_LABELS: Record<RpsChoice, string> = {
  rock: "Rock",
  paper: "Paper",
  scissors: "Scissors",
};

export function getRandomRpsChoice(): RpsChoice {
  return RPS_CHOICES[Math.floor(Math.random() * RPS_CHOICES.length)];
}

export function determineRpsOutcome(
  player: RpsChoice,
  computer: RpsChoice
): RpsOutcome {
  if (player === computer) return "draw";
  if (
    (player === "rock" && computer === "scissors") ||
    (player === "paper" && computer === "rock") ||
    (player === "scissors" && computer === "paper")
  ) {
    return "win";
  }
  return "lose";
}

export function describeRpsRound(
  player: RpsChoice,
  computer: RpsChoice,
  outcome: RpsOutcome
): string {
  if (outcome === "draw") {
    return `Both chose ${RPS_LABELS[player]} — it's a draw.`;
  }
  const winner = outcome === "win" ? player : computer;
  const loser = outcome === "win" ? computer : player;

  if (winner === "rock" && loser === "scissors") {
    return outcome === "win"
      ? "Rock crushes Scissors — you win!"
      : "Rock crushes Scissors — computer wins.";
  }
  if (winner === "paper" && loser === "rock") {
    return outcome === "win"
      ? "Paper covers Rock — you win!"
      : "Paper covers Rock — computer wins.";
  }
  return outcome === "win"
    ? "Scissors cuts Paper — you win!"
    : "Scissors cuts Paper — computer wins.";
}
