import { clamp } from "@screenjoy/runtime";
import type { SkiMode } from "./downhill-ski.js";
import { glint, line, navy, noise, oval, poly, type Pen } from "./paint.js";

// The ridgelines and snowfields share a low sun. Each run has its own light.
const skies = {
  "free-ride": ["#343d99", "#ea759c", "#ffad7e", "#ffe597"],
  "slalom": ["#10397d", "#3d9fdc", "#7eddf4", "#fff4d4"],
  "freestyle": ["#401780", "#aa53b5", "#ff7893", "#ffda80"],
  "tree-slalom": ["#10194b", "#275c9f", "#51bcb8", "#ffe3ab"],
};

function peak(c: Pen, x: number, y: number, w: number, h: number, right: boolean, cold: boolean) {
  c.save();
  c.translate(x, y);
  c.scale((right ? -w : w) / 100, h / 100);
  const light = cold ? "#fff9e5" : "#fff0c3";
  const sun = cold ? "#b6e3fc" : "#ffa781";
  const snow = cold ? "#85b5f2" : "#c1b6f3";
  const shade = cold ? "#4066bb" : "#5953a7";
  const cliff = cold ? "#243e8d" : "#36367d";
  // Three broken ridges. The strips of snow narrow into the rock faces.
  poly(c, shade, -124,100, -96,69, -83,63, -61,38, -56,42, -50,38, -45,41,
    -25,21, -18,18, -7,4, 0,0, 8,8, 11,16, 24,27, 27,26, 42,46, 49,48, 73,74, 110,100);
  poly(c, cliff, -116,100, -61,38, -68,59, -60,55, -76,82, -40,56, -21,30, -7,20,
    -20,44, -12,40, -46,78, -17,58, -37,86, -2,65, 16,100);
  poly(c, snow, -103,82, -83,63, -61,38, -56,42, -50,38, -45,41, -25,21, -18,18,
    -7,4, 0,0, -5,14, -15,22, -36,47, -31,36, -61,65, -50,46, -73,64, -64,47);
  poly(c, light, -43,41, -25,21, -18,18, -7,4, 0,0, -7,10, -20,23, -19,21);
  poly(c, snow, -57,94, -15,41, -22,56, -14,51, -35,73, -34,67);
  poly(c, sun, 0,0, 8,8, 11,16, 24,27, 27,26, 42,46, 49,48, 73,74, 110,100,
    42,100, 8,65, 19,71, -5,44, 3,48, 0,34, -8,33, -3,22, -5,14);
  poly(c, light, 0,0, 8,8, 11,16, 24,27, 27,26, 42,46, 49,48, 71,73,
    38,49, 29,37, 29,43, 16,31, 20,44, 4,24, 5,19, -1,10, -5,14);
  poly(c, shade, 7,30, 30,60, 22,55, 46,81, 25,70, 12,55, 19,58);
  poly(c, light, 35,52, 56,70, 46,65, 70,92, 47,72);
  poly(c, snow, -22,85, -3,58, -6,71, -1,68, -8,83);
  poly(c, cliff, -70,100, -41,85, -31,74, -37,87, -27,81, -17,81, 0,66, 0,52, 13,75, 47,100);
  poly(c, sun, 0,52, 13,75, 47,100, 32,100, 10,84, 15,93, 3,78, 1,80);
  c.restore();
}

function forest(c: Pen, w: number, h: number, layer: number, color: string) {
  const step = h * (.003 + layer * .002);
  const edge = (x: number) => h * (.38 + layer * .013 -
    Math.abs(x / w - .5) * (.18 - layer * .024) + .008 * Math.sin(x / h * 18 + layer));
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, h * .44);
  for (let i = 0; i * step < w + step; i++) {
    const x = i * step;
    const y = edge(x);
    c.lineTo(x - step * .5, y);
    c.lineTo(x, y - step * (1 + noise(i, layer) * 3.1));
    c.lineTo(x + step * .5, y);
  }
  c.lineTo(w, h * .44);
  c.fill();
}

