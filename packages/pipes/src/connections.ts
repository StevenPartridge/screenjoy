import { Vector3 } from "three";
import { DIRECTIONS, EXTENT, keyFor, type Point } from "./routing.js";

export const FIRST_REACH = 7;

export type Join = {
  // The seam is the midpoint of the edge entering path[index].
  index: number;
  reach: number;
};

export type Circuit = {
  path: Vector3[];
  joins: Join[];
};

// Start with a square. Replace an edge A-B with a rectangular detour
// A-C-...-D-B, always returning to the same two neighbors. This preserves
// a single loop with no crossing or shared cells, even in a crowded cube.
function loop(limit: number, random: () => number) {
  const path = [
    new Vector3(0, 0, 0),
    new Vector3(1, 0, 0),
    new Vector3(1, 0, 1),
    new Vector3(0, 0, 1),
  ];
  const taken = new Set(path.map(keyFor));
  const free = (v: Point) =>
    Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) <= EXTENT &&
    !taken.has(keyFor(v));
  // Each detour adds two equal sides. A cubic lattice loop has even length.
  while (path.length + 2 <= limit) {
    const start = Math.floor(random() * path.length);
    let added = false;
    for (let j = 0; j < path.length && !added; j++) {
      const i = (start + j) % path.length;
      const a = path[i],
        b = path[(i + 1) % path.length];
      const direction = Math.floor(random() * DIRECTIONS.length);
      for (let k = 0; k < DIRECTIONS.length; k++) {
        const step = DIRECTIONS[(direction + k) % DIRECTIONS.length];
        const outward: Vector3[] = [],
          back: Vector3[] = [];
        const depth = Math.min(1 + Math.floor(random() * 4), (limit - path.length) / 2);
        for (let n = 1; n <= depth; n++) {
          const c = a.clone().addScaledVector(step, n);
          const d = b.clone().addScaledVector(step, n);
          if (!free(c) || !free(d)) break;
          outward.push(c);
          back.push(d);
        }
        if (!outward.length) continue;
        const extra = outward.concat(back.reverse());
        for (const cell of extra) taken.add(keyFor(cell));
        path.splice(i + 1, 0, ...extra);
        added = true;
        break;
      }
    }
    if (!added) break;
  }
  return path;
}

// Pick a broadside stretch near the viewer so the first two approaching
// ends and the color change are easy to see. Keep seeds independent of size.
function firstSeam(path: Vector3[], eye: Vector3) {
  const point = (i: number) => path[(i + path.length) % path.length];
  let best = 0,
    score = -Infinity;
  const axis = new Vector3(),
    center = new Vector3();
  for (let i = 0; i < path.length; i++) {
    axis.subVectors(point(i), point(i - 1));
    center.lerpVectors(point(i), point(i - 1), 0.5);
    // Prefer a long, straight approach with clear space in front of it.
    // A nearby hairpin projected over the seam can hide the entire weld.
    const depth = center.dot(eye);
    if (depth < 0) continue;
    const broadside = 1 - Math.abs(axis.dot(eye));
    let rating = depth + 3 * broadside - 0.09 * center.lengthSq();
    for (let span = 1; span <= 3; span++) {
      const length = 2 * span + 1;
      if (point(i - span - 1).distanceToSquared(point(i + span)) !== length ** 2) break;
      rating += 2 * broadside;
    }
    if (rating <= score) continue;
    const delta = new Vector3();
    for (const p of path) {
      delta.subVectors(p, center);
      const ahead = delta.dot(eye);
      if (ahead < 0.6) continue;
      const distance = delta.lengthSq() - ahead * ahead;
      if (distance < 1.6) rating -= 4 * (1.6 - distance);
    }
    if (rating > score) {
      best = i;
      score = rating;
    }
  }
  return best;
}

export function planCircuit(
  limit: number,
  random: () => number,
  eye: Vector3,
  count: number,
): Circuit {
  const path = loop(limit, random);
  const start = firstSeam(path, eye);
  path.push(...path.splice(0, start));

  // Leave one long visible stretch per color. Each gap is symmetric, so
  // the two ends always reach the same mating plane at the same instant.
  const opening = 18;
  const joins: Join[] = [];
  let remaining = Math.floor((path.length - count * opening) / 2);
  for (let i = 0; i < count; i++) {
    const reach = i === 0 ? FIRST_REACH : Math.floor(remaining / (count - i));
    remaining -= reach;
    const prev = joins[i - 1];
    const index = i ? prev.index + prev.reach + opening + reach : 0;
    joins.push({ index, reach });
  }
  return { path, joins };
}
