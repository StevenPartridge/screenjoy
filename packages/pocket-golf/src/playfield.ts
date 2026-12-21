import { clamp } from '@screenjoy/runtime';
import { distance, type Hole, type Point, type Shot } from './course.js';
import { type Brush, cream, gradient, ink, line, oval, polygon, stroke, TAU } from './illustration.js';

export function route(c: Brush, hole: Hole) {
  const points = hole.validation.safeRoute;
  if (points.length < 2) return;
  c.save();
  c.setLineDash([3, 2]);
  c.beginPath();
  points.forEach((p, i) => {
    if (i) c.lineTo(p.x, p.y);
    else c.moveTo(p.x, p.y);
  });
  stroke(c, ink, 1.9);
  stroke(c, '#92fff2', 1);
  c.setLineDash([]);
  for (const p of points) {
    oval(c, p.x, p.y, 3.4, 3.4, ink);
    stroke(c, '#92fff2', 1);
  }
  c.restore();
}

export function pin(c: Brush, cup: Point, putting: boolean, breeze: number) {
  c.save();
  c.translate(cup.x, cup.y);
  oval(c, 0, 0.35, 3.2, 2.75, cream);
  oval(c, 0, 0, 2.65, 2.25, '#142637');
  oval(c, 0, 0.85, 2, 1, '#37515b');
  if (!putting) {
    line(c, '#27574250', 1.6, 0, 0, 10, -4);
    polygon(c, '#27574243', 10, -4, 19, -4, 15, -2, 10, -2);
    line(c, ink, 1.85, 0, 0, 0, -25);
    line(c, '#fffce2', 1, -0.22, -1, -0.22, -24);
    for (let i = 4; i <= 12; i += 5) line(c, '#db3438', 1.25, -0.2, -i, -0.2, -i - 2);
    const tip = Math.sin(breeze * 6) * 1.7;
    c.beginPath();
    c.moveTo(0.3, -24);
    c.bezierCurveTo(7, -29, 10, -20, 19, -24 + tip);
    c.lineTo(15, -18 + tip);
    c.lineTo(19, -14 + tip);
    c.bezierCurveTo(11, -10, 8, -18, 0.3, -14);
    c.closePath();
    stroke(c, '#b92d36', 1.35);
    c.fillStyle = '#ff4c40';
    c.fill();
    c.beginPath();
    c.moveTo(1, -23.9);
    c.bezierCurveTo(7, -27.8, 11, -20, 18, -23.6 + tip);
    stroke(c, '#ff9980', 1.35);
    oval(c, 0, -25.5, 1.35, 1.35, cream);
    stroke(c, ink, 0.5);
  }
  c.restore();
}

export function guide(c: Brush, ball: Point, target: Point, shot: Shot, putting: boolean, dragging: boolean) {
  const hazard = shot.outcome === 'water' || shot.outcome === 'outside';
  const color = hazard ? '#ff6143' : '#ffc632';
  const size = putting ? 0.43 : 1;
  const length = distance(ball, target);
  const count = Math.floor(length / (5 * size));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const x = ball.x + t * (target.x - ball.x),
      y = ball.y + t * (target.y - ball.y);
    oval(c, x, y, 1.24 * size, 1.24 * size, '#163338aa');
    oval(c, x, y - 0.25 * size, 0.91 * size, 0.91 * size, '#fffef0');
  }
  const { end } = shot;
  if (distance(target, end) > size) {
    line(c, '#26463895', 1.5 * size, target.x, target.y, end.x, end.y);
    line(c, color, 0.8 * size, target.x, target.y, end.x, end.y);
  }
  c.save();
  c.translate(target.x, target.y);
  c.scale(size, size);
  const r = dragging ? 8 : 6.3;
  oval(c, 0, 0, r, r, '#ffb92433');
  stroke(c, '#65391f', 2.4);
  stroke(c, color, 1.48);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    line(c, '#613719', 2.1, r - 1.4, 0, r + 2.6, 0);
    line(c, color, 1.15, r - 1.4, 0, r + 2.6, 0);
  }
  if (shot.outcome !== 'cup') {
    oval(c, 0, 0, 1.45, 1.45, color);
    stroke(c, '#643b21', 0.6);
  }
  c.restore();
  if (shot.outcome !== 'cup' && distance(target, end) > size) {
    oval(c, end.x, end.y, 2.15 * size, 2.15 * size, '#fff6c8');
    stroke(c, '#63391c', 1.4 * size);
    stroke(c, color, 0.85 * size);
  }
}

