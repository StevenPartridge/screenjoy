import { createRandom } from "@screenjoy/runtime";
import { ease } from "./journey.js";
import { tau } from "./paint.js";

export const ice = "#a5dbff", blue = "#629fda", dim = "#365680", dark = "#111f38";
export const gold = "#ffcc72", peach = "#ffb583", rose = "#ff9289", lilac = "#c9a3ef", iris = "#969af6";
export const digits = (i: number) => String(i).padStart(2, "0");
const white = "#f4fcff", hot = "#ff9855", black = "#000";

export class Plot {
  constructor(readonly c: CanvasRenderingContext2D, readonly time: number, readonly on: boolean, readonly run: number) {}

  box(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color;
    this.c.fillRect(x, y, w, h);
  }

  path(d: string, color: string, width = 0) {
    const c = this.c;
    const shape = new Path2D(d);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke(shape);
    } else {
      c.fillStyle = color;
      c.fill(shape);
    }
  }

  oval(x: number, y: number, r: number, color: string, width = 0, ry = r, angle = 0) {
    const c = this.c;
    c.beginPath();
    c.ellipse(x, y, r, ry, angle, 0, tau);
    if (width) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }

  text(str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left", squeeze = 0.56) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(size * squeeze / 100, size / 100);
    c.font = "bold 100px Arial, Helvetica, sans-serif";
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.fillText(str, 0, 35);
    c.restore();
  }

  leader(name: string, x: number, y: number, end: number, up: boolean, right = false) {
    const line = up ? 34 : 348;
    const knee = end + (right ? -22 : 22);
    this.path(`M${x} ${y}V${line + (up ? 22 : -22)}L${knee} ${line}H${end}`, blue, 1.6);
    this.oval(x, y, 4.5, gold);
    this.text(name, knee, line + (up ? -13 : 13), 21, gold, right ? "right" : "left");
  }

  // Current travels along each conductor independently. Short packets
  // trace the actual routed path, including its elbows.
  conduit(d: string, color: string, width: number, offset = 0) {
    const c = this.c;
    this.path(d, color, width);
    c.save();
    c.setLineDash([17, 109]);
    c.lineDashOffset = offset - this.time * (this.on ? 76 : 29) - this.run * 330;
    this.path(d, white, width);
    c.restore();
  }
}

const hull = "M34 195Q40 178 109 157L187 137L198 129L245 126L270 107L313 101L322 91L378 91L399 108L509 112L558 133L641 133L722 159L729 172H774V219L711 221L670 236L522 246L429 284L322 284L270 260L162 247L96 225L45 214Z";
const wing = "M520 146L646 64H614L599 57L615 37H825L875 54V89H702L615 158Z";
const keel = "M505 233L660 315H836L874 304V276H713L646 225Z";

function engine(p: Plot, x: number, y: number) {
  const { c, on, run, time } = p;
  c.save();
  c.translate(x, y);
  const glow = 0.5 + Math.sin(time * 3) * .14 + run * .3;
  for (let i = 0; i < 3; i++) {
    const dy = -13 + i * 13;
    p.path(`M-20 ${dy - 3}l19 -3v12l-19 -3Z`, blue);
    p.box(-16, dy - 2, 18, 4, on ? gold : ice);
    for (let j = 0; j < 3; j++) {
      p.box(4, dy - 4 + j * 3.3, (on ? 27 + run * 39 : 9) * glow * (j === 1 ? 1.4 : 1), 2, on ? gold : blue);
    }
  }
  c.restore();
}

