import assert from 'node:assert/strict';
import test from 'node:test';
import { createScene, projectStar, toCamera, fromCamera } from '../packages/starliner/dist/scene.js';
import { buildExterior, exteriorPose, drawExterior } from '../packages/starliner/dist/exterior.js';
import { drawOrbit, orbitLayout } from '../packages/starliner/dist/orbit.js';
import { drawFlight } from '../packages/starliner/dist/flight.js';
import { flightPhase } from '../packages/starliner/dist/warp.js';
import { StarlinerElement } from '../packages/starliner/dist/starliner.js';

function element(seed = '2026', mode = 'ftl') {
  const saver = Object.create(StarlinerElement.prototype);
  const attributes = new Map([['seed', seed], ['mode', mode]]);
  saver.getAttribute = key => attributes.get(key) ?? null;
  saver.setAttribute = (key, value) => attributes.set(key, String(value));
  saver.removeAttribute = key => attributes.delete(key);
  saver.resetScene();
  return saver;
}

test('a seed reproduces the entire cabin and starfield independently of other flights', () => {
  const first = createScene('window-seat');
  createScene('different-seat');
  assert.deepEqual(createScene('window-seat'), first);
  assert.notDeepEqual(createScene('different-seat'), first);
  const scenes = Array.from({ length: 100 }, (_, i) => createScene(String(i)));
  assert.equal(new Set(scenes.map(s => s.direction)).size, 4);
  assert.equal(new Set(scenes.map(s => s.shape)).size, 3);
  assert.equal(new Set(scenes.map(s => s.material.name)).size, 4);
  assert.ok(new Set(scenes.map(s => s.stars.length)).size > 20);
});

test('forward stars move outward and their FTL trails point back to the vanishing point', () => {
  const scene = { ...createScene('forward'), camera: { yaw: 0, pitch: 0, roll: 0 } };
  const star = { x: 0.6, y: 0.3, depth: 0.8, size: 1, tint: 0, phase: 0 };
  const start = projectStar(star, scene, 0, 0.28, 1.6);
  const next = projectStar(star, scene, 0.1, 0.28, 1.6);
  assert.ok(next.x > start.x && next.y < start.y);
  assert.ok(next.tailX < next.x && next.tailY > next.y);
  assert.ok(next.tailX > scene.focus.x && next.tailY < scene.focus.y);
});

test('side views travel in opposite directions, with nearby stars overtaking distant stars', () => {
  const scene = createScene('side');
  const star = { x: 0.5, y: 0.3, depth: 0.52, size: 1, tint: 0, phase: 0 };
  for (const direction of ['port', 'starboard']) {
    const side = { ...scene, camera: { yaw: direction === 'port' ? -Math.PI / 2 : Math.PI / 2, pitch: 0, roll: 0 } };
    const sideStar = { ...star, x: direction === 'port' ? -2 : 2 };
    const a = projectStar(sideStar, side, 0, 0.28, 1.6);
    const b = projectStar(sideStar, side, 0.1, 0.28, 1.6);
    const near = projectStar({ ...sideStar, x: sideStar.x * 0.3 }, side, 0.1, 0.28, 1.6);
    assert.equal(Math.sign(b.x - a.x), direction === 'port' ? -1 : 1);
    const nearStart = projectStar({ ...sideStar, x: sideStar.x * 0.3 }, side, 0, 0.28, 1.6);
    assert.ok(Math.abs(near.x - nearStart.x) > Math.abs(b.x - a.x));
    assert.ok(Math.abs(b.y - a.y) < 1e-10);
    assert.equal(Math.sign(b.x - b.tailX), direction === 'port' ? -1 : 1);
  }
});

test('long flights and narrow viewports retain finite projections through wrapping', () => {
  for (let seed = 0; seed < 10; seed++) {
    const scene = createScene(String(seed));
    for (const star of scene.stars) for (const distance of [0, 4.2, 1000, 1e7]) {
      const projection = projectStar(star, scene, distance, 0.28, 0.4);
      assert.ok(Object.values(projection).every(Number.isFinite));
    }
  }
});

test('mode transitions preserve the seat and ease speed without restarting the flight', () => {
  const saver = element('2026', 'cruise');
  const scene = saver.scene;
  saver.updateFrame(1);
  const cruiseDistance = saver.distance;
  saver.mode = 'ftl';
  saver.attributeDidChange('mode');
  saver.updateFrame(0.05);
  assert.equal(saver.scene, scene);
  assert.ok(saver.warp > 0 && saver.warp < 0.1);
  assert.ok(saver.distance > cruiseDistance);
  for (let i = 0; i < 200; i++) saver.updateFrame(0.05);
  assert.ok(saver.warp > 0.99);
  saver.mode = 'cruise';
  saver.updateFrame(0.05);
  assert.ok(saver.warp < 0.99 && saver.warp > 0.8);
});

