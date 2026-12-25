import { type Lineage, TRAIL_LENGTH } from "./lineage.js";
import { membranes, stains } from "./membranes.js";
import { circle, surface, trailStrength, type Appearance, type Colors } from "./colors.js";

const SPRITE = 32;
const HALO = 0;
const GLOW_STEP = 11;
const NEWBORN = 1;
const YOUNG = 2;
const MATURE = 3;
const ELDER = 4;
const TRAIL = 5;
const STAMP_COUNT = TRAIL + TRAIL_LENGTH * 4;
// Small, self-contained stamps for the bright centers and shed cell walls.
function buildStamps(dyes: ReturnType<typeof stains>) {
  const ctx = surface(SPRITE * STAMP_COUNT, SPRITE * dyes.length);
  for (const [row, { glow, light, rim }] of dyes.entries()) {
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

function nucleus(age: number) {
  return age === 1 ? NEWBORN : age <= 3 ? YOUNG : age <= 8 ? MATURE : ELDER;
}

export class Fluorescence {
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
    private readonly backdrop: HTMLCanvasElement,
    private readonly trails: Appearance["trails"],
    colors: Colors,
  ) {
    const dyes = stains(colors);
    this.cellWidth = backdrop.width / columns;
    this.cellHeight = backdrop.height / rows;
    // Filter the shared atlases once at this backing resolution. Per-frame
    // drawing can then use whole-pixel copies even on high-density displays.
    const w = Math.max(1, Math.round(this.cellWidth));
    const h = Math.max(1, Math.round(this.cellHeight));
    this.tileWidth = w;
    this.tileHeight = h;
    this.skin = resize(membranes(dyes), w * 25, h * 25);
    const stamps = buildStamps(dyes);
    this.stamps = resize(stamps, w * STAMP_COUNT, h * dyes.length);
    this.motion = surface(w * 8, h * dyes.length);
    // Soft light needs far less detail than the membranes. Accumulate it
    // on a small field and upscale once instead of blending thousands of
    // overlapping full-resolution halos.
    this.glow = surface(columns * GLOW_STEP, rows * GLOW_STEP);
    const halo = surface(GLOW_STEP * 5, GLOW_STEP * 5 * dyes.length);
    halo.drawImage(stamps, 0, 0, SPRITE, stamps.height, 0, 0, halo.canvas.width, halo.canvas.height);
    this.halo = halo.canvas;
    this.corners = new Uint8Array(columns * rows);
  }

  paint(
    ctx: CanvasRenderingContext2D,
    cells: Uint8Array,
    { dye, trails }: Lineage["next"],
  ) {
    const { columns, rows, corners, cellWidth: w, cellHeight: h } = this;
    const tw = this.tileWidth;
    const th = this.tileHeight;
    const { glow } = this;
    const size = GLOW_STEP * 5;
    glow.clearRect(0, 0, glow.canvas.width, glow.canvas.height);
    for (let i = 0; i < cells.length; i += 1) {
      corners[i] = cells[i] ? dye[i] + 1 : 0;
      if (!cells[i]) continue;
      const x = ((i % columns) - 2) * GLOW_STEP;
      const y = (Math.floor(i / columns) - 2) * GLOW_STEP;
      glow.drawImage(this.halo, 0, dye[i] * size, size, size, x, y, size, size);
    }

    ctx.drawImage(this.backdrop, 0, 0);
    ctx.drawImage(glow.canvas, 0, 0, this.backdrop.width, this.backdrop.height);
    for (let i = 0; i < cells.length; i += 1) {
      const strength = trailStrength(trails[i], this.trails);
      if (!strength) continue;
      const x = Math.round(((i % columns) + 0.5) * w - tw / 2);
      const y = Math.round((Math.floor(i / columns) + 0.5) * h - th / 2);
      const direction = Math.imul(i, 0x9e3779b1) >>> 30;
      const stamp = TRAIL + direction * TRAIL_LENGTH + Math.ceil(strength * TRAIL_LENGTH) - 1;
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
      for (let row = 0; row < 4; row += 1) {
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

  paintNuclei(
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
