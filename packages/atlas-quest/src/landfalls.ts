import { createRandom } from "@screenjoy/runtime";
import { ease } from "./journey.js";
import { tau } from "./paint.js";

type Canvas = CanvasRenderingContext2D;
const random = createRandom(1992);
const air = Array.from({ length: 120 }, () => ({ x: random(), y: random(), z: random() }));
const cycle = (t: number) => t - Math.floor(t);

function gleam(c: Canvas, x: number, y: number, size: number) {
  c.fillStyle = "#fffbdc";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? size * 0.23 : size;
    c.lineTo(x + Math.cos(i * tau / 8) * r, y + Math.sin(i * tau / 8) * r * 1.3);
  }
  c.fill();
}

function glow(c: Canvas, x: number, y: number, size: number, tint: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, size);
  light.addColorStop(0, "#fffeda");
  light.addColorStop(0.22, tint + "ce");
  light.addColorStop(1, tint + "00");
  c.fillStyle = light;
  c.fillRect(x - size, y - size, size * 2, size * 2);
}

export function rotor(c: Canvas, x: number, y: number, radius: number, angle: number, mill = false) {
  c.save();
  c.translate(x, y);
  c.scale(radius / 100, radius / 100);
  if (!mill) {
    c.beginPath();
    c.moveTo(-3, 0);
    c.lineTo(-6, 155);
    c.lineTo(6, 155);
    c.lineTo(2, 0);
    c.fillStyle = "#fbfaf1";
    c.fill();
    c.fillStyle = "#7e9ab0";
    c.fillRect(1, 0, 4, 155);
  }
  c.rotate(angle);
  const blades = mill ? 4 : 3;
  c.lineWidth = 1.7;
  c.strokeStyle = mill ? "#633926" : "#718698";
  for (let i = 0; i < blades; i++) {
    c.rotate(tau / blades);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(mill ? 0 : -5, 21);
    c.lineTo(mill ? -17 : -2, 22);
    c.lineTo(mill ? -24 : 1, 100);
    c.lineTo(mill ? 0 : 4, 100);
    c.lineTo(5, 18);
    c.closePath();
    c.fillStyle = "#fff9e9";
    c.fill();
    c.stroke();
    c.fillStyle = "#cf402b";
    c.fillRect(mill ? -21 : 1, 88, mill ? 21 : 3, 5);
    if (mill) {
      c.beginPath();
      for (let y = 30; y < 86; y += 9) {
        c.moveTo(0, y);
        c.lineTo(-15 - y * 0.08, y);
      }
      c.stroke();
    }
  }
  c.beginPath();
  c.arc(0, 0, 8, 0, tau);
  c.fillStyle = "#ce4325";
  c.fill();
  c.stroke();
  c.restore();
}

function waterfall(c: Canvas, x: number, y: number, length: number, time: number) {
  c.fillStyle = "#f6ffffa3";
  for (const p of air.slice(0, 32)) {
    const drop = cycle(time * (0.65 + p.z * 0.23) + p.y);
    c.fillRect(x + p.x * 30, y + drop ** 2 * length, 0.8 + p.z * 3, 3 + drop * 21);
    c.beginPath();
    c.arc(x - 12 + p.x * 58, y + length - drop * p.z * 38, (1 - drop) * 5, 0, tau);
    c.fill();
  }
}

function beacon(c: Canvas, t: number, ignite: number, bearing: number) {
  // The keeper lifts a hand lantern to the lens. The rotating beam
  // finds the first star only once the last envelope is in the box.
  c.save();
  c.translate(342, 122);
  c.fillStyle = "#362f48";
  c.fillRect(-40, -17, 80, 29);
  c.strokeStyle = "#d7b795";
  c.lineWidth = 2;
  for (let x = -39; x <= 39; x += 13) {
    c.beginPath();
    c.moveTo(x, -19);
    c.lineTo(x, 14);
    c.stroke();
  }
  c.translate(-44, 14);
  c.fillStyle = "#171e34";
  c.beginPath();
  c.arc(0, -17, 4, 0, tau);
  c.fill();
  c.fillRect(-4, -14, 8, 15);
  const lift = ease(ignite * 3);
  c.strokeStyle = "#171e34";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, -11);
  c.lineTo(11, -6 - lift * 12);
  c.stroke();
  glow(c, 12, -5 - lift * 12, 8, "#ff9f28");
  c.translate(44, -14);
  if (ignite > 0) {
    const spin = ease(ignite * 1.45);
    c.save();
    c.globalAlpha = spin;
    c.rotate(-0.2 + spin * (bearing + 0.2));
    const beam = c.createLinearGradient(0, 0, -900, 0);
    beam.addColorStop(0, "#ffef9eeb");
    beam.addColorStop(1, "#ffe49100");
    c.beginPath();
    c.moveTo(0, -10);
    c.lineTo(-1100, -193);
    c.lineTo(-1100, 193);
    c.lineTo(0, 10);
    c.fillStyle = beam;
    c.fill();
    c.restore();
    glow(c, 0, 0, 153 * lift, "#ffaf37");
    gleam(c, 0, 0, lift * (35 + Math.sin(t * 4) * 3));
  }
  c.restore();
}

