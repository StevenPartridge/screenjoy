import { seedFrom } from '@screenjoy/runtime';
import type { Hole, Point } from './course.js';

export type Brush = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const ink = '#163855';
export const cream = '#fff6cf';
const red = '#fa5843';
const rust = '#b13c3d';

const islands = [
  { name: 'Honeyhill', sea: ['#51d9c4', '#1977a7'], turf: ['#acce51', '#629347'], tree: ['#a94a37', '#ef7c27', '#ffbf34', '#ffe278'] },
  { name: 'Petal Falls', sea: ['#78dadb', '#526db7'], turf: ['#78c98c', '#279a80'], tree: ['#a34e75', '#ea7496', '#ffabc0', '#ffe1d5'] },
  { name: 'Timber Sound', sea: ['#5ad6d5', '#285b9a'], turf: ['#62c383', '#208976'], tree: ['#154954', '#186b61', '#279975', '#7bcc86'] },
  { name: 'Beacon Bay', sea: ['#44decd', '#087bb1'], turf: ['#83d35d', '#2c9f61'], tree: ['#125652', '#137b59', '#30aa5a', '#8ad84f'] },
  { name: 'Palm Cove', sea: ['#7ef2d7', '#129eca'], turf: ['#aadd59', '#2bad71'], tree: ['#065058', '#038a68', '#48be63', '#c0f268'] },
  { name: 'Moonrise', sea: ['#614994', '#243676'], turf: ['#44869c', '#205172'], tree: ['#34396d', '#784794', '#ba72ca', '#febaee'] },
];
const [honeyhill, petals, timber, beacon, palms, moon] = islands;
export type Island = (typeof islands)[number];

export function islandFor(hole: Hole) {
  const count = hole.version === 'g4' ? islands.length : 4;
  return islands[(seedFrom(hole.settings.seed) + hole.settings.index) % count];
}

export function gradient(c: Brush, y: number, end: number, colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, end);
  colors.forEach((color, i) => g?.addColorStop(i / (colors.length - 1), color));
  return g;
}

export function oval(c: Brush, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

export function stroke(c: Brush, color: string, width: number) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

export function line(c: Brush, color: string, width: number, ...coords: number[]) {
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  stroke(c, color, width);
}

export function polygon(c: Brush, color: string, ...coords: number[]) {
  c.beginPath();
  c.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

export function rock(c: Brush) {
  oval(c, 1, 0, 5, 2.4, '#144b574d');
  polygon(c, '#586375', -4, 0, -3, -3, 0, -4, 3, -3, 4, 0, 1, 1);
  polygon(c, '#94a5a7', -4, 0, -3, -3, 0, -4, 1, -2, 0, 0.5);
  polygon(c, '#e1dac0', -3, -3, 0, -4, 3, -3, 1, -2);
}

export function pine(c: Brush, colors: string[], snow = false) {
  const [shade, mid, sun, light] = colors;
  line(c, '#674336', 2, 0, -6, 0, 0);
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, -3 - i * 5);
    c.scale(1 - i * 0.17, 1);
    polygon(c, shade, -7, -1, 0, -12, 7, -1, 3, 1.2, 0, 1.8, -4, 1);
    polygon(c, mid, -7, -1, 0, -12, 3, -0.5, -1, 1);
    polygon(c, sun, -7, -1, 0, -12, -1, -2, -4, 0);
    polygon(c, snow ? cream : light, -6, -2, 0, -12, -3, -4);
    if (snow && i === 2) polygon(c, '#f2ffff', -5, -5, 0, -12, 5, -5, 2, -6, 0, -4, -2, -6);
    c.restore();
  }
}

function crown(c: Brush, colors: string[]) {
  const [shade, mid, sun, light] = colors;
  for (const [x, y, r] of [
    [0, -4, 5.8],
    [-4, 0, 5],
    [4, 0, 5.2],
    [0, 2, 5],
    [0, -2, 5],
  ]) {
    oval(c, x, y, r, r, shade);
    oval(c, x - 0.3, y - 0.85, r * 0.93, r * 0.83, mid);
    oval(c, x - 1.2, y - 2.2, r * 0.72, r * 0.57, sun);
    oval(c, x - 2.3, y - 3, r * 0.34, r * 0.24, light);
  }
}

