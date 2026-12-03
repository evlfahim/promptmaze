import { startGame, runTurn, roomDescription, saveGame, loadGame, type GameState, type Dir, type Difficulty } from '../core/game';

const app = document.querySelector<HTMLDivElement>('#app')!;
const SAVE_KEY = 'promptmaze-save-v1';

function loadInitialState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return loadGame(raw);
  } catch { /* corrupted save — start fresh */ }
  return startGame(Date.now() % 100000, 9, 9, 'normal');
}

let state: GameState = loadInitialState();

function persist(): void {
  try { localStorage.setItem(SAVE_KEY, saveGame(state)); } catch { /* storage unavailable */ }
}

function resetGame(seed?: number, difficulty?: Difficulty): void {
  const s = seed ?? (Date.now() % 100000);
  const d = difficulty ?? state.difficulty ?? 'normal';
  state = startGame(s, 9, 9, d);
  persist();
  render();
}

function featureIcon(type: string): string {
  switch (type) {
    case 'key': return '🔑';
    case 'treasure': return '💰';
    case 'hazard': return '⚠️';
    case 'enemy': return '👹';
    case 'clue': return '📜';
    case 'start': return '🚩';
    case 'end': return '🏁';
    default: return '';
  }
}

function renderMaze(): string {
  const { maze, pos } = state;
  const cell = 34;
  const w = maze.width * cell, h = maze.height * cell;
  let cells = '';
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const c = maze.cells[y * maze.width + x];
      const px = x * cell, py = y * cell;
      const isPlayer = pos.x === x && pos.y === y;
      const isEnd = maze.end.x === x && maze.end.y === y;
      const isStart = maze.start.x === x && maze.start.y === y;
      const feat = state.features.find(f => f.x === x && f.y === y && !f.taken);
      let fill = '#1b1e2a';
      if (isPlayer) fill = '#3b2f5e';
      else if (isEnd) fill = '#14301f';
      else if (isStart) fill = '#1e2a3a';
      cells += `<rect x="${px + 1}" y="${py + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="${fill}"/>`;
      // walls
      const stroke = '#4a4f6a';
      if (c.walls.n) cells += `<line x1="${px}" y1="${py}" x2="${px + cell}" y2="${py}" stroke="${stroke}" stroke-width="2"/>`;
      if (c.walls.s) cells += `<line x1="${px}" y1="${py + cell}" x2="${px + cell}" y2="${py + cell}" stroke="${stroke}" stroke-width="2"/>`;
      if (c.walls.w) cells += `<line x1="${px}" y1="${py}" x2="${px}" y2="${py + cell}" stroke="${stroke}" stroke-width="2"/>`;
      if (c.walls.e) cells += `<line x1="${px + cell}" y1="${py}" x2="${px + cell}" y2="${py + cell}" stroke="${stroke}" stroke-width="2"/>`;
      if (feat && !isPlayer) {
        cells += `<text x="${px + cell / 2}" y="${py + cell / 2 + 5}" text-anchor="middle" font-size="14">${featureIcon(feat.type)}</text>`;
      }
      if (isPlayer) {
        cells += `<circle cx="${px + cell / 2}" cy="${py + cell / 2}" r="7" fill="#c084fc" stroke="#fff" stroke-width="1.5"/>`;
      }
    }
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Maze view">${cells}</svg>`;
}

