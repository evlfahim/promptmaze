import { startGame, runTurn, roomDescription, type Dir } from '../src/core/game';
import { findPath } from '../src/core/maze';

// Scripted demo: plays a seeded game along the solution path and prints a transcript.
const seed = Number(process.env.DEMO_SEED ?? 7);
const difficulty = (process.env.DEMO_DIFFICULTY ?? 'normal') as 'easy' | 'normal' | 'hard';
let state = startGame(seed, 9, 9, difficulty);

console.log(`=== PromptMaze demo (seed=${seed}, difficulty=${difficulty}) ===\n`);
console.log(`Start: ${roomDescription(state)}`);

const path = findPath(state.maze) ?? [];
console.log(`Solution path length: ${path.length} cells\n`);

const prompts = [
  'I scan the corridor, check my inventory and move toward the exit with a clear plan.',
  'I look at the room, note the hazard and move carefully.',
  'I use the clue hint, check inventory, and press forward.',
  'I describe the room, my key status and the exit direction, then move.',
  'I act decisively: check context, then move toward the exit.',
];

let i = 0;
while (state.status === 'playing' && i < 60) {
  const next = path[i + 1];
  let dir: Dir | undefined;
  if (next) {
    const dx = next.x - state.pos.x, dy = next.y - state.pos.y;
    dir = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : dy === -1 ? 'n' : undefined;
  }
  const prompt = prompts[i % prompts.length];
  const res = runTurn(state, prompt, dir);
  state = res.state;
  console.log(`Turn ${state.turn} [${dir ?? '—'}] score=${res.score.total} (${res.score.total >= 60 ? 'pass' : 'fail'})`);
  console.log(`  ${res.outcome}`);
  console.log(`  HP=${state.hp} score=${state.score} inv=[${state.inventory.join(',')}]`);
  i++;
}

console.log(`\n=== Result: ${state.status.toUpperCase()} after ${state.turn} turns, score=${state.score} ===`);
