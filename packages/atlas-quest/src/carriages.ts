import { createRandom } from "@screenjoy/runtime";
import { tau } from "./paint.js";

type Canvas = CanvasRenderingContext2D;
const { sin, cos } = Math;
const random = createRandom(1930);
const dust = Array.from({ length: 84 }, () => ({
  x: random(), y: random(), z: random(), phase: random() * tau,
}));

function halo(c: Canvas, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function glints(c: Canvas, time: number, points: number[][]) {
  c.save();
  c.globalCompositeOperation = "lighter";
  points.forEach(([x, y], i) => {
    const f = Math.max(0, sin(time * 1.8 + i * 1.74)) ** 7;
    if (f < 0.03) return;
    c.globalAlpha = f;
    halo(c, x, y, 26, "#ffdc82ac");
    c.fillStyle = "#ffefbd";
    c.beginPath();
    for (let j = 0; j < 8; j++) {
      const angle = j * tau / 8 + 0.2 * sin(time);
      const r = j % 2 ? 1.8 : 18 * f;
      c.lineTo(x + r * sin(angle), y + r * cos(angle));
    }
    c.fill();
  });
  c.restore();
}

// Glass outlines follow the frames and stop short of curtains, lamps,
// parcels and other obstructions. Each side looks out in opposite directions.
const windows: Record<number, [number, number, string, string]> = {
  0: [75, 394, "M263 75L529 218Q543 228 543 266V430Q542 456 525 456L292 464L248 413L225 406Q206 325 145 333L118 346L110 284Q228 248 263 75", ""],
  1: [52, 530, "M42 69L287 188Q311 199 311 236V365L12 321Z M10 349L309 389V503Q308 540 272 546L150 547L113 459L52 440L0 441Z M412 261L473 291Q488 298 488 317V395L405 384Z M403 400L487 411V487L477 516L409 527Z",
    "M1411 365V236Q1411 208 1434 193L1672 78V321Z M1411 389L1672 349V438L1595 456L1563 547L1451 543Q1411 540 1411 505Z M1209 395L1210 313Q1210 298 1228 288L1314 253L1320 382Z M1209 411L1321 400L1316 529L1219 518Z"],
  2: [110, 519, "M37 112L139 167Q157 187 147 304L83 346L30 288Z M218 211L278 246Q298 262 280 313L212 299Z",
    "M1381 375V286Q1381 254 1402 245L1590 152L1643 255L1652 366L1384 406Z M1384 418L1653 380V443L1599 510L1518 499L1412 518L1384 523Z"],
  4: [86, 414, "", "M1399 215L1646 88V454L1515 465V500L1420 493Q1400 490 1399 456Z M1232 296L1306 257V473L1293 481L1245 474L1232 449Z M1140 333L1175 314V469L1140 473Z M1086 368L1100 359V471L1086 468Z"],
  6: [125, 430, "M119 126L186 155Q204 164 202 215L201 260L150 289L95 295L58 307Z",
    "M1497 245L1499 178Q1502 156 1525 147L1570 128L1599 211Z M1495 260L1602 225L1672 334V451L1637 546L1506 534L1494 490Z"],
  7: [30, 545, "", "M1401 234V160Q1401 133 1426 122L1598 33L1610 151Z M1400 262L1615 177L1662 375L1651 551L1412 518L1397 480Z M1196 289Q1201 251 1258 223V291L1196 315Z M1195 333L1258 308V426L1211 432V484L1195 461Z"],
  8: [178, 432, "M49 161L222 248L220 277L126 319L127 426L103 438L42 434Z M405 396L474 377V517L397 516Z M500 371L580 392V515L499 519Z",
    "M1466 246L1614 170L1629 300L1663 346V549L1468 545Z M1306 336L1416 283V518L1307 524Z M1171 376L1281 336V537L1174 532Z"],
  9: [130, 303, "M497 193L628 210Q653 216 653 250V393Q653 422 621 420H576L580 373L548 436L536 418L515 418L509 373L494 371V285L506 267L495 248Z",
    "M1204 254Q1204 213 1233 207L1257 202V421L1218 419Q1203 413 1204 377Z M1286 201L1581 135L1584 425L1435 424L1464 361L1435 351L1410 421L1372 423L1359 410L1343 425L1286 426Z"],
};

let forest: HTMLCanvasElement | undefined;
function pines() {
  if (forest) return forest;
  // Render the near forest once. A short horizontal exposure gives passing
  // treetops a soft edge even at low frame rates.
  const seed = createRandom(1897);
  forest = document.createElement("canvas");
  forest.width = 1800;
  forest.height = 425;
  const c = forest.getContext("2d")!;
  for (let i = 0; i < 37; i++) {
    const h = (0.19 + seed() ** 4 * 0.81) * 422;
    const x = 95 + seed() * 1610;
    c.fillStyle = i < 22 ? "#123360" : "#061932";
    c.beginPath();
    c.moveTo(x, 425 - h);
    for (const side of [1, -1]) {
      for (let j = 1; j <= 38; j++) {
        const f = (side > 0 ? j : 39 - j) / 38;
        c.lineTo(x + side * h * f * (0.065 + seed() * 0.16), 425 - h * (1 - f));
      }
    }
    c.fill();
  }
  return forest;
}

function landscape(c: Canvas, car: number, alps: HTMLImageElement, time: number, travel: number) {
  if (!windows[car] || !alps.naturalWidth) return;
  const [y, h, left, right] = windows[car];
  for (const side of [-1, 1]) {
    const panes = side < 0 ? left : right;
    if (!panes) continue;
    c.save();
    const glass = new Path2D(panes);
    c.clip(glass);
    c.save();
    if (side > 0) { c.translate(1672, 0); c.scale(-1, 1); }
    const w = 3 * h;
    const drift = (time * 21 + car * 237 + travel * 25 + (side > 0 ? w * 0.7 : 0)) % (w * 2);
    if (car !== 8) {
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(w * (i + i % 2) - drift, y);
        c.scale(i % 2 ? -1 : 1, 1);
        c.drawImage(alps, 0, 0, w, h);
        c.restore();
      }
    }
    for (const layer of [0, 1]) {
      const offset = (time * (layer ? 1050 : 345) + car * 181 + travel * 150 + (side > 0 ? 900 : 0)) % 1800;
      c.globalAlpha = layer ? 0.16 : 0.31;
      const size = h * (layer ? 0.95 : 0.48);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < 5; j++) {
          c.drawImage(pines(), i * 1800 - offset + j * (layer ? 9 : 3), y + h - size, 1801, size);
        }
      }
    }
    c.restore();
    const tint = c.createLinearGradient(0, y, 0, y + h);
    tint.addColorStop(0, "#071b4877");
    tint.addColorStop(0.35, "#a1d4ff12");
    tint.addColorStop(1, "#08235056");
    c.fillStyle = tint;
    c.fillRect(0, 0, 1672, 941);
    c.strokeStyle = "#09172d60";
    c.lineWidth = 9;
    c.stroke(glass);
    c.restore();
  }
}

