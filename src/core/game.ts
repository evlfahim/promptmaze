import { generateMaze, neighbors, findPath, type Maze } from './maze';
import { scorePrompt, type PromptScore } from './prompt';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type RoomType = 'key' | 'treasure' | 'hazard' | 'enemy' | 'clue' | 'start' | 'end' | 'empty';
export type Dir = 'n' | 'e' | 's' | 'w';
export type GameStatus = 'playing' | 'won' | 'lost';

export interface RoomFeature {
  type: RoomType;
  x: number;
  y: number;
  taken?: boolean;
}

export interface GameState {
  maze: Maze;
  pos: { x: number; y: number };
  hp: number;
  maxHp: number;
  inventory: string[];
  score: number;
  history: string[];
  status: GameStatus;
  turn: number;
  seed: number;
  difficulty: Difficulty;
  features: RoomFeature[];
  lastScore: PromptScore | null;
  lastOutcome: string;
  hints: string[];
}

export interface TurnResult {
  state: GameState;
  score: PromptScore;
  outcome: string;
  moved: boolean;
}

export const DIFFICULTY_THRESHOLD: Record<Difficulty, number> = {
  easy: 45,
  normal: 60,
  hard: 75,
};

const DIR_DELTA: Record<Dir, { dx: number; dy: number }> = {
  n: { dx: 0, dy: -1 },
  e: { dx: 1, dy: 0 },
  s: { dx: 0, dy: 1 },
  w: { dx: -1, dy: 0 },
};

