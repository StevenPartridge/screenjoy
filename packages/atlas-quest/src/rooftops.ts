import { ease } from "./journey.js";
import { blue, burst, flecks, ink, paper, red, shape, yellow, type Ink } from "./newsprint.js";

type Plate = HTMLImageElement | undefined;
export type City = { skyline?: Plate; landmarks?: Plate; descent?: Plate; dots: CanvasPattern };

// The landmarks share one transparent sheet. Crop to actual ink extents
// (the clearance between neighbours varies by a few pixels).
const stamps = [
  [6, 45, 494, 460], [540, 1, 470, 504], [1036, 1, 495, 504],
  [3, 523, 497, 494], [521, 519, 493, 498], [1036, 519, 494, 498],
];
export function stamp(c: Ink, plate: Plate, id: number, x: number, y: number, size: number) {
  if (!plate) return;
  const [u, v, w, h] = stamps[id];
  const scale = plate.naturalWidth / 1536;
  c.drawImage(plate, u * scale, v * scale, w * scale, h * scale, x - size / 2, y - size * h / w, size, size * h / w);
}

function clouds(c: Ink, w: number, panel: number, wind: number) {
  c.save();
  c.fillStyle = paper;
  for (let i = 0; i < 6; i++) {
    const { a, b, d } = flecks[i + panel];
    c.save();
    c.translate(((a * 2 * w - wind) % (2 * w) + 2 * w) % (2 * w) - 0.4 * w, b * 570);
    c.rotate(-0.26);
    c.scale(0.45 + d, 0.38 + d);
    c.fill(new Path2D("M-430 0L-188 -16Q-143 -77 -77 -63Q7 -195 108 -74Q160 -86 191 -39L353 -27Z"));
    c.fill(new Path2D("M-650 42L166 6L82 21Z"));
    c.restore();
  }
  c.restore();
}

function suspension(c: Ink, width: number, travel: number) {
  c.save();
  c.translate(-travel, 0);
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(-width * 0.44, -420);
    c.quadraticCurveTo(0.6 * width, 1470, 1.87 * width, -710);
    c.strokeStyle = [ink, paper, red][i];
    c.lineWidth = [56, 34, 17][i];
    c.stroke();
    c.translate(0, 4);
  }
  c.restore();
}

export function city(c: Ink, art: City, panel: number, w: number, h: number,
  scroll: number, time: number, x: number, y: number, size: number, clear: number) {
  const sky = [blue, red, yellow, blue, "#50cbe9", red, "#fdb812", blue, red, blue][panel];
  c.fillStyle = sky;
  c.fillRect(-w, -h, w * 3, h * 3);
  if (panel === 7 && art.descent) {
    const r = Math.max(w / 1671, 1120 / 941) * 1.67;
    c.drawImage(art.descent, (w - 1671 * r) / 2 + scroll * 0.12, (1000 - 941 * r) / 2 + scroll * 0.08, 1671 * r, 941 * r);
  } else {
    clouds(c, w, panel, time * 7 - scroll * 0.055);
    if (panel === 9 || panel === 8) {
      const cx = panel === 9 ? x - size * 0.34 : w * 0.53, cy = panel === 9 ? y - size * 0.33 : 470;
      for (let i = 0; i < 26; i++) {
        const a = i * 0.242, b = a + 0.13, r = w + h;
        shape(c, [cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r,
          cx + Math.cos(b) * r, cy + Math.sin(b) * r], panel === 9 ? yellow : ink);
      }
    }
    c.save();
    c.fillStyle = art.dots;
    c.globalAlpha = 0.89;
    c.fillRect(-w, -h, w * 3, h * 3);
    c.restore();
    if (art.skyline) {
      const width = Math.max(w * 1.19, 1670);
      const offset = -0.2 * (width - w) - (panel % 3) * 0.24 * (width - w) + scroll * 0.12;
      const bottom = 930 + width * 0.15;
      c.drawImage(art.skyline, offset, bottom - width / 3, width, width / 3);
      c.fillStyle = ink;
      c.fillRect(0, bottom - 1, w, h);
    }
  }
  const mark = (id: number, center: number, bottom: number, width: number) =>
    stamp(c, art.landmarks, id, center * w + scroll * 0.53, bottom, width);
  switch (panel) {
    case 2:
      for (let i = 0; i < 7; i++) mark(0, 0.02 + i * 0.205, 1010, 400 + 230 * Math.cos(i));
      mark(0, 0.063, 740, 683);
      break;
    case 3:
      c.save();
      c.translate(w * 0.16, 50);
      c.rotate(-0.28);
      mark(3, -0.065, 644, 712);
      c.restore();
      mark(3, 0.88, 885, 508);
      break;
    case 4:
      mark(1, 0.13, 1014, 840);
      mark(1, 0.76, 975, 382);
      break;
    case 5:
      mark(2, 0.17, 986, 1054);
      mark(2, 0.95, 961, 442);
      break;
    case 6:
      for (let i = -2; i < 4; i++) stamp(c, art.landmarks, 4, 0.085 * w + scroll * 0.53 + i * 909, 947, 918);
      suspension(c, w, -scroll * 0.38);
      break;
    case 9:
      mark(5, 0.82, 895, 822);
      break;
  }
  if ([0, 2, 4, 7, 9].includes(panel)) {
    const color = panel === 2 || panel === 7 ? paper : yellow;
    const r = panel === 0 || panel === 9 ? 0.66 : 0.45;
    burst(c, x - size * 0.38, y - size * 0.35, size * r, size * (r - 0.05), color, panel === 9 ? 51 : 40);
    c.save();
    c.fillStyle = art.dots;
    c.globalAlpha = 0.17;
    c.fillRect(-w, -h, w * 3, h * 3);
    c.restore();
  }
  if (panel === 4 && clear) {
    c.fillStyle = paper;
    for (const f of flecks) {
      const t = (time * 0.85 + f.a) % 1;
      const u = 0.16 * w + scroll * 0.53 + (f.b - 0.23) * t * clear * 1140;
      c.fillRect(u, 465 - 808 * t + t * t * 1340, 3 + f.c * 7, 3 + t * 24);
    }
  }
}