function renderLog(): string {
  const items = state.history.slice(-12).map(h => `<li>${escapeHtml(h)}</li>`).join('');
  return `<ol class="log" aria-live="polite">${items}</ol>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function renderScore(): string {
  const s = state.lastScore;
  if (!s) return '<div class="score-empty">Submit a prompt to see your score.</div>';
  const bar = (n: number, max: number) => `<div class="bar"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div>`;
  return `
    <div class="score-head"><span class="score-total">${s.total}</span><span class="score-label">/ 100</span></div>
    <div class="score-row"><span>Specificity</span>${bar(s.specificity, 25)}<b>${s.specificity}</b></div>
    <div class="score-row"><span>Context</span>${bar(s.context, 25)}<b>${s.context}</b></div>
    <div class="score-row"><span>Action</span>${bar(s.action, 25)}<b>${s.action}</b></div>
    <div class="score-row"><span>Safety</span>${bar(s.safety, 25)}<b>${s.safety}</b></div>
    <ul class="feedback">${s.feedback.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`;
}

function flashSaved(): void {
  const btn = app.querySelector<HTMLButtonElement>('#save-btn');
  if (!btn) return;
  const orig = btn.textContent;
  btn.textContent = '✅ Saved';
  setTimeout(() => { const b = app.querySelector<HTMLButtonElement>('#save-btn'); if (b) b.textContent = orig; }, 1200);
}

function render(): void {
  app.innerHTML = `
    <header class="topbar">
      <h1>PromptMaze</h1>
      <div class="stats">
        <span class="stat hp">❤️ ${state.hp}/${state.maxHp}</span>
        <span class="stat">⭐ ${state.score}</span>
        <span class="stat">Turn ${state.turn}</span>
        <span class="stat">${state.difficulty}</span>
        <button id="save-btn" class="stat-btn" type="button">💾 Save</button>
        <button id="load-btn" class="stat-btn" type="button">📂 Load</button>
        <button id="reset-btn" class="stat-btn" type="button">🔄 Reset</button>
      </div>
      <div class="new-game" role="group" aria-label="New game">
        <label>Seed <input id="seed-input" type="number" min="1" value="${state.seed}" aria-label="Maze seed" /></label>
        <label>Difficulty
          <select id="difficulty-select" aria-label="Difficulty">
            <option value="easy"${state.difficulty === 'easy' ? ' selected' : ''}>easy</option>
            <option value="normal"${state.difficulty === 'normal' ? ' selected' : ''}>normal</option>
            <option value="hard"${state.difficulty === 'hard' ? ' selected' : ''}>hard</option>
          </select>
        </label>
        <button id="new-game-btn" class="stat-btn" type="button">🎲 New game</button>
      </div>
    </header>
    <main class="layout">
      <section class="panel maze-panel" aria-label="Maze">
        ${renderMaze()}
        <div class="legend">
          <span>🔑 key</span><span>💰 treasure</span><span>⚠️ hazard</span><span>👹 enemy</span><span>📜 clue</span><span>🏁 exit</span>
        </div>
      </section>
      <section class="panel side" aria-label="Status">
        <h2>${escapeHtml(roomDescription(state))}</h2>
        <p class="inventory">Inventory: ${state.inventory.length ? state.inventory.map(i => escapeHtml(i)).join(', ') : '<em>empty</em>'}</p>
        <p class="hints">${state.hints.length ? 'Hints: ' + state.hints.map(h => escapeHtml(h)).join(' · ') : 'No hints yet.'}</p>
        <div class="status-line">${state.status === 'won' ? '🏆 You escaped!' : state.status === 'lost' ? '💀 You were caught.' : '⏳ ' + escapeHtml(state.lastOutcome)}</div>
      </section>
    </main>
    <section class="panel controls" aria-label="Controls">
      <div class="dirs" role="group" aria-label="Move">
        <button data-dir="n" aria-label="Move north">↑</button>
        <button data-dir="w" aria-label="Move west">←</button>
        <button data-dir="s" aria-label="Move south">↓</button>
        <button data-dir="e" aria-label="Move east">→</button>
      </div>
      <form id="prompt-form" class="prompt-form">
        <label for="prompt">Your prompt</label>
        <div class="prompt-row">
          <input id="prompt" type="text" autocomplete="off" placeholder="e.g. Move carefully toward the exit, checking the hazards..." required />
          <button type="submit">Submit</button>
        </div>
      </form>
    </section>
    <section class="panel feedback-panel" aria-label="Score feedback">
      ${renderScore()}
    </section>
    <section class="panel log-panel" aria-label="Room log">
      <h2>Log</h2>
      ${renderLog()}
    </section>
  `;

  const form = app.querySelector<HTMLFormElement>('#prompt-form')!;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const input = app.querySelector<HTMLInputElement>('#prompt')!;
    const prompt = input.value;
    if (!prompt.trim()) return;
    const res = runTurn(state, prompt);
    state = res.state;
    persist();
    render();
    app.querySelector<HTMLInputElement>('#prompt')?.focus();
  });

  app.querySelector<HTMLButtonElement>('#save-btn')?.addEventListener('click', () => {
    persist();
    flashSaved();
  });
  app.querySelector<HTMLButtonElement>('#load-btn')?.addEventListener('click', () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { state = loadGame(raw); render(); }
    } catch { /* ignore */ }
  });
  app.querySelector<HTMLButtonElement>('#reset-btn')?.addEventListener('click', () => {
    if (confirm('Start a new maze? Current progress will be replaced.')) resetGame();
  });
  app.querySelector<HTMLButtonElement>('#new-game-btn')?.addEventListener('click', () => {
    const seedInput = app.querySelector<HTMLInputElement>('#seed-input')!;
    const diffSelect = app.querySelector<HTMLSelectElement>('#difficulty-select')!;
    const seed = parseInt(seedInput.value, 10);
    const difficulty = diffSelect.value as Difficulty;
    if (!Number.isFinite(seed) || seed < 1) { seedInput.focus(); return; }
    resetGame(seed, difficulty);
  });

  app.querySelectorAll<HTMLButtonElement>('.dirs button').forEach(btn => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.dir as Dir;
      const input = app.querySelector<HTMLInputElement>('#prompt')!;
      const prompt = input.value.trim() || 'Move carefully.';
      const res = runTurn(state, prompt, dir);
      state = res.state;
      persist();
      render();
      app.querySelector<HTMLInputElement>('#prompt')?.focus();
    });
  });
}

render();
