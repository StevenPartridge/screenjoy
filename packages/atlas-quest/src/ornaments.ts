import { Paint, gilt, stone, tau, teal, wood } from "./paint.js";

const brass = "#cc783a", glint = "#ffe390", dark = "#240f24";

export function ring(p: Paint, x: number, y: number, r: number, w: number) {
  const g = p.c.createLinearGradient(x - r, y - r, x + r, y + r);
  ["#884128", "#fff4a2", "#a24c27", "#ffdc76", "#5e2330"].forEach((v, i) => g.addColorStop(i / 4, v));
  p.oval(x, y + 2, r, r, dark, w + 3);
  p.oval(x, y, r, r, g, w);
}

export function compass(p: Paint, x: number, y: number, radius: number) {
  const c = p.c;
  c.save();
  c.translate(x, y);
  c.scale(radius / 100, radius / 100);
  p.oval(0, 0, 100, 100, "#12223e");
  p.glow(0, 0, 98, "#058b90");
  ring(p, 0, 0, 98, 5);
  ring(p, 0, 0, 80, 2);
  ring(p, 0, 0, 52, 3);
  for (let i = 0; i < 64; i++) {
    p.box(-1, -94, 2, i % 4 ? 5 : 11, i % 4 ? brass : glint);
    c.rotate(tau / 64);
  }
  for (let i = 0; i < 8; i++) {
    p.star(16, -61, 5, "#bcfff0");
    p.path("M0 -82 L20 -23 L0 0 L-20 -23 Z", dark, 5);
    p.path("M0 -82 L20 -23 L0 0 Z", "#aa552e");
    p.path("M0 -82 L-20 -23 L0 0 Z", glint);
    p.path("M0 -82 L-4 -21 L0 0 Z", "#ec9435");
    c.rotate(tau / 8);
  }
  p.oval(0, 0, 24, 24, "#034b64");
  ring(p, 0, 0, 25, 5);
  p.glow(0, 0, 20, "#02fff5");
  p.star(0, 0, 17, "#e7ffff");
  c.restore();
}

export function shaft(p: Paint, x: number, y: number, w: number, h: number) {
  p.band(x, y, w, h, stone);
  for (let i = 0; i < 5; i++) {
    const u = x + w * (i + 0.5) / 6;
    p.box(u, y, w / 17, h, "#03071b8c");
    p.box(u + w / 17, y, 1, h, "#fff6d457");
  }
  for (const pos of [0, 0.87]) {
    const v = y + pos * h;
    p.band(x - 3, v, w + 6, h * 0.13, wood);
    p.band(x - 4, v, w + 8, h * 0.04, gilt, false);
    p.band(x - 4, v + 0.1 * h, w + 8, h * 0.03, gilt, false);
    p.star(x + w / 2, v + h * 0.07, w * 0.31, glint);
  }
}

export function arch(p: Paint, gate: boolean) {
  const c = p.c;
  c.save();
  const hole = gate ? "M74 505 V246 A126 126 0 0 1 326 246 V505" :
    "M35 505 V260 Q35 135 200 80 Q365 135 365 260 V505";
  c.clip(new Path2D(hole + " H406 V-1 H-1 V505 Z"));
  p.band(0, 0, 400, 500, ["#10142c", "#373156", "#223853", "#060922"]);
  for (let i = 0; i < 1100; i++) p.star(p.random() * 400, p.random() * 420, p.random() * 2.2, "#dddcffa8");
  for (let i = 0; i < 400; i += 20) {
    p.path(`M${i} 0 l50 50 l-50 50 l-50 -50 Z`, "#d3834245", 1);
  }
  for (const [i, w] of [74, 68, 62, 57, 52, 34, 30, 26, 14, 10, 6].entries()) {
    p.path(hole, [dark, brass, glint, dark, "#424568", dark, glint, brass, dark, glint, "#723024"][i], w);
  }
  if (gate) {
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI * i / 32;
      p.star(200 + 148 * Math.cos(a), 246 - 148 * Math.sin(a), i % 2 ? 3 : 6, glint);
    }
    for (const x of [36, 364]) shaft(p, x - 20, 231, 40, 269);
    for (const x of [56, 344]) {
      p.oval(x, 123, 31, 31, "#07142e");
      ring(p, x, 123, 32, 3);
      p.star(x, 123, 25, "#66fff4", 8);
      p.star(x, 123, 20, "#22808f", 8);
    }
  } else {
    for (const x of [47, 353]) {
      ring(p, x, 88, 34, 4);
      p.star(x, 88, 27, "#ffd27a", 8);
    }
  }
  p.band(0, 18, 400, 15, gilt);
  p.band(0, 51, 400, 6, gilt);
  p.path("M162 32 H238 L216 90 L200 110 L184 90 Z", dark);
  p.path("M162 32 H238 L216 90 L200 110 L184 90 Z", brass, 4);
  p.star(200, 64, 29, glint);
  p.star(200, 64, 21, "#00aabb");
  c.restore();
}

