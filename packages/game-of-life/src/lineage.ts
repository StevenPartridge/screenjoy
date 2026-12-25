import { createRandom } from "@screenjoy/runtime";

export const TRAIL_LENGTH = 16;
export const TRACE_LENGTH = 96;

/** Fluorescent stains follow the colony, never feed back into the Life grid. */
export class Lineage {
  private readonly votes = new Uint8Array(4);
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
    let parents = 0;
    let sum = 0;
    let most = 0;
    this.votes.fill(0);
    for (let dy = -1; dy <= 1; dy += 1) {
      const row = ((y + dy + this.rows) % this.rows) * this.columns;
      for (let dx = -1; dx <= 1; dx += 1) {
        const parent = row + ((x + dx + this.columns) % this.columns);
        if (!previous[parent]) continue;
        const dye = this.dye[parent];
        parents++;
        sum += dye;
        most = Math.max(most, ++this.votes[dye]);
      }
    }
    if (parents === 3 && most === 1) return 6 - sum;
    // Some rules allow two, six or even eight parents. Rotate tie priority
    // by position so a tie never systematically favors a single color.
    const start = Math.imul(index, 0x9e3779b1) >>> 30;
    for (let offset = 0; offset < 4; offset++) {
      const candidate = (start + offset) % 4;
      if (this.votes[candidate] === most) return candidate;
    }
    return this.dye[index];
  }
}
