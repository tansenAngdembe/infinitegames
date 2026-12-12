export interface Brick {
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  color: string;
  points: number;
}

export const CANVAS_WIDTH = 560;
export const CANVAS_HEIGHT = 420;
export const PADDLE_WIDTH = 96;
export const PADDLE_HEIGHT = 12;
export const PADDLE_Y = CANVAS_HEIGHT - 28;
export const BALL_RADIUS = 7;

export const TOTAL_LEVELS = 4;

const ROW_COLORS = [
  "#4A6FA5",
  "#527D9E",
  "#3E8E7E",
  "#D4883A",
  "#C45B4B",
  "#6B5B95",
];

export function buildLevelBricks(level: number): Brick[] {
  const cols = 8;
  const rows = Math.min(6, 4 + Math.floor((level - 1) / 1));
  const paddingX = 24;
  const gap = 6;
  const brickWidth = (CANVAS_WIDTH - paddingX * 2 - gap * (cols - 1)) / cols;
  const brickHeight = 18;
  const topOffset = 44;

  const bricks: Brick[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Distinct architectural formations per level
      if (level === 2 && (r + c) % 4 === 0 && r > 0) continue;
      if (level === 3 && (c === 3 || c === 4) && r === rows - 1) continue;
      if (level === 4 && Math.abs(c - 3.5) > 2.5 && r === 0) continue;

      const isReinforced =
        (level >= 2 && r === 0) ||
        (level >= 3 && r === 2 && c % 2 === 0) ||
        (level === 4 && (r === 1 || r === 3) && (c === 2 || c === 5));

      const hp = isReinforced ? 2 : 1;
      bricks.push({
        x: paddingX + c * (brickWidth + gap),
        y: topOffset + r * (brickHeight + gap),
        width: brickWidth,
        height: brickHeight,
        hp,
        maxHp: hp,
        color: ROW_COLORS[r % ROW_COLORS.length],
        points: hp === 2 ? 25 : 10,
      });
    }
  }

  return bricks;
}

export function getBallSpeedForLevel(level: number): number {
  return 275 + (level - 1) * 32;
}