// Foreground decks extend independently of the camera. Only their inner
// corners are fixed, so the same pen strokes work on tall and wide pages.
export function roof(c: Ink, dots: CanvasPattern, panel: number, x: number, y: number, angle: number,
  run: number, h: number, right: boolean) {
  const steel = panel === 6 || panel === 3 || panel === 8;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  if (right) c.scale(-1, 1);
  c.fillStyle = ink;
  c.fillRect(-run, 0, run - 32, h + 300);
  const paint = steel ? red : right ? red : panel % 2 ? yellow : "#ffce96";
  c.fillStyle = paint;
  c.fillRect(-run, 105, run - 98, h + 300);
  const edge = steel ? 74 : 67;
  shape(c, [-run, 0, 0, 0, -20, edge, -run, edge], steel ? yellow : paper, 10);
  for (let i = 0; i < 12 && i * 75 < h; i++) {
    c.fillStyle = ink;
    c.fillRect(-run, 134 + i * 75, run, 8);
    for (let u = -52 - (i % 2) * 108; u > -run; u -= 216) c.fillRect(u, 134 + i * 75, 7, 79);
  }
  if (steel) {
    for (let u = 0; u < run; u += 267) {
      shape(c, [-u, 76, -u - 203, 440, -u - 260, 430, -u - 47, 76], red, 17);
      c.beginPath();
      c.arc(-u - 63, 36, 12, 0, Math.PI * 2);
      c.fillStyle = ink;
      c.fill();
    }
  }
  c.fillStyle = dots;
  c.globalAlpha = 0.51;
  c.fillRect(-run, 6, run - 22, 57);
  c.fillRect(-run, 109, run - 95, h);
  c.globalAlpha = 1;
  for (const { a, b, c: length, d } of flecks) {
    const u = -a * Math.min(run, 1670) - 52, v = 74 + b * 52;
    shape(c, [u, v, u - 3 - d * 13, v, u - length * 59 - 7, v + length * length * 131], ink);
    if (b < 0.33) shape(c, [u, 63, u - 8, 63, u + 23, 63 - length * 62], ink);
  }
  c.restore();
}

export function loosePaper(c: Ink, x: number, y: number, size: number, time: number, speed: number) {
  for (let i = 0; i < 13; i++) {
    const f = flecks[40 + i];
    const age = (f.c + time * 0.083 + speed * 0.62) % 1;
    const t = age * Math.PI * 2;
    c.save();
    c.translate(x - size * (0.47 + age * 0.68), y - size * (0.05 + f.a * 0.47 + 0.105 * Math.sin(t + i)));
    const scale = size * (0.00024 + f.b * 0.00049) * ease(Math.min(age, 1 - age) * 6);
    c.rotate(t * 1.4 + i);
    c.scale(scale, scale * Math.sin(t + i));
    c.fillStyle = paper;
    c.strokeStyle = ink;
    c.lineWidth = 5;
    const sheet = new Path2D("M-58 -65 Q-10 -37 52 -57 Q25 -19 49 56 Q-17 40 -68 71 Q-37 20 -58 -65Z");
    c.fill(sheet);
    c.stroke(sheet);
    shape(c, [45, 52, 1, 8, 39, 15], "#edb680");
    c.restore();
  }
}
