import { clamp } from "@screenjoy/runtime";
import type { Expedition } from "./expedition.js";
import { ease, stop, type Strip } from "./journey.js";
import { poses, rider, type Pose } from "./courier.js";
import { burst, flecks, ink, paper, screen, shape, sound, yellow, type Ink } from "./newsprint.js";
import { city, loosePaper, roof, stamp } from "./rooftops.js";

const files = {
  glance: new URL("../assets/comic-glance.webp", import.meta.url).href,
  courier: new URL("../assets/comic-courier.webp", import.meta.url).href,
  sprint: new URL("../assets/comic-sprint.webp", import.meta.url).href,
  plunge: new URL("../assets/comic-plunge.webp", import.meta.url).href,
  visor: new URL("../assets/comic-visor.webp", import.meta.url).href,
  skyline: new URL("../assets/comic-skyline.webp", import.meta.url).href,
  landmarks: new URL("../assets/comic-landmarks.webp", import.meta.url).href,
  descent: new URL("../assets/comic-descent.webp", import.meta.url).href,
};

// Each shot is laid out in a 1000-unit-high frame, with extra space below
// the ink on portrait screens. Angles are relative to the wheelbase.
type Shot = { pose: Pose; scale: number; start: number; end: number; ramp: number; bank: number; lift: number; slash: number };
const shots: Shot[] = [
  { pose: "glance",   scale: 1,    start: 755, end: 788, ramp: -0.075, bank: -0.16, lift: 284, slash: -0.27 },
  { pose: "sprint",  scale: 1.02, start: 826, end: 694, ramp: 0.04,   bank: -0.03, lift: 145, slash: 0.12 },
  { pose: "courier", scale: 0.76, start: 722, end: 850, ramp: -0.22,  bank: 0.1,   lift: 376, slash: -0.43 },
  { pose: "glance",   scale: 0.83, start: 761, end: 835, ramp: 0.19,   bank: -0.19, lift: 215, slash: 0.42 },
  { pose: "plunge",  scale: 0.76, start: 805, end: 838, ramp: 0.21,   bank: 0.29,  lift: 246, slash: -0.08 },
  { pose: "glance",   scale: 0.8,  start: 728, end: 671, ramp: -0.14,  bank: 0,     lift: 372, slash: 0.28 },
  { pose: "sprint",  scale: 0.91, start: 685, end: 817, ramp: -0.19,  bank: -0.21, lift: 167, slash: -0.58 },
  { pose: "plunge",  scale: 0.68, start: 642, end: 913, ramp: 0.43,   bank: 0.1,   lift: 64,  slash: 0.53 },
  { pose: "sprint",  scale: 1.05, start: 732, end: 797, ramp: -0.11,  bank: -0.12, lift: 173, slash: -0.62 },
  { pose: "courier", scale: 1.08, start: 782, end: 768, ramp: -0.19,  bank: -0.06, lift: 413, slash: -0.22 },
];

const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function seam(c: Ink, x: number, y: number, skew: number, gap: number, h: number, broken: number) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, skew, 1, 0, 0);
  if (!broken) {
    c.fillStyle = paper;
    c.fillRect(0, -h - 500, gap, h * 2 + 1000);
  }
  const reach = broken * 334;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    shape(c, [0, reach, 0, h + 400, gap, h + 400, gap, reach * 0.66,
      gap * 0.44, reach * 0.9, gap * 0.57, reach * 0.56], paper, broken ? 7 : 0);
    if (!broken) {
      c.fillStyle = ink;
      for (const u of [-4, gap - 4]) c.fillRect(u, 0, 8, h + 400);
    }
    for (let i = 0; i < 16; i++) {
      const v = flecks[i].c * h + reach;
      shape(c, [0, v, -6, v - 3, 0, v + 117], ink);
    }
    c.restore();
  }
  c.restore();
}

// The player can study the entire arc before committing to the jump.
function routeInk(c: Ink, x: number, y: number, endX: number, endY: number, height: number, open: number) {
  c.save();
  const arch = (u: number) => mix(y, endY, u) - 4 * height * u * (1 - u);
  for (let i = 0; i < 2; i++) {
    c.beginPath();
    c.moveTo(x, y);
    for (let j = 1; j <= 36; j++) {
      const u = open * j / 36;
      c.lineTo(mix(x, endX, u), arch(u));
    }
    c.strokeStyle = i ? yellow : ink;
    c.lineWidth = i ? 12 : 23;
    c.stroke();
  }
  c.translate(mix(x, endX, open), arch(open));
  c.rotate(Math.atan2(endY - y + 4 * height * (2 * open - 1), endX - x));
  shape(c, [15, 0, -52, -33, -36, 0, -52, 33], yellow, 7);
  c.restore();
}