function vessel(p: Plot) {
  const { c, time, on, run } = p;
  const power = on ? gold : blue;
  const cells = createRandom(2364);
  c.save();
  c.translate(-20 * ease((run - .5) * 2), 0);
  for (const skin of [wing, keel, hull]) {
    p.path(skin, dark);
    p.path(skin, ice, 3.4);
  }
  // Deck plans are clipped to the inner pressure hull, leaving the
  // external gantries and fins free of rooms.
  c.save();
  c.clip(new Path2D(hull));
  for (let i = 0; i < 12; i++) {
    const y = 94 + 16 * i;
    p.box(20, y, 768, 1.7, blue);
    let x = 25;
    while (x < 780) {
      const w = 12 + Math.floor(cells() * 30);
      p.box(x, y, 1.6, 16, ice);
      p.box(x + 3, y + 3, w - 5, 11, cells() < .15 ? dim : "#07111d");
      if (cells() < .77) {
        const lit = cells() < (on ? .83 : .19);
        p.box(x + 4, y + 9, w * .44, 4, lit ? gold : dim);
        p.box(x + 4, y + 6, 4, 3, lit ? peach : blue);
        if (w > 20) p.box(x + w - 9, y + 5, 5, 8, lit ? rose : blue);
      }
      x += w;
    }
  }
  for (const x of [168, 275, 352, 405, 544, 634]) {
    p.box(x - 4, 85, 9, 199, black);
    p.box(x - 2, 85, 4, 199, dim);
    p.box(x - 3, 185 + Math.sin(x + time * .73) * (x === 352 ? 78 : 40), 7, 14, white);
  }
  p.path(hull, ice, 7);
  p.path(hull, dim, 2);
  c.restore();
  // Dorsal and ventral accelerator banks.
  for (const [x, y, n] of [[630, 43, 15], [688, 281, 11]]) {
    p.box(x, y, n * 12 + 36, 28, black);
    for (let i = 0; i < n; i++) {
      const lit = (Math.floor(time * (on ? 8 : 2)) + n - i) % n < 3;
      p.box(x + i * 12, y + 2, 9, 24, lit ? ice : on ? gold : iris);
      p.box(x + i * 12, y + 7, 9, 14, dark);
    }
    p.conduit(`M${x} ${y + 14}h${n * 12 + 35}`, on ? hot : ice, 6, y);
    engine(p, x + n * 12 + 52, y + 14);
  }
  p.path("M603 156L696 78H870M628 213L710 270H830M327 91V78H360L378 91M334 79V57M344 78V66M230 127L241 107H264", ice, 2.5);
  p.path("M395 195H75L51 204M209 195V141H289M422 194V254H301M477 195H751", black, 11);
  p.conduit("M466 193H75L51 204M209 195V141H289M422 194V254H301", power, 4);
  p.conduit("M465 194H751M515 194L680 57H721M520 200L710 295H740", power, 7, 49);
  p.conduit("M467 185H513L671 56M466 208H515L688 298", rose, 3, 25);
  // Survey dome, skiff hangar, spine reactor and flywheel.
  p.path("M43 192L89 170V214L43 206Z", black);
  for (let i = 0; i < 5; i++) p.oval(85 - i * 7, 195, 3, on ? gold : ice, 1.6, 18 - i * 2);
  p.box(286, 148, 61, 38, black);
  p.path("M290 176H342M290 181H342M294 170L304 164L319 163L323 158L337 159L333 166L342 171Z", ice, 2.2);
  p.box(450, 121, 36, 122, black);
  for (let i = 0; i < 11; i++) {
    p.box(453, 125 + i * 10, 30, 7, i % 2 ? blue : ice);
    p.box(457, 125 + i * 10, 22, 7, i % 2 ? black : dim);
  }
  p.conduit("M468 125V237", on ? gold : rose, 9);
  p.oval(468, 194, 20, black);
  p.oval(468, 194, 18, ice, 3);
  p.oval(468, 194, 12, on ? hot : rose);
  p.oval(468, 194, 4 + 2 * Math.sin(time * 3), white);
  for (let i = 0; i < 4; i++) {
    p.oval(562 + 18 * i, 163, 8, black, 0, 20);
    p.oval(562 + 18 * i, 163, 6, i % 2 ? lilac : iris, 3, 17);
    p.box(559 + 18 * i, 172, 6, -13 - 6 * Math.sin(i + time), power);
  }
  p.oval(684, 191, 32, black);
  for (const r of [8, 18, 29]) p.oval(684, 191, r, ice, 2);
  for (let i = 0; i < 16; i++) {
    const a = time * (on ? .84 : .2) + tau * i / 16;
    p.oval(684 + Math.cos(a) * 23, 191 + Math.sin(a) * 23, 3.2, i % 2 ? power : rose);
  }
  engine(p, 780, 195);
  p.path("M146 243L194 258H241L280 273M324 290H409M383 291V313M667 41L695 25H772L797 37", blue, 2.5);
  p.box(330, 81, 30, 7, gold);
  if (run < .55) {
    p.leader("01   BRIDGE", 334, 76, 273, true, true);
    p.leader("08   FUSION CORE", 468, 117, 509, true);
    p.leader("12   SURVEY BAY", 173, 249, 121, false, true);
    p.leader("16   SONAR", 384, 313, 438, false);
    p.leader("21   ACCELERATOR", 790, 317, 732, false, true);
  }
  c.restore();
}


// All plots share a 940 × 382 drawing surface. Distances, rotations
// and phases are functions of the game clock, so pausing freezes them.
function field(p: Plot, seed: number, count = 135) {
  const random = createRandom(seed);
  for (let i = 0; i < count; i++) {
    const x = random() * 910 + 15, y = random() * 350 + 16;
    const r = 1.1 + random() ** 5 * 2.1;
    p.oval(x, y, r, i % 3 === 0 ? blue : dim);
    if (r > 2.5) p.box(x - 5, y - .8, 10, 1.6, ice);
  }
}

