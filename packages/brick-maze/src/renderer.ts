import type { Facade, Plan } from "./plan.js";
import { paintCeiling, paintFacade, UNIT, HEIGHT } from "./masonry.js";
import { paintSky, CITY_DEPTH, SKY_HEIGHT, SKY_SCALE, SKY_WIDTH } from "./sky.js";
import { DEPTH_SCALE, illuminate } from "./lights.js";

const EYE = 0.37;
const WALL_HEIGHT = HEIGHT / UNIT;
const EXPOSURE = [0.64, 0.86, 1.1, 0.71];
const facades = new Map<Facade, ImageData[]>();
let sky: Uint8ClampedArray | undefined;
let ceiling: Uint8ClampedArray | undefined;
let viewers = 0;

// All instances see the same architecture. Release its artwork when the
// last one goes away, for example when changing scenes in the gallery.
export function retainArtwork() {
  viewers++;
}

export function releaseArtwork() {
  if (--viewers === 0) {
    facades.clear();
    sky = ceiling = undefined;
  }
}

export function paintPavement(
  pixels: Uint8ClampedArray, width: number, height: number,
  x: number, y: number, angle: number,
) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const horizon = height * 0.56;
  const focal = Math.max(height * 0.57, Math.min(height * 0.98, width * 0.56));
  for (let row = Math.ceil(horizon); row < height; row++) {
    const step = EYE / (row + 0.5 - horizon);
    const distance = focal * step;
    let u = x + dx * distance + dy * step * (width - 1) * 0.5;
    let v = y + dy * distance - dx * step * (width - 1) * 0.5;
    for (let col = 0; col < width; col++) {
      const s = Math.abs((u - Math.floor(u)) * UNIT - UNIT / 2);
      const t = Math.abs((v - Math.floor(v)) * UNIT - UNIT / 2);
      const seam = (s % 48 < 2 || t % 48 < 2);
      const line = (s > 82 && s < 85) || (t > 82 && t < 85);
      const grain = ((s * 13) ^ (t * 23)) & 7;
      const stone = (Math.floor(s / 48) ^ Math.floor(t / 48)) * 8 + grain;
      const p = (row * width + col) * 4;
      pixels[p] = line ? 207 : seam ? 66 : 76 + stone;
      pixels[p + 1] = line ? 132 : seam ? 64 : 78 + stone;
      pixels[p + 2] = line ? 68 : seam ? 90 : 115 + stone;
      pixels[p + 3] = 255;
      u -= dy * step;
      v += dx * step;
    }
  }
  return { pixels, width, height, x, y, dx, dy, horizon, focal, angle };
}

export type View = ReturnType<typeof paintPavement>;

export class Frame {
  colors: Uint8ClampedArray;
  ground: Int32Array;
  constructor(width: number, height: number) {
    this.colors = new Uint8ClampedArray(width * height * 4);
    this.ground = new Int32Array(width);
  }
}

function background(view: View, frame: Frame, roof: number[][], col: number,
  slope: number, rx: number, ry: number, distance: number, terrace: boolean) {
  sky ??= paintSky();
  const { width, height, focal, angle, horizon, x, y } = view;
  const bearing = angle + Math.atan(slope);
  const u = Math.floor(SKY_WIDTH * 1.25 + SKY_SCALE * bearing) % SKY_WIDTH;
  const scale = SKY_SCALE / (focal * Math.sqrt(1 + slope * slope));
  const colors = frame.colors;
  const foot = Math.round(horizon + EYE * focal / distance);
  const top = Math.round(horizon - (WALL_HEIGHT - EYE) * focal / distance);
  const bottom = Math.round(horizon + (WALL_HEIGHT + EYE) * focal / distance);
  for (let row = 0; row < height; row++) {
    if (!terrace && row >= top && row < bottom - 2) continue;
    const mirror = row >= foot;
    const elevation = (horizon - row - 0.5) * (mirror ? -1 : 1);
    const depth = (WALL_HEIGHT + (mirror ? EYE : -EYE)) * focal / elevation;
    const target = (row * width + col) * 4;
    if (depth > 0 && depth < distance) {
      const a = x + rx * depth, b = y + ry * depth;
      if (roof[Math.floor(b)][Math.floor(a)]) {
        ceiling ??= paintCeiling();
        const s = Math.floor((a % 1) * UNIT), t = Math.floor((b % 1) * UNIT);
        const index = (t * UNIT + s) * 4;
        colors[target] = ceiling[index];
        colors[target + 1] = ceiling[index + 1];
        colors[target + 2] = ceiling[index + 2];
        colors[target + 3] = depth * DEPTH_SCALE;
        continue;
      }
    }
    const v = Math.max(0, Math.min(SKY_HEIGHT + CITY_DEPTH - 1, SKY_HEIGHT - 1 - Math.floor(elevation * scale)));
    const source = (v * SKY_WIDTH + u) * 4;
    colors[target] = sky[source];
    colors[target + 1] = sky[source + 1];
    colors[target + 2] = sky[source + 2];
    colors[target + 3] = 255;
  }
}

