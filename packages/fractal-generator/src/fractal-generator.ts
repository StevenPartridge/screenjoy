import { pickRandom, randomSeed, normalizeSpeed, SaverElement } from "@screenjoy/runtime";
import { journey } from "./journey.js";
import { orbitPrefix, paintStill } from "./orbit.js";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shader.js";

export type FractalMode = "mandelbrot" | "julia" | "burning-ship";

const MIN_ADAPTIVE_PIXELS = 960 * 540;
const TAG_NAME = "fractal-generator";
const MODES: FractalMode[] = ["mandelbrot", "julia", "burning-ship"];

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function createRenderer(gl: WebGLRenderingContext) {
  const program = createProgram(gl);
  if (!program) return null;
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  return {
    program,
    buffer,
    resolution: uniform("u_resolution"),
    center: uniform("u_center"),
    julia: uniform("u_julia"),
    focus: uniform("u_focus"),
    axis: uniform("u_axis"),
    phase: uniform("u_phase"),
    mode: uniform("u_mode"),
    prefix: uniform("u_prefix"),
    linear: uniform("u_linear"),
    cubic: uniform("u_cubic"),
    mid: uniform("u_mid"),
    light: uniform("u_light"),
    fire: uniform("u_fire"),
  };
}

export class FractalGeneratorElement extends SaverElement {
  static observedAttributes = [...SaverElement.observedAttributes, "seed", "speed", "mode"];

  private readonly gl: WebGLRenderingContext | null;
  private renderer: ReturnType<typeof createRenderer> = null;
  private fallback: HTMLCanvasElement | null = null;
  private elapsed = 0;
  private lastTick = 0;
  private slowFrames = 0;
  private camera: ReturnType<typeof journey> | null = null;

  constructor() {
    super();
    this.gl = this.canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
  }

  regenerate(seed?: string | number) {
    this.setAttribute("seed", String(seed ?? Math.floor(Math.random() * 999999)));
  }

  protected randomSettings() {
    return {
      seed: randomSeed(),
      speed: pickRandom([0.35, 0.5, 0.65, 0.85, 1]),
      mode: pickRandom(MODES),
    };
  }

  get speed(): number {
    return normalizeSpeed(this.getAttribute("speed"), 0.65);
  }
  set speed(value: number | string | null | undefined) {
    if (value == null || value === "") this.removeAttribute("speed");
    else this.setAttribute("speed", String(normalizeSpeed(value, 0.65)));
  }
  protected get animationStopped() {
    return this.speed === 0;
  }

  get mode(): FractalMode {
    const value = this.getAttribute("mode");
    return MODES.includes(value as FractalMode) ? (value as FractalMode) : "mandelbrot";
  }

  set mode(value: FractalMode | string | null | undefined) {
    if (value === null || value === undefined || value === "") {
      this.removeAttribute("mode");
      return;
    }
    this.setAttribute("mode", MODES.includes(value as FractalMode) ? value : "mandelbrot");
  }

  protected get resolutionScale() {
    return 0.82;
  }

  protected get maxCanvasWidth() {
    return 720;
  }

  protected get maxCanvasHeight() {
    return 480;
  }

  protected get fullscreenFpsCap() {
    return 12;
  }