function target(p: Plot, x: number, y: number, r: number, color: string) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 4; i++) {
    p.path(`M${-r} ${-r * .46}V${-r}H${-r * .46}`, color, 3);
    p.box(-r - 8, -1, 15, 2, color);
    c.rotate(tau / 4);
  }
  c.restore();
}

function scout(p: Plot, x: number, y: number, angle: number, size: number) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  p.path("M-34 -18H-10L7 -9L35 0L7 9L-10 18H-34L-18 10V-10Z", black);
  p.path("M-34 -18H-10L7 -9L35 0L7 9L-10 18H-34L-18 10V-10Z", ice, 3);
  p.path("M-24 0H29M-10 -9L19 0L-10 9Z", blue, 3);
  p.path("M-38 -15H-12M-38 15H-12M-31 0H-12", gold, 5);
  c.restore();
}

function globe(p: Plot, x: number, y: number, r: number, angle: number) {
  const { c, time } = p;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  p.oval(0, 0, r, "#081427");
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * (i / 12 + time * .009);
    p.oval(0, 0, Math.abs(r * Math.sin(a)), dim, 1.6, r);
  }
  for (let i = -7; i <= 7; i++) {
    const dy = r * Math.sin(i * .195);
    const half = r * Math.cos(i * .195);
    p.box(-half, dy, half * 2, i === 0 ? 2.5 : 1.3, i === 0 ? ice : blue);
  }
  p.oval(0, 0, r, ice, 3);
  c.restore();
}

function orbit(p: Plot) {
  const { c, time, on, run } = p;
  const burn = ease(run * 1.12);
  field(p, 49);
  for (let i = 0; i < 3; i++) {
    const x = 327 + i * 46, y = 204 - i * 9, rx = 247 + i * 78, ry = 101 + i * 20;
    p.oval(x, y, rx, [iris, dim, blue][i], i ? 2 : 3, ry, -.22);
    const a = time * (.16 - i * .042) + i * 2.5 + .42;
    const dx = Math.cos(a) * rx, dy = Math.sin(a) * ry;
    p.oval(x + dx * .976 + dy * .218, y - dx * .218 + dy * .976, 6 + i * 2, [ice, lilac, rose][i]);
  }
  globe(p, 293, 198, 121, -.29);
  c.save();
  c.translate(293, 198);
  c.rotate(-.22);
  for (const r of [176, 185, 192, 202]) {
    c.beginPath();
    c.ellipse(0, 0, r, r * .28, 0, 0, Math.PI);
    c.lineWidth = r === 185 ? 6 : 2;
    c.strokeStyle = r > 190 ? peach : gold;
    c.stroke();
  }
  c.restore();
  p.text("ORIGIN   /   MERIDIAN", 18, 21, 23, gold);
  p.text("02-40", 18, 47, 20, iris);
  p.text("APOAPSIS", 917, 331, 21, lilac, "right");
  p.text(Math.round(3860 + 31768 * burn) + " KM", 917, 358, 33, ice, "right");
  const course = "M132 312Q354 385 548 202T866 66";
  c.save();
  if (!on) c.setLineDash([11, 9]);
  p.conduit(course, on ? gold : rose, on ? 6 : 3);
  c.restore();
  // Follow the two quadratic arcs, preserving the shared tangent.
  const v = burn < .5 ? burn * 2 : burn * 2 - 1, s = 1 - v;
  const x = burn < .5 ? 132 * s * s + 708 * s * v + 548 * v * v : 548 * s * s + 1484 * s * v + 866 * v * v;
  const y = burn < .5 ? 312 * s * s + 770 * s * v + 202 * v * v : 202 * s * s + 38 * s * v + 66 * v * v;
  target(p, 867, 66, 29, on ? ice : rose);
  scout(p, x, y, .31 - 1.08 * Math.sin(burn * Math.PI), 1);
}

