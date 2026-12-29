import { clamp, createRandom, seedFrom } from "@screenjoy/runtime";
import type { Expedition } from "./expedition.js";
import { ease, stop, type Circuit } from "./journey.js";
import { tau } from "./paint.js";

const span = 40, gap = 7;
const cyan = "#22fff8", orange = "#ff9612";
type Point = { x: number; y: number };
type World = Point & { z: number };

// Each stretch starts at the spark, crosses a straight gap, then banks into
// the next stop. Both ends are level and tangent to the forward axis.
function stretch(seed: string, index: number, origin: number) {
  const random = createRandom(seedFrom(`pulse:${seed}:${index}`));
  const leg = ((index % 10) + 10) % 10;
  const bend = (random() < 0.5 ? -1 : 1) * (5 + random() * 4);
  const lift = (random() - 0.5) * 7;
  return (z: number, side = 0) => {
    const t = clamp((z - origin - gap) / (span - gap), 0, 1);
    const wave = Math.sin(t * Math.PI) ** 2;
    const swing = leg % 3 === 1 ? Math.sin(t * tau) : 1;
    const roll = leg === 7 || leg === 8 ? tau * ease(t) : 0;
    const bank = wave * (bend * 0.085 * Math.cos(t * tau)) + roll;
    return {
      x: bend * wave * swing + side * Math.cos(bank),
      y: lift * wave + (leg % 3 === 2 ? 3 * wave * Math.sin(t * tau) : 0) + side * Math.sin(bank),
      z, bank,
    };
  };
}

function camera(spark: World, yaw: number, roll: number, pose: number, wide: boolean, w: number, h: number) {
  // Orbit to a three-quarter view beside the question. On phones the
  // crossing occupies the top of the screen, above the bottom sheet.
  const x = w * (0.5 - pose * (wide ? 0.335 : 0.25));
  const y = h * (0.74 - pose * (wide ? 0.025 : 0.46));
  const lens = Math.min(w * 0.76, h * 1.08);
  const focal = lens + pose * (Math.min(w * (wide ? 0.59 : 0.81), h * (wide ? 1.15 : 0.52)) - lens);
  const pitch = 0.34 + pose * 0.33;
  const sin = Math.sin(yaw), cos = Math.cos(yaw), up = Math.sin(pitch), forward = Math.cos(pitch);
  const tilt = Math.sin(roll), level = Math.cos(roll);
  return (p: World) => {
    const dx = p.x - spark.x, dy = p.y - spark.y, dz = p.z - spark.z;
    const across = dx * cos + dz * sin, along = dz * cos - dx * sin;
    const down = -along * up - dy * forward;
    const depth = 6.5 + pose + along * forward - dy * up;
    const scale = focal / Math.max(0.1, depth);
    return {
      x: x + scale * (across * level - down * tilt),
      y: y + scale * (down * level + across * tilt), depth, scale,
    };
  };
}

type Project = ReturnType<typeof camera>;

function towers(c: CanvasRenderingContext2D, project: Project, position: number, index: number) {
  // Sample the same continuous viaduct on both sides of each checkpoint.
  // Only the near six spans are visible, fading away into the black.
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 6; i++) {
      const bay = Math.floor(position / 8) + i;
      const z = bay * 8;
      const phase = ((index % 20) * 5 + bay) * tau / 10;
      const x = side * (16 + 3 * Math.sin(phase));
      const y = 2.6 * Math.cos(phase + side);
      const p = project({ x, y, z });
      if (p.depth < 2) continue;
      c.globalAlpha = ease((z - position + 16) / 8) * ease((48 - z + position) / 18);
      const path = new Path2D();
      for (const offset of [0, 0.45]) {
        for (let j = 0; j <= 8; j++) {
          const a = phase + j * tau / 80;
          const q = project({
            x: side * (16 + 3 * Math.sin(a)), y: 2.6 * Math.cos(a + side) - offset, z: z + j,
          });
          if (j) path.lineTo(q.x, q.y);
          else path.moveTo(q.x, q.y);
        }
      }
      const base = project({ x, y: -80, z });
      path.moveTo(p.x, p.y);
      path.lineTo(base.x, base.y);
      if (bay % 5 === 2) {
        for (const dx of [-2, 0, 2]) {
          for (const d of [-0.7, 0.7]) {
            const a = project({ x: x + dx + d, y, z });
            const b = project({ x: x + dx, y: y + 10 - Math.abs(dx) * 2, z });
            path.moveTo(a.x, a.y);
            path.lineTo(b.x, b.y);
          }
        }
      }
      c.strokeStyle = "#09737b";
      c.lineWidth = 0.9;
      c.stroke(path);
    }
  }
  c.globalAlpha = 1;
}

function glow(c: CanvasRenderingContext2D, path: Path2D, color: string, weight: number) {
  c.strokeStyle = color;
  c.shadowColor = color;
  c.shadowBlur = 5 * weight;
  c.lineWidth = weight;
  c.stroke(path);
  c.shadowBlur = 0;
}

