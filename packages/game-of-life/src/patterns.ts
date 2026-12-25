import { createRandom } from "@screenjoy/runtime";
import type { LifeSettings } from "./settings.js";

// Only the starting coordinates are folded. From turn one, every cell on the
// torus is independent, so a single painted cell can break the symmetry.
export function plant(
  cells: Uint8Array, columns: number, rows: number, seed: number,
  pattern: LifeSettings["pattern"], density: number,
) {
  const random = createRandom((seed ^ 0x9e3779b1) >>> 0 || 1);
  const field = Uint8Array.from(cells, () => Number(random() < density));
  const radius = Math.min(rows, columns);
  const phase = random() * Math.PI;
  const rings = 2 + Math.floor(random() * 3);
  let population = 0;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const i = y * columns + x;
      const dx = Math.min(x, columns - x - 1);
      const dy = Math.min(y, rows - y - 1);
      let value = field[i];
      if (pattern === "mirror") value = field[dy * columns + dx];
      if (pattern === "rosette") {
        const u = Math.floor(Math.abs(x - (columns - 1) / 2));
        const v = Math.floor(Math.abs(y - (rows - 1) / 2));
        value = field[Math.min(u, v) * Math.max(columns, rows) + Math.max(u, v)];
      }
      if (pattern === "islands") {
        const u = x * Math.PI * 2 / columns;
        const v = y * Math.PI * 2 / rows;
        const islands = Math.cos(3 * u + Math.sin(2 * v + phase)) +
          Math.sin(2 * v + Math.cos(u + phase)) + 0.6 * Math.cos(4 * v - u + phase);
        value = Number(islands > 0 && random() < Math.min(0.74, density * 1.6));
      }
      if (pattern === "rings") {
        const distance = Math.hypot(x - (columns - 1) / 2, y - (rows - 1) / 2);
        const crest = Math.cos(distance * Math.PI * 2 * rings / radius + phase);
        value = Number(crest > 0 && random() < Math.min(0.8, density * 1.8));
      }
      cells[i] = value;
      population += value;
    }
  }
  return population;
}