function wall(
  view: View, frame: Frame, col: number, kind: Facade,
  distance: number, hit: number, heading: number, lighting: "open" | "covered" | "shadow",
) {
  let levels = facades.get(kind);
  if (!levels) {
    levels = paintFacade(kind);
    facades.set(kind, levels);
  }
  const { width, height, focal, horizon } = view;
  const scale = focal / distance;
  const level = scale > 121 ? 0 : scale > 61 ? 1 : scale > 31 ? 2 : 3;
  const { width: w, height: h, data: texture } = levels[level];
  const foot = horizon + EYE * scale;
  const top = foot - WALL_HEIGHT * scale;
  const u = Math.floor((hit - Math.floor(hit)) * w);
  const colors = frame.colors;
  const fog = 1 - Math.exp(-0.14 * Math.max(0, distance - 0.8));
  const cool = lighting === "covered";
  const exposure = cool ? 0.62 : lighting === "shadow" ? 0.42 : 1;
  const light = (1 - fog) * EXPOSURE[heading] * exposure;
  const start = Math.max(0, Math.round(top));
  const end = Math.min(height, Math.round(foot));
  if (texture[((h - 1) * w + u) * 4 + 3] > 127) {
    frame.ground[col] = end;
  }
  // Reflect about the actual foot of each wall. Front-to-back depth is
  // identical in the reflection, so the same stack works on both sides.
  const stride = w / scale;
  const reflected = Math.round(foot) * 2 - 1;
  for (let row = start; row < end; row++) {
    const v = Math.min(h - 1, Math.floor((row + 0.5 - top) * stride));
    const source = (v * w + u) * 4;
    if (texture[source + 3] < 128) continue;
    const r = texture[source], g = texture[source + 1], b = texture[source + 2];
    const emission = (g - 90) / 139 * (cool ? 1 : exposure);
    const brightness = Math.max(light, emission);
    const skylight = cool ? Math.max(0, 1 - v / h) * 0.28 : 0;
    const red = r * brightness + (cool ? 84 : 199) * fog;
    const green = g * brightness + 105 * fog + r * skylight;
    const blue = b * brightness + 159 * fog + 12 + r * skylight * 1.6;
    const target = (row * width + col) * 4;
    colors[target] = red;
    colors[target + 1] = green;
    colors[target + 2] = blue;
    colors[target + 3] = distance * DEPTH_SCALE;
    const mirror = reflected - row;
    if (mirror < height) {
      const dest = (mirror * width + col) * 4;
      colors[dest] = red;
      colors[dest + 1] = green;
      colors[dest + 2] = blue;
      colors[dest + 3] = distance * DEPTH_SCALE;
    }
  }
}

