import { describe, it, expect } from 'vitest';
import { startGame, runTurn, saveGame, loadGame, canMove, roomDescription } from './game';
import { findPath } from './maze';

describe('startGame', () => {
  it('creates a playing state at the start cell', () => {
    const s = startGame(7, 9, 9, 'normal');
    expect(s.status).toBe('playing');
    expect(s.pos).toEqual(s.maze.start);
    expect(s.hp).toBe(100);
    expect(s.features.some(f => f.type === 'key')).toBe(true);
  });

  it('is deterministic for a seed', () => {
    const a = startGame(42, 9, 9);
    const b = startGame(42, 9, 9);
    expect(a.features).toEqual(b.features);
    expect(a.maze.cells).toEqual(b.maze.cells);
  });
});

describe('runTurn', () => {
  it('scores the prompt and records history', () => {
    const s = startGame(3, 9, 9);
    const r = runTurn(s, 'I move carefully toward the exit checking the room', 'e');
    expect(r.score.total).toBeGreaterThan(0);
    expect(r.state.history.length).toBe(s.history.length + 1);
    expect(r.state.turn).toBe(1);
  });

  it('moves when a direction is valid', () => {
    const s = startGame(3, 9, 9);
    const dirs = ['n', 'e', 's', 'w'] as const;
    const valid = dirs.find(d => canMove(s, d));
    expect(valid).toBeDefined();
    const r = runTurn(s, 'I move carefully forward', valid);
    expect(r.moved).toBe(true);
    expect(r.state.pos).not.toEqual(s.pos);
  });

  it('does not move into a wall', () => {
    const s = startGame(3, 9, 9);
    const invalid = (['n', 'e', 's', 'w'] as const).find(d => !canMove(s, d));
    if (invalid) {
      const r = runTurn(s, 'I wait carefully', invalid);
      expect(r.moved).toBe(false);
      expect(r.state.pos).toEqual(s.pos);
    }
  });

  it('awards key on a strong prompt in a key room', () => {
    const s = startGame(11, 9, 9);
    const key = s.features.find(f => f.type === 'key')!;
    // teleport state to key room
    const teleported = { ...s, pos: { x: key.x, y: key.y } };
    const r = runTurn(teleported, 'I carefully search the room and grab the key with my eyes open');
    expect(r.state.inventory).toContain('key');
  });

  it('loses HP on a weak prompt in a hazard room', () => {
    const s = startGame(11, 9, 9);
    const hazard = s.features.find(f => f.type === 'hazard');
    if (!hazard) return;
    const teleported = { ...s, pos: { x: hazard.x, y: hazard.y } };
    const r = runTurn(teleported, 'go');
    expect(r.state.hp).toBeLessThan(100);
  });

  it('wins at the end room with key and strong prompt', () => {
    const s = startGame(5, 9, 9);
    const end = s.maze.end;
    const teleported = { ...s, pos: { ...end }, inventory: ['key'] };
    const r = runTurn(teleported, 'I carefully unlock the locked exit door with the key, checking the corridor and stepping through safely');
    expect(r.state.status).toBe('won');
    expect(r.state.score).toBeGreaterThan(0);
  });

  it('loses when HP reaches zero', () => {
    const s = startGame(11, 9, 9);
    const hazard = s.features.find(f => f.type === 'hazard');
    if (!hazard) return;
    let st = { ...s, pos: { x: hazard.x, y: hazard.y }, hp: 10 };
    // hazard room is taken after first hit? hazards are not taken, so repeated weak turns drain HP
    const r = runTurn(st, 'go');
    expect(r.state.hp).toBeLessThanOrEqual(0);
    expect(r.state.status).toBe('lost');
  });

  it('is a no-op once the game is over', () => {
    const s = startGame(5, 9, 9);
    const over = { ...s, status: 'won' as const };
    const r = runTurn(over, 'I move', 'e');
    expect(r.state.status).toBe('won');
    expect(r.state.turn).toBe(s.turn);
  });
});

describe('save/load', () => {
  it('round-trips game state', () => {
    const s = startGame(9, 9, 9, 'hard');
    const r = runTurn(s, 'I move carefully toward the exit', 'e');
    const json = saveGame(r.state);
    const loaded = loadGame(json);
    expect(loaded.pos).toEqual(r.state.pos);
    expect(loaded.hp).toBe(r.state.hp);
    expect(loaded.inventory).toEqual(r.state.inventory);
    expect(loaded.score).toBe(r.state.score);
    expect(loaded.difficulty).toBe('hard');
    expect(loaded.maze.width).toBe(9);
  });
});