function shards(c: Ink, x: number, y: number, p: number, radius: number) {
  if (p <= 0 || p >= 1) return;
  c.save();
  c.globalAlpha = 1 - ease((p - 0.56) / 0.44);
  for (let i = 0; i < 62; i++) {
    const f = flecks[i];
    const a = f.a * 4.3 - 2.23, d = radius * (0.29 + f.b) * p;
    c.save();
    c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + p * p * radius * 0.44);
    c.rotate(f.d + f.c * p * 10);
    shape(c, [-6, 0, f.c * 69, -8, 0, f.d * 23], f.b < 0.64 ? ink : paper, 2);
    c.restore();
  }
  c.restore();
}

function streaks(c: Ink, x: number, y: number, size: number, distance: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  for (let i = 0; i < 49; i++) {
    const { a, b, c: len } = flecks[i];
    const phase = b + distance * 0.93;
    const u = (phase - Math.floor(phase)) * -0.65 - 0.12;
    const v = -0.011 - a * a * 0.4;
    shape(c, [u, v, u - len * 0.52, v + a * 0.024, u - 0.135, v - len * 0.016],
      i % 5 ? paper : ink);
  }
  c.restore();
}

export class Comic {
  private art = new Map<keyof typeof files, HTMLImageElement>();
  private dots = screen(false);
  private grain = screen(true);

  constructor(private redraw: () => void) {}

  // Hide the initial network round trip under the incoming cloud bank.
  prepare() {
    this.get(shots[0].pose);
    this.get("skyline");
    this.get("visor");
  }

  private get(name: keyof typeof files) {
    let image = this.art.get(name);
    if (!image) {
      image = new Image();
      this.art.set(name, image);
      image.onload = this.redraw;
      image.src = files[name];
    }
    return image.complete && image.naturalWidth ? image : undefined;
  }

  // Crop around the rider's near eye. Panel masks can cut through other
  // frames but always sit behind the scarf and the bike.
  private inset(c: Ink, path: number[], x: number, y: number, size: number, panel = -1) {
    // Match cuts between adjacent shots of the eye, throttle, helmet and
    // front wheel. Zoom from the original print, never a canvas snapshot.
    const detail = [1, 2, 4, 5, 6, 8].includes(panel);
    const eye = this.get(detail ? shots[panel].pose : "visor");
    if (!eye) return;
    c.save();
    shape(c, path, ink, 29);
    c.strokeStyle = paper;
    c.lineWidth = 18;
    c.stroke();
    c.clip();
    if (detail) {
      const pose = shots[panel].pose;
      const { width, front } = poses[pose];
      const [u, v, zoom] = panel === 2 ? [920, 315, 1.59] : panel === 4 ? [1030, 220, 1.35]
        : panel === 5 ? [747, 147, 1.71] : panel === 8 ? [1350, 296, 1.88] : [front[0], front[1], 1.62];
      const scale = size * zoom / width;
      c.fillStyle = yellow;
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.fillStyle = this.dots;
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.drawImage(eye, x - u * scale, y - v * scale, width * scale, (pose === "sprint" ? 887 : 1024) * scale);
    } else c.drawImage(eye, x - size * 0.48, y - size * 0.22, size, size * 0.4);
    c.strokeStyle = ink;
    c.lineWidth = 11;
    c.stroke();
    c.restore();
  }