function signal(p: Plot) {
  const { c, time, on, run } = p;
  const lock = on ? 1 : .5 + .25 * Math.sin(time);
  const carrier = on ? gold : ice;
  for (let i = 0; i < 5; i++) p.box(18, 43 + i * 50, 702, 1, dim);
  for (let i = 0; i <= 28; i++) p.box(18 + i * 25, 36, 1, 218, i % 4 ? dark : dim);
  const cursor = on ? 473 + ease(run) * 214 : 351 + Math.sin(time * .68) * 141;
  p.box(cursor - 36, 37, 72, 216, on ? "#51322c" : "#1c2652");
  for (let j = 0; j < 3; j++) {
    c.beginPath();
    for (let i = 0; i <= 700; i++) {
      const a = i / 43 - time * .7;
      const shape = Math.sin(a * 1.37) * Math.cos(a * .53);
      const peak = Math.exp(-((i - 455) ** 2) / 1200);
      const gain = (42 + 52 * peak) * Math.sin(a * (4.1 + .53 * j) + j * 2.7);
      c.lineTo(i + 18, 143 + (j === 2 ? gain : shape * 94) * (1 - (2 - j) * .32) + (j - 1) * 32);
    }
    c.strokeStyle = [iris, rose, carrier][j];
    c.lineWidth = j === 2 ? 4 : 2.6;
    c.stroke();
  }
  p.box(cursor - 1, 26, 2, 247, gold);
  p.path(`M${cursor - 9} 24h18l-9 14ZM${cursor - 9} 273h18l-9 -14Z`, gold);
  for (let i = 0; i < 116; i++) {
    const k = i * .52 + time * .5;
    const amp = 44 * Math.abs(Math.cos(k) * Math.sin(k * .31)) + 34 * Math.exp(-((i - 75) ** 2) / 31) + 8;
    p.box(18 + 6 * i, 356, 4, -amp, i < 116 * run ? gold : i % 8 ? blue : ice);
  }
  p.text("HYDROPHONE   03", 18, 14, 20, gold);
  p.text("HZ × 10³", 719, 14, 20, ice, "right");
  for (let i = 0; i < 3; i++) {
    const k = 64 + 118 * i;
    const r = 46;
    p.oval(833, k, r, blue, 2);
    p.box(775, k, 116, 1, dim);
    p.box(833, k - 55, 1, 110, dim);
    c.beginPath();
    for (let j = 0; j <= 240; j++) {
      const a = j * tau / 240;
      c.lineTo(833 + Math.sin(a * (3 + i)) * r * .83, k + Math.cos(2 * a + lock * 3 + run * 3) * r * .83);
    }
    c.lineWidth = 2.4;
    c.strokeStyle = [rose, lilac, carrier][i];
    c.stroke();
  }
}

function reactor(p: Plot) {
  const { c, time, on, run } = p;
  const fire = on ? gold : rose;
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) { c.translate(940, 382); c.rotate(Math.PI); }
    const jacket = "M344 8H596L547 47V112L521 147H419L393 112V47Z";
    p.path(jacket, dark);
    p.path(jacket, ice, 3);
    p.path("M441 136L435 35H505L499 136Z", black);
    p.box(459, 13, 22, 147, fire);
    for (let j = 0; j < 9; j++) {
      const y = 27 + j * 13;
      const length = j === 0 ? 118 : 88 - Math.max(0, j - 6) * 8;
      const hot = (j + 9 - Math.floor(time * (on ? 5 : 2) + run * 24) % 9) % 9;
      p.box(470 - length, y, length * 2, 8, hot < 2 ? fire : blue);
      p.box(417, y + 1, 106, 6, hot < 2 ? white : dark);
      p.box(452, y, 36, 8, hot < 2 ? white : ice);
    }
    p.path("M18 201H167L219 149H302L346 191H408", dim, 28);
    p.conduit("M18 201H167L219 149H302L346 191H408", on ? gold : ice, 9);
    for (let j = 0; j < 6; j++) {
      p.box(32 + j * 23, 171, 13, 60, blue);
      p.box(34 + j * 23, 181, 9, 40, dark);
    }
    for (let j = 0; j < 3; j++) {
      const y = 37 + j * 29;
      p.path(`M45 ${y}h190l53 54h39l39 -39h35`, j === 0 ? iris : dim, 2);
      p.oval(46, y, 6, fire);
      p.box(60, y - 5, 86 + 47 * Math.sin(time * .7 + j), 10, j === 1 ? lilac : ice);
    }
    for (let j = 0; j < 5; j++) {
      p.oval(216 + j * 23, 270, 9, blue, 3, 58);
      p.box(212 + j * 23, 316, 8, -80 + 8 * Math.cos(time + j), fire);
    }
    p.path("M205 232H176L130 278H36M311 274H350L381 305H395", ice, 2);
    c.restore();
  }
  p.oval(470, 191, 80, black);
  for (let i = 0; i < 5; i++) {
    const angle = time * .45 * (i % 2 ? 1 : -1) + i + run * 4;
    p.oval(470, 191, 75, i === 2 ? fire : ice, 2.5, 50, angle);
    p.oval(470 + 75 * Math.cos(angle), 191 + 75 * Math.sin(angle), 6, gold);
  }
  p.oval(470, 191, 32 + run * 11, fire);
  p.oval(470, 191, 16 + 3 * Math.sin(time * 3) + run * 16, white);
  p.text("01  /  INJECTION", 28, 307, 22, peach);
  p.text("02  /  EXHAUST", 910, 76, 22, peach, "right");
}