export function door(left: boolean, district: number) {
  const p = new Paint(260, 748);
  p.c.scale(748 / 384, 748 / 384);
  p.c.translate(left ? -66 : -200, -116);
  const hue = ["#067d80", "#3d9058", "#845197", "#2278ad", "#be4338", "#107779"][district];
  p.box(0, 0, 400, 500, "#0b1125");
  p.glow(200, 311, 219, hue);
  for (let i = 0; i < 14; i++) {
    const x = 74 + 18 * i;
    p.box(x, 132, 2, 368, "#091122");
    p.box(x + 2, 132, 1, 368, "#ffe68361");
    for (let j = 0; j < 40; j++) {
      p.box(x + 4 + p.random() * 13, 175 + p.random() * 315, 1, 17, "#040d241f");
    }
  }
  for (const x of [82, 191, 200, 309]) p.band(x, 140, 9, 360, gilt);
  for (const y of [236, 437, 480]) p.band(72, y, 256, 11, gilt);
  for (const x of [98, 302]) {
    for (let y = 193; y <= 474; y += 31) {
      p.star(x, y, 6, brass);
      p.star(x, y - 1, 4, glint);
    }
  }
  for (const x of [144, 256]) {
    p.path(`M${x} 442 l-38 -37 v-159 h76 v159 z`, brass, 3);
    for (const y of [270, 396, 462]) {
      p.star(x, y, 24, glint, 4, 0.47);
      p.star(x, y, 18, "#053953", 4, 0.5);
      p.star(x, y, 12, "#65ffed", 4, 0.45);
    }
  }
  ring(p, 200, 248, 116, 5);
  ring(p, 200, 248, 108, 2);
  for (let i = -4; i <= 4; i++) {
    const a = Math.PI * i / 10;
    const x = 200 + 88 * Math.sin(a), y = 248 - 88 * Math.cos(a);
    p.star(x, y, i === 0 ? 20 : 11, glint, 4, 0.35, a);
    p.star(x, y, i === 0 ? 14 : 7, hue, 4, 0.35, a);
  }
  seal(p, district, 200, 336, 84);
  p.box(199, 108, 2, 392, "#0b1224");
  p.box(201, 118, 1, 382, "#ffefbc9a");
  return p.image(18);
}

export function lamp(p: Paint) {
  p.band(81, 5, 38, 490, gilt);
  for (const y of [30, 430]) {
    p.oval(100, y + 24, 36, 34, brass);
    p.oval(90, y + 19, 20, 20, glint);
  }
  p.path("M10 170 L100 72 L190 170 L170 360 L100 420 L30 360 Z", dark);
  p.path("M10 170 L100 72 L190 170 L170 360 L100 420 L30 360 Z", "#df8536", 11);
  p.band(31, 177, 138, 170, ["#e74d20", "#ffce47", "#ffffc4", "#ffbc3c", "#d5441b"], true);
  for (const x of [54, 136]) p.box(x, 177, 8, 170, "#8d3a1f");
  for (const y of [151, 339]) p.band(5, y, 190, 28, gilt);
  p.star(100, 256, 80, "#fffbc3", 4, 0.45);
  p.glow(100, 257, 99, "#ffffff");
}

export function dais(p: Paint) {
  p.band(54, 28, 292, 144, stone);
  for (const y of [0, 138]) {
    p.band(0, y, 400, 42, wood);
    p.band(0, y + 3, 400, 13, gilt);
    p.band(15, y + 31, 370, 9, gilt);
  }
  for (let i = 100; i <= 300; i += 50) p.star(i, 90, 22, glint);
}

