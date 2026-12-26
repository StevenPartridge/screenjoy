import {
  normalizeSpeed,
  CanvasSaverElement,
  clamp,
  createRandom,
  resolveCanvasSize,
  seedFrom,
} from "@screenjoy/runtime";
import { choices, lifeChoice, shuffleLife, type LifeSettings } from "./settings.js";
import { plant } from "./patterns.js";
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

const REPLICATOR = [
  [0, -2], [1, -2], [2, -2], [-1, -1], [2, -1], [-2, 0], [2, 0],
  [-2, 1], [1, 1], [-2, 2], [-1, 2], [0, 2],
];
const PULSE = [[0, 0], [0, 1], [1, 0], [1, 1]];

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

/** Include refractory state but ignore cosmetic age and dye. */
export function lifeStateKey(cells: Uint8Array, resting?: Uint8Array): string {
  let first = 2166136261;
  let second = 0x9e3779b9;
  let population = 0;

  for (let index = 0; index < cells.length; index += 1) {
    const rest = resting?.[index] ?? 0;
    if (!cells[index] && !rest) continue;
    const position = index + 1 + rest * cells.length;
    if (cells[index]) population += 1;
    first = Math.imul(first ^ position, 16777619);
    second = Math.imul(
      second ^ Math.imul(position, 0x45d9f3b),
      0x27d4eb2d,
    );
  }

  return formatLifeStateKey(cells.length, population, first, second);
}

// A nine-entry lookup per rule keeps the hot loop independent of the rule
// name. Only active neighbors count, including when a cell is recovering.
function transition(birth: string, survival: string, rest = 0) {
  const counts = (digits: string) => Array.from({ length: 9 }, (_, n) => digits.includes(String(n)));
  return { birth: counts(birth), survival: counts(survival), rest };
}

const transitions = {
  conway: transition("3", "23"),
  highlife: transition("36", "23"),
  maze: transition("3", "12345"),
  "day-night": transition("3678", "34678"),
  seeds: transition("2", ""),
  brain: transition("2", "", 1),
  waves: transition("12345678", "", 6),
} satisfies Record<LifeSettings["rule"], ReturnType<typeof transition>>;

export type LifeRecovery = { current: Uint8Array; next: Uint8Array };

