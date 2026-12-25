import { createRandom, seedFrom } from '@screenjoy/runtime';
import { distance, surfaceAt, type Hole, type Patch, type Point } from './course.js';
import {
  type Brush,
  type Island,
  islandFor,
  cream,
  gradient,
  ink,
  landmark,
  line,
  oval,
  pine,
  polygon,
  rock,
  stroke,
  TAU,
  tree,
} from './illustration.js';

export function courseView(width: number, height: number, hole: Hole, putting: boolean) {
  const greenSpan = Math.max(hole.green.rx, hole.green.ry) * 2.3 + 12;
  const span = putting ? (hole.conditions ? greenSpan : 98) : 256;
  const scale = Math.min(width / (span * 1.13), (height * 0.95) / span);
  const sy = Math.min(scale, (height * 0.69) / span);
  return {
    x: width / 2 - (putting ? hole.cup.x : 128) * scale,
    y: height * 0.46 - (putting ? hole.cup.y : 128) * sy,
    scale,
    sy,
    putting,
  };
}

export type View = ReturnType<typeof courseView>;

export function toWorld(p: Point, view: View) {
  return { x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.sy };
}

// Trace the same radial function as contains(). All subpaths wind clockwise,
// including the perpendicular end caps of a tapered lane, so overlaps fill once.
function outline(c: Brush, patches: Patch[], pad = 0) {
  c.beginPath();
  for (const p of patches) {
    if (p.kind === 'lane') {
      const a = Math.atan2(p.end.y - p.start.y, p.end.x - p.start.x) - Math.PI / 2;
      c.moveTo(p.end.x + Math.cos(a) * (p.endRadius + pad), p.end.y + Math.sin(a) * (p.endRadius + pad));
      c.arc(p.end.x, p.end.y, p.endRadius + pad, a, a + Math.PI);
      c.arc(p.start.x, p.start.y, p.startRadius + pad, a + Math.PI, a + TAU);
    } else {
      const cos = Math.cos(p.rotation),
        sin = Math.sin(p.rotation);
      for (let i = 0; i < 144; i++) {
        const a = (i * TAU) / 144;
        const r = 1 + p.wobble * (Math.sin(a * 3 + p.phase) + 0.4 * Math.sin(a * 5 - p.phase));
        const x = (p.rx + pad) * r * Math.cos(a),
          y = (p.ry + pad) * r * Math.sin(a);
        const u = p.x + x * cos - y * sin,
          v = p.y + x * sin + y * cos;
        if (!i) c.moveTo(u, v);
        else c.lineTo(u, v);
      }
    }
    c.closePath();
  }
}

function cut(c: Brush, patches: Patch[], color: string | CanvasGradient, pad = 0) {
  outline(c, patches, pad);
  c.fillStyle = color;
  c.fill();
}

type Random = () => number;

function meadow(c: Brush, island: Island, random: Random) {
  c.fillStyle = gradient(c, 0, 256, island.turf);
  c.fillRect(-10, -10, 276, 276);
  for (let i = 0; i < 62; i++) {
    const x = random() * 264,
      y = random() * 264;
    oval(c, x, y, 8 + random() * 25, 5 + random() * 18, i % 2 ? '#f2ff8b0f' : '#0558590e');
  }
  for (let i = 0; i < 2650; i++) {
    const x = random() * 260 - 2,
      y = random() * 260 - 2;
    const color = i % 2 ? '#fdff9f52' : '#03514b38';
    line(c, color, 0.58, x, y, x + random() * 1.4, y - 0.55);
    if (i % 5 === 0) line(c, color, 0.58, x, y, x - 0.45, y - 1.1);
  }
}

function fairway(c: Brush, hole: Hole) {
  cut(c, hole.fairway, '#206f4855', 2.4);
  cut(c, hole.fairway, '#74cb4a', 1.35);
  const twilight = islandFor(hole).name === 'Moonrise';
  cut(c, hole.fairway, gradient(c, 0, 230, twilight ? ['#83e6a0', '#32b998', '#7dd782'] : ['#c7ea59', '#8fd63c', '#b1e850']));
  c.save();
  c.clip();
  c.translate(128, 128);
  c.rotate(0.56);
  for (let i = -192; i <= 192; i += 22) {
    c.fillStyle = '#408f3c33';
    c.fillRect(i, -192, 11, 384);
    c.fillStyle = '#fff8911c';
    c.fillRect(-192, i, 384, 11);
  }
  c.restore();
}

