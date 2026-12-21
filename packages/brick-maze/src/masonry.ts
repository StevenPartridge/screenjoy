import { createRandom } from "@screenjoy/runtime";
import type { Facade } from "./plan.js";

export const UNIT = 192;
export const HEIGHT = 240;
const TAU = Math.PI * 2;
const ink = "#21152f";
const gold = "#e59946";
const light = "#ffe58b";
const tile = "#125269";

type Brush = CanvasRenderingContext2D;

function band(c: Brush, y: number, height: number, color: string) {
  c.fillStyle = color;
  c.fillRect(0, y, UNIT, height);
}

function star(c: Brush, x: number, y: number, r: number, color: string, points = 8) {
  c.beginPath();
  for (let i = 0; i <= points * 2; i++) {
    const radius = i % 2 ? r * 0.53 : r;
    c.lineTo(x + Math.cos(i * Math.PI / points) * radius,
      y + Math.sin(i * Math.PI / points) * radius);
  }
  c.fillStyle = color;
  c.fill();
}

function glow(c: Brush, x: number, y: number, r: number, color: string) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.4, color + "75");
  gradient.addColorStop(1, color + "00");
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function bricks(c: Brush, random: () => number) {
  const clay = ["#9b3941", "#a74041", "#ba4a42", "#b04336", "#923042", "#8a3238", "#bc513d"];
  band(c, 0, HEIGHT, "#4d2333");
  for (let row = 0; row < 15; row++) {
    const y = row * 16;
    for (let x = row % 2 ? -24 : 0; x < UNIT; x += 48) {
      c.fillStyle = clay[Math.floor(random() * clay.length)];
      c.fillRect(x + 1, y + 1, 46.5, 14.5);
      c.fillStyle = "#ff9c5775";
      c.fillRect(x + 2, y + 1, 45, 1.5);
      c.fillRect(x + 1, y + 2, 1, 11);
      c.fillStyle = "#34132d59";
      c.fillRect(x + 2, y + 13, 45, 2);
      c.fillRect(x + 46, y + 2, 1.5, 12);
      for (let i = 0; i < 14; i++) {
        c.fillStyle = random() > 0.45 ? "#551e332f" : "#ffb8732b";
        c.fillRect(x + 2 + random() * 38, y + 2 + random() * 10, 2 + random() * 5, 1 + random() * 2);
      }
    }
  }
  const wash = c.createLinearGradient(0, 0, 0, HEIGHT);
  wash.addColorStop(0, "#ff996347");
  wash.addColorStop(0.45, "#19053800");
  wash.addColorStop(1, "#170c3cbd");
  c.fillStyle = wash;
  c.fillRect(0, 0, UNIT, HEIGHT);
}

function mosaic(c: Brush, y: number) {
  band(c, y, 26, ink);
  band(c, y + 2, 2, gold);
  band(c, y + 5, 16, tile);
  band(c, y + 22, 1, gold);
  for (let x = 0; x < UNIT; x += 16) {
    star(c, x + 8, y + 13, 8, "#50b9b8");
    star(c, x + 8, y + 13, 5, ink);
    star(c, x + 8, y + 13, 3, light, 4);
    star(c, x, y + 13, 2, gold, 4);
  }
}

function foliage(c: Brush, random: () => number, x: number, top: number, length: number) {
  for (let i = 0; i < 14; i++) {
    let branch = x + (random() - 0.5) * 78;
    const end = top + length * random() * (1 - Math.abs(branch - x) / 66);
    for (let y = top; y < end; y += 4) {
      branch += (random() - 0.5) * 6;
      const leaf = random();
      c.fillStyle = "#14173280";
      c.fillRect(branch - 3, y + 4, 8, 10);
      c.fillStyle = leaf < 0.4 ? "#103641" : leaf < 0.82 ? "#1a6157" : "#428353";
      c.beginPath();
      c.moveTo(branch - 5, y);
      c.lineTo(branch + 5, y);
      c.lineTo(branch + (random() - 0.5) * 13, y + 11);
      c.fill();
      if (random() < 0.13) {
        star(c, branch, y, 5, "#ea4173", 5);
        star(c, branch, y - 1, 2, "#ffbe96", 4);
      }
    }
  }
}