function palm(c: Brush) {
  line(c, '#693e43', 2.8, 0, 0, -1.8, -6, -1.2, -11, 1, -15);
  line(c, '#ea9756', 1.4, -.5, -.3, -2.2, -6, -1.5, -11, .55, -15);
  for (const y of [-4, -7, -10]) line(c, '#8e5443', .72, -2.6, y, -.6, y + .35);
  c.translate(.6, -14);
  for (let i = 0; i < 7; i++) {
    c.rotate(TAU / 7);
    const length = i % 2 ? 8 : 10;
    polygon(c, '#075253', 0, 0, 3, -2.5, 7, -2.3, length, 2, 5, .3, 5.5, 1.4, 2, 1);
    polygon(c, '#1c9c5d', 0, -.75, 3, -3.4, 7, -3, length, 1.3, 4, 0, 4.5, .8, 2, 0);
    line(c, '#b9ef60', .78, 0, -.75, 4, -2.3, 6.5, -2.2, length - .6, .2);
  }
  for (const x of [-2, 1]) {
    oval(c, x, 2, 1.5, 1.8, '#723832');
    oval(c, x - .3, 1.5, 1, 1.2, '#ef8a2f');
  }
}

export function tree(c: Brush, island: Island, variety: number) {
  if (island === palms && variety < .84) { palm(c); return; }
  const pineColors = timber.tree;
  if (island === timber || variety < 0.26) {
    pine(c, pineColors, island === timber);
  } else {
    line(c, '#6a4646', 2.3, 0, 0, 0, -10);
    line(c, '#d58850', 0.85, -0.55, -0.4, -0.55, -7);
    line(c, '#784449', 1.4, 0, -3, -5, -8);
    c.translate(0, -11);
    c.scale(1, variety > 0.86 ? 1.27 : 1);
    crown(c, variety < 0.46 ? beacon.tree : island.tree);
  }
}

function cottage(c: Brush, roof: string, shadow: string) {
  polygon(c, '#eaa162', -12, 0, -12, -11, 4, -11, 4, 0);
  polygon(c, cream, 4, 0, 4, -11, 9, -17, 14, -10, 14, 0);
  polygon(c, '#853d34', 6, 0, 6, -6, 10, -6, 10, 0);
  for (const x of [-8, -2]) {
    c.fillStyle = '#fff4c3';
    c.fillRect(x - 2, -7, 4, 4.5);
    c.fillStyle = ink;
    c.fillRect(x - 1.5, -6.5, 3, 3.5);
    c.fillStyle = '#85dbdf';
    c.fillRect(x - 1.5, -6.5, 2, 1.3);
  }
  line(c, '#944635', 3.4, -6, -13, -6, -19);
  line(c, cream, 1.6, -8, -19, -4, -19);
  polygon(c, shadow, -15, -9, -8, -18, 10, -18, 16, -9, 14, -9, 9, -15, 4, -8, -15, -8);
  polygon(c, roof, -15, -10, -8, -18, 10, -18, 4, -10);
  line(c, '#ffcc88', 1.1, -8, -18, 9, -18);
  for (let i = -11; i < 4; i += 4) line(c, '#ffffff40', 0.6, i, -10.7, i + 4.6, -17);
  oval(c, 9, -11, 1.2, 1.2, ink);
}

