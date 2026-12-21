export const DIRECTIONS = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
];

const SPACING = 4;
const BLOCKS = 7;
const SIZE = SPACING * BLOCKS + 1;
export const START = Math.floor(SIZE / 2);

export type Facade =
  | "brick" | "garden" | "lamp" | "brass" | "glass" | "dial"
  | "parapet" | "arch" | "arcade";

export type Plan = {
  grid: number[][];
  roof: number[][];
  // One face for each compass direction leaving a square. Empty edges
  // are open air. The walkable centre lines stay the same in wide courts.
  faces: (Facade | undefined)[][][];
};

function matrix(value: number) {
  return Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(value));
}

export function createPlan(random: () => number, entry: Facade, gate: "arch" | "arcade"): Plan {
  const grid = matrix(1);
  const neighbours = (x: number, y: number) => DIRECTIONS.map((d) => ({
    x: x + d.x * SPACING, y: y + d.y * SPACING, d,
  })).filter((p) => {
    if (p.x < 1 || p.y < 1 || p.x >= SIZE - 1 || p.y >= SIZE - 1) return false;
    // Keep the sunrise and moonrise balconies open at the ends of
    // the first walk. Both of their side exits join the rest of the maze.
    if (p.y === START && y === START) {
      return Math.abs((p.x + x) / 2 - START) !== SPACING * 1.5;
    }
    return x !== START || (y !== START && p.y !== START);
  });

  function connect(x: number, y: number, d: { x: number; y: number }) {
    for (let step = 1; step <= SPACING; step++) {
      grid[y + d.y * step][x + d.x * step] = 0;
    }
  }

  // Start with a spanning tree, then braid its blind alleys into loops.
  const stack = [{ x: START, y: START }];
  grid[START][START] = 0;
  while (stack.length) {
    const { x, y } = stack[stack.length - 1];
    const options = neighbours(x, y).filter((p) => grid[p.y][p.x]);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    connect(x, y, next.d);
    stack.push(next);
  }
  for (let y = 2; y < SIZE; y += SPACING) {
    for (let x = 2; x < SIZE; x += SPACING) {
      const choices = neighbours(x, y);
      const closed = choices.filter(({ d }) => grid[y + d.y][x + d.x]);
      if (choices.length - closed.length === 1) {
        connect(x, y, closed[Math.floor(random() * closed.length)].d);
      }
    }
  }

  // A two-sided belvedere gives both playback directions a long first view.
  for (const sign of [-1, 1]) {
    connect(START, START, { x: sign, y: 0 });
    const x = START + sign * SPACING;
    for (const dy of [-1, 1]) connect(x, START, { x: 0, y: dy });
  }
  const floor = grid.map((row) => row.slice());
  const terrace = matrix(0);
  const roof = matrix(0);
  for (let y = 2; y < SIZE; y += SPACING) {
    for (let x = 2; x < SIZE; x += SPACING) {
      const vista = Math.abs(x - START) === SPACING && y === START;
      if (x === START && y === START) continue;
      const wide = vista || random() < 0.6;
      const outside = vista || random() < 0.45;
      for (let row = y - 1; row <= y + 1; row++) {
        for (let col = x - 1; col <= x + 1; col++) {
          if (wide) floor[row][col] = 0;
          if (wide && outside) terrace[row][col] = 1;
          if (!outside && !floor[row][col]) roof[row][col] = 1;
        }
      }
    }
  }

  const faces = floor.map((row, y) => row.map((solid, x) => {
    const edges: (Facade | undefined)[] = [];
    if (solid) return edges;
    for (const [heading, d] of DIRECTIONS.entries()) {
      const nx = x + d.x, ny = y + d.y;
      if (floor[ny][nx]) {
        const roll = random();
        if (terrace[y][x]) edges[heading] = "parapet";
        else if (y === START && Math.abs(x - START) <= 1) {
          edges[heading] = x === START ? "garden" : entry;
        } else if ((d.x ? y : x) % SPACING === 2) {
          edges[heading] = roll < 0.38 ? "dial" : roll < 0.65 ? "brass" : "glass";
        } else {
          edges[heading] = roll < 0.2 ? "garden" : roll < 0.39 ? "lamp"
            : roll < 0.52 ? "glass" : roll < 0.61 ? "brass" : "brick";
        }
      } else if (!grid[y][x] && !grid[ny][nx]) {
        const along = d.x ? x : y;
        const across = d.x ? y : x;
        if (across % SPACING !== 2) continue;
        const boundary = along + (d.x + d.y > 0 ? 1 : 0);
        const entrance = d.x && y === START && Math.abs(boundary - START - 0.5) <= 2.5;
        if (entrance) {
          if (Math.abs(boundary - START - 0.5) === 1.5) edges[heading] = gate;
        } else if (boundary % SPACING === 0 && (across % 8 === 2 || roof[y][x] !== roof[ny][nx])) {
          edges[heading] = "arch";
        } else if (boundary % SPACING === 1) {
          edges[heading] = "arcade";
        }
      }
    }
    return edges;
  }));
  return { grid, faces, roof };
}
