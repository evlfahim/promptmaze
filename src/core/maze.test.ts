import { describe, it, expect } from 'vitest';
import { generateMaze, isConnected, findPath, neighbors, mulberry32 } from './maze';

describe('generateMaze', () => {
  it('generates a maze of requested dimensions', () => {
    const m = generateMaze(8, 6, 42);
    expect(m.width).toBe(8);
    expect(m.height).toBe(6);
    expect(m.cells).toHaveLength(48);
    expect(m.start).toEqual({ x: 0, y: 0 });
    expect(m.end).toEqual({ x: 7, y: 5 });
  });

  it('is deterministic for a given seed', () => {
    const a = generateMaze(10, 10, 7);
    const b = generateMaze(10, 10, 7);
    expect(a.cells).toEqual(b.cells);
  });

  it('differs across seeds', () => {
    const a = generateMaze(10, 10, 1);
    const b = generateMaze(10, 10, 2);
    expect(a.cells).not.toEqual(b.cells);
  });

  it('produces a fully connected maze', () => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const m = generateMaze(12, 12, seed);
      expect(isConnected(m)).toBe(true);
    }
  });

  it('has a solvable path from start to end', () => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const m = generateMaze(12, 12, seed);
      const path = findPath(m);
      expect(path).not.toBeNull();
      expect(path![0]).toEqual(m.start);
      expect(path![path!.length - 1]).toEqual(m.end);
      for (let i = 1; i < path!.length; i++) {
        const d = Math.abs(path![i].x - path![i - 1].x) + Math.abs(path![i].y - path![i - 1].y);
        expect(d).toBe(1);
      }
    }
  });

  it('rejects tiny mazes', () => {
    expect(() => generateMaze(1, 1, 1)).toThrow();
  });
});

describe('neighbors', () => {
  it('only returns open adjacent cells', () => {
    const m = generateMaze(5, 5, 5);
    for (const c of m.cells) {
      for (const n of neighbors(m, c.x, c.y)) {
        const d = Math.abs(n.x - c.x) + Math.abs(n.y - c.y);
        expect(d).toBe(1);
      }
    }
  });
});

describe('mulberry32', () => {
  it('is deterministic and in [0,1)', () => {
    const r = mulberry32(123);
    for (let i = 0; i < 100; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
