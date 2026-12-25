import assert from "node:assert/strict";
import test from "node:test";
import { CodeRainElement } from "../packages/code-rain/dist/code-rain.js";
import { signalAt, signalWindow } from "../packages/code-rain/dist/signals.js";
import { choices, ranges, shuffleRain, shuffleRainScene } from "@screenjoy/code-rain/settings";

test("a full shuffle changes every Code Rain control and leaves custom text alone", () => {
  const fields = ["seed", "speed", ...Object.keys(choices), ...Object.keys(ranges)].sort();
  let previous = { ...shuffleRainScene(), message: "LOOK AGAIN", release: "preview" };
  for (let i = 0; i < 40; i++) {
    const roll = shuffleRainScene(previous);
    assert.deepEqual(Object.keys(roll).sort(), fields);
    for (const key of fields) {
      assert.equal(typeof roll[key], "string", key);
      assert.notEqual(roll[key], previous[key], key);
    }
    assert.match(roll.seed, /^\d{1,6}$/);
    assert.ok(Number(roll.speed) > 0 && Number(roll.speed) <= 8);
    for (const [key, options] of Object.entries(choices)) assert.ok(options.includes(roll[key]), key);
    for (const [key, { min, max, step }] of Object.entries(ranges)) {
      const value = Number(roll[key]);
      assert.ok(value >= min && value <= max, key);
      const steps = (value - min) / step;
      assert.ok(Math.abs(steps - Math.round(steps)) < 1e-8, key);
    }
    previous = { ...previous, ...roll };
  }
  const look = shuffleRain();
  for (const key of ["speed", "brightness", "signals", "contrast", "interval", "message"]) {
    assert.ok(!(key in look), key);
  }
});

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

// Record both drawing passes so time-dependent light and letters all
// participate in comparisons, without requiring fonts or a browser in CI.
function frame(rain) {
  const marks = [];
  function context(width) {
    return {
      canvas: { width },
      globalAlpha: 1,
      save() {}, restore() {}, beginPath() {}, stroke() {},
      fillText(...args) { marks.push(["text", this.fillStyle, this.globalAlpha, ...args]); },
      fillRect(...args) { marks.push(["rect", this.fillStyle, this.globalAlpha, ...args]); },
      ellipse(...args) { marks.push(["ring", this.strokeStyle, this.globalAlpha, ...args]); },
      drawImage(source, ...args) {
        assert.ok(args.every(Number.isFinite));
        assert.ok(this.globalAlpha >= 0 && this.globalAlpha <= 1);
        marks.push(["image", source.width, this.globalAlpha, ...args]);
      },
    };
  }
  rain.atlas = { sheet: { width: 1200 }, medium: { width: 600 }, small: { width: 300 } };
  rain.haze = context(Math.ceil(rain.canvasWidth / 3));
  rain.context = context(rain.canvasWidth);
  rain.drawFrame();
  return marks;
}

test("the seeded first frame has full-height code without impacts and is stable across redraws", () => {
  const rain = element();
  const initial = frame(rain);
  assert.ok(!initial.some(([kind]) => kind === "ring"));
  // Each glyph takes the nine-argument drawImage path with a square source.
  const rows = initial.filter(([kind, , , , , w, h]) => kind === "image" && w && w === h);
  assert.ok(rows.some(mark => mark[8] < 10));
  assert.ok(rows.some(mark => mark[8] > 185));
  assert.deepEqual(frame(rain), initial);
  rain.regenerate("another channel");
  assert.notDeepEqual(frame(rain), initial);
  rain.regenerate(10101);
  assert.deepEqual(frame(rain), initial);
});

test("one playback clock drives the entire scene, even across wraps", () => {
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
    assert.ok(count > 0 && count < 500);
  }
  rain.elementDidDisconnect();
  assert.equal(rain.streams.length, 0);
  assert.equal(rain.haze, undefined);
  assert.equal(rain.atlas, undefined);
});

test("the element reflects visual settings and bounds invalid inputs", () => {
  const rain = element();
  for (const [key, value, fallback] of [
    ["mode", "dive", "classic"], ["palette", "neon", "auto"],
    ["glyphs", "binary", "cipher"], ["flow", "up", "down"],
    ["size", 1.4, 1], ["trail", 0.5, 1], ["mutation", 0, 1],
    ["glow", 0, 1], ["brightness", 0.3, 1], ["contrast", 0, 0.6],
  ]) {
    assert.equal(rain[key], fallback);
    rain[key] = value;
    assert.equal(rain.getAttribute(key), String(value));
    rain.setAttribute(key, "invalid");
    assert.equal(rain[key], fallback);
  }
  rain.size = -1;
  assert.equal(rain.size, 0.6);
  rain.glow = 9;
  assert.equal(rain.glow, 2);
});

