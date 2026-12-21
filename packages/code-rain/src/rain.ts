import { clamp, createRandom } from "@screenjoy/runtime";
import { glyph, inks, light, type Atlas } from "./glyphs.js";

const rippleTime = 2;

function mix(value: number) {
  let mixed = value | 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b);
  return (mixed ^ (mixed >>> 16)) >>> 0;
}

export class Stream {
  // Reuse the same state for the lighting and lettering passes.
  age = 0;
  code = 0;
  head = 0;
  tail = 0;
  strength = 0;
  ink = 0;
  glow = 0;
  mirror = 0;
  ripple = 0;

  constructor(
    readonly x: number, readonly surface: number, readonly pitch: number,
    readonly depth: number, readonly flight: number, readonly period: number,
    readonly phase: number, readonly seed: number,
  ) {}

  // Sample the whole passage from one clock, including the impact. A missed
  // frame or speed change cannot skip a splash or leave a stale ripple.
  sample(time: number, width: number, height: number) {
    const cycle = Math.floor((time + this.phase) / this.period);
    this.age = time + this.phase - cycle * this.period;
    this.code = mix(this.seed + cycle);
    const tailTime = Math.max(rippleTime, this.flight * 0.78) * (0.62 + (this.code & 255) / 672);
    const velocity = (this.surface + this.pitch) / this.flight;
    this.head = this.age * velocity - this.pitch;
    this.tail = tailTime * velocity;

    const swell = Math.sin(11 * this.x / width - time * 0.61 + this.depth * 4);
    this.strength = Math.min(1, (0.16 + this.depth ** 1.7 * 1.12) * (0.8 + 0.2 * swell));
    const gold = this.depth > 0.55 && (this.code >>> 8 & 15) === 0;
    this.ink = gold ? 7 : Math.floor(1 + this.depth * 3.5 + (this.code >>> 12 & 1) * 0.59);
    this.glow = this.strength * clamp(this.head / this.pitch + 1, 0, 1) *
      clamp(1 + (this.surface - this.head) / this.tail, 0, 1);
    this.mirror = this.depth > 0.35
      ? this.glow * clamp(1 - (this.surface - this.head) / (height * 0.4), 0, 1)
      : 0;
    const impact = this.age - this.flight;
    this.ripple = impact >= 0 && impact < rippleTime && this.depth > 0.25
      ? this.strength * (1 - impact / rippleTime) ** 1.6
      : 0;
  }
}

// The three curtains have different vanishing heights. Keep foreground type
// on separate tracks, with smaller, fainter letters falling through the gaps.
export function makeStreams(width: number, height: number, density: number, seed: number) {
  const random = createRandom(seed);
  const unit = clamp(Math.min(height / 23, width / 22), 12, 24);
  const streams: Stream[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const spacing = unit * (layer === 0 ? 0.48 : 1.13);
    // Keep the faintest layer legible when the nearer tracks pack together.
    const packing = layer === 0 ? Math.min(density, 1) : density;
    const count = Math.max(3, Math.round(width * packing / spacing));
    for (let i = 0; i < count; i++) {
      const depth = (layer + random()) / 3;
      const offset = layer === 0 ? random() : layer === 1 ? 0.75 : 0.25;
      const x = width * (i + offset) / count;
      const surface = height * (0.726 + depth * depth * 0.208);
      const pitch = Math.max(6, unit * (0.24 + depth * 0.84) / Math.max(1, packing ** 0.85));
      const flight = (6.7 - 3.8 * depth) * (0.74 + random() * 0.5);
      const period = flight + Math.max(rippleTime, flight * 0.78) + random() * 0.32;
      const phase = random() * period;
      streams.push(new Stream(x, surface, pitch, depth, flight, period, phase, random() * 0xffffffff >>> 0));
    }
  }
  return streams.sort((a, b) => a.depth - b.depth);
}

