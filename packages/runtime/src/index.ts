const HTMLElementBase = (
  typeof HTMLElement === "undefined" ? class {} : HTMLElement
) as typeof HTMLElement;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** A finite playback rate; zero stops motion. Reverse is opt-in per scene. */
export function normalizeSpeed(value: unknown, fallback: number, reverse = false) {
  if (value === null || value === undefined || value === "") return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? clamp(numeric, reverse ? -8 : 0, 8) : fallback;
}

export function seedFrom(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

export function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Choose setup values once, outside the seeded simulation. */
export function pickRandom<T>(options: readonly T[], random = Math.random): T {
  return options[Math.floor(random() * options.length)];
}

export function randomSeed(random = Math.random) {
  return String(Math.floor(random() * 1_000_000));
}

/** Synchronous cache. Throw on a failed operation. Hosts own asynchronous replication. */
export interface GameStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  messages?: { progress?: string; rating?: string; rounds?: string };
}

export { createStorage } from "./storage.js";

// Delay even the property access so blocked storage and SSR imports are safe.
export const browserStorage: GameStorage = {
  getItem: key => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
  removeItem: key => globalThis.localStorage.removeItem(key),
  messages: {
    progress: "Progress saved in this browser",
    rating: "Rating saved in this browser",
    rounds: "Saved in this browser",
  },
};

export type SceneSettings = Record<string, string | number | boolean | null | undefined>;

export type CanvasSizeOptions = {
  fit?: "preview" | "cover";
  pixelBudget?: number;
  width: number;
  height: number;
  resolutionScale: number;
  maxWidth: number;
  maxHeight: number;
  devicePixelRatio: number;
  fullscreenPixelBudget?: number | null;
};

export function resolveCanvasSize({
  width: rectWidth,
  height: rectHeight,
  resolutionScale,
  maxWidth,
  maxHeight,
  devicePixelRatio,
  fullscreenPixelBudget = null,
  fit = "preview",
  pixelBudget = 1600 * 1000,
}: CanvasSizeOptions) {
  const aspect =
    rectWidth > 0 && rectHeight > 0 ? rectWidth / rectHeight : 1.6;
  let layoutHeight = clamp(
    Math.round(rectHeight * resolutionScale),
    64,
    maxHeight,
  );
  let layoutWidth = Math.round(layoutHeight * aspect);

  if (layoutWidth > maxWidth) {
    layoutWidth = maxWidth;
    layoutHeight = Math.max(64, Math.round(layoutWidth / aspect));
  } else if (layoutWidth < 110) {
    layoutWidth = 110;
    layoutHeight = Math.max(64, Math.round(layoutWidth / aspect));
  }

  if (fit === "cover" && rectWidth > 0 && rectHeight > 0) {
    layoutWidth = Math.max(1, Math.round(rectWidth));
    layoutHeight = Math.max(1, Math.round(rectHeight));
    fullscreenPixelBudget = pixelBudget;
  }

  let renderWidth = layoutWidth;
  let renderHeight = layoutHeight;

  if (fullscreenPixelBudget !== null) {
    const pixelRatio = clamp(devicePixelRatio || 1, 1, 2);
    renderWidth = Math.max(1, Math.round(rectWidth * pixelRatio));
    renderHeight = Math.max(1, Math.round(rectHeight * pixelRatio));
    const requestedPixels = renderWidth * renderHeight;

    if (requestedPixels > fullscreenPixelBudget) {
      const budgetScale = Math.sqrt(
        fullscreenPixelBudget / requestedPixels,
      );
      renderWidth = Math.max(1, Math.min(fullscreenPixelBudget, Math.floor(renderWidth * budgetScale)));
      renderHeight = Math.max(1, Math.min(Math.floor(fullscreenPixelBudget / renderWidth), Math.floor(renderHeight * budgetScale)));
    }
  }

  return { layoutWidth, layoutHeight, renderWidth, renderHeight };
}

export abstract class SaverElement extends HTMLElementBase {
  static observedAttributes = ["fps", "paused", "motion", "keepalive", "fullscreen"];
  static backgroundAttributes = [...SaverElement.observedAttributes, "fit", "pixel-budget", "pixel-ratio"];
  static gpuAttributes = [...SaverElement.backgroundAttributes, "power-preference"];

  protected readonly canvas: HTMLCanvasElement;

