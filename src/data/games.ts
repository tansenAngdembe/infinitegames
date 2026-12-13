import type { GameCategory, GameMeta, GameSlug } from "@/types/game";
import { FEATURE_FLAGS } from "@/lib/featureFlags";

export const GAME_CATEGORIES: GameCategory[] = [
  "Puzzle",
  "Arcade",
  "Brain Games",
  "Classic Games",
  "Casual Games",
];

export const GAMES: GameMeta[] = [
  {
    slug: "snake",
    title: "Snake",
    shortTitle: "Snake",
    tagline: "Guide the growing serpent, eat apples, and master tight turns.",
    shortDescription:
      "Classic arcade Snake with responsive arrow and touch controls, smooth acceleration, and high-score tracking.",
    category: "Arcade",
    tags: ["arcade", "retro", "reflex", "endless"],
    popular: true,
    difficulty: "Variable",
    estimatedTime: "2–5 min",
    scoreLabel: "Best Score",
    accentColor: "#2E7D5B",
    seoTitle: "Play Snake Online Free – Classic Browser Arcade Game",
    seoDescription:
      "Play classic Snake online for free in your browser. Collect food, grow longer, beat your personal high score, and enjoy smooth keyboard and mobile touch controls.",
    keywords: [
      "play snake online",
      "free snake game",
      "classic browser snake",
      "arcade snake game",
    ],
    overview: [
      "Snake is one of the most enduring arcade games ever created. You steer a continuously moving snake across a gridded arena, eating apples to earn points and extend your tail. Every bite increases both your length and your speed, turning open space into a tight spatial puzzle.",
      "This modern browser edition runs directly on HTML5 Canvas with crisp grid visuals, instant input buffering so rapid turns never feel dropped, and dedicated on-screen directional controls plus swipe gestures for phones and tablets.",
    ],
    howToPlay: [
      "Press Start or tap any directional key to launch the snake across the board.",
      "Collect red apples for 10 points each and golden bonus fruit for 30 points before it vanishes.",
      "Avoid colliding with the outer arena walls or any segment of your own growing tail.",
      "Speed rises smoothly every few apples collected; press Space or Pause anytime to catch your breath.",
    ],
    controls: [
      { input: "Arrow Keys / WASD", action: "Steer up, down, left, or right" },
      { input: "Swipe on Canvas", action: "Change direction on touch screens" },
      { input: "On-Screen D-Pad", action: "Precise mobile tap steering" },
      { input: "Space / P", action: "Pause or resume the current run" },
    ],
    tips: [
      "Follow a loose zig-zag or perimeter pattern once your tail occupies more than a quarter of the grid.",
      "Avoid sharp U-turns directly beside the wall—leave a one-tile safety lane whenever possible.",
      "Chase golden bonus apples only when your exit path back to open space is clear.",
    ],
    faq: [
      {
        question: "Does Snake save my high score automatically?",
        answer:
          "Yes. Your highest score is stored locally in your browser via LocalStorage with no sign-up required.",
      },
      {
        question: "Can I play Snake on mobile without a keyboard?",
        answer:
          "Yes. You can either swipe directly over the game board or use the touch-friendly directional pad below the canvas.",
      },
    ],
    relatedSlugs: ["flappy-game", "brick-breaker", "2048", "sliding-puzzle"],
  },
  {
    slug: "tic-tac-toe",
    title: "Tic Tac Toe",
    shortTitle: "Tic Tac Toe",
    tagline: "Outsmart an unbeatable AI or challenge a friend on one device.",
    shortDescription:
      "Play 3x3 Tic Tac Toe locally with two players or against Easy, Medium, and unbeatable Hard computer opponents.",
    category: "Classic Games",
    tags: ["classic", "strategy", "2-player", "board"],
    popular: true,
    difficulty: "Variable",
    estimatedTime: "1–2 min",
    scoreLabel: "Wins",
    accentColor: "#526B8A",
    seoTitle: "Play Tic Tac Toe Online Free – 2 Player & AI Modes",
    seoDescription:
      "Play Tic Tac Toe free online against Easy, Medium, or unbeatable Hard AI, or enjoy local two-player matches with an automatic scoreboard.",
    keywords: [
      "play tic tac toe online",
      "free tic tac toe",
      "tic tac toe vs computer",
      "two player tic tac toe",
    ],
    overview: [
      "Tic Tac Toe distills tactical thinking into a crisp 3x3 grid. Place three of your marks in a horizontal, vertical, or diagonal line before your opponent does—or force a draw when every square is contested.",
      "Switch effortlessly between Local 2-Player mode for quick tabletop duels and Computer mode with three distinct skill levels. Hard mode uses a complete minimax solver, making it a sharp training partner for learning forks and defensive blocks.",
    ],
    howToPlay: [
      "Choose between vs Computer or 2 Players Local, and select Easy, Medium, or Hard difficulty.",
      "Player X always moves first. Click or tap any open square to place your mark.",
      "Align three matching marks in any row, column, or diagonal to win the round.",
      "Track cumulative wins and draws on the scoreboard and start a fresh round in one click.",
    ],
    controls: [
      { input: "Click / Tap Square", action: "Place your X or O mark" },
      { input: "Mode Switcher", action: "Toggle between AI and 2-player local play" },
      { input: "New Round Button", action: "Clear the board while keeping your scoreboard" },
    ],
    tips: [
      "Taking the center square gives you access to four winning lines immediately.",
      "Create a fork—a position with two simultaneous threats—so your opponent cannot block both.",
      "Against Hard AI, play carefully on the corners and center to force a clean draw.",
    ],
    faq: [
      {
        question: "Is Hard mode really unbeatable?",
        answer:
          "Yes. Hard mode evaluates every possible remaining move using minimax search, so the best possible outcome against it is a draw.",
      },
      {
        question: "Can two people play on the same phone or computer?",
        answer:
          "Yes. Select the 2 Players mode above the board to alternate turns locally.",
      },
    ],
    relatedSlugs: ["rock-paper-scissors", "sudoku", "memory-match", "sliding-puzzle"],
  },
  {
    slug: "2048",
    title: "2048",
    shortTitle: "2048",
    tagline: "Slide and merge matching numbered tiles to forge the 2048 tile.",
    shortDescription:
      "Addictive 4x4 number puzzle with keyboard arrows, mobile swipe gestures, saved progress, and high-score tracking.",
    category: "Puzzle",
    tags: ["puzzle", "numbers", "math", "strategy"],
    popular: true,
    difficulty: "Medium",
    estimatedTime: "5–10 min",
    scoreLabel: "Best Score",
    accentColor: "#C2782E",
    seoTitle: "Play 2048 Online Free – Number Merge Puzzle Game",
    seoDescription:
      "Play 2048 online for free with smooth keyboard and swipe controls. Merge matching tiles, save your best score automatically, and chase higher powers of two.",
    keywords: [
      "play 2048 online",
      "free 2048 game",
      "number puzzle game",
      "2048 browser game",
    ],
    overview: [
      "2048 challenges you to slide numbered tiles across a 4x4 grid so identical values collide and double—2 becomes 4, 4 becomes 8, all the way up to 2048 and beyond. Every slide introduces a new 2 or 4 tile, so keeping space open is essential.",
      "Your active board and best score are saved automatically in your browser, letting you pause a promising run and continue later without losing progress.",
    ],
    howToPlay: [
      "Use your arrow keys, WASD, or swipe in any direction to shift all tiles simultaneously.",
      "When two tiles with the same number collide during a slide, they merge into a single tile worth their sum.",
      "Reach the 2048 tile to win—and optionally keep playing in Endless mode to push your high score even further.",
      "The game ends when all 16 squares are filled and no adjacent tiles can merge.",
    ],
    controls: [
      { input: "Arrow Keys / WASD", action: "Slide all tiles up, down, left, or right" },
      { input: "Swipe Anywhere on Board", action: "Slide tiles on touch devices" },
      { input: "Undo Move", action: "Step back one turn if you slip" },
    ],
    tips: [
      "Anchor your highest tile in one corner (such as bottom-right) and avoid sliding it out of place.",
      "Keep the row or column adjacent to your corner filled in descending order so chains merge effortlessly.",
      "Limit yourself mostly to two primary directions, using a third only when needed and avoiding the fourth.",
    ],
    faq: [
      {
        question: "Can I keep playing after creating the 2048 tile?",
        answer:
          "Yes. Reaching 2048 displays a victory banner with a Continue Playing button so you can aim for 4096 or higher.",
      },
      {
        question: "Is my 2048 board saved if I refresh the page?",
        answer:
          "Yes. Your current tiles, score, and all-time best score are saved automatically in LocalStorage.",
      },
    ],
    relatedSlugs: ["sudoku", "sliding-puzzle", "word-guess", "snake"],
  },
  {
    slug: "memory-match",
    title: "Memory Card Match",
    shortTitle: "Memory Match",
    tagline: "Flip cards, remember symbols, and clear the deck in minimal moves.",
    shortDescription:
      "Clean card-matching brain trainer with smooth flip animations, move counter, live timer, and three board sizes.",
    category: "Brain Games",
    tags: ["memory", "cards", "brain", "concentration"],
    popular: false,
    difficulty: "Variable",
    estimatedTime: "2–4 min",
    scoreLabel: "Best Moves",
    scoreUnit: "moves",
    lowerScoreIsBetter: true,
    accentColor: "#3D7A8A",
    seoTitle: "Play Memory Card Match Online Free – Brain Concentration Game",
    seoDescription:
      "Train your visual memory with free online Memory Card Match. Choose Easy, Medium, or Hard grids, beat your lowest move count, and race the timer.",
    keywords: [
      "memory card game online",
      "free concentration game",
      "card matching game",
      "brain training games",
    ],
    overview: [
      "Memory Card Match is a focused concentration exercise where every card begins face down. Turn over two cards per turn to uncover matching illustrated symbols. If they match, they lock face up; if not, remember their positions before they flip back.",
      "Three difficulty levels let you scale from a breezy 12-card warm-up to a demanding 24-card board, tracking both elapsed time and total moves.",
    ],
    howToPlay: [
      "Select Easy (6 pairs), Medium (8 pairs), or Hard (12 pairs).",
      "Click or tap any face-down card to reveal its icon, then select a second card.",
      "Matched pairs stay revealed; mismatched cards flip back over after a short pause.",
      "Match every pair on the board in as few moves and as little time as possible.",
    ],
    controls: [
      { input: "Click / Tap Card", action: "Flip a face-down card" },
      { input: "Difficulty Tabs", action: "Switch between 4x3, 4x4, and 6x4 grids" },
      { input: "Restart Button", action: "Shuffle a new deck immediately" },
    ],
    tips: [
      "Explore unflipped cards systematically row by row rather than tapping at random.",
      "Focus on memorizing the color and silhouette of each icon as soon as it appears.",
      "When you reveal a new symbol you have seen before, pair it on the very next move before opening new territory.",
    ],
    faq: [
      {
        question: "How is my best score recorded?",
        answer:
          "Your fewest moves for clearing a board is tracked locally, alongside separate personal records per difficulty.",
      },
      {
        question: "Does the timer start immediately?",
        answer:
          "No. The clock starts on your very first card flip so you can choose your difficulty without rush.",
      },
    ],
    relatedSlugs: ["sudoku", "word-guess", "sliding-puzzle", "tic-tac-toe"],
  },
  {
    slug: "rock-paper-scissors",
    title: "Rock Paper Scissors",
    shortTitle: "Rock Paper Scissors",
    tagline: "Fast, classic head-to-head duels against an unpredictable CPU.",
    shortDescription:
      "Play quick rounds or Best-of-5 matches of Rock Paper Scissors with instant visual reveals, streak tracking, and round history.",
    category: "Casual Games",
    tags: ["casual", "quick", "classic", "hand-game"],
    popular: false,
    difficulty: "Easy",
    estimatedTime: "1–2 min",
    scoreLabel: "Best Streak",
    scoreUnit: "streak",
    accentColor: "#8A5A44",
    seoTitle: "Play Rock Paper Scissors Online Free – Quick Browser Game",
    seoDescription:
      "Play Rock Paper Scissors online against the computer in Endless or Best-of-5 mode. Track win streaks, scoreboard totals, and round-by-round history.",
    keywords: [
      "play rock paper scissors online",
      "free rock paper scissors",
      "quick casual browser games",
    ],
    overview: [
      "Rock Paper Scissors is the timeless decision game stripped down to pure anticipation. Pick Rock, Paper, or Scissors each round while the computer makes a fair, randomized counter-selection.",
      "Play continuously in Endless mode to build your longest win streak, or switch to Best-of-5 Match mode for structured quick sets.",
    ],
    howToPlay: [
      "Pick Endless or Best-of-5 mode at the top of the arena.",
      "Select Rock, Paper, or Scissors using the buttons or keys 1, 2, and 3.",
      "Rock crushes Scissors, Scissors cuts Paper, and Paper covers Rock.",
      "Review the outcome, watch your streak climb, and keep playing or reset the scoreboard anytime.",
    ],
    controls: [
      { input: "Click / Tap Choice", action: "Throw Rock, Paper, or Scissors" },
      { input: "Keys 1 / 2 / 3", action: "Quickly select Rock, Paper, or Scissors" },
      { input: "Reset Score", action: "Clear wins, losses, draws, and history" },
    ],
    tips: [
      "Because computer throws are truly uniform and independent, every round gives you an exact one-in-three chance for each outcome.",
      "Try Best-of-5 mode for short, focused sessions with clear match winners.",
    ],
    faq: [
      {
        question: "Does the computer cheat or read my choice?",
        answer:
          "Never. The computer selects uniformly at random from Rock, Paper, and Scissors on every round.",
      },
    ],
    relatedSlugs: ["tic-tac-toe", "memory-match", "flappy-game", "snake"],
  },
  {
    slug: "brick-breaker",
    title: "Brick Breaker",
    shortTitle: "Brick Breaker",
    tagline: "Deflect the ball, shatter multi-layered brick walls, and clear levels.",
    shortDescription:
      "Smooth HTML5 Canvas arcade Brick Breaker with multiple handcrafted levels, tough multi-hit bricks, lives, and mouse or touch control.",
    category: "Arcade",
    tags: ["arcade", "paddle", "action", "levels"],
    popular: true,
    difficulty: "Medium",
    estimatedTime: "3–8 min",
    scoreLabel: "Best Score",
    accentColor: "#4A6FA5",
    seoTitle: "Play Brick Breaker Online Free – Classic Paddle Arcade Game",
    seoDescription:
      "Play Brick Breaker free in your browser. Control the paddle with mouse, touch, or keyboard, smash multi-level brick layouts, and chase high scores.",
    keywords: [
      "play brick breaker online",
      "free breakout game",
      "paddle ball browser game",
      "arcade brick breaker",
    ],
    overview: [
      "Brick Breaker brings classic paddle-and-ball arcade action to desktop and mobile screens. Launch the steel ball into rows of colorful bricks, angled precisely by where the ball meets your paddle.",
      "Progress through four handcrafted level formations featuring reinforced multi-hit bricks, escalating ball speed, and a three-life reserve to test your focus.",
    ],
    howToPlay: [
      "Press Space, click, or tap the canvas to launch the ball off your paddle.",
      "Move the paddle horizontally using your mouse, finger drag, or Arrow / A & D keys.",
      "Hit the ball near the edges of the paddle to produce sharper rebound angles and reach tricky corners.",
      "Break every brick in the stage to advance to the next level; losing all 3 lives ends the run.",
    ],
    controls: [
      { input: "Mouse / Touch Drag", action: "Glide the paddle directly to your pointer" },
      { input: "Left / Right or A / D", action: "Move the paddle with the keyboard" },
      { input: "Space / Click", action: "Launch the ball or pause/resume" },
    ],
    tips: [
      "Aim to carve a vertical channel through one side so the ball gets trapped above the top row and clears dozens of bricks automatically.",
      "Watch reinforced steel-trimmed bricks—they take two hits to shatter.",
      "Stay centered under the ball’s predicted drop zone rather than chasing it sideways at the last millisecond.",
    ],
    faq: [
      {
        question: "How many levels does Brick Breaker have?",
        answer:
          "There are four handcrafted layouts with increasing density and reinforced bricks, plus victory tracking once you clear them all.",
      },
      {
        question: "Does touch control work smoothly on mobile?",
        answer:
          "Yes. Slide your finger directly along the canvas area and the paddle tracks your horizontal position cleanly without scrolling the page.",
      },
    ],
    relatedSlugs: ["snake", "flappy-game", "2048", "sliding-puzzle"],
  },
  {
    slug: "sudoku",
    title: "Sudoku",
    shortTitle: "Sudoku",
    tagline: "Solve freshly generated 9x9 logic grids with pencil notes and hints.",
    shortDescription:
      "Full-featured 9x9 Sudoku with random puzzle generation, Easy/Medium/Hard modes, conflict highlighting, pencil notes, validation, and timer.",
    category: "Brain Games",
    tags: ["logic", "numbers", "puzzle", "daily-brain"],
    popular: true,
    difficulty: "Variable",
    estimatedTime: "8–20 min",
    scoreLabel: "Fastest Solve",
    scoreUnit: "sec",
    lowerScoreIsBetter: true,
    accentColor: "#3B5998",
    seoTitle: "Play Sudoku Online Free – 9x9 Logic Puzzle with Notes",
    seoDescription:
      "Play free online 9x9 Sudoku with randomly generated Easy, Medium, and Hard puzzles, pencil notes mode, live conflict highlighting, and puzzle validation.",
    keywords: [
      "play sudoku online",
      "free sudoku game",
      "9x9 sudoku puzzle",
      "online brain games",
    ],
    overview: [
      "Sudoku is the premier deductive number puzzle. Every 9x9 grid is divided into nine 3x3 boxes, and your goal is to fill every blank square with digits 1 through 9 so no number repeats in any row, column, or 3x3 box.",
      "Every puzzle is generated fresh in your browser with a verified solution. Use Pencil Notes mode to track candidates, spot row/column/box conflicts immediately, and validate your work whenever you want a sanity check.",
    ],
    howToPlay: [
      "Select Easy, Medium, or Hard difficulty to generate a fresh 9x9 Sudoku board.",
      "Click or tap an empty cell and enter a digit from 1 to 9 using your keyboard or the on-screen number pad.",
      "Toggle Notes mode (or press N) to pencil in small candidate numbers inside a cell.",
      "Duplicate numbers in the same row, column, or 3x3 box highlight automatically so you can catch slips early.",
    ],
    controls: [
      { input: "Click / Arrow Keys", action: "Select any square on the 9x9 grid" },
      { input: "Digits 1–9", action: "Enter a value or toggle a pencil note" },
      { input: "Backspace / Delete", action: "Erase the selected editable cell" },
      { input: "N Key / Notes Toggle", action: "Switch between Normal input and Pencil Notes" },
    ],
    tips: [
      "Scan for 'naked singles' first—cells where eight other numbers already appear in the intersecting row, column, and 3x3 box.",
      "Use Notes mode on Medium and Hard puzzles to spot hidden singles and pairs inside a 3x3 box.",
      "Selecting any filled number highlights every matching digit across the board, making cross-hatching much faster.",
    ],
    faq: [
      {
        question: "Are the Sudoku puzzles randomly generated?",
        answer:
          "Yes. A built-in backtracking solver constructs a fresh, valid completed grid and removes clues according to your chosen difficulty.",
      },
      {
        question: "Will my Sudoku progress be saved if I leave the page?",
        answer:
          "Yes. Your active grid, notes, difficulty, and elapsed timer are saved automatically in LocalStorage.",
      },
    ],
    relatedSlugs: ["2048", "word-guess", "sliding-puzzle", "memory-match"],
  },
  {
    slug: "sliding-puzzle",
    title: "Sliding Puzzle",
    shortTitle: "Sliding Puzzle",
    tagline: "Slide numbered tiles into order on classic 3x3 and 4x4 grids.",
    shortDescription:
      "Classic 8-puzzle and 15-puzzle with guaranteed solvable shuffles, move counter, live timer, and keyboard or tap controls.",
    category: "Puzzle",
    tags: ["puzzle", "tiles", "spatial", "classic"],
    popular: false,
    difficulty: "Variable",
    estimatedTime: "2–6 min",
    scoreLabel: "Best Moves",
    scoreUnit: "moves",
    lowerScoreIsBetter: true,
    accentColor: "#4E7A66",
    seoTitle: "Play Sliding Puzzle Online Free – 3x3 & 4x4 Number Tiles",
    seoDescription:
      "Play classic 3x3 and 4x4 Sliding Number Puzzles online for free. Every shuffle is mathematically guaranteed solvable, with timer and move tracking.",
    keywords: [
      "play sliding puzzle online",
      "15 puzzle game free",
      "8 puzzle browser game",
      "number tile puzzle",
    ],
    overview: [
      "The Sliding Puzzle (also known as the 8-puzzle on a 3x3 grid and the 15-puzzle on a 4x4 grid) asks you to restore scrambled numbered tiles into sequential order from 1 up to the bottom-right open slot.",
      "Every shuffle performs verified legal moves and checks board parity so you will never encounter an unsolvable arrangement. Tiles turn softly tinted when resting in their home position for clean visual feedback.",
    ],
    howToPlay: [
      "Choose 3x3 (8 tiles) for a quick challenge or 4x4 (15 tiles) for the classic test.",
      "Click, tap, or press arrow keys to slide an adjacent tile into the empty space.",
      "Arrange the numbers left-to-right, top-to-bottom starting from 1, leaving the empty slot in the bottom-right corner.",
      "Press Shuffle anytime to deal a fresh solvable board.",
    ],
    controls: [
      { input: "Click / Tap Tile", action: "Slide any tile touching the empty space" },
      { input: "Arrow Keys / WASD", action: "Slide the neighboring tile into the gap" },
      { input: "3x3 / 4x4 Switch", action: "Change grid size immediately" },
    ],
    tips: [
      "Solve the top row completely first, then the leftmost column—never disturb completed top rows unless positioning the last two tiles of a row together.",
      "To place the final two tiles of a row (like 3 and 4), position them vertically beneath the corner and rotate them into place as a pair.",
    ],
    faq: [
      {
        question: "Is every shuffled Sliding Puzzle guaranteed to be solvable?",
        answer:
          "Yes. Boards are shuffled using legal moves and validated against inversion parity, guaranteeing a solution every time.",
      },
    ],
    relatedSlugs: ["2048", "sudoku", "memory-match", "word-guess"],
  },
  {
    slug: "word-guess",
    title: "Word Guess",
    shortTitle: "Word Guess",
    tagline: "Deduce the secret five-letter word in six tries—daily or unlimited.",
    shortDescription:
      "Original five-letter word deduction game with a Daily Challenge, Unlimited Practice mode, on-screen keyboard, and streak stats.",
    category: "Brain Games",
    tags: ["word", "daily", "vocabulary", "puzzle"],
    popular: true,
    difficulty: "Medium",
    estimatedTime: "2–4 min",
    scoreLabel: "Win Streak",
    scoreUnit: "streak",
    accentColor: "#5C6BC0",
    seoTitle: "Play Word Guess Online Free – Daily 5-Letter Word Game",
    seoDescription:
      "Play Word Guess free in your browser. Solve the Daily 5-letter word challenge or switch to Unlimited mode with six attempts, keyboard support, and streak tracking.",
    keywords: [
      "word guessing game online",
      "free 5 letter word game",
      "daily word puzzle",
      "browser word game",
    ],
    overview: [
      "Word Guess challenges your vocabulary and logic with a hidden five-letter English word. After each guess, color-coded letter tiles show which letters sit in the exact right spot, which appear elsewhere in the word, and which are absent.",
      "Play the shared Daily Word challenge—automatically synced to today’s date and saved in your browser—or switch to Unlimited Practice mode whenever you want another round right away.",
    ],
    howToPlay: [
      "Type any valid five-letter English word using your keyboard or the on-screen keys, then press Enter.",
      "Green means the letter is in the secret word and in the exact position.",
      "Amber means the letter appears in the word, but in a different column.",
      "Slate gray means the letter is not in the secret word at all. Solve it within 6 tries.",
    ],
    controls: [
      { input: "Letters A–Z", action: "Type letters into the active row" },
      { input: "Enter", action: "Submit your five-letter guess" },
      { input: "Backspace", action: "Delete the last entered letter" },
      { input: "On-Screen Keyboard", action: "Tap keys on mobile or track remaining letters" },
    ],
    tips: [
      "Open with a balanced word containing common consonants and two or three distinct vowels (such as CRANE, SLATE, or AUDIO).",
      "Pay attention to duplicate letters—if a letter turns amber once and gray on a second occurrence, the answer contains only one copy.",
      "Use the shaded on-screen keyboard to avoid accidentally reusing eliminated letters.",
    ],
    faq: [
      {
        question: "What is the difference between Daily and Unlimited mode?",
        answer:
          "Daily mode serves one deterministic five-letter word per calendar day and saves your progress for today. Unlimited mode lets you play endless fresh words on demand.",
      },
    ],
    relatedSlugs: ["sudoku", "memory-match", "2048", "tic-tac-toe"],
  },
  {
    slug: "flappy-game",
    title: "Sky Hopper",
    shortTitle: "Sky Hopper",
    tagline:
      "Soar across 8 3D country worlds with 10 birds, 5 levels, Fire Mode & 4P multiplayer.",
    shortDescription:
      "3D one-tap arcade flyer featuring 10 sculpted birds, 5 difficulty levels, 8 random country worlds, Fire Flame Mode, 3 lives, and live 4-player multiplayer.",
    category: "Casual Games",
    tags: ["arcade", "one-tap", "endless", "timing", "multiplayer", "3d"],
    popular: true,
    featured: true,
    difficulty: "Variable",
    estimatedTime: "1–4 min",
    scoreLabel: "Best Score",
    accentColor: "#2D8BBA",
    seoTitle: "Play Sky Hopper Online Free – Tap-to-Fly Arcade Game",
    seoDescription:
      "Play Sky Hopper free online. Tap, click, or press Space to keep your geometric glider soaring through moving sky pillars with progressive difficulty.",
    keywords: [
      "tap to fly browser game",
      "free arcade flying game",
      "flappy style game online",
      "casual browser games",
    ],
    overview: [
      "Sky Hopper is a crisp, original one-button arcade flyer built on HTML5 Canvas. Every tap, click, or Spacebar press gives your geometric songbird a steady upward lift against gravity as you thread the gaps between scrolling stone-blue pillars.",
      "As your score climbs, pillar speed edges upward and openings tighten gradually, rewarding calm rhythm over frantic tapping.",
    ],
    howToPlay: [
      "Click, tap the canvas, or press Space / Up Arrow to start flying.",
      "Each input gives a controlled upward flap—release between flaps to let gravity arc you cleanly through gaps.",
      "Score 1 point for every pair of pillars cleared without touching an obstacle or the ground.",
      "Press Space or click Play Again after a crash for an instant restart.",
    ],
    controls: [
      { input: "Space / Up Arrow", action: "Flap upward on desktop" },
      { input: "Click / Tap Canvas", action: "Flap upward with mouse or touch" },
      { input: "Restart Button / Space", action: "Start a fresh flight right away" },
    ],
    tips: [
      "Aim to pass through the lower-middle third of each opening so you always have room to flap upward if the next gap is higher.",
      "Use short, rhythmic taps rather than double-tapping quickly, which sends you straight into the upper pillar.",
    ],
    faq: [
      {
        question: "Does Sky Hopper get harder as my score rises?",
        answer:
          "Yes. Pillar scrolling speed increases gently and vertical gap heights narrow modestly as you pass higher milestones.",
      },
    ],
    relatedSlugs: ["snake", "brick-breaker", "rock-paper-scissors", "2048"],
  },
];

