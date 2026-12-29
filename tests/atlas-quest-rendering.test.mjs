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

test("flight layers load on approach, change pose on clearance and pass through the hoop", t => {
  const requested = [], original = globalThis.Image;
  globalThis.Image = class {
    constructor() { requested.push(this); }
  };
  t.after(() => {
    if (original) globalThis.Image = original;
    else delete globalThis.Image;
  });
  const game = new Expedition("1992");
  const renderer = Object.create(Renderer.prototype);
  const gradient = () => ({ addColorStop() {} });
  const layers = [];
  let hoop = 0, transforms = 0;
  const c = {
    canvas: { width: 960, height: 540 },
    createLinearGradient: gradient, createRadialGradient: gradient,
    set globalAlpha(a) { assert.ok(a >= 0 && a <= 1); },
    save() { transforms++; }, restore() { transforms--; }, translate() {}, rotate() {}, scale() {},
    arc(x, y, r) { if (r === 150) hoop++; },
    drawImage(img, ...rect) {
      assert.ok(rect.every(Number.isFinite));
      layers.push(img.src.split("post-").at(-1));
    },
    resetTransform() {}, clip() {}, roundRect() {}, strokeRect() {}, rect() {}, bezierCurveTo() {}, fillRect() {},
    fill() {}, stroke() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, ellipse() {}, quadraticCurveTo() {},
  };
  function render() {
    layers.length = hoop = 0;
    renderer.render(c, game, true);
    assert.equal(transforms, 0);
    return layers;
  }
  assert.deepEqual(render(), []);
  assert.ok(requested.length <= 5);
  function loaded() {
    for (const img of requested) Object.assign(img, { complete: true, naturalWidth: 960, naturalHeight: 540 });
  }
  loaded();
  assert.ok(render().includes("pilot.webp"));
  const skies = new Set();
  for (let i = 0; i < 10; i++) {
    game.arrive();
    render();
    loaded();
    assert.ok(render().includes("pilot.webp"));
    skies.add(layers[0]);
    assert.ok(hoop > 0);
    game.answer(game.challenge.correct);
    game.step(1);
    assert.ok(render().includes("smile.webp"));
    game.proceed();
    game.step(1.4);
    assert.ok(render().includes("bank.webp"));
    assert.ok(hoop > 0);
    game.step(1.7);
    assert.ok(render().includes("bank.webp"));
    assert.equal(hoop, 0);
    game.step(3);
  }
  assert.equal(skies.size, 10);
  assert.equal(game.route.district, 0);
});

test("Panel Break cracks the edge, holds the printed pose, then turns the splash page onto the Library", t => {
  const requests = [], frames = [], sounds = [];
  let depth = 0, library = 0;
  const c = {
    canvas: { width: 1180, height: 664 },
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createPattern: () => ({}), putImageData() {},
    set globalAlpha(a) { assert.ok(a >= 0 && a <= 1); },
    save() { depth++; }, restore() { depth--; },
    translate() {}, scale() {}, transform() {}, rotate() {}, arc() {}, rect() {}, ellipse() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clip() {}, strokeText() {},
    fillText(text) { sounds.push(text); },
    drawImage(img, ...coords) {
      assert.ok(coords.every(Number.isFinite));
      frames.push(img.src.split("comic-").at(-1));
    },
  };
  const originals = { Image: globalThis.Image, Path2D: globalThis.Path2D, document: globalThis.document };
  globalThis.Image = class { constructor() { requests.push(this); } };
  globalThis.Path2D = class {};
  globalThis.document = { createElement: () => ({ getContext: () => c }) };
  t.after(() => {
    for (const [key, value] of Object.entries(originals)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  const renderer = Object.create(Renderer.prototype);
  renderer.archive = (_, route) => { assert.equal(route.district, 0); library++; };
  const game = new Expedition("1964");
  function render() {
    frames.length = sounds.length = 0;
    renderer.render(c, game, c.canvas.width > c.canvas.height);
    assert.equal(depth, 0);
  }
  render();
  assert.equal(frames.length, 0);
  assert.equal(requests.length, 3, "Only the opening rider, skyline and eye load on entry");
  for (let i = 0; i < 10; i++) {
    game.arrive();
    render();
    for (const img of requests) Object.assign(img, { complete: true, naturalWidth: 1536 });
    render();
    const rider = frames.at(-1);
    assert.match(rider, /^(glance|courier|sprint|plunge)\.webp$/);
    assert.equal(frames.includes("descent.webp"), i === 7);
    assert.deepEqual(sounds, []);
    game.answer(game.challenge.correct);
    game.step(5);
    render();
    assert.ok(sounds.includes("KRAK!"));
    assert.equal(frames.at(-1), rider);
    game.proceed();
    game.step(1);
    c.canvas = { width: 343, height: 390 };
    render();
    assert.deepEqual(sounds, []);
    assert.equal(frames.at(-1), rider);
    c.canvas = { width: 1180, height: 664 };
    if (i === 9) {
      game.step(1.5);
      render();
      assert.ok(sounds.includes("FIN!"));
      assert.equal(library, 0);
      game.step(0.7);
      render();
      assert.equal(library, 1);
      assert.equal(frames.at(-1), "visor.webp");
    }
    game.step(3);
  }
  assert.equal(requests.length, 8);
});

test("each LCARS instrument draws within its own aperture before and after clearance", t => {
  const original = globalThis.Path2D;
  globalThis.Path2D = class {};
  t.after(() => {
    if (original) globalThis.Path2D = original;
    else delete globalThis.Path2D;
  });
  const renderer = Object.create(Renderer.prototype);
  let depth = 0, clipping, box;
  const labels = [], signals = [];
  function finite(...numbers) { assert.ok(numbers.every(Number.isFinite)); }
  const c = {
    canvas: { width: 1220, height: 690 },
    save() { depth++; },
    restore() {
      if (clipping === depth) clipping = undefined;
      depth--;
    },
    rect(...args) { box = args; },
    clip() { if (!clipping) clipping = depth; },
    setLineDash() { assert.ok(clipping); },
    fillText(label) { if (!clipping) labels.push(label); },
    fillRect(...args) {
      finite(...args);
      if (clipping) signals.push(this.fillStyle);
    },
    arc: finite, ellipse: finite, translate: finite, scale: finite, rotate: finite,
    lineTo: finite, moveTo: finite, quadraticCurveTo: finite,
    beginPath() {}, stroke() {}, fill() {},
  };
  function frame(game) {
    box = undefined;
    labels.length = signals.length = 0;
    renderer.render(c, game, true);
    assert.equal(depth, 0);
    assert.equal(clipping, undefined);
    assert.deepEqual(box, [0, 0, 940, 382]);
    assert.ok(labels.some(label => label.includes("WAYFARER")));
  }
  for (let i = 0; i < 10; i++) {
    const game = new Expedition("2364", i);
    game.arrive();
    frame(game);
    assert.ok(labels.includes("STANDBY"));
    assert.ok(signals.length);
    game.answer(game.challenge.correct);
    game.step(2);
    frame(game);
    assert.ok(labels.includes("CONFIRMED"));
    game.proceed();
    game.step(1);
    frame(game);
    assert.ok(labels.includes("EXECUTING"));
    assert.ok(labels.some(label => label.startsWith("NEXT")));
  }
});
