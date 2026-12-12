export interface Pillar {
  x: number;
  gapTop: number;
  gapHeight: number;
  passed: boolean;
}

export const FLAPPY_WIDTH = 440;
export const FLAPPY_HEIGHT = 520;
export const GROUND_HEIGHT = 56;
export const BIRD_X = 112;
export const BIRD_RADIUS = 14;
export const PILLAR_WIDTH = 56;

export const GRAVITY = 1280; // px / s^2
export const FLAP_VELOCITY = -385; // px / s
export const MAX_FALL_SPEED = 520;

export function getFlappyDifficulty(score: number): {
  scrollSpeed: number;
  gapHeight: number;
  pillarSpacing: number;
} {
  const scrollSpeed = Math.min(255, 165 + score * 3.2);
  const gapHeight = Math.max(118, 152 - score * 1.1);
  const pillarSpacing = Math.max(205, 240 - score * 0.9);
  return { scrollSpeed, gapHeight, pillarSpacing };
}

export function createPillar(x: number, gapHeight: number): Pillar {
  const minTop = 64;
  const maxTop = FLAPPY_HEIGHT - GROUND_HEIGHT - gapHeight - 64;
  const gapTop = minTop + Math.random() * Math.max(20, maxTop - minTop);
  return {
    x,
    gapTop,
    gapHeight,
    passed: false,
  };
}

export function checkBirdCollision(
  birdY: number,
  pillars: Pillar[]
): boolean {
  // Ceiling or ground
  if (birdY - BIRD_RADIUS <= 0) return true;
  if (birdY + BIRD_RADIUS >= FLAPPY_HEIGHT - GROUND_HEIGHT) return true;

  // Forgiving circular hitbox slightly inset for fair gameplay feel
  const hitR = BIRD_RADIUS - 2.5;

  for (const pillar of pillars) {
    const withinX =
      BIRD_X + hitR > pillar.x && BIRD_X - hitR < pillar.x + PILLAR_WIDTH;
    if (withinX) {
      const hitsTop = birdY - hitR < pillar.gapTop;
      const hitsBottom = birdY + hitR > pillar.gapTop + pillar.gapHeight;
      if (hitsTop || hitsBottom) return true;
    }
  }
  return false;
}