test("each look and motion control changes the seeded output independently", () => {
  const ref = element();
  ref.updateFrame(2);
  const base = frame(ref);
  for (const [key, value] of [
    ["mode", "dive"], ["mode", "anime"], ["mode", "ambient"], ["glyphs", "binary"],
    ["flow", "up"], ["flow", "mixed"], ["size", 1.5], ["trail", 0.5],
    ["mutation", 0], ["glow", 0], ["brightness", 0.3],
  ]) {
    const rain = element();
    rain[key] = value;
    rain.updateFrame(2);
    assert.notDeepEqual(frame(rain), base, key + "=" + value);
  }
});

test("hours of seeded signals vary between appearances and stay steady through each fade", () => {
  const seed = 10101;
  const settings = { signals: "both", interval: 90 };
  const at = time => signalAt(seed, time, settings, "");
  const peaks = [];
  for (let index = 0; index < 320; index++) {
    const { start, duration } = signalWindow(seed, index, settings.interval);
    assert.ok(duration >= 3 && duration <= 10);
    assert.ok(start >= index * settings.interval + 1);
    assert.ok(start + duration <= (index + 1) * settings.interval - 1);
    assert.equal(at(start - 0.01), undefined);
    const middle = at(start + duration / 2);
    assert.equal(middle.kind === "message", index % 2 === 1);
    assert.ok(Math.abs(middle.strength - 1) < 1e-9);
    for (const phase of [0.25, 0.75]) {
      const part = at(start + duration * phase);
      assert.ok(Math.abs(part.strength - 0.5) < 1e-9);
      assert.deepEqual({ ...part, age: middle.age, strength: middle.strength }, middle);
    }
    assert.equal(at(start + duration + 0.01), undefined);
    peaks.push(middle);
  }
  for (const field of ["scale", "x", "y", "peak", "duration"]) {
    const values = peaks.map(signal => signal[field]);
    assert.ok(new Set(values).size > 300, field);
    if (field !== "duration") assert.ok(values.every(value => value > 0 && value <= 1), field);
  }
  assert.ok(peaks.filter(signal => signal.peak < 0.65).length > peaks.length / 2);
  assert.ok(peaks.some(signal => signal.peak > 0.9));
  assert.deepEqual(at(peaks[0].start + peaks[0].duration / 2), peaks[0]);
});

test("automatic signals arrive on the playback clock and disappear back into uninterrupted code", () => {
  const enabled = element();
  const clean = element();
  enabled.interval = 15;
  clean.signals = "off";
  assert.equal(enabled.getAttribute("interval"), "15");
  assert.equal(clean.getAttribute("signals"), "off");
  assert.deepEqual(frame(enabled), frame(clean));
  const { start, duration } = signalWindow(enabled.patternSeed, 0, enabled.interval);
  enabled.updateFrame(start + duration / 2);
  clean.updateFrame(start + duration / 2);
  assert.notDeepEqual(frame(enabled), frame(clean));
  enabled.speed = 0;
  const frozen = frame(enabled);
  enabled.updateFrame(100);
  assert.deepEqual(frame(enabled), frozen);
  enabled.speed = 1;
  enabled.updateFrame(duration / 2 + 0.1);
  clean.updateFrame(duration / 2 + 0.1);
  assert.deepEqual(frame(enabled), frame(clean));
});

test("a preview suppresses an overlapping reveal without moving later signals", () => {
  const settings = { signals: "art", interval: 15 };
  const seed = 12;
  const first = signalWindow(seed, 0, settings.interval);
  const preview = { ...first, kind: "message", start: first.start - 1 };
  const at = time => signalAt(seed, time, settings, "", preview);
  assert.equal(at(first.start + 1).kind, "message");
  assert.equal(at(first.start + first.duration - 0.5), undefined);
  const next = signalWindow(seed, 1, settings.interval);
  assert.deepEqual(at(next.start + 1), signalAt(seed, next.start + 1, settings, ""));
});

test("explicit reveals work with automatic signals off, including still previews", () => {
  const rain = element();
  rain.signals = "off";
  rain.speed = 0;
  const original = frame(rain);
  rain.reveal("eye");
  const eye = frame(rain);
  assert.notDeepEqual(eye, original);
  rain.updateFrame(100);
  assert.deepEqual(frame(rain), eye);
  rain.regenerate(10101);
  assert.deepEqual(frame(rain), original);
});