// Coordinates are registered to the individual transparent painted cels.
export function landfall(c: Canvas, image: HTMLImageElement, stage: number, x: number, y: number, span: number,
  time: number, drop: number) {
  c.save();
  c.translate(x, y);
  const scale = span / image.naturalWidth;
  c.scale(scale, scale);
  if (stage === 8) c.rotate(0.045 * Math.sin(time * 1.52));
  c.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
  c.drawImage(image, 0, 0);
  switch (stage) {
    case 0:
      waterfall(c, 380, 420, 130, time);
      gleam(c, 378, 138, 10 + 6 * Math.sin(time * 2));
      break;
    case 1:
      rotor(c, 307, 194, 159, time * 0.67, true);
      break;
    case 2:
      rotor(c, 274, 25, 93, time * 1.4);
      rotor(c, 161, 121, 51, time * 2.3);
      break;
    case 3:
      waterfall(c, 247, 357, 166, time);
      waterfall(c, 328, 360, 182, time + 0.4);
      break;
    case 4:
      for (let i = 0; i < 5; i++) glow(c, 277 + i * 28, 406, 16 + 6 * Math.sin(time + i), "#ffae35");
      break;
    case 5:
      for (let i = 0; i < 12; i++) {
        const f = cycle(i / 12 + time * 0.22);
        c.fillStyle = "#fffaf2" + Math.floor((1 - f) * 150).toString(16).padStart(2, "0");
        c.beginPath();
        c.arc(413 - f * 98, 205 - f * 127 + 12 * Math.sin(f * 10), 4 + f * 19, 0, tau);
        c.fill();
      }
      break;
    case 6:
      for (const [u, v] of [[285, 19], [506, 151], [167, 271]]) glow(c, u, v, 18 + 10 * Math.sin(time * 2.3), "#ff5628");
      break;
    case 7:
      waterfall(c, 327, 407, 91, time);
      break;
    case 8:
      for (const p of air) {
        const f = cycle(p.x - time * 0.34);
        c.fillStyle = "#fff6b0aa";
        c.fillRect(f * 480, 568 + 18 * Math.sin(f * 5) + 30 * p.z, 3 + p.y * 12, 3);
      }
      break;
    case 9:
      beacon(c, time, ease((drop - 0.69) / 0.11), Math.atan2(
        y + (122 - image.naturalHeight / 2) * scale - c.canvas.height * 0.16,
        x + (342 - image.naturalWidth / 2) * scale - c.canvas.width * 0.35));
  }
  c.restore();
}

export function weather(c: Canvas, stage: number, time: number, drift: number, drop: number) {
  const { width: w, height: h } = c.canvas;
  c.save();
  const unit = Math.min(w, h) / 650;
  if (stage === 6 || stage === 5 || stage === 7 || stage === 1) {
    const rain = stage === 6;
    c.fillStyle = rain ? "#ceefff68" : stage === 5 ? "#fff" : stage === 7 ? "#ffa8c6" : "#ffe060";
    for (const p of air) {
      if (!rain && p.z < 0.62) continue;
      const f = 0.1 + p.z * p.z;
      const x = w * cycle(p.x - f * (drift + time * (rain ? 0.34 : 0.04)));
      const y = h * cycle(p.y + f * time * (rain ? 0.92 : 0.03));
      c.beginPath();
      c.ellipse(x, y, (rain ? 17 : 6) * f * unit, (rain ? 0.84 : 2.7) * f * unit,
        rain ? -1 : time * 1.8 + p.x * 12, 0, tau);
      c.fill();
    }
  }
  if (stage === 0 || stage === 8 || stage === 9 || stage === 3) {
    for (const p of air) {
      const size = ease((Math.sin(time * 2 + p.x * 26 + p.y * 50) - 0.61) * 2.5);
      if (size) gleam(c, w * cycle(p.x - drift * 0.06), h * (0.71 + 0.29 * p.y), (p.z * 5 + 1) * size * unit);
    }
  }
  if (stage === 0 || stage === 2 || stage === 4 || stage === 8) {
    c.strokeStyle = stage === 8 ? "#543446" : "#fffffa";
    c.lineWidth = 1.7 * unit;
    for (let i = 0; i < 7; i++) {
      const x = cycle(0.34 + time * 0.023 - drift * 0.26 + i * 0.039) * w;
      const y = (0.14 + 0.019 * Math.abs(3 - i) + 0.026 * Math.sin(time + i)) * h;
      const flap = (4 + 5 * Math.sin(time * 4 + i)) * unit;
      c.beginPath();
      c.moveTo(x - 10 * unit, y - flap);
      c.quadraticCurveTo(x - 3 * unit, y - flap, x, y);
      c.quadraticCurveTo(x + 3 * unit, y - flap, x + 10 * unit, y - flap);
      c.stroke();
    }
  }
  if (stage === 9 && drop > 0.738) {
    const rise = ease((drop - 0.738) / 0.062);
    glow(c, w * 0.35, h * 0.16, 79 * unit * rise, "#ffca53");
    gleam(c, w * 0.35, h * 0.16, (36 + 5 * Math.sin(time * 4)) * unit * rise);
  }
  c.restore();
}