function mist(
  ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, stream: Stream, time: number,
) {
  const { phase, pitch, x, surface } = stream;
  const ink = 1 + (stream.seed & 1);
  const strand = (stream.seed >>> 8 & 255) / 255;
  const drop = (time * (0.17 + strand * 0.24) + phase) % 1;
  const streak = pitch * (3 + 24 * strand);
  const top = drop * (surface + streak) - streak;
  light(ctx, sheet, ink, x, top, 1.25, streak, 0.24 * (1 - drop));
  for (let i = 0; i < 4; i++) {
    const mote = mix(stream.seed + i);
    const t = (time * (0.026 + (mote & 63) / 1000) + (mote >>> 8 & 255) / 255) % 1;
    const px = x + Math.sin(time * 0.5 + i + phase) * pitch * 2;
    const py = surface * (1 - t);
    const size = 0.44 + (mote >>> 16 & 255) / 254;
    const gain = Math.sin(t * Math.PI) * (0.4 + Math.cos(mote + time * 2) * 0.34);
    ctx.globalAlpha = gain;
    ctx.fillStyle = inks[ink + 1];
    ctx.fillRect(px, py, size, size);
    if (size > 1.15) light(ctx, sheet, ink, px, py, 7, 7, gain * 0.72);
  }
}

function splash(
  ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, stream: Stream, age: number,
) {
  const { x, surface, pitch, depth, strength, ink, code, ripple } = stream;
  const progress = age / rippleTime;
  const radius = pitch * (0.1 + 4.5 * Math.sqrt(progress));
  const roll = radius * (0.05 + depth * 0.11);

  ctx.lineWidth = Math.max(0.55, pitch * 0.06);
  ctx.strokeStyle = inks[ink];
  ctx.globalAlpha = ripple;
  ctx.beginPath();
  ctx.ellipse(x, surface, radius, roll, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = ripple * 0.56;
  ctx.beginPath();
  ctx.ellipse(x, surface, radius * 0.76, roll * 0.76, 0, 0.35, 2.75);
  ctx.stroke();

  if (age > 0.7) return;
  light(ctx, sheet, 8, x, surface, pitch * 3.6, pitch * 0.24, ripple * (1 - age / 0.7));
  for (let i = 0; i < 15; i++) {
    const hash = mix(code + i);
    const t = age / (0.24 + (hash & 255) * 0.0018);
    if (t > 1) continue;
    const dx = ((hash >>> 8 & 255) / 127.5 - 1) * pitch * 2.4;
    const dy = 6 * pitch * (1 - t) * t * (0.5 + (hash >>> 16 & 255) / 255);
    const size = Math.max(0.65, pitch * 0.09);
    ctx.fillStyle = inks[i % 3 === 0 ? 8 : ink];
    ctx.globalAlpha = (1 - t * t) * strength;
    ctx.fillRect(x + dx * t, surface - dy, size, size);
  }
}

function illuminate(
  haze: CanvasRenderingContext2D, sheet: HTMLCanvasElement, stream: Stream, height: number,
) {
  const { x, surface, pitch, head, tail, glow, ink, mirror, ripple } = stream;
  if (ripple > 0.01) {
    light(haze, sheet, ink, x, surface, pitch * 8, pitch * 0.8, ripple * 0.7);
    light(haze, sheet, ink, x, surface, pitch * 2, pitch * 5, ripple * 0.38);
  }
  if (glow < 0.04) return;
  const tip = Math.min(head, surface);
  const span = tail + tip - head;
  light(haze, sheet, ink, x, tip - span * 0.35, pitch * 3.8, span * 1.34, glow * 0.19);
  light(haze, sheet, ink, x, tip, pitch * 2.2, pitch * 3.8, glow * 0.57);
  if (mirror > 0.02) {
    light(haze, sheet, ink, x, surface, pitch * 1.42, height * 0.44, mirror * 0.37);
  }
}

function drawStream(
  ctx: CanvasRenderingContext2D, atlas: Atlas, stream: Stream,
  time: number, height: number, scale: number, echoes: Stream[],
) {
  const { sheet } = atlas;
  const { x, surface, depth, pitch, flight, age, code: seed, head, tail, glow, ink, strength } = stream;
  if (depth < 0.35) mist(ctx, sheet, stream, time);
  if (stream.ripple > 0) splash(ctx, sheet, stream, age - flight);
  if (glow === 0) return;
  const trailInk = ink === 7 ? 6 : Math.max(0, ink - 2);
  const tip = Math.min(head, surface);
  light(ctx, sheet, ink, x, tip, pitch * 0.14, pitch * 6.5, glow * 0.56);
  if ((seed & 3) === 0) {
    light(ctx, sheet, ink, x, tip, pitch * 4.3, pitch * 0.11, glow * 0.6);
  }
  if (stream.mirror > 0.02) {
    light(ctx, sheet, ink, x, surface, pitch * 4, pitch * 0.15, stream.mirror * 0.7);
  }

  // A travelling pulse writes the column. Letters drift more slowly, so the
  // eye can follow one as the next forms. Hash by row to keep the ink stable.
  const scroll = surface - pitch * 0.42 + (head - surface) * 0.18;
  const pixels = pitch * scale;
  const letters = pixels < 12 ? atlas.small : pixels < 24 ? atlas.medium : sheet;
  const last = Math.floor((tip - scroll + pitch * 0.5) / pitch);
  const first = Math.ceil((Math.max(-pitch, head - tail) - scroll) / pitch);
  for (let row = first; row <= last; row++) {
    const y = row * pitch + scroll;
    const behind = (head - y) / pitch;
    const hash = mix(seed ^ Math.imul(row, 0x9e3779b1));
    const opacity = (hash & 15) < 2 ? clamp(2.6 - behind, 0, 1) : 1;
    if (!opacity) continue;
    const life = clamp(1 - (head - y) / tail, 0, 1);
    const brightness = strength * life ** 1.18 * (0.79 + (hash & 255) / 480);
    const focus = clamp(1.55 - behind, 0, 1);
    const power = opacity * Math.min(1, brightness * (1 + focus * 0.64)) *
      clamp(behind * 1.3 + 0.65, 0, 1) * clamp((surface - y) / pitch + 0.5, 0, 1);
    if (power < 0.045) continue;
    const shift = Math.floor(age * (0.3 + (hash & 15) * 0.06) + (hash >>> 16) / 65536);
    const code = mix(hash + shift);
    const color = life < 0.45 ? trailInk : life < 0.72 ? ink - 1 : ink;
    const reflect = depth > 0.46 && y > surface - (height - surface) * 1.5;
    glyph(ctx, letters, code, color, x, y, pitch * 0.94, power, reflect ? surface : 0, time);
    if (focus > 0) glyph(ctx, letters, code, 8, x, y, pitch * 0.94, power * focus);

    // A golden impact sends a crest of light back up through other columns.
    for (const echo of echoes) {
      const progress = (echo.age - echo.flight) / rippleTime;
      const distance = Math.sqrt((x - echo.x) ** 2 + (y - echo.surface) ** 2);
      const crest = 1 - Math.abs(distance / height - progress * 0.72) / 0.07;
      if (crest > 0) {
        const gleam = crest * (1 - progress) * Math.min(power * 2, strength);
        glyph(ctx, letters, code, 7, x, y, pitch * 0.94, gleam);
      }
    }
  }
}

export function drawRain(
  ctx: CanvasRenderingContext2D, haze: CanvasRenderingContext2D, atlas: Atlas,
  streams: Stream[], time: number, width: number, height: number,
) {
  const { sheet } = atlas;
  haze.globalCompositeOperation = "source-over";
  haze.globalAlpha = 1;
  haze.fillStyle = "#01030d";
  haze.fillRect(0, 0, width, height);
  haze.globalCompositeOperation = "lighter";
  const tide = Math.sin(time * 0.15);
  light(haze, sheet, 0, width * (0.74 - tide * 0.3), height * 0.38, width * 1.5, height * 1.6, 0.12);
  light(haze, sheet, 1, width * 0.5, height * 0.74, width * 2.4, height * 0.86, 0.16);
  light(haze, sheet, 2, width * (0.4 + tide * 0.26), height * 0.74, width * 1.8, height * 0.18, 0.17);

  const echoes: Stream[] = [];
  for (const stream of streams) {
    stream.sample(time, width, height);
    illuminate(haze, sheet, stream, height);
    if (stream.ink === 7 && stream.ripple > 0) echoes.push(stream);
  }

  ctx.save();
  ctx.drawImage(haze.canvas, 0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";
  const scale = ctx.canvas.width / width;
  for (const stream of streams) drawStream(ctx, atlas, stream, time, height, scale, echoes);
  ctx.restore();
}
