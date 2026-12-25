import { createRandom, seedFrom } from '@screenjoy/runtime';
import { bag, recommend } from './clubs.js';
import { blob, contains, distance, rangeAt, simulateShot, surfaceAt, type Hole, type HoleSettings, type Point } from './course.js';

const TAU = Math.PI * 2;
type Random = () => number;
const betweenPoints = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const vector = (angle: number, length: number) => ({ x: Math.cos(angle) * length, y: Math.sin(angle) * length });

// Shuffle each nine independently. The first three showcase every par and
// the full nine always adds up to 36, even when accessed by a direct link.
function parFor({ seed, index }: HoleSettings) {
  const random = createRandom(seedFrom(seed + '/' + Math.floor(index / 9)));
  const opening = [[4, 3, 5], [3, 5, 4], [3, 4, 5], [5, 4, 3], [5, 3, 4], [4, 5, 3]];
  const order = opening[Math.floor(random() * opening.length)];
  const rest = [3, 4, 4, 4, 4, 5];
  while (rest.length) order.push(...rest.splice(Math.floor(random() * rest.length), 1));
  return order[index % 9];
}

function makeHole(id: string, settings: HoleSettings, par: number, random: Random): Hole {
  const between = (a: number, b: number) => a + random() * (b - a);
  const choice = random();
  const shape = settings.layout === 'mixed' ? choice < .2 ? 'straight' : choice < .5 ? 'bend' : choice < .75 ? 'dogleg' : 'islands' : settings.layout;
  const mirror = random() < .5;
  const point = (x: number, y: number) => ({ x: mirror ? 256 - x : x, y });
  const straight = shape === 'straight';
  const elbow = shape === 'dogleg';
  const tee = point(straight ? between(80, 133) : between(46, 86), par === 3 ? between(176, 202) : between(205, 222));
  const pin = point(straight ? between(94, 155) : between(161, 209), par === 3 ? between(59, 84) : between(39, 55));
  const route = [tee];
  if (par === 4) {
    route.push(elbow ? point(between(52, 86), between(86, 119)) :
      point(straight ? between(100, 132) : between(106, 169), between(117, 144)));
  } else if (par === 5) {
    route.push(point(straight ? between(95, 134) : elbow ? between(49, 74) : between(95, 151), between(143, 170)),
      point(straight ? between(100, 151) : elbow ? between(108, 148) : between(121, 192), between(76, 104)));
  }
  route.push(pin);
  const green = { ...blob(pin.x, pin.y, between(17, 22), between(15, 20)), rotation: between(-.8, .8), wobble: .09, phase: random() * TAU };
  const cup = { x: pin.x + between(-5, 5), y: pin.y + between(-4, 4) };
  const fairway: Hole['fairway'] = [];
  const centers = [...route];
  if (par === 3) {
    const mid = betweenPoints(tee, pin, .5);
    mid.x += (mirror ? 1 : -1) * (elbow ? 45 : straight ? 0 : between(-32, 31));
    centers.splice(1, 0, mid);
  }
  const radii = centers.map((_, i) => i === 0 ? between(13, 17) : between(16, 21));
  const waists: Point[] = [];
  const islands = shape === 'islands';
  for (let i = 0; i < centers.length - 1; i++) {
    const a = centers[i], b = centers[i + 1];
    const radius = radii[i];
    fairway.push({ ...blob(a.x, a.y, radius * 1.16, radius * 1.03), phase: random() * TAU, wobble: .09 });
    if (islands) continue;
    const waist = betweenPoints(a, b, .5);
    waist.x += between(-1, 1) * (straight ? 4 : 12);
    waists.push(waist);
    const neck = between(10, 16);
    fairway.push({ kind: 'lane', start: a, end: waist, startRadius: radius, endRadius: neck },
      { kind: 'lane', start: waist, end: b, startRadius: neck, endRadius: radii[i + 1] });
  }
  const length = route.slice(1).reduce((sum, p, i) => sum + distance(route[i], p), 0);
  const yards = par === 3 ? between(124, 201) : par === 4 ? between(318, 423) : between(504, 599);
  const hole: Hole = {
    id, version: 'g4', settings, shape, tee, green, cup, par, route, fairway, sand: [], water: [], waterRoughBuffer: 4,
    conditions: {
      yardsPerUnit: Math.round(100 * yards / length) / 100,
      wind: vector(random() * TAU, Math.floor(between(3, 19))),
      slope: vector(random() * TAU, Math.floor(between(10, 40)) / 10),
      speed: random() < .24 ? 'Fast' : random() < .3 ? 'Slow' : 'Medium',
    },
    validation: { valid: false, reasons: [], safeRoute: [], attempts: 0, fallback: false, approachShots: 0 },
  };

  const approach = route[route.length - 2];
  const bearing = Math.atan2(approach.y - pin.y, approach.x - pin.x);
  const mixed = settings.hazards === 'mixed';
  const wantSand = settings.hazards === 'sand' || (mixed && random() < .85);
  const wantWater = settings.hazards === 'water' || (mixed && (islands || random() < .78));
  if (wantSand) {
    const count = random() < .54 ? 2 : 1;
    for (let i = 0; i < 40 && hole.sand.length < count; i++) {
      const angle = bearing + (i % 2 ? 1 : -1) * between(.58, 2.65);
      const offset = vector(angle, Math.max(green.rx, green.ry) * 1.13 + between(12, 15));
      const p = { ...blob(pin.x + offset.x, pin.y + offset.y, between(10, 15), between(5, 8)), rotation: angle + Math.PI / 2, wobble: .09, phase: random() * TAU };
      if (Math.min(p.x, p.y, 256 - p.x, 256 - p.y) < 18 || hole.sand.some(q => distance(q, p) < 34)) continue;
      if (route.slice(0, -1).some(q => distance(p, q) < 30)) continue;
      hole.sand.push(p);
    }
  }
  if (wantWater) {
    for (let i = 0; i < 60; i++) {
      const a = centers[0], b = centers[centers.length - 1];
      const lake = betweenPoints(a, b, between(.29, .65));
      const rotation = Math.atan2(b.y - a.y, b.x - a.x);
      const offset = vector(rotation + Math.PI / 2, (random() < .5 ? -1 : 1) * (i < 8 && (elbow || islands) ? between(0, 13) : between(31, 73)));
      const p = { ...blob(lake.x + offset.x, lake.y + offset.y, between(33, 59), between(18, 29)), rotation: rotation + (islands ? Math.PI / 2 : between(-.45, .45)), wobble: .1, phase: random() * TAU };
      if (Math.min(p.x, p.y, 256 - p.x, 256 - p.y) < 14 || surfaceAt(p, hole) !== 'rough') continue;
      if (distance(p, green) < p.rx * 1.14 + 29 || hole.sand.some(q => distance(p, q) < p.rx * 1.14 + 17)) continue;
      if (contains(p, tee, 22) || fairway.some(patch => contains(patch, p, 5))) continue;
      hole.water.push(p);
      break;
    }
  }
  // Striped fast grass offers a running approach, or a shortcut off the tee.
  if (!islands && par > 3 && random() < .72) {
    const leg = Math.floor(random() * (route.length - 1));
    const a = route[leg], b = route[leg + 1];
    const p = waists[leg];
    if (distance(a, b) > 67 && distance(p, green) > 42 && !hole.sand.some(q => distance(p, q) < 33)) {
      hole.fastTurf = { ...blob(p.x, p.y, 13, 8), rotation: Math.atan2(b.y - a.y, b.x - a.x) };
    }
  }
  return hole;
}

