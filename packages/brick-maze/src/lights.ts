import { createRandom } from "@screenjoy/runtime";
import type { Frame, View } from "./renderer.js";

// The unused alpha channel of the scratch image stores view-space depth
// in sixteenths of a cell, leaving the output ImageData completely opaque.
export const DEPTH_SCALE = 16;

function light(
  view: View, frame: Frame, x: number, y: number, distance: number,
  radius: number, intensity: number, lantern: boolean,
) {
  const { width, height } = view;
  const { colors } = frame;
  const depth = distance * DEPTH_SCALE;
  const glow = radius * (lantern ? 4 : 6);
  const left = Math.max(0, Math.floor(x - glow));
  const right = Math.min(width, Math.ceil(x + glow));
  const top = Math.max(0, Math.floor(y - glow));
  const bottom = Math.min(height, Math.ceil(y + glow));
  for (let row = top; row < bottom; row++) {
    const dy = (row + 0.5 - y) / radius;
    for (let col = left; col < right; col++) {
      const p = (row * width + col) * 4;
      if (depth > colors[p + 3]) continue;
      const dx = (col + 0.5 - x) / radius;
      const r2 = dx * dx + dy * dy;
      const halo = intensity * Math.max(0, 1 / (1 + r2) - (lantern ? 1 / 17 : 1 / 37));
      if (lantern && Math.abs(dx) < 0.85 - dy * 0.12 && Math.abs(dy) < 1.28) {
        const flame = dy > 0.36 && dy < 0.98;
        const edge = Math.abs(dy) > 1.03;
        // Let the sun wash through the paper as lanterns cross its disc.
        const alpha = intensity * Math.min(1, (255 - colors[p + 1]) / 85);
        colors[p] = colors[p] * (1 - alpha) + alpha * (edge ? 161 : 255);
        colors[p + 1] = colors[p + 1] * (1 - alpha) + alpha * (edge ? 38 : flame ? 247 : 123 + 48 * dy);
        colors[p + 2] = colors[p + 2] * (1 - alpha) + alpha * (flame ? 125 : 42);
      } else {
        colors[p] += halo * 255;
        colors[p + 1] += halo * 132;
        colors[p + 2] += halo * 41;
        if (!lantern && r2 < 1.1) {
          colors[p + 1] += intensity * 128;
          colors[p + 2] += intensity * 119;
        }
      }
    }
  }
}

// Repeating volumes keep the amount of work independent of maze size.
// Lanterns rise over the roofline. Tiny fireflies hover at walking height.
function constellation(span: number, count: number) {
  const random = createRandom(2026 + span);
  return Array.from({ length: count }, () => ({
    x: random() * span, y: random() * span, phase: random(), size: random(),
  }));
}
const flotilla = constellation(24, 163);
const fireflies = constellation(6, 110);

function wrap(n: number, span: number) {
  return n - span * Math.round(n / span);
}

export function illuminate(view: View, frame: Frame, time: number, eye: number) {
  const { width, horizon, focal, x, y, dx, dy } = view;
  for (const group of [flotilla, fireflies]) {
    const lantern = group === flotilla;
    const span = lantern ? 24 : 6;
    for (const point of group) {
      const phase = point.phase * 2 * Math.PI + time * 0.66;
      const a = wrap(point.x - x + 0.13 * Math.sin(phase), span);
      const b = wrap(point.y - y + 0.15 * Math.cos(phase), span);
      const distance = a * dx + b * dy;
      if (distance < 0.22) continue;
      const scale = focal / distance;
      const screenX = width * 0.5 + scale * (b * dx - a * dy);
      if (screenX < -32 || screenX > width + 32) continue;
      const fade = Math.min(1, (span * 0.5 - Math.hypot(a, b)) * 2, (distance - 0.22) * 4);
      if (fade <= 0) continue;
      const age = (point.phase + time * (0.012 + point.size * 0.01)) % 1;
      const altitude = lantern ? 1.38 + age * 3.2 : 0.18 + point.size * 0.49 + Math.sin(phase * 2) * 0.1;
      const intensity = fade * (lantern ? Math.min(1, age * 9, (1 - age) * 8) : 0.6 + 0.4 * Math.cos(phase * 3));
      const radius = lantern ? (0.05 + point.size * 0.052) * scale : Math.min(1.6, 0.58 + scale * 0.002);
      light(view, frame, screenX, horizon + (eye - altitude) * scale, distance, radius, intensity, lantern);
      if (lantern) {
        light(view, frame, screenX, horizon + (eye + altitude) * scale, distance, radius, intensity, true);
      }
    }
  }
}