test("even the latest automatic signal dissolves before the shortest interval wraps", () => {
  for (const seed of [0, 1, 2, 3, 4, 5]) {
    const rain = element(160, 90);
    rain.regenerate(seed);
    rain.interval = 15;
    rain.updateFrame(14.99);
    const end = frame(rain);
    rain.signals = "off";
    assert.deepEqual(end, frame(rain), "unfinished reveal for seed " + seed);
  }
});

// Ignore the low-resolution haze and record the actual letter centers.
function letters(marks) {
  return marks.filter(mark => mark[0] === "image" && mark.length === 11).map(mark => ({
    x: (mark[7] + mark[9] / 2).toFixed(4),
    y: (mark[8] + mark[10] / 2).toFixed(4),
    // Each third of the atlas repeats the same alphabet in a different ink.
    tile: [mark[3] % (mark[1] / 3), mark[4] % (mark[1] / 3)].join(","),
    power: mark[2],
    size: mark[10],
  }));
}

test("pictures only alter code on existing tracks, with no spotlight or change of alphabet", () => {
  for (const mode of ["classic", "ambient", "dive", "anime"]) {
    const rain = element(640, 360);
    rain.mode = mode;
    rain.glyphs = "binary";
    rain.updateFrame(4);
    rain.speed = 0;
    rain.glow = 0;
    const base = frame(rain);
    const plain = letters(base);
    const tiles = new Set(plain.map(letter => letter.tile));
    const edges = cells => cells.filter(({ x }) => x < 60 || x > 580);
    assert.ok(edges(plain).length);
    rain.reveal("rabbit");
    const shown = letters(frame(rain));
    assert.notDeepEqual(shown, plain, mode);
    assert.deepEqual(edges(shown), edges(plain), mode);
    assert.ok(shown.every(({ tile }) => tiles.has(tile)), mode);
    rain.contrast = 0;
    assert.deepEqual(frame(rain), base, mode);
  }
});

test("a passing figure holds characters that were previously written by the same lanes", () => {
  const rain = element(480, 270);
  rain.mutation = 0;
  rain.glow = 0;
  rain.signals = "off";
  const key = ({ x, y, tile }) => [x, y, tile].join("/");
  const history = new Set();
  for (let i = 0; i < 32; i++) {
    rain.updateFrame(0.125);
    for (const letter of letters(frame(rain))) history.add(key(letter));
  }
  const ordinary = new Set(letters(frame(rain)).map(key));
  rain.speed = 0;
  rain.reveal("face");
  const held = letters(frame(rain)).filter(letter => !ordinary.has(key(letter)));
  assert.ok(held.length > 0);
  assert.ok(held.filter(letter => history.has(key(letter))).length > 0.9 * held.length);
});

test("a custom message fades in at code scale without changing the surrounding streams", () => {
  const rain = element();
  rain.message = "TRACE LOST";
  rain.speed = 0;
  const base = frame(rain);
  rain.reveal("message");
  const shown = frame(rain);
  const text = shown.filter(mark => mark[0] === "text");
  assert.equal(text.map(mark => mark[3]).join(""), rain.message);
  assert.ok(text.every(mark => mark[2] <= rain.contrast));
  assert.deepEqual(shown.filter(mark => mark[0] !== "text"), base);
  rain.contrast = 0;
  assert.deepEqual(frame(rain), base);
});

test("repeated paused previews vary the same message within the canvas and contrast limit", () => {
  const rain = element(240, 360);
  rain.message = "STILL THERE?";
  rain.speed = 0;
  rain.contrast = 0.45;
  const samples = [];
  for (let i = 0; i < 12; i++) {
    rain.reveal("message");
    const text = frame(rain).filter(mark => mark[0] === "text");
    const [, , alpha, , x, y, step] = text[0];
    assert.ok(Math.abs(alpha - rain.contrast * rain.preview.peak) < 1e-9);
    assert.ok(x >= step / 2 && text.at(-1)[4] <= rain.canvasWidth - step / 2);
    assert.ok(y >= step / 2 && y <= rain.canvasHeight - step / 2);
    samples.push({ alpha, x, y, step, duration: rain.preview.duration });
  }
  for (const key of Object.keys(samples[0])) {
    assert.ok(new Set(samples.map(sample => sample[key])).size > 1, key);
  }
});