  private resizeObserver?: ResizeObserver;
  private intersectionObserver?: IntersectionObserver;
  private motionQuery?: MediaQueryList;
  private animationFrame = 0;
  private lastFrame = 0;
  private nextPaint = 0;
  private active = false;
  private failed = false;
  protected canvasError?: unknown;
  private provider?: GameStorage;
  private storageLocked = false;
  private randomized = false;
  private visible = true;
  private animationSettled = false;
  private layoutCanvasWidth = 320;
  private layoutCanvasHeight = 200;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host {
        display: block;
        min-width: 80px;
        min-height: 60px;
        contain: strict;
        overflow: hidden;
        background: #050505;
      }

      :host([fit="cover"]) { min-width: 0; min-height: 0; }
      :host([fit="cover"]) canvas { object-fit: cover; image-rendering: auto !important; }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
    `;
    this.canvas = document.createElement("canvas");
    this.canvas.width = 320;
    this.canvas.height = 200;
    this.canvas.setAttribute("aria-hidden", "true");
    shadow.append(style, this.canvas);
  }

  connectedCallback() {
    if (this.active) return;
    // Replay properties assigned to an unresolved custom element before its upgrade.
    for (const key of ["storage", "snapshot", "settings", "randomize", "seed"]) {
      if (Object.hasOwn(this, key) && key in Object.getPrototypeOf(this)) {
        const value = Reflect.get(this, key);
        Reflect.deleteProperty(this, key);
        Reflect.set(this, key, value);
      }
    }
    this.storageLocked = true;
    this.failed = false;
    // Resolve setup before any drawing, save lookup or seeded initialization.
    if (this.randomize) this.fillMissingSettings();
    this.active = true;
    if (!this.hasAttribute("aria-hidden")) this.setAttribute("aria-hidden", "true");

    if (this.canvasError) return this.unavailable(this.canvasError);
    this.elementDidConnect();
    if (this.failed || !this.active) return;
    this.resetScene();
    if (this.failed || !this.active) return;
    this.resizeObserver = new ResizeObserver(() => {
      if (!this.active || this.failed) return;
      this.resizeCanvas();
      this.drawNow();
    });
    this.resizeObserver.observe(this);

    this.intersectionObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry?.isIntersecting ?? true;
      this.syncAnimation();
    });
    this.intersectionObserver.observe(this);

    this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.motionQuery.addEventListener("change", this.handleMotionChange);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    document.addEventListener("fullscreenchange", this.handleFullscreenChange);

    this.resizeCanvas();
    this.drawNow();
    this.syncAnimation();
  }

  disconnectedCallback() {
    this.active = false;
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.motionQuery?.removeEventListener("change", this.handleMotionChange);
    document.removeEventListener(
      "visibilitychange",
      this.handleVisibilityChange,
    );
    document.removeEventListener(
      "fullscreenchange",
      this.handleFullscreenChange,
    );
    this.stopAnimation();
    if (!this.canvasError) this.elementDidDisconnect();
    this.canvas.width = 1;
    this.canvas.height = 1;
  }

  attributeChangedCallback(
    name: string,
    previousValue: string | null,
    nextValue: string | null,
  ) {
    if (!this.active || this.failed || previousValue === nextValue) return;
    if (["fullscreen", "fit", "pixel-budget", "pixel-ratio"].includes(name)) this.resizeCanvas();
    this.attributeDidChange(name, previousValue, nextValue);
    this.drawNow();
    this.syncAnimation();
  }

  /** Assign before first connection. Remount with a new element to change accounts. */
  get storage(): GameStorage { return this.provider ?? browserStorage; }
  set storage(value: GameStorage | undefined) {
    if (this.storageLocked && value !== this.provider) throw new Error("Set storage before connecting the game.");
    this.provider = value;
  }

  protected get defaultSeed() { return ""; }
  get seed(): string { return this.getAttribute("seed") ?? this.defaultSeed; }
  set seed(value: string | number | null | undefined) {
    if (value == null) this.removeAttribute("seed");
    else this.setAttribute("seed", String(value));
  }

  /** Only scene attributes. Never copy identity, style, handlers, or a storage provider. */
  get settings(): Record<string, string> {
    const values: Record<string, string> = {};
    for (const name of (this.constructor as typeof SaverElement).observedAttributes) {
      const value = this.getAttribute(name);
      if (value !== null) values[name] = value;
    }
    return values;
  }
  set settings(options: SceneSettings) {
    for (const name of (this.constructor as typeof SaverElement).observedAttributes) {
      if (!Object.hasOwn(options, name)) continue;
      const value = options[name];
      if (value == null || value === false) this.removeAttribute(name);
      else this.setAttribute(name, value === true ? "" : String(value));
    }
    if (Object.hasOwn(options, "randomize")) {
      this.randomize = options.randomize != null && options.randomize !== false && options.randomize !== "false";
    }
  }

  get fit(): "preview" | "cover" { return this.getAttribute("fit") === "cover" ? "cover" : "preview"; }
  set fit(value: "preview" | "cover") { this.setAttribute("fit", value); }

  protected get coverPixelBudget() { return 1600 * 1000; }
  get pixelBudget() {
    const pixels = Number(this.getAttribute("pixel-budget"));
    return Number.isSafeInteger(pixels) && pixels > 0 ? pixels : this.coverPixelBudget;
  }
  set pixelBudget(value: number) { this.setAttribute("pixel-budget", String(value)); }

  get pixelRatio() {
    const ratio = Number(this.getAttribute("pixel-ratio"));
    return clamp(ratio > 0 ? ratio : window.devicePixelRatio || 1, 1, 2);
  }
  set pixelRatio(value: number) { this.setAttribute("pixel-ratio", String(value)); }

  get powerPreference(): WebGLPowerPreference {
    const value = this.getAttribute("power-preference");
    return value === "low-power" || value === "default" ? value : "high-performance";
  }
  set powerPreference(value: WebGLPowerPreference) { this.setAttribute("power-preference", value); }

  protected unavailable(error: unknown) {
    if (this.failed || !this.active) return;
    this.failed = true;
    this.stopAnimation();
    this.dispatchEvent(new CustomEvent("unavailable", { detail: error, bubbles: true, composed: true }));
  }

  /** A setup option. The chosen attributes remain readable and editable. */
  get randomize(): boolean { return this.hasAttribute("randomize"); }
  set randomize(value: boolean | string | null | undefined) {
    this.toggleAttribute("randomize", value !== false && value != null && value !== "false");
    if (this.active && this.randomize) this.fillMissingSettings();
  }

  protected randomSettings(_random: () => number): Record<string, string | number> {
    return {};
  }

  private fillMissingSettings() {
    if (this.randomized) return;
    this.randomized = true;
    const seed = this.getAttribute("seed");
    const random = seed === null ? Math.random : createRandom(seedFrom("settings/" + seed));
    for (const [name, value] of Object.entries(this.randomSettings(random))) {
      if (!this.hasAttribute(name)) this.setAttribute(name, String(value));
    }
  }

  get fps(): number {
    return clamp(Number(this.getAttribute("fps") ?? 30) || 30, 12, 60);
  }

  set fps(value: number | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("fps");
      return;
    }
    this.setAttribute("fps", String(clamp(Number(value) || 30, 12, 60)));
  }

  get paused(): boolean {
    return this.hasAttribute("paused");
  }

  set paused(value: boolean | string | null | undefined) {
    const shouldPause =
      value !== false &&
      value !== null &&
      value !== undefined &&
      value !== "false";
    this.toggleAttribute("paused", shouldPause);
  }

  get keepalive(): boolean { return this.hasAttribute("keepalive"); }
  set keepalive(value: boolean | string | null | undefined) {
    this.toggleAttribute("keepalive", value !== false && value != null && value !== "false");
  }

  get fullscreen(): boolean { return this.hasAttribute("fullscreen"); }
  set fullscreen(value: boolean | string | null | undefined) {
    this.toggleAttribute("fullscreen", value !== false && value != null && value !== "false");
  }

  protected get animationStopped(): boolean { return false; }

  play() {
    this.paused = false;
  }

  pause() {
    this.paused = true;
  }

  protected get resolutionScale() {
    return 0.75;
  }

  protected get maxCanvasWidth() {
    return 480;
  }

  protected get maxCanvasHeight() {
    return 260;
  }

  protected get fullscreenPixelBudget(): number | null {
    return 1920 * 1080;
  }

  protected get fullscreenFpsCap(): number | null {
    return null;
  }

  protected get canvasWidth() {
    return this.canvas.width;
  }

  protected get canvasHeight() {
    return this.canvas.height;
  }

  protected get layoutWidth() {
    return this.layoutCanvasWidth;
  }

  protected get layoutHeight() {
    return this.layoutCanvasHeight;
  }

  protected requestDraw() {
    this.drawNow();
  }

  protected setAnimationSettled(settled: boolean) {
    if (this.animationSettled === settled) return;
    this.animationSettled = settled;
    this.syncAnimation();
  }

  protected abstract resetScene(): void;

  protected abstract updateFrame(deltaSeconds: number): void;

  protected abstract drawFrame(): void;

  protected canvasDidResize() {}

  protected prepareCanvasForDraw() {}

  protected elementDidConnect() {}

  protected elementDidDisconnect() {}

  protected attributeDidChange(
    _name: string,
    _previousValue: string | null,
    _nextValue: string | null,
  ) {}

  private get shouldAnimate() {
    const reduceMotion =
      this.motionQuery?.matches && this.getAttribute("motion") !== "allow";
    return (
      this.active && !this.failed &&
      (this.keepalive || this.visible) &&
      !this.animationSettled &&
      (this.keepalive || document.visibilityState !== "hidden") &&
      !this.animationStopped &&
      !this.paused &&
      !reduceMotion
    );
  }

  private handleMotionChange = () => {
    this.syncAnimation();
  };

  private handleVisibilityChange = () => {
    this.syncAnimation();
  };

  private handleFullscreenChange = () => {
    this.resizeCanvas();
    this.drawNow();
    this.syncAnimation();
  };

  private get isInFullscreen() {
    const fullscreenElement = document.fullscreenElement;
    return this.fullscreen || Boolean(fullscreenElement?.contains(this));
  }

  private get effectiveFps() {
    const fullscreenCap = this.isInFullscreen
      ? this.fullscreenFpsCap
      : null;
    return fullscreenCap === null
      ? this.fps
      : Math.min(this.fps, fullscreenCap);
  }

  private resizeCanvas() {
    const rect = this.getBoundingClientRect();
    const size = resolveCanvasSize({
      width: rect.width,
      height: rect.height,
      resolutionScale: this.resolutionScale,
      maxWidth: this.maxCanvasWidth,
      maxHeight: this.maxCanvasHeight,
      devicePixelRatio: this.pixelRatio,
      fit: this.fit,
      pixelBudget: this.pixelBudget,
      fullscreenPixelBudget: this.isInFullscreen
        ? this.fullscreenPixelBudget
        : null,
    });

    if (
      this.canvas.width === size.renderWidth &&
      this.canvas.height === size.renderHeight &&
      this.layoutCanvasWidth === size.layoutWidth &&
      this.layoutCanvasHeight === size.layoutHeight
    ) {
      return;
    }

    this.layoutCanvasWidth = size.layoutWidth;
    this.layoutCanvasHeight = size.layoutHeight;
    this.canvas.width = size.renderWidth;
    this.canvas.height = size.renderHeight;
    this.prepareCanvasForDraw();
    this.canvasDidResize();
  }

  private drawNow() {
    if (this.failed) return;
    try { this.drawFrame(); }
    catch (error) {
      if (this.fit !== "cover" || !this.active) throw error;
      this.unavailable(error);
    }
  }

  private tick = (time: number) => {
    this.animationFrame = 0;
    if (!this.shouldAnimate) return;

    const frameInterval = 1000 / this.effectiveFps;
    // A 60 Hz clock often reports two refreshes as 33.3 ms. Allow for
    // rounding and keep the fractional deadline instead of drifting a tick.
    if (time + 0.5 >= this.nextPaint) {
      const elapsed = Math.max(0, time - this.lastFrame);
      this.lastFrame = time;
      // After a stall, start a fresh interval without a burst of catch-up draws.
      if (!this.nextPaint || time - this.nextPaint >= frameInterval) this.nextPaint = time;
      this.nextPaint += frameInterval;
      // At low requested rates a normal refresh can span 83 ms. Preserve
      // that time in two bounded updates, still painting only once.
      if (frameInterval > 1000 / 30 && elapsed > 50 && elapsed <= 100) {
        this.updateFrame(elapsed / 2000);
        if (this.shouldAnimate) this.updateFrame(elapsed / 2000);
      } else {
        this.updateFrame(Math.min(elapsed, 50) / 1000);
      }
      this.drawNow();
    }

    if (this.shouldAnimate) {
      this.animationFrame = requestAnimationFrame(this.tick);
    }
  };

  private syncAnimation() {
    if (!this.shouldAnimate) {
      this.stopAnimation();
      this.drawNow();
      return;
    }
    if (this.animationFrame) return;
    this.lastFrame = performance.now();
    this.nextPaint = 0;
    this.animationFrame = requestAnimationFrame(this.tick);
  }

  private stopAnimation() {
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.animationFrame = 0;
  }
}

export abstract class CanvasSaverElement extends SaverElement {
  protected readonly context!: CanvasRenderingContext2D;

  constructor() {
    super();
    // Report initialization failures on connection, after hosts can attach listeners.
    try {
      const context = this.canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("This screensaver requires a 2D canvas context.");
      this.context = context;
    } catch (error) { this.canvasError = error; }
  }

  protected get canvasWidth() {
    return this.layoutWidth;
  }

  protected get canvasHeight() {
    return this.layoutHeight;
  }

  protected prepareCanvasForDraw() {
    this.context.setTransform(
      this.canvas.width / this.canvasWidth,
      0,
      0,
      this.canvas.height / this.canvasHeight,
      0,
      0,
    );
  }
}