function vapor(c: Canvas, time: number, x: number, y: number, size: number) {
  c.save();
  c.globalCompositeOperation = "screen";
  for (let i = 0; i < 34; i++) {
    const p = dust[i];
    const f = (p.x + time * 0.4) % 1;
    const wind = sin(f * 9 - time * 2.1 + p.z) * (0.04 + f * 0.13);
    c.globalAlpha = (1 - f) * 0.45;
    halo(c, x + size * (wind + (p.y - 0.5) * 0.1 + f * 0.13), y - f * size,
      (0.055 + f * 0.21) * size, "#fff5df62");
  }
  c.restore();
}

function greenhouse(c: Canvas, time: number, travel: number) {
  for (let i = 0; i < 4; i++) {
    const u = i * 4.1 + time;
    const lens = 1 / (1.5 + i * 0.25 - 0.6 * travel);
    const x = 580 + lens * (260 * sin(u * 0.7) + 85 * cos(u * 2.4) - 100);
    const y = 425 + lens * (186 * cos(u * 0.9) + 28 * sin(u * 3));
    c.save();
    c.translate(x, y);
    c.rotate(sin(u * 2) * 0.72);
    c.scale(lens * (0.14 + Math.abs(sin(12 * u))), lens);
    for (const side of [-1, 1]) {
      c.scale(side, 1);
      const wing = new Path2D("M0 0Q36 -37 30 -10Q29 0 19 4Q24 23 10 18Q3 16 0 0");
      c.fillStyle = i % 2 ? "#ffd77c" : "#ffa852";
      c.fill(wing);
      c.strokeStyle = "#281811";
      c.lineWidth = 3;
      c.stroke(wing);
      c.lineWidth = 1;
      c.stroke(new Path2D("M0 0L24 -17M0 0L19 4M0 0L15 16"));
    }
    c.restore();
  }
  for (const p of dust) {
    const x = p.x * 1600 + 40 * sin(time + p.phase);
    const y = 800 - (p.y * 660 + time * 29) % 660;
    c.globalAlpha = (0.5 + 0.49 * cos(p.phase + time * 2)) * sin((800 - y) / 660 * Math.PI);
    halo(c, x, y, 5 + p.z * 7, "#ffe784a2");
    c.fillStyle = "#fff9bd";
    c.fillRect(x - 1.4, y - 1.4, 3, 3);
  }
}

