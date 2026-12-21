export type Point = { x: number; y: number; z: number };

export const EXTENT = 4;
const SIDE = EXTENT * 2 + 1;
export const DIRECTIONS = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

export function keyFor(point: Point) {
  return `${point.x},${point.y},${point.z}`;
}

function indexOf({ x, y, z }: Point) {
  return x + EXTENT + SIDE * (y + EXTENT + SIDE * (z + EXTENT));
}

// The topology never changes. Keep neighbors in seed order, including at edges.
const cells = Array.from({ length: SIDE ** 3 }, (_, index) => {
  const x = (index % SIDE) - EXTENT;
  const y = (Math.floor(index / SIDE) % SIDE) - EXTENT;
  const z = Math.floor(index / (SIDE * SIDE)) - EXTENT;
  const neighbors = DIRECTIONS.flatMap((step, direction) => {
    const target = { x: x + step.x, y: y + step.y, z: z + step.z };
    if (Math.max(Math.abs(target.x), Math.abs(target.y), Math.abs(target.z)) > EXTENT) {
      return [];
    }
    return [{ target, direction, index: indexOf(target) }];
  });
  return { key: keyFor({ x, y, z }), neighbors };
});

export function openSteps(position: Point, occupied: Set<string>, reverse?: number) {
  return cells[indexOf(position)].neighbors.filter(
    (step) => step.direction !== reverse && !occupied.has(cells[step.index].key),
  );
}

// All exits into the same connected component have the same reachable volume.
// Flood each component once, even when warming up many steps for a still frame.
export function chooseStep(
  candidates: ReturnType<typeof openSteps>,
  occupied: Set<string>,
  heading: number,
  random: () => number,
) {
  const size = new Int16Array(cells.length);
  const queue = new Uint16Array(cells.length);
  for (let i = 0; i < cells.length; i++) {
    if (occupied.has(cells[i].key)) size[i] = -1;
  }
  function volume(start: number) {
    if (size[start]) return size[start];
    queue[0] = start;
    size[start] = 1;
    let length = 1;
    for (let cursor = 0; cursor < length; cursor++) {
      for (const { index } of cells[queue[cursor]].neighbors) {
        if (size[index]) continue;
        size[index] = 1;
        queue[length++] = index;
      }
    }
    for (let i = 0; i < length; i++) size[queue[i]] = length;
    return length;
  }

  const scores = candidates.map(({ index }) => {
    const exits = cells[index].neighbors.filter((step) => size[step.index] !== -1).length;
    return volume(index) * (DIRECTIONS.length + 1) + exits;
  });
  const best = Math.max(...scores);
  const safe = candidates.filter((_, i) => scores[i] === best);
  const straight = safe.find((step) => step.direction === heading);
  if (straight) safe.push(straight, straight);
  return safe[Math.floor(random() * safe.length)];
}
