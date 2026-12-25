import { clamp } from "@screenjoy/runtime";
import { rgb, surface, trailStrength, type Appearance, type Colors } from "./colors.js";
import type { Lineage } from "./lineage.js";

// A height map of recent activity. Interpolate the heights before tracing the
// contours so bands can split and flow continuously between generations.
function gradient(theme: Colors) {
  const stops = [theme.edge, theme.center, ...theme.dyes, theme.ink].map(rgb);
  const pixels = new Uint8ClampedArray(4096 * 4);
  for (let i = 0; i < 4096; i++) {
    const level = i / 1024;
    const u = Math.min(5.999, level * 2.8);
    const low = Math.floor(u);
    const fraction = u - low;
    const wave = (level * 3.65) % 1;
    const shine = Math.exp(-(((wave - 0.75) / 0.145) ** 2)) * 0.65;
    const shade = 0.64 + wave * 0.36;
    for (let c = 0; c < 3; c++) {
      const base = stops[low][c] * (1 - fraction) + stops[low + 1][c] * fraction;
      const color = base * shade * (1 - shine) + shine * stops[6][c];
      pixels[i * 4 + c] = base + (color - base) * Math.min(1, level * 2);
    }
    pixels[i * 4 + 3] = 255;
  }
  return new Uint32Array(pixels.buffer);
}

type Field = { data: Float32Array; generation: number };

export class Silk {
  private readonly step: number;
  private readonly context: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly pixels: Uint32Array;
  private readonly gradient: Uint32Array;
  private readonly kernel: Float32Array;
  private current: Field;
  private future: Field;

  constructor(
    private readonly columns: number,
    private readonly rows: number,
    theme: Colors,
    private readonly trails: Appearance["trails"],
  ) {
    const step = this.step = clamp(Math.floor(Math.sqrt(540000 / (columns * rows))), 3, 20);
    const w = columns * step;
    const h = rows * step;
    this.context = surface(w, h, false);
    this.image = this.context.createImageData(w, h);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.gradient = gradient(theme);
    this.current = { data: new Float32Array(w * h), generation: -1 };
    this.future = { data: new Float32Array(w * h), generation: -1 };
    const side = step * 5;
    this.kernel = Float32Array.from({ length: side * side }, (_, i) => {
      const x = (i % side + 0.5) / step - 2.5;
      const y = (Math.floor(i / side) + 0.5) / step - 2.5;
      return 1024 * Math.exp(-1.35 * (x * x + y * y));
    });
  }

  invalidate() {
    this.current.generation = this.future.generation = -1;
  }

  private project(field: Field, generation: number, cells: Uint8Array, trails: Uint8Array) {
    if (field.generation === generation) return;
    field.generation = generation;
    const { step, columns, rows, kernel } = this;
    const { data } = field;
    data.fill(0);
    const side = step * 5;
    const width = step * columns;
    const height = step * rows;
    for (let y = -2; y < rows + 2; y++) {
      const row = ((y + rows) % rows) * columns;
      for (let x = -2; x < columns + 2; x++) {
        const i = row + (x + columns) % columns;
        const weight = cells[i] ? 1 : 0.68 * trailStrength(trails[i], this.trails) ** 2;
        if (!weight) continue;
        const left = (x - 2) * step;
        const top = (y - 2) * step;
        const end = Math.min(side, width - left);
        for (let dy = Math.max(0, -top); dy < Math.min(side, height - top); dy++) {
          const start = (top + dy) * width + left;
          const offset = dy * side;
          for (let dx = Math.max(0, -left); dx < end; dx++) {
            data[start + dx] += kernel[offset + dx] * weight;
          }
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, height: number, cells: Uint8Array, lineage: Lineage,
    generation: number, next: Uint8Array, blend: number) {
    if (this.future.generation === generation) {
      [this.current, this.future] = [this.future, this.current];
    }
    this.project(this.current, generation, cells, lineage.trails);
    if (blend) this.project(this.future, generation + 1, next, lineage.next.trails);
    const { current, future, gradient, pixels } = this;
    for (let i = 0; i < pixels.length; i++) {
      pixels[i] = gradient[Math.min(4095, (current.data[i] * (1 - blend) + future.data[i] * blend) | 0)];
    }
    this.context.putImageData(this.image, 0, 0);
    ctx.drawImage(this.context.canvas, 0, 0, ctx.canvas.width, height);
  }
}