test('resizing retains flight state and seed changes reproduce the initial scene', () => {
  const saver = element();
  saver.updateFrame(0.05);
  const distance = saver.distance, stars = saver.scene.stars;
  saver.canvasDidResize();
  assert.equal(saver.distance, distance);
  assert.equal(saver.scene.stars, stars);
  saver.setAttribute('seed', 'another');
  saver.attributeDidChange('seed');
  assert.equal(saver.distance, 0);
  assert.deepEqual(saver.scene, createScene('another'));
});

test('properties normalize framework values and identical frame steps reproduce motion', () => {
  const a = element(), b = element();
  a.speed = '1.5'; b.speed = '1.5';
  for (let i = 0; i < 1000; i++) { a.updateFrame(1 / 30); b.updateFrame(1 / 30); }
  assert.equal(a.distance, b.distance);
  assert.equal(a.speed, 1.5);
  a.speed = 99; assert.equal(a.speed, 8);
  a.speed = null; assert.equal(a.speed, 1);
  a.mode = 'invalid'; assert.equal(a.mode, 'ftl');
  a.mode = 'cruise'; assert.equal(a.mode, 'cruise');
  a.mode = null; assert.equal(a.mode, 'ftl');
});


test('camera rotations round-trip ship coordinates without changing distance', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { camera } = createScene(String(seed));
    const point = { x: 1.3, y: -2.1, z: 4.7 };
    const local = toCamera(point, camera);
    const back = fromCamera(local, camera);
    for (const key of ['x', 'y', 'z']) assert.ok(Math.abs(back[key] - point[key]) < 1e-12);
    assert.ok(Math.abs(Math.hypot(...Object.values(local)) - Math.hypot(...Object.values(point))) < 1e-12);
  }
});

test('aft stars converge and pitched oblique views have diagonal trails', () => {
  const aft = { ...createScene('aft'), camera: { yaw: Math.PI, pitch: 0, roll: 0 } };
  const star = { x: 0.6, y: 0.3, depth: 0.2, size: 1, tint: 0, phase: 0 };
  const a = projectStar(star, aft, 0, 0.5, 1.6);
  const b = projectStar(star, aft, 0.2, 0.5, 1.6);
  assert.ok(Math.abs(b.x - aft.focus.x) < Math.abs(a.x - aft.focus.x));
  assert.ok(Math.abs(b.y - aft.focus.y) < Math.abs(a.y - aft.focus.y));
  const oblique = { ...aft, camera: { yaw: -0.9, pitch: 0.6, roll: 0.1 } };
  const projected = projectStar({ ...star, depth: 0.8 }, oblique, 0, 0.5, 1.6);
  assert.ok(Math.abs(projected.x - projected.tailX) > 0.001);
  assert.ok(Math.abs(projected.y - projected.tailY) > 0.001);
});

test('stars fade at world-cell boundaries and stay hidden behind the camera', () => {
  const scene = { ...createScene('seam'), camera: { yaw: 0, pitch: 0, roll: 0 } };
  const star = { x: 0, y: 0, depth: 0.99999, size: 1, tint: 0, phase: 0 };
  assert.ok(projectStar(star, scene, 0, 0.95, 1.6).brightness < 0.001);
  assert.equal(projectStar({ ...star, depth: 0.2 }, scene, 0, 0.95, 1.6).brightness, 0);
});

test('seeds cover continuous angles and every exterior, including clear seats', () => {
  const scenes = Array.from({ length: 200 }, (_, i) => createScene(String(i)));
  assert.equal(new Set(scenes.map(s => s.camera.yaw)).size, 200);
  assert.equal(new Set(scenes.map(s => s.exterior.kind)).size, 5);
  for (const scene of scenes) {
    const model = buildExterior(scene);
    assert.deepEqual(model, buildExterior(scene));
    assert.ok(model.length < 600);
    assert.equal(model.length === 0, scene.exterior.kind === 'clear');
    for (const face of model) for (const v of face.vertices) assert.ok(Object.values(v).every(Number.isFinite));
    const initial = exteriorPose(scene, 0), later = exteriorPose(scene, 1000);
    if (['hull', 'nacelle'].includes(scene.exterior.kind)) assert.deepEqual(initial, later);
    else {
      assert.ok(Math.abs(initial.x - later.x) <= 0.09);
      assert.ok(Math.abs(initial.y - later.y) <= 0.05);
    }
  }
});

