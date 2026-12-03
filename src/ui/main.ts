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
  renderAll();
  announce('New maze started.');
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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

// ---------- static shell ----------
app.innerHTML = `
  <header class="topbar">
    <h1>PromptMaze</h1>
    <div class="stats">
      <span class="stat hp" id="stat-hp"></span>
      <span class="stat" id="stat-score"></span>
      <span class="stat" id="stat-turn"></span>
      <span class="stat" id="stat-diff"></span>
      <button id="save-btn" class="stat-btn" type="button">💾 Save</button>
      <button id="load-btn" class="stat-btn" type="button">📂 Load</button>
      <button id="reset-btn" class="stat-btn" type="button">🔄 Reset</button>
    </div>
    <div class="new-game" role="group" aria-label="New game">
      <label>Seed <input id="seed-input" type="number" min="1" aria-label="Maze seed" /></label>
      <label>Difficulty
        <select id="difficulty-select" aria-label="Difficulty">
          <option value="easy">easy</option>
          <option value="normal">normal</option>
          <option value="hard">hard</option>
        </select>
      </label>
      <button id="new-game-btn" class="stat-btn" type="button">🎲 New game</button>
    </div>
  </header>
  <main class="layout">
    <section class="panel maze-panel" aria-label="Maze">
      <div id="maze-view"></div>
      <div class="legend">
        <span>🔑 key</span><span>💰 treasure</span><span>⚠️ hazard</span><span>👹 enemy</span><span>📜 clue</span><span>🏁 exit</span>
      </div>
    </section>
    <section class="panel side" aria-label="Status">
      <h2 id="room-title"></h2>
      <p class="inventory" id="inventory"></p>
      <p class="hints" id="hints"></p>
      <div class="status-line" id="status-line" role="status"></div>
    </section>
  </main>
  <section class="panel controls" aria-label="Controls">
    <div class="dirs" role="group" aria-label="Move (arrow keys or WASD)">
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
    <div id="score-view"></div>
  </section>
  <section class="panel log-panel" aria-label="Room log">
    <h2>Log</h2>
    <ol class="log" id="log" aria-live="polite" aria-atomic="false"></ol>
  </section>
  <div id="sr-announcer" class="sr-only" role="status" aria-live="assertive"></div>
`;

const el = {
  maze: app.querySelector<HTMLDivElement>('#maze-view')!,
  hp: app.querySelector<HTMLSpanElement>('#stat-hp')!,
  score: app.querySelector<HTMLSpanElement>('#stat-score')!,
  turn: app.querySelector<HTMLSpanElement>('#stat-turn')!,
  diff: app.querySelector<HTMLSpanElement>('#stat-diff')!,
  room: app.querySelector<HTMLHeadingElement>('#room-title')!,
  inventory: app.querySelector<HTMLParagraphElement>('#inventory')!,
  hints: app.querySelector<HTMLParagraphElement>('#hints')!,
  status: app.querySelector<HTMLDivElement>('#status-line')!,
  scoreView: app.querySelector<HTMLDivElement>('#score-view')!,
  log: app.querySelector<HTMLOListElement>('#log')!,
  announcer: app.querySelector<HTMLDivElement>('#sr-announcer')!,
  prompt: app.querySelector<HTMLInputElement>('#prompt')!,
  seed: app.querySelector<HTMLInputElement>('#seed-input')!,
  diffSelect: app.querySelector<HTMLSelectElement>('#difficulty-select')!,
};

function announce(msg: string): void {
  el.announcer.textContent = '';
  // force re-announce
  requestAnimationFrame(() => { el.announcer.textContent = msg; });
}

function renderMaze(): void {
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
  el.maze.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Maze view. Player at ${pos.x},${pos.y}.">${cells}</svg>`;
}

function renderScore(): void {
  const s = state.lastScore;
  if (!s) { el.scoreView.innerHTML = '<div class="score-empty">Submit a prompt to see your score.</div>'; return; }
  const bar = (n: number, max: number) => `<div class="bar"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div>`;
  el.scoreView.innerHTML = `
    <div class="score-head"><span class="score-total">${s.total}</span><span class="score-label">/ 100</span></div>
    <div class="score-row"><span>Specificity</span>${bar(s.specificity, 25)}<b>${s.specificity}</b></div>
    <div class="score-row"><span>Context</span>${bar(s.context, 25)}<b>${s.context}</b></div>
    <div class="score-row"><span>Action</span>${bar(s.action, 25)}<b>${s.action}</b></div>
    <div class="score-row"><span>Safety</span>${bar(s.safety, 25)}<b>${s.safety}</b></div>
    <ul class="feedback">${s.feedback.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`;
}