  private cuts(c: Ink, panel: number, w: number, h: number, scroll: number, eye: number) {
    const dx = scroll * 0.23;
    switch (panel) {
      case 0:
        this.inset(c, [-w,-h, w * 0.17 + dx,-180, w * 0.09 + dx,448, -w,932], 0.059 * w + dx, 183, 1310 + eye);
        break;
      case 1:
        this.inset(c, [-w,-h, w * 1.15,-800, w * 0.69,182, -w,589], w * 0.18 + dx, 131, Math.max(1210, w * 0.96) + eye);
        seam(c, w * 0.79 + dx, 0, -0.39, 30, h, 0);
        break;
      case 3:
        this.inset(c, [-30,768, w * 0.29,914, w * 0.38,h + 40, -30,h + 40], w * 0.12, 932, 1220 + eye);
        break;
      case 7:
        this.inset(c, [-20, h + 20, -20,313, w * 0.26,743, w * 0.33,h + 20], w * 0.065, 719, 2070 + eye);
        break;
      case 8:
        this.inset(c, [-w,-h, w * 1.1,-900, w * 0.09,373, -w,1022], w * 0.079 + dx, 172, 1410 + eye);
        this.inset(c, [w * 0.29,-700,w * 1.5,-700,w * 1.5,1195], w * 0.86, 121, 1430 + eye);
        break;
    }
  }

  private page(c: Ink, panel: number, approach: number, open: number, cross: number, time: number, wide: boolean) {
    const { width, height } = c.canvas;
    const shot = shots[panel];
    const { pose, ramp, bank, lift, slash, start } = shot;
    const hero = this.get(pose);
    const art = { dots: this.dots, skyline: panel !== 7 ? this.get("skyline") : undefined,
      landmarks: panel >= 2 && panel <= 6 || panel === 9 ? this.get("landmarks") : undefined,
      descent: panel === 7 ? this.get("descent") : undefined };
    const move = ease(approach), brake = 1 - move;
    const fly = clamp((cross - 0.055) / 0.49, 0, 1);
    const roll = clamp((cross - 0.545) / 0.3, 0, 1);
    const track = ease((cross - 0.055) / 0.72);
    const hit = Math.sin(roll * 11) * Math.exp(-roll * 5);
    const arc = 4 * fly * (1 - fly);
    const endFrame = panel === 9;
    const solved = open > 0;
    const held = move * (1 - ease(cross * 3.4));
    // The whole sheet stays live behind the card. Reclaim the bottom of a
    // vertical screen as the rider clears the lip.
    const cap = width / height < 0.68 ? 0.5 : 0.385;
    const scale = height * (wide ? 1 : mix(1, cap, held)) / 1000;
    const w = width / scale, h = height / scale;
    c.save();
    c.scale(scale, scale);
    const size = Math.min(1050, w * (wide ? 0.5 : mix(0.98, 0.67, held))) * shot.scale;
    const startX = (wide ? 0.447 : 0.64) * w;
    const entry = brake * w * 0.7;
    const close = brake * w * (wide ? 0.17 : 0.06);
    const span = w * (panel === 7 ? 0.125 : wide ? 0.245 : 0.2);
    const endX = startX + span;
    const jump = span + size * 0.59;
    const run = roll * size * 0.53;
    const slide = track * (startX + jump - w * 0.43) + run * 0.68;
    const scroll = entry - slide;
    const zoom = 1 - (endFrame ? 0.025 : 0.13) * arc + brake * 0.115;
    const lead = startX + entry;
    const x = startX + fly * jump + run - slide + close;
    const lean = open * (1 - fly) * 0.088;
    const y = mix(start, shot.end, fly) - lift * arc + run * Math.tan(bank) - lean * size * 0.52;
    const pitch = (0.35 * (2 * fly - 1) + (panel === 7 ? 0.52 : panel === 2 ? -0.21 : -0.09)) * arc;
    const rotation = mix(ramp, bank, fly) - poses[pose].slope + pitch - 0.13 * hit;
    const distance = (close - entry + fly * jump + run) / size;
    const edge = lead - slide + size * 0.036;
    const target = endX + scroll;
    const ground = Math.min(size * 0.128, 157);
    const gx = edge + size * (pose === "sprint" ? 0.064 : 0.092);
    const lipY = start + (entry - close + size * 0.036) * Math.tan(ramp);
    const gy = lipY - ground;
    const pull = arc * (lift * (endFrame ? 0.79 : 0.42) + 13)
      + brake * (panel === 7 ? 56 : 12) - track * (shot.end - 747);
    const rollAngle = [0, -0.04, 0.1, -0.16, 0.17, -0.17, 0.086, 0.32, 0, -0.07][panel];
    c.translate(w / 2, 500 + pull + hit * 21);
    c.rotate(arc * rollAngle);
    c.scale(zoom, zoom);
    c.translate(-w / 2, -500);
    city(c, art, panel, w, h, scroll, time, x, y, size, open);
    this.cuts(c, panel, w, h, scroll, 12 * Math.sin(time * 1.47));
    if (panel === 8) seam(c, gx, gy, 0.72, 33, h, open);
    if (panel === 3) seam(c, gx + w * 0.23, gy, -0.21, 22, h, open);
    if (panel === 0 && approach > 0.2) {
      stamp(c, this.get("landmarks"), 0, target + 0.295 * w, shot.end - bank * size * 0.59 + Math.tan(bank) * w * 0.295 + 58, 312);
    }
    roof(c, this.dots, panel, edge, lipY, ramp, w * 2, h, false);
    roof(c, this.dots, panel, target, shot.end - bank * size * 0.59, bank, w * 2, h, true);
    seam(c, gx, gy, slash, Math.max(38, span * 0.18), h, open);
    if (solved && cross < 0.26) {
      c.save();
      c.globalAlpha = 1 - ease((cross - 0.05) / 0.21);
      routeInk(c, gx - 13, gy + 22, target + size * 0.022, shot.end - bank * size * 0.59 - 34, 39, ease(open * 1.26));
      c.restore();
    }
    if (cross < 0.065 || roll) {
      const offset = roll ? bank : ramp;
      c.save();
      c.translate(x, y);
      c.rotate(offset);
      shape(c, [-size * 0.75, -1, -size * 0.36, -29, size * 0.06, -5, -size * 0.15, 17], ink);
      c.restore();
    }
    streaks(c, x, y, size, distance, rotation - 0.08);
    loosePaper(c, x, y, size, time, distance + 3);
    if (solved && cross < 0.18) {
      const k = ease(open * 3) * (1 - ease(cross * 5.6));
      burst(c, gx, gy, k * 95, k * 170, paper, 13, 4);
      shards(c, gx, gy, open, 473);
    }
    if (roll) shards(c, x - 0.28 * size, y, roll * 1.45, 312);
    c.save();
    c.translate(x + lean * size * 0.25, y - hit * size * 0.024);
    c.rotate(rotation - lean);
    c.scale(size, size * (1 - hit * 0.079));
    rider(c, pose, hero, time, distance, pitch);
    c.restore();
    if (solved && cross < 0.23) {
      const k = ease(open * 2.6) * (1 - ease((cross - 0.06) / 0.17));
      sound(c, "KRAK!", startX - size * 0.28, Math.min(865, start + 116), Math.min(411, w * 0.295) * k, -0.16);
    }
    if (endFrame && roll > 0) sound(c, "FIN!", w * 0.78, 316, Math.min(566, w * 0.4) * ease(roll * 4), -0.23);
    c.restore();
  }

