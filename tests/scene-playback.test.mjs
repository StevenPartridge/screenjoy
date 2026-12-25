import assert from 'node:assert/strict';
import test from 'node:test';
import { SaverElement } from '../packages/runtime/dist/index.js';
import { BrickMazeElement } from '../packages/brick-maze/dist/brick-maze.js';

function element(Type) {
  const instance = Object.create(Type.prototype), attributes = new Map();
  instance.getAttribute = key => attributes.get(key) ?? null;
  instance.hasAttribute = key => attributes.has(key);
  instance.setAttribute = (key, value) => attributes.set(key, String(value));
  instance.removeAttribute = key => attributes.delete(key);
  instance.toggleAttribute = (key, value) => value ? attributes.set(key, '') : attributes.delete(key);
  return instance;
}
const scenes = [
  ['night-train-poker', 'night-train-poker', 'NightTrainPokerElement', 1],
  ['atlas-quest', 'atlas-quest', 'AtlasQuestElement', 1],
  ['brick-maze', 'brick-maze', 'BrickMazeElement', 1],
  ['code-rain', 'code-rain', 'CodeRainElement', 1],
  ['downhill-ski', 'downhill-ski', 'DownhillSkiElement', 1],
  ['fishtank', 'fish-tank', 'FishTankElement', .8],
  ['fractal-generator', 'fractal-generator', 'FractalGeneratorElement', .65],
  ['game-of-life', 'game-of-life', 'GameOfLifeElement', 1],
  ['pipes', 'pipes-saver', 'PipesSaverElement', 1],
  ['starliner', 'starliner', 'StarlinerElement', 1],
];

test('every adjustable scene accepts slow, stopped, and fast playback, with finite bounds', async () => {
  for (const [pkg, file, name, fallback] of scenes) {
    const Type = (await import(`../packages/${pkg}/dist/${file}.js`))[name];
    const saver = element(Type);
    for (const speed of [0, .01, .125, 1, 8]) {
      saver.speed = speed;
      assert.equal(saver.speed, speed, pkg);
      assert.equal(saver.animationStopped, speed === 0, pkg);
      saver.setAttribute('speed', String(speed));
      assert.equal(saver.speed, speed, `${pkg} HTML attribute`);
    }
    saver.speed = 100; assert.equal(saver.speed, 8);
    saver.speed = -100; assert.equal(saver.speed, pkg === 'brick-maze' ? -8 : 0);
    for (const invalid of ['NaN', 'Infinity', '-Infinity', 'nope']) {
      saver.speed = invalid; assert.equal(saver.speed, fallback, pkg);
      saver.setAttribute('speed', invalid); assert.equal(saver.speed, fallback, pkg);
    }
    saver.speed = null; assert.equal(saver.speed, fallback, pkg);
  }
});

test('rounded refresh timestamps keep the requested frame cadence without replaying missed frames', () => {
  const { document, requestAnimationFrame } = globalThis;
  let tick;
  globalThis.document = { createElement: () => ({ setAttribute() {} }), visibilityState: 'visible' };
  globalThis.requestAnimationFrame = callback => { tick = callback; return 1; };
  class Probe extends SaverElement {
    attachShadow() { return { append() {} }; }
    hasAttribute() { return false; }
    getAttribute(name) { return name === 'fps' ? String(this.rate) : null; }
    updateFrame(delta) {
      assert.ok(delta >= 0 && delta <= .05);
      this.elapsed += delta;
    }
    drawFrame() { this.draws++; }
  }
  try {
    for (const [hz, rate] of [[60, 12], [60, 30], [60, 60], [120, 30], [120, 24], [144, 30]]) {
      const probe = Object.assign(new Probe(), { active: true, rate, draws: 0, elapsed: 0 });
      probe.syncAnimation();
      for (let i = 0; i < hz * 2; i++) {
        tick(1000 + Math.round(i * 10000 / hz) / 10);
        if (i === 0) probe.elapsed = 0;
        if (i === hz) assert.ok(Math.abs(probe.elapsed - 1) < .001, `${rate} fps should advance one second`);
        assert.equal(probe.draws, 1 + Math.floor(i * rate / hz), `${rate} fps on ${hz} Hz at tick ${i}`);
      }
      probe.elapsed = 0;
      tick(9000);
      assert.equal(probe.elapsed, .05);
      tick(9001);
      assert.equal(probe.draws, rate * 2 + 1);
    }
  } finally {
    globalThis.document = document;
    globalThis.requestAnimationFrame = requestAnimationFrame;
  }
});

test('keepalive overrides visibility only, preserving pause, reduced motion, settled, zero, and disconnect', () => {
  const original = globalThis.document;
  globalThis.document = { visibilityState: 'hidden', fullscreenElement: null };
  try {
    const saver = element(BrickMazeElement);
    Object.assign(saver, { active: true, visible: false, animationSettled: false, motionQuery: { matches: false } });
    assert.equal(saver.shouldAnimate, false);
    saver.keepalive = true; assert.equal(saver.shouldAnimate, true);
    saver.paused = true; assert.equal(saver.shouldAnimate, false);
    saver.paused = false;
    saver.motionQuery.matches = true; assert.equal(saver.shouldAnimate, false);
    saver.setAttribute('motion', 'allow'); assert.equal(saver.shouldAnimate, true);
    saver.speed = 0; assert.equal(saver.shouldAnimate, false);
    saver.speed = -.1; assert.equal(saver.shouldAnimate, true);
    saver.animationSettled = true; assert.equal(saver.shouldAnimate, false);
    saver.animationSettled = false;
    saver.active = false; assert.equal(saver.shouldAnimate, false);
    saver.active = true;
    saver.keepalive = 'false'; assert.equal(saver.hasAttribute('keepalive'), false);
    assert.equal(saver.shouldAnimate, false);
  } finally { globalThis.document = original; }
});

