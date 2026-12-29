import { tau } from "./paint.js";
import { flecks, ink, paper, red, shape, yellow, type Ink } from "./newsprint.js";

// Coordinates on the four original cels. The pivot is the patch of rubber
// contacting the road. Each rim gets its own projected ellipse and fork.
type Wheel = [number, number, number, number, number];
type Cel = { width: number; front: Wheel; rear: Wheel; neck: number[]; belt: number[]; slope: number };
export const poses: Record<"courier" | "glance" | "sprint" | "plunge", Cel> = {
  courier: { width: 1536, front: [1310, 765, 125, 193, 0.42], rear: [578, 893, 89, 132, 0.92],
    neck: [840, 204], belt: [623, 458], slope: -0.086 },
  glance: { width: 1536, front: [1297, 804, 168, 212, 0.55], rear: [438, 889, 95, 136, 0.87],
    neck: [705, 219], belt: [578, 418], slope: 0 },
  sprint: { width: 1774, front: [1566, 735, 138, 136, 0], rear: [608, 733, 129, 134, 0],
    neck: [1218, 205], belt: [835, 232], slope: 0 },
  plunge: { width: 1536, front: [1234, 934, 82, 148, -1.01], rear: [499, 699, 64, 99, -0.66],
    neck: [942, 271], belt: [628, 341], slope: 0.3 },
};
export type Pose = keyof typeof poses;

function spin(c: Ink, [x, y, rx, ry, rotation]: Wheel, turn: number, rear: boolean) {
  c.save();
  c.translate(x, y);
  // The suspension arm and fender stay fixed while the hub turns.
  c.beginPath();
  c.rect(-220, rear ? 37 : -84, 440, 304);
  c.clip();
  if (!rear) {
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(-220, 3);
    c.lineTo(-220, 124);
    c.lineTo(0, 34);
    c.lineTo(230, 243);
    c.lineTo(230, -260);
    c.closePath();
    c.clip();
  }
  c.rotate(rotation);
  c.scale(rx / 100, ry / 100);
  for (let i = 0; i < 17; i++) {
    c.beginPath();
    const start = flecks[i].a * tau + turn;
    c.arc(0, 0, 25 + i * 4.3, start, start + 0.3 + flecks[i].b * 1.2);
    c.lineWidth = 1.6 + 3 * flecks[i].c;
    c.strokeStyle = i % 2 ? ink : paper;
    c.stroke();
  }
  c.restore();
}

// A travelling wave carries the motion at the knot out to the loose end.
// The second layer is the underside. Its visible width changes at each fold.
function ribbon(c: Ink, root: number[], length: number, phase: number, rise: number, cloth: boolean) {
  const top: number[] = [], bottom: number[] = [], fold: number[] = [];
  const span = cloth ? 92 : 32;
  for (let i = 0; i <= 32; i++) {
    const u = i / 32, wave = 10.8 * u - phase;
    const x = root[0] - u * length;
    const y = root[1] + rise * u + (0.42 + u) * span * 0.59 * Math.sin(wave) * Math.min(u * 6, 1);
    const w = span * (1 + 0.26 * Math.cos(wave) + 0.11 * Math.sin(wave * 2));
    top.push(x, y - w / 2);
    fold.push(x, y + w * (0.33 - 0.39 * Math.sin(wave)));
    bottom.unshift(x - u * u * 44, y + w / 2);
  }
  shape(c, [...top, ...bottom], cloth ? paper : red, 8);
  shape(c, [...fold, ...bottom], ink);
  for (let i = 7; i < 60; i += 3) {
    const k = i * 2 % 60;
    const x = top[k], y = top[k + 1];
    shape(c, [x, y + 6, x + 42, y + 14, x - 12, y + 10], "#4e1d1145");
  }
}

// Two-colour key drawing for the first paint on a slow connection. Keep
// both tyres on the same deck and the controls live even if an image fails.
function silhouette(c: Ink) {
  const paint = (d: string, color = ink, line = 0) => {
    const path = new Path2D(d);
    c.fillStyle = color;
    c.fill(path);
    if (line) {
      c.strokeStyle = ink;
      c.lineWidth = line;
      c.stroke(path);
    }
  };
  for (const x of [472, 1297]) {
    for (const [r, fill] of [[181, ink], [118, paper], [91, ink], [73, paper], [38, ink]] as const) {
      c.beginPath();
      c.arc(x, 843, r, 0, tau);
      c.fillStyle = fill;
      c.fill();
    }
  }
  paint("M630 202Q419 131 193 246L37 209Q146 401 338 290T697 279Z", paper, 14);
  paint("M853 143Q875 35 742 25Q621 13 611 142Q585 219 451 212Q539 267 651 214L812 229Z");
  paint("M631 142Q637 0 785 49Q669 47 631 142M737 140L838 114L842 152L857 170L836 173L807 213L758 193Z", paper);
  paint("M773 137L832 140L804 150ZM797 179L829 174L819 184Z");
  paint("M744 226L849 213L760 336L826 494L586 603Q339 491 47 762Q25 486 365 446Q537 427 520 337L454 192L693 208Z", red, 20);
  paint("M51 688Q59 506 506 486Q223 511 51 688M529 376L711 415L681 450L538 411ZM592 255L713 302L686 338Z");
  paint("M316 818L436 588L690 592L666 763L1022 731Q1126 437 1055 351L1196 321L1268 594Q1453 575 1519 771Q1249 638 1103 843L650 898Z", yellow, 21);
  paint("M439 588Q528 477 698 568L995 467Q1061 466 1023 558L903 673L1007 716L741 747L799 603L621 640ZM396 748L499 683L580 675L453 717ZM449 759L558 702L525 742Z");
  paint("M802 731L856 601L832 704L956 704Z", paper);
  paint("M589 234Q508 187 556 332L693 411L907 376L890 306L715 304Z", red, 17);
  paint("M905 376L875 287Q925 232 992 301L1133 271L1148 343Z");
  paint("M1052 333Q1003 194 1179 220Q1262 277 1199 354Z", yellow, 17);
  paint("M1168 236Q1102 297 1196 338Q1243 281 1168 236", paper, 11);
}

export function rider(c: Ink, pose: Pose, art: HTMLImageElement | undefined, time: number, distance: number, pitch: number) {
  const cel = poses[pose], phase = time * 2.15 + distance * 4;
  c.save();
  c.scale(1 / cel.width, 1 / cel.width);
  if (!art) {
    c.rotate(cel.slope);
    c.translate(-1297, -1024);
    silhouette(c);
    c.restore();
    return;
  }
  c.translate(-cel.front[0], -(pose === "sprint" ? 887 : pose === "courier" ? 960 : 1024));
  const lift = 440 * pitch - (pose === "plunge" ? 225 : 18);
  ribbon(c, cel.neck, cel.neck[0] * 0.84, phase + 1.2, lift + 58, true);
  ribbon(c, cel.neck, cel.neck[0] * 0.99, phase, lift, true);
  ribbon(c, cel.belt, cel.belt[0] * 0.91, phase + 2, lift - (pose === "sprint" ? 36 : 135), false);
  c.drawImage(art, 0, 0, cel.width, pose === "sprint" ? 887 : 1024);
  if (distance) {
    spin(c, cel.front, distance * cel.width / cel.front[2], false);
    spin(c, cel.rear, distance * cel.width / cel.rear[2], true);
  }
  c.restore();
}