function flightHeight(h: number, power: number) {
  return h * (7 + 16 * power);
}

export function trail(c: Brush, shot: Shot, index: number, power: number, putting: boolean) {
  const samples = shot.samples;
  const start = Math.max(0, index - 29);
  for (let i = start + 1; i <= index; i++) {
    const a = samples[i - 1],
      b = samples[i];
    const f = (i - start) / 29;
    c.globalAlpha = f * 0.75;
    line(c, cream, (putting ? 1.4 : 4) * f, a.x, a.y - flightHeight(a.height, power), b.x, b.y - flightHeight(b.height, power));
  }
  c.globalAlpha = 1;
}

export function golfBall(c: Brush, ball: Point, putting: boolean, height: number, power: number, squash: number, aspect: number) {
  c.save();
  c.translate(ball.x, ball.y);
  const r = putting ? 1.46 : 3.55;
  oval(c, 0.5, 1, r * (1.3 + height), r * 0.86, '#10352f44');
  oval(c, 0.3, 0.7, r, r * 0.72, '#17372f88');
  // Foreshorten the shadow on the turf, but keep the ball spherical.
  c.translate(0, -flightHeight(height, power) - r * 0.48 * aspect);
  c.scale(r * (1 + height * 0.62 + squash), r * aspect * (1 + height * 0.62 - squash));
  oval(c, 0, 0, 1, 1, gradient(c, -0.5, 1, ['#ffffff', '#f1f9ff', '#9cb2d5']));
  stroke(c, '#112944', 0.21);
  for (const [x, y] of [
    [0, 0.52],
    [0.48, 0.24],
    [0.55, -0.22],
    [-0.44, 0.41],
  ])
    oval(c, x, y, 0.1, 0.1, '#93a9c699');
  c.restore();
}

export function impact(c: Brush, point: Point, age: number, color: string, putting: boolean) {
  if (age < 0 || age >= 0.6) return;
  const t = age / 0.6;
  c.save();
  c.translate(point.x, point.y);
  if (putting) c.scale(0.45, 0.45);
  c.globalAlpha = (1 - t) ** 2;
  oval(c, 0, 0, 4 + t * 21, 3 + t * 13, '#ffffff38');
  stroke(c, color, 1.6);
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15;
    const d = (11 + ((i * 7) % 13)) * t;
    const h = (7 + (i % 4) * 5) * 4 * t * (1 - t);
    oval(c, Math.cos(a) * d, Math.sin(a) * d * 0.58 - h, 1, 1.6, i % 2 ? color : cream);
  }
  c.restore();
}

export function confetti(c: Brush, w: number, h: number, age: number) {
  const colors = ['#ff6754', '#ffdb46', '#ffffff', '#5ef9d7'];
  const unit = Math.min(w, h) / 140;
  c.save();
  c.globalAlpha = clamp((2 - age) * 2, 0, 1);
  for (let i = 0; i < 88; i++) {
    const t = age - (i % 5) * 0.04;
    if (t <= 0) continue;
    const x = (i % 2 === 0 ? 1 : -1) * (0.52 - (((i * 53) % 101) * 0.007 + 0.23) * t);
    const y = 0.84 - t * (1.1 + ((i * 71) % 89) * 0.01) + t * t;
    c.save();
    c.translate(w * (0.5 + x), h * y);
    c.rotate(i * 7 + t * 8);
    c.fillStyle = colors[i % 4];
    c.fillRect(-unit, -unit, unit * 1.8, unit * Math.sin(i + t * 9));
    c.restore();
  }
  c.restore();
}
