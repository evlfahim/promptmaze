export interface MazeCell {
  x: number;
  y: number;
  walls: { n: boolean; e: boolean; s: boolean; w: boolean };
}

export interface Maze {
  width: number;
  height: number;
  cells: MazeCell[]; // row-major
  start: { x: number; y: number };
  end: { x: number; y: number };
  seed: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellIndex(maze: { width: number }, x: number, y: number): number {
  return y * maze.width + x;
}

export function generateMaze(width: number, height: number, seed = 1): Maze {
  if (width < 2 || height < 2) throw new Error('maze must be at least 2x2');
  const rand = mulberry32(seed);
  const cells: MazeCell[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true } });
    }
  }
  const idx = (x: number, y: number) => y * width + x;
  const visited = new Array(width * height).fill(false);
  const stack: { x: number; y: number }[] = [{ x: 0, y: 0 }];
  visited[idx(0, 0)] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors: { x: number; y: number; dir: 'n' | 'e' | 's' | 'w' }[] = [];
    const dirs = [
      { dx: 0, dy: -1, dir: 'n' as const, opp: 's' as const },
      { dx: 1, dy: 0, dir: 'e' as const, opp: 'w' as const },
      { dx: 0, dy: 1, dir: 's' as const, opp: 'n' as const },
      { dx: -1, dy: 0, dir: 'w' as const, opp: 'e' as const },
    ];
    for (const d of dirs) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (visited[idx(nx, ny)]) continue;
      neighbors.push({ x: nx, y: ny, dir: d.dir });
    }
    if (neighbors.length === 0) { stack.pop(); continue; }
    const pick = neighbors[Math.floor(rand() * neighbors.length)];
    const curCell = cells[idx(cur.x, cur.y)];
    const nextCell = cells[idx(pick.x, pick.y)];
    const opp = { n: 's', e: 'w', s: 'n', w: 'e' } as const;
    curCell.walls[pick.dir] = false;
    nextCell.walls[opp[pick.dir]] = false;
    visited[idx(pick.x, pick.y)] = true;
    stack.push({ x: pick.x, y: pick.y });
  }
  return { width, height, cells, start: { x: 0, y: 0 }, end: { x: width - 1, y: height - 1 }, seed };
}

export function neighbors(maze: Maze, x: number, y: number): { x: number; y: number; dir: 'n' | 'e' | 's' | 'w' }[] {
  const cell = maze.cells[cellIndex(maze, x, y)];
  const out: { x: number; y: number; dir: 'n' | 'e' | 's' | 'w' }[] = [];
  if (!cell.walls.n && y > 0) out.push({ x, y: y - 1, dir: 'n' });
  if (!cell.walls.e && x < maze.width - 1) out.push({ x: x + 1, y, dir: 'e' });
  if (!cell.walls.s && y < maze.height - 1) out.push({ x, y: y + 1, dir: 's' });
  if (!cell.walls.w && x > 0) out.push({ x: x - 1, y, dir: 'w' });
  return out;
}

export function findPath(maze: Maze, from = maze.start, to = maze.end): { x: number; y: number }[] | null {
  const key = (x: number, y: number) => y * maze.width + x;
  const prev = new Map<number, number>();
  const visited = new Set<number>([key(from.x, from.y)]);
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === to.x && cur.y === to.y) {
      const path = [cur];
      let k = key(cur.x, cur.y);
      while (prev.has(k)) {
        const p = prev.get(k)!;
        path.push({ x: p % maze.width, y: Math.floor(p / maze.width) });
        k = p;
      }
      return path.reverse();
    }
    for (const n of neighbors(maze, cur.x, cur.y)) {
      const k = key(n.x, n.y);
      if (visited.has(k)) continue;
      visited.add(k);
      prev.set(k, key(cur.x, cur.y));
      queue.push({ x: n.x, y: n.y });
    }
  }
  return null;
}

export function isConnected(maze: Maze): boolean {
  const seen = new Set<number>();
  const queue = [maze.start];
  seen.add(cellIndex(maze, maze.start.x, maze.start.y));
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const n of neighbors(maze, cur.x, cur.y)) {
      const k = cellIndex(maze, n.x, n.y);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: n.x, y: n.y });
    }
  }
  return seen.size === maze.width * maze.height;
}
