import {
  normalizeSpeed,
  CanvasSaverElement,
  clamp,
  createRandom,
  resolveCanvasSize,
  seedFrom,
} from "@screenjoy/runtime";
import { Lineage } from "./lineage.js";
import { Microscope } from "./microscope.js";

const TAG_NAME = "game-of-life";
const MAX_GENERATIONS = 1_200;
const MAX_TRACKED_STATES = 512;
const MIN_LOOP_HOLD_GENERATIONS = 18;
const MAX_LOOP_HOLD_GENERATIONS = 60;
const GRID_WIDTH = 860;
const GRID_HEIGHT = 560;
const GLIDER = [[0, -1], [1, 0], [-1, 1], [0, 1], [1, 1]];

type Cell = { x: number; y: number };
type Stroke = { id: number; last: Cell; dragged: boolean; dye: number };

export type LifeStep = {
  changed: number;
  population: number;
};

export type GameOfLifeSeedChangeDetail = {
  seed: number;
};

function formatLifeStateKey(
  cellCount: number,
  population: number,
  first: number,
  second: number,
) {
  return `${cellCount}:${population}:${first >>> 0}:${second >>> 0}`;
}

/** Hash only alive/dead state so cell ages do not hide a repeating pattern. */
export function lifeStateKey(cells: Uint8Array): string {
  let first = 2166136261;
  let second = 0x9e3779b9;
  let population = 0;

  for (let index = 0; index < cells.length; index += 1) {
    if (cells[index] === 0) continue;
    const position = index + 1;
    population += 1;
    first = Math.imul(first ^ position, 16777619);
    second = Math.imul(
      second ^ Math.imul(position, 0x45d9f3b),
      0x27d4eb2d,
    );
  }

  return formatLifeStateKey(cells.length, population, first, second);
}

/** Advance one generation using Conway's B3/S23 rules on a wrapping grid. */
export function stepLifeGrid(
  current: Uint8Array,
  next: Uint8Array,
  columns: number,
  rows: number,
): LifeStep {
  let changed = 0;
  let population = 0;

  for (let y = 0; y < rows; y += 1) {
    const north = y === 0 ? rows - 1 : y - 1;
    const south = y === rows - 1 ? 0 : y + 1;

    for (let x = 0; x < columns; x += 1) {
      const west = x === 0 ? columns - 1 : x - 1;
      const east = x === columns - 1 ? 0 : x + 1;
      const index = y * columns + x;
      const alive = current[index] > 0;
      const neighbors =
        Number(current[north * columns + west] > 0) +
        Number(current[north * columns + x] > 0) +
        Number(current[north * columns + east] > 0) +
        Number(current[y * columns + west] > 0) +
        Number(current[y * columns + east] > 0) +
        Number(current[south * columns + west] > 0) +
        Number(current[south * columns + x] > 0) +
        Number(current[south * columns + east] > 0);
      const survives = alive && (neighbors === 2 || neighbors === 3);
      const born = !alive && neighbors === 3;

      if (survives || born) {
        next[index] = survives ? Math.min(255, current[index] + 1) : 1;
        population += 1;
      } else {
        next[index] = 0;
      }

      if (alive !== (next[index] > 0)) changed += 1;
    }
  }

  return { changed, population };
}

export class GameOfLifeElement extends CanvasSaverElement {
  static observedAttributes = [
    ...CanvasSaverElement.observedAttributes,
    "seed",
    "speed",
    "density",
  ];

  private columns = 0;
  private rows = 0;
  private cells = new Uint8Array();
  private nextCells = new Uint8Array();
  private lineage?: Lineage;
  private microscope?: Microscope;
  private stroke?: Stroke;
  private phase = 0;
  private forecast?: LifeStep;
  private blend = 0;
  private generation = 0;
  private population = 0;
  private stillGenerations = 0;
  private sparseGenerations = 0;
  private sceneSeed = 1;
  private advancingSeed = false;
  private stateHistory = new Map<string, number>();
  private stateOrder: string[] = [];
  private loopDetectedAt = -1;
  private loopPeriod = 0;
  private needsDraw = true;