test('exteriors draw bounded finite geometry at desktop and portrait sizes', () => {
  let paths = 0;
  const context = new Proxy({}, {
    get: (_, key) => (...args) => {
      if (key === 'createLinearGradient') {
        assert.ok(args.every(Number.isFinite));
        return { addColorStop() {} };
      }
      if (key === 'moveTo' || key === 'lineTo') {
        assert.ok(args.every(Number.isFinite));
        assert.ok(args.every(n => Math.abs(n) < 10000));
        paths++;
      }
    },
    set: () => true,
  });
  for (let seed = 0; seed < 60; seed++) {
    const scene = createScene(String(seed));
    const model = buildExterior(scene);
    for (const [w, h] of [[900, 600], [320, 700]]) {
      drawExterior(context, scene, model, w, h, 123, 1);
    }
  }
  assert.ok(paths > 1000);
});

test('saved seats keep their cabin and world through portrait and fullscreen reframing', () => {
  for (const [seed, shape, material, kind, ocean] of [
    ['2026', 'oval', 'Brushed titanium', 'nacelle', false],
    ['42', 'chamfered', 'Porcelain', 'convoy', true],
  ]) {
    const scene = createScene(seed);
    assert.deepEqual([scene.shape, scene.material.name, scene.exterior.kind], [shape, material, kind]);
    const reference = orbitLayout(scene, 640, 440);
    for (const [w, h] of [[320, 240], [390, 844], [1920, 1080]]) {
      const layout = orbitLayout(scene, w, h);
      assert.equal(layout.ocean, ocean);
      assert.equal(layout.tilt, reference.tilt);
      assert.equal(layout.opening, reference.opening);
      assert.ok(layout.radius > Math.min(w, h) * 0.22);
      assert.ok(layout.radius <= Math.min(w, h) * 0.5);
      assert.ok((layout.x / w - 0.5) * scene.exterior.side < 0);
      assert.ok(layout.y > 0 && layout.y < h);
    }
  }
});

function captureDraw() {
  const images = [], rays = [], positions = [];
  const ctx = new Proxy({}, {
    get: (_, key) => (...args) => {
      assert.ok(args.filter(a => typeof a === 'number').every(Number.isFinite));
      if (key === 'drawImage') { images.push(args[0]); positions.push(args.slice(1)); }
      if (key === 'transform') rays.push(args);
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return { addColorStop() {} };
    },
    set: () => true,
  });
  return { ctx, images, rays, positions };
}

test('moons change occlusion order and reflected sunlight fades during eclipse', () => {
  const layout = orbitLayout(createScene('2026'), 960, 540);
  const orbit = { layout, planet: { image: { width: 640, height: 256 }, r: 128 }, moon: {} };
  const initial = captureDraw(), eclipse = captureDraw(), later = captureDraw();
  assert.equal(drawOrbit(initial.ctx, orbit, 0), 1);
  assert.equal(initial.images[0], orbit.planet.image);
  assert.equal(drawOrbit(eclipse.ctx, orbit, 65), 0);
  assert.equal(eclipse.images.at(-1), orbit.planet.image);
  assert.equal(drawOrbit(later.ctx, orbit, 105), 1);
});

test('FTL trails vary in length along the same heading', () => {
  const scene = {
    ...createScene('2026'),
    camera: { yaw: 0, pitch: 0, roll: 0 },
    stars: [{ x: 0.5, y: 0.25, depth: 0.8, size: 1, tint: 0, phase: 0 }],
  };
  const lights = { star: {}, trails: [{}], ray: {} };
  const entry = captureDraw(), wave = captureDraw();
  drawFlight(entry.ctx, scene, lights, 720, 495, 0, 1, 0);
  drawFlight(wave.ctx, scene, lights, 720, 495, 0, 1, 3);
  const [[dx, dy]] = entry.rays, [[wx, wy]] = wave.rays;
  assert.ok(Math.hypot(wx, wy) > Math.hypot(dx, dy));
  assert.ok(dx * wx + dy * wy > 0);
  assert.ok(Math.abs(dx * wy - dy * wx) < 1e-9);
});

