import assert from "node:assert/strict";
import test from "node:test";
import { journey } from "../packages/atlas-quest/dist/journey.js";
import { Renderer } from "../packages/atlas-quest/dist/renderer.js";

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