function beacon(c: CanvasRenderingContext2D, project: Project, z: number, time: number, unit: number) {
  const center = project({ x: 0, y: 0, z });
  if (center.depth < 2) return;
  const size = center.scale * 2.05;
  c.save();
  c.globalAlpha = ease((center.depth - 2) / 4) * (1 - ease((center.depth - 26) / 12));
  c.translate(center.x, center.y);
  for (const echo of [1, 0]) {
    const offset = echo * (0.16 + 0.025 * Math.sin(time * 2)) * size;
    const diamond = new Path2D();
    diamond.moveTo(offset, -size);
    diamond.lineTo(offset + size * 0.57, 0);
    diamond.lineTo(offset, size);
    diamond.lineTo(offset - size * 0.57, 0);
    diamond.closePath();
    if (echo) {
      c.lineWidth = unit;
      c.strokeStyle = "#ae5506";
      c.stroke(diamond);
    } else {
      glow(c, diamond, orange, Math.max(unit, size * 0.058));
      c.strokeStyle = "#ffce58";
      c.lineWidth = unit;
      c.stroke(diamond);
    }
  }
  c.restore();
}

function light(c: CanvasRenderingContext2D, p: Point, radius: number) {
  const halo = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 5);
  halo.addColorStop(0, "#ffffff");
  halo.addColorStop(0.18, "#dfffff");
  halo.addColorStop(0.24, "#55fffa88");
  halo.addColorStop(0.52, "#00fff733");
  halo.addColorStop(1, "#00fff700");
  c.fillStyle = halo;
  c.fillRect(p.x - radius * 5, p.y - radius * 5, radius * 10, radius * 10);
}

// Progress 1 on this route and 0 on the next share exactly the same
// coordinates, including the track behind the player and the horizon.
export function drawCircuit(c: CanvasRenderingContext2D, game: Expedition, route: Circuit, wide: boolean) {
  const { seed, index, time, door: open } = game;
  const progress = (game.travel + stop) / route.length;
  const { width: w, height: h } = c.canvas;
  const unit = clamp(Math.min(w, h) / 510, 0.72, 1.5);
  const position = progress * span;
  const track = stretch(seed, index - 1, 0);
  const spark = track(position);
  const pose = 1 - ease(Math.min(progress, Math.abs(1 - progress)) / 0.26);
  const slope = track(position + 0.5).x - track(position - 0.5).x;
  const yaw = 0.72 * pose - Math.atan(slope) * 0.65 * (1 - pose);
  const project = camera(spark, yaw, Math.sin(spark.bank) * 0.52 * (1 - pose), pose, wide, w, h);
  c.save();
  c.fillStyle = "#000304";
  c.fillRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  towers(c, project, position, index - 1);
  const edges = new Path2D(), rungs = new Path2D();
  for (let leg = -1; leg <= 1; leg++) {
    const origin = leg * span;
    const road = leg === 0 ? track : stretch(seed, index - 1 + leg, origin);
    function strip(from: number, to: number) {
      if (to <= from) return;
      const count = Math.ceil((to - from) * 2);
      for (const side of [-1, 1]) {
        let drawing = false;
        for (let i = 0; i <= count; i++) {
          const z = origin + Math.min(to, from + i / 2);
          const p = project(road(z, side));
          if (p.depth < 0.5 || z - position > span) { drawing = false; continue; }
          if (drawing) edges.lineTo(p.x, p.y);
          else edges.moveTo(p.x, p.y);
          drawing = true;
          if (side < 0 && (i % 2 === 0 || i === count)) {
            const other = project(road(z, 1));
            rungs.moveTo(p.x, p.y);
            rungs.lineTo(other.x, other.y);
          }
        }
      }
    }
    const bridge = leg < 0 ? 1 : leg === 0 ? open : 0;
    strip(0, gap * bridge);
    strip(gap, span);
    if (bridge > 0 && bridge < 1) {
      for (const side of [-1, 1]) light(c, project(road(origin + gap * bridge, side)), 4 * unit);
    }
  }
  c.strokeStyle = "#1ce6e6ab";
  c.lineWidth = unit;
  c.stroke(rungs);
  glow(c, edges, cyan, 1.7 * unit);
  beacon(c, project, gap, time, unit);
  if (position >= gap) beacon(c, project, span + gap, time, unit);
  // The wake traces the actual banked centreline and retracts at rest.
  const wake = new Path2D();
  const length = (1 - pose) * 3.5;
  for (let i = 0; i <= 20; i++) {
    const p = project(track(position - length * i / 20));
    if (i) wake.lineTo(p.x, p.y);
    else wake.moveTo(p.x, p.y);
  }
  glow(c, wake, "#caffff", 2.5 * unit);
  light(c, project(spark), (7 + Math.sin(time * 3)) * unit);
  c.restore();
  // Other renderers can frame the signal through an open door.
  return project({ x: 0, y: 0, z: gap });
}
