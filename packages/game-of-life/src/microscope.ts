import { clamp, createRandom } from "@screenjoy/runtime";
import { type Lineage, TRACE_LENGTH, TRAIL_LENGTH } from "./lineage.js";
import { membranes, STAINS, surface } from "./membranes.js";

const SPRITE = 32;
const HALO = 0;
const GLOW_STEP = 11;
const NEWBORN = 1;
const YOUNG = 2;
const MATURE = 3;
const ELDER = 4;
const TRAIL = 5;
const STAMP_COUNT = TRAIL + TRAIL_LENGTH * 4;
let stampAtlas: HTMLCanvasElement | undefined;

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
}

// Small, self-contained stamps for the bright centers and shed cell walls.
function buildStamps() {
  const ctx = surface(SPRITE * STAMP_COUNT, SPRITE * STAINS.length);
  for (const [row, { glow, light, rim }] of STAINS.entries()) {
    for (let col = 0; col < STAMP_COUNT; col += 1) {
      ctx.setTransform(SPRITE, 0, 0, SPRITE, (col + 0.5) * SPRITE, (row + 0.5) * SPRITE);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.5);
      if (col === HALO) {
        gradient.addColorStop(0, glow + "55");
        gradient.addColorStop(0.42, glow + "1c");
        gradient.addColorStop(1, glow + "00");
      } else if (col >= TRAIL) {
        // A shed wall thins, splits and recedes into two flecks of dye.
        const strength = ((col - TRAIL) % TRAIL_LENGTH + 1) / TRAIL_LENGTH;
        const angle = Math.floor((col - TRAIL) / TRAIL_LENGTH) * 1.6 + strength;
        const radius = 0.19 + 0.25 * strength;
        gradient.addColorStop(0, glow + "12");
        gradient.addColorStop(0.68, glow + "55");
        gradient.addColorStop(1, glow + "00");
        ctx.lineWidth = 0.037;
        ctx.strokeStyle = glow;
        ctx.fillStyle = light;
        for (const start of [angle, angle + Math.PI]) {
          ctx.globalAlpha = strength * 0.68;
          ctx.beginPath();
          ctx.arc(0, 0, radius, start, start + Math.PI * strength ** 2);
          ctx.stroke();
          ctx.globalAlpha = strength * 0.58;
          circle(ctx, radius * Math.cos(start), radius * Math.sin(start), 0.03);
          ctx.fill();
        }
        ctx.globalAlpha = strength * 0.74;
      } else {
        const radius = [0, 0.28, 0.23, 0.18, 0.15][col];
        gradient.addColorStop(0, col === NEWBORN ? "#ffffff" : light);
        gradient.addColorStop(radius * 1.55, light);
        gradient.addColorStop(radius * 2, `rgb(${rim})`);
        gradient.addColorStop(radius * 2.25, glow + "aa");
        gradient.addColorStop(1, glow + "00");
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(-0.5, -0.5, 1, 1);
      ctx.globalAlpha = 1;
      if (col === ELDER || col === MATURE) {
        circle(ctx, 0, 0, 0.3);
        ctx.lineWidth = 0.044;
        ctx.strokeStyle = light + (col === ELDER ? "cf" : "77");
        ctx.stroke();
      }
      if (col >= NEWBORN && col <= ELDER) {
        circle(ctx, -0.19, -0.21, 0.058);
        ctx.fillStyle = "#ffffffda";
        ctx.fill();
      }
    }
  }
  return ctx.canvas;
}