  draw(c: Ink, game: Expedition, strip: Strip, wide: boolean, destination: () => void) {
    const { width, height } = c.canvas;
    const { time, travel, crossing, route } = game;
    const departing = crossing === strip && travel < 0;
    const open = departing ? game.opening : 0;
    const jump = departing ? 1 + travel / stop : 0;
    const progress = departing ? 1 : clamp(travel / (strip.length - stop), 0, 1);
    if (departing) {
      this.get("visor");
      if (route.kind === "comic") {
        this.get(shots[route.panel].pose);
        if (route.panel === 7) this.get("descent");
      }
    }
    const turn = ease((jump - 0.7) / 0.3);
    if (turn) {
      if (route.kind === "comic") this.page(c, route.panel, 0, 0, 0, time, wide);
      else destination();
    }
    c.save();
    if (turn) {
      const border = width * (1.13 - turn * 1.79);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(border, 0);
      c.lineTo(border - width * 0.12, height);
      c.lineTo(0, height);
      c.clip();
    }
    this.page(c, strip.panel, progress, open, jump, time, wide);
    c.restore();
    if (turn) {
      const x = width * (1.13 - turn * 1.79);
      this.inset(c, [x, -32, x + width * 0.57,-32, x + width * 0.45,height + 32, x - width * 0.12,height + 32],
        x + 0.21 * width, height * 0.54, Math.max(height * 2.77, width * 0.94), strip.panel);
    }
    c.save();
    c.globalAlpha = 1 - turn;
    c.fillStyle = this.grain;
    c.fillRect(0, 0, width, height);
    c.strokeStyle = paper;
    c.lineWidth = Math.min(width, height) * 0.015;
    c.strokeRect(0, 0, width, height);
    c.restore();
  }
}
