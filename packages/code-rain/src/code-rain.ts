import {
  normalizeSpeed,
  CanvasSaverElement,
  clamp,
  seedFrom,
} from "@screenjoy/runtime";
import { createKatakanaAtlas, type Atlas } from "./glyphs.js";
import { makeStreams, drawRain, type Stream } from "./rain.js";
import { signalAt, signalWindow, type Preview, type Reveal } from "./signals.js";
import { shuffleRainScene, choices, messageLimit, modeColors, palettes, ranges, type RainSettings } from "./settings.js";

type Input = number | string | null | undefined;

const TAG_NAME = "code-rain";

export class CodeRainElement extends CanvasSaverElement {
  static observedAttributes = [
    ...CanvasSaverElement.backgroundAttributes,
    "seed",
    "speed",
    "message",
    ...Object.keys(choices),
    ...Object.keys(ranges),
  ];

  private streams: Stream[] = [];
  private atlas?: Atlas;
  private haze?: CanvasRenderingContext2D;
  private elapsed = 0;
  private patternSeed = 0;
  private preview?: Preview;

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

  reveal(kind?: Reveal) {
    const still = this.speed === 0 || this.paused ||
      (this.getAttribute("motion") !== "allow" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    // Previews get their own sequence without consuming automatic signals.
    const event = signalWindow(~this.patternSeed, (this.preview?.index ?? -1) + 1, this.interval);
    this.preview = { ...event, kind, start: this.elapsed - (still ? event.duration / 2 : 0) };
    if (this.isConnected) this.requestDraw();
  }

  protected get defaultSeed() { return "10101"; }

  protected randomSettings(random: () => number) {
    return shuffleRainScene({}, random);
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1); }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  protected get animationStopped() { return this.speed === 0; }

  private choice<K extends keyof typeof choices>(name: K) {
    const value = this.getAttribute(name);
    const options: readonly (typeof choices)[K][number][] = choices[name];
    return options.find(option => option === value) ?? options[0];
  }

  private number(name: keyof typeof ranges, input: Input = this.getAttribute(name)) {
    const range = ranges[name];
    return input == null || !String(input).trim() || !Number.isFinite(Number(input))
      ? range.default : clamp(Number(input), range.min, range.max);
  }

  private write(name: keyof RainSettings, value: Input) {
    if (value == null || value === "") this.removeAttribute(name);
    else if (name in ranges) this.setAttribute(name, String(this.number(name as keyof typeof ranges, value)));
    else this.setAttribute(name, String(value));
  }

  get mode(): RainSettings["mode"] { return this.choice("mode"); }
  set mode(value: string | null | undefined) { this.write("mode", value); }
  get palette(): RainSettings["palette"] { return this.choice("palette"); }
  set palette(value: string | null | undefined) { this.write("palette", value); }
  get glyphs(): RainSettings["glyphs"] { return this.choice("glyphs"); }
  set glyphs(value: string | null | undefined) { this.write("glyphs", value); }
  get flow(): RainSettings["flow"] { return this.choice("flow"); }
  set flow(value: string | null | undefined) { this.write("flow", value); }
  get density(): RainSettings["density"] { return this.number("density"); }
  set density(value: Input) { this.write("density", value); }
  get size(): RainSettings["size"] { return this.number("size"); }
  set size(value: Input) { this.write("size", value); }
  get trail(): RainSettings["trail"] { return this.number("trail"); }
  set trail(value: Input) { this.write("trail", value); }
  get mutation(): RainSettings["mutation"] { return this.number("mutation"); }
  set mutation(value: Input) { this.write("mutation", value); }
  get glow(): RainSettings["glow"] { return this.number("glow"); }
  set glow(value: Input) { this.write("glow", value); }
  get brightness(): RainSettings["brightness"] { return this.number("brightness"); }
  set brightness(value: Input) { this.write("brightness", value); }

  get signals(): RainSettings["signals"] { return this.choice("signals"); }
  set signals(value: string | null | undefined) { this.write("signals", value); }
  get contrast(): number { return this.number("contrast"); }
  set contrast(value: Input) { this.write("contrast", value); }
  get interval(): number { return this.number("interval"); }
  set interval(value: Input) { this.write("interval", value); }
  get message(): string { return (this.getAttribute("message") ?? "").slice(0, messageLimit); }
  set message(value: string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("message");
    else this.setAttribute("message", value.slice(0, messageLimit));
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
    this.preview = undefined;
    this.patternSeed = seedFrom(this.seed);
    this.layoutStreams();
  }

  private layoutStreams() {
    this.streams = makeStreams(this.canvasWidth, this.canvasHeight, this, this.patternSeed);
  }

  protected attributeDidChange(name: string) {
    if (name === "signals" || name === "interval") this.preview = undefined;
    if (name === "seed") this.resetScene();
    if (name === "density" || name === "size" || name === "mode") this.layoutStreams();
    if (name === "mode" || name === "palette" || name === "glyphs") this.atlas = undefined;
  }

  protected canvasDidResize() {
    this.haze = undefined;
    this.layoutStreams();
  }

  protected elementDidDisconnect() {
    this.atlas = undefined;
    this.haze = undefined;
    this.streams = [];
    this.preview = undefined;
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
    const palette = this.palette === "auto" ? modeColors[this.mode] : this.palette;
    const atlas = this.atlas ??= createKatakanaAtlas(palettes[palette], this.glyphs);
    const haze = this.haze ??= this.createHaze();

    const signal = signalAt(this.patternSeed, this.elapsed, this, this.message, this.preview);
    ctx.save();
    for (const target of [ctx, haze]) {
      target.globalCompositeOperation = "source-over";
      target.globalAlpha = 1;
      target.fillStyle = "#000";
      target.fillRect(0, 0, width, height);
      target.globalCompositeOperation = "lighter";
    }
    drawRain(ctx, haze, atlas, this.streams, this.elapsed, width, height, this, signal);
    ctx.globalAlpha = 1;
    if (this.glow) ctx.drawImage(haze.canvas, 0, 0, width, height);
    ctx.restore();
  }
}

export function registerCodeRain() {
  if (typeof customElements === "undefined") return;
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, CodeRainElement);
  }
}