function resize(source: HTMLCanvasElement, width: number, height: number) {
  const ctx = surface(width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return ctx.canvas;
}

function background(width: number, height: number, columns: number, rows: number) {
  const ctx = surface(width, height, false);
  const w = width / columns;
  const h = height / rows;
  const wash = ctx.createRadialGradient(
    width * 0.46, height * 0.46, 0, width * 0.5, height * 0.5, Math.max(width, height) * 0.7,
  );
  wash.addColorStop(0, "#101b35");
  wash.addColorStop(0.55, "#0a0e22");
  wash.addColorStop(1, "#030514");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  const size = Math.max(1, Math.round(w * 0.07));
  ctx.fillStyle = "#8ab4ff35";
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
  ctx.fillStyle = "#8988ff14";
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
) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height - top;
  if (!height) return;

  ctx.fillStyle = "#070b19";
  ctx.fillRect(0, top, width, height);
  ctx.fillStyle = "#29324a";
  ctx.fillRect(0, top, width, 1);
  const total = trace[trace.length - 1];
  let left = 0;
  for (let i = 0; total && i < counts.length; i += 1) {
    const length = width * counts[i] / total;
    ctx.fillStyle = STAINS[i].glow;
    ctx.fillRect(left, top, length, Math.max(1, Math.round(height / 28)));
    left += length;
  }
  const y = top + height * 0.52;
  const size = Math.round(height * 0.42);
  ctx.textBaseline = "middle";
  ctx.font = `600 ${size}px ui-monospace, Menlo, monospace`;
  let x = size;
  for (const [label, value] of [["GEN", generation], ["POP", total]] as const) {
    ctx.fillStyle = "#90a3c3";
    ctx.fillText(label, x, y);
    x += size * 2.25;
    ctx.fillStyle = "#f0fbff";
    ctx.fillText(String(value).padStart(4, "0"), x, y);
    x += size * 3.8;
  }

  const end = width - size;
  if (end - x < size * 4) return;
  const min = Math.min(...trace);
  const max = Math.max(...trace);
  const span = Math.max(16, max - min);
  const step = (end - x) / (TRACE_LENGTH - 1);
  ctx.fillStyle = "#394462";
  for (let i = 0; i < TRACE_LENGTH; i += 4) ctx.fillRect(end - i * step, y, 1, 1);

  ctx.beginPath();
  let point = y;
  for (let i = 0; i < trace.length; i += 1) {
    point = y + (((min + max) / 2 - trace[i]) / span) * height * 0.54;
    ctx.lineTo(end - (trace.length - 1 - i) * step, point);
  }
  ctx.lineWidth = Math.max(1, height * 0.045);
  ctx.strokeStyle = "#59e3dc";
  ctx.stroke();
  circle(ctx, end, point, size * 0.2);
  ctx.fillStyle = "#bcffef";
  ctx.fill();
}

type Layer = {
  context: CanvasRenderingContext2D;
  generation: number;
  counts: number[];
};

function nucleus(age: number) {
  return age === 1 ? NEWBORN : age <= 3 ? YOUNG : age <= 8 ? MATURE : ELDER;
}

export class Microscope {
  private current: Layer;
  private future?: Layer;
  private readonly backdrop: HTMLCanvasElement;
  private readonly skin: HTMLCanvasElement;
  private readonly stamps: HTMLCanvasElement;
  private readonly motion: CanvasRenderingContext2D;
  private readonly halo: HTMLCanvasElement;
  private readonly glow: CanvasRenderingContext2D;
  private readonly tileWidth: number;
  private readonly tileHeight: number;
  private readonly corners: Uint8Array;
  private readonly cellWidth: number;
  private readonly cellHeight: number;