  constructor() {
    super();
    this.canvas.style.imageRendering = "auto";
    this.canvas.style.cursor = "crosshair";
  }

  regenerate(seed?: string | number) {
    this.setAttribute(
      "seed",
      String(seed ?? Math.floor(Math.random() * 999999)),
    );
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1); }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  protected get animationStopped() { return this.speed === 0; }

  get density(): number {
    return clamp(Number(this.getAttribute("density") ?? 0.28) || 0.28, 0.12, 0.48);
  }

  set density(value: number | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("density");
      return;
    }
    this.setAttribute(
      "density",
      String(clamp(Number(value) || 0.28, 0.12, 0.48)),
    );
  }

  protected get resolutionScale() {
    return 2;
  }

  protected get maxCanvasWidth() {
    return GRID_WIDTH * this.resolutionScale;
  }

  protected get maxCanvasHeight() {
    return GRID_HEIGHT * this.resolutionScale;
  }

  protected resetScene() {
    this.sceneSeed = seedFrom(this.getAttribute("seed") ?? "1970");
    if (this.cells.length) this.seedColony();
    else this.rebuildGrid();
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" && this.advancingSeed) return;
    if (name === "seed" || name === "density") this.resetScene();
    if (this.blend && (name === "paused" || name === "motion" || this.animationStopped)) {
      this.blend = 0;
      this.needsDraw = true;
    }
  }

  protected elementDidConnect() {
    this.canvas.addEventListener("pointerdown", this.beginStroke);
    this.canvas.addEventListener("pointermove", this.extendStroke);
    this.canvas.addEventListener("pointerup", this.endStroke);
    this.canvas.addEventListener("lostpointercapture", this.cancelStroke);
    this.canvas.addEventListener("pointercancel", this.cancelStroke);
  }

  protected elementDidDisconnect() {
    this.canvas.removeEventListener("pointerdown", this.beginStroke);
    this.canvas.removeEventListener("pointermove", this.extendStroke);
    this.canvas.removeEventListener("pointerup", this.endStroke);
    this.canvas.removeEventListener("lostpointercapture", this.cancelStroke);
    this.canvas.removeEventListener("pointercancel", this.cancelStroke);
    this.stroke = undefined;
    this.microscope = undefined;
    this.lineage = undefined;
    this.cells = new Uint8Array();
    this.nextCells = new Uint8Array();
  }

  protected canvasDidResize() {
    this.microscope = undefined;
    this.rebuildGrid();
  }

  protected updateFrame(deltaSeconds: number) {
    // Accumulate generations instead of seconds so a speed change retains
    // fractional progress and never turns a slow interval into a catch-up.
    const rate = 4.5 * this.speed;
    if (!rate || !deltaSeconds) return;
    this.phase += deltaSeconds * rate;
    while (this.phase >= 1 - 1e-10) {
      this.phase = Math.max(0, this.phase - 1);
      this.advanceGeneration();
    }

    // At one or more generations per display tick every frame is already
    // distinct. Skip the extra layer and show the latest complete board.
    if (this.phase > 0 && rate < this.fps) {
      this.prepareGeneration();
      this.blend = this.phase * this.phase * (3 - 2 * this.phase);
      this.needsDraw = true;
    }
  }

  protected drawFrame() {
    if (!this.needsDraw || !this.lineage) return;
    this.microscope ??= new Microscope(
      this.columns,
      this.rows,
      this.canvas.width,
      this.canvas.height,
      this.canvas.clientHeight,
    );
    this.microscope.draw(
      this.context, this.cells, this.lineage, this.generation, this.nextCells, this.blend,
    );
    this.needsDraw = false;
  }

  private rebuildGrid() {
    // Preserve the original seed geometry independently of backing resolution.
    const rect = this.getBoundingClientRect();
    const { layoutWidth, layoutHeight } = resolveCanvasSize({
      width: rect.width,
      height: rect.height,
      maxWidth: GRID_WIDTH,
      maxHeight: GRID_HEIGHT,
      resolutionScale: 1,
      devicePixelRatio: 1,
    });
    const targetCellSize = clamp(Math.round(layoutHeight / 42), 7, 12);
    this.columns = Math.max(18, Math.floor(layoutWidth / targetCellSize));
    this.rows = Math.max(12, Math.floor(layoutHeight / targetCellSize));
    const cellCount = this.columns * this.rows;
    this.cells = new Uint8Array(cellCount);
    this.nextCells = new Uint8Array(cellCount);
    this.seedColony();
  }

  private seedColony() {
    const colonySeed = (this.sceneSeed ^ 0x9e3779b1) >>> 0;
    const random = createRandom(colonySeed || 1);
    const density = this.density;
    let population = 0;

    this.cells.fill(0);
    this.nextCells.fill(0);
    for (let index = 0; index < this.cells.length; index += 1) {
      if (random() >= density) continue;
      this.cells[index] = 1;
      population += 1;
    }

    this.lineage = new Lineage(this.columns, this.rows, this.sceneSeed, population);
    this.generation = 0;
    this.population = population;
    this.stroke = undefined;
    this.phase = 0;
    this.resetHistory();
  }

  private resetHistory() {
    this.blend = 0;
    this.forecast = undefined;
    this.microscope?.invalidate();
    this.stillGenerations = 0;
    this.sparseGenerations = 0;
    this.stateHistory.clear();
    this.stateOrder = [];
    this.loopDetectedAt = -1;
    this.loopPeriod = 0;
    this.needsDraw = true;
    this.rememberCurrentState();
  }

  private pickCell(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return this.microscope?.pick(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
    );
  }

  private beginStroke = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || !this.lineage) return;
    const cell = this.pickCell(event);
    if (!cell) return;
    this.canvas.setPointerCapture(event.pointerId);
    const dye = this.lineage.dye[cell.y * this.columns + cell.x] ^ 1;
    this.stroke = { id: event.pointerId, last: cell, dragged: false, dye };
  };

  private cancelStroke = (event: PointerEvent) => {
    if (event.pointerId === this.stroke?.id) this.stroke = undefined;
  };

  private extendStroke = (event: PointerEvent) => {
    const stroke = this.stroke;
    if (stroke?.id !== event.pointerId || event.pointerType === "touch") return;
    const cell = this.pickCell(event);
    if (!cell) return;
    const { x, y } = stroke.last;
    const dx = cell.x - x;
    const dy = cell.y - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    if (!steps) return;
    // Fill every crossed cell even if the pointer outruns the event stream.
    for (let i = 0; i <= steps; i += 1) {
      this.paint(
        Math.round(x + dx * i / steps),
        Math.round(y + dy * i / steps),
        stroke.dye,
        !event.shiftKey,
      );
    }
    stroke.last = cell;
    stroke.dragged = true;
    this.commitStroke();
  };

  private endStroke = (event: PointerEvent) => {
    const stroke = this.stroke;
    if (stroke?.id !== event.pointerId) return;
    this.stroke = undefined;
    if (stroke.dragged || !this.pickCell(event)) return;
    const { x, y } = stroke.last;
    if (event.shiftKey) {
      this.paint(x, y, stroke.dye, !this.cells[y * this.columns + x]);
    } else {
      this.plantGlider(x, y, stroke.dye);
    }
    this.commitStroke();
  };

  private plantGlider(x: number, y: number, dye: number) {
    // Aim towards the middle. Existing cells stay in place for collisions.
    const dx = x < this.columns / 2 ? 1 : -1;
    const dy = y < this.rows / 2 ? 1 : -1;
    for (const [ox, oy] of GLIDER) {
      this.paint(
        (x + ox * dx + this.columns) % this.columns,
        (y + oy * dy + this.rows) % this.rows,
        dye,
        true,
      );
    }
  }

  private paint(x: number, y: number, dye: number, alive: boolean) {
    const index = y * this.columns + x;
    if (!this.lineage || Boolean(this.cells[index]) === alive) return;
    this.cells[index] = Number(alive);
    this.population += alive ? 1 : -1;
    this.lineage.dye[index] = dye;
    this.lineage.trails[index] = 0;
    this.needsDraw = true;
  }

  private commitStroke() {
    if (!this.needsDraw || !this.lineage) return;
    const trace = this.lineage.trace;
    trace[trace.length - 1] = this.population;
    this.resetHistory();
    this.requestDraw();
  }

  private prepareGeneration() {
    if (!this.forecast) {
      this.forecast = stepLifeGrid(this.cells, this.nextCells, this.columns, this.rows);
      this.lineage?.project(this.cells, this.nextCells);
    }
    return this.forecast;
  }

  private advanceGeneration() {
    const result = this.prepareGeneration();
    this.forecast = undefined;
    this.blend = 0;
    this.lineage?.commit(result.population);
    const previous = this.cells;
    this.cells = this.nextCells;
    this.nextCells = previous;
    this.generation += 1;
    this.population = result.population;
    this.stillGenerations = result.changed === 0 ? this.stillGenerations + 1 : 0;
    this.sparseGenerations =
      result.population < Math.max(6, this.cells.length * 0.002)
        ? this.sparseGenerations + 1
        : 0;
    this.needsDraw = true;
    this.rememberCurrentState();

    const loopHoldGenerations = clamp(
      this.loopPeriod * 2,
      MIN_LOOP_HOLD_GENERATIONS,
      MAX_LOOP_HOLD_GENERATIONS,
    );
    const repeatingLongEnough =
      this.loopDetectedAt >= 0 &&
      this.generation - this.loopDetectedAt >= loopHoldGenerations;

    if (
      this.stillGenerations >= 18 ||
      this.sparseGenerations >= 24 ||
      repeatingLongEnough ||
      this.generation >= MAX_GENERATIONS
    ) {
      this.advanceSeed();
    }
  }

  private rememberCurrentState() {
    if (this.loopDetectedAt >= 0) return;
    const key = lifeStateKey(this.cells);
    const seenAt = this.stateHistory.get(key);

    if (seenAt !== undefined) {
      this.loopDetectedAt = this.generation;
      this.loopPeriod = this.generation - seenAt;
      return;
    }

    this.stateHistory.set(key, this.generation);
    this.stateOrder.push(key);
    if (this.stateOrder.length <= MAX_TRACKED_STATES) return;

    const oldestKey = this.stateOrder.shift();
    if (oldestKey !== undefined) this.stateHistory.delete(oldestKey);
  }

  private advanceSeed() {
    const currentValue = this.getAttribute("seed") ?? "1970";
    const numericSeed = Number(currentValue);
    const nextSeed =
      (Number.isFinite(numericSeed)
        ? Math.trunc(numericSeed)
        : seedFrom(currentValue)) + 1;

    this.advancingSeed = true;
    try {
      this.setAttribute("seed", String(nextSeed));
    } finally {
      this.advancingSeed = false;
    }

    this.resetScene();
    if (
      typeof CustomEvent !== "undefined" &&
      typeof this.dispatchEvent === "function"
    ) {
      this.dispatchEvent(
        new CustomEvent<GameOfLifeSeedChangeDetail>("seedchange", {
          bubbles: true,
          composed: true,
          detail: { seed: nextSeed },
        }),
      );
    }
  }
}

export function registerGameOfLife() {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, GameOfLifeElement);
  }
}