function star(p: Plot, x: number, y: number, r: number, color: string) {
  p.path(`M${x} ${y - r}l${r * .24} ${r * .76}l${r * .76} ${r * .24}l${-r * .76} ${r * .24}L${x} ${y + r}l${-r * .24} ${-r * .76}L${x - r} ${y}l${r * .76} ${-r * .24}Z`, color);
  p.oval(x, y, r * .21, white);
}

function chart(p: Plot) {
  const { c, time, on, run } = p;
  field(p, 51, 215);
  const course = [[88, 214], [260, 116], [385, 248], [555, 73], [706, 182], [859, 108]];
  const names = ["MEROPE", "MAIA", "ATLAS", "ELECTRA", "TAYGETA", "ALCYONE"];
  // Isometric reference mesh with drop lines to show relative altitude.
  for (let i = 0; i < 15; i++) {
    const x = 34 + i * 35, y = 241 - i * 9;
    p.path(`M${x} ${y}l379 125`, dim, i % 7 ? 1 : 2);
    p.path(`M${34 + 27 * i} ${241 + 9 * i}l490 -126`, dim, i % 7 ? 1 : 2);
  }
  const random = createRandom(47);
  for (let i = 0; i < 33; i++) {
    const x = random() * 653 + 139, y = random() * 250 + 48;
    star(p, x, y, 4.5 + 2.5 * Math.cos(time + i), i % 4 ? blue : gold);
  }
  const path = "M" + course.map(v => v.join(" ")).join("L");
  c.save();
  if (!on) c.setLineDash([10, 7]);
  p.path(path, on ? gold : iris, on ? 5 : 3);
  c.restore();
  const t = Math.min(4.999, ease(run * 1.14) * 5);
  for (let i = 0; i < course.length; i++) {
    const [x, y] = course[i];
    const leg = [33, 136, 62, 123, 61, 123][i];
    const ink = i <= t ? gold : ice;
    p.box(x, y, 2, leg, blue);
    p.oval(x, y + leg, 15, blue, 2, 6);
    p.oval(x, y, 19, black);
    p.oval(x, y, 20, ink, 2);
    star(p, x, y, 16, ink);
    p.text(names[i], x, y - 49, 21, ink, "center");
  }
  const [x, y] = course[Math.floor(t)], [ex, ey] = course[Math.floor(t) + 1];
  scout(p, x + (ex - x) * (t % 1), y + (ey - y) * (t % 1), Math.atan2(ey - y, ex - x), .85);
  target(p, 859, 108, 31, on ? gold : rose);
  p.text("M 45    /    PLEIADES", 12, 21, 26, lilac);
  p.text("VECTOR  " + (Math.floor(t) + 1) + "   /   05", 915, 350, 24, gold, "right");
}

function relay(p: Plot) {
  const { c, time, on, run } = p;
  field(p, 936);
  // Rotate the truss, antenna bowl, receiver and wave fronts about the
  // same gimbal so the focus stays on the actual transmitter.
  c.save();
  c.translate(250, 210);
  c.rotate(on ? -.117 : -.04 + Math.cos(time * .38) * .085);
  c.scale(.92, .92);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) c.scale(1, -1);
    p.path("M-108 15L-89 121H-68L-56 20", ice, 4);
    for (let j = 0; j < 6; j++) {
      const y = 38 + j * 16;
      p.path(`M-149 ${y}h137v13h-137Z`, blue, 2);
      for (let k = 0; k < 10; k++) p.box(-145 + k * 13.2, y + 3, 10, 7, (k + j) % 4 ? dim : iris);
    }
    p.path("M-9 0L137 0L87 112ZM18 1L99 76M76 1L99 76", dim, 3);
    c.restore();
  }
  p.path("M-181 -19H-24V19H-181L-155 0Z", dark);
  p.path("M-181 -19H-24V19H-181L-155 0ZM-36 -40H0V40H-36Z", ice, 3);
  p.conduit("M-150 0H142", on ? gold : rose, 7);
  for (let i = 0; i < 10; i++) p.box(-140 + 10 * i, -14, 5, 28, i % 3 ? blue : ice);
  const shell = "M115 -162Q-121 0 115 162C174 162 174 -162 115 -162Z";
  p.path(shell, dark);
  p.path(shell, ice, 3.5);
  for (let i = -8; i <= 8; i++) {
    const y = i * 20;
    p.path(`M-2 0Q28 ${y * .9} 115 ${y}`, blue, 1.5);
  }
  for (let j = 1; j < 6; j++) {
    const y = j * 27, x = 115 * (j / 6) ** 2;
    p.path(`M${x} ${-y}Q${-x} 0 ${x} ${y}`, ice, 1.6);
  }
  p.oval(115, 0, 43, blue, 3, 162);
  p.path("M115 -158L226 0L115 158M115 0H226M153 -69L226 0L153 69", peach, 3);
  p.oval(224, 0, 13, gold);
  p.box(222, -6, 34, 12, ice);
  for (let i = 0; i < 6; i++) {
    const x = 278 + i * 39 + (on ? 46 * run : 0);
    const h = 24 + 21 * i;
    const hot = Math.floor(time * .9 + 14 * run) % 6 === i;
    p.path(`M${x} ${-h}q${h * .55} ${h} 0 ${h * 2}`, hot ? white : on ? gold : iris, hot ? 6 : 3);
  }
  c.restore();
  const distance = ease(run);
  p.oval(855, 139, 39, dark);
  p.oval(855, 139, 39, ice, 2.8);
  star(p, 855, 139, 33, gold);
  target(p, 855, 139, 52, on ? gold : blue);
  if (on) p.conduit(`M481 183L${481 + 374 * distance} ${183 - 44 * distance}`, white, 4);
  p.text("RELAY   071-A", 21, 33, 27, gold);
  p.text("BEARING   /   " + (on ? "081.4" : (74 + Math.sin(time * .38) * 4).toFixed(1)), 909, 301, 25, ice, "right");
  for (let i = 0; i < 41; i++) {
    const h = i % 5 === 0 ? 21 : 8;
    p.box(505 + i * 10, 359 - h, 3.5, h, blue);
  }
  p.box(700 + (on ? 0 : Math.cos(time * .38) * 77), 328, 10, 34, gold);
}