export function orrery(p: Paint) {
  p.band(182, 210, 36, 190, gilt);
  p.band(118, 380, 164, 20, gilt);
  for (const angle of [0.64, -0.64]) {
    p.oval(200, 200, 143, 143, dark, 14);
    p.oval(200, 200, 192, 65, brass, 10, angle);
    p.oval(200, 198, 192, 65, glint, 4, angle);
  }
  ring(p, 200, 200, 142, 9);
  p.oval(200, 200, 84, 84, "#ac411d");
  p.glow(182, 178, 96, "#ffff70");
  for (let i = 0; i < 12; i++) {
    p.oval(200, 200, 80, 14 + 5 * i, "#ffcb5090", 2, i * tau / 12);
  }
  p.star(200, 200, 128, "#fff99a", 12, 0.25);
  p.glow(200, 200, 73, "#ffffff");
  for (const x of [60, 340]) {
    p.oval(x, 135, 29, 29, "#096274");
    p.glow(x - 8, 126, 27, "#7affe5");
    ring(p, x, 135, 29, 4);
  }
}

export function crystal(p: Paint) {
  p.band(136, 352, 128, 48, teal);
  for (const [x, y, rotation] of [[95, 245, -0.45], [305, 245, 0.45], [200, 168, 0]]) {
    p.c.save();
    p.c.translate(x, y);
    p.c.rotate(rotation);
    if (x !== 200) p.c.scale(0.61, 0.61);
    p.path("M0 -161 L74 -51 L56 86 L0 157 L-56 86 L-74 -51 Z", "#7035c2");
    p.path("M0 -161 L-12 -46 L-56 86 L-74 -51 Z", "#fac3ff");
    p.path("M0 -161 L74 -51 L-12 -46 Z", "#b475ff");
    p.path("M-12 -46 L56 86 L0 157 L-56 86 Z", "#4b238b");
    p.star(0, 0, 91, "#ffddff");
    p.c.restore();
  }
}

export const enamel = ["#056b78", "#166234", "#5d2677", "#10478b", "#a13319", "#096168"];

export function seal(p: Paint, district: number, x: number, y: number, radius: number) {
  if (!district) return compass(p, x, y, radius);
  const c = p.c;
  c.save();
  c.translate(x, y);
  c.scale(radius / 100, radius / 100);
  p.oval(0, 0, 101, 101, "#10152f");
  p.glow(0, 0, 100, enamel[district]);
  ring(p, 0, 0, 97, 6);
  ring(p, 0, 0, 81, 3);
  for (let i = 0; i < 32; i++) {
    p.star(0, 89, i % 2 ? 3 : 6, i % 2 ? brass : glint);
    c.rotate(tau / 32);
  }
  if (district === 1) {
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      p.path("M0 72 L40 62 Q8 57 7 20 Q9 8 55 6 Q28 0 8 6 Q8 -15 31 -31 Q16 -30 8 -18 L0 -58 Z", "#e6a04a");
      for (const [u, v, a] of [[25, 1, -1.1], [9, -25, -1], [34, -30, -0.45], [47, 0, -0.5], [35, 13, 0.5], [26, 34, 0.75], [11, -52, -1.17]]) {
        p.oval(u, v, 17, 7, "#5de49b", 0, a);
        p.oval(u, v, 17, 7, glint, 2, a);
      }
      c.restore();
    }
  } else if (district === 2) {
    p.path("M24 -65 A68 68 0 1 0 66 20 A56 56 0 0 1 24 -65", glint);
    p.star(27, -16, 32, "#f5b1ff");
    for (const [u, v] of [[-12, -27], [35, 25], [54, -40], [-2, 7]]) p.star(u, v, 6, glint);
  } else if (district === 3) {
    for (let i = 0; i < 11; i++) {
      p.path("M0 0 Q10 -61 54 -42 Q56 -12 19 0 Z", i % 2 ? "#3388be" : "#3dd5e1");
      p.path("M0 0 Q10 -61 54 -42 Q56 -12 19 0 Z", glint, 2);
      c.rotate(tau / 11);
    }
    ring(p, 0, 0, 29, 4);
  } else if (district === 4) {
    p.star(0, 0, 75, brass, 16, 0.57);
    p.star(0, 0, 66, glint, 16, 0.6, tau / 32);
    p.oval(0, 0, 37, 37, "#c03819");
    p.glow(0, 0, 38, "#ffbd21");
    ring(p, 0, 0, 36, 3);
  } else {
    for (let i = 0; i < 6; i++) {
      p.path("M0 0 V-71 M-18 -60 L0 -43 L18 -60 M-15 -42 L0 -27 L15 -42", "#94ffe7", 5);
      p.star(0, -67, 9, glint);
      c.rotate(tau / 6);
    }
  }
  ring(p, 0, 0, 15, 4);
  p.oval(0, 0, 13, 13, "#078998");
  p.star(0, 0, 13, "#fffcd1");
  c.restore();
}
