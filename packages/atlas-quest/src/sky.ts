import { Paint, tau } from "./paint.js";

const skies = [
  ["#090e32", "#1e397b", "#ad6cad", "#ffbc83", "#f79f87"],
  ["#032042", "#08657f", "#44c5bb", "#f9ebaf", "#ffd18d"],
  ["#090725", "#110e35", "#301460", "#59277c", "#ce72bc"],
  ["#c1fff1", "#49d8e6", "#0888aa", "#093c71", "#0c2248"],
  ["#270f40", "#84385d", "#ee6460", "#ffc553", "#fff9b6"],
  ["#140929", "#131639", "#193563", "#28617d", "#85b9cc"],
];

function ocean(p: Paint) {
  const r = p.random;
  for (let x = 0; x < p.width; x += 11 + r() * 40) {
    p.path(`M${x} 0 l${r() * 69} 0 l-242 597 Z`, "#b0ffee12");
    for (let i = 0; i < 7; i++) {
      const y = r() * 600, u = r() * 70 + x, size = 1 + r() * 4;
      p.oval(u, y, size, size, "#94ffff60", 1);
      p.oval(u - size / 3, y - size / 2, 1, 1, "#b9fff9");
    }
  }
  for (let i = 0; i < 23; i++) {
    const x = r() * p.width, y = 240 + 270 * r();
    for (let j = 0; j < 17; j++) {
      const u = x + 150 * r(), v = y + r() * 55 - (u - x) * 0.32;
      p.oval(u, v, 8, 3, "#05264885");
      p.path(`M${u - 6} ${v} l-6 -4 v8 Z`, "#05264885");
    }
  }
}

function aurora(p: Paint) {
  for (let x = 0; x < p.width; x += 2) {
    const a = tau * x / p.width;
    const y = 333 + 72 * Math.sin(a * 6) + 32 * Math.sin(a * 11);
    p.band(x, y - 180 - p.random() * 66, 2, 244,
      ["#7349fe00", "#b560ff47", "#0affe485", "#72ffba00"], false);
  }
}

export function paintSky(district: number) {
  const p = new Paint(2560, 720, 302 + district);
  const colors = skies[district];
  const r = p.random, c = p.c;
  p.band(0, 0, p.width, 536, colors);
  p.band(0, 536, p.width, 184, [colors[4], colors[2], colors[1]]);
  if (district === 3) ocean(p);
  if (district === 5) aurora(p);
  const stars = district === 3 ? 0 : district === 2 ? 6500 : 3500;
  for (let i = 0; i < stars; i++) {
    const x = r() * p.width, y = r() * (district === 2 ? 506 : 380);
    if (i % 33 === 0) {
      p.glow(x, y, 12, "#9ddfff55");
      p.star(x, y, 2 + r() * 5, "#fffad4");
    } else p.box(x, y, 1, 1, "#fef9ebcc");
  }
  const planets = district === 3 || district === 5 ? 0 : 4;
  for (let i = 0; i < planets; i++) {
    const x = 320 + 640 * i + (i % 2 ? -129 : 90), y = 314 + r() * 77;
    const size = 39 + r() * 52;
    p.glow(x, y, size * 2.3, "#ffd59887");
    p.oval(x, y, size, size, "#fff5c5");
    if ((district === 0 && i % 3 !== 1) || district === 2) {
      c.save();
      c.beginPath(); c.arc(x, y, size, 0, tau); c.clip();
      p.band(x - size, y - size, size * 2, size * 2, ["#fffedc", colors[3], colors[2], colors[1]], false);
      for (let j = 0; j < 120; j++) {
        p.box(x - size, y + (r() * 2 - 1) * size, size * 2, 1 + r() * 3, "#ffedb726");
      }
      c.restore();
      p.oval(x, y, size, size, "#fff0ba", 1.5);
      p.oval(x, y, size * 1.83, size * 0.21, "#ffddafbd", 7, -0.32);
      p.oval(x, y, size * 2, size * 0.27, "#ffe7b5", 1, -0.32);
    }
  }
  const clouds = district === 3 || district === 5 ? 0 : 234;
  for (let i = 0; i < clouds; i++) {
    const x = r() * p.width, y = 382 + r() * 138;
    for (let j = 0; j < 11; j++) {
      p.oval(x + r() * 99, y - r() * 11, r() * 33 + 6, 1 + r() * 5, "#ffce9d30");
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    const color = [colors[2], colors[1], "#191734"][layer];
    c.globalAlpha = 0.52 + layer * 0.19;
    for (let x = 0; x < p.width; x += 19 + r() * 51) {
      const y = Math.round(487 + 38 * layer + (r() - 0.56) * 108);
      p.path(`M${x - 110} 700 L${x} ${y} L${x + 132} 700 Z`, color);
      if (district === 5) {
        p.path(`M${x} ${y} l-24 36 21 -14 10 17 3 -13 21 15 Z`, "#d9fcff");
        continue;
      }
      if (district === 4) {
        const h = y - r() * 138;
        p.path(`M${x - 44} 700 L${x} ${h} L${x + 48} 700 Z`, color);
        p.path(`M${x} ${h} l-6 75 9 -14 -4 61 15 -65 -9 4 Z`, "#ffad36");
        continue;
      }
      if (district === 1) {
        p.oval(x, y, 21 + r() * 58, 14 + r() * 52, ["#47ad92", "#096965", "#103846"][layer]);
        continue;
      }
      if (district === 3 || district === 2 || r() < 0.4) continue;
      const h = y - 25 - r() * 82;
      const w = 12 + r() * 23;
      p.box(x - w / 2, h, w, y - h + 51, color);
      p.oval(x, h, w / 2, w * 0.82, color);
      p.box(x - 1, h - 45, 2, 47, color);
      p.star(x, h - 45, 4, "#fff792");
      for (let v = h; v < y + 12; v += 9) {
        for (let j = 4; j < w - 2; j += 5) {
          if (r() < 0.6) p.box(x - w / 2 + j, v, 2, 4, "#ffbc62");
        }
      }
    }
  }
  c.globalAlpha = 1;
  return p.image(7);
}