function fastTurf(c: Brush, hole: Hole) {
  const patch = hole.fastTurf;
  if (!patch) return;
  c.save();
  outline(c, hole.fairway);
  c.clip();
  cut(c, [patch], '#fff6a8', .8);
  cut(c, [patch], '#228c70');
  cut(c, [patch], '#49d7a4', -1);
  c.translate(patch.x, patch.y);
  c.rotate(patch.rotation);
  for (const x of [-6, 0, 6]) {
    line(c, '#258c74', 2.9, x - 2, -3, x + 1, 0, x - 2, 3);
    line(c, '#f3ffd0', 1.75, x - 2, -3, x + 1, 0, x - 2, 3);
  }
  c.restore();
}

function puttingGreen(c: Brush, hole: Hole, close: boolean) {
  const patches = [hole.green];
  if (hole.conditions) {
    cut(c, patches, '#396d4c', 3.35);
    cut(c, patches, '#69c64d', 3);
  }
  if (!hole.conditions) {
    cut(c, patches, '#276a4d77', 2.5);
    cut(c, patches, '#68c949', 1.7);
  }
  cut(c, patches, '#ebff94', 0.55);
  cut(c, patches, gradient(c, hole.green.y - 25, hole.green.y + 25, close ? ['#a3e874', '#50c580'] : ['#e6f97b', '#b6eb49']));
  c.save();
  c.clip();
  if (close && hole.conditions) {
    const { slope } = hole.conditions;
    c.save();
    c.translate(hole.green.x, hole.green.y);
    c.rotate(.55);
    for (let u = -35; u <= 35; u += 4) {
      c.fillStyle = '#ffffc20f';
      c.fillRect(u, -35, 2, 70);
    }
    c.restore();
    c.translate(hole.cup.x, hole.cup.y);
    // A grid cut to the green. The little chevrons follow the same fall
    // line as the simulated ball and remain readable with motion disabled.
    for (let i = -7; i <= 7; i++) {
      const u = i * 4;
      line(c, '#196d6052', .085, -32, u, 32, u);
      line(c, '#196d6052', .085, u, -32, u, 32);
      for (let j = -7; j <= 7; j++) {
        oval(c, u, j * 4, .096, .096, '#fffedfdb');
        if ((i + j) % 2) continue;
        c.save();
        c.translate(u + 2, j * 4 + 2);
        c.rotate(Math.atan2(slope.y, slope.x));
        const size = 1.1 + Math.hypot(slope.x, slope.y) * .23;
        c.scale(size, size);
        line(c, '#196952bb', .13, -.2, -.32, .16, 0, -.2, .32);
        line(c, '#f3ffd6bb', .09, -.29, -.32, .07, 0, -.29, .32);
        c.restore();
      }
    }
  }
  for (let r = 14; r < 45; r += 6) {
    c.beginPath();
    c.arc(hole.green.x, hole.green.y, r, 0, TAU);
    stroke(c, '#78be3219', 3);
  }
  c.restore();
}

function bunker(c: Brush, hole: Hole, random: Random) {
  for (const p of hole.sand) {
    cut(c, [p], '#42844088', 1.15);
    cut(c, [p], '#a56436');
    c.save();
    c.clip();
    c.translate(0, 1.5);
    cut(c, [p], gradient(c, p.y - 8, p.y + 8, ['#efad55', '#ffdd8c', '#fff3bf']));
    for (let i = 0; i < 85; i++) {
      oval(c, p.x + random() * 32 - 16, p.y + random() * 32 - 16, 0.4, 0.29, i % 2 ? '#ba793898' : cream);
    }
    c.restore();
  }
}

