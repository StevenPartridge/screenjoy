import {
  pickRandom,
  randomSeed,
  normalizeSpeed,
  CanvasSaverElement,
  createRandom,
  seedFrom,
} from "@screenjoy/runtime";
import { START, DIRECTIONS, createPlan, type Plan } from "./plan.js";
import { Frame, paintPavement, releaseArtwork, renderArcades, retainArtwork } from "./renderer.js";

const TAG_NAME = "brick-maze";
const CELLS_PER_SECOND = 0.5;
const QUARTER = Math.PI / 2;

function startingCamera(heading = 0) {
  return {
    x: START + 0.5,
    y: START + 0.5,
    angle: heading * QUARTER,
    cellX: START,
    cellY: START,
    heading,
    previous: heading,
    next: undefined as number | undefined,
    progress: 0,
  };
}

export class BrickMazeElement extends CanvasSaverElement {
  static observedAttributes = [
    ...CanvasSaverElement.backgroundAttributes,
    "seed",
    "speed",
  ];

  private imageData?: ImageData;
  private pixels: Uint8ClampedArray = new Uint8ClampedArray();
  private frame?: Frame;
  private grid: number[][] = [];
  private plan?: Plan;
  private random = createRandom(1);
  private camera = startingCamera();
  private time = 0;
  private lookingBack = false;

  constructor() {
    super();
    this.canvas.style.imageRendering = "pixelated";
  }

  regenerate(seed?: string | number) {
    this.setAttribute("seed", String(seed ?? Math.floor(Math.random() * 99999)));
  }

  protected get defaultSeed() { return "1995"; }

  protected randomSettings(random: () => number) {
    return {
      seed: randomSeed(random),
      speed: pickRandom([0.55, 0.8, 1, 1.2, 1.5], random),
    };
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1, true); }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1, true)));
  }
  protected get animationStopped() { return this.speed === 0; }

  // The raycaster writes ImageData directly, bypassing the 2D scale transform.
  protected get canvasWidth() { return this.canvas.width; }
  protected get canvasHeight() { return this.canvas.height; }
  protected get coverPixelBudget() { return 1280 * 800; }

  protected get fullscreenPixelBudget() {
    return null;
  }

  protected elementDidConnect() {
    retainArtwork();
  }

  protected elementDidDisconnect() {
    if (!this.plan) return;
    releaseArtwork();
    this.plan = this.frame = this.imageData = undefined;
    this.pixels = new Uint8ClampedArray();
    this.grid = [];
  }

  protected resetScene() {
    const seed = seedFrom(this.seed);
    this.random = createRandom(seed);
    // Dressing the opening must not advance the generator for the walk.
    const decor = createRandom(seed);
    this.camera = startingCamera(decor() < 0.5 ? 0 : 2);
    const entry = decor();
    this.plan = createPlan(
      this.random,
      entry < 0.5 ? "lamp" : entry < 0.75 ? "glass" : "brass",
      decor() < 0.5 ? "arcade" : "arch",
    );
    this.grid = this.plan.grid;
    this.time = decor() * 40;
    this.lookingBack = this.speed < 0;
  }

  protected attributeDidChange(name: string) {
    if (name === "seed") this.resetScene();
    if (name === "speed" && this.speed !== 0) this.lookingBack = this.speed < 0;
  }

  private chooseDirection() {
    const { cellX, cellY, heading } = this.camera;
    const x = cellX + DIRECTIONS[heading].x;
    const y = cellY + DIRECTIONS[heading].y;
    const reverse = (heading + 2) % 4;
    const exits: number[] = [];
    for (const [index, d] of DIRECTIONS.entries()) {
      if (index !== reverse && this.grid[y + d.y]?.[x + d.x] === 0) {
        exits.push(index);
      }
    }
    if (exits.length <= 1) return exits[0] ?? reverse;
    if (exits.includes(heading)) exits.push(heading);
    return exits[Math.floor(this.random() * exits.length)];
  }

  protected updateFrame(deltaSeconds: number) {
    const camera = this.camera;
    const distance = deltaSeconds * Math.abs(this.speed) * CELLS_PER_SECOND;
    if (!distance) return;
    this.time += distance;
    camera.progress += distance;

    // Spend all of this frame's travel, including any remainder after a turn.
    while (camera.progress >= 1) {
      const next = camera.next ?? this.chooseDirection();
      camera.cellX += DIRECTIONS[camera.heading].x;
      camera.cellY += DIRECTIONS[camera.heading].y;
      camera.previous = camera.heading;
      camera.heading = next;
      camera.next = undefined;
      camera.progress -= 1;
    }

    // A quadratic through the two edge midpoints and the junction centre
    // joins neighbouring curves with a common tangent. Ease the gaze separately.
    const outgoing = camera.progress >= 0.5;
    if (outgoing) camera.next ??= this.chooseDirection();
    const from = outgoing ? camera.heading : camera.previous ?? camera.heading;
    const to = camera.next ?? camera.heading;
    const t = camera.progress + (outgoing ? -0.5 : 0.5);
    const a = (1 - t) ** 2 * 0.5, b = t * t * 0.5;
    const offset = outgoing ? 1 : 0;
    camera.x = camera.cellX + 0.5 + DIRECTIONS[from].x * (offset - a) + DIRECTIONS[to].x * b;
    camera.y = camera.cellY + 0.5 + DIRECTIONS[from].y * (offset - a) + DIRECTIONS[to].y * b;
    const turn = ((to - from + 5) % 4) - 1;
    camera.angle = (from + turn * t * t * (3 - 2 * t)) * QUARTER;
  }

  // Follow the same valid route while looking back for negative playback.
  private get viewAngle() {
    const speed = this.speed;
    const reverse = speed === 0 ? this.lookingBack : speed < 0;
    return this.camera.angle + (reverse ? Math.PI : 0);
  }

  private paintFloorAndCeiling() {
    return paintPavement(this.pixels, this.canvas.width, this.canvas.height,
      this.camera.x, this.camera.y, this.viewAngle);
  }

  protected drawFrame() {
    if (!this.plan) return;
    if (!this.frame || !this.imageData || this.imageData.width !== this.canvasWidth ||
        this.imageData.height !== this.canvasHeight) {
      this.imageData = this.context.createImageData(this.canvasWidth, this.canvasHeight);
      this.pixels = this.imageData.data;
      this.frame = new Frame(this.canvasWidth, this.canvasHeight);
    }
    const view = this.paintFloorAndCeiling();
    renderArcades(view, this.frame, this.plan, this.time);
    this.context.putImageData(this.imageData, 0, 0);
  }
}

export function registerBrickMaze() {
  if (
    typeof window === "undefined" ||
    typeof customElements === "undefined" ||
    customElements.get(TAG_NAME)
  ) {
    return;
  }
  customElements.define(TAG_NAME, BrickMazeElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "brick-maze": BrickMazeElement;
  }
}