function aquarium(c: Canvas, time: number, travel: number) {
  c.save();
  c.clip(new Path2D("M118 0H467L523 110Q388 185 383 439V633H298L222 504L89 375Z M1452 136L1592 23L1667 156V465L1460 569Z"));
  for (let i = 0; i < 24; i++) {
    const p = dust[i];
    const x = ((p.x * 252 + 95 * time) % 780) - 282;
    const y = 242 + 73 * sin(x / 126 + time * 0.3) + 104 * p.y;
    const size = 0.44 + p.z * 0.48;
    c.save();
    c.translate(x, y);
    c.rotate(0.35 * cos(x / 126 + time * 0.3));
    c.scale(size, size);
    c.fillStyle = "#57bbe2";
    c.beginPath();
    c.ellipse(0, 0, 16, 5, 0, 0, tau);
    c.fill();
    c.fillStyle = "#9ee8ff";
    c.fillRect(-10, -2, 20, 1.8);
    const tail = 6 + 2 * sin(time * 17 + i);
    c.beginPath();
    c.moveTo(-11, 0);
    c.lineTo(-22, tail);
    c.lineTo(-22, -tail);
    c.fill();
    c.restore();
  }
  for (const p of dust) {
    const y = 640 - (p.y * 650 + time * (38 + p.z * 62)) % 650;
    const x = (p.x > 0.6 ? 1450 : 158) + 258 * p.x + 13 * sin(time * 2 + p.phase + y / 36);
    const r = 1 + 5 * p.z ** 2 + travel;
    c.strokeStyle = "#b3ecffa6";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.stroke();
    c.fillStyle = "#d8ffffe0";
    c.fillRect(x - r * 0.65, y - r * 0.6, r * 0.54, r * 0.34);
  }
  c.restore();
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) {
    const u = time * 1.4 + i;
    c.globalAlpha = 0.27 + 0.19 * sin(u);
    halo(c, 854 + 330 * sin(0.33 * u), 115 + 77 * cos(u), 120, "#58cdff33");
    c.save();
    c.translate(864 + 164 * sin(0.48 * u), 835 + 80 * sin(u));
    c.scale(1, 0.23);
    halo(c, 0, 0, 91, "#66ccff8e");
    c.restore();
  }
}