function ripples(c: Brush, random: Random, x: number, y: number, w: number, h: number, count: number) {
  for (let i = 0; i < count; i++) {
    const u = x + random() * w,
      v = y + random() * h;
    const l = 1 + random() * 6;
    line(c, i % 4 ? '#c4fff959' : '#08689230', 0.45 + random() * 0.5, u - l, v, u, v, u + l * 0.5, v - 0.45);
    if (i % 5 === 0) line(c, '#ffffff88', 0.56, u + 1, v + 1.35, u + 4, v + 1.35);
    if (i % 13 === 0) {
      line(c, '#fffde3', 0.82, u - 1.8, v, u + 1.8, v);
      line(c, '#fffde3', 0.7, u, v - 1.9, u, v + 1.9);
    }
  }
}

function pond(c: Brush, hole: Hole, random: Random) {
  const buffer = hole.waterRoughBuffer ?? 0;
  for (const p of hole.water) {
    c.save();
    cut(c, [p], '#246c51', 1.3);
    cut(c, [p], '#146a75');
    c.clip();
    c.translate(0, 1.6);
    cut(c, [p], '#c8ffe1');
    cut(c, [p], '#58e4c9', -1.1);
    cut(c, [p], gradient(c, p.y - 34, p.y + 42, ['#116fa6', '#12aec9', '#49e4d2']), -3);
    ripples(c, random, p.x - 65, p.y - 66, 130, 130, 300);
    for (let i = 0; i < 6; i++) {
      const angle = (i * TAU) / 6 + random() * 0.4;
      const u = Math.cos(angle) * p.rx * 0.74,
        v = Math.sin(angle) * p.ry * 0.74;
      const x = p.x + u * Math.cos(p.rotation) - v * Math.sin(p.rotation);
      const y = p.y + v * Math.cos(p.rotation) + u * Math.sin(p.rotation);
      if (surfaceAt({ x, y }, hole) !== 'water') continue;
      for (let j = 0; j < 3; j++) {
        const dx = x + random() * 6 - 3,
          dy = y + random() * 4 - 2;
        oval(c, dx, dy + 0.6, 1.8, 1.2, '#0c736a');
        oval(c, dx, dy, 1.8, 1.2, '#9fd84d');
        if (j === 2) oval(c, dx, dy - 0.5, 0.9, 0.7, '#fff9b9');
      }
    }
    c.translate(0, -1.6);
    if (buffer) {
      cut(c, hole.fairway, '#5ce0c3', buffer + 2.4);
      cut(c, hole.fairway, '#b9ffe4', buffer + 1);
      cut(c, hole.fairway, '#22664e', buffer + 0.45);
    }
    c.restore();
  }
  if (buffer && hole.water.length) {
    c.save();
    outline(c, hole.water, 1.4);
    c.clip();
    cut(c, hole.fairway, '#50a550', buffer);
    c.restore();
  }
}

// Pick clearings that fit the entire silhouette. Trees are decoration on
// playable rough, never colliders. Keep the direct sight line clear too.
export function plantIsland(hole: Hole, random: Random) {
  const plants: { x: number; y: number; size: number; kind: 'tree' | 'rock' | 'landmark'; variety: number }[] = [];
  const { tee, cup } = hole;
  function fits(x: number, y: number, w: number, h: number) {
    const center = { x, y: y - h * 0.5 };
    const sightline = Math.abs((cup.x - tee.x) * (center.y - tee.y) - (cup.y - tee.y) * (x - tee.x)) / (distance(cup, tee) || 1);
    if (sightline < w + 6 && center.y > cup.y && center.y < tee.y) return false;
    if (
      plants.some(
        (p) => Math.abs(p.x - x) < w + (p.kind === 'landmark' ? 22 : 2) && y > p.y - (p.kind === 'landmark' ? 50 : 6) && y - h < p.y + 4,
      )
    )
      return false;
    for (let u = -w; u <= w; u += w / 2)
      for (let v = -h; v <= 4; v += h / 5) {
        if (surfaceAt({ x: x + u, y: y + v }, hole) !== 'rough') return false;
      }
    return true;
  }
  const side = cup.x > 128 ? 1 : -1;
  for (let i = 0; i < 90; i++) {
    const x = 128 - side * (i < 45 ? 1 : -1) * (57 + random() * 40),
      y = 66 + random() * (i < 18 ? 24 : 143);
    if (fits(x, y, 25, 51)) {
      plants.push({ x, y, size: 1, kind: 'landmark', variety: 0 });
      break;
    }
  }
  for (let i = 0; i < 52; i++) {
    const cx = (((i % 7) + random()) * 256) / 7,
      cy = (((i % 6) + random()) * 256) / 6;
    const count = 2 + random() * 6;
    for (let j = 0; j < count; j++) {
      const x = cx + random() * 38 - 19,
        y = cy + random() * 30 - 15;
      const stone = random() < 0.16;
      const size = 0.62 + random() * 0.77;
      if (x < 7 || x > 249 || y > 252 || !fits(x, y, (stone ? 5 : 10) * size, (stone ? 5 : 24) * size)) continue;
      plants.push({ x, y, size, kind: stone ? 'rock' : 'tree', variety: random() });
    }
  }
  return plants.sort((a, b) => a.y - b.y);
}

