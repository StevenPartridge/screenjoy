import {
  normalizeSpeed,
  CanvasSaverElement,
  clamp,
  seedFrom,
} from "@screenjoy/runtime";
import { createKatakanaAtlas, type Atlas } from "./glyphs.js";
import { makeStreams, drawRain, type Stream } from "./rain.js";

const TAG_NAME = "code-rain";

export class CodeRainElement extends CanvasSaverElement {
  static observedAttributes = [
    ...CanvasSaverElement.observedAttributes,
    "seed",
    "speed",
    "density",
  ];

  private streams: Stream[] = [];
  private atlas?: Atlas;
  private haze?: CanvasRenderingContext2D;
  private elapsed = 0;

  constructor() {
    super();
    this.canvas.style.imageRendering = "auto";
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
    return clamp(Number(this.getAttribute("density") ?? 1) || 1, 0.45, 1.6);
  }

  set density(value: number | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("density");
      return;
    }
    this.setAttribute(
      "density",
      String(clamp(Number(value) || 1, 0.45, 1.6)),
    );
  }

  protected get resolutionScale() {
    return 1;
  }

  protected get maxCanvasWidth() {
    return 860;
  }

  protected get maxCanvasHeight() {
    return 560;
  }

  protected resetScene() {
    this.elapsed = 0;
    this.streams = makeStreams(
      this.canvasWidth, this.canvasHeight, this.density,
      seedFrom(this.getAttribute("seed") ?? "10101"),
    );
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" || name === "density") this.resetScene();
  }

  protected canvasDidResize() {
    this.haze = undefined;
    this.resetScene();
  }

  protected elementDidDisconnect() {
    this.atlas = undefined;
    this.haze = undefined;
    this.streams = [];
  }

  protected updateFrame(deltaSeconds: number) {
    this.elapsed += deltaSeconds * this.speed;
  }

  // Accumulate soft light at a third of layout resolution, independent of
  // fullscreen pixel count. Only the lettering and highlights need detail.
  private createHaze() {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(this.canvasWidth / 3);
    canvas.height = Math.ceil(this.canvasHeight / 3);
    const haze = canvas.getContext("2d", { alpha: false })!;
    haze.scale(canvas.width / this.canvasWidth, canvas.height / this.canvasHeight);
    return haze;
  }

  protected drawFrame() {
    const ctx = this.context;
    const width = this.canvasWidth;
    const height = this.canvasHeight;
    const atlas = this.atlas ??= createKatakanaAtlas();
    const haze = this.haze ??= this.createHaze();

    drawRain(ctx, haze, atlas, this.streams, this.elapsed, width, height);
  }
}

export function registerCodeRain() {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, CodeRainElement);
  }
}
