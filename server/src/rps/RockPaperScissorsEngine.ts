import type { RpsChoice } from "../../../src/lib/rps-multiplayer/protocol";

export interface RoundEvaluation {
  winnerPlayerId: string | null;
  isDraw: boolean;
  summary: string;
}

const CHOICE_LABEL: Record<RpsChoice, string> = {
  rock: "Rock",
  paper: "Paper",
  scissors: "Scissors",
};

/**
 * Pure server-authoritative Rock Paper Scissors rules engine.
 */
export class RockPaperScissorsEngine {
  evaluateRound(
    player1: { playerId: string; nickname: string; choice: RpsChoice },
    player2: { playerId: string; nickname: string; choice: RpsChoice }
  ): RoundEvaluation {
    if (player1.choice === player2.choice) {
      return {
        winnerPlayerId: null,
        isDraw: true,
        summary: `Draw — both players chose ${CHOICE_LABEL[player1.choice]}.`,
      };
    }

    const p1Wins =
      (player1.choice === "rock" && player2.choice === "scissors") ||
      (player1.choice === "scissors" && player2.choice === "paper") ||
      (player1.choice === "paper" && player2.choice === "rock");

    const winner = p1Wins ? player1 : player2;
    const loser = p1Wins ? player2 : player1;
    const verb =
      winner.choice === "rock"
        ? "crushes"
        : winner.choice === "paper"
        ? "covers"
        : "cuts";

    return {
      winnerPlayerId: winner.playerId,
      isDraw: false,
      summary: `${CHOICE_LABEL[winner.choice]} ${verb} ${CHOICE_LABEL[loser.choice]} — ${winner.nickname} wins the round!`,
    };
  }
}
