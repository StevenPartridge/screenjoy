import { districts, ease, stations } from "./journey.js";
import { blue, digits, dim, gold, ice, instruments, iris, lilac, peach, Plot, rose } from "./instruments.js";

const amber = "#ff9d4a", black = "#000";

// A return bend cut from a single sheet, with two different radii.
function sweep(p: Plot, x: number, y: number, width: number, height: number,
  rail: number, bar: number, color: string, flip = false) {
  const { c } = p;
  c.save();
  c.translate(x, y);
  if (flip) c.scale(1, -1);
  const r = Math.min(rail * .75, height), inner = Math.min(rail * .36, height - bar);
  c.beginPath();
  c.moveTo(0, height);
  c.lineTo(0, r);
  c.quadraticCurveTo(0, 0, r * 1.32, 0);
  c.lineTo(width, 0);
  c.lineTo(width, bar);
  c.lineTo(rail + inner * 1.25, bar);
  c.quadraticCurveTo(rail, bar, rail, bar + inner);
  c.lineTo(rail, height);
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function bar(p: Plot, x: number, y: number, width: number, height: number, color: string) {
  p.box(x, y, width - height / 2, height, color);
  p.oval(x + width - height / 2, y + height / 2, height / 2, color);
}

function telemetry(p: Plot, station: number, x: number, y: number, w: number, h: number) {
  const { time, on, run } = p;
  const d = Math.min(h / 300, w / 158);
  const active = on ? ice : gold;
  const clock = Math.floor(time * 1.45) + station * 36;
  const name = stations[station];
  const a = run > 0 ? "EXECUTING" : on ? "CONFIRMED" : "STANDBY";
  p.text(a, x + w, y + 17 * d, 30 * d, active, "right", .5);
  p.text(digits(station + 1) + " / 10", x, y + 19 * d, 23 * d, lilac);
  for (let i = 0; i < 10; i++) {
    p.box(x + w * i / 10, y + 42 * d, w * .083, 10 * d, i < station ? iris : i === station ? active : dim);
  }
  const base = y + h - 63 * d;
  const rows = Math.min(8, Math.floor((h - 238 * d) / (d * 18)));
  for (let i = 0; i < rows; i++) {
    const row = y + d * (72 + i * 18);
    for (let j = 0; j < 4; j++) {
      const index = i * 4 + j;
      const value = (index * 7919 + 2391 + Math.floor((index + clock) / 11) * 37) % 10000;
      const color = (index + clock) % 11 === 0 ? ice : [peach, iris, lilac, rose][(index * 7 + i) % 4];
      p.text(String(value).padStart(4, "0"), x + w * (j + 1) / 4, row, 18 * d, color, "right", .68);
    }
  }
  const reading = [
    ["POWER", on ? "100" : "027", "%"],
    ["ALTITUDE", Math.round(3860 + 31768 * ease(run * 1.12)), "KM"],
    ["BAND", on ? "473" : Math.round(351 + Math.sin(time * .68) * 141), "KHZ"],
    ["OUTPUT", Math.round(214 + 17 * Math.sin(time) + (on ? 370 : 0) + 250 * run), "GW"],
    ["WAYPOINT", Math.min(6, 1 + Math.floor(ease(run * 1.14) * 5)), "/ 6"],
    ["PULSE", Math.round(100 * ease(run)), "%"],
    ["MAPPED", Math.round(100 * ease(run)), "%"],
    ["OBJECTS", digits(Math.ceil(18 * (1 - ease(run * 1.4)))), "/ 18"],
    ["DISTANCE", Math.round((1 - ease(run * 1.14)) * 530), "M"],
    ["TRANSFER", Math.round(100 * ease(run / .84)), "%"],
  ][station];
  p.text(String(reading[0]), x, base - 73 * d, 20 * d, iris);
  p.text(reading[1] + " " + reading[2], x + w, base - 73 * d, 25 * d, ice, "right");
  for (let i = 0; i < 30; i++) {
    const level = 2 + Math.round(5 * (1 + Math.sin(i * .49 - time * .73 + station)) / 2 + 2 * Math.sin(i * 1.7 + time * .4));
    for (let j = 0; j <= level; j++) {
      p.box(x + w * i / 30, base - j * 5 * d, w / 40, 3.5 * d, j === level ? active : j > 6 ? lilac : blue);
    }
  }
  p.box(x, base + d * 10, w, d * 3, active);
  p.text((on ? name.ready : name.action).toUpperCase(), x + w, base + d * 36, 27 * d, active, "right");
}

export function bridgeLayout(w: number, h: number) {
  if (w < h * .7) return "phone";
  if (w < h * 1.25) return "stack";
  return w >= h * 2 || h < 405 ? "side" : "bank";
}

export type Layout = ReturnType<typeof bridgeLayout>;

function portrait(p: Plot, station: number, x: number, y: number, w: number, h: number) {
  const { time, on, run } = p;
  const u = Math.min(w, h * 2.2);
  const a = y + h * .13, b = y + h * .87;
  const active = on ? ice : gold;
  p.text(digits(station + 1) + " / 10", x, a, u * .071, lilac);
  p.text((run ? "EXECUTING" : on ? "CONFIRMED" : "STANDBY"), x + w, a, u * .065, active, "right");
  for (let i = 0; i < 10; i++) {
    p.box(x + w * .21 + i * w * .043, a - u * .016, w * .036, u * .032, i < station ? iris : i === station ? active : dim);
  }
  const signal = (on ? stations[station].ready : stations[station].action).toUpperCase();
  p.text(signal, x + w, b, u * .062, active, "right");
  p.box(x, b + .049 * u, w, .009 * u, iris);
  for (let i = 0; i < 33; i++) {
    const amplitude = .018 + .068 * Math.abs(Math.cos(i * .21 + station) * Math.sin(i * .52 + time * .87));
    const bar = x + w * i * .014;
    p.box(bar, b + .025 * u, w * .01, -amplitude * u, blue);
    p.box(bar, b + (.018 - amplitude) * u, w * .01, .008 * u, active);
  }
}

export function drawBridge(c: CanvasRenderingContext2D, station: number, time: number,
  layout: Layout = bridgeLayout(c.canvas.width, c.canvas.height), on = false, run = 0, next = 0) {
  const { width: w, height: h } = c.canvas;
  const p = new Plot(c, time, on, run);
  const side = layout === "side", tall = layout === "phone", stacked = tall || layout === "stack";
  const x = w * .014, y = Math.min(w * .022, h * .019);
  const rail = w * (side ? .062 : stacked ? .065 : .083);
  const u = Math.min(w, h * 1.62);
  const gap = u * .004, head = u * (tall ? .054 : stacked ? .037 : .029), line = u * (tall ? .021 : .012);
  const last = w - x;
  const joint = h * (side ? .74 : tall ? .49 : stacked ? .435 : .605);
  const edge = side ? .57 * w : last;
  const active = on ? ice : amber;
  const status = stations[station];
  const title = "LCARS   /   WAYFARER";
  c.save();
  c.lineJoin = "round";
  p.box(0, 0, w, h, black);
  sweep(p, x, y, w * .28, u * .082, rail, head, active);
  const nameWidth = head * 7.45;
  const cut = last - nameWidth - head * 1.35;
  p.box(x + w * .28 + gap, y, line * 2, head, lilac);
  p.box(x + w * .28 + gap * 2 + line * 2, y, cut - x - w * .28 - gap * 3 - line * 2, head, peach);
  p.text(title, cut + nameWidth / 2, y + head * .5, head * 1.31, active, "center", .49);
  bar(p, last - head * 1.35, y, head * 1.35, head, active);
  const foot = h - y;
  const reach = Math.min(rail, (joint - y) * .22, (foot - joint) * .37);
  const arm = x + rail + u * .125;
  sweep(p, x, joint - gap, arm - x, reach, rail, line, iris, true);
  sweep(p, x, joint, arm - x, reach, rail, line, on ? ice : rose);
  const height = joint - gap - reach - y - u * .082;
  const pieces = [0, .32, .47, .88, 1];
  for (let i = 0; i < 4; i++) {
    const v = y + u * .082 + height * pieces[i];
    const len = (pieces[i + 1] - pieces[i]) * height;
    p.box(x, v + gap, rail, len - gap * (i === 3 ? 2 : 1), [peach, rose, lilac, amber][i]);
    if (len > u * .025) p.text(digits(31 + i) + "-" + (236 + station * 4 + i), x + rail * .92, v + len - u * (stacked ? .016 : .011), u * (stacked ? .024 : .015), black, "right");
  }
  const label = status.name.toUpperCase();
  const size = u * (tall ? .056 : stacked ? .042 : .033);
  const split = edge - u * .054;
  const start = split - size * (label.length * .335 + .66);
  p.box(arm + gap, joint - line - gap, start - arm - gap, line, lilac);
  p.box(arm + gap, joint, line * 3, line, amber);
  p.box(arm + 2 * gap + line * 3, joint, start - arm - 2 * gap - line * 3, line, on ? ice : peach);
  p.text(label, (start + split) / 2, joint - gap / 2, size, on ? ice : peach, "center", .49);
  bar(p, split, joint - gap - line, edge - split, line, iris);
  bar(p, split, joint, edge - split, line, on ? ice : rose);
  sweep(p, x, foot, arm - x, reach, rail, line, amber, true);
  const lower = foot - joint - 2 * reach;
  for (let i = 0; i < 2; i++) {
    const b = joint + reach + lower * i / 2;
    p.box(x, b + gap, rail, lower / 2 - gap * (i + 1), i ? lilac : peach);
    if (lower / 2 > .035 * u) p.text(i ? "AX-07" : "47-" + digits(station + 1), x + rail * .92, b + lower / 2 - u * .016, u * (stacked ? .024 : .016), black, "right");
  }
  p.box(arm + gap, foot - line, .45 * w - arm - gap, line, rose);
  p.box(.45 * w + gap, foot - line, .033 * w, line, peach);
  bar(p, .483 * w + gap * 2, foot - line, last - .483 * w - gap * 2, line, iris);

  // Scale the same drawing uniformly across the three command layouts.
  const left = x + rail + u * .019;
  const top = y + head + u * .013, bottom = joint - line - gap - u * .01;
  const meter = !side && !stacked && w > h * 1.42;
  const right = meter ? w * .799 : edge;
  const scale = Math.min((right - left) / 940, (bottom - top) / 382);
  c.save();
  c.translate((right + left - 940 * scale) / 2, (bottom + top - 382 * scale) / 2);
  c.scale(scale, scale);
  // Deflected rocks and outbound energy leave the display through
  // this aperture. They must never cross a rail or a command key.
  c.beginPath();
  c.rect(0, 0, 940, 382);
  c.clip();
  instruments[station](p);
  c.restore();
  if (tall) portrait(p, station, left + .018 * u, top, right - left - .04 * u, bottom - top);
  else if (meter) telemetry(p, station, right + u * .02, top + u * .012, last - right - u * .026, bottom - top - u * .023);
  else {
    const a = side ? left : x + rail + u * .072;
    const b = side ? joint + (foot - joint) / 2 : y + head * .5;
    const height = side ? Math.min(head * .9, .024 * w) : head;
    const statusText = on ? status.ready.toUpperCase() : status.action.toUpperCase();
    const caption = digits(station + 1) + " / 10    " + statusText;
    if (!side) p.box(a - u * .018, b - height * .6, u * .33, height * 1.2, black);
    p.text(caption, a, b, height, on ? ice : peach, "left", .52);
    if (side) {
      for (let i = 0; i < 10; i++) {
        p.box(edge - w * .21 + i * .021 * w, b - line / 2, w * .017, line, i < station ? iris : i === station ? active : dim);
      }
    }
  }
  if (on) {
    const width = (start - arm - gap) * .24;
    p.box(arm + gap + (start - arm - gap - width) * ((time * .34 + run) % 1), joint - line - gap, width, line, ice);
  }
  if (run > 0) {
    const final = station === stations.length - 1;
    const title = final && run > .84 ? "LOG RECEIVED" : [
      "POWERING DECKS", "LEAVING ORBIT", "DECODING", "DRIVE ENGAGED", "IN TRANSIT",
      "TRANSMITTING", "MAPPING OCEANS", "DEFLECTING", "DOCKING", "SENDING LOG",
    ][station];
    const message = final ? districts[next].name : stations[station + 1].name;
    const tx = side ? .79 * w : (left + last) / 2;
    const ty = side ? .45 * h : (joint + foot) / 2;
    p.text(title, tx, ty - .024 * u, .049 * u, ice, "center");
    p.text("NEXT   /   " + message.toUpperCase(), tx, ty + .031 * u, .032 * u, gold, "center");
    const fill = ease(run / .84);
    p.box(tx - .18 * u, ty + .068 * u, .36 * u, line, dim);
    p.box(tx - .18 * u, ty + .068 * u, .36 * u * fill, line, peach);
  }
  c.restore();
}
