import { ease } from "./journey.js";
import { tau } from "./paint.js";

type Canvas = CanvasRenderingContext2D;
const ink = "#4d2a2a";

function fill(c: Canvas, color: string, line = 0) {
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.strokeStyle = ink;
    c.lineWidth = line;
    c.stroke();
  }
}

function pin(c: Canvas, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  fill(c, color, r * 0.16);
}

// Two travelling folds. Their crests lag the knot and widen downwind.
// The darker reverse becomes visible as each fold turns away from us.
export function scarf(c: Canvas, time: number, wind: number, bank: number) {
  c.save();
  c.rotate(-bank);
  for (const side of [1, -1]) {
    const length = (side > 0 ? 434 : 481) * (0.86 + wind * 0.14);
    const phase = time * 4.5 + side * 0.92;
    const y = (u: number) => u * (side * 57 - 36 - wind * 52)
      + Math.sin(9 * u - phase) * (12 + 19 * u) * Math.min(1, 5 * u)
      + u * (1 - wind) * Math.sin(phase * 0.33 + u * 4) * 34;
    const width = (u: number) => 8 + 13 * Math.min(1, u * 5) + u * 6 + 7 * Math.sin(9 * u - phase + 1.2);
    const edge = (i: number, sign: number) => {
      const u = i / 40;
      c.lineTo(-length * u, y(u) + width(u) * sign);
    };
    c.beginPath();
    for (let i = 0; i <= 40; i++) edge(i, 1);
    for (let i = 40; i >= 0; i--) edge(i, -1);
    c.closePath();
    fill(c, side > 0 ? "#e63020" : "#ff4126", 1.7);
    c.beginPath();
    for (let i = 0; i <= 40; i++) edge(i, 0.992);
    for (let i = 40; i >= 0; i--) edge(i, 0.98 - 1.58 * ease(Math.cos(9 * i / 40 - phase - 0.4)));
    fill(c, side > 0 ? "#942025" : "#ae2522");
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      edge(39, i / 4 - 0.14);
      c.lineTo(-length * (1.04 + Math.sin(i * 2) * 0.016), y(1.04) + i * 8);
      edge(39, i / 4 + 0.14);
      fill(c, "#f73620");
    }
  }
  c.restore();
}

function sleeve(c: Canvas, phase: number, wind: number, red: boolean) {
  // Gravity pulls the empty sleeve down. The open mouth is fixed to
  // its short swivel even when the tail is almost horizontal.
  c.rotate(-0.62 * (1 - wind) + Math.sin(phase * 0.47) * 0.19);
  const length = 60 + 49 * wind + 8 * Math.cos(phase);
  const wave = (u: number) => u * (Math.sin(phase - 7 * u) * 11 + 4 * Math.cos(phase * 0.61));
  const edge = (i: number, side: number) => {
    const t = i / 15;
    c.lineTo(length * t, wave(t) + (1 - t * t) * (9 + 2 * Math.sin(t * 7 - phase)) * side);
  };
  for (const band of [0, 1, 2]) {
    const start = band * 5, end = start + 5;
    const white = band === 0 ? red : !red;
    c.beginPath();
    for (let i = start; i <= end; i++) edge(i, 1);
    for (let i = end; i >= start; i--) edge(i, -1);
    c.closePath();
    fill(c, white ? "#fffaf1" : "#f73e2a", 0.58);
    c.beginPath();
    for (let i = start; i <= end; i++) edge(i, 0.98);
    for (let i = end; i >= start; i--) edge(i, 0.34 + 0.32 * Math.sin(i * 0.55 - phase));
    fill(c, white ? "#c7c7d2" : "#b12529");
  }
  c.beginPath();
  c.ellipse(0, 0, 2.5, 9, 0, 0, tau);
  fill(c, "#883b29", 1.2);
}