function garden(c: Brush, hole: Hole, island: Island, random: Random) {
  const plants = plantIsland(hole, random);
  for (const p of plants) {
    if (p.kind === 'landmark') {
      for (let i = 0; i < 11; i++) {
        const x = p.x + Math.sin(i * 0.47) * 5,
          y = p.y + 7 + i * 2.65;
        if (surfaceAt({ x, y: y + 2 }, hole) !== 'rough') break;
        oval(c, x, y, 2.6, 1, '#9a9748');
        oval(c, x, y - 0.45, 2.5, 1, '#ffe39d');
      }
    }
    if (p.kind === 'tree') {
      oval(c, p.x + 4 * p.size, p.y, 10 * p.size, 4.8 * p.size, '#114d4859');
      oval(c, p.x, p.y, 4 * p.size, 2 * p.size, '#1c573f70');
    }
  }
  for (let i = 0; i < 100; i++) {
    const x = 3 + random() * 250,
      y = 3 + random() * 250;
    if (
      surfaceAt({ x, y }, hole) !== 'rough' ||
      surfaceAt({ x: x - 3, y: y - 3 }, hole) !== 'rough' ||
      surfaceAt({ x: x + 3, y: y + 3 }, hole) !== 'rough'
    )
      continue;
    const color = ['#fff8dc', '#ffe055', '#fe846e'][i % 3];
    for (let j = 0; j < 5; j++) {
      const u = x + random() * 6 - 3,
        v = y + random() * 3 - 1.5;
      line(c, '#197251', 0.65, u, v, u - 0.6, v - 1.5);
      oval(c, u - 0.4, v - 1.3, 0.72, 0.66, color);
    }
  }
  for (const p of plants) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(p.size, p.size);
    if (p.kind === 'landmark') landmark(c, island);
    else if (p.kind === 'rock') rock(c);
    else tree(c, island, p.variety);
    c.restore();
  }
  return plants.find((p) => p.kind === 'landmark');
}

function sailboat(c: Brush) {
  oval(c, 0, 1, 15, 3, '#03789980');
  line(c, '#ebfff8', 1, -14, 1, 12, 1, 16, 0);
  polygon(c, ink, -12, -4, 13, -4, 8, 0, -8, 0);
  polygon(c, '#ee6541', -12, -4, 13, -4, 11, -2, -11, -2);
  line(c, ink, 0.8, 0, -4, 0, -28);
  polygon(c, cream, -1, -26, -1, -6, -12, -6);
  polygon(c, '#fff', 1, -22, 10, -6, 1, -6);
  polygon(c, '#ff9560', -1, -18, -1, -13, -8, -13, -5.4, -18);
  polygon(c, '#ff6446', 0, -29, 0, -25, 7, -27);
}

