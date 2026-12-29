import { createRandom } from "@screenjoy/runtime";
import { camera, districtAt, ease, lcars, portal, post, pulse, stop, type Archive, type Face, type Flame, type Picture } from "./journey.js";
import type { Expedition } from "./expedition.js";
import { drawCircuit } from "./circuit.js";
import { CloudPost } from "./cloud-post.js";
import { Comic } from "./comic.js";
import { Express } from "./express.js";
import { drawBridge, type Layout } from "./bridge.js";
import { paintFace, pavement } from "./library.js";
import { paintSky } from "./sky.js";
import { tau } from "./paint.js";

type View = ReturnType<typeof project>;
type Canvas = CanvasRenderingContext2D;

function project(route: Archive, travel: number, w: number, h: number, wide: boolean) {
  const cam = camera(route, travel);
  const cos = Math.cos(cam.angle), sin = Math.sin(cam.angle);
  const lens = Math.max(h * 0.54, Math.min(h * 1.03, w * 0.61));
  const target = wide ? Math.min(w * 0.385, h * 0.76) : Math.min(w * 0.715, h * 0.56);
  const ox = w * (0.5 - (wide ? 0.225 : 0) * cam.pose);
  const oy = h * (0.559 + (wide ? -0.018 : -0.305) * cam.pose);
  return { ...cam, ox, oy, focal: lens + (target - lens) * cam.pose, cos, sin, w, h };
}

function mipmaps(original: ImageData) {
  const levels = [original];
  for (let i = 1; i < 4; i++) {
    const { data, width, height } = levels[i - 1];
    const next = new ImageData(width >> 1, height >> 1);
    for (let y = 0; y < next.height; y++) {
      for (let x = 0; x < next.width; x++) {
        const k = 8 * (y * width + x);
        for (let j = 0; j < 4; j++) {
          const a = k + j, b = a + width * 4;
          next.data[4 * (y * next.width + x) + j] = (data[a] + data[a + 4] + data[b] + data[b + 4]) / 4;
        }
      }
    }
    levels.push(next);
  }
  return levels;
}

const colored: Picture[] = ["left", "right", "banner", "mosaic", "alcove"];
const random = createRandom(835);
const motes = Array.from({ length: 115 }, () => ({
  x: random(), y: random(), z: random(), phase: tau * random(),
}));

// Each vertical plane projects to a span of columns. Intersect the view ray
// with the plane at pixel centres, so transparent arches, turning leaves and
// their reflections share exactly the same visibility test.
export class Renderer {
  private image: ImageData;
  private depth: Float32Array;
  private artwork = new Map<string, ImageData[]>();
  private skyImage?: ImageData;
  private district = -1;
  private floors = new Map<number, ImageData[]>();
  private cacheKey = "";
  private cachedRoute?: Archive;
  private lights: Flame[] = [];
  private tiles = new Int8Array(64 * 64);

  private train?: Express;
  private flight?: CloudPost;
  private comic?: Comic;
  private destination?: CanvasRenderingContext2D;

  constructor(private w: number, private h: number, private redraw = () => {}) {
    this.image = new ImageData(w, h);
    this.depth = new Float32Array(w * h);
  }

  private sky(view: View, district: number) {
    if (!this.skyImage || this.district !== district) {
      // Only the previous and current districts can be seen through a gate.
      for (const key of this.artwork.keys()) {
        if (/\d$/.test(key) && !key.endsWith(String(this.district))) this.artwork.delete(key);
      }
      for (const id of this.floors.keys()) if (id !== this.district) this.floors.delete(id);
      this.district = district;
      this.skyImage = paintSky(district);
    }
    const sky = this.skyImage;
    const { ox, oy, w, h, angle, focal } = view;
    const pixels = new Uint32Array(this.image.data.buffer);
    const source = new Uint32Array(sky.data.buffer);
    for (let col = 0; col < w; col++) {
      const slope = (col + 0.5 - ox) / focal;
      const x = Math.floor((1.125 + (angle + Math.atan(slope)) / tau) * sky.width) % sky.width;
      const dy = sky.width / (tau * focal * Math.sqrt(1 + slope * slope));
      for (let y = 0; y < h; y++) {
        const v = Math.max(0, Math.min(sky.height - 1, 510 + (y + 0.5 - oy) * dy));
        pixels[y * w + col] = source[(v | 0) * sky.width + x];
      }
    }
  }

