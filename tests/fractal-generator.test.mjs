import assert from "node:assert/strict";
import test from "node:test";
import { FractalGeneratorElement } from "../packages/fractal-generator/dist/fractal-generator.js";
import { journey } from "../packages/fractal-generator/dist/journey.js";
import { orbitPrefix, paintStill } from "../packages/fractal-generator/dist/orbit.js";

const modes = ["mandelbrot", "julia", "burning-ship"];

test("seeded camera motion stays continuous through every dive and palette change", () => {
  for (const mode of modes) {
    const camera = journey("314159", mode);
    assert.deepEqual(camera(37), journey("314159", mode)(37));
    assert.notDeepEqual(camera(37), journey("another shore", mode)(37));

    let closest = Infinity,
      widest = 0;
    let last = camera(0);
    for (let tick = 1; tick <= 7200; tick++) {
      const frame = camera(tick / 20);
      const [x, y] = frame.center;
      const distance = Math.hypot(x - last.center[0], y - last.center[1]);
      assert.ok(distance < frame.scale * 0.025, `${mode} jump at ${tick / 20}s`);
      assert.ok(Math.abs(Math.log(frame.scale / last.scale)) < 0.02);
      assert.ok(Math.abs(frame.rotation - last.rotation) < 0.005);
      assert.ok(Math.abs(Math.sin(Math.PI * (frame.phase - last.phase))) < 0.003);
      for (let i = 0; i < frame.palette.length; i++) {
        for (let j = 0; j < 3; j++) {
          assert.ok(Math.abs(frame.palette[i][j] - last.palette[i][j]) < 0.003);
        }
      }
      closest = Math.min(closest, frame.scale);
      widest = Math.max(widest, frame.scale);
      last = frame;
    }
    assert.ok(widest / closest > 10);
  }
});

test("the deep Julia focus stays on a repelling fixed point or its mirror", () => {
  const camera = journey("314159", "julia");
  for (const time of [26.5, 79.5, 132.5, 185.5]) {
    const {
      center: [x, y],
      julia: [a, b],
    } = camera(time);
    const side = x > 0 ? -1 : 1;
    assert.ok(Math.abs(x * x - y * y + a - side * x) < 1e-12);
    assert.ok(Math.abs(2 * x * y + b - side * y) < 1e-12);
    assert.ok(2 * Math.hypot(x, y) > 1);
  }
});

test("the cubic prefix agrees with double-precision iteration across the frame", () => {
  for (const mode of ["mandelbrot", "burning-ship"]) {
    const camera = journey("314159", mode);
    const ship = mode === "burning-ship";
    for (const time of [0, 8, 15, 24, 27, 113, 199, 285]) {
      const {
        scale,
        center: [x, y],
      } = camera(time);
      const radius = scale * 2.5;
      if (radius > 0.025) continue;
      const o = orbitPrefix(x, y, radius, ship);
      if (scale < 0.00002) assert.ok(o.steps >= 20);
      for (const [u, v] of [
        [1, 0],
        [0, -1],
        [-0.6, 0.8],
        [0.3, 0.2],
      ]) {
        let zx = 0,
          zy = 0;
        for (let step = 0; step < o.steps; step++) {
          const product = zx * zy;
          zx = zx * zx - zy * zy + (x + radius * u);
          zy = 2 * (ship ? Math.abs(product) : product) + (y + radius * v);
        }
        let re = o.dx,
          im = o.dy;
        for (const [a, b] of [
          [o.bx, o.by],
          [o.ax, o.ay],
          [o.zx, o.zy],
        ]) {
          [re, im] = [a + re * u - im * v, b + re * v + im * u];
        }
        const relativeError = Math.hypot(re - zx, im - zy) / Math.hypot(o.ax, o.ay);
        assert.ok(relativeError < 0.00001, `${mode} at ${time}s, error ${relativeError}`);
      }
    }
  }
});

test("the static fallback draws the seeded family at both aspect ratios", () => {
  function render(mode, width, height) {
    let pixels;
    paintStill(
      {
        canvas: { width, height },
        createImageData: () => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
        putImageData: ({ data }) => {
          pixels = data;
        },
      },
      mode,
      journey("314159", mode)(0, width / height),
    );
    assert.ok(pixels.every((value, index) => index % 4 !== 3 || value === 255));
    assert.ok(new Set(new Uint32Array(pixels.buffer)).size > 100);
    return pixels;
  }
  for (const [width, height] of [
    [96, 54],
    [54, 96],
  ]) {
    const frames = modes.map((mode) => render(mode, width, height));
    assert.deepEqual(frames[0], render("mandelbrot", width, height));
    assert.notDeepEqual(frames[1], frames[0]);
    assert.notDeepEqual(frames[2], frames[1]);
  }
});

test("speed edits preserve the shot while mode and seed edits restart it", () => {
  const scene = Object.create(FractalGeneratorElement.prototype);
  const attributes = new Map();
  scene.getAttribute = (name) => attributes.get(name) ?? null;
  scene.setAttribute = (name, value) => {
    attributes.set(name, value);
    scene.attributeDidChange(name);
  };
  scene.resetScene();
  const initial = scene.camera(0);
  scene.updateFrame(1);
  scene.speed = 0;
  scene.updateFrame(1);
  assert.equal(scene.elapsed, 0.65);
  scene.speed = 2;
  scene.updateFrame(0.5);
  assert.equal(scene.elapsed, 1.65);
  scene.regenerate("another shore");
  assert.equal(scene.elapsed, 0);
  assert.notDeepEqual(scene.camera(0), initial);
  scene.regenerate(314159);
  assert.deepEqual(scene.camera(0), initial);
  scene.updateFrame(1);
  scene.mode = "julia";
  assert.equal(scene.elapsed, 0);
  assert.deepEqual(scene.camera(0), journey("314159", "julia")(0));
});

test("fullscreen quality responds to sustained delays and ignores isolated pauses", () => {
  const scene = Object.create(FractalGeneratorElement.prototype);
  scene.canvas = { width: 1920, height: 1080 };
  scene.canvasDidResize();
  for (const ms of [100, 300, 500, 700, 900, 2000, 2100, 2200]) scene.checkFrameTime(ms);
  assert.equal(scene.canvas.width, 1920);
  for (const ms of [2400, 2600, 2800, 3000, 3200]) scene.checkFrameTime(ms);
  assert.ok(scene.canvas.width < 1920);
  assert.ok(scene.canvas.width >= 960);
  assert.ok(Math.abs(scene.canvas.width / scene.canvas.height - 16 / 9) < 0.002);
});
