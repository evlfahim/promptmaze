# PromptMaze

> A browser maze where every turn is a prompt-engineering survival check: the player reads room context, inventory and history, then writes a prompt whose quality decides whether the sentry dodges, attacks, heals, or gets caught.

Task: PromptMaze: browser maze where prompt quality and context decide survival; better than generic mazes by making prompts the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- ComprosoftCEO/Maze2.0: terminal/choice-based and Windows-centric, with no prompt-quality mechanic
- russabejr/VoiceMaze: voice-only and room-description driven, but limited to fixed commands and no context scoring
- mpmonter/Maze-Game: simple terminal direction prompts, no quality/context evaluation
- M4nd33pSingh/Maze_Game: pretty console output, but no survival stakes or prompt-as-mechanic

## Features
- Procedural maze with seeded runs and guaranteed solvable path
- Prompt-driven turns scored locally for specificity, context use, action clarity and safety
- Rooms with keys, treasures, hazards, enemies and clues
- Context window: current room, inventory, recent history and hints
- Difficulty modes and deterministic seeds
- Win/lose states, score, replay and localStorage save/load
- Keyboard/mouse/touch controls and accessibility-friendly log
- No paid services: TypeScript/Vite/Vitest, fully local

## Stack
TypeScript + Vite + Vitest, plain web UI, no paid APIs

## Becoming a plugin
Keep src/core UI-free (maze, prompt scorer, game loop, save/load); wrap as a plugin by importing the core and exposing runTurn/scorePrompt/save/load behind a small adapter, leaving the browser UI replaceable.

## Steps
- [x] 1. Scaffold with npm create vite@latest . -- --template vanilla-ts && npm install && npm install -D vitest && npm test
- [x] 2. Add src/core/maze.ts with iterative DFS generation and write Vitest tests for connectivity and a solvable path
- [x] 3. Add src/core/prompt.ts with a local prompt scorer for specificity, context, action verbs and safety, plus unit tests
- [x] 4. Add src/core/game.ts turn loop for rooms, inventory, hazards, keys and win/lose, plus unit tests
- [x] 5. Build src/ui/main.ts browser shell with maze view, room log, prompt input and score feedback
- [x] 6. Wire UI to core with localStorage save/load and reset; verify with npm run build
- [x] 7. Add difficulty modes and seeded maze option; test deterministic generation
- [x] 8. Add keyboard/mouse/touch controls and accessibility-friendly log; verify with npm run build
- [x] 9. Add a demo script and run npm run dev smoke check
- [x] 10. Write README.md with how to run it, how to test it, and how to wrap src/core as a plugin
- [x] 11. Validate loaded save shape and fall back cleanly on corrupt saves
- [x] 12. Place the guaranteed key on the solution path, not just any non-start/end cell
- [x] 13. Resolve stopword/action-verb overlap for verbs like 'take' and 'go'
- [ ] 14. Remove dead code and document/bypass the Vite dev-lock port error
