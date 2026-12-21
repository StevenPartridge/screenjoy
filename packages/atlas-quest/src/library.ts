import { Paint, gilt, stone, tau, teal, wood } from "./paint.js";
import { arch, compass, crystal, dais, door, lamp, orrery, seal, enamel, shaft } from "./ornaments.js";
import { bower, brazier, chart, pine, reef } from "./landmarks.js";
import type { Picture } from "./journey.js";

function books(p: Paint, variant: boolean) {
  const palette = ["#7b3032", "#b04425", "#b27839", "#802641", "#3c5273",
    "#10817d", "#4d7961", "#984631", "#62334b", "#c29659", "#353750"];
  const r = p.random;
  p.box(0, 0, 400, 500, "#100a1c");
  for (let i = 0; i < 2; i++) {
    const x = 200 * i;
    for (let y = 62; y < 460; y += 56) {
      for (let u = x + 15; u < x + 183;) {
        const w = Math.floor(r() * 11) + 7;
        const h = Math.round(27 + 19 * r());
        const color = palette[Math.floor(r() * palette.length)];
        if (r() < 0.07 && u < x + 132) {
          for (let j = 0; j < 3; j++) {
            p.box(u, y - j * 10 - 10, 41 - j * 2, 9, color);
            p.box(u + 2, y - j * 10 - 9, 36 - j * 2, 6, "#ebbf83");
          }
          u += 42;
          continue;
        }
        p.band(u, y - h, w, h, ["#1c0b1d", color, color, "#210e1d"]);
        p.box(u + 2, y - h, w - 4, 1, "#ffecae69");
        for (const v of [y - h + 5, y - 6]) {
          p.box(u + 1, v, w - 2, 1.5, "#ffc667b5");
          p.box(u + 1, v + 3, w - 2, 1, "#ffdf9670");
        }
        if (r() < 0.5) p.box(u + 2, y - h + 12, w - 4, 7, "#f7c9809c");
        else p.star(u + w / 2, y - h / 2, 4, "#fcb968");
        u += w;
      }
      p.band(x, y - 46, 200, 46, ["#120419ca", "#13081d00", "#1c102379"]);
      p.band(x, y, 200, 10, wood);
      p.box(x, y + 2, 200, 1, "#edb367");
    }
  }
  for (const x of [0, 188, 376]) {
    p.band(x, 0, 24, 500, wood);
    p.band(x + 7, 0, 4, 500, gilt);
  }
  p.band(0, 411, 400, 89, wood);
  for (let x = 40; x <= 360; x += 80) {
    p.path(`M${x} 426 l33 27 l-33 27 l-33 -27 Z`, "#431529");
    p.star(x, 453, 14, "#be7839");
  }
  for (const y of [13, 406, 484]) p.band(0, y, 400, 16, gilt);
  if (variant) {
    p.c.save();
    p.c.transform(1, 0, -0.18, 1, 100, 0);
    for (let y = 110; y < 500; y += 33) {
      p.band(46, y + 7, 73, 10, ["#1b0c16", "#412121"]);
      p.band(43, y, 73, 8, wood);
    }
    for (const x of [37, 102]) {
      p.box(x + 6, 81, 18, 419, "#130b22bc");
      p.band(x, 74, 13, 426, ["#552035", "#ffbf6a", "#973a21", "#3f1322"]);
    }
    p.c.restore();
  }
  p.glow(200, 306, 206, "#ff8c2f6b");
  p.band(0, 0, 400, 500, ["#06091cbd", "#09102138", "#00000000", "#120b218e"]);
}

function rail(p: Paint) {
  for (let x = 10; x < 400; x += 40) {
    p.band(x + 3, 432, 14, 54, stone);
    p.oval(x + 10, 464, 11, 15, "#243752");
    p.glow(x + 7, 457, 9, "#cbbb99");
    p.band(x, 436, 20, 8, gilt, false);
  }
  p.band(0, 414, 400, 21, stone);
  p.band(0, 415, 400, 6, gilt);
  p.band(0, 479, 400, 21, stone);
}

function greenery(p: Paint, tree: boolean) {
  const r = p.random;
  if (tree) {
    p.path("M65 400 Q210 344 174 256 Q159 207 48 160 Q171 183 204 222 L200 59 Q240 185 226 215 Q298 157 385 162 Q227 195 226 269 Q217 365 340 400 Z", "#382338");
    p.path("M148 393 Q231 330 197 227 L200 183 Q251 333 167 394 Z", "#aa5733");
  }
  for (let i = 0; i < 26; i++) {
    const x = tree ? 200 + (r() - 0.5) * 291 : r() * 400;
    const y = tree ? 50 + Math.abs(x - 200) * 0.48 + r() * 52 : 381 + r() * 33;
    const height = r() * (tree ? 151 : 101);
    for (let j = height; j > -18; j -= 3) {
      const u = x + 7 * Math.sin(j / 29) + (r() - 0.5) * (j < 28 ? 88 : 12);
      const v = y + j;
      const color = j < 6 ? "#51c99c" : j > 18 ? "#0a3343" : "#09847f";
      p.oval(u, v, 6 + 5 * r(), 4, color, 0, r() * tau);
      if (r() < 0.2) p.star(u, v, 6, r() < 0.5 ? "#ffdc95" : "#f88688");
    }
  }
}

