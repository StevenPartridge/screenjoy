import { circle, mix, surface, trailStrength, type Appearance, type Colors } from "./colors.js";
import type { Lineage } from "./lineage.js";

type Context = CanvasRenderingContext2D;

function petal(ctx: Context, color: string, length: number, width: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -length * 0.7, -width * 0.6, -length, 0, -length);
  ctx.bezierCurveTo(width * 0.6, -length, width, -length * 0.7, 0, 0);
  ctx.fillStyle = color;
  ctx.fill();
}

function flower(ctx: Context, dye: string, variant: number, fallen: boolean) {
  ctx.rotate(variant * 1.74);
  if (fallen) {
    petal(ctx, dye, 0.55, 0.25);
    ctx.rotate(2.35);
    petal(ctx, dye, 0.32, 0.18);
    return;
  }
  const petals = [5, 8, 6, 10][variant];
  const length = [0.51, 0.59, 0.64, 0.53][variant];
  for (let k = 0; k < petals; k++) {
    ctx.rotate(Math.PI * 2 / petals);
    petal(ctx, k % 2 ? dye : mix(dye, "#fff2dc", 0.25), length, 1.55 / petals);
    petal(ctx, mix(dye, "#441533", 0.28), length * 0.68, 0.67 / petals);
  }
  circle(ctx, 0, 0, 0.175);
  ctx.fillStyle = "#512934";
  ctx.fill();
  ctx.fillStyle = "#ffe791";
  for (let k = 0; k < 5; k++) {
    ctx.rotate(Math.PI * 0.4);
    circle(ctx, 0, 0.085, 0.045);
    ctx.fill();
  }
}

function crystal(ctx: Context, dye: string, variant: number, fallen: boolean) {
  const corners = [[-0.48, -0.48], [0.48, -0.48], [0.48, 0.48], [-0.48, 0.48]];
  if (fallen) {
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = dye;
    ctx.lineWidth = 0.065;
    ctx.strokeRect(-0.25, -0.25, 0.5, 0.5);
    return;
  }
  const px = variant % 2 ? -0.17 : 0.17;
  const py = variant < 2 ? -0.12 : 0.12;
  ctx.fillStyle = dye;
  ctx.fillRect(-0.48, -0.48, 0.96, 0.96);
  const facets = ["#ffffff88", "#14082051", "#10032c91", "#ffffff2e"];
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(corners[i][0], corners[i][1]);
    ctx.lineTo(corners[(i + 1) % 4][0], corners[(i + 1) % 4][1]);
    ctx.closePath();
    ctx.fillStyle = facets[i];
    ctx.fill();
  }
  ctx.fillStyle = "#ffffffae";
  ctx.fillRect(-0.48, -0.48, 0.96, 0.045);
  ctx.fillRect(px - 0.06, py - 0.06, 0.12, 0.12);
}

function contact(ctx: Context, dye: string, variant: number, fallen: boolean, theme: Colors) {
  if (fallen) {
    ctx.fillStyle = dye;
    ctx.fillRect(-0.11, -0.11, 0.22, 0.22);
    return;
  }
  if (!theme.paper) {
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.94);
    halo.addColorStop(0, dye + "cd");
    halo.addColorStop(1, dye + "00");
    ctx.fillStyle = halo;
    ctx.fillRect(-1, -1, 2, 2);
  }
  ctx.fillStyle = dye;
  const radius = variant === 0 ? 0.34 : 0.235;
  circle(ctx, 0, 0, radius);
  ctx.fill();
  circle(ctx, 0, 0, radius * 0.61);
  ctx.fillStyle = theme.edge;
  ctx.fill();
  circle(ctx, 0, 0, radius * 0.32);
  ctx.fillStyle = theme.ink;
  ctx.fill();
}

// Pre-render the four variants and shed pieces for each dye. No path creation
// per flower, crystal or contact during playback.
export class Tiles {
  private readonly atlas: HTMLCanvasElement;
  private readonly size: number;
  private readonly w: number;
  private readonly h: number;

  constructor(
    private readonly columns: number,
    rows: number,
    private readonly backdrop: HTMLCanvasElement,
    private readonly look: Appearance,
    private readonly theme: Colors,
  ) {
    this.w = backdrop.width / columns;
    this.h = backdrop.height / rows;
    const size = this.size = Math.ceil(Math.max(this.w, this.h) * 2);
    const atlas = surface(size * 8, size * 4);
    this.atlas = atlas.canvas;
    const stamp = look.lens === "garden" ? flower : look.lens === "crystal" ? crystal : contact;
    for (const [row, color] of theme.dyes.entries()) {
      for (let col = 0; col < 8; col++) {
        atlas.setTransform(this.w, 0, 0, this.h, (col + 0.5) * size, (row + 0.5) * size);
        stamp(atlas, color, col % 4, col >= 4, theme);
      }
    }
  }

  paint(ctx: Context, cells: Uint8Array, { dye, trails }: Lineage["next"]) {
    ctx.drawImage(this.backdrop, 0, 0);
    const { columns, size, w, h, look, theme } = this;
    if (look.lens === "circuit" || look.lens === "garden") {
      // Join only immediate neighbors. Suppress diagonals across right angles
      // so dense colonies read as paths instead of a crosshatched mesh.
      for (let color = 0; color < 4; color++) {
        ctx.beginPath();
        for (let i = 0; i < cells.length; i++) {
          if (!cells[i] || dye[i] !== color) continue;
          const x = ((i % columns) + 0.5) * w;
          const y = (Math.floor(i / columns) + 0.5) * h;
          const right = i % columns < columns - 1;
          const left = i % columns > 0;
          if (right && cells[i + 1]) { ctx.moveTo(x, y); ctx.lineTo(x + w, y); }
          if (cells[i + columns]) { ctx.moveTo(x, y); ctx.lineTo(x, y + h); }
          else {
            if (right && !cells[i + 1] && cells[i + columns + 1]) { ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); }
            if (left && !cells[i - 1] && cells[i + columns - 1]) { ctx.moveTo(x, y); ctx.lineTo(x - w, y + h); }
          }
        }
        ctx.lineWidth = w * (look.lens === "circuit" ? 0.16 : 0.095);
        ctx.strokeStyle = theme.dyes[color];
        ctx.stroke();
      }
    }
    for (let i = 0; i < cells.length; i++) {
      const strength = cells[i] ? 1 : trailStrength(trails[i], look.trails);
      if (!strength) continue;
      const x = Math.round(((i % columns) + 0.5) * w - size / 2);
      const y = Math.round((Math.floor(i / columns) + 0.5) * h - size / 2);
      const variant = (Math.imul(i, 0x9e3779b1) >>> 30) + (cells[i] ? 0 : 4);
      ctx.globalAlpha = cells[i] ? 1 : strength * 0.6;
      ctx.drawImage(this.atlas, variant * size, dye[i] * size, size, size, x, y, size, size);
    }
    ctx.globalAlpha = 1;
  }
}