test('speed scales orbital motion and resize invalidates artwork without resetting the flight', () => {
  const fast = element(), normal = element();
  fast.speed = 2;
  fast.updateFrame(0.025);
  normal.updateFrame(0.05);
  assert.equal(fast.elapsed, normal.elapsed);
  assert.equal(fast.distance, normal.distance);
  const lights = {};
  Object.assign(fast, { orbit: {}, sky: {}, wake: {}, cabin: {}, lights });
  fast.canvasDidResize();
  assert.equal(fast.elapsed, normal.elapsed);
  assert.equal(fast.orbit, undefined);
  assert.equal(fast.sky, undefined);
  assert.equal(fast.wake, undefined);
  assert.equal(fast.cabin, undefined);
  assert.equal(fast.lights, lights);
  fast.elementDidDisconnect();
  assert.equal(fast.lights, undefined);
});

// Reuse cached layers to inspect the actual frame compositor without a DOM.
function windowSeat(mode) {
  const saver = element('11', mode);
  Object.defineProperties(saver, { canvasWidth: { value: 720 }, canvasHeight: { value: 495 } });
  saver.cabin = {};
  saver.sky = {};
  saver.lights = { star: {}, trails: [{}, {}, {}, {}], ray: {} };
  saver.wake = { image: {}, marginX: 80, marginY: 60, dx: 35, dy: 10, zoom: 0.03 };
  saver.orbit = {
    layout: orbitLayout(saver.scene, 720, 495),
    planet: { image: { width: 640, height: 256 }, r: 128 },
    moon: {},
  };
  const frame = () => {
    const { ctx, images, rays, positions } = captureDraw();
    saver.context = ctx;
    saver.drawFrame();
    return {
      planet: images.includes(saver.orbit.planet.image),
      moon: images.includes(saver.orbit.moon),
      wake: images.includes(saver.wake.image),
      sky: positions[images.indexOf(saver.sky)],
      trails: rays.length > 0,
    };
  };
  return { saver, frame };
}

test('quiet orbit has a fixed star background and warp has no local celestial bodies', () => {
  const orbit = windowSeat('cruise'), warp = windowSeat('ftl');
  for (const time of [0, 2.5, 9, 65, 1000]) {
    orbit.saver.updateFrame(time);
    warp.saver.updateFrame(time);
    assert.deepEqual(orbit.frame(), { planet: true, moon: true, wake: false, sky: [0, 0, 720, 495], trails: false });
    assert.deepEqual(warp.frame(), { planet: false, moon: false, wake: true, sky: undefined, trails: true });
  }
});

test('departures and arrivals separate the orbital pass from high-speed streaks', () => {
  const { saver, frame } = windowSeat('cruise');
  for (const mode of ['ftl', 'cruise']) {
    saver.mode = mode;
    saver.attributeDidChange('mode');
    const first = frame();
    assert.equal(first.planet, mode === 'ftl');
    let receding = false, accelerating = false;
    for (let step = 0; step < 85; step++) {
      saver.updateFrame(0.05);
      const { departure, stream } = flightPhase(saver.warp);
      receding ||= departure > 0 && departure < 1;
      accelerating ||= stream > 0 && stream < 1;
      const current = frame();
      assert.equal(current.planet, current.moon);
      assert.ok(!current.planet || !current.trails);
    }
    assert.ok(receding && accelerating);
    assert.equal(frame().trails, mode === 'ftl');
    assert.equal(frame().planet, mode === 'cruise');
  }
});

test('stopped and reduced-motion seats show the selected mode on the very next paint', () => {
  const original = globalThis.window;
  try {
    for (const reason of ['paused', 'speed', 'reduced']) {
      globalThis.window = { matchMedia: () => ({ matches: reason === 'reduced' }) };
      const { saver, frame } = windowSeat('ftl');
      saver.updateFrame(3);
      const { elapsed, distance } = saver;
      if (reason === 'paused') saver.setAttribute('paused', '');
      if (reason === 'speed') saver.speed = 0;
      for (const mode of ['cruise', 'ftl']) {
        saver.mode = mode;
        saver.attributeDidChange('mode');
        assert.equal(frame().trails, mode === 'ftl', reason);
        assert.equal(frame().planet, mode === 'cruise', reason);
        assert.equal(saver.elapsed, elapsed);
        assert.equal(saver.distance, distance);
      }
    }
    const { saver } = windowSeat('ftl');
    saver.setAttribute('motion', 'allow');
    saver.mode = 'cruise';
    saver.attributeDidChange('mode');
    saver.updateFrame(0.05);
    assert.ok(saver.warp > 0 && saver.warp < 1);
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});
