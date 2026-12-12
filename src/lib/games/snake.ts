export type Direction = "UP" | "DOWN" | "LEFT" | "RIGHT";

export interface GridPoint {
  x: number;
  y: number;
}

export interface BonusFood {
  point: GridPoint;
  ticksLeft: number;
}

export interface SnakeState {
  gridSize: number;
  snake: GridPoint[];
  direction: Direction;
  food: GridPoint;
  bonus: BonusFood | null;
  score: number;
  applesEaten: number;
  status: "ready" | "playing" | "paused" | "gameover";
}

export const GRID_SIZE = 20;

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === "UP" && b === "DOWN") ||
    (a === "DOWN" && b === "UP") ||
    (a === "LEFT" && b === "RIGHT") ||
    (a === "RIGHT" && b === "LEFT")
  );
}

export function spawnFreeCell(
  gridSize: number,
  occupied: GridPoint[]
): GridPoint | null {
  const occupiedKeys = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const free: GridPoint[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!occupiedKeys.has(`${x},${y}`)) {
        free.push({ x, y });
      }
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

export function createInitialSnakeState(): SnakeState {
  const initialSnake: GridPoint[] = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ];
  return {
    gridSize: GRID_SIZE,
    snake: initialSnake,
    direction: "RIGHT",
    food: { x: 15, y: 10 },
    bonus: null,
    score: 0,
    applesEaten: 0,
    status: "ready",
  };
}

export function getTickIntervalMs(applesEaten: number): number {
  // Starts at a comfortable 145ms and smoothly accelerates down to 72ms
  return Math.max(72, 145 - applesEaten * 3);
}

export function stepSnakeState(
  state: SnakeState,
  nextDirection: Direction
): SnakeState {
  if (state.status !== "playing") return state;

  const activeDir = isOppositeDirection(state.direction, nextDirection)
    ? state.direction
    : nextDirection;

  const head = state.snake[0];
  const nextHead: GridPoint = {
    x:
      head.x +
      (activeDir === "RIGHT" ? 1 : activeDir === "LEFT" ? -1 : 0),
    y:
      head.y +
      (activeDir === "DOWN" ? 1 : activeDir === "UP" ? -1 : 0),
  };

  // Wall collision
  if (
    nextHead.x < 0 ||
    nextHead.x >= state.gridSize ||
    nextHead.y < 0 ||
    nextHead.y >= state.gridSize
  ) {
    return { ...state, direction: activeDir, status: "gameover" };
  }

  const ateFood =
    nextHead.x === state.food.x && nextHead.y === state.food.y;
  const ateBonus =
    state.bonus !== null &&
    nextHead.x === state.bonus.point.x &&
    nextHead.y === state.bonus.point.y;

  // Tail moves forward unless eating regular food
  const bodyToCheck = ateFood
    ? state.snake
    : state.snake.slice(0, state.snake.length - 1);

  const hitSelf = bodyToCheck.some(
    (seg) => seg.x === nextHead.x && seg.y === nextHead.y
  );

  if (hitSelf) {
    return { ...state, direction: activeDir, status: "gameover" };
  }

  const nextSnake = [
    nextHead,
    ...(ateFood ? state.snake : state.snake.slice(0, state.snake.length - 1)),
  ];

  let nextScore = state.score;
  let nextApples = state.applesEaten;
  let nextFood = state.food;
  let nextBonus = state.bonus
    ? { ...state.bonus, ticksLeft: state.bonus.ticksLeft - 1 }
    : null;

  if (nextBonus && nextBonus.ticksLeft <= 0) {
    nextBonus = null;
  }

  if (ateBonus) {
    nextScore += 30;
    nextBonus = null;
  }

  if (ateFood) {
    nextScore += 10;
    nextApples += 1;
    const occupied = nextBonus ? [...nextSnake, nextBonus.point] : nextSnake;
    const spawned = spawnFreeCell(state.gridSize, occupied);
    if (!spawned) {
      // Filled the entire board
      return {
        ...state,
        snake: nextSnake,
        direction: activeDir,
        score: nextScore,
        applesEaten: nextApples,
        bonus: null,
        status: "gameover",
      };
    }
    nextFood = spawned;

    // Spawn a golden bonus fruit every 5 apples if none active
    if (nextApples % 5 === 0 && !nextBonus) {
      const bonusSpot = spawnFreeCell(state.gridSize, [...nextSnake, nextFood]);
      if (bonusSpot) {
        nextBonus = { point: bonusSpot, ticksLeft: 42 };
      }
    }
  }

  return {
    ...state,
    snake: nextSnake,
    direction: activeDir,
    food: nextFood,
    bonus: nextBonus,
    score: nextScore,
    applesEaten: nextApples,
  };
}