/** Advance a wrapping grid. Brain and Waves also need two recovery buffers. */
export function stepLifeGrid(
  current: Uint8Array,
  next: Uint8Array,
  columns: number,
  rows: number,
  rule: LifeSettings["rule"] = "conway",
  recovery?: LifeRecovery,
): LifeStep {
  const { birth, survival, rest } = transitions[rule];
  if (rest && !recovery) throw new Error("This rule needs recovery buffers.");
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
      const survives = alive && survival[neighbors];
      const born = !alive && birth[neighbors] && !(rest && recovery?.current[index]);
      if (rest && recovery) {
        recovery.next[index] = alive ? rest : Math.max(0, recovery.current[index] - 1);
      }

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
    ...CanvasSaverElement.backgroundAttributes,
    "seed",
    "speed",
    "density",
    ...Object.keys(choices),
  ];

  private columns = 0;
  private rows = 0;
  private cells = new Uint8Array();
  private nextCells = new Uint8Array();
  private lineage?: Lineage;
  private recovery?: LifeRecovery;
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

  /** Advance exactly one generation without changing the playback controls. */
  step() {
    if (!this.lineage) return;
    this.phase = 0;
    this.advanceGeneration();
    this.requestDraw();
  }

  protected get defaultSeed() { return "1970"; }

  protected randomSettings(random: () => number) {
    return shuffleLife({}, this.hasAttribute("rule") ? this.rule : undefined, random);
  }

  private writeChoice(name: keyof LifeSettings, value: string | null | undefined) {
    if (!value) this.removeAttribute(name);
    else this.setAttribute(name, lifeChoice(name, value));
  }

  get rule(): LifeSettings["rule"] { return lifeChoice("rule", this.getAttribute("rule")); }
  set rule(value: string | null | undefined) { this.writeChoice("rule", value); }
  get palette(): LifeSettings["palette"] { return lifeChoice("palette", this.getAttribute("palette")); }
  set palette(value: string | null | undefined) { this.writeChoice("palette", value); }
  get lens(): LifeSettings["lens"] { return lifeChoice("lens", this.getAttribute("lens")); }
  set lens(value: string | null | undefined) { this.writeChoice("lens", value); }
  get pattern(): LifeSettings["pattern"] { return lifeChoice("pattern", this.getAttribute("pattern")); }
  set pattern(value: string | null | undefined) { this.writeChoice("pattern", value); }
  get scale(): LifeSettings["scale"] { return lifeChoice("scale", this.getAttribute("scale")); }
  set scale(value: string | null | undefined) { this.writeChoice("scale", value); }
  get trails(): LifeSettings["trails"] { return lifeChoice("trails", this.getAttribute("trails")); }
  set trails(value: string | null | undefined) { this.writeChoice("trails", value); }
  get stats(): LifeSettings["stats"] { return lifeChoice("stats", this.getAttribute("stats")); }
  set stats(value: string | null | undefined) { this.writeChoice("stats", value); }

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
    this.sceneSeed = seedFrom(this.seed);
    if (this.cells.length) this.seedColony();
    else this.rebuildGrid();
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" && this.advancingSeed) return;
    if (name === "scale") {
      this.microscope = undefined;
      this.rebuildGrid();
    } else if (name === "seed" || name === "density" || name === "pattern" || name === "rule") {
      this.resetScene();
    } else if (Object.hasOwn(choices, name)) {
      // Lens, palette, stats and trails can be changed on a paused drawing.
      this.microscope = undefined;
      this.needsDraw = true;
    }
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
    this.recovery = undefined;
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
      { lens: this.lens, palette: this.palette, trails: this.trails, stats: this.stats },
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
      fit: this.fit,
      maxWidth: GRID_WIDTH,
      maxHeight: GRID_HEIGHT,
      resolutionScale: 1,
      devicePixelRatio: 1,
    });
    const scale = { fine: 0.65, classic: 1, bold: 1.65 }[this.scale];
    const targetCellSize = clamp(Math.round(layoutHeight / 42), 7, 12) * scale;
    this.columns = Math.max(18, Math.floor(layoutWidth / targetCellSize));
    this.rows = Math.max(12, Math.floor(layoutHeight / targetCellSize));
    const cellCount = this.columns * this.rows;
    this.cells = new Uint8Array(cellCount);
    this.nextCells = new Uint8Array(cellCount);
    this.seedColony();
  }

  private seedColony() {
    this.nextCells.fill(0);
    const population = plant(this.cells, this.columns, this.rows, this.sceneSeed, this.pattern, this.density);
    this.recovery = undefined;
    const { rest } = transitions[this.rule];
    if (rest) {
      const current = new Uint8Array(this.cells.length);
      if (this.rule === "waves") {
        // Stagger recovery so fronts have free ends that can spiral.
        const random = createRandom(this.sceneSeed);
        for (let i = 0; i < current.length; i++) {
          if (!this.cells[i] && random() < 0.36) current[i] = 1 + Math.floor(random() * rest);
        }
      }
      this.recovery = { current, next: new Uint8Array(current.length) };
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
    const stamp = this.rule === "highlife" ? REPLICATOR :
      this.rule === "brain" || this.rule === "waves" || this.rule === "seeds" ? PULSE : GLIDER;
    for (const [ox, oy] of stamp) {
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
    if (!this.lineage) return;
    if (this.recovery?.current[index]) {
      this.recovery.current[index] = 0;
      this.needsDraw = true;
    }
    if (Boolean(this.cells[index]) === alive) return;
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
      this.forecast = stepLifeGrid(this.cells, this.nextCells, this.columns, this.rows, this.rule, this.recovery);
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
    if (this.recovery) {
      const { current, next } = this.recovery;
      this.recovery.current = next;
      this.recovery.next = current;
    }
    this.generation += 1;
    this.population = result.population;
    const quiet = this.rule === "maze" ? result.changed < this.cells.length * 0.005 : !result.changed;
    this.stillGenerations = quiet ? this.stillGenerations + 1 : 0;
    const sparse = this.recovery ? 0.015 : 0.002;
    this.sparseGenerations =
      result.population < Math.max(6, this.cells.length * sparse)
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
      (this.population === 0 && this.generation >= 2) ||
      this.stillGenerations >= (this.rule === "maze" ? 9 : 18) ||
      this.sparseGenerations >= (this.recovery ? 12 : 24) ||
      repeatingLongEnough ||
      this.generation >= MAX_GENERATIONS
    ) {
      this.advanceSeed();
    }
  }

  private rememberCurrentState() {
    if (this.loopDetectedAt >= 0) return;
    const key = lifeStateKey(this.cells, this.recovery?.current);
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
    const currentValue = this.seed;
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