function lighthouse(c: Brush) {
  c.save();
  c.translate(8, 1);
  c.scale(0.8, 0.8);
  cottage(c, red, rust);
  c.restore();
  c.translate(-6, 0);
  oval(c, 0, 0, 10, 3.2, ink);
  polygon(c, cream, -9, 0, -5, -33, 5, -33, 9, 0, 4, 1, -5, 1);
  for (const y of [-9, -25]) {
    const w = 9 + y * 0.12;
    polygon(c, red, -w, y, -w + 1, y - 8, 0, y - 7, w - 1, y - 8, w, y, 1, y + 1.2);
  }
  polygon(c, '#7f577155', 1, -32, 5, -33, 9, 0, 3, 1);
  line(c, '#ffffffba', 0.9, -6, -7, -3, -30);
  for (const y of [-12, -27]) line(c, ink, 2, 0, y, 0, y - 1.6);
  line(c, ink, 4, -1, 0, -1, -4);
  polygon(c, ink, -8, -34, 8, -34, 6, -31, -6, -31);
  c.fillStyle = '#ffe55f';
  c.fillRect(-5, -42, 10, 8);
  for (const x of [-5, 0, 5]) line(c, ink, 1.3, x, -42, x, -34);
  for (const x of [-8, -4, 4, 8]) line(c, ink, 0.8, x, -38, x, -34);
  line(c, ink, 0.95, -8, -38, 8, -38);
  polygon(c, rust, -8, -42, 0, -48, 8, -42, 8, -41, -8, -41);
  polygon(c, red, -8, -42, 0, -48, 3, -42);
  line(c, ink, 1, 0, -49, 0, -47);
  oval(c, 0, -49, 1.1, 1.1, cream);
}

function pagoda(c: Brush) {
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(0, -12 * i);
    c.scale(1 - i * 0.14, 1);
    c.fillStyle = '#9e3c42';
    c.fillRect(-11, -12, 22, 12);
    for (let j = -8; j <= 8; j += 4) {
      c.fillStyle = '#ffcf77';
      c.fillRect(j - 1.4, -10, 2.8, 6);
      line(c, red, 1.2, j - 2, -11, j - 2, -1);
    }
    line(c, '#60283f', 2.7, -15, 0, 15, 0);
    line(c, red, 1.2, -14, -3, 14, -3);
    polygon(c, ink, -18, -13, -12, -13, 0, -22, 12, -13, 18, -13, 13, -9, -13, -9);
    polygon(c, '#386981', -16, -13, -10, -14, 0, -22, 4, -12, -11, -11);
    line(c, '#ffb646', 0.85, -18, -13, -12, -11, 12, -11, 18, -13);
    c.restore();
  }
  line(c, '#ffd458', 1, 0, -46, 0, -51);
  oval(c, 0, -50, 1.5, 1.5, '#ffbb3e');
}

export function landmark(c: Brush, island: Island) {
  oval(c, 6, 2, 21, 7, '#14435045');
  oval(c, 0, 0, 18, 5, '#d6b374');
  oval(c, 0, -1, 18, 5, '#f8df95');
  if (island === palms) {
    c.save();
    c.translate(-8, -2);
    c.scale(1.45, 1.74);
    palm(c);
    c.restore();
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(i * 6 - 1, -2);
      c.rotate(.2 + i * .15);
      oval(c, 0, -4, 2.8, 9, ink);
      oval(c, 0, -4.4, 2.55, 8.9, i ? '#ff735d' : '#ffbc42');
      line(c, cream, 1, -2, -6, 2, -8);
      line(c, cream, .7, -2.3, -4, 2.2, -6);
      c.restore();
    }
    line(c, cream, 1.4, 11, 0, 11, -15);
    for (let i = 0; i < 6; i++) {
      const x = i * 4.4 - 2;
      polygon(c, i % 2 ? cream : red, 11, -21, x, -12, x + 2.2, -10.6, x + 4.4, -12);
    }
    oval(c, 11, -21, 1.5, 1.4, '#ffbb43');
  }
  if (island === moon) {
    oval(c, 0, -1, 17, 6, '#372c64');
    c.fillStyle = '#8675bf';
    c.fillRect(-15, -15, 30, 14);
    oval(c, 0, -2, 15, 4, '#8675bf');
    for (let i = -12; i <= 12; i += 6) {
      line(c, '#342d60', 3.7, i, -10, i, -6);
      line(c, '#ffe581', 2.1, i, -10, i, -6);
    }
    oval(c, 0, -15, 16, 5, '#382b65');
    oval(c, 0, -19, 15, 14, gradient(c, -31, -12, ['#eadbff', '#aa9ae4', '#5c62ae']));
    oval(c, -2, -20, 6, 12, '#2c3567');
    line(c, '#ffca7d', 1.3, -15, -15, -8, -13, 8, -13, 15, -15);
  }
  if (island === beacon) lighthouse(c);
  if (island === petals) pagoda(c);
  if (island === timber) {
    c.save();
    c.translate(-10, -3);
    c.scale(1.08, 1.16);
    cottage(c, '#52749a', ink);
    c.restore();
    c.translate(3, 1);
    c.scale(1.25, 1.5);
    cottage(c, red, rust);
  }
  if (island === honeyhill) {
    polygon(c, '#9d4741', -13, 0, -8, -31, 8, -31, 13, 0);
    polygon(c, '#f9d798', -12, -1, -8, -31, 3, -31, 6, -1);
    line(c, ink, 5, -3, 0, -3, -6);
    line(c, cream, 1.6, -12, -11, 12, -11);
    polygon(c, rust, -12, -29, -6, -37, 4, -39, 12, -29);
    polygon(c, red, -12, -29, -6, -37, 4, -39, 5, -29);
  }
}

