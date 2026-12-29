import { createRandom } from "@screenjoy/runtime";
import { tau } from "./paint.js";

export type Ink = CanvasRenderingContext2D;
export const ink = "#191311", paper = "#ffeac4", yellow = "#ffcf0a", red = "#f82b16", blue = "#3fbbe2";

const random = createRandom(1964);
export const flecks = Array.from({ length: 110 }, () => ({
  a: random(), b: random(), c: random(), d: random(),
}));

export function shape(c: Ink, points: number[], fill: string, stroke = 0) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = ink;
    c.lineWidth = stroke;
    c.stroke();
  }
}

// Deliberately uneven teeth and an off-register second strike.
export function burst(c: Ink, x: number, y: number, w: number, h: number, color: string, teeth = 41, stroke = 0) {
  const points = [];
  for (let i = 0; i < teeth * 2; i++) {
    const f = flecks[i];
    const angle = (i + f.a * 0.77) * Math.PI / teeth;
    const k = i % 2 ? 0.51 + 0.19 * f.c : 0.8 + f.b * 0.45;
    points.push(x + Math.cos(angle) * w * k, y + Math.sin(angle) * h * k);
  }
  shape(c, points, color, stroke);
}

// Two small repeat plates. The dot lattice is fixed to the page and
// the finer paper tooth is fixed to the screen, even on moving cels.
export function screen(grain: boolean) {
  const plate = document.createElement("canvas");
  const c = plate.getContext("2d")!;
  plate.width = plate.height = 192;
  const roll = createRandom(64);
  if (grain) {
    const pixels = c.createImageData(192, 192);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const f = roll();
      pixels.data[i] = f < 0.51 ? 55 : 255;
      pixels.data[i + 1] = f < 0.51 ? 17 : 227;
      pixels.data[i + 2] = f < 0.51 ? 4 : 187;
      pixels.data[i + 3] = 88 * roll() ** 4;
    }
    c.putImageData(pixels, 0, 0);
  } else {
    for (let y = -1; y <= 24; y++) {
      for (let x = -1; x <= 16; x++) {
        const u = x * 12 + (y % 2) * 6 + (roll() - 0.5) * 2;
        const v = y * 8 + (roll() - 0.5) * 2;
        const r = 1.6 + roll() * 1.18;
        c.fillStyle = "#191311dc";
        c.beginPath();
        c.ellipse(u, v, r, r * 0.85, -0.5, 0, tau);
        c.fill();
        c.fillStyle = "#a52d1868";
        c.fillRect(u + 3, v + 1, 1 + roll(), 1.4);
      }
    }
  }
  return c.createPattern(plate, "repeat")!;
}

export function sound(c: Ink, text: string, x: number, y: number, size: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size / 400, size / 400);
  c.lineJoin = "round";
  burst(c, 0, 0, 251, 147, ink, 16, 8);
  burst(c, 0, -6, 236, 139, yellow, 16);
  c.font = 'italic 1000 119px "Arial Black",Arial,sans-serif';
  c.textAlign = "center";
  c.strokeStyle = ink;
  c.lineWidth = 17;
  c.strokeText(text, 2, 43, 344);
  c.fillStyle = paper;
  c.fillText(text, 2, 43, 344);
  c.lineWidth = 9;
  c.strokeText(text, -3, 36, 344);
  c.fillStyle = red;
  c.fillText(text, -3, 36, 344);
  c.restore();
}