function niche(c: Brush, radius: number, spring: number, bottom: number) {
  c.beginPath();
  c.moveTo(96 - radius, bottom);
  c.lineTo(96 - radius, spring);
  c.bezierCurveTo(96 - radius, spring - radius * 0.68,
    96 - radius * 0.42, spring - radius * 0.85, 96, spring - radius * 1.26);
  c.bezierCurveTo(96 + radius * 0.42, spring - radius * 0.85,
    96 + radius, spring - radius * 0.68, 96 + radius, spring);
  c.lineTo(96 + radius, bottom);
}

function arch(c: Brush, blue: boolean) {
  // Concentric voussoirs, a glazed archivolt and a cut-out opening.
  for (const [radius, color] of [
    [94, ink], [92, gold], [90, blue ? tile : "#91323a"], [80, ink],
    [78, light], [76, gold], [74, blue ? "#0b3347" : "#53213a"],
  ] as const) {
    niche(c, radius, 134, HEIGHT);
    c.fillStyle = color;
    c.fill();
  }
  for (let i = -12; i <= 12; i++) {
    const angle = i * Math.PI / 24;
    const x = Math.sin(angle);
    const y = Math.cos(angle);
    const radius = 85 * (1 + 0.26 * Math.abs(y) ** 9);
    star(c, 96 + x * radius, 134 - y * radius, 4.8, blue ? "#61e5cc" : "#ffba61", 4);
  }
  niche(c, 71, 134, HEIGHT);
  c.globalCompositeOperation = "destination-out";
  c.fill();
  c.globalCompositeOperation = "source-over";
  for (const x of [0, 168]) {
    const stone = c.createLinearGradient(x, 0, x + 24, 0);
    for (const [step, color] of [
      [0, ink], [0.08, "#80303b"], [0.28, "#bb5343"], [0.32, "#f29758"],
      [0.58, "#a14339"], [0.63, "#69243a"], [0.89, "#371b36"], [1, ink],
    ] as const) stone.addColorStop(step, color);
    c.fillStyle = stone;
    c.fillRect(x, 134, 24, 106);
    for (const y of [161, 205]) {
      star(c, x + 12, y, 7, "#68283d", 4);
      star(c, x + 12, y, 5, gold, 4);
    }
    for (const y of [126, 143, 216, 232]) {
      c.fillStyle = ink;
      c.fillRect(x - 3, y, 30, 9);
      c.fillStyle = gold;
      c.fillRect(x - 3, y + 1, 30, 3);
      c.fillStyle = light;
      c.fillRect(x - 3, y + 1, 30, 1);
    }
    c.fillStyle = tile;
    c.fillRect(x - 2, 135, 28, 8);
    star(c, x + 12, 139, 5, light);
  }
  star(c, 96, 28, 12, gold);
  star(c, 96, 28, 7, tile);
  star(c, 96, 28, 4, light, 4);
}

function lantern(c: Brush) {
  glow(c, 96, 137, 97, "#fa6020");
  glow(c, 96, 137, 58, "#ff9f25");
  c.fillStyle = ink;
  c.fillRect(92, 94, 8, 96);
  for (const y of [105, 168]) {
    star(c, 96, y, 17, ink, 4);
    star(c, 96, y, 10, gold, 4);
  }
  c.fillStyle = ink;
  c.fillRect(80, 111, 32, 52);
  c.fillStyle = "#fffcc2";
  c.fillRect(83, 118, 26, 37);
  for (const x of [84, 104]) {
    c.fillStyle = "#ffb841";
    c.fillRect(x, 118, 4, 37);
    c.fillStyle = "#a94c24";
    c.fillRect(x + 1, 118, 1, 37);
  }
  for (const y of [112, 157]) {
    c.fillStyle = ink;
    c.fillRect(77, y - 2, 38, 8);
    c.fillStyle = gold;
    c.fillRect(78, y, 36, 3);
    c.fillStyle = light;
    c.fillRect(83, y, 26, 1);
  }
  for (const y of [120, 153]) {
    star(c, 96, y, 7, "#bd551d", 4);
    star(c, 96, y, 4, light, 4);
  }
  glow(c, 96, 136, 36, "#fff785");
}

