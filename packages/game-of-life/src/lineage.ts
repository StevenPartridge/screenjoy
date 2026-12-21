import { createRandom } from "@screenjoy/runtime";

export const TRAIL_LENGTH = 16;
export const TRACE_LENGTH = 96;

/** Fluorescent stains follow the colony, never feed back into the Life grid. */
export class Lineage {
  readonly dye: Uint8Array;
  readonly trails: Uint8Array;
  readonly trace: number[];
  readonly next: { dye: Uint8Array; trails: Uint8Array };

  constructor(
    private readonly columns: number,
    private readonly rows: number,
    seed: number,
    population: number,
  ) {
    this.dye = new Uint8Array(columns * rows);
    this.trails = new Uint8Array(columns * rows);
    this.trace = [population];
    this.next = { dye: this.dye.slice(), trails: this.trails.slice() };

    // Two crossing, rippled waves divide the dish into four strains. Both
    // waves repeat at the seams so the color field wraps just like Life.
    const random = createRandom(seed);
    const turn = Math.PI * 2;
    const a = random() * turn;
    const b = random() * turn;
    const across = Math.max(1, Math.round(columns / 26));
    const down = Math.max(1, Math.round(rows / 26));
    for (let y = 0; y < rows; y += 1) {
      const v = (turn * y * down) / rows + b;
      for (let x = 0; x < columns; x += 1) {
        const u = (turn * x * across) / columns + a;
        const vertical = Math.sin(u + Math.sin(v) + 0.45 * Math.sin(2 * v + u));
        const horizontal = Math.cos(v + Math.sin(u + v) + 0.55 * Math.cos(2 * u));
        this.dye[y * columns + x] = Number(vertical > 0) + 2 * Number(horizontal > 0);
      }
    }
  }

  // Keep the forecast separate until the simulation crosses a generation.
  project(previous: Uint8Array, current: Uint8Array) {
    const { dye, trails } = this.next;
    dye.set(this.dye);
    for (let i = 0; i < current.length; i += 1) {
      if (current[i] === 1) dye[i] = this.inherit(i, previous);
      if (current[i]) trails[i] = 0;
      else if (previous[i]) trails[i] = TRAIL_LENGTH;
      else trails[i] = Math.max(0, this.trails[i] - 1);
    }
  }

  commit(population: number) {
    this.dye.set(this.next.dye);
    this.trails.set(this.next.trails);
    this.trace.push(population);
    if (this.trace.length > TRACE_LENGTH) this.trace.shift();
  }

  private inherit(index: number, previous: Uint8Array) {
    const x = index % this.columns;
    const y = Math.floor(index / this.columns);
    let first = -1;
    let second = -1;
    for (let dy = -1; dy <= 1; dy += 1) {
      const row = ((y + dy + this.rows) % this.rows) * this.columns;
      for (let dx = -1; dx <= 1; dx += 1) {
        const parent = row + ((x + dx + this.columns) % this.columns);
        if (!previous[parent]) continue;
        const dye = this.dye[parent];
        if (dye === first || dye === second) return dye;
        if (first < 0) first = dye;
        else if (second < 0) second = dye;
        // All three are different. The fourth dye completes the set 0…3.
        else return 6 - first - second - dye;
      }
    }
    return 0;
  }
}
