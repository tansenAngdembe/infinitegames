import { ANSWER_WORDS, VALID_WORDS_SET } from "@/data/words";

export type LetterStatus = "correct" | "present" | "absent" | "empty";

export interface EvaluatedLetter {
  letter: string;
  status: LetterStatus;
}

export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDailyWord(dateKey: string): string {
  // Deterministic hash based on YYYY-MM-DD so every visitor gets the same daily challenge
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % ANSWER_WORDS.length;
  return ANSWER_WORDS[index];
}

export function getRandomAnswerWord(exclude?: string): string {
  const pool = exclude
    ? ANSWER_WORDS.filter((w) => w !== exclude)
    : ANSWER_WORDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function isValidGuessWord(word: string): boolean {
  const upper = word.toUpperCase();
  return upper.length === WORD_LENGTH && VALID_WORDS_SET.has(upper);
}

/**
 * Evaluates a guess against the secret answer while handling duplicate letters accurately.
 */
export function evaluateGuess(guess: string, target: string): EvaluatedLetter[] {
  const g = guess.toUpperCase().split("");
  const t = target.toUpperCase().split("");
  const result: EvaluatedLetter[] = g.map((letter) => ({
    letter,
    status: "absent",
  }));

  const remainingCounts: Record<string, number> = {};

  // First pass: exact positional matches
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (g[i] === t[i]) {
      result[i].status = "correct";
    } else {
      remainingCounts[t[i]] = (remainingCounts[t[i]] ?? 0) + 1;
    }
  }

  // Second pass: letters present elsewhere
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i].status === "correct") continue;
    const letter = g[i];
    if ((remainingCounts[letter] ?? 0) > 0) {
      result[i].status = "present";
      remainingCounts[letter] -= 1;
    }
  }

  return result;
}

const STATUS_PRIORITY: Record<LetterStatus, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
};

export function buildKeyboardStates(
  guesses: string[],
  target: string
): Record<string, LetterStatus> {
  const map: Record<string, LetterStatus> = {};
  for (const guess of guesses) {
    const evals = evaluateGuess(guess, target);
    for (const item of evals) {
      const prev = map[item.letter] ?? "empty";
      if (STATUS_PRIORITY[item.status] > STATUS_PRIORITY[prev]) {
        map[item.letter] = item.status;
      }
    }
  }
  return map;
}