  private drawFace(view: View, face: Face, district: number) {
    const { w, h, cos, sin, ox, oy, focal, eye } = view;
    const { x, z, dx, dz, base, height, art } = face;
    const u = (x - view.x) * cos - (z - view.z) * sin;
    const v = (x - view.x) * sin + (z - view.z) * cos;
    const du = dx * cos - dz * sin, dv = dx * sin + dz * cos;
    if (Math.max(v, v + dv) < 0.003 || Math.min(v, v + dv) > 8) return;
    const a = ox + u * focal / Math.max(v, 0.00001);
    const b = ox + (u + du) * focal / Math.max(v + dv, 0.00001);
    const left = Math.max(0, Math.round(Math.min(a, b)));
    const right = Math.min(w, Math.round(Math.max(a, b)));
    if (right <= left) return;
    const key = colored.includes(art) ? art + district : art;
    let levels = this.artwork.get(key);
    if (!levels) this.artwork.set(key, levels = mipmaps(paintFace(art, colored.includes(art) ? district : 0)));
    const pixels = this.image.data;
    for (let col = left; col < right; col++) {
      const slope = (col + 0.5 - ox) / focal;
      const s = (slope * v - u) / (du - slope * dv);
      const distance = v + s * dv;
      if (s < -0.0001 || s > 1.0001 || distance <= 0.002) continue;
      const scale = focal / distance;
      const ratio = levels[0].height / (height * scale);
      const tex = levels[ratio < 1.75 ? 0 : ratio < 3.5 ? 1 : ratio < 7 ? 2 : 3];
      const tx = Math.min(tex.width - 1, Math.max(0, (s * tex.width) | 0));
      const foot = oy + eye * scale;
      const top = foot - (height + base) * scale;
      const step = tex.height / (height * scale);
      const fog = 1 - Math.exp(-0.12 * Math.max(0, distance - 0.85));
      const light = 1.07 - fog;
      const t = Math.max(0, Math.round(top)), end = Math.min(h, Math.round(foot - base * scale));
      const mirror = 2 * Math.round(foot) - 1;
      for (let row = t; row < end; row++) {
        const ty = Math.min(tex.height - 1, ((row + 0.5 - top) * step) | 0);
        const i = (ty * tex.width + tx) * 4;
        if (tex.data[i + 3] < 109) continue;
        const red = tex.data[i] * light + fog * 127;
        const green = tex.data[i + 1] * light + fog * 89;
        const blue = tex.data[i + 2] * light + fog * 184;
        for (let r = row; r < h; r = r === row ? mirror - row : h) {
          const k = r * w + col;
          if (this.depth[k] <= distance) continue;
          this.depth[k] = distance;
          pixels[k * 4] = red;
          pixels[k * 4 + 1] = green;
          pixels[k * 4 + 2] = blue;
        }
      }
    }
  }