  constructor(
    private readonly columns: number,
    private readonly rows: number,
    width: number,
    private readonly height: number,
    displayHeight: number,
  ) {
    const pixelRatio = height / Math.max(1, displayHeight);
    const strip = displayHeight < 120 || width / pixelRatio < 155
      ? 0
      : Math.round(Math.min(width / 7, clamp(displayHeight / 18, 24, 44) * pixelRatio));
    this.cellWidth = width / columns;
    this.cellHeight = (height - strip) / rows;
    // Filter the shared atlases once at this backing resolution. Per-frame
    // drawing can then use whole-pixel copies even on high-density displays.
    const w = Math.max(1, Math.round(this.cellWidth));
    const h = Math.max(1, Math.round(this.cellHeight));
    this.tileWidth = w;
    this.tileHeight = h;
    this.skin = resize(membranes(), w * 25, h * 25);
    const stamps = stampAtlas ??= buildStamps();
    this.stamps = resize(stamps, w * STAMP_COUNT, h * STAINS.length);
    this.motion = surface(w * 8, h * STAINS.length);
    // Soft light needs far less detail than the membranes. Accumulate it
    // on a small field and upscale once instead of blending thousands of
    // overlapping full-resolution halos.
    this.glow = surface(columns * GLOW_STEP, rows * GLOW_STEP);
    const halo = surface(GLOW_STEP * 5, GLOW_STEP * 5 * STAINS.length);
    halo.drawImage(stamps, 0, 0, SPRITE, stamps.height, 0, 0, halo.canvas.width, halo.canvas.height);
    this.halo = halo.canvas;
    this.backdrop = background(width, height - strip, columns, rows);
    this.current = this.layer();
    this.corners = new Uint8Array(columns * rows);
  }

  pick(u: number, v: number) {
    const x = Math.floor(u * this.columns);
    const y = Math.floor(v * this.height / this.cellHeight);
    if (x >= 0 && x < this.columns && y >= 0 && y < this.rows) return { x, y };
  }

  invalidate() {
    this.current.generation = -1;
    if (this.future) this.future.generation = -1;
  }

  private layer(): Layer {
    const context = surface(this.backdrop.width, this.backdrop.height, false);
    context.imageSmoothingEnabled = false;
    return { context, generation: -1, counts: [0, 0, 0, 0] };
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
    // Reuse the forecast as the current layer once its generation arrives.
    if (this.future?.generation === generation) {
      const previous = this.current;
      this.current = this.future;
      this.future = previous;
    }

    let counts: number[];
    const current = this.current;
    if (blend || current.generation === -1 || current.generation === generation) {
      if (current.generation !== generation) {
        this.paintSkin(current.context, cells, lineage, current.counts);
        current.generation = generation;
      }
      counts = current.counts;
      ctx.drawImage(current.context.canvas, 0, 0);
      if (blend) {
        const future = this.future ??= this.layer();
        if (future.generation !== generation + 1) {
          this.paintSkin(future.context, next, lineage.next, future.counts);
          future.generation = generation + 1;
        }
        ctx.globalAlpha = blend;
        ctx.drawImage(future.context.canvas, 0, 0);
        ctx.globalAlpha = 1;
      }
    } else {
      // At high speed there's no intermediate frame to reuse this layer.
      counts = [0, 0, 0, 0];
      ctx.imageSmoothingEnabled = false;
      this.paintSkin(ctx, cells, lineage, counts);
    }

    this.paintNuclei(ctx, cells, lineage, next, blend);
    readout(ctx, this.backdrop.height, generation, lineage.trace, counts);
    ctx.restore();
  }