test('the fullscreen attribute requests bounded quality without invoking the fullscreen API', () => {
  const original = globalThis.document;
  globalThis.document = { fullscreenElement: null };
  try {
    const saver = element(SaverElement);
    assert.equal(saver.isInFullscreen, false);
    saver.fullscreen = true; assert.equal(saver.isInFullscreen, true);
    saver.fullscreen = 'false'; assert.equal(saver.isInFullscreen, false);
  } finally { globalThis.document = original; }
});

test('reverse maze travel preserves the route and reverses the view-space motion', () => {
  const make = speed => {
    const maze = element(BrickMazeElement);
    maze.speed = speed;
    maze.grid = Array.from({length: 5}, () => Array(5).fill(1));
    for (const x of [1, 2, 3]) maze.grid[1][x] = 0;
    maze.random = () => 0;
    maze.camera = { x: 1.5, y: 1.5, angle: 0, cellX: 1, cellY: 1, heading: 0, targetAngle: 0, progress: 0, phase: 'move' };
    return maze;
  };
  for (const rate of [.01, 1, 8]) {
    const forward = make(rate), reverse = make(-rate);
    forward.updateFrame(.05); reverse.updateFrame(.05);
    assert.ok((forward.camera.x - 1.5) * Math.cos(forward.viewAngle) > 0);
    assert.ok((reverse.camera.x - 1.5) * Math.cos(reverse.viewAngle) < 0);
    for (let i = 0; i < 2000; i++) {
      forward.updateFrame(.05); reverse.updateFrame(.05);
      assert.deepEqual(forward.camera, reverse.camera);
      assert.equal(reverse.grid[Math.floor(reverse.camera.y)][Math.floor(reverse.camera.x)], 0);
      assert.ok(Number.isFinite(reverse.viewAngle));
    }
  }
});

test('randomize fills only omitted scene settings and keeps the chosen values on reconnect', async () => {
  const options = {
    'atlas-quest': ['speed'],
    'night-train-poker': ['speed'],
    'brick-maze': ['seed', 'speed'],
    'code-rain': ['seed', 'speed', 'mode', 'palette', 'glyphs', 'flow', 'density', 'size', 'trail', 'mutation', 'glow', 'brightness', 'signals', 'contrast', 'interval'],
    'downhill-ski': ['seed', 'speed', 'mode'],
    'fishtank': ['seed', 'speed', 'population'],
    'fractal-generator': ['seed', 'speed', 'mode'],
    'game-of-life': ['seed', 'speed', 'rule', 'palette', 'lens', 'pattern', 'scale', 'trails', 'density'],
    'pipes': ['seed', 'speed', 'mode', 'density'],
    'starliner': ['seed', 'speed', 'mode'],
    'pocket-golf': ['seed', 'layout', 'hazards'],
  };
  for (const [pkg, file, name] of [...scenes, ['pocket-golf', 'pocket-golf', 'PocketGolfElement']]) {
    const Type = (await import(`../packages/${pkg}/dist/${file}.js`))[name];
    const saver = element(Type);
    assert.equal(saver.randomize, false);
    saver.randomize = 'false';
    assert.equal(saver.randomize, false);
    saver.randomize = true;
    assert.equal(saver.randomize, true);
    // Stop at the first scene hook, before the runtime requires a browser.
    const connected = new Error('reached scene initialization');
    saver.elementDidConnect = () => { throw connected; };
    assert.throws(() => saver.connectedCallback(), connected);
    const values = options[pkg].map(key => saver.getAttribute(key));
    assert.ok(values.every(value => value !== null), pkg);
    if (pkg !== 'pocket-golf') assert.ok(saver.speed > 0);
    if (pkg === 'atlas-quest' || pkg === 'night-train-poker') assert.equal(saver.getAttribute('seed'), null);
    for (const key of ['motion', 'keepalive', 'paused', 'fullscreen', 'fps', 'review', 'message', 'hole-index']) {
      assert.equal(saver.getAttribute(key), null, pkg + '.' + key);
    }
    saver.active = false;
    assert.throws(() => saver.connectedCallback(), connected);
    assert.deepEqual(options[pkg].map(key => saver.getAttribute(key)), values);

    const pinned = element(Type);
    const fixed = { seed: 'keeper', speed: '0', paused: '', fps: '12', motion: 'auto', palette: 'neon', rule: 'maze', mode: 'classic', message: 'hello', layout: 'bend' };
    for (const [key, value] of Object.entries(fixed)) pinned.setAttribute(key, value);
    pinned.active = true;
    pinned.randomize = true;
    for (const [key, value] of Object.entries(fixed)) assert.equal(pinned.getAttribute(key), value, pkg + '.' + key);
    if (pkg === 'game-of-life') assert.ok(pinned.density < 0.2, 'use the fixed rule to pick density');
  }
});