/** Check the actual landing pockets, including crosswind, roll and green break. */
export function validateV4(hole: Hole): Hole['validation'] {
  const reasons: string[] = [];
  const { hazards } = hole.settings;
  if (surfaceAt(hole.tee, hole) !== 'fairway') reasons.push('Tee must be on fairway');
  if (surfaceAt(hole.cup, hole) !== 'green' || !contains(hole.green, hole.cup, -8)) reasons.push('Cup needs green on every side');
  if (hazards === 'water' && !hole.water.length) reasons.push('Requested water is missing');
  if (hazards === 'sand' && !hole.sand.length) reasons.push('Requested sand is missing');
  if (hazards === 'none' && (hole.water.length || hole.sand.length)) reasons.push('Unexpected hazard');
  const safeRoute = [{ ...hole.tee }];
  const scale = hole.conditions!.yardsPerUnit;
  const direct = distance(hole.tee, hole.cup) * scale;
  if ((hole.par === 4 && direct < 287) || (hole.par === 5 && direct < 435)) reasons.push('Shortcut too short for par');
  for (const destination of hole.route.slice(1)) {
    const start = safeRoute[safeRoute.length - 1];
    const length = distance(start, destination);
    const club = recommend('fairway', length * scale);
    let safe: Point | undefined;
    for (const option of [club, bag[0]]) {
      const range = rangeAt(start, hole, option);
      if (length > range + 5 || length < 15) continue;
      for (const short of [7, 12, 3]) {
        const aim = betweenPoints(start, destination, 1 - short / length);
        const shot = simulateShot(start, aim, undefined, 0, hole, option);
        if (shot.outcome === 'water' || shot.outcome === 'outside' || distance(shot.end, destination) > 13) continue;
        const expected = destination === hole.route[hole.route.length - 1] ? 'green' : 'fairway';
        if (surfaceAt(shot.end, hole) === expected && [0, 1, 2, 3].every(i => {
          const margin = vector(i * TAU / 4, 5);
          return surfaceAt({ x: shot.end.x + margin.x, y: shot.end.y + margin.y }, hole) === expected;
        })) { safe = shot.end; break; }
      }
      if (safe) break;
    }
    if (!safe) break;
    safeRoute.push(safe);
  }
  if (safeRoute.length !== hole.par - 1 || surfaceAt(safeRoute[safeRoute.length - 1], hole) !== 'green') reasons.push('No safe sequence of approach shots found');
  return { valid: !reasons.length, reasons, safeRoute, approachShots: safeRoute.length - 1, attempts: 1, fallback: false };
}

export function generateV4(settings: HoleSettings, id: string) {
  const random = createRandom(seedFrom(id));
  const par = parFor(settings);
  for (let attempts = 1; attempts <= 24; attempts++) {
    const hole = makeHole(id, settings, par, random);
    hole.validation = { ...validateV4(hole), attempts };
    if (hole.validation.valid) return hole;
  }
  // One pre-checked straight course per par and hazard preset.
  const hole = makeHole(id, { ...settings, layout: 'straight' }, par, () => .5);
  hole.settings = settings;
  hole.fastTurf = undefined;
  if (settings.hazards === 'water' || settings.hazards === 'mixed') hole.water = [blob(177, 140, 32, 43)];
  if (settings.hazards === 'sand' || settings.hazards === 'mixed') hole.sand = [blob(84, 69, 10, 8)];
  hole.validation = { ...validateV4(hole), attempts: 25, fallback: true };
  return hole;
}