  private paintSkin(
    ctx: CanvasRenderingContext2D,
    cells: Uint8Array,
    { dye, trails }: Lineage["next"],
    counts: number[],
  ) {
    const { columns, rows, corners, cellWidth: w, cellHeight: h } = this;
    counts.fill(0);
    const tw = this.tileWidth;
    const th = this.tileHeight;
    const { glow } = this;
    const size = GLOW_STEP * 5;
    glow.clearRect(0, 0, glow.canvas.width, glow.canvas.height);
    for (let i = 0; i < cells.length; i += 1) {
      corners[i] = cells[i] ? dye[i] + 1 : 0;
      if (!cells[i]) continue;
      counts[dye[i]] += 1;
      const x = ((i % columns) - 2) * GLOW_STEP;
      const y = (Math.floor(i / columns) - 2) * GLOW_STEP;
      glow.drawImage(this.halo, 0, dye[i] * size, size, size, x, y, size, size);
    }

    ctx.drawImage(this.backdrop, 0, 0);
    ctx.drawImage(glow.canvas, 0, 0, this.backdrop.width, this.backdrop.height);
    for (let i = 0; i < cells.length; i += 1) {
      if (!trails[i]) continue;
      const x = Math.round(((i % columns) + 0.5) * w - tw / 2);
      const y = Math.round((Math.floor(i / columns) + 0.5) * h - th / 2);
      const direction = Math.imul(i, 0x9e3779b1) >>> 30;
      const stamp = TRAIL + direction * TRAIL_LENGTH + trails[i] - 1;
      ctx.drawImage(this.stamps, stamp * tw, dye[i] * th, tw, th, x, y, tw, th);
    }

    // The first and last half-tiles share corners across the torus. Snap
    // both edges to backing pixels, so adjacent tiles never leave a seam.
    for (let y = 0; y <= rows; y += 1) {
      const above = ((y + rows - 1) % rows) * columns;
      const below = (y % rows) * columns;
      const top = Math.round((y - 0.5) * h);
      const height = Math.round((y + 0.5) * h) - top;
      for (let x = 0; x <= columns; x += 1) {
        const west = (x + columns - 1) % columns;
        const east = x % columns;
        const u = corners[above + west] + corners[above + east] * 5;
        const v = corners[below + west] + corners[below + east] * 5;
        if (!u && !v) continue;
        const left = Math.round((x - 0.5) * w);
        const width = Math.round((x + 0.5) * w) - left;
        ctx.drawImage(this.skin, u * tw, v * th, tw, th, left, top, width, height);
      }
    }
  }

  // Scale each kind of nucleus once per tick. Thousands of cells can reuse
  // this small strip with integer copies instead of resampling individually.
  private prepareNuclei(blend: number) {
    const { motion, stamps, tileWidth: w, tileHeight: h } = this;
    const height = motion.canvas.height;
    motion.clearRect(0, 0, motion.canvas.width, height);
    // Column zero grows a newborn. Columns 1–4 shrink each dying age.
    // Interpolate area to keep the total light steady at mid-step.
    for (let col = 0; col <= ELDER; col += 1) {
      const weight = col ? 1 - blend : blend;
      const scale = Math.sqrt(weight);
      motion.globalAlpha = Math.min(1, weight * 5);
      for (let row = 0; row < STAINS.length; row += 1) {
        motion.drawImage(stamps, (col || NEWBORN) * w, row * h, w, h,
          (col + (1 - scale) / 2) * w, (row + (1 - scale) / 2) * h, w * scale, h * scale);
      }
    }

    // The last three columns interpolate the age rings on surviving cells.
    motion.globalAlpha = 1 - blend;
    motion.drawImage(stamps, NEWBORN * w, 0, 3 * w, height, 5 * w, 0, 3 * w, height);
    motion.globalCompositeOperation = "lighter";
    motion.globalAlpha = blend;
    motion.drawImage(stamps, YOUNG * w, 0, 3 * w, height, 5 * w, 0, 3 * w, height);
    motion.globalCompositeOperation = "source-over";
    motion.globalAlpha = 1;
  }

  private paintNuclei(
    ctx: CanvasRenderingContext2D,
    cells: Uint8Array,
    lineage: Lineage,
    next: Uint8Array,
    blend: number,
  ) {
    const { columns, cellWidth: w, cellHeight: h, tileWidth: tw, tileHeight: th } = this;
    if (blend) this.prepareNuclei(blend);
    for (let i = 0; i < cells.length; i += 1) {
      const age = cells[i];
      const target = blend ? next[i] : age;
      if (!age && !target) continue;
      const x = Math.round(((i % columns) + 0.5) * w - tw / 2);
      const y = Math.round((Math.floor(i / columns) + 0.5) * h - th / 2);
      const dye = age ? lineage.dye[i] : lineage.next.dye[i];
      const stamp = age ? nucleus(age) : 0;
      const changingAge = age > 0 && target > 0 && stamp !== nucleus(target);
      const atlas = !age || !target || changingAge ? this.motion.canvas : this.stamps;
      const col = changingAge ? ELDER + stamp : stamp;
      ctx.drawImage(atlas, col * tw, dye * th, tw, th, x, y, tw, th);
    }
  }
}