  private marble(view: View, route: Archive, previous: number) {
    this.tiles.fill(-1);
    this.tiles[32] = 0;
    for (const t of route.tiles) {
      // Straight tiles use 0 or 1 for their axis. On a bend, wrap the
      // runner around the inside corner (left/right and near/far).
      let code = Math.abs(t.heading);
      if (t.turn) {
        const right = t.heading === 0 ? t.turn > 0 : t.heading < 0;
        code = 3 + Number(right) + (t.heading === 0 ? 0 : 2);
      }
      this.tiles[(1 + Math.floor(t.z)) * 64 + Math.round(t.x) + 32] = code;
    }
    for (const id of [route.district, previous]) {
      if (!this.floors.has(id)) this.floors.set(id, mipmaps(pavement(id)));
    }
    const { w, h, ox, oy, cos, sin, eye, focal } = view;
    const pixels = this.image.data;
    for (let y = 0; y < h; y++) {
      const delta = y + 0.5 - oy;
      const step = eye / delta;
      const d = focal * step;
      let x = view.x + sin * d + (0.5 - ox) * cos * step;
      let z = view.z + cos * d - (0.5 - ox) * sin * step;
      const level = step < 0.0035 ? 0 : step < 0.007 ? 1 : step < 0.014 ? 2 : 3;
      const floor = this.floors.get(route.district)![level], old = this.floors.get(previous)![level];
      const m = floor.width;
      const vy = (y + 0.5) / h - 0.5;
      for (let col = 0; col < w; col++, x += cos * step, z -= sin * step) {
        const vx = (col + 0.5) / w - 0.5;
        const k = y * w + col, p = k * 4;
        const vignette = 1.055 - 0.9 * (vx * vx + vy * vy);
        if (delta > 0 && d < this.depth[k]) {
          const a = Math.floor(x + 0.5), b = Math.floor(z);
          const tile = this.tiles[(b + 1) * 64 + a + 32];
          if (tile < 0 || tile === undefined || Math.abs(a) >= 32) continue;
          const u = x + 0.5 - a, v = z - b;
          let s = tile === 1 ? v : u, t = tile === 1 ? u : v;
          if (tile > 1) {
            const across = tile % 2 ? u : 1 - u, along = tile > 4 ? 1 - v : v;
            s = Math.hypot(across, along);
            t = Math.atan2(along, across) * 2 / Math.PI;
            if (s >= 1) s = 0.94;
          }
          const i = (((t * m) | 0) * m + ((s * m) | 0)) * 4;
          const data = z < 0 ? old.data : floor.data;
          const rug = Math.abs(s - 0.5) < 0.27;
          const shimmer = (col * 25 ^ y * 133) & 15;
          const reflect = (rug ? 0.13 : 0.58) - shimmer * 0.006;
          const light = (rug ? 0.86 : 0.52) * Math.min(1, 1.32 - Math.abs(s - 0.5) * 1.33);
          for (let j = 0; j < 3; j++) {
            pixels[p + j] = (pixels[p + j] * reflect + data[i + j] * light) * vignette;
          }
          this.depth[k] = d;
        } else {
          pixels[p] *= vignette; pixels[p + 1] *= vignette; pixels[p + 2] *= vignette;
        }
      }
    }
  }