function mail(c: Canvas, time: number, travel: number) {
  // A letter slips off the sorting rack. Pitch, roll and drag alternate
  // as it falls onto the pile. The far clip keeps it behind the lamp.
  const f = (time * 0.28) % 1;
  const lens = 1 / (1.28 - 0.27 * travel - f * 0.24);
  const x = 390 + (100 - 144 * f + sin(f * 14) * 60) * lens;
  const y = 130 + 631 * f ** 1.16;
  c.save();
  c.translate(x, y);
  c.rotate(0.65 * sin(15 * f) - 0.27);
  c.scale(lens * (0.58 + f), lens * (0.52 + 0.36 * cos(f * 22)));
  c.globalAlpha = Math.min(1, 10 * f, (1 - f) * 10);
  const paper = c.createLinearGradient(-50, -30, 50, 30);
  paper.addColorStop(0, "#ffedcc");
  paper.addColorStop(1, "#c69262");
  c.fillStyle = paper;
  c.fillRect(-55, -34, 110, 68);
  for (let i = 0; i < 14; i++) {
    c.fillStyle = i % 2 ? "#922716" : "#163a64";
    for (const side of [-1, 1]) c.fillRect(-53 + 8 * i, side * 30 - 2, 4, 4);
  }
  c.strokeStyle = "#926037";
  c.lineWidth = 1.5;
  c.stroke(new Path2D("M-54 -33L0 10L54 -33M-54 33L-12 1M54 33L12 1"));
  c.fillStyle = "#972812";
  c.beginPath();
  c.arc(0, 9, 7, 0, tau);
  c.fill();
  c.restore();
}

function cinema(c: Canvas, image: HTMLImageElement, time: number) {
  // Rotate each reel in its own oblique plane, around the spindle.
  for (const [x, y, rx, ry] of [[190, 164, 66, 159], [211, 615, 52, 153]]) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    c.beginPath();
    c.arc(0, 0, 0.965, 0, tau);
    c.clip();
    c.rotate(time * 2.7);
    c.drawImage(image, x - rx, y - ry, 2 * rx, 2 * ry, -1, -1, 2, 2);
    c.restore();
  }
  c.save();
  c.clip(new Path2D("M280 135L642 300V524L276 544Z"));
  c.fillStyle = "#fffde2";
  // Canvas ignores invalid alpha assignments. Keep the light between
  // 1.2% and 5.2% across the entire cycle, with no abrupt frame changes.
  c.globalAlpha = 0.032 + 0.012 * sin(time * 6.4) + 0.008 * sin(time * 10.1);
  c.fillRect(272, 120, 400, 440);
  c.globalAlpha = 0.27;
  for (const m of dust) {
    c.fillRect(m.x * 390 + 267, 108 + (m.y * 440 + time * 67) % 440, 2.5, 3);
  }
  // A tiny silent-film airship crosses the moon.
  c.translate(650 - (time * 42) % 436, 281 + 19 * sin(time * 0.6));
  c.globalAlpha = 0.84;
  c.fillStyle = "#28282b";
  c.fill(new Path2D("M-46 0Q-34 -18 24 -6L37 -16L35 0L37 10L25 5Q4 13 -31 8Z M-23 7L-18 14H-4L0 6Z"));
  c.restore();
  c.globalCompositeOperation = "lighter";
  halo(c, 218, 374, 98 + 18 * sin(time * 31), "#eff9ff73");
}

function ballroom(c: Canvas, time: number, travel: number) {
  glints(c, time, [[742, 76], [920, 158], [217, 457], [174, 707], [837, 267], [824, 106], [480, 306]]);
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const x of [196, 210, 232, 260, 268]) {
    const y = x === 232 ? 306 : 327;
    halo(c, x + 2 * cos(time * 8 + x), y, 24 + 7 * sin(x + time * 7), "#ff982073");
  }
  c.restore();
  for (let i = 0; i < 18; i++) {
    const p = dust[i];
    const f = (time * 0.12 + p.x) % 1;
    const z = 1.8 + p.z * 2.1 - 0.8 * travel;
    c.save();
    c.translate(460 + (p.y * 1230 - 530 + 165 * sin(f * 12 + i)) / z, 36 + 875 * f);
    c.scale(2 / z, 2 / z);
    c.globalAlpha = Math.min(1, f * 12, (1 - f) * 10);
    c.rotate(time * 1.7 + p.phase);
    c.scale(0.25 + sin(time * 3 + i), 1);
    c.fillStyle = i % 2 ? "#da6f67" : "#fdc8a6";
    c.fill(new Path2D("M0 -14Q23 0 5 11Q-16 12 -10 -4Z"));
    c.restore();
  }
}