export const ECHO_HEIST_GAME: GameMeta = {
  slug: "echo-heist",
  title: "Echo Heist",
  shortTitle: "Echo Heist",
  tagline:
    "3D neo-noir stealth heist where your own past runs become the patrolling guards.",
  shortDescription:
    "Steal glowing amber gems and reach the exit in a 3D stealth vault—then outsmart neon ghost Echoes replaying your exact previous runs.",
  category: "Arcade",
  tags: ["stealth", "3d", "heist", "arcade", "daily", "strategy", "solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "3–8 min",
  scoreLabel: "Best Score",
  accentColor: "#06B6D4",
  seoTitle: "Play Echo Heist Online Free – 3D Solo Stealth Heist Game",
  seoDescription:
    "Play Echo Heist free in your browser with no download or account. Steal vault loot and outsmart up to 6 neon ghost Echoes replaying your exact previous runs across Endless, Daily Vault, and Practice modes.",
  keywords: [
    "echo heist game",
    "play echo heist online",
    "free 3d stealth browser game",
    "time loop stealth game online",
    "free solo 3d web game",
  ],
  overview: [
    "Echo Heist is a stylized low-poly neo-noir 3D stealth-heist game built to run smoothly in any modern browser. In each round, you infiltrate a procedural dark-navy vault, collect every glowing amber gem, and slip through the emerald exit portal.",
    "The twist arrives immediately in Round 2: your exact Round 1 run—every turn, pause, and crouch—is replayed deterministically as a neon holographic ghost guard ('Echo') sweeping the corridors with a wall-clipped vision cone. Every round you survive spawns another Echo (up to 6 active), forcing you to outsmart your former selves using cover walls, timing, and single-round vault gadgets.",
  ],
  howToPlay: [
    "Press Play Echo Heist to launch the 3D vault (first-time players automatically start in a skippable 5-step interactive tutorial).",
    "Move with WASD, Arrow keys, a connected Gamepad, or the mobile touch joystick to collect all glowing amber loot gems.",
    "Once every gem is collected, the exit portal turns bright emerald green—reach it to clear the round and lock in your run as a new patrolling Echo.",
    "Stay out of every Echo's vision cone (cover walls block line of sight) and avoid touching Echoes. Pick up Smoke Bombs, Holo Decoys, or Phase Step gadgets to break through tight patrols.",
  ],
  controls: [
    { input: "WASD / Arrow Keys", action: "Move thief through the vault" },
    { input: "Shift (Hold)", action: "Sneak with a lower stance and quieter footsteps" },
    { input: "Space / E", action: "Trigger held gadget (Smoke Bomb, Decoy, or Phase Step)" },
    { input: "P / Escape", action: "Pause or resume your heist" },
    { input: "R", action: "Instantly restart the current run" },
    { input: "M", action: "Mute or unmute Web Audio soundscape" },
    { input: "Touch Stick + Buttons", action: "Full portrait & landscape mobile controls" },
    { input: "Gamepad (Left Stick / A / LB)", action: "Move, trigger gadget, and sneak" },
  ],
  tips: [
    "Plan ahead in Round 1: wide, clean perimeter paths leave you safer center cover lanes when that path becomes Echo #1 in Round 2.",
    "Interior cover walls block Echo vision cones completely—and Phase Step lets you dash straight through one thin cover wall.",
    "Save your Smoke Bomb (3-second blind) or Holo Decoy (4-second vision lure) for crossing overlapping multi-Echo choke points.",
    "Clearing a round without spending your gadget awards an extra +150 No-Gadget Bonus on top of your Speed Time Bonus.",
  ],
  faq: [
    {
      question: "How do Echoes work in Echo Heist?",
      answer:
        "Every input you make during a round is recorded at 60 Hz, compressed with run-length encoding, and replayed deterministically through the exact same movement simulation on the next round—including your pauses and sneaking. Up to 6 active Echoes patrol at once before the oldest fades out.",
    },
    {
      question: "What is the difference between Endless, Daily Vault, and Practice modes?",
      answer:
        "Endless mode generates fresh seeded vaults each session and saves your Top-10 local scores. Daily Vault uses your local calendar date as a deterministic seed so everyone gets the same daily vault layout without a backend. Practice mode adds a Slow-Motion toggle and visible recorded Echo paths.",
    },
    {
      question: "Does Echo Heist require an account or download?",
      answer:
        "No. Echo Heist runs 100% client-side in your browser with zero backend, zero login, and automatic LocalStorage saving for your best scores, settings, and tutorial completion.",
    },
    {
      question: "What gadgets (power-ups) can I find in the vault?",
      answer:
        "Each round spawns one vault gadget: Smoke Bomb blinds all Echoes for 3 seconds, Holo Decoy drops a holographic clone that attracts Echo vision cones for 4 seconds, and Phase Step lets you dash through one thin interior cover wall.",
    },
    {
      question: "Is Echo Heist accessible for color-blind or reduced-motion players?",
      answer:
        "Yes. Settings include Color-Blind Symbols (distinct 3D geometric crests above each Echo), Reduced Motion (disables screen shake and heavy camera swoops), Visual Audio Captions, HUD scaling, and a fixed full-map camera toggle.",
    },
  ],
  relatedSlugs: ["snake", "flappy-game", "brick-breaker", "2048"],
};

export const SHADOW_PUZZLE_GAME: GameMeta = {
  slug: "shadow-puzzle",
  title: "Shadow Puzzle 3D",
  shortTitle: "Shadow Puzzle 3D",
  tagline:
    "Rotate floating 3D objects to sculpt walkable shadow platforms on the wall.",
  shortDescription:
    "Magical 3D shadow-platformer with 30 handcrafted levels. Rotate floating relics, move the glowing lantern, and dodge falling hazards across real-time cast shadows.",
  category: "Puzzle",
  tags: ["3d", "puzzle", "platformer", "shadows", "magic", "solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "5–15 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#9333EA",
  seoTitle: "Play Shadow Puzzle 3D Online Free – 3D Shadow Platformer Game",
  seoDescription:
    "Play Shadow Puzzle 3D free in your browser. Rotate floating 3D furniture and magical relics to cast walkable shadows on the wall across 20 levels and 5 enchanted realms.",
  keywords: [
    "shadow puzzle 3d",
    "play shadow puzzle online",
    "3d shadow platformer browser game",
    "free 3d puzzle game",
    "light and shadow puzzle game",
  ],
  overview: [
    "Shadow Puzzle 3D is a magical 3D puzzle-platformer built directly for the browser. Floating 3D heirlooms—wooden chairs, ceramic teapots, carved stone columns, enchanted logs, knight's blades, and arcane tomes—hover in front of a lantern-lit wall, casting real-time shadows.",
    "Drag any floating object to rotate it in 3D space. As its shadow shifts across the wall, an analytical ray-projected collision engine rebuilds the walkable shadow silhouette in sync. Walk and jump your glowing companion across the shadows to reach the golden exit door before your lantern fades.",
  ],
  howToPlay: [
    "Click or touch and drag any floating 3D object to rotate it smoothly (or press Q and E to rotate the selected object in 15° steps).",
    "Watch how the lantern casts the object's shadow onto the wall behind it—connected shadows form solid platforms your glowing character can stand on.",
    "Use A/D or Arrow keys (or the mobile on-screen arrows) to walk, and Space or W/Up to jump across gaps toward the golden Exit Door.",
    "Complete each puzzle with fewer moves and more lantern energy remaining to earn 3 Stars and unlock all 20 levels across 5 realms.",
  ],
  controls: [
    { input: "Click / Touch & Drag Object", action: "Rotate floating 3D object to sculpt its shadow" },
    { input: "Q / E Keys", action: "Rotate selected object left or right by 15°" },
    { input: "A / D or Left / Right", action: "Walk your glowing character along shadow platforms" },
    { input: "Space / W / Up Arrow", action: "Jump across shadow gaps" },
    { input: "P / Escape", action: "Pause the game and freeze the lantern timer" },
    { input: "R", action: "Restart the current puzzle" },
  ],
  tips: [
    "Watch where the hanging lantern is positioned—in select levels the lantern sits on the right or center, reversing which way shadows project.",
    "In levels 11–20, rotating a driver object automatically turns linked gear objects or slides counterweight platforms into place.",
    "If you fall off a shadow, your character respawns at the latest checkpoint crystal with a small lantern energy penalty—no need to panic!",
  ],
  faq: [
    {
      question: "How do the shadow platforms work in Shadow Puzzle 3D?",
      answer:
        "Every floating 3D object is driven by the exact same 3D transform matrix for both Three.js real-time SpotLight shadow maps and an analytical light-to-wall ray projection grid. When you rotate an object, both its visible shadow and its walkable collision update together.",
    },
    {
      question: "How many levels and realms are included?",
      answer:
        "Shadow Puzzle 3D ships with 20 verified, solvable levels across 5 themed realms: Magical Attic, Ancient Temple, Enchanted Forest, Ancient Castle, and Magical Library.",
    },
    {
      question: "Is my level progress and star rating saved?",
      answer:
        "Yes. Unlocked levels, best star ratings, best scores, move records, and audio/quality settings are saved automatically in your browser's LocalStorage with no account needed.",
    },
  ],
  relatedSlugs: ["echo-heist", "sliding-puzzle", "2048", "sudoku"],
};

export const HALFSIGHT_GAME: GameMeta = {
  slug: "halfsight",
  title: "Halfsight",
  shortTitle: "Halfsight",
  tagline: "One world, two perspectives — Architect sees walls, Oracle sees traps.",
  shortDescription:
    "3D dual-lens puzzle-survival game. Swap lenses in Solo Flicker, tether together in 2–4p Co-op, or deceive runners in Versus Misdirection.",
  category: "Puzzle",
  tags: ["3D", "Multiplayer", "Co-op", "Maze", "Survival", "Daily"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "3–10 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#38BDF8",
  seoTitle: "Play Halfsight Free Online — 3D Dual-Perspective Co-op & Solo Game",
  seoDescription:
    "Play Halfsight free in your browser: a 3D puzzle-survival maze where Architect sees walls and Oracle sees traps. Includes 12-level campaign, Daily UTC maze, 2–4p Rope Co-op, and 2–6p Versus Misdirection.",
  keywords: [
    "halfsight game",
    "3d coop puzzle game browser",
    "dual perspective maze game",
    "free online 3d puzzle survival",
  ],
  overview: [
    "Halfsight drops you into a 3D labyrinth where both walls and deadly traps exist simultaneously, yet no single lens reveals both. The Architect lens exposes blue architectural walls while floors appear completely safe; the Oracle lens reveals crimson spikes, sweeping lasers, rail sweepers, collapsing tiles, and pits while walls fade into mist.",
    "In Solo Flicker, swap lenses with Q or Tab using regenerating Flicker charges—complete the 3-lesson Tutorial, conquer 12 rising Campaign sectors, climb Endless floors, or race today's deterministic UTC Daily Maze.",
    "Team up online in 2–4 player Co-op with alternating permanent lenses, a 3D ping wheel, shared lives, and a live physics rope tether—or test your nerve in 2–6 player Versus Misdirection where one Omniscient Guide can lie to trap Runners!",
  ],
  howToPlay: [
    "Move with WASD or Arrow keys, drag with the mouse to rotate the camera, hold Shift to sprint, and press Space to jump.",
    "In Solo Flicker, press Q or Tab to swap between Architect (walls) and Oracle (traps). Each swap spends 1 of 3 regenerating Flicker charges and causes a 0.5s blink.",
    "Remember: hidden walls still block you and hidden traps still kill you regardless of your active lens.",
    "Hold C to open the Ping Wheel and place 5-second world markers (Go, Wait, Danger, Wall, Look, Safe) for your team.",
  ],
  controls: [
    { input: "WASD / Arrows", action: "Move explorer" },
    { input: "Mouse Drag", action: "Rotate 3D camera" },
    { input: "Q / Tab", action: "Swap Architect ↔ Oracle lens (Solo)" },
    { input: "Shift / Space", action: "Sprint / Jump" },
    { input: "Hold C", action: "Open 3D Ping Wheel" },
    { input: "V", action: "Toggle 3rd-person / 1st-person camera" },
  ],
  tips: [
    "In Solo Flicker, scan a corridor in Architect view first, memorize the turns, then swap to Oracle to time your sprint past traps.",
    "In Co-op, let the Architect lead turns while the Oracle calls out Danger and Safe pings—watch your rope tension near pits!",
    "In Versus Misdirection, don't blindly trust every 'SAFE' ping from the Guide—watch how other runners fare first.",
  ],
  faq: [
    {
      question: "Do hidden walls and traps still affect me in Halfsight?",
      answer:
        "Yes! Both walls and hazards are always physically active in the simulation. Switching lenses only changes what you can see.",
    },
    {
      question: "How does the Daily Challenge work without an account?",
      answer:
        "The Daily Challenge generates a deterministic maze from today's UTC date so every player gets the exact same layout. Your best time and star rating are stored locally in your browser with a copyable share string.",
    },
    {
      question: "How do I play Co-op or Versus with friends?",
      answer:
        "Click Co-op & Versus Online in the Halfsight menu, enter a nickname, create a private room, and share the 6-character code or invite link.",
    },
  ],
  relatedSlugs: ["shadow-puzzle", "echo-heist", "flappy-game", "sliding-puzzle"],
};

export const HOLLOW_ORBIT_GAME: GameMeta = {
  slug: "hollow-orbit",
  title: "Hollow Orbit",
  shortTitle: "Hollow Orbit",
  tagline: "Run inside a hollow planet and flip gravity across the central sun.",
  shortDescription:
    "3D inside-out gravity-flip adventure across 8 themed hollow worlds and 40 levels. Collect seeds, dodge the core sun, and race your own Time Trial ghost.",
  category: "Arcade",
  tags: ["3D", "Gravity", "Platformer", "Daily", "Endless", "Solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "2–8 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#22D3EE",
  seoTitle: "Play Hollow Orbit Free Online — 3D Inside-Out Hollow Planet Game",
  seoDescription:
    "Play Hollow Orbit free in your browser: flip gravity inside a 3D hollow planet across 8 worlds and 40 levels, Daily Orbit, Endless Descent, Time Trial ghosts, and Blender-style Inspect Mode.",
  keywords: [
    "hollow orbit game",
    "hollow planet 3d browser game",
    "gravity flip arcade game",
    "free 3d web game no download",
  ],
  overview: [
    "Hollow Orbit places you inside a vast hollow planet where the horizon curves dramatically upward overhead, revealing forests, villages, and ruins upside-down around a glowing miniature sun.",
    "Press Space or tap to flip gravity, launching your explorer across the open core toward the opposite shell. Lightly steer mid-air using the live trajectory arc preview to dodge the sun's heat zone, drifting rocks, wind streams, and unsafe landing patches.",
    "Master 8 unique worlds and 40 solver-verified levels—from Emerald Canopy and Frost Vault to Neon Ring and Core Forge—plus Daily Orbit, Endless Descent, Time Trial ghosts, and a Blender-style 3D Inspect Mode.",
  ],
  howToPlay: [
    "Run along the curved inner surface with A / D or Left / Right arrow keys (or hold left/right buttons on mobile).",
    "Press Space or tap Flip Gravity to lift off and soar across the hollow core toward the opposite side of the planet.",
    "Watch the dotted trajectory arc and pulsing landing marker (green = safe, red = hazard) while steering lightly in mid-air.",
    "Reach the glowing Exit Gate for 1 star, collect all 3 golden seeds for 2 stars, and finish within par flips and time for 3 stars.",
  ],
  controls: [
    { input: "Space / Click / Tap", action: "Flip gravity across the core" },
    { input: "A / D or ← / →", action: "Run on shell & steer mid-air" },
    { input: "R", action: "Instant level retry" },
    { input: "Esc / P", action: "Pause menu" },
    { input: "I", action: "Toggle 3D Inspect Mode" },
    { input: "M", action: "Mute / unmute audio" },
  ],
  tips: [
    "Steer wide around the central sun's heat halo—if you hear the heat sizzle, curve outward immediately.",
    "Every safe landing automatically updates your checkpoint, so don't hesitate to chain two clean flips instead of one risky leap.",
    "In Neon Ring (World 5), aim slightly ahead of the Exit Gate since the entire hollow shell slowly rotates while you cross the core.",
  ],
  faq: [
    {
      question: "How many worlds and levels are in Hollow Orbit?",
      answer:
        "Hollow Orbit features 8 themed hollow worlds with 5 levels each (40 total campaign levels), plus Daily Orbit, Endless Descent, and Time Trial ghost races.",
    },
    {
      question: "Does Hollow Orbit require an account or download?",
      answer:
        "No. Hollow Orbit runs 100% client-side in your browser and saves your stars, best times, compressed Time Trial ghosts, and accessibility settings automatically in LocalStorage.",
    },
    {
      question: "What is Inspect Mode?",
      answer:
        "Press I (or click the Eye icon) to freeze the scene and freely orbit around your explorer or the hollow planet, switch between Material, Clay, and Wireframe shading, adjust depth of field, and download a PNG screenshot.",
    },
  ],
  relatedSlugs: ["halfsight", "shadow-puzzle", "echo-heist", "flappy-game"],
};

export const LAGSTEP_GAME: GameMeta = {
  slug: "lagstep",
  title: "Lagstep",
  shortTitle: "Lagstep",
  tagline: "Steer the cyan Orb — your Runner follows the exact same path 2 seconds later.",
  shortDescription:
    "Solo and 2–4 player online competition. Steer an immune cyan Orb while your Runner follows 2 seconds later—survive lasers & blades in Last Runner Standing.",
  category: "Puzzle",
  tags: ["3D", "Multiplayer", "Co-op", "Isometric", "Timing", "Solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "2–8 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#3AD6E8",
  seoTitle: "Play Lagstep Free Online — 3D Isometric 2-Second Delay Puzzle Game",
  seoDescription:
    "Play Lagstep free in your browser: steer a glowing cyan Orb across neo-noir vaults while a 3D Runner follows your exact path 2 seconds behind. Dodge lasers, spinning blades, grab keys, and unlock the exit.",
  keywords: [
    "lagstep game",
    "3d isometric puzzle game",
    "delay path puzzle browser game",
    "free 3d web game no download",
  ],
  overview: [
    "Lagstep is a stylized low-poly 3D neo-noir puzzle game with a mind-bending timing twist: you directly steer a glowing cyan Orb, and a human Runner follows your exact recorded footsteps precisely 2.0 seconds later.",
    "Because the Orb is immune to hazards, you can freely cross laser beams and spinning blades—but your Runner is not. Every turn, pause, and dodge you make with the Orb must be timed 2 seconds ahead so the Runner slips through laser cycles and around whirling floor blades unscathed.",
    "Collect the golden key with your Runner to retract the red security gate, then lead your Runner through the glowing green Exit Portal across 8 handcrafted isometric vault rooms.",
  ],
  howToPlay: [
    "Move the glowing cyan Orb using WASD, Arrow Keys, or the on-screen mobile joystick/D-pad.",
    "Watch the glowing cyan trail behind the Orb—your Runner will trace that exact path 2.0 seconds later.",
    "Time your Orb's pauses and sprints 2 seconds ahead of pulsing red Laser Beams and Spinning Blades so the Runner crosses safely.",
    "Guide the Runner over the floating Gold Key to unlock the Exit Door, then lead the Runner into the green Exit Portal to clear the room.",
  ],
  controls: [
    { input: "WASD / Arrow Keys", action: "Steer the glowing cyan Orb" },
    { input: "Touch D-Pad / Drag", action: "Steer the Orb on mobile & tablet" },
    { input: "R", action: "Instant room retry" },
    { input: "Space / Enter", action: "Start or advance to next room" },
    { input: "F", action: "Toggle fullscreen" },
  ],
  tips: [
    "Stop the Orb in a safe tile for 2 seconds whenever you want the Runner to pause and wait for a laser cycle to turn off.",
    "You can cross an active laser with the Orb right before it turns off—by the time your Runner arrives 2 seconds later, the beam will be inactive!",
    "Keep an eye on the cyan lag trail: it shows the exact path your Runner is about to walk.",
  ],
  faq: [
    {
      question: "Why doesn't the Orb take damage from lasers or blades?",
      answer:
        "The cyan Orb is an intangible guide drone that is completely immune to hazards. The challenge of Lagstep is thinking 2 seconds ahead so the human Runner following your trail stays safe.",
    },
    {
      question: "Does Lagstep save my progress?",
      answer:
        "Yes! Completed rooms, best times, and 1–3 star ratings are saved locally in your browser's LocalStorage with no account required.",
    },
    {
      question: "Can I play Lagstep on mobile and tablet?",
      answer:
        "Yes! Lagstep includes responsive isometric scaling, automatic fullscreen support, and touch controls for phones and tablets.",
    },
  ],
  relatedSlugs: ["echo-heist", "halfsight", "shadow-puzzle", "hollow-orbit"],
};

export const LAST_SPARK_GAME: GameMeta = {
  slug: "last-spark",
  title: "Last Spark",
  shortTitle: "Last Spark",
  tagline: "Guide a cute chibi robot through an abandoned space station to reignite the Central Reactor.",
  shortDescription:
    "3D chibi puzzle-adventure across 5 themed station worlds and 10 handcrafted levels. Solve energy routing, pressure plates, batteries, mirrors, sequences, and power balancing.",
  category: "Puzzle",
  tags: ["3D", "Adventure", "Robot", "Physics", "Story", "Solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "10–25 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#38BDF8",
  seoTitle: "Play Last Spark Free Online — 3D Chibi Robot Space Station Puzzle Adventure",
  seoDescription:
    "Play Last Spark free in your browser: control SPARK, a cute chibi maintenance robot with Rapier 3D physics, across 5 worlds, 10 handcrafted levels, and 6 electrical puzzle mechanics.",
  keywords: [
    "last spark game",
    "3d robot puzzle adventure browser",
    "chibi 3d web game",
    "free online 3d puzzle game",
  ],
  overview: [
    "Last Spark is a 3D sci-fi puzzle-adventure where you play as SPARK, a tiny chibi maintenance robot who awakens inside an abandoned, powerless space station.",
    "Explore 5 distinct worlds—The Awakening, The Maintenance Wing, The Hydroponic Garden, The Research Lab, and The Core—across 10 handcrafted levels. Manage your internal battery with energy cells and charging docks while mastering 6 unique puzzle mechanics: Energy Routing, Heavy Crates & Pressure Plates, Portable Battery Placement, Solar Light Reflection, Sequence Switches, and Power Balancing.",
    "Collect hidden Memory Fragments, Energy Crystals, Robot Badges, and Station Logs to uncover why the crew evacuated—and reignite the Central Reactor in the emotional finale.",
  ],
  howToPlay: [
    "Move SPARK with WASD or Arrow Keys, drag the mouse (or swipe on mobile) to orbit the 3D camera, press Space to jump, and hold Shift to run.",
    "Press E (or tap Use on mobile) near electrical junctions, heavy crates, portable batteries, solar mirrors, sequence switches, or power consoles to interact.",
    "Keep an eye on your battery percentage—collect glowing Energy Cells or stand on blue Station Charging Docks to recharge.",
    "Solve each sector's puzzle to turn the Exit Bulkhead green, then walk through to unlock the next level.",
  ],
  controls: [
    { input: "WASD / Arrows", action: "Move SPARK" },
    { input: "Mouse Drag / Swipe", action: "Rotate 3rd-person camera" },
    { input: "Space", action: "Jump" },
    { input: "E / Use Button", action: "Interact / Pick Up / Rotate" },
    { input: "Shift", action: "Run (uses battery)" },
    { input: "ESC", action: "Pause menu" },
  ],
  tips: [
    "Never worry about getting soft-locked on battery: every sector has a Station Charging Dock that freely recharges SPARK to 100%.",
    "Explore corners and elevated platforms to find pink Memory Fragments and Station Logs that unlock entries in your Collection archive.",
    "In Level 10, align both reactor conduits and tune both Core Power consoles to 50 MW before approaching the Central Reactor.",
  ],
  faq: [
    {
      question: "How many worlds and levels are in Last Spark?",
      answer:
        "Last Spark features 5 visually distinct station worlds with 2 handcrafted levels each (10 total levels), 6 puzzle mechanics, 10 story collectibles, and an opening and ending cinematic.",
    },
    {
      question: "Does Last Spark save my progress?",
      answer:
        "Yes! Unlocked levels, 1–3 star ratings, best times, battery efficiency, discovered collectibles, and audio/quality settings are automatically saved in LocalStorage.",
    },
    {
      question: "Can I play Last Spark on mobile?",
      answer:
        "Yes! Mobile and tablet devices automatically display a responsive touch D-pad, Jump and Use buttons, and swipe-to-rotate camera controls.",
    },
  ],
  relatedSlugs: ["lagstep", "shadow-puzzle", "hollow-orbit", "echo-heist"],
};

export const CREASE_GAME: GameMeta = {
  slug: "crease",
  title: "Crease",
  shortTitle: "Crease",
  tagline:
    "Fold a 3D sheet of paper to bridge impossible gaps, hide spikes, and reach the exit flag.",
  shortDescription:
    "3D paper folding puzzle-platformer with 48 levels across 8 paper worlds, Daily Crease, Endless, and Practice modes—free in your browser, no download.",
  category: "Puzzle",
  tags: ["3d", "puzzle", "paper-folding", "origami", "daily", "solo"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "3–10 min",
  scoreLabel: "Stars",
  scoreUnit: "★",
  accentColor: "#D97706",
  seoTitle: "Play Crease Online Free – 3D Paper Folding Puzzle Game",
  seoDescription:
    "Play Crease free online with no download. Fold a 3D sheet of paper across 48 handcrafted levels in 8 paper worlds, tackle Daily Crease, or climb Endless mode.",
  keywords: [
    "paper folding game",
    "crease puzzle game",
    "3d paper puzzle browser game",
    "origami puzzle platformer online",
    "free solo 3d puzzle game no download",
  ],
  overview: [
    "Crease is a tactile 3D paper-folding puzzle-platformer set on a sunlit wooden desk. Your handheld-console explorer can only walk on connected, visible paper—gaps, pits, and spikes block the path.",
    "Fold any vertical or horizontal crease to mirror half the sheet cleanly over the rest. Platforms that were far apart touch to form new bridges, spikes vanish underneath folded layers, and switches or keys line up right beside you. Master 48 solver-verified levels across 8 distinct paper worlds—from Notebook and Origami Garden to Newspaper City, Treasure Map, Blueprint, Wrapping Paper, Comic Book, and Gold Foil.",
    "Play solo across the 48-level Campaign, Daily Crease (a shared date-seeded sheet with spoiler-free result sharing), Endless streak mode, or Practice mode with free hints—100% client-side in your browser.",
  ],
  howToPlay: [
    "Move your explorer with WASD or Arrow keys (or the mobile D-pad) across connected paper tiles.",
    "Press Tab (or click a crease pill) to cycle candidate fold lines—a crisp dotted guide previews where the sheet will fold.",
    "Press Enter (or click Fold!) to hinge the paper over in 3D, carrying your explorer if they stand on the folded half.",
    "Bridge gaps, cover spikes, press switches, grab keys, and reach the red Exit Flag within the fold limit—beat par to earn 3 Stars.",
  ],
  controls: [
    { input: "WASD / Arrow Keys", action: "Walk explorer across connected paper tiles" },
    { input: "Tab / Click Crease", action: "Select next available fold line" },
    { input: "Enter / Fold Button", action: "Fold the sheet along the dotted crease" },
    { input: "Z / Undo Button", action: "Unfold one step cleanly" },
    { input: "H / Hint Button", action: "Highlight the solver's next fold" },
    { input: "R / Reset Button", action: "Unfold the entire sheet back to start" },
  ],
  tips: [
    "Watch the dotted crease line carefully—if your explorer stands on the folding half, they ride the paper over to the mirrored tile!",
    "Folding ordinary paper on top of spikes hides the spikes safely underneath.",
    "Locked gray paper tiles cannot be folded across—plan your creases around them or use Tear lines to split the sheet first.",
    "Beat the par fold count on every sheet to earn 3 Stars and unlock later worlds faster.",
  ],
  faq: [
    {
      question: "How many worlds and levels are in Crease?",
      answer:
        "Crease features 8 themed paper worlds with 6 solver-verified levels each (48 campaign levels total), plus a daily date-seeded Daily Crease, Endless mode, and Practice mode with free hints.",
    },
    {
      question: "Does Crease require a download or account?",
      answer:
        "No. Crease runs 100% client-side in your browser using Three.js and React Three Fiber with no downloads or accounts. Campaign stars, Daily Crease streaks, and accessibility settings save locally in LocalStorage.",
    },
    {
      question: "Is every level guaranteed to be solvable?",
      answer:
        "Yes. Every one of the 48 campaign levels and every generated Daily Crease sheet is verified by our built-in deterministic fold solver.",
    },
  ],
  relatedSlugs: ["last-spark", "shadow-puzzle", "lagstep", "echo-heist"],
};

export const BOUNCE_DUEL_GAME: GameMeta = {
  slug: "bounce-duel",
  title: "Bounce Duel",
  shortTitle: "Bounce Duel",
  tagline:
    "Neon 3D arena fights between bouncing balls with faces, 11 weapons, shields, and 10 hearts.",
  shortDescription:
    "Free online 3D ball battle game with Solo AI duels, Endless Survival waves, Local 2-Player, and 2–4 Player Online Multiplayer—no download required.",
  category: "Arcade",
  tags: ["3d", "arcade", "action", "multiplayer", "2-player", "physics"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "1–5 min",
  scoreLabel: "Best Score",
  accentColor: "#38BDF8",
  seoTitle: "Play Bounce Duel Online Free – 3D Ball Battle & 2-Player Multiplayer Game",
  seoDescription:
    "Play Bounce Duel free in your browser with no download. Battle AI in Solo and Endless Survival waves, play Local 2-Player, or fight 2–4 players online.",
  keywords: [
    "bounce duel game",
    "free online ball game",
    "ball battle game",
    "2 player games",
    "multiplayer browser game",
    "no download",
  ],
  overview: [
    "Bounce Duel is a fast, juicy 3D neon-arcade ball battle game built directly for your browser. Glossy bouncing balls with expressive cartoon faces, unique accessories, and 10-heart health bars clash inside a glowing circular ring on a dark grid floor.",
    "Equip 11 distinct weapons and utilities—from Spin Minigun, Scatter Shotgun, Rail Sniper, and Charge Laser to Plasma Blade, Arc Boomerang, Bomb Launcher, Hex Shield, Flux Magnet, and Turbo Boots. Every shot kicks back with real physics recoil, bullets ricochet off the glowing ring, and Sudden Death shrinks the arena after 40 seconds so no duel ever stalls.",
    "Steer your own ball in Play Solo (Easy, Medium, Hard AI), climb Endless Survival Waves, share a keyboard in Local 2-Player, customize hearts and arena size in Custom Match, or battle up to 4 friends in Online Free-For-All with unique ball locking.",
  ],
  howToPlay: [
    "Pick your favorite ball character and launch Play Solo, Endless Survival Waves, Local 2-Player, or Online Multiplayer.",
    "Steer your ball with WASD / Arrow keys (or mobile touch pad), press Space to dash & dodge, and grab glowing weapon/shield pickups.",
    "Your equipped weapon fires automatically at the nearest rival—use recoil, wall ricochets, and shields to outlast every opponent.",
    "Record a video clip or copy your match result right from the arena HUD.",
  ],
  controls: [
    { input: "WASD / Arrow Keys", action: "Steer your ball around the neon ring" },
    { input: "Space", action: "Dash impulse to dodge incoming shots" },
    { input: "Local P2: Arrows + Enter", action: "Steer & dash for Player 2 on one keyboard" },
    { input: "P / Escape", action: "Pause or resume the duel" },
    { input: "M", action: "Mute or unmute Web Audio SFX" },
    { input: "R", action: "Instant rematch after a fight" },
  ],
  tips: [
    "Heavy weapons like Rail Sniper and Scatter Shotgun have strong recoil—use that kickback to launch yourself out of danger!",
    "Plasma Blade swings deflect incoming enemy bullets right back at them.",
    "Grab Hex Shield when low on hearts—it absorbs an entire 2-heart Sniper or Laser hit cleanly.",
    "After 40 seconds, Sudden Death shrinks the neon ring—stay near the center to control pickups.",
  ],
  faq: [
    {
      question: "What modes are available in Bounce Duel?",
      answer:
        "Bounce Duel includes Play Solo (Easy, Medium, and Hard AI), Endless Survival Waves, Local 2-Player on one device, Custom Match settings (5/10/20 hearts, arena size, item spawn rate), and 2–4 Player Online Multiplayer.",
    },
    {
      question: "Can I play Bounce Duel with friends?",
      answer:
        "Yes! Play Local 2-Player on one device (WASD vs Arrow Keys) or open Online Multiplayer to create a private 6-character room or join Quick Match with 2 to 4 players.",
    },
    {
      question: "Does Bounce Duel require a download or account?",
      answer:
        "No. Bounce Duel runs 100% in your browser with no download and no account required. Solo wins, survival wave records, and accessibility settings save locally in LocalStorage.",
    },
  ],
  relatedSlugs: ["crease", "lagstep", "last-spark", "echo-heist"],
};

export const BAGH_CHAL_GAME: GameMeta = {
  slug: "bagh-chal",
  title: "Bagh-Chal 3D",
  shortTitle: "Bagh-Chal",
  tagline: "Nepal's traditional 3D strategy clash of 4 prowling Tigers against 20 Goats.",
  shortDescription:
    "Play traditional Nepali Bagh-Chal (Tigers and Goats) in interactive 3D! Outsmart 4 AI tiers across 5 heritage courtyards, master the 7-lesson tutorial, or duel friends in 2-player online rooms.",
  category: "Classic Games",
  tags: ["strategy", "traditional", "nepali", "board", "3d", "multiplayer"],
  popular: true,
  featured: true,
  difficulty: "Variable",
  estimatedTime: "4–12 min",
  scoreLabel: "Wins",
  accentColor: "#D97706",
  seoTitle: "Play Bagh-Chal 3D Online Free – Traditional Nepali Tigers & Goats Game",
  seoDescription:
    "Play Bagh-Chal (Tigers and Goats), Nepal's iconic asymmetric strategy board game, in 3D right in your browser. Play Solo vs 4 AI engines or challenge friends in live 2-player online rooms.",
  keywords: [
    "play bagh chal online",
    "baghchal 3d game",
    "tigers and goats board game",
    "nepali traditional board game",
    "bagh chal multiplayer",
  ],
  overview: [
    "Bagh-Chal (बाघचाल — 'Moving Tigers') is Nepal's celebrated asymmetric two-player strategy board game played on a 5×5 intersection grid with carved orthogonal and diagonal lines. Four Bengal Tigers start on the four corners while twenty Himalayan Goats enter the board one turn at a time.",
    "This 3D browser edition brings traditional carved Nepali walnut, teak, and Patan Durbar ebony boards to life with articulated 3D Tiger and Goat models, a 7-lesson interactive tutorial, 5 progressive solo levels powered by Alpha-Beta and Iterative-Deepening AI, and server-authoritative 2-player online rooms.",
  ],
  howToPlay: [
    "Goats always move first. During Phase 1 (Placement), place 1 Goat per turn from your 20-Goat reserve onto any empty intersection.",
    "Tigers move 1 step along a carved board line to an adjacent empty point, or leap over an adjacent Goat in a straight connected line into an empty point directly beyond to capture it.",
    "Once all 20 Goats have been placed, Phase 2 (Movement) begins and Goats slide 1 step along any connected board line.",
    "Tigers win immediately upon capturing 5 Goats; Goats win by surrounding and immobilizing all 4 Tigers so none can make a legal move.",
  ],
  controls: [
    { input: "Click / Tap Intersection", action: "Place a Goat (Phase 1) or select your 3D Tiger / Goat" },
    { input: "Click / Tap Green or Red Ring", action: "Slide to an empty point or leap-capture an adjacent Goat" },
    { input: "Drag Board / Pinch & Scroll", action: "Orbit and zoom the 3D Nepali courtyard camera" },
    { input: "Eye / Camera Icons", action: "Toggle Top-Down view or reset the 3D camera angle" },
    { input: "Undo Button (Solo Mode)", action: "Step back your last turn against the AI" },
  ],
  tips: [
    "As Goats, secure outer border points in pairs so the landing spot behind every Goat is occupied or off the edge of the board.",
    "Watch the gold diagonal hub intersections (corners, center C3, and even-parity points)—pieces can only move or jump diagonally along visible carved lines!",
    "As Tigers, leave the corners early to claim C3 and the inner diamond where 8 connected lines give maximum fork threats.",
  ],
  faq: [
    {
      question: "What are the authentic rules of Bagh-Chal?",
      answer:
        "Bagh-Chal pits 4 Tigers starting on the 4 corners against 20 Goats starting off-board. Goats place 1 piece per turn until all 20 are placed, then slide 1 step along connected lines. Tigers can move 1 step or jump-capture 1 adjacent Goat along a straight connected line during both phases. Tigers win by capturing 5 Goats; Goats win by trapping all 4 Tigers.",
    },
    {
      question: "Can I play Bagh-Chal online with a friend?",
      answer:
        "Yes! Open Online Multiplayer to create a private room (choose Tigers or Goats and share your 6-character code or invite link), join a friend's room code, or enter Quick Match to pair automatically with another online player.",
    },
    {
      question: "Does Bagh-Chal 3D include a tutorial for beginners?",
      answer:
        "Yes. Click Interactive Tutorial on the game menu to play through 7 hands-on lessons covering the 25-point board lines, Tiger jump captures, safe Goat blocking, Placement Phase, Movement Phase, and winning strategies.",
    },
  ],
  relatedSlugs: ["tic-tac-toe", "crease", "shadow-puzzle", "echo-heist"],
};

const TOP_SHOWCASE_GAMES: GameMeta[] = [
  ...(FEATURE_FLAGS.echoHeist ? [ECHO_HEIST_GAME] : []),
  ...(FEATURE_FLAGS.bounceDuel ? [BOUNCE_DUEL_GAME] : []),
  ...(FEATURE_FLAGS.crease ? [CREASE_GAME] : []),
  LAGSTEP_GAME,
  SHADOW_PUZZLE_GAME,
  HALFSIGHT_GAME,
  LAST_SPARK_GAME,
  ...(FEATURE_FLAGS.baghChal ? [BAGH_CHAL_GAME] : []),
  ...(FEATURE_FLAGS.hollowOrbit ? [HOLLOW_ORBIT_GAME] : []),
];

const ALL_GAMES_LIST: GameMeta[] = [...TOP_SHOWCASE_GAMES, ...GAMES];

// Place the flagship 3D games at the top of the catalog while keeping GAMES_BY_SLUG exhaustive
export const ALL_CATALOG_GAMES: GameMeta[] = ALL_GAMES_LIST;
GAMES.unshift(...TOP_SHOWCASE_GAMES);

export const GAMES_BY_SLUG: Record<GameSlug, GameMeta> = [
  ...GAMES,
  ...(FEATURE_FLAGS.baghChal ? [] : [BAGH_CHAL_GAME]),
  ...(FEATURE_FLAGS.bounceDuel ? [] : [BOUNCE_DUEL_GAME]),
  ...(FEATURE_FLAGS.crease ? [] : [CREASE_GAME]),
  ...(FEATURE_FLAGS.echoHeist ? [] : [ECHO_HEIST_GAME]),
  ...(FEATURE_FLAGS.hollowOrbit ? [] : [HOLLOW_ORBIT_GAME]),
].reduce(
  (acc, game) => {
    acc[game.slug] = game;
    return acc;
  },
  {} as Record<GameSlug, GameMeta>
);

export function getGameBySlug(slug: string): GameMeta | undefined {
  return GAMES.find((g) => g.slug === slug);
}

export function getPopularGames(): GameMeta[] {
  return GAMES.filter((g) => g.popular);
}

export function getFeaturedGame(): GameMeta {
  return GAMES.find((g) => g.featured) ?? GAMES[0];
}

export function getFeaturedGames(): GameMeta[] {
  const featured = GAMES.filter((g) => g.featured);
  return featured.length > 0 ? featured : [GAMES[0]];
}

export function getRelatedGames(slug: GameSlug): GameMeta[] {
  const game = GAMES_BY_SLUG[slug];
  if (!game) return GAMES.slice(0, 4);
  return game.relatedSlugs
    .map((related) => GAMES_BY_SLUG[related])
    .filter(Boolean);
}