  private illuminate(c: Canvas, view: View, time: number, open: number, route: Archive) {
    const { w, h, cos, sin, focal, ox, oy, eye } = view;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const point of this.lights) {
      const dx = point.x - view.x, dz = point.z - view.z;
      const d = dx * sin + dz * cos;
      if (d < 0.07 || d > 6 || !point.size) continue;
      const scale = focal / d;
      const x = ox + (dx * cos - dz * sin) * scale, y = oy + (eye - point.y) * scale;
      const radius = point.size * scale;
      if (x < -radius || x > w + radius || y < -radius || y > h + radius) continue;
      if (this.depth[Math.floor(y) * w + Math.floor(x)] < d - 0.035) continue;
      const g = c.createRadialGradient(x, y, 0, x, y, radius);
      const color = point.color === "aqua" ? "#28ffec" : point.color === "gold" ? "#ff811c" : "#d279ff";
      g.addColorStop(0, "#fff8de");
      g.addColorStop(0.25, color + "8d");
      g.addColorStop(1, color + "00");
      c.globalAlpha = 0.8 + 0.09 * Math.sin(time * 3.1 + point.x) + 0.07 * Math.cos(7 * time + point.z);
      c.fillStyle = g;
      c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    if (open > 0 && open < 1) {
      // Motes spring outward from the split seal and fall under gravity.
      const scale = focal / -view.z;
      const y = oy + (eye - 0.411) * scale;
      for (const m of motes) {
        const age = open - m.z * 0.3;
        if (age <= 0) continue;
        const spread = (0.12 + m.y * 0.34) * age;
        const px = ox + Math.cos(m.phase) * spread * scale;
        const py = y + (Math.sin(m.phase) * spread + age * (age * 0.47 - 0.19)) * scale;
        const size = (0.001 + m.x * 0.005) * scale;
        c.globalAlpha = (1 - open) ** 0.5;
        c.fillStyle = m.y < 0.5 ? "#66fffc" : "#ffce6b";
        c.fillRect(px - size * 1.5, py - size / 2, size * 3, size);
        c.fillRect(px - size / 2, py - size * 1.5, size, size * 3);
      }
    }
    // Anchor the drift to each bay. Leave the gate vestibule clear.
    c.fillStyle = "#ffd271";
    for (let i = 0; i < route.length - 1; i++) {
      const tile = route.tiles[i];
      for (let j = 0; j < 8; j++) {
        const p = motes[(8 * i + j) % motes.length];
        const phase = time * 0.54 + p.phase;
        const dx = tile.x + (p.x - 0.5) * 0.7 + 0.045 * Math.cos(phase) - view.x;
        const dz = tile.z + (p.z - 0.5) * 0.7 + 0.045 * Math.sin(phase) - view.z;
        const d = dx * sin + dz * cos;
        if (d < 0.32 || d > 3.5) continue;
        const scale = focal / d;
        const x = ox + (dx * cos - dz * sin) * scale;
        const y = oy + (eye - 0.1 - 0.71 * p.y - 0.055 * Math.sin(phase * 1.4)) * scale;
        if (x < 0 || x >= w || y < 0 || y >= h || d > this.depth[(y | 0) * w + (x | 0)]) continue;
        const s = Math.min(1.5, 0.0025 * scale);
        c.globalAlpha = (0.4 + 0.3 * Math.sin(phase * 4)) * ease((d - 0.32) / 0.5) * ease(3.5 - d);
        c.fillRect(x - s, y - s / 2, s * 2, s);
        c.fillRect(x - s / 2, y - s * 2, s, s * 4);
      }
    }
    c.restore();
  }