function featureFor(maze: Maze, x: number, y: number, seed: number): RoomType {
  if (x === maze.start.x && y === maze.start.y) return 'start';
  if (x === maze.end.x && y === maze.end.y) return 'end';
  // deterministic pseudo-random from seed + cell
  let h = (seed ^ (x * 73856093) ^ (y * 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  const r = (h >>> 0) / 4294967296;
  if (r < 0.08) return 'key';
  if (r < 0.16) return 'treasure';
  if (r < 0.30) return 'hazard';
  if (r < 0.42) return 'enemy';
  if (r < 0.52) return 'clue';
  return 'empty';
}

export function startGame(seed = 1, width = 9, height = 9, difficulty: Difficulty = 'normal'): GameState {
  const maze = generateMaze(width, height, seed);
  const features: RoomFeature[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = featureFor(maze, x, y, seed);
      if (t !== 'empty') features.push({ type: t, x, y });
    }
  }
  // guarantee at least one key on the solution path
  const path = findPath(maze) ?? [];
  const pathSet = new Set(path.map(c => `${c.x},${c.y}`));
  const keyOnPath = features.some(f => f.type === 'key' && pathSet.has(`${f.x},${f.y}`));
  if (!keyOnPath) {
    const pathCell = path.find(c =>
      !(c.x === maze.start.x && c.y === maze.start.y) &&
      !(c.x === maze.end.x && c.y === maze.end.y) &&
      !features.some(f => f.x === c.x && f.y === c.y)
    );
    if (pathCell) features.push({ type: 'key', x: pathCell.x, y: pathCell.y });
  }
  return {
    maze,
    pos: { ...maze.start },
    hp: 100,
    maxHp: 100,
    inventory: [],
    score: 0,
    history: ['Entered the maze.'],
    status: 'playing',
    turn: 0,
    seed,
    difficulty,
    features,
    lastScore: null,
    lastOutcome: 'You enter the maze.',
    hints: [],
  };
}

export function featureAt(state: GameState, x = state.pos.x, y = state.pos.y): RoomFeature | undefined {
  return state.features.find(f => f.x === x && f.y === y && !f.taken);
}

export function roomDescription(state: GameState): string {
  const f = featureAt(state);
  const parts = [`Room at (${state.pos.x}, ${state.pos.y})`];
  if (f) parts.push(`a ${f.type} room`);
  else parts.push('an empty corridor');
  return parts.join(' — ');
}

export function canMove(state: GameState, dir: Dir): boolean {
  const d = DIR_DELTA[dir];
  const nx = state.pos.x + d.dx, ny = state.pos.y + d.dy;
  if (nx < 0 || ny < 0 || nx >= state.maze.width || ny >= state.maze.height) return false;
  return state.maze.cells[ny * state.maze.width + nx] !== undefined &&
    neighbors(state.maze, state.pos.x, state.pos.y).some(n => n.x === nx && n.y === ny);
}

export function runTurn(state: GameState, prompt: string, dir?: Dir): TurnResult {
  if (state.status !== 'playing') {
    return { state, score: state.lastScore ?? scorePrompt(prompt), outcome: 'Game is over.', moved: false };
  }
  const next: GameState = {
    ...state,
    pos: { ...state.pos },
    inventory: [...state.inventory],
    history: [...state.history],
    features: state.features.map(f => ({ ...f })),
    hints: [...state.hints],
    turn: state.turn + 1,
  };
  const score = scorePrompt(prompt, {
    room: roomDescription(next),
    inventory: next.inventory,
    history: next.history,
    hints: next.hints,
  });
  const threshold = DIFFICULTY_THRESHOLD[next.difficulty];
  const passed = score.total >= threshold;
  let moved = false;
  let outcome = '';

  // movement
  if (dir) {
    if (canMove(next, dir)) {
      const d = DIR_DELTA[dir];
      next.pos = { x: next.pos.x + d.dx, y: next.pos.y + d.dy };
      moved = true;
    } else {
      outcome = 'Blocked — wall ahead.';
    }
  }

  // resolve room effect
  const f = featureAt(next);
  if (f && !moved) {
    // acting in place
  }
  if (f) {
    switch (f.type) {
      case 'key':
        if (passed) {
          next.inventory.push('key');
          f.taken = true;
          next.score += 50;
          outcome = outcome || 'You carefully extract the key.';
        } else {
          outcome = outcome || 'You fumble — the key stays behind.';
        }
        break;
      case 'treasure':
        if (passed) {
          next.score += 100;
          f.taken = true;
          outcome = outcome || 'You claim the treasure (+100).';
        } else {
          next.score += 20;
          outcome = outcome || 'You grab a little loot (+20).';
        }
        break;
      case 'hazard':
        if (passed) {
          outcome = outcome || 'You dodge the hazard cleanly.';
        } else {
          next.hp -= 25;
          outcome = outcome || 'The hazard hits you (-25 HP).';
        }
        break;
      case 'enemy':
        if (passed) {
          f.taken = true;
          next.score += 75;
          outcome = outcome || 'You defeat the sentry (+75).';
        } else {
          next.hp -= 20;
          outcome = outcome || 'The sentry strikes you (-20 HP).';
        }
        break;
      case 'clue':
        next.hints.push('A faint mark points toward the exit.');
        f.taken = true;
        next.score += 15;
        outcome = outcome || 'You read the clue and gain a hint.';
        break;
      case 'end':
        if (next.inventory.includes('key')) {
          if (passed) {
            next.status = 'won';
            next.score += 200;
            outcome = outcome || 'You unlock the exit and escape! (+200)';
          } else {
            outcome = outcome || 'You reach the exit but hesitate — try again with a stronger prompt.';
          }
        } else {
          outcome = outcome || 'The exit is locked — you need the key.';
        }
        break;
      default:
        outcome = outcome || (passed ? 'You press on with confidence.' : 'You stumble forward.');
    }
  } else {
    if (passed) next.score += 5;
    outcome = outcome || (passed ? 'Steady progress.' : 'You drift forward.');
  }

  // win check: reaching end with key and passing threshold
  if (next.status === 'playing' && next.pos.x === next.maze.end.x && next.pos.y === next.maze.end.y && next.inventory.includes('key') && passed) {
    next.status = 'won';
    next.score += 200;
    outcome = outcome || 'You escape through the exit! (+200)';
  }

  if (next.hp <= 0) {
    next.hp = 0;
    next.status = 'lost';
    outcome = outcome || 'You collapse from exhaustion.';
  }

  next.lastScore = score;
  next.lastOutcome = outcome;
  next.history.push(`Turn ${next.turn}: ${outcome}`);

  return { state: next, score, outcome, moved };
}

export function saveGame(state: GameState): string {
  return JSON.stringify({
    maze: { width: state.maze.width, height: state.maze.height, seed: state.maze.seed, start: state.maze.start, end: state.maze.end },
    pos: state.pos,
    hp: state.hp,
    maxHp: state.maxHp,
    inventory: state.inventory,
    score: state.score,
    history: state.history,
    status: state.status,
    turn: state.turn,
    seed: state.seed,
    difficulty: state.difficulty,
    features: state.features,
    hints: state.hints,
    lastScore: state.lastScore,
    lastOutcome: state.lastOutcome,
  });
}

const ROOM_TYPES: RoomType[] = ['key', 'treasure', 'hazard', 'enemy', 'clue', 'start', 'end', 'empty'];
const STATUSES: GameStatus[] = ['playing', 'won', 'lost'];
const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function isNum(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v); }
function isStr(v: unknown): v is string { return typeof v === 'string'; }
function isPos(v: unknown): v is { x: number; y: number } {
  return isObj(v) && isNum(v.x) && isNum(v.y);
}
function isFeature(v: unknown): v is RoomFeature {
  return isObj(v) && isStr(v.type) && ROOM_TYPES.includes(v.type as RoomType) && isNum(v.x) && isNum(v.y) &&
    (v.taken === undefined || typeof v.taken === 'boolean');
}