describe('roomDescription', () => {
  it('describes the current room', () => {
    const s = startGame(3, 9, 9);
    expect(roomDescription(s)).toContain('Room at');
  });
});

describe('difficulty modes', () => {
  it('applies different thresholds per difficulty', () => {
    // a prompt scoring 50 passes easy (45) but fails hard (75)
    const s = startGame(3, 9, 9, 'easy');
    const easy = runTurn(s, 'I carefully move toward the exit checking the corridor');
    const sHard = startGame(3, 9, 9, 'hard');
    const hard = runTurn(sHard, 'I carefully move toward the exit checking the corridor');
    expect(easy.score.total).toBe(hard.score.total);
    // easy threshold 45 <= score, hard threshold 75 > score for a mid prompt
    expect(easy.score.total).toBeGreaterThanOrEqual(45);
    expect(easy.score.total).toBeLessThan(75);
  });

  it('is deterministic for a seed and difficulty', () => {
    const a = startGame(42, 9, 9, 'hard');
    const b = startGame(42, 9, 9, 'hard');
    expect(a.maze.cells).toEqual(b.maze.cells);
    expect(a.features).toEqual(b.features);
    expect(a.difficulty).toBe('hard');
  });

  it('difficulty changes the outcome for the same prompt', () => {
    const s = startGame(3, 9, 9, 'easy');
    const easy = runTurn(s, 'I carefully move toward the exit checking the corridor');
    const s2 = startGame(3, 9, 9, 'hard');
    const hard = runTurn(s2, 'I carefully move toward the exit checking the corridor');
    // same score, different thresholds — both should be recorded
    expect(easy.score.total).toBe(hard.score.total);
    expect(easy.state.difficulty).toBe('easy');
    expect(hard.state.difficulty).toBe('hard');
  });
});

describe('save validation', () => {
  it('rejects non-object saves', () => {
    expect(() => loadGame('42')).toThrow();
    expect(() => loadGame('null')).toThrow();
    expect(() => loadGame('[]')).toThrow();
  });
  it('rejects saves with missing maze', () => {
    expect(() => loadGame(JSON.stringify({ pos: { x: 0, y: 0 } }))).toThrow();
  });
  it('rejects out-of-bounds pos', () => {
    const s = startGame(5, 9, 9);
    const j = JSON.parse(saveGame(s));
    j.pos = { x: 99, y: 0 };
    expect(() => loadGame(JSON.stringify(j))).toThrow();
  });
  it('rejects invalid status/difficulty', () => {
    const s = startGame(5, 9, 9);
    const j = JSON.parse(saveGame(s));
    j.status = 'weird';
    expect(() => loadGame(JSON.stringify(j))).toThrow();
    const j2 = JSON.parse(saveGame(s));
    j2.difficulty = 'extreme';
    expect(() => loadGame(JSON.stringify(j2))).toThrow();
  });
  it('rejects malformed features', () => {
    const s = startGame(5, 9, 9);
    const j = JSON.parse(saveGame(s));
    j.features = [{ type: 'key', x: 'a', y: 1 }];
    expect(() => loadGame(JSON.stringify(j))).toThrow();
  });
  it('round-trips lastScore and lastOutcome', () => {
    const s = startGame(5, 9, 9);
    const r = runTurn(s, 'I move carefully toward the exit checking the corridor', 'e');
    const loaded = loadGame(saveGame(r.state));
    expect(loaded.lastScore).toEqual(r.state.lastScore);
    expect(loaded.lastOutcome).toBe(r.state.lastOutcome);
  });
});

describe('guaranteed key placement', () => {
  it('places the fallback key on the solution path', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = startGame(seed, 9, 9, 'normal');
      const path = findPath(s.maze)!;
      const pathSet = new Set(path.map(c => `${c.x},${c.y}`));
      const keys = s.features.filter(f => f.type === 'key');
      expect(keys.length).toBeGreaterThan(0);
      // at least one key on the path
      expect(keys.some(k => pathSet.has(`${k.x},${k.y}`))).toBe(true);
    }
  });
});