function terrain(p: Plot) {
  const { c, on, time, run } = p;
  const cursor = on ? 219 + ease(run) * 190 : 273 + Math.sin(time * .65) * 76;
  globe(p, 245, 191, 170, .24);
  c.save();
  c.beginPath();
  c.arc(245, 191, 169, 0, tau);
  c.clip();
  const shapes = [
    "M61 161Q117 113 148 130T196 87Q187 55 223 52L204 15H47Z",
    "M400 94Q326 61 321 101T286 132Q245 147 280 176L309 180Q347 154 350 210T406 223L452 186Z",
    "M64 172Q138 135 182 206Q241 209 205 259Q164 292 213 322L151 379H43Z",
    "M250 380Q269 332 340 315L384 290L452 383Z",
  ];
  c.translate(Math.sin(time * .12) * 9, 0);
  for (const d of shapes) {
    p.path(d, "#254774");
    for (const size of [32, 23, 14, 7, 2]) {
      p.path(d, size === 2 ? ice : size % 2 ? dim : blue, size);
    }
  }
  c.restore();
  p.oval(245, 191, 171, ice, 3);
  const half = Math.sqrt(170 ** 2 - (245 - cursor) ** 2);
  p.box(cursor, 191 - half, 3.5, half * 2, gold);
  target(p, 224, 174, 29, on ? gold : rose);
  p.path("M254 145L433 58H492M254 203L433 320H492", peach, 2);
  for (let i = 0; i < 5; i++) {
    p.box(497 + 102 * i, 59, 1.5, 260, dim);
    p.box(497, 59 + 65 * i, 408, 1, dim);
  }
  // Bathymetry of the contact, with two ridges and an island chain.
  for (let j = 0; j < 19; j++) {
    c.beginPath();
    for (let i = 0; i <= 120; i++) {
      const x = i / 120, y = j / 19;
      const dx = Math.cos(x * 14 + y * 7);
      const height = Math.exp(-((x - .34) ** 2 + (y - .51) ** 2) * 21) * 131 +
        Math.exp(-((x - .76) ** 2 + (y - .37) ** 2) * 32) * 94 + dx * 7;
      c.lineTo(498 + x * 350 + y * 62, 153 + y * 174 - height);
    }
    c.strokeStyle = j <= run * 18 || (on && j === 10) ? gold : j % 4 ? blue : ice;
    c.lineWidth = j % 4 ? 1.8 : 3;
    c.stroke();
  }
  p.text("PELAGOS", 16, 24, 27, gold);
  p.text("BASIN   /   16.08 N   47.31 W", 497, 28, 21, iris);
  p.text("DEPTH    3260 M", 909, 361, 24, ice, "right");
  if (on) {
    const x = 596 + run * 173;
    target(p, x, 237, 33, gold);
    p.path(`M${x - 25} 232q19 -13 38 4l13 -5l-3 9l-11 1q-31 10 -37 -9`, gold);
  }
}

