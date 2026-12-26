import { pickRandom, randomSeed, normalizeSpeed, CanvasSaverElement } from "@screenjoy/runtime";
import { createScene, type FlightMode, type Scene } from "./scene.js";
import { buildLights, drawFlight } from "./flight.js";
import { buildOrbit, drawOrbit, type Orbit } from "./orbit.js";
import { buildWake, drawWake, flightPhase, type Wake } from "./warp.js";
import { buildSky } from "./atmosphere.js";
import { glow, layer } from "./optics.js";
import { drawDesk, drawSteam } from "./desk.js";
import { buildCabin, portal } from "./cabin.js";
import { buildExterior, drawExterior, drawRunningLights, type ExteriorModel } from "./exterior.js";
export type { FlightMode } from "./scene.js";

export class StarlinerElement extends CanvasSaverElement {
  static observedAttributes = [...CanvasSaverElement.backgroundAttributes, "seed", "speed", "mode"];
  private scene: Scene = createScene("2026");
  private distance = 0;
  private elapsed = 0;
  private warp = 1;
  private cabin?: HTMLCanvasElement;
  private wake?: Wake;
  private sky?: HTMLCanvasElement;
  private orbit?: Orbit;
  private lights?: ReturnType<typeof buildLights>;
  private exteriorModel: ExteriorModel = [];

  protected get defaultSeed() { return "2026"; }

  protected randomSettings(random: () => number) {
    return {
      seed: randomSeed(random),
      speed: pickRandom([0.5, 0.7, 0.9, 1, 1.25], random),
      mode: pickRandom(["cruise", "ftl"], random),
    };
  }

  get speed(): number { return normalizeSpeed(this.getAttribute("speed"), 1); }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 1)));
  }
  protected get animationStopped() { return this.speed === 0; }
  get mode(): FlightMode { return this.getAttribute("mode") === "cruise" ? "cruise" : "ftl"; }
  set mode(value: FlightMode | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("mode");
    else this.setAttribute("mode", value === "cruise" ? "cruise" : "ftl");
  }
  regenerate(seed?: string | number) {
    const next = String(seed ?? Math.floor(Math.random() * 999999));
    if (next === this.getAttribute("seed")) { this.resetScene(); this.requestDraw(); }
    else this.setAttribute("seed", next);
  }
  protected get resolutionScale() { return 1; }
  protected get maxCanvasWidth() { return 1600; }
  protected get maxCanvasHeight() { return 1100; }
  protected resetScene() {
    this.scene = createScene(this.seed);
    this.exteriorModel = buildExterior(this.scene);
    this.distance = 0;
    this.elapsed = 0;
    this.warp = this.mode === "ftl" ? 1 : 0;
    this.clearLayers();
  }
  protected attributeDidChange(name: string) {
    if (name === "seed") this.resetScene();
    if (name === "mode") {
      // The runtime repaints attribute changes even when it suppresses ticks.
      // Select the requested still without advancing either flight clock.
      const reduced = this.getAttribute("motion") !== "allow" && typeof window !== "undefined"
        && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (this.getAttribute("paused") !== null || this.animationStopped || reduced) {
        this.warp = this.mode === "ftl" ? 1 : 0;
      }
    }
  }
  protected canvasDidResize() { this.clearLayers(); }
  protected elementDidDisconnect() { this.clearLayers(); this.lights = undefined; }
  private clearLayers() {
    this.cabin = undefined;
    this.sky = undefined;
    this.wake = undefined;
    this.orbit = undefined;
  }
  protected updateFrame(delta: number) {
    const target = this.mode === "ftl" ? 1 : 0;
    this.warp += (target - this.warp) * (1 - Math.exp(-delta * 0.84));
    if (Math.abs(target - this.warp) < 0.0001) this.warp = target;
    const travelTime = delta * this.speed;
    this.distance += travelTime * this.scene.pace * (0.12 + this.warp * 4.35);
    this.elapsed += travelTime;
  }

  private buildLayers() {
    const w = this.canvasWidth, h = this.canvasHeight;
    this.lights ??= buildLights();
    this.cabin = buildCabin(this.scene, w, h, this.canvas.width, this.canvas.height);
    // Attached structures never move. Cache their plating and lights just like the cabin.
    if (this.scene.exterior.kind === "nacelle" || this.scene.exterior.kind === "hull") {
      const surface = layer(this.canvas.width, this.canvas.height);
      const exterior = surface.canvas;
      surface.scale(exterior.width / w, exterior.height / h);
      drawExterior(surface, this.scene, this.exteriorModel, w, h, 0, 1);
      const frame = this.cabin.getContext("2d")!;
      frame.save();
      frame.globalCompositeOperation = "destination-over";
      frame.drawImage(exterior, 0, 0, w, h);
      frame.restore();
    }
    drawDesk(this.cabin.getContext("2d")!, w, h, this.scene.exterior.side);
  }

  protected drawFrame() {
    if (!this.cabin) this.buildLayers();
    const ctx = this.context, w = this.canvasWidth, h = this.canvasHeight;
    ctx.save();
    const { departure, sky, stream } = flightPhase(this.warp);
    const time = this.elapsed * 0.31;
    if (sky < 1) {
      this.sky ??= buildSky(this.scene, w, h);
      ctx.drawImage(this.sky, 0, 0, w, h);
    }
    if (sky > 0) {
      this.wake ??= buildWake(this.scene, w, h);
      drawWake(ctx, this.wake, w, h, this.distance, sky);
    }
    let sunlight = 0;
    if (departure < 1) {
      this.orbit ??= buildOrbit(this.scene, w, h);
      sunlight = drawOrbit(ctx, this.orbit, time, departure);
    } else if (stream > 0) {
      drawFlight(ctx, this.scene, this.lights!, w, h, this.distance, stream, this.elapsed);
    }
    const { kind, side } = this.scene.exterior;
    if (kind === "convoy" || kind === "tow") {
      drawExterior(ctx, this.scene, this.exteriorModel, w, h, this.elapsed, this.warp);
    }
    ctx.drawImage(this.cabin!, 0, 0, w, h);
    if (kind !== "clear") {
      ctx.save();
      portal(ctx, this.scene, w, h);
      ctx.clip();
      drawRunningLights(ctx, this.scene, w, h, this.elapsed, this.warp);
      ctx.restore();
    }

    drawSteam(ctx, w, h, side, this.elapsed, stream);
    // Reflected sunlight slides down the sill and dies away in eclipse.
    const u = Math.min(w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = sunlight;
    glow(ctx, w * (0.5 - side * 0.08) + u * 0.12 * Math.sin(time * 0.069), h - u * 0.085,
      u * 0.49, u * 0.095, "#ffad562d");
    if (stream > 0) {
      const pass = Math.sin(this.elapsed * 1.68);
      ctx.globalAlpha = stream * (0.48 + pass * 0.24);
      glow(ctx, w * (0.5 + side * 0.11 * pass), h * 0.962 - u * 0.086,
        w * 0.4, u * 0.11, "#5dbaff58");
    }
    ctx.restore();
  }
}

export function registerStarliner(tagName = "star-liner") {
  if (typeof customElements !== "undefined" && !customElements.get(tagName)) customElements.define(tagName, StarlinerElement);
}


declare global {
  interface HTMLElementTagNameMap {
    "star-liner": StarlinerElement;
  }
}
