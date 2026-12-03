# PromptMaze

A browser maze where every turn is a prompt-engineering survival check: read the room, inventory and history, then write a prompt whose quality decides whether the sentry dodges, attacks, heals, or gets caught.

![PromptMaze desktop screenshot](docs/screenshots/desktop.png)

![PromptMaze mobile screenshot](docs/screenshots/mobile.png)

## Why PromptMaze?

Generic mazes test navigation. PromptMaze tests **prompt quality** — the words you write are the mechanic.

| Project | Style | Prompt mechanic |
| --- | --- | --- |
| [ComprosoftCEO/Maze2.0](https://github.com/ComprosoftCEO/Maze2.0) | Terminal / choice-based, Windows-centric | None |
| [russabejr/VoiceMaze](https://github.com/russabejr/VoiceMaze) | Voice-only, room-description driven | Fixed commands, no context scoring |
| [mpmonter/Maze-Game](https://github.com/mpmonter/Maze-Game) | Simple terminal direction prompts | None |
| [M4nd33pSingh/Maze_Game](https://github.com/M4nd33pSingh/Maze_Game) | Pretty console output | No survival stakes, no prompt-as-mechanic |
| **PromptMaze** | Browser, seeded, fully local | Prompts scored locally for specificity, context use, action clarity and safety |

## Features

- Procedural maze (iterative DFS) with seeded runs and a guaranteed solvable path
- Prompt-driven turns scored locally for specificity, context use, action clarity and safety
- Rooms with keys, treasures, hazards, enemies and clues
- Context window: current room, inventory, recent history and hints
- Difficulty modes (easy / normal / hard) and deterministic seeds
- Win/lose states, score, replay and localStorage save/load
- Keyboard/mouse/touch controls and an accessibility-friendly log
- No paid services: TypeScript + Vite + Vitest, fully local

## Requirements

- Node.js 20+ and npm

## Install

```bash
npm install
```

## Run it

```bash
npm run dev      # start the dev server (Vite)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

Open the printed local URL in a browser.

> **Dev-lock / port errors:** if `npm run dev` fails with "Found another Vite dev process" or "Port 5173 is already in use", another Vite process is holding the lock or port. Either stop the other process or run `npm run dev:bypass` (`vite --bypass-lock`), or set `--port <n>` (e.g. `npx vite --port 5199`).

Use arrow keys / WASD / on-screen buttons / swipe to move, and type a prompt + Enter to take a turn.

## Test

```bash
npm test         # run the Vitest suite (38 tests)
```

Tests live next to the core modules (`src/core/*.test.ts`) and cover maze connectivity/solvability, prompt scoring, the game loop (movement, keys, hazards, win/lose, save/load) and deterministic seeded generation.

## Demo

```bash
npm run demo                          # scripted seeded playthrough
DEMO_SEED=42 DEMO_DIFFICULTY=hard npm run demo
```

Prints a per-turn transcript (score, outcome, HP, inventory) and the final result.

## How to play

1. Pick a seed and difficulty, then start a new game.
2. Each turn, write a prompt describing what you see and what you plan to do.
3. The local scorer (specificity / context / action / safety, 0–100) compares against the difficulty threshold (easy 45, normal 60, hard 75).
4. Passing the threshold lets you extract keys, claim treasure, dodge hazards and defeat sentries; failing costs HP or loot.
5. Reach the exit with the key and a passing prompt to win. HP reaching 0 loses the game.

## Project layout

```
src/core/    UI-free game logic (maze, prompt scorer, game loop, save/load)
src/ui/      Browser shell (SVG maze view, room log, prompt input, score feedback)
scripts/     Demo script
docs/        Screenshots
```

## Wrapping src/core as a plugin

`src/core` has no DOM or browser dependencies — it is plain TypeScript. To expose it as a plugin, import the core and wrap the public API behind a small adapter:

```ts
import { startGame, runTurn, saveGame, loadGame, type GameState, type Dir } from './src/core/game';
import { scorePrompt, type PromptScore, type PromptContext } from './src/core/prompt';
import { generateMaze, findPath, isConnected, type Maze } from './src/core/maze';

export interface PromptMazePlugin {
  start(seed?: number, width?: number, height?: number, difficulty?: 'easy' | 'normal' | 'hard'): GameState;
  turn(state: GameState, prompt: string, dir?: Dir): { state: GameState; score: PromptScore; outcome: string; moved: boolean };
  score(prompt: string, context?: PromptContext): PromptScore;
  save(state: GameState): string;
  load(json: string): GameState;
  maze(width: number, height: number, seed?: number): Maze;
  path(maze: Maze): { x: number; y: number }[] | null;
}

export const promptMaze: PromptMazePlugin = {
  start: (seed = 1, width = 9, height = 9, difficulty = 'normal') => startGame(seed, width, height, difficulty),
  turn: (state, prompt, dir) => runTurn(state, prompt, dir),
  score: (prompt, context) => scorePrompt(prompt, context),
  save: (state) => saveGame(state),
  load: (json) => loadGame(json),
  maze: (width, height, seed = 1) => generateMaze(width, height, seed),
  path: (maze) => findPath(maze),
};
```

Notes for the adapter:

- Keep the adapter thin: it should only translate between your host API and `startGame` / `runTurn` / `scorePrompt` / `saveGame` / `loadGame`.
- `runTurn` is pure — it never mutates the passed state, so it is safe to call from any host (web, CLI, worker, plugin host).
- Persistence is JSON-string based (`saveGame` / `loadGame`); the host decides where to store it (localStorage, a database, etc.).
- The browser UI in `src/ui/main.ts` is a replaceable shell; any host can render the same `GameState` however it likes.