function renderLog(): void {
  const items = state.history.slice(-12).map(h => `<li>${escapeHtml(h)}</li>`).join('');
  el.log.innerHTML = items;
  el.log.scrollTop = el.log.scrollHeight;
}

function renderAll(): void {
  el.hp.textContent = `❤️ ${state.hp}/${state.maxHp}`;
  el.score.textContent = `⭐ ${state.score}`;
  el.turn.textContent = `Turn ${state.turn}`;
  el.diff.textContent = state.difficulty;
  el.seed.value = String(state.seed);
  el.diffSelect.value = state.difficulty;
  el.room.textContent = roomDescription(state);
  el.inventory.innerHTML = `Inventory: ${state.inventory.length ? state.inventory.map(i => escapeHtml(i)).join(', ') : '<em>empty</em>'}`;
  el.hints.textContent = state.hints.length ? 'Hints: ' + state.hints.join(' · ') : 'No hints yet.';
  el.status.textContent = state.status === 'won' ? '🏆 You escaped!' : state.status === 'lost' ? '💀 You were caught.' : '⏳ ' + state.lastOutcome;
  renderMaze();
  renderScore();
  renderLog();
}

function doTurn(prompt: string, dir?: Dir): void {
  const res = runTurn(state, prompt, dir);
  state = res.state;
  persist();
  renderAll();
  announce(`${res.outcome} Score ${res.score.total}.`);
  if (state.status === 'won') announce('You escaped! Game won.');
  else if (state.status === 'lost') announce('You were caught. Game lost.');
}

// ---------- events ----------
const form = app.querySelector<HTMLFormElement>('#prompt-form')!;
form.addEventListener('submit', e => {
  e.preventDefault();
  const prompt = el.prompt.value;
  if (!prompt.trim()) return;
  doTurn(prompt);
  el.prompt.value = '';
  el.prompt.focus();
});

app.querySelectorAll<HTMLButtonElement>('.dirs button').forEach(btn => {
  btn.addEventListener('click', () => {
    const dir = btn.dataset.dir as Dir;
    const prompt = el.prompt.value.trim() || 'Move carefully.';
    doTurn(prompt, dir);
    el.prompt.focus();
  });
});

// keyboard controls: arrows / WASD move, Enter submits prompt
document.addEventListener('keydown', e => {
  const tag = (e.target as HTMLElement)?.tagName;
  const inField = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
  const key = e.key.toLowerCase();
  const dirMap: Record<string, Dir> = { arrowup: 'n', w: 'n', arrowleft: 'w', a: 'w', arrowdown: 's', s: 's', arrowright: 'e', d: 'e' };
  if (dirMap[key] && !inField) {
    e.preventDefault();
    const prompt = el.prompt.value.trim() || 'Move carefully.';
    doTurn(prompt, dirMap[key]);
    return;
  }
  if (e.key === 'Enter' && !inField) {
    e.preventDefault();
    el.prompt.focus();
  }
});

// touch swipe on maze
let touchStart: { x: number; y: number } | null = null;
el.maze.addEventListener('touchstart', e => {
  const t = e.changedTouches[0];
  touchStart = { x: t.clientX, y: t.clientY };
}, { passive: true });
el.maze.addEventListener('touchend', e => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
  const prompt = el.prompt.value.trim() || 'Move carefully.';
  doTurn(prompt, dir);
}, { passive: true });

app.querySelector<HTMLButtonElement>('#save-btn')?.addEventListener('click', () => {
  persist();
  const btn = app.querySelector<HTMLButtonElement>('#save-btn')!;
  const orig = btn.textContent;
  btn.textContent = '✅ Saved';
  setTimeout(() => { const b = app.querySelector<HTMLButtonElement>('#save-btn'); if (b) b.textContent = orig; }, 1200);
});
app.querySelector<HTMLButtonElement>('#load-btn')?.addEventListener('click', () => {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) { state = loadGame(raw); renderAll(); announce('Game loaded.'); }
  } catch { /* ignore */ }
});
app.querySelector<HTMLButtonElement>('#reset-btn')?.addEventListener('click', () => {
  if (confirm('Start a new maze? Current progress will be replaced.')) resetGame();
});
app.querySelector<HTMLButtonElement>('#new-game-btn')?.addEventListener('click', () => {
  const seed = parseInt(el.seed.value, 10);
  const difficulty = el.diffSelect.value as Difficulty;
  if (!Number.isFinite(seed) || seed < 1) { el.seed.focus(); return; }
  resetGame(seed, difficulty);
});

renderAll();