function pier(c: Brush) {
  c.save();
  c.translate(270, 182);
  oval(c, 12, 3, 30, 11, '#13678275');
  c.fillStyle = '#804338';
  c.fillRect(-15, -6, 47, 16);
  for (let x = -14; x < 32; x += 4.2) {
    c.fillStyle = '#dc8851';
    c.fillRect(x, -7, 3.85, 14);
    c.fillStyle = '#ffcb7a';
    c.fillRect(x, -7, 3.85, 12);
  }
  for (const x of [-8, 10, 28])
    for (const y of [-7, 7]) {
      line(c, '#783d32', 3.6, x, y - 4, x, y + 1);
      oval(c, x, y - 4, 2, 1.5, '#ffce85');
      line(c, cream, 1, x - 1.5, y - 1.5, x + 1.5, y - 1.5);
    }
  c.translate(17, 24);
  oval(c, 0, 1, 15, 6, '#126e8766');
  oval(c, 0, -1, 15, 6, '#d44237');
  oval(c, 0, -2, 14, 5, '#ffce7d');
  oval(c, 0, -2, 10, 3.5, '#9a5232');
  line(c, cream, 2, -4, -5, -4, 1);
  line(c, cream, 2, 4, -5, 4, 1);
  c.restore();
}

function ocean(c: Brush, island: Island, view: View, w: number, h: number, random: Random) {
  const left = -view.x / view.scale,
    top = -view.y / view.sy;
  const width = w / view.scale,
    height = h / view.sy;
  c.fillStyle = gradient(c, top, top + height, island.sea);
  c.fillRect(left - 1, top - 1, width + 2, height + 2);
  ripples(c, random, left, top, width, height, Math.min(2300, (width * height) / 144));
  // A fringe of small outcrops and yachts fills the extra sea on wide
  // and portrait screens. Keep their positions independent of the course.
  for (let i = -2; i <= 2; i++)
    for (let j = -3; j <= 3; j++) {
      if (!i && !j) continue;
      const x = 128 + j * 207 + random() * 65 - 32,
        y = 128 + i * 226 + random() * 60 - 30;
      if (x < left - 35 || x > left + width + 35 || y < top - 20 || y > top + height + 40) continue;
      c.save();
      c.translate(x, y);
      if ((i + j) % 2 && !(i === 0 && j === 1)) sailboat(c);
      else {
        oval(c, 0, 0, 32, 18, '#7debd793');
        oval(c, 0, 0, 25, 13, '#ebffeb');
        oval(c, 0, -1, 24, 13, '#d89657');
        oval(c, 0, -3, 24, 13, '#ffde87');
        oval(c, 0, -5, 21, 11, island.turf[1]);
        for (const [a, b] of [
          [-9, -6],
          [5, -8],
          [-1, 0],
        ]) {
          c.save();
          c.translate(a, b);
          pine(c, island.tree);
          c.restore();
        }
        c.translate(13, -1);
        rock(c);
      }
      c.restore();
    }
  for (let i = 0; i < 20; i++) {
    const side = i % 2 ? 1 : -1;
    const u = -20 + random() * 296,
      v = 128 + side * (148 + random() * 26);
    c.save();
    c.translate(i % 4 < 2 ? u : v, i % 4 < 2 ? v : u);
    const size = 0.6 + random() * 0.76;
    c.scale(size, size);
    oval(c, 0, 0, 7, 4, '#dbffff94');
    rock(c);
    c.restore();
  }
  if (width > 340) pier(c);
}

function coast(c: Brush, random: Random) {
  const edge: Point[] = [];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 29; i++) {
      const u = i === 0 ? 1 : i * 8.9 + random() * 4,
        v = i === 0 ? 1 : -1.3 - random() * 4;
      edge.push(
        [
          { x: u, y: v },
          { x: 256 - v, y: u },
          { x: 256 - u, y: 256 - v },
          { x: v, y: 256 - u },
        ][side],
      );
    }
  }
  function layer(y: number, color: string, width: number) {
    c.beginPath();
    edge.forEach((p, i) => {
      if (i === 0) c.moveTo(p.x, p.y + y);
      else c.lineTo(p.x, p.y + y);
    });
    c.closePath();
    stroke(c, color, width);
    c.fillStyle = color;
    c.fill();
  }
  layer(9, '#5fe4c877', 29);
  layer(10, '#abffdf99', 16);
  layer(10, '#e1fff3', 8);
  layer(11, '#186978', 4);
  layer(9, '#9e5842', 3);
  layer(6, '#db8650', 3);
  for (let i = 29; i < edge.length; i++) {
    const a = edge[i],
      b = edge[(i + 1) % edge.length];
    polygon(c, i % 3 ? '#ffc16c' : '#b76946', a.x, a.y, b.x, b.y, b.x, b.y + 8, a.x, a.y + 10);
  }
  layer(3, '#ffe38c', 2.5);
  layer(1, '#2a714a', 1.6);
  layer(0, '#d8f68b', 1.5);
  c.clip();
}

