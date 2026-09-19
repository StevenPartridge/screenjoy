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
  ['brick-maze', 'brick-maze', 'BrickMazeElement', .9],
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