function shade(view: View, frame: Frame, time: number) {
  const { width, height, pixels, horizon } = view;
  const { colors, ground } = frame;
  for (let row = 0; row < height; row++) {
    const vertical = row / height - 0.5;
    const ripple = Math.sin(row * 7.31 + time * 0.65) * 1.5;
    const wet = 0.77 - (row - horizon) / height * 0.71;
    for (let col = 0; col < width; col++) {
      const horizontal = col / width - 0.5;
      const vignette = 1.07 - (horizontal * horizontal + vertical * vertical) * 0.76;
      const p = (row * width + col) * 4;
      if (row >= ground[col]) {
        const offset = Math.round(ripple + Math.sin(col * 0.14 + row * 317) * 1.4);
        const sample = col + offset;
        const q = row >= ground[sample] ? p + offset * 4 : p;
        const roughness = ((col * 13 ^ row * 79) & 31) * 0.003;
        const reflection = wet - roughness;
        const diffuse = pixels[p] > 160 ? 0.49 : 0.23;
        pixels[p] = (pixels[p] * diffuse + colors[q] * reflection) * vignette;
        pixels[p + 1] = (pixels[p + 1] * diffuse + colors[q + 1] * reflection) * vignette;
        pixels[p + 2] = (pixels[p + 2] * diffuse + colors[q + 2] * reflection) * vignette;
      } else {
        pixels[p] = colors[p] * vignette;
        pixels[p + 1] = colors[p + 1] * vignette;
        pixels[p + 2] = colors[p + 2] * vignette;
      }
      pixels[p + 3] = 255;
    }
  }
}

export function renderArcades(view: View, frame: Frame, { faces, roof }: Plan, time: number) {
  const { width, x, y, dx, dy, focal, horizon } = view;
  const distances: number[] = [], hits: number[] = [], headings: number[] = [];
  const surfaces: Facade[] = [];
  for (let col = 0; col < width; col++) {
    const slope = (col + 0.5 - width * 0.5) / focal;
    const rx = dx - dy * slope, ry = dy + dx * slope;
    let mx = Math.floor(x), my = Math.floor(y);
    const stepX = rx >= 0 ? 1 : -1, stepY = ry >= 0 ? 1 : -1;
    const deltaX = Math.abs(1 / rx), deltaY = Math.abs(1 / ry);
    let crossX = (rx >= 0 ? mx + 1 - x : x - mx) * deltaX;
    let crossY = (ry >= 0 ? my + 1 - y : y - my) * deltaY;

    frame.ground[col] = Math.round(horizon);
    // March the grid once per column. Keep the transparent gates in front
    // of the first solid surface and composite them from far to near.
    let count = 0;
    while (true) {
      const alongX = crossX < crossY;
      const distance = alongX ? crossX : crossY;
      const heading = alongX ? (rx > 0 ? 0 : 2) : (ry > 0 ? 1 : 3);
      const kind = faces[my][mx][heading];
      if (kind && distance > 0.001) {
        distances[count] = distance;
        hits[count] = alongX ? y + distance * ry : x + distance * rx;
        headings[count] = heading;
        surfaces[count++] = kind;
        if (kind !== "arch" && kind !== "arcade") {
          background(view, frame, roof, col, slope, rx, ry, distance, kind === "parapet");
          break;
        }
      }
      if (alongX) {
        mx += stepX;
        crossX += deltaX;
      } else {
        my += stepY;
        crossY += deltaY;
      }
    }
    while (count > 0) {
      count--;
      const kind = surfaces[count], distance = distances[count], hit = hits[count], heading = headings[count];
      const gate = kind === "arch" || kind === "arcade";
      if (gate) {
        // Trace the far lip of the arch as well as its bright front face.
        const depth = 0.09 / Math.abs(heading % 2 ? ry : rx);
        const back = hit + depth * (heading % 2 ? rx : ry);
        if (Math.floor(back) === Math.floor(hit)) {
          wall(view, frame, col, kind, distance + depth, back, heading, "shadow");
        }
      }
      wall(view, frame, col, kind, distance, hit, heading, !gate && roof[my][mx] ? "covered" : "open");
    }
  }
  illuminate(view, frame, time, EYE);
  shade(view, frame, time);
}