  render(c: Canvas, game: Expedition, wide: boolean, bank?: Layout) {
    const { route, travel, previous, crossing, door, time } = game;
    // Fade through black only when the projection changes. Leaving the
    // circuit, finish the bridge and follow the spark before switching.
    const fade = crossing?.kind === "archive" ? door : crossing?.kind === "pulse" ? ease((travel + stop) / stop) : 1;
    const car = crossing?.kind === "train" && travel < 0 ? crossing : route.kind === "train" ? route : undefined;
    const strip = crossing?.kind === "comic" && travel < 0 ? crossing : route.kind === "comic" ? route : undefined;
    if (!strip) this.comic = undefined;
    else if (!this.comic) {
      this.comic = new Comic(this.redraw);
      if (travel < 0 && strip === route) this.comic.prepare();
    }
    const drop = crossing?.kind === "post" && travel < 0 ? 1 + travel / stop : 0;
    const preview = car?.car === 9 && route.kind === "train" ? districtAt(game.seed, game.index + 1) : undefined;
    if (route.kind === "post" || preview === post || (crossing?.kind === "post" && travel < 0)) {
      this.flight ??= new CloudPost(this.redraw);
    } else this.flight = undefined;
    if (!car) this.train = this.destination = undefined;
    if (crossing?.kind === "lcars" && travel < 0) {
      drawBridge(c, crossing.station, time, bank, true, 1 + travel / stop, route.district);
    } else if (crossing && fade < 0.5) {
      if (crossing.kind === "archive") {
        this.archive(c, crossing, crossing.length - stop, previous, 1, time, wide);
      } else if (crossing.kind === "pulse") {
        drawCircuit(c, game, crossing, wide);
      }
    } else if (crossing?.kind === "post" && travel < 0 && drop < 0.9) {
      this.flight!.draw(c, crossing.delivery, 1, time, wide, door, drop);
    } else if (strip) {
      // Paint the real destination underneath the last page while the
      // diagonal eye inset pulls it offscreen. The train is first on
      // some presets and last on others.
      this.comic!.draw(c, game, strip, wide, () => {
        if (route.kind === "lcars") drawBridge(c, route.station, time, bank);
        if (route.kind === "archive") this.archive(c, route, 0, route.district, 1, time, wide);
        if (route.kind === "train") {
          this.train ??= new Express(this.redraw);
          this.train.draw(c, game, route, wide && c.canvas.width >= c.canvas.height * 1.5);
        }
      });
    } else if (car) {
      this.train ??= new Express(this.redraw);
      let exit;
      if (route.kind !== "train" || preview === post || preview === lcars) {
        // putImageData ignores clipping. Render the actual destination
        // separately so it fits inside the engine door while it opens.
        const scale = Math.min(1, 864 / c.canvas.width, 576 / c.canvas.height);
        const w = Math.round(c.canvas.width * scale), h = Math.round(c.canvas.height * scale);
        if (!this.destination || this.destination.canvas.width !== w || this.destination.canvas.height !== h) {
          this.destination = document.createElement("canvas").getContext("2d")!;
          this.destination.canvas.width = w;
          this.destination.canvas.height = h;
        }
        if (route.kind === "pulse") {
          const signal = drawCircuit(this.destination, game, route, wide);
          exit = { canvas: this.destination.canvas, x: signal.x / w, y: signal.y / h };
        } else if (route.kind === "archive") {
          const view = this.archive(this.destination, route, travel, route.district, 1, time, wide);
          exit = { canvas: this.destination.canvas, x: view.ox / w, y: view.oy / h };
        } else if (route.kind === "lcars" || preview === lcars) {
          drawBridge(this.destination, 0, time, bank);
          exit = { canvas: this.destination.canvas, x: 0.44, y: 0.32 };
        } else if (route.kind === "post" || preview === post) {
          const pilot = this.flight!.draw(this.destination, 0, 0, time, wide);
          exit = { canvas: this.destination.canvas, ...pilot };
        }
      }
      this.train.draw(c, game, car, wide && c.canvas.width >= c.canvas.height * 1.5, exit);
    } else if (route.kind === "lcars") {
      drawBridge(c, route.station, time, bank);
    } else if (route.kind === "pulse") {
      drawCircuit(c, game, route, wide);
    } else if (route.kind === "post") {
      this.flight!.draw(c, route.delivery, Math.max(0, travel / (route.length - stop)), time, wide);
    } else if (route.kind === "archive") {
      this.archive(c, route, drop ? 0 : travel, previous >= pulse ? route.district : previous, door, time, wide);
    }
    if (crossing?.kind === "post" && drop > 0.8) this.flight!.cloudBank(c, drop, crossing.delivery === 9);
    if (fade > 0 && fade < 1) {
      c.fillStyle = `rgba(0,0,0,${1 - Math.abs(2 * fade - 1)})`;
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    }
  }

  private archive(c: Canvas, route: Archive, travel: number, previous: number, open: number, time: number, wide: boolean) {
    const { width, height } = c.canvas;
    if (this.w !== width || this.h !== height) {
      this.w = width; this.h = height;
      this.image = new ImageData(width, height);
      this.depth = new Float32Array(width * height);
      this.cacheKey = "";
    }
    const view = project(route, travel, width, height, wide);
    const key = [travel, open, wide].join("/");
    if (this.cachedRoute !== route || this.cacheKey !== key) {
      this.cachedRoute = route;
      this.cacheKey = key;
      this.depth.fill(Infinity);
      this.sky(view, route.district);
      const gate = portal(route, false, 0);
      if (travel < 0.5) {
        const entry = portal(route, true, open);
        for (const f of entry.faces) this.drawFace(view, f, previous);
        gate.lights.push(...entry.lights);
      }
      this.lights = gate.lights.concat(route.lights);
      for (const f of gate.faces) this.drawFace(view, f, route.district);
      for (const f of route.faces) this.drawFace(view, f, route.district);
      this.marble(view, route, previous);
    }
    c.putImageData(this.image, 0, 0);
    this.illuminate(c, view, time, open, route);
    return view;
  }
}
