import assert from "node:assert/strict";
import test from "node:test";
import { Expedition } from "../packages/atlas-quest/dist/expedition.js";
import { journey } from "../packages/atlas-quest/dist/journey.js";
import { Renderer } from "../packages/atlas-quest/dist/renderer.js";
import { atmosphere } from "../packages/atlas-quest/dist/carriages.js";

test("the cinema projection stays visible and every train effect uses valid canvas opacity", t => {
  const original = globalThis.Path2D;
  globalThis.Path2D = class {};
  t.after(() => {
    if (original) globalThis.Path2D = original;
    else delete globalThis.Path2D;
  });
  let alpha = 1, frames = 0;
  const gradient = () => ({ addColorStop() {} });
  const context = {
    set globalAlpha(value) {
      assert.ok(value >= 0 && value <= 1, `Invalid canvas opacity ${value}`);
      alpha = value;
    },
    fillRect(x, y, width) {
      if (this.fillStyle === "#fffde2" && width > 100) {
        assert.ok(alpha > 0 && alpha < 0.06, "Keep the projector light subtle");
        frames++;
      }
    },
    createLinearGradient: gradient, createRadialGradient: gradient,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {},
    fill() {}, stroke() {}, clip() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {},
  };
  for (let car = 0; car < 10; car++) {
    for (let i = 0; i < 360; i++) atmosphere(context, car, {}, {}, i / 30, i / 360);
  }
  assert.equal(frames, 360);
});

test("Pulse Circuit keeps the checkpoint still while the missing rails grow from the spark", t => {
  const original = globalThis.Path2D;
  globalThis.Path2D = class {
    points = [];
    moveTo(x, y) { this.points.push([x, y]); }
    lineTo(x, y) { this.points.push([x, y]); }
    closePath() {}
  };
  t.after(() => {
    if (original) globalThis.Path2D = original;
    else delete globalThis.Path2D;
  });
  const renderer = Object.create(Renderer.prototype);
  function frame(game, wide) {
    const view = {};
    renderer.render({
      canvas: wide ? { width: 864, height: 486 } : { width: 320, height: 480 },
      save() {}, restore() {}, fillRect() {},
      translate(x, y) { view.checkpoint = [x, y]; },
      createRadialGradient(x, y) { view.spark = [x, y]; return { addColorStop() {} }; },
      stroke(path) {
        if (this.strokeStyle === "#22fff8") view.rails = path.points;
      },
    }, game, wide);
    return view;
  }
  for (const wide of [true, false]) {
    for (const index of [0, 7, 9]) {
      const game = new Expedition("1982", index);
      game.arrive();
      const before = frame(game, wide);
      assert.ok(before.spark[1] > before.checkpoint[1]);
      assert.ok(wide ? before.checkpoint[0] < 432 : before.spark[1] < 160);
      game.answer(game.challenge.correct);
      const start = frame(game, wide);
      assert.deepEqual(start.checkpoint, before.checkpoint);
      assert.deepEqual(start.spark, before.spark);
      game.step(0.78);
      const halfway = frame(game, wide);
      game.step(0.78);
      const after = frame(game, wide);
      assert.ok(start.rails.length < halfway.rails.length && halfway.rails.length < after.rails.length);
      assert.deepEqual(after.checkpoint, before.checkpoint);
      assert.deepEqual(after.spark, before.spark);
      game.proceed();
      game.step(0.2);
      assert.notDeepEqual(frame(game, wide).spark, before.spark);
    }
  }
});

test("ambient fireflies move out of view on a quarter turn and respect wall depth", () => {
  const renderer = Object.create(Renderer.prototype);
  const w = 640, h = 480;
  renderer.lights = [];
  renderer.depth = new Float32Array(w * h).fill(Infinity);
  const route = journey("1996", 0);
  function positions(angle, z = 0) {
    const marks = [];
    const canvas = { save() {}, restore() {}, fillRect(x, y) { marks.push([x, y]); } };
    renderer.illuminate(canvas, {
      w, h, x: 0, z, eye: 0.36, focal: 480, ox: w / 2, oy: h / 2,
      cos: Math.cos(angle), sin: Math.sin(angle),
    }, 0, 1, route);
    return marks;
  }
  const forward = positions(0);
  assert.ok(forward.length > 0);
  assert.notDeepEqual(positions(0, 0.25), forward);
  assert.deepEqual(positions(Math.PI / 2), []);
  renderer.depth.fill(0.01);
  assert.deepEqual(positions(0), []);
});