function debris(p: Plot) {
  const { c, time, on, run } = p;
  const random = createRandom(642);
  field(p, 238);
  for (let i = 0; i < 18; i++) {
    const x = 374 + random() * 499, y = 60 + random() * 257;
    const r = i === 0 ? 56 : 12 + random() * 28;
    const dy = i === 0 || y < 191 ? -1 : 1;
    const rockX = (i === 0 ? 479 : x) + Math.cos(time * .28 + i) * 9 - 63 * run;
    const rockY = (i === 0 ? 181 : y) + Math.sin(time * .31 + i) * 7 + dy * ease(run * 1.43) * (124 + 98 * random());
    c.save();
    c.translate(rockX, rockY);
    c.rotate(time * .043 * dy + run * dy * .67);
    c.scale(r / 40, r / 40);
    const color = i < 3 ? rose : i % 2 ? iris : blue;
    const points = Array.from({ length: 9 }, (_, j) => {
      const a = tau * j / 9, d = 27 + random() * 18;
      return [d * Math.cos(a), d * Math.sin(a)].join(" ");
    });
    const d = "M" + points.join("L") + "Z";
    p.path(d, dark);
    p.path(d, color, 2.5);
    p.path(`M${points[0]}L16 -7L-4 17L-26 1L-10 -21L16 -7L${points[7]}M-4 17L${points[2]}M-26 1L${points[5]}M-10 -21L${points[6]}`, color, 1.6);
    c.restore();
    if (!i && run < .24) target(p, rockX, rockY, 65, on ? gold : rose);
  }
  const dx = ease((run - .38) / .6) * 572;
  c.save();
  c.translate(152 + dx, 191);
  for (let i = 0; i < 5; i++) {
    const r = 131 + i * 15;
    c.beginPath();
    c.arc(0, 0, r, -1.19, 1.19);
    c.lineWidth = i === 3 ? 5 : 2;
    c.strokeStyle = on ? i === 3 ? gold : ice : i === 3 ? blue : dim;
    c.stroke();
  }
  for (let j = -3; j <= 3; j++) {
    const a = .32 * j;
    p.path(`M43 0L${174 * Math.cos(a)} ${174 * Math.sin(a)}`, on ? ice : dim, 1.7);
    p.oval(174 * Math.cos(a), 174 * Math.sin(a), 5, gold);
  }
  scout(p, 0, 0, 0, 2.4);
  c.restore();
  p.text("SECTOR   09", 15, 32, 23, lilac);
  p.text("CONTACTS   /   " + digits(Math.ceil(18 * (1 - ease(run * 1.4)))), 15, 352, 25, on ? gold : rose);
}

function dock(p: Plot) {
  const { c, time, on, run } = p;
  field(p, 536, 190);
  const berth = ease(run * 1.14);
  c.save();
  c.translate(624, 191);
  // Split the rotating ring into its far and near halves so the mast
  // stands inside it. Habitat lights turn with their compartments.
  for (let i = 0; i < 2; i++) {
    if (i) {
      p.path("M-12 -174H12L17 -119L59 -84L32 -50V84L12 136L6 184H-6L-12 136L-32 84V-50L-59 -84L-17 -119Z", dark);
      p.path("M-12 -174H12L17 -119L59 -84L32 -50V84L12 136L6 184H-6L-12 136L-32 84V-50L-59 -84L-17 -119Z", ice, 3);
      for (let j = -7; j <= 7; j++) {
        const w = 15 + (7 - Math.abs(j)) * 4;
        p.oval(0, j * 18, w, blue, 3, 7);
      }
      p.conduit("M0 170V-174", on ? gold : rose, 8);
      p.oval(0, -83, 82, dark, 0, 24);
      for (let j = 0; j < 3; j++) p.oval(0, -92 + j * 10, 80 - 8 * j, j ? ice : lilac, 3, 24);
    }
    for (let j = 0; j < 6; j++) {
      c.beginPath();
      c.ellipse(0, -21 + j * 9, 248, 94, -.13, i ? 0 : Math.PI, i ? Math.PI : tau);
      c.lineWidth = j === 0 || j === 5 ? 4 : 7;
      c.strokeStyle = j === 0 || j === 5 ? ice : j === 2 ? dim : dark;
      c.stroke();
    }
    c.save();
    c.rotate(-.13);
    for (let j = 0; j < 96; j++) {
      const a = j * tau / 96 + time * .064;
      if (Number(Math.sin(a) > 0) !== i) continue;
      const x = 248 * Math.cos(a), y = 94 * Math.sin(a);
      p.box(x - 2, y - 12, 4, j % 6 ? 12 : 31, j % 6 ? blue : ice);
      if (j % 3) p.box(x, y + 9, 6.5, 6, on ? gold : lilac);
      if (j % 12 === 0) {
        p.oval(x, y, 18, black, 0, 25);
        p.oval(x, y, 18, blue, 3, 25);
        p.oval(x, y, 10, peach, 3, 17);
      }
    }
    c.restore();
  }
  c.restore();
  p.text("CELESTIAL LIBRARY", 22, 33, 28, gold);
  p.text("BERTH    05", 22, 69, 23, lilac);
  const x = 102 + berth * 224, y = 223;
  target(p, 379, y, 37, on ? gold : rose);
  p.conduit(`M${x} ${y}H378`, on ? gold : iris, 4);
  scout(p, x, y, 0, 1.52);
  p.text(Math.round((1 - berth) * 530) + " M", 292, 309, 26, ice, "right");
}