  protected elementDidConnect() {
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored);
    this.initializeRenderer();
  }

  protected elementDidDisconnect() {
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored);
    if (this.renderer && this.gl) {
      this.gl.deleteBuffer(this.renderer.buffer);
      this.gl.deleteProgram(this.renderer.program);
    }
    this.renderer = null;
    this.camera = null;
    this.removeFallback();
  }

  protected resetScene() {
    this.removeFallback();
    this.camera = journey(this.getAttribute("seed") ?? "314159", this.mode);
    this.elapsed = 0;
  }

  protected attributeDidChange(name: string) {
    if (name === "seed" || name === "mode") this.resetScene();
  }

  protected updateFrame(deltaSeconds: number) {
    this.elapsed += deltaSeconds * this.speed;
    if (this.renderer && this.canvasWidth * this.canvasHeight > MIN_ADAPTIVE_PIXELS * 1.01) {
      this.checkFrameTime(performance.now());
    }
  }

  // A software WebGL renderer can miss several fullscreen frames per draw.
  // Only reduce the backing resolution after sustained delays. Ignore long
  // pauses and use the runtime's full pixel budget on the next resize.
  private checkFrameTime(now: number) {
    const ms = now - this.lastTick;
    this.slowFrames = this.lastTick > 0 && ms > 140 && ms < 700 ? this.slowFrames + 1 : 0;
    this.lastTick = now;
    if (this.slowFrames < 5) return;
    const pixels = this.canvasWidth * this.canvasHeight;
    const ratio = Math.max(0.62, Math.sqrt(MIN_ADAPTIVE_PIXELS / pixels));
    this.canvas.width = Math.round(this.canvasWidth * ratio);
    this.canvas.height = Math.round(this.canvasHeight * ratio);
    this.canvasDidResize();
  }

  protected canvasDidResize() {
    this.slowFrames = 0;
    this.lastTick = 0;
    this.gl?.viewport(0, 0, this.canvasWidth, this.canvasHeight);
  }

  protected drawFrame() {
    const gl = this.gl;
    const renderer = this.renderer;
    if (!this.camera) return;
    if (!gl || !renderer) {
      this.drawFallback();
      return;
    }

    const mode = this.mode;
    const frame = this.camera(this.elapsed, this.canvasWidth / this.canvasHeight);
    const { rotation, scale, palette } = frame;
    const radius =
      scale *
      (Math.hypot(this.canvasWidth, this.canvasHeight) /
        Math.min(this.canvasWidth, this.canvasHeight) +
        Math.hypot(...frame.focus));
    if (mode !== "julia" && radius < 0.025) {
      const o = orbitPrefix(...frame.center, radius, mode === "burning-ship");
      gl.uniform4f(renderer.linear, o.zx, o.zy, o.ax, o.ay);
      gl.uniform4f(renderer.cubic, o.bx, o.by, o.dx, o.dy);
      gl.uniform4f(renderer.prefix, radius, o.steps, o.trap, o.stripe);
    } else {
      gl.uniform4f(renderer.prefix, 1, 0, 4, 0);
    }
    gl.uniform2f(renderer.resolution, this.canvasWidth, this.canvasHeight);
    gl.uniform2f(renderer.center, ...frame.center);
    gl.uniform2f(renderer.julia, ...frame.julia);
    gl.uniform2f(renderer.focus, ...frame.focus);
    gl.uniform2f(renderer.axis, scale * Math.cos(rotation), scale * Math.sin(rotation));
    gl.uniform1f(renderer.phase, frame.phase);
    gl.uniform1f(renderer.mode, MODES.indexOf(mode));
    gl.uniform3f(renderer.mid, ...palette[0]);
    gl.uniform3f(renderer.light, ...palette[1]);
    gl.uniform3f(renderer.fire, ...palette[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private initializeRenderer() {
    if (this.gl && !this.gl.isContextLost()) {
      this.renderer = createRenderer(this.gl);
      this.canvasDidResize();
    }
    if (this.renderer) this.removeFallback();
    this.setAnimationSettled(!this.renderer);
  }

  private drawFallback() {
    if (!this.camera) return;
    const width = this.layoutWidth,
      height = this.layoutHeight;
    if (this.fallback?.width === width && this.fallback.height === height) return;
    // A canvas with a lost or failed WebGL renderer cannot switch to 2D.
    // Keep the original connected so it can receive the restoration event.
    if (!this.fallback) {
      this.fallback = document.createElement("canvas");
      this.fallback.setAttribute("aria-hidden", "true");
      this.canvas.before(this.fallback);
      this.canvas.style.display = "none";
    }
    this.fallback.width = width;
    this.fallback.height = height;
    const context = this.fallback.getContext("2d", { alpha: false });
    if (context) paintStill(context, this.mode, this.camera(this.elapsed, width / height));
  }

  private removeFallback() {
    if (!this.fallback) return;
    this.fallback.remove();
    this.fallback = null;
    this.canvas.style.display = "";
  }

  private handleContextLost = (event: Event) => {
    event.preventDefault();
    this.renderer = null;
    this.setAnimationSettled(true);
  };

  private handleContextRestored = () => {
    this.initializeRenderer();
    this.requestDraw();
  };
}

export function registerFractalGenerator() {
  if (
    typeof window === "undefined" ||
    typeof customElements === "undefined" ||
    customElements.get(TAG_NAME)
  ) {
    return;
  }
  customElements.define(TAG_NAME, FractalGeneratorElement);
}

declare global {
  interface HTMLElementTagNameMap {
    "fractal-generator": FractalGeneratorElement;
  }
}
