import { clamp, createRandom } from "@screenjoy/runtime";
import { type Lineage, TRACE_LENGTH } from "./lineage.js";
import { colors, circle, surface, mix, type Appearance, type Colors } from "./colors.js";
import { Fluorescence } from "./fluorescence.js";
import { Tiles } from "./tiles.js";
import { Silk } from "./silk.js";

function background(width: number, height: number, columns: number, rows: number, theme: Colors, lens: Appearance["lens"]) {
  const ctx = surface(width, height, false);
  const w = width / columns;
  const h = height / rows;
  const wash = ctx.createRadialGradient(
    width * 0.46, height * 0.46, 0, width * 0.5, height * 0.5, Math.max(width, height) * 0.7,
  );
  wash.addColorStop(0, theme.center);
  wash.addColorStop(0.55, theme.mid);
  wash.addColorStop(1, theme.edge);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  const size = Math.max(1, Math.round(w * 0.07));
  ctx.fillStyle = theme.ink + (lens === "garden" ? "00" : "1b");
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const cx = Math.floor((x + 0.5) * w);
      const cy = Math.floor((y + 0.5) * h);
      ctx.fillRect(cx, cy, size, size);
      if ((x + 3) % 8 === 0 && (y + 3) % 8 === 0) {
        const radius = Math.round(w * 0.14);
        ctx.fillRect(cx - radius, cy, size + radius * 2, size);
        ctx.fillRect(cx, cy - radius, size, size + radius * 2);
      }
    }
  }
  const random = createRandom(1970);
  ctx.fillStyle = theme.ink + "0c";
  for (let i = 0; i < columns * rows; i += 1) {
    ctx.fillRect(random() * width, random() * height, size, size);
  }
  return ctx.canvas;
}

function readout(
  ctx: CanvasRenderingContext2D,
  top: number,
  generation: number,
  trace: number[],
  counts: number[],
  theme: Colors,
) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height - top;
  if (!height) return;

  ctx.fillStyle = theme.edge;
  ctx.fillRect(0, top, width, height);
  ctx.fillStyle = theme.ink + "33";
  ctx.fillRect(0, top, width, 1);
  const total = trace[trace.length - 1];
  let left = 0;
  for (let i = 0; total && i < counts.length; i += 1) {
    const length = width * counts[i] / total;
    ctx.fillStyle = theme.dyes[i];
    ctx.fillRect(left, top, length, Math.max(1, Math.round(height / 28)));
    left += length;
  }
  const y = top + height * 0.52;
  const size = Math.round(height * 0.42);
  ctx.textBaseline = "middle";
  ctx.font = `600 ${size}px ui-monospace, Menlo, monospace`;
  let x = size;
  for (const [label, value] of [["GEN", generation], ["POP", total]] as const) {
    ctx.fillStyle = mix(theme.edge, theme.ink, 0.65);
    ctx.fillText(label, x, y);
    x += size * 2.25;
    ctx.fillStyle = theme.ink;
    ctx.fillText(String(value).padStart(4, "0"), x, y);
    x += size * 3.8;
  }

  const end = width - size;
  if (end - x < size * 4) return;
  const min = Math.min(...trace);
  const max = Math.max(...trace);
  const span = Math.max(16, max - min);
  const step = (end - x) / (TRACE_LENGTH - 1);
  ctx.fillStyle = theme.ink + "48";
  for (let i = 0; i < TRACE_LENGTH; i += 4) ctx.fillRect(end - i * step, y, 1, 1);

  ctx.beginPath();
  let point = y;
  for (let i = 0; i < trace.length; i += 1) {
    point = y + (((min + max) / 2 - trace[i]) / span) * height * 0.54;
    ctx.lineTo(end - (trace.length - 1 - i) * step, point);
  }
  ctx.lineWidth = Math.max(1, height * 0.045);
  ctx.strokeStyle = theme.dyes[0];
  ctx.stroke();
  circle(ctx, end, point, size * 0.2);
  ctx.fillStyle = theme.ink;
  ctx.fill();
}

type Layer = {
  context: CanvasRenderingContext2D;
  generation: number;
};

export class Microscope {
  private current?: Layer;
  private future?: Layer;
  private readonly theme: Colors;
  private readonly painter?: Tiles | Fluorescence;
  private readonly silk?: Silk;
  private readonly top: number;

  constructor(
    private readonly columns: number,
    private readonly rows: number,
    private readonly width: number,
    private readonly height: number,
    displayHeight: number,
    appearance: Appearance,
  ) {
    this.theme = colors(appearance.palette);
    const pixelRatio = height / Math.max(1, displayHeight);
    const strip = appearance.stats === "off" || displayHeight < 120 || width / pixelRatio < 155
      ? 0
      : Math.round(Math.min(width / 7, clamp(displayHeight / 18, 24, 44) * pixelRatio));
    this.top = height - strip;
    if (appearance.lens === "silk") {
      this.silk = new Silk(columns, rows, this.theme, appearance.trails);
    } else {
      const backdrop = background(width, this.top, columns, rows, this.theme, appearance.lens);
      this.painter = appearance.lens === "microscope"
        ? new Fluorescence(columns, rows, backdrop, appearance.trails, this.theme)
        : new Tiles(columns, rows, backdrop, appearance, this.theme);
    }
  }

  pick(u: number, v: number) {
    const x = Math.floor(u * this.columns);
    const y = Math.floor(v * this.height * this.rows / this.top);
    if (x >= 0 && x < this.columns && y >= 0 && y < this.rows) return { x, y };
  }

  invalidate() {
    if (this.current) this.current.generation = -1;
    if (this.future) this.future.generation = -1;
    this.silk?.invalidate();
  }

  private layer(): Layer {
    const context = surface(this.width, this.top, false);
    context.imageSmoothingEnabled = false;
    return { context, generation: -1 };
  }

  draw(
    ctx: CanvasRenderingContext2D,
    cells: Uint8Array,
    lineage: Lineage,
    generation: number,
    next: Uint8Array,
    blend: number,
  ) {
    ctx.save();
    ctx.resetTransform();
    if (this.silk) {
      this.silk.draw(ctx, this.top, cells, lineage, generation, next, blend);
    } else if (this.painter) {
      // Reuse the forecast once its generation arrives.
      if (this.future?.generation === generation) {
        const previous = this.current;
        this.current = this.future;
        this.future = previous;
      }
      const current = this.current ??= this.layer();
      if (!blend && current.generation >= 0 && current.generation !== generation) {
        ctx.imageSmoothingEnabled = false;
        this.painter.paint(ctx, cells, lineage);
      } else {
        if (current.generation !== generation) {
          this.painter.paint(current.context, cells, lineage);
          current.generation = generation;
        }
        ctx.drawImage(current.context.canvas, 0, 0);
        if (blend) {
          const future = this.future ??= this.layer();
          if (future.generation !== generation + 1) {
            this.painter.paint(future.context, next, lineage.next);
            future.generation = generation + 1;
          }
          ctx.globalAlpha = blend;
          ctx.drawImage(future.context.canvas, 0, 0);
          ctx.globalAlpha = 1;
        }
      }
      if (this.painter instanceof Fluorescence)
        this.painter.paintNuclei(ctx, cells, lineage, next, blend);
    }
    if (this.top < this.height) {
      const counts = [0, 0, 0, 0];
      for (let i = 0; i < cells.length; i++) if (cells[i]) counts[lineage.dye[i]]++;
      readout(ctx, this.top, generation, lineage.trace, counts, this.theme);
    }
    ctx.restore();
  }
}
