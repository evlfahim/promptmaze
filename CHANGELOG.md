# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-03

First public release.

### Added

- Procedural maze generation (iterative DFS) with seeded runs and a guaranteed solvable path; the guaranteed key is placed on the solution path.
- Local prompt scorer for specificity, context use, action clarity and safety (0–100), with difficulty thresholds (easy 45 / normal 60 / hard 75).
- Game loop with rooms, keys, treasures, hazards, enemies, clues, inventory, history and hints.
- Win/lose states, score, replay and localStorage save/load with strict save-shape validation and clean fallback on corrupt saves.
- Difficulty modes (easy / normal / hard) and deterministic seeds.
- Keyboard/mouse/touch controls and an accessibility-friendly log.
- Demo script (`npm run demo`) and a UI-free `src/core` that can be wrapped as a plugin.