export function animateLandmark(c: Brush, island: Island, location: Point, time: number) {
  c.save();
  c.translate(location.x, location.y);
  if (island === moon) {
    c.save();
    c.translate(-1, -21);
    c.rotate(-.78 + Math.sin(time * .85) * .24);
    line(c, '#242452', 10, 0, 0, 22, 0);
    line(c, '#ffb363', 7, 0, 0, 22, 0);
    line(c, cream, 1.6, 0, -2, 22, -2);
    for (const x of [7, 19]) line(c, '#535087', 2.6, x, -4, x, 4);
    oval(c, 23, 0, 2, 5, '#392753');
    oval(c, 23.5, 0, 1.4, 3.5, '#81fafa');
    c.restore();
    for (let i = 0; i < 11; i++) {
      const a = i * 4.2 + time * .18;
      const x = Math.cos(a) * 25, y = -20 + Math.sin(a) * 26;
      c.globalAlpha = .56 + .44 * Math.sin(i * 4 + time * 3);
      oval(c, x, y, 3, 3, '#ffed6936');
      oval(c, x, y, 1, 1, '#fff189');
    }
  }
  if (island === palms) {
    for (let i = 0; i < 4; i++) {
      const x = Math.cos(i * 5 + time * .8) * 16;
      const y = -37 + Math.sin(time * 1.2 + 3 * i) * 6 + i * 3;
      const wing = Math.sin(time * 7 + i) * 1.5;
      line(c, ink, 1.7, x - 3, y - wing, x, y, x + 3, y - wing);
      line(c, cream, 1.2, x - 3, y - wing - .4, x, y - .4, x + 3, y - wing - .4);
    }
  }
  if (island === honeyhill) {
    c.translate(0, -25);
    c.rotate(0.62 + time * 0.77);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      line(c, '#633632', 2, 0, 0, 0, -23);
      polygon(c, cream, 0, -24, 6, -24, 4, -8, 0, -6);
      for (let y = -22; y < -7; y += 4) line(c, '#dca66b', 0.75, 0, y, 4, y);
    }
    oval(c, 0, 0, 3.1, 3.1, ink);
    oval(c, -0.4, -0.4, 2, 2, '#ffb727');
  }
  if (island === petals) {
    for (let i = 0; i < 13; i++) {
      const t = (time * 0.28 + i * 0.39) % 1;
      c.globalAlpha = Math.sin(t * Math.PI);
      oval(c, (i % 2 ? 1 : -1) * (19 + 4 * Math.sin(t * 9 + i)), -42 + t * 53, 1.2, 0.82, '#ffb5cd');
    }
  }
  if (island === timber) {
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.38 + i * 0.2) % 1;
      c.globalAlpha = 0.82 * (1 - t);
      oval(c, -4 + t * t * 13, -29 - t * 23, 1.6 + t * 6, 1.8 + t * 5, '#fff9e3');
    }
  }
  if (island === beacon) {
    const gleam = Math.max(0, Math.sin(0.8 + time * 2.6)) ** 5;
    c.globalAlpha = gleam;
    oval(c, -6, -39, 7, 6, '#ffe36270');
    line(c, '#fffdcf', 1, -16, -39, 4, -39);
    oval(c, -6, -39, 3, 2, '#fff');
  }
  c.restore();
}