export function hoop(c: Canvas, x: number, y: number, radius: number, time: number, wind: number, turn: number, lift: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(radius / 150, radius / 150);
  if (lift > 0) {
    const g = c.createRadialGradient(0, 0, 95, 0, 0, 182);
    g.addColorStop(0, "#fff4a500");
    g.addColorStop(0.6, "#ffeb7ebd");
    g.addColorStop(1, "#fff6a400");
    c.globalAlpha = lift;
    c.fillStyle = g;
    c.fillRect(-182, -182, 364, 364);
    c.globalAlpha = 1;
  }
  for (const [r, color, weight] of [[150, "#563539", 9], [150, "#db9345", 6], [151, "#fff3ad", 3]] as const) {
    c.lineWidth = weight;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const a = i * tau / 18, cos = Math.cos(a), sin = Math.sin(a);
    c.save();
    c.translate(150 * cos, 150 * sin);
    c.rotate(a);
    c.beginPath();
    c.rect(-7, -2.4, 25, 4.8);
    fill(c, "#f1c374", 1);
    pin(c, 0, 0, 4.4, "#796154");
    pin(c, 0, -1, 2.2, "#fff7c5");
    c.translate(18, 0);
    c.rotate(-a - turn + Math.PI + cos * 0.54 - 0.19 * sin);
    c.scale(0.81 - cos * 0.42, 1);
    sleeve(c, time * 4.3 + 1.7 * i, wind, i % 2 === 0);
    c.restore();
  }
  c.restore();
}

export function letter(c: Canvas, x: number, y: number, size: number, angle: number, pitch: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size / 100, size * pitch / 100);
  c.beginPath();
  c.rect(-50, -32, 100, 64);
  fill(c, "#ffefca", 1.7);
  c.beginPath();
  c.moveTo(-50, 32);
  c.lineTo(0, -7);
  c.lineTo(50, 32);
  fill(c, "#fff6e1", 1.1);
  c.beginPath();
  c.moveTo(-50, -32);
  c.lineTo(0, 6);
  c.lineTo(50, -32);
  c.closePath();
  fill(c, "#fff9df", 1.3);
  pin(c, 0, 4, 9, "#b6241b");
  pin(c, 0, 4, 6.4, "#e34825");
  c.restore();
}

// A red enamel pillar box. The falling envelope passes behind the
// near edge of the slot before the brass signal flicks up.
export function inbox(c: Canvas, x: number, y: number, size: number, posted: number, envelope: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(size / 200, size / 200);
  c.lineJoin = "round";
  c.save();
  c.translate(89, 57);
  c.rotate(1.12 - ease(posted) * 1.27);
  c.beginPath();
  c.roundRect(-4, -132, 8, 140, 4);
  fill(c, "#87482b", 2);
  c.beginPath();
  c.roundRect(-5, -133, 65, 37, 4);
  fill(c, "#ffc34c", 2);
  c.restore();
  c.beginPath();
  c.roundRect(-89, -68, 178, 420, 20);
  fill(c, "#a9201e", 3);
  c.fillStyle = "#ec3824";
  c.fillRect(-85, -48, 137, 399);
  c.fillStyle = "#ff7542";
  c.fillRect(-72, -46, 9, 377);
  c.beginPath();
  c.moveTo(-101, -47);
  c.bezierCurveTo(-96, -116, 93, -116, 101, -47);
  fill(c, "#ff5333", 3);
  pin(c, 0, -99, 11, "#f2ad43");
  for (const [at, tint] of [[-55, "#d43a1b"], [148, "#f7b84c"]] as const) {
    c.beginPath();
    c.roundRect(-103, at, 206, 17, 6);
    fill(c, tint, 2.7);
    c.fillStyle = "#ffca6e";
    c.fillRect(-98, at + 2, 150, 3);
  }
  c.beginPath();
  c.roundRect(-72, -20, 144, 36, 5);
  fill(c, "#f5bd6c", 2);
  c.fillStyle = "#351e27";
  c.fillRect(-65, -12, 130, 21);
  c.strokeStyle = "#ffcb66";
  c.lineWidth = 3;
  c.strokeRect(-34, 60, 68, 43);
  c.beginPath();
  c.moveTo(-34, 60);
  c.lineTo(0, 87);
  c.lineTo(34, 60);
  c.stroke();
  pin(c, 88, 57, 9, "#ffcf6a");
  c.beginPath();
  c.rect(-10000, -10000, 20000, 10008);
  c.clip();
  c.resetTransform();
  envelope();
  c.restore();
}