// The small contact in the survey resolves into a star whale. Its flukes
// lift and pectoral fin unfolds as the log crosses into the Library.
function whale(p: Plot, x: number, y: number, scale: number) {
  const { c, time, run } = p;
  c.save();
  c.translate(x, y + Math.sin(time * 1.2) * 4);
  c.scale(scale, scale);
  c.rotate(-.045 * Math.sin(time * .86));
  const tail = -23 - Math.sin(time * 1.8 + run * 3) * 39;
  const fin = 87 + 18 * Math.cos(time * 1.36);
  const outline = `M-195 -5Q-178 -73 -50 -68Q-9 -67 34 -53L69 -66L65 -47Q136 -4 179 ${tail}Q202 ${tail - 54} 248 ${tail - 42}L208 ${tail + 2}L246 ${tail + 53}Q191 ${tail + 47} 179 ${tail + 13}Q117 28 8 40L69 ${fin}Q-14 ${fin + 3} -65 41Q-193 47 -195 -5Z`;
  p.path(outline, dark);
  p.path(outline, ice, 3);
  for (let i = 0; i < 5; i++) p.path(`M-191 ${i * 3 - 7}Q-130 ${i * 9 + 4} -59 ${i * 5 + 10}`, blue, 2);
  p.path(`M-192 -8L-127 -49L-86 -9L-49 -67L-24 -12L35 -52L56 -8L117 -20L179 ${tail}M-86 -9L-23 -12L40 ${fin - 12}L-61 28M-23 -12L57 -8L14 37`, iris, 2);
  for (const [x, y] of [[-127, -49], [-86, -9], [-49, -67], [-24, -12], [35, -52], [56, -8], [117, -20], [179, tail], [40, fin - 12]]) {
    star(p, x, y, 10, gold);
  }
  p.oval(-112, -1, 6, white);
  c.restore();
}

function uplink(p: Plot) {
  const { time, on, run } = p;
  field(p, 585);
  const open = ease(run * 2.3);
  const drop = 37 * open;
  for (let i = 0; i < 2; i++) {
    const c = p.c;
    c.save();
    c.translate(470, 236 + drop);
    if (i) c.scale(-1, 1);
    for (let j = 0; j < 6; j++) {
      const y = 71 - j * 9;
      const page = `M0 ${y}Q-88 ${y - 57} -265 ${y - 41}L-202 ${y - 134 + drop}Q-50 ${y - 153 + drop} 0 ${y - 89 + drop}Z`;
      p.path(page, dark);
      p.path(page, j === 5 ? gold : blue, j === 5 ? 4 : 2.5);
    }
    for (let j = 0; j < 5; j++) {
      const y = j * 14 - 51 + drop;
      p.path(`M-22 ${y}Q-115 ${y - 52} -188 ${y - 43}`, j % 2 ? iris : ice, 3);
    }
    c.restore();
  }
  for (let i = 0; i < 10; i++) {
    const x = i < 5 ? 68 : 872, y = 65 + i % 5 * 60;
    const k = ease((run - i * .035) * 2.2);
    const dx = x + (470 - x) * k;
    const dy = y + (210 - y) * k;
    if (!open) p.path(`M${x} ${y}H${x < 470 ? 164 : 776}L470 236`, on ? blue : dim, 1.8);
    p.oval(x, y, 19, black);
    p.oval(x, y, 19, i === 9 && !on ? rose : blue, 2);
    p.text(digits(i + 1), x, y, 19, ice, "center");
    if (k > 0) star(p, dx, dy, 12, gold);
  }
  if (on) whale(p, 448, 92 + open * 38, .72 + open * .37);
  else {
    for (let i = 0; i < 8; i++) {
      const y = 90 + Math.sin(i * .95 + time) * 27;
      p.oval(470, y, 37 + i * 18, i % 2 ? lilac : blue, 2, 13);
    }
    star(p, 470, 86, 35, gold);
  }
  p.text(on ? "DISCOVERY   /   STAR WHALE" : "UNCLASSIFIED SIGNAL", 470, 342 + drop * .58, 27, gold, "center");
}

export const instruments = [vessel, orbit, signal, reactor, chart, relay, terrain, debris, dock, uplink];
