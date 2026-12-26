import type { FractalMode } from "./fractal-generator.js";
import type { Frame } from "./journey.js";

// Near a deep focus, adding a pixel-sized offset to c in a float shader
// can round it away. Advance a disk containing the whole frame in JS
// doubles while the orbit is still nearly linear across it.
//
// z(c + r*w) = z + a*w + b*w² + d*w³ + remainder, |w| <= 1.
// Each squaring contributes the three omitted powers and propagates
// the previous error. Limit it relative to the first-order term.
export function orbitPrefix(x: number, y: number, radius: number, ship: boolean) {
  let zx = 0,
    zy = 0;
  let ax = 0,
    ay = 0,
    bx = 0,
    by = 0,
    dx = 0,
    dy = 0;
  let error = 0,
    trap = 4,
    stripe = 0;
  let steps = 0;
  while (steps < 96) {
    const a = Math.hypot(ax, ay),
      b = Math.hypot(bx, by),
      d = Math.hypot(dx, dy);
    const span = a + b + d + error;
    // A fold would invalidate the holomorphic series.
    if (ship && steps && (zx * zy < 0 || Math.min(Math.abs(zx), Math.abs(zy)) <= span)) break;
    const nextError =
      (2 * (Math.hypot(zx, zy) + span) + error) * error + 2 * a * d + (b + d) ** 2;
    const nextX = 2 * (zx * ax - zy * ay) + radius;
    const nextY = 2 * (zx * ay + zy * ax);
    const slope = Math.hypot(nextX, nextY);
    if (nextError > 0.000008 * slope || slope > 0.025) break;

    [dx, dy] = [
      2 * (zx * dx - zy * dy + ax * bx - ay * by),
      2 * (zx * dy + zy * dx + ax * by + ay * bx),
    ];
    [bx, by] = [
      2 * (zx * bx - zy * by) + ax * ax - ay * ay,
      2 * (zx * by + zy * bx + ax * ay),
    ];
    ax = nextX;
    ay = nextY;
    error = nextError;
    [zx, zy] = [zx * zx - zy * zy + x, 2 * zx * zy + y];
    const r2 = zx * zx + zy * zy;
    trap = Math.min(trap, r2);
    const t = Math.min(1, Math.max(0, (r2 - 0.6) / 4.4));
    const turn = (zy * (3 * zx * zx - zy * zy)) / (0.038 + r2) ** 1.5;
    stripe += (turn - stripe) * 0.46 * (1 - t * t * (3 - 2 * t));
    steps++;
    if (r2 > 4) break;
  }
  return { zx, zy, ax, ay, bx, by, dx, dy, steps, trap, stripe };
}

// A single bounded escape-time render for browsers without a working
// WebGL context. Use the same lens, palette, and family as the live shot.
export function paintStill(
  context: CanvasRenderingContext2D,
  mode: FractalMode,
  frame: Frame,
) {
  const { width, height } = context.canvas;
  const image = context.createImageData(width, height);
  paintPixels(image, mode, frame);
  context.putImageData(image, 0, 0);
}

export function paintPixels(image: ImageData, mode: FractalMode, frame: Frame) {
  const { width, height } = image;
  const short = Math.min(width, height);
  const cosine = frame.scale * Math.cos(frame.rotation);
  const sine = frame.scale * Math.sin(frame.rotation);
  const ship = mode === "burning-ship";
  const julia = mode === "julia";
  const colors = [[0.015, 0.018, 0.06], ...frame.palette, [1, 0.91, 0.69]];
  for (let row = 0; row < height; row++) {
    const v = ((height - 2 * row - 1) / short - frame.focus[1]) * (ship ? -1 : 1);
    for (let col = 0; col < width; col++) {
      const u = (2 * col + 1 - width) / short - frame.focus[0];
      const px = frame.center[0] + cosine * u - sine * v;
      const py = frame.center[1] + sine * u + cosine * v;
      const cx = julia ? frame.julia[0] : px;
      const cy = julia ? frame.julia[1] : py;
      let x = julia ? px : 0,
        y = julia ? py : 0;
      let color = 0;
      for (let i = 1; i <= 180; i++) {
        const xy = x * y;
        x = x * x - y * y + cx;
        y = 2 * (ship ? Math.abs(xy) : xy) + cy;
        const r2 = x * x + y * y;
        if (r2 > 256) {
          const potential = i - Math.log2(0.5 * Math.log(r2));
          color = 2 * (1 - Math.cos(0.49 * potential + 2 * Math.PI * frame.phase));
          break;
        }
      }
      const offset = 4 * (row * width + col);
      const band = Math.min(3, Math.floor(color));
      const weight = color - band;
      for (let channel = 0; channel < 3; channel++) {
        image.data[offset + channel] =
          255 * (colors[band][channel] * (1 - weight) + colors[band + 1][channel] * weight);
      }
      image.data[offset + 3] = 255;
    }
  }
}