function facade(p: Paint, art: Picture, district: number) {
  const accent = ["#17566c", "#176852", "#5a2d6a", "#115a96", "#902534", "#336972"][district];
  switch (art) {
    case "shelves": case "folios": books(p, art === "folios"); break;
    case "bower": greenery(p, false); bower(p); break;
    case "chart": chart(p); break;
    case "reef": reef(p); break;
    case "brazier": brazier(p); break;
    case "pine": pine(p); break;
    case "pillar": shaft(p, 5, 0, 41, 500); break;
    case "rail": rail(p); break;
    case "frame": case "arch": arch(p, art === "frame"); break;
    case "window": case "oriel":
      rail(p);
      arch(p, false);
      if (art === "window") {
        for (const x of [127, 257]) {
          shaft(p, x - 7, 152, 26, 262);
          p.path(`M${x - 60} 146 Q${x + 5} 195 ${x + 6} 268 Q${x + 6} 195 ${x + 70} 146`, "#f7c672", 6);
        }
      }
      break;
    case "banner":
      p.c.clip(new Path2D("M0 0 H200 V419 L100 500 L0 419 Z"));
      p.band(0, 0, 200, 500, ["#210c2a", accent, "#140d2b", accent, "#2d0f32"]);
      for (const x of [10, 25, 170, 185]) p.box(x, 0, 5, 450, "#edb759");
      compass(p, 100, 285, 60);
      for (const y of [181, 390]) p.star(100, y, 32, "#edbd69");
      break;
    case "mosaic": case "alcove":
      p.band(0, 0, 400, 500, ["#120a22", accent, "#16122b"]);
      for (let i = 0; i < 14; i++) {
        for (let j = 0; j < 17; j++) {
          const x = i * 32 + 16 * (j % 2), y = j * 32;
          p.star(x, y, 19, "#070b23", 8, 0.51);
          p.star(x, y, 15, art === "alcove" ? "#423054" : teal[(i + j) % 5], 8, 0.52);
          p.star(x, y, 6, "#f7ac58");
        }
      }
      for (const x of [0, 360]) shaft(p, x + 5, 0, 30, 500);
      for (const y of [32, 140, 421, 485]) p.band(0, y, 400, 15, gilt);
      if (art === "mosaic") seal(p, district, 200, 279, 117);
      else {
        p.band(48, 164, 304, 247, ["#140a25", enamel[district], "#1c1228"]);
        seal(p, district, 200, 285, 79);
      }
      break;
    case "vines": case "tree": greenery(p, art === "tree"); break;
    case "lamp": lamp(p); break;
    case "orrery": orrery(p); break;
    case "crystal": crystal(p); break;
    case "dais": dais(p); break;
  }
}

export function paintFace(art: Picture, district: number): ImageData {
  if (art === "left" || art === "right") return door(art === "left", district);
  const width = art === "pillar" ? 51 : art === "lamp" || art === "banner" ? 200 : 400;
  const height = art === "dais" ? 180 : ["tree", "crystal", "orrery"].includes(art) ? 400 : 500;
  const p = new Paint(width, height, art.length * 3 + district);
  facade(p, art, district);
  return p.image(21);
}

export function pavement(district: number) {
  const p = new Paint(400, 400);
  for (let x = 0; x < 400; x += 50) {
    for (let y = 0; y < 400; y += 50) {
      p.box(x, y, 50, 50, "#111024");
      p.box(x + 1, y + 1, 49, 49, "#867683");
      p.box(x + 2, y + 2, 48, 48, (x + y) % 100 ? "#3b3b5e" : "#77778c");
      for (let i = 0; i < 30; i++) {
        const v = p.random() * 50;
        p.path(`M${x} ${y + v} q15 -8 25 -4 t25 -6`, "#b7cad819", 1);
      }
    }
  }
  const carpet = ["#9f2337", "#105855", "#5a2a72", "#184879", "#902435", "#166662"][district];
  p.box(94, 0, 212, 400, "#1e0f23");
  p.box(98, 0, 204, 400, carpet);
  for (let j = 0; j < 400; j += 20) {
    for (let x = 120; x < 300; x += 20) p.star(x, j, 8, "#ffbd5f35");
    for (const x of [112, 288]) p.star(x, j, 8, "#ffb553");
  }
  for (const x of [100, 120, 276, 296]) p.box(x, 0, 4, 400, "#ffbe5a");
  for (const y of [0, 200, 400]) {
    p.star(200, y, 98, "#ffcb79", 4, 0.5);
    p.star(200, y, 93, carpet, 4, 0.5);
    if (district) {
      seal(p, district, 200, y, 57);
      continue;
    }
    p.star(200, y, 53, "#ffb64a", 8, 0.44);
    p.star(200, y, 47, "#60213a", 8, 0.44);
    p.star(200, y, 29, "#ffdc81", 8);
  }
  return p.image(36);
}