function windowGlass(c: Brush, blue: boolean) {
  const gleam = blue ? "#40eded" : "#ffad32";
  glow(c, 96, 138, 110, gleam);
  for (const [r, color] of [[61, ink], [57, gold], [55, tile], [50, ink], [41, gleam]] as const) {
    niche(c, r, 126, 197);
    c.fillStyle = color;
    c.fill();
  }
  c.save();
  c.clip();
  glow(c, 96, 130, 75, blue ? "#cefff1" : "#fffac5");
  c.lineWidth = 3;
  c.strokeStyle = blue ? "#155074" : "#7e3238";
  for (let i = -8; i <= 8; i++) {
    c.beginPath();
    c.moveTo(96 + i * 19, 70);
    c.lineTo(96 + i * 19 + 110, 200);
    c.moveTo(96 + i * 19, 70);
    c.lineTo(96 + i * 19 - 110, 200);
    c.stroke();
  }
  for (const x of [73, 96, 119]) {
    c.fillStyle = ink;
    c.fillRect(x - 3, 70, 6, 130);
    c.fillStyle = gold;
    c.fillRect(x, 70, 1, 130);
  }
  star(c, 96, 136, 33, ink);
  star(c, 96, 136, 26, gold);
  star(c, 96, 136, 21, tile);
  star(c, 96, 136, 14, light);
  c.restore();
  c.fillStyle = ink;
  c.fillRect(27, 196, 138, 8);
  c.fillStyle = gold;
  c.fillRect(27, 196, 138, 2);
}

function sundial(c: Brush) {
  c.save();
  c.translate(96, 134);
  for (const [r, color] of [[70, ink], [66, gold], [63, tile], [54, light], [52, ink]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(TAU / 48);
    c.fillStyle = gold;
    c.fillRect(47, 0, 5, 1);
    if (i % 4 === 0) star(c, 58, 0, 5, light, 4);
  }
  star(c, 0, 0, 48, gold, 12);
  star(c, 0, 0, 35, "#ff713a", 12);
  glow(c, 0, 0, 48, "#ff9b26");
  c.fillStyle = light;
  c.beginPath();
  c.arc(0, 0, 15, 0, TAU);
  c.fill();
  c.restore();
}

export function paintFacade(kind: Facade) {
  const canvas = document.createElement("canvas");
  canvas.width = UNIT;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d")!;
  const random = createRandom(kind.charCodeAt(0) * 39 + kind.length);
  bricks(c, random);
  mosaic(c, 208);
  band(c, 234, 6, ink);
  if (kind === "parapet") {
    c.clearRect(0, 0, UNIT, 201);
    band(c, 201, 6, gold);
    band(c, 201, 2, light);
  } else {
    band(c, 0, 4, ink);
    band(c, 1, 2, light);
    mosaic(c, 5);
    if (kind === "lamp") lantern(c);
    if (kind === "glass" || kind === "brass") windowGlass(c, kind === "glass");
    if (kind === "dial") sundial(c);
    if (kind === "garden" || kind === "lamp" || kind === "glass") {
      foliage(c, random, 23, 21, kind === "garden" ? 175 : 100);
      foliage(c, random, 154, 20, kind === "garden" ? 125 : 73);
    }
    if (kind === "arch" || kind === "arcade") arch(c, kind === "arch");
    if (kind === "arch") {
      foliage(c, random, 21, 6, 112);
      foliage(c, random, 173, 6, 80);
    }
  }
  // Filter distant detail once, so small windows and gold bands stay
  // legible as the camera moves, even on a tiny embedded canvas.
  const levels = [c.getImageData(0, 0, UNIT, HEIGHT)];
  c.globalCompositeOperation = "copy";
  for (let w = UNIT, h = HEIGHT; w > 24; w /= 2, h /= 2) {
    c.drawImage(canvas, 0, 0, w, h, 0, 0, w / 2, h / 2);
    levels.push(c.getImageData(0, 0, w / 2, h / 2));
  }
  return levels;
}

export function paintCeiling() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = UNIT;
  const c = canvas.getContext("2d")!;
  band(c, 0, UNIT, ink);
  c.translate(96, 96);
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4);
    for (const r of [92, 80]) {
      c.strokeStyle = r === 92 ? gold : tile;
      c.lineWidth = 3;
      c.strokeRect(-r, -r, r * 2, r * 2);
    }
    star(c, 60, 60, 22, tile);
    star(c, 60, 60, 15, gold);
    star(c, 60, 60, 10, ink);
  }
  star(c, 0, 0, 94, gold);
  star(c, 0, 0, 88, "#157b86");
  star(c, 0, 0, 70, ink);
  star(c, 0, 0, 55, gold);
  star(c, 0, 0, 42, tile);
  star(c, 0, 0, 28, "#7cfff6");
  glow(c, 0, 0, 59, "#66fbeb");
  return c.getImageData(0, 0, UNIT, UNIT).data;
}