function workshop(c: Canvas, image: HTMLImageElement, time: number) {
  // The dark recess is stationary. Suspend the brass bob from the
  // clock's centre and leave the glass reflections in front of it.
  c.save();
  c.clip(new Path2D("M116 279L260 293V602L175 622L117 607Z"));
  const recess = c.createLinearGradient(117, 0, 260, 0);
  recess.addColorStop(0, "#241104");
  recess.addColorStop(0.5, "#0f0804");
  recess.addColorStop(1, "#331c10");
  c.fillStyle = recess;
  c.fillRect(117, 278, 146, 350);
  c.translate(189, 155);
  c.rotate(sin(time * Math.PI) * 0.09);
  c.drawImage(image, 181, 272, 15, 349, -8, 117, 15, 349);
  c.beginPath();
  c.ellipse(-6, 372, 50, 70, 0.17, 0, tau);
  c.clip();
  c.drawImage(image, -189, -155);
  c.restore();
  c.strokeStyle = "#8d2818";
  c.lineWidth = 2.4;
  const angle = Math.floor(time) * tau / 60 + 1.1;
  c.beginPath();
  c.moveTo(204, 135);
  c.lineTo(204 + 67 * sin(angle), 135 - 111 * cos(angle));
  c.stroke();
  glints(c, time, [[326, 282], [517, 216], [491, 417], [398, 670], [188, 100]]);
}

function dome(c: Canvas, time: number) {
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 18; i++) {
    const x = 191 + i * 78;
    const y = 115 + 84 * sin(x / 269 - time * 0.56);
    c.save();
    c.translate(x, y);
    c.rotate(0.41 * cos(x / 216 + time * 0.51));
    c.scale(0.68, 1.4);
    halo(c, 0, 0, 112, "#30ffb42a");
    c.restore();
  }
  const f = (time + 2) % 6;
  if (f < 1.2) {
    const x = 900 - f * 431, y = 48 + f * 106;
    c.globalAlpha = sin(f * Math.PI / 1.2);
    const trail = c.createLinearGradient(x, y, x + 240, y - 59);
    trail.addColorStop(0, "#fffebf");
    trail.addColorStop(1, "#cbefff00");
    c.strokeStyle = trail;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 240, y - 59);
    c.stroke();
    halo(c, x, y, 19, "#e5fcffdd");
  }
}

function engine(c: Canvas, time: number) {
  vapor(c, time * 1.8, 545, 733, 283);
  c.globalCompositeOperation = "lighter";
  halo(c, 205, 718, 230 + 64 * sin(9 * time) + 24 * sin(22 * time), "#ff5b069c");
  for (const p of dust) {
    const f = (p.x + time * (0.41 + p.z)) % 1;
    const x = 98 + 197 * p.y + f * 84 * sin(time + p.phase);
    const y = 831 - f * (240 + 407 * p.z);
    c.globalAlpha = 1 - f;
    c.fillStyle = "#ffb343";
    c.fillRect(x, y, 2.5, p.z * 11);
    halo(c, x, y, 14, "#ff65116e");
  }
}

export function atmosphere(c: Canvas, car: number, image: HTMLImageElement, alps: HTMLImageElement, time: number, travel: number) {
  c.save();
  landscape(c, car, alps, time, travel);
  switch (car) {
    case 0:
      glints(c, time, [[656, 17], [965, 65], [498, 47], [741, 177], [809, 75], [685, 799], [564, 749], [694, 677], [734, 815]]);
      halo(c, 241, 469, 184 + 18 * sin(time * 3), "#ff97082b");
      break;
    case 1:
      vapor(c, time, 304, 774, 153);
      glints(c, time, [[317, 777], [513, 452], [460, 559], [615, 516]]);
      break;
    case 2: greenhouse(c, time, travel); break;
    case 3: aquarium(c, time, travel); break;
    case 4: mail(c, time, travel); break;
    case 5: cinema(c, image, time); break;
    case 6: ballroom(c, time, travel); break;
    case 7: workshop(c, image, time); break;
    case 8: dome(c, time); break;
    case 9: engine(c, time); break;
  }
  c.restore();
}
