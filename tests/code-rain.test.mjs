import assert from "node:assert/strict";
import test from "node:test";
import { CodeRainElement } from "../packages/code-rain/dist/code-rain.js";
import { makeStreams } from "../packages/code-rain/dist/rain.js";

function element(width = 320, height = 200) {
  const rain = Object.create(CodeRainElement.prototype);
  const attrs = new Map();
  rain.getAttribute = key => attrs.get(key) ?? null;
  rain.setAttribute = (key, value) => {
    attrs.set(key, String(value));
    rain.attributeDidChange(key);
  };
  rain.layoutCanvasWidth = width;
  rain.layoutCanvasHeight = height;
  rain.resetScene();
  return rain;
}

// Record both drawing passes so time-dependent light, letters and water all
// participate in comparisons, without requiring fonts or a browser in CI.
function frame(rain) {
  const marks = [];
  function context(width) {
    return {
      canvas: { width },
      globalAlpha: 1,
      save() {}, restore() {}, beginPath() {}, stroke() {},
      fillRect(...args) { marks.push(["rect", this.fillStyle, this.globalAlpha, ...args]); },
      ellipse(...args) { marks.push(["ring", this.strokeStyle, this.globalAlpha, ...args]); },
      drawImage(source, ...args) {
        assert.ok(args.every(Number.isFinite));
        assert.ok(this.globalAlpha >= 0 && this.globalAlpha <= 1);
        marks.push(["image", source.width, this.globalAlpha, ...args]);
      },
    };
  }
  rain.atlas = { sheet: { width: 1296 }, medium: { width: 648 }, small: { width: 324 } };
  rain.haze = context(Math.ceil(rain.canvasWidth / 3));
  rain.context = context(rain.canvasWidth);
  rain.drawFrame();
  return marks;
}

test("the seeded first frame contains rain and ripples and is stable across redraws", () => {
  const rain = element();
  const initial = frame(rain);
  assert.ok(initial.some(([kind]) => kind === "ring"));
  assert.deepEqual(frame(rain), initial);
  rain.regenerate("another channel");
  assert.notDeepEqual(frame(rain), initial);
  rain.regenerate(10101);
  assert.deepEqual(frame(rain), initial);
});

test("one playback clock drives the entire scene, even across impacts and wraps", () => {
  const normal = element();
  const fast = element();
  fast.speed = 4;
  for (let i = 0; i < 640; i++) normal.updateFrame(1 / 32);
  for (let i = 0; i < 200; i++) fast.updateFrame(1 / 64);
  fast.speed = 0;
  const stopped = frame(fast);
  fast.updateFrame(100);
  assert.deepEqual(frame(fast), stopped);
  fast.speed = 2;
  for (let i = 0; i < 120; i++) fast.updateFrame(1 / 32);
  assert.deepEqual(frame(fast), frame(normal));
  assert.notDeepEqual(frame(fast), stopped);
});

test("a stream strikes its own surface before its ripple decays and the lane recycles", () => {
  const streams = makeStreams(860, 484, 1, 42);
  for (const lane of streams.filter(lane => lane.depth > 0.6)) {
    const hit = lane.period - lane.phase + lane.flight;
    lane.sample(hit - 0.1, 860, 484);
    assert.ok(lane.head < lane.surface);
    assert.equal(lane.ripple, 0);
    lane.sample(hit + 0.01, 860, 484);
    assert.ok(lane.head > lane.surface && lane.ripple > 0);
    lane.sample(hit + lane.period - lane.flight - 0.0001, 860, 484);
    assert.equal(lane.ripple, 0);
    assert.equal(lane.glow, 0);
  }
});

test("density, resize and disconnect keep the scene bounded", () => {
  const rain = element(258, 560);
  rain.density = 0.1;
  const sparse = rain.streams.length;
  assert.equal(rain.density, 0.45);
  rain.density = 2;
  assert.equal(rain.density, 1.6);
  assert.ok(rain.streams.length > sparse);
  for (const [width, height] of [[110, 64], [258, 560], [860, 484]]) {
    rain.layoutCanvasWidth = width;
    rain.layoutCanvasHeight = height;
    rain.canvasDidResize();
    const count = rain.streams.length;
    rain.updateFrame(86400);
    frame(rain);
    assert.equal(rain.streams.length, count);
    assert.ok(rain.streams.every(s => s.x >= 0 && s.x < width && s.surface < height));
  }
  rain.elementDidDisconnect();
  assert.equal(rain.streams.length, 0);
  assert.equal(rain.haze, undefined);
  assert.equal(rain.atlas, undefined);
});
