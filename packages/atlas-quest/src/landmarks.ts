import { Paint, gilt, tau, stone } from "./paint.js";
import { ring } from "./ornaments.js";

export function bower(p: Paint) {
  const r = p.random;
  for (let i = 0; i < 45; i++) {
    const x = i * 9, length = 115 + 75 * Math.cos(x * tau / 400) + r() * 145;
    for (let y = 0; y < length; y += 7) {
      const u = x + Math.sin(y * 0.04) * 8;
      p.oval(u, y, 10, 16, y < 60 ? "#072939" : r() < 0.5 ? "#0a5c50" : "#15906a", 0, r() * 3);
      p.oval(u + 4, y, 2, 8, "#94e49983", 0, 0.5);
    }
    if (i % 3) continue;
    for (let j = 0; j < 12; j++) {
      const y = length + j * 4;
      p.oval(x + (r() - 0.5) * (32 - 2 * j), y, 9 - j / 2, 6, j < 5 ? "#bc4984" : "#ffa5ad");
      p.oval(x, y, 2, 3, "#fff1af");
    }
  }
}

export function chart(p: Paint) {
  p.band(0, 0, 400, 500, ["#0e0d28", "#3b1f61", "#130e2a"]);
  p.glow(200, 277, 174, "#9069ec91");
  for (let i = 0; i < 500; i++) p.star(p.random() * 400, p.random() * 500, p.random() * 3, "#fff5c9");
  for (const y of [20, 476]) p.band(0, y, 400, 16, gilt);
  for (const r of [143, 169, 176]) ring(p, 200, 269, r, 3);
  for (let i = 0; i < 60; i++) {
    const a = tau * i / 60;
    p.star(200 + 156 * Math.cos(a), 269 + 156 * Math.sin(a), i % 5 ? 3 : 10, "#ffda87");
  }
  const stars = [[91, 254], [137, 212], [177, 240], [223, 223], [248, 302], [303, 284], [284, 205], [223, 223]];
  p.path("M" + stars.join(" L"), "#ffc582", 3);
  for (const [x, y] of stars) {
    p.glow(x, y, 32, "#98cdff");
    p.star(x, y, 14, "#fffacd");
  }
}

export function reef(p: Paint) {
  const r = p.random;
  for (const [x, y, tint] of [[83, 285, "#fd8164"], [296, 245, "#bc84fd"], [192, 360, "#3ad4bf"]] as const) {
    for (let i = -3; i <= 3; i++) {
      const u = x + i * 23;
      const v = y + r() * 84;
      const d = `M${x} 500 Q${x} ${v + 120} ${u} ${v + 60} V${v} m0 45 q${i * 6} -5 ${i * 6} -39`;
      p.path(d, "#112b51", 16);
      p.path(d, tint, 10);
      p.oval(u, v, 6, 7, "#ffdfb4");
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = 65 + i * 38, y = 154 + 43 * Math.sin(i) + r() * 65;
    const color = i % 2 ? "#ffc14e" : "#64eef4";
    p.path(`M${x - 12} ${y} l-18 -13 v26 Z`, color);
    p.oval(x, y, 21, 12, color);
    p.oval(x - 3, y, 4, 12, "#195184", 0, -0.16);
    p.oval(x + 12, y - 3, 2, 2, "#171636");
    p.oval(x + 18, y - r() * 72 - 22, 6, 6, "#bdffffb0", 2);
  }
}

export function brazier(p: Paint) {
  p.band(159, 345, 82, 155, stone);
  for (const y of [354, 385, 468]) p.band(136, y, 128, 22, gilt);
  p.glow(200, 203, 198, "#ff4617");
  for (const [i, color] of ["#fa4324", "#ff9c1c", "#fff477"].entries()) {
    p.c.save();
    p.c.translate(200, 294);
    p.c.scale(1 - 0.28 * i, 1 - 0.24 * i);
    p.path("M-112 0 Q-145 -45 -87 -156 Q-99 -99 -58 -98 C-100 -184 36 -213 -8 -288 Q70 -231 47 -149 Q96 -155 97 -205 Q141 -87 100 0 Z", color);
    p.c.restore();
  }
  p.path("M39 286 H361 L264 365 H136 Z", "#4e1834");
  p.band(30, 278, 340, 27, gilt);
  for (let x = 126; x <= 274; x += 37) p.star(x, 328, 15, "#ffc05e");
}

export function pine(p: Paint) {
  for (const [x, top] of [[76, 152], [328, 114], [188, 17]]) {
    p.box(x - 9, top + 71, 18, 429 - top, "#121730");
    for (let j = 7; j >= 0; j--) {
      const y = top + j * 40, span = 34 + 11 * j;
      for (const [offset, color] of [[0, "#0c2841"], [-15, "#30717b"], [-25, "#acf3e4"]] as const) {
        p.path(`M${x - span} ${y + 100 + offset} Q${x} ${y + 82} ${x} ${y} Q${x + 12} ${y + 62} ${x + span} ${y + 100 + offset} L${x} ${y + 89 + offset} Z`, color);
      }
    }
  }
}