// Cache the panorama at the actual backing resolution. Only the top strip is
// needed, with a little extra width for the camera to pan into on turns.
export function panorama(canvas: HTMLCanvasElement, mode: SkiMode) {
  const buffer = document.createElement("canvas");
  const h = canvas.height;
  const w = Math.ceil(canvas.width * 1.12);
  buffer.width = w;
  buffer.height = Math.ceil(h * .41);
  const c = buffer.getContext("2d")!;
  const colors = skies[mode];
  const cold = mode === "slalom" || mode === "tree-slalom";
  const sky = c.createLinearGradient(0, 0, 0, h * .32);
  colors.forEach((color, i) => sky.addColorStop([0, .39, .69, 1][i], color));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const sx = w * .61, sy = h * .187;
  const night = mode === "tree-slalom";
  const r = Math.min(h * .077, w * .113) * (night ? .65 : 1);
  if (night) {
    // Folded curtains of green light over the north face.
    for (let i = 0; i < w; i += 2) {
      const u = i / w;
      const y = h * (.14 + .047 * Math.sin(9 * u) + .022 * Math.cos(21 * u));
      const light = c.createLinearGradient(i,y,i-h*.038,y-h*.15);
      light.addColorStop(0, "#68ffd700");
      light.addColorStop(.16, "#72ffca98");
      light.addColorStop(.66, "#48dab848");
      light.addColorStop(1, "#8268fa00");
      c.fillStyle = light;
      c.globalAlpha = .6 + .4 * noise(i,8);
      c.beginPath();
      c.moveTo(i, y);
      c.lineTo(i+3, y);
      c.lineTo(i+3-h*.038, y-h*.15);
      c.lineTo(i-h*.038, y-h*.15);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  const halo = c.createRadialGradient(sx, sy, r * .85, sx, sy, r * 3.55);
  halo.addColorStop(0, night ? "#b0ffff96" : "#ffed9399");
  halo.addColorStop(.48, night ? "#88fffc2e" : "#ffbb612e");
  halo.addColorStop(1, "#ffb36200");
  c.fillStyle = halo;
  c.fillRect(0, 0, w, h);
  oval(c, night ? "#e1ffff" : "#fffbd4", sx, sy, r);
  for (let i = 0; i < 62; i++) {
    const x = noise(i, 6) * w, y = noise(i, 7) * h * .16;
    if (i % 11 === 1) glint(c, x, y, h * .005);
    else oval(c, "#fff8eb99", x, y, h * .0012);
  }
  // Wind-swept ribbons of cloud.
  for (let i = 0; i < (night ? 0 : 23); i++) {
    const x = noise(i, 4) * w, y = (.085 + noise(i, 8) * .19) * h;
    const l = (.05 + noise(i, 5) * .24) * w;
    const b = h * (.002 + noise(i, 2) * .013);
    poly(c, i % 3 ? "#fff5d34f" : "#fff8db96", x-l, y, x-l*.55, y-b*.4, x-l*.34, y-b*.37,
      x-l*.16, y-b, x+l*.28, y-b*1.4, x+l*.13, y-b*.89, x+l*.64, y-b, x-l*.2, y+b*.12);
  }
  for (let i = 0; i < 2; i++) {
    const ridge = [0, h * .42];
    for (let j = 0; j <= 120; j++) {
      const y = .26 + .04 * i + .02 * Math.sin(j * .36 + i) + .035 * noise(j, i);
      ridge.push(w * j / 120, y * h);
    }
    poly(c, i ? "#8772ae" : cold ? "#7a9fd1" : "#dd879e", ...ridge, w, h * .42);
  }
  const portrait = clamp(1.6 - w / h, 0, 1);
  peak(c, w*.44, h*.228, w*.153, h*.18, false, cold);
  peak(c, w*.695, h*.195, w*.189, h*.215, true, cold);
  peak(c, w*.94, h*.083, w*.186, h*.33, true, cold);
  peak(c, w*.108, h*.153, w*.215, h*.26, false, cold);
  peak(c, w*(.295-.11*portrait), h*(.078+.044*portrait), w*(.247+.14*portrait), h*(.333-.044*portrait), false, cold);
  peak(c, w*(.804+.08*portrait), h*(.135+.047*portrait), w*(.20+.13*portrait), h*(.28-.047*portrait), true, cold);
  // A plume of spindrift trails away from the illuminated summit.
  const tip = w * (.295-.11*portrait), high = h * (.078+.044*portrait);
  for (let i = 0; i < 36; i++) {
    const u = noise(i, 42), x = tip - u * w * .158;
    const y = high + u * h * (.015 - .039 * noise(i, 77));
    poly(c, "#fffbea3f", x,y, x-w*.029,y+h*.002, x+w*.019,y-h*.002);
  }
  const mist = c.createLinearGradient(0, h * .21, 0, h * .38);
  mist.addColorStop(0, "#fab8ff00");
  mist.addColorStop(1, cold ? "#9befffca" : "#ffacbdcd");
  c.fillStyle = mist;
  c.fillRect(0, 0, w, h);
  forest(c, w, h, 0, cold ? "#486fb1" : "#625393");
  forest(c, w, h, 1, "#3b4888");
  forest(c, w, h, 2, "#21376a");
  if (night) {
    const dusk = c.createLinearGradient(0,h*.16,0,h*.38);
    dusk.addColorStop(0, "#07208f00");
    dusk.addColorStop(1, "#07208f87");
    c.fillStyle = dusk;
    c.fillRect(0,0,w,h);
  }
  return buffer;
}

export function gondolas(c: Pen, w: number, h: number, pan: number, seconds: number) {
  const x0 = w * .61 + pan, y0 = h * .389;
  const span = w * .48;
  const rise = h * .319;
  c.save();
  c.translate(x0, y0);
  c.strokeStyle = "#1b2355";
  c.lineWidth = h * .002;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(span * .5, -rise * .32, span, -rise);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    const u = ((i + seconds * .10 + .24) % 4) / 4;
    const size = Math.min(w / 780, h / 540) * (.22 + u * 1.05);
    c.save();
    c.translate(span * u, -rise * u * (.64 + .36 * u));
    c.scale(size, size);
    line(c, navy, 2, 3, -2, -2, 7, 0, 15);
    poly(c, navy, -12,13, 12,13, 16,18, 15,33, 10,37, -10,37, -15,33, -16,18);
    poly(c, "#ff5b36", -14,27, 14,27, 13,32, 9,35, -10,35, -14,32);
    poly(c, "#ffad52", -12,14, 11,14, 14,17, -14,17);
    poly(c, "#b1e0fa", -12,19, -3,19, -6,25, -13,25);
    poly(c, "#638cb8", 0,19, 8,19, 6,25, 0,25);
    c.restore();
  }
  c.restore();
}

export class Slope {
  readonly unit: number;
  readonly pan: number;
  constructor(readonly w: number, readonly h: number, readonly x: number, readonly y: number, bank: number) {
    this.unit = Math.min(h / 56, w / 43);
    this.pan = -bank * w * .046;
  }

  // Project the tangent of the path at the bindings. The screen's vertical
  // axis is inverted and tall viewports foreshorten lateral movement.
  direction(heading: number) {
    const forward = Math.cos(heading);
    return Math.atan2(this.unit * 1.25 * Math.sin(heading) + this.pan / 26 * forward,
      this.h * .455 / 26 * forward);
  }

  project(x: number, y: number) {
    const depth = 26 / Math.max(10, 26 + y - this.y);
    return {
      x: this.w / 2 + (x - this.x) * this.unit * depth + this.pan * (1 - depth),
      y: this.h * (.31 + .455 * depth),
      scale: this.unit * depth / 4,
    };
  }
}

export function piste(c: Pen, view: Slope, time: number, twilight: boolean) {
  const {w, h, pan, unit} = view;
  const horizon = h * .394;
  const snow = c.createLinearGradient(0, horizon, 0, h);
  snow.addColorStop(0, twilight ? "#97c2f6" : "#ffedda");
  snow.addColorStop(.22, twilight ? "#b0d5ff" : "#fff4f0");
  snow.addColorStop(.56, twilight ? "#d7ebff" : "#e3edff");
  snow.addColorStop(1, "#aacff8");
  c.fillStyle = snow;
  c.fillRect(0, horizon, w, h);
  // Blue shade from the woods gives way to a broad path of reflected light.
  for (const side of [-1, 1]) {
    c.save();
    c.translate(w * .5 + pan, horizon);
    c.scale(side * w, h);
    poly(c, "#afbeec", .05,0, .6,-.035, .6,.24);
    poly(c, "#809ad8", .13,.003, .6,-.027, .6,.057, .49,.044, .53,.052);
    poly(c, "#d0d6f9", .086,.013, .28,.052, .231,.05, .43,.075, .39,.075, .6,.101,
      .6,.236, .365,.141, .423,.158);
    poly(c, "#98b4ef78", .6,.13, .35,.091, .55,.164, .492,.153, .6,.2);
    c.restore();
  }
  const start = Math.floor((view.y - 12) / 5);
  for (let row = start; row < start + 27; row++) {
    const depth = 26 / (26 + row * 5 - view.y);
    const half = w * .6 / unit / depth;
    const min = Math.floor((view.x - half) / 6);
    const max = Math.ceil((view.x + half) / 6);
    for (let col = min; col <= max; col++) {
      const n = noise(col, row);
      if (n < .92 && row*5-view.y > 45) continue;
      const wx = (col + n) * 6, wy = (row + noise(row, col)) * 5;
      const p = view.project(wx, wy);
      if (p.x < -30 || p.x > w + 30 || p.y > h + 30) continue;
      const q = view.project(wx, wy + 1 + n * 6);
      const breadth = p.scale * (n < .22 ? 7 : 1.55);
      poly(c, n > .54 ? "#fffef9bb" : "#668dd32b", p.x - breadth, p.y, q.x, q.y,
        p.x + breadth * .5, p.y - breadth * .42);
      if (n > .964) glint(c, p.x, p.y, p.scale * (2.3 + Math.sin(time * 5 + row) * 2));
    }
  }
}

// Streaks gather along the periphery in a tuck and flare on takeoff.
export function rush(c: Pen, view: Slope, time: number, strength: number) {
  if (strength <= .05) return;
  const { w, h, pan } = view;
  c.save();
  c.globalAlpha = strength * .68;
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? -1 : 1;
    const t = (noise(i, 13) + time * (1 + noise(i, 9))) % 1;
    const reach = .3 + t * .32;
    const x = w * .5 + reach * side * w;
    const y = h * (.38 + noise(i, 16) * reach);
    const dx = (w * .5 + pan - x) * t * .35;
    const dy = (h * .38 - y) * t * .35;
    poly(c, "#ffffffc7", x+dx, y+dy, x, y-h*.0018, x, y+h*.0018);
  }
  c.restore();
}