export function paintIsland(c: Brush, hole: Hole, view: View, width: number, height: number) {
  const island = islandFor(hole);
  const random = createRandom(seedFrom(hole.id));
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.translate(view.x, view.y);
  c.scale(view.scale, view.sy);
  ocean(c, island, view, width, height, createRandom(seedFrom(hole.id + '/sea')));
  coast(c, random);
  meadow(c, island, random);
  // A fine painted boundary marks the exact 256-unit playable square.
  c.strokeStyle = '#ffffd085';
  c.lineWidth = 0.65;
  c.setLineDash([3, 3]);
  c.strokeRect(0, 0, 256, 256);
  c.setLineDash([]);
  c.beginPath();
  c.rect(0, 0, 256, 256);
  c.clip();
  if (hole.waterRoughBuffer) {
    pond(c, hole, random);
    fairway(c, hole);
  } else {
    fairway(c, hole);
    pond(c, hole, random);
  }
  fastTurf(c, hole);
  bunker(c, hole, random);
  puttingGreen(c, hole, !!hole.conditions && view.putting);
  const building = garden(c, hole, island, random);
  // A pair of lacquered course markers flanks the actual teeing spot.
  c.translate(hole.tee.x, hole.tee.y);
  if (hole.conditions) {
    c.fillStyle = '#1e764d66';
    c.fillRect(-10.5, -4.7, 21, 10.5);
    c.fillStyle = '#87cf42';
    c.fillRect(-10, -4.2, 20, 9);
    for (const x of [-10, -2, 6]) {
      c.fillStyle = '#b0e94d';
      c.fillRect(x, -4, 4, 8.6);
    }
  }
  for (const x of [-9, 9]) {
    oval(c, x + 1, 1, 2.6, 1.1, '#27694795');
    oval(c, x, 0, 1.95, 1.98, '#aa3d3d');
    oval(c, x, -0.72, 1.85, 1.55, '#ff6344');
    oval(c, x - 0.55, -1.4, 0.72, 0.5, cream);
  }
  c.restore();
  return building;
}

// Keep the whole wake on open water, including on holes where the fairway
// cuts through the centre of the original pond.
export function duckPond(hole: Hole) {
  for (const p of hole.water) {
    for (const dy of [0, -12, 12, -24, 24])
      for (const dx of [0, -12, 12, -24, 24]) {
        const x = p.x + dx,
          y = p.y + dy;
        if ([-13, -6, 0, 6, 13].every((u) => [-8, 0, 6].every((v) => surfaceAt({ x: x + u, y: y + v }, hole) === 'water'))) return { x, y };
      }
  }
}

export function ducks(c: Brush, pond: Point, time: number) {
  c.save();
  c.translate(pond.x + 2 * Math.sin(time * 0.8), pond.y + Math.sin(time * 1.6));
  for (let i = 0; i < 3; i++) {
    c.save();
    const small = i > 0;
    c.translate(5 - i * 6, i === 1 ? -1.5 : 1);
    if (small) c.scale(0.55, 0.55);
    c.translate(0, Math.sin(time * 3 - i) * 0.55);
    oval(c, 0, 1, 5, 1.2, '#026b8e88');
    line(c, '#c4ffef', 0.64, -4, 0.8, -7, 0);
    oval(c, 0, 0, 3.8, 2.15, small ? '#ffcf37' : '#fff9dc');
    oval(c, -1, -0.4, 2, 1.25, small ? '#ff992a' : '#b27351');
    line(c, '#ff9931', 1.2, 3, -2, 5, -2);
    oval(c, 2.5, -2.6, 2, 2, small ? '#ffdc47' : '#0b6145');
    oval(c, 3, -3, 0.5, 0.5, small ? ink : cream);
    c.restore();
  }
  c.restore();
}