/** Validate a parsed save object. Throws on any shape mismatch. */
export function validateSave(raw: unknown): asserts raw is {
  maze: { width: number; height: number; seed: number; start: { x: number; y: number }; end: { x: number; y: number } };
  pos: { x: number; y: number };
  hp: number; maxHp: number;
  inventory: string[]; score: number; history: string[];
  status: GameStatus; turn: number; seed: number; difficulty: Difficulty;
  features: RoomFeature[]; hints: string[];
  lastScore?: PromptScore | null; lastOutcome?: string;
} {
  if (!isObj(raw)) throw new Error('save is not an object');
  if (!isObj(raw.maze)) throw new Error('save.maze missing');
  if (!isNum(raw.maze.width) || !isNum(raw.maze.height) || raw.maze.width < 2 || raw.maze.height < 2) throw new Error('save.maze size invalid');
  if (!isNum(raw.maze.seed)) throw new Error('save.maze.seed invalid');
  if (!isPos(raw.maze.start) || !isPos(raw.maze.end)) throw new Error('save.maze start/end invalid');
  if (!isPos(raw.pos)) throw new Error('save.pos invalid');
  if (!isNum(raw.hp) || !isNum(raw.maxHp) || raw.maxHp <= 0) throw new Error('save.hp invalid');
  if (!Array.isArray(raw.inventory) || !raw.inventory.every(isStr)) throw new Error('save.inventory invalid');
  if (!isNum(raw.score)) throw new Error('save.score invalid');
  if (!Array.isArray(raw.history) || !raw.history.every(isStr)) throw new Error('save.history invalid');
  if (!isStr(raw.status) || !STATUSES.includes(raw.status as GameStatus)) throw new Error('save.status invalid');
  if (!isNum(raw.turn) || raw.turn < 0) throw new Error('save.turn invalid');
  if (!isNum(raw.seed)) throw new Error('save.seed invalid');
  if (!isStr(raw.difficulty) || !DIFFICULTIES.includes(raw.difficulty as Difficulty)) throw new Error('save.difficulty invalid');
  if (!Array.isArray(raw.features) || !raw.features.every(isFeature)) throw new Error('save.features invalid');
  if (!Array.isArray(raw.hints) || !raw.hints.every(isStr)) throw new Error('save.hints invalid');
  if (raw.lastOutcome !== undefined && !isStr(raw.lastOutcome)) throw new Error('save.lastOutcome invalid');
  // position must be inside the maze
  if (raw.pos.x < 0 || raw.pos.y < 0 || raw.pos.x >= raw.maze.width || raw.pos.y >= raw.maze.height) throw new Error('save.pos out of bounds');
}

export function loadGame(json: string): GameState {
  const raw: unknown = JSON.parse(json);
  validateSave(raw);
  const maze = generateMaze(raw.maze.width, raw.maze.height, raw.maze.seed);
  return {
    maze,
    pos: { ...raw.pos },
    hp: raw.hp,
    maxHp: raw.maxHp,
    inventory: [...raw.inventory],
    score: raw.score,
    history: [...raw.history],
    status: raw.status,
    turn: raw.turn,
    seed: raw.seed,
    difficulty: raw.difficulty,
    features: raw.features.map(f => ({ ...f })),
    lastScore: raw.lastScore ?? null,
    lastOutcome: raw.lastOutcome ?? 'Loaded game.',
    hints: [...raw.hints],
  };
}
