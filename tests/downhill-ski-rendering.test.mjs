import assert from "node:assert/strict";
import test from "node:test";
import { Slope } from "../packages/downhill-ski/dist/alpine.js";
import { DownhillSkiElement } from "../packages/downhill-ski/dist/downhill-ski.js";

// Record the actual Canvas paths after the sprite's transforms.
function recordingContext() {
  let rotation = 0;
  const stack = [];
  let previous;
  let segments = [];
  const strokes = [];
  const context = new Proxy(
    {
      strokes,
      save() {
        stack.push(rotation);
      },
      restore() {
        rotation = stack.pop();
      },
      rotate(angle) {
        rotation += angle;
      },
      beginPath() {
        segments = [];
        previous = undefined;
      },
      moveTo(x, y) {
        previous = [x, y];
      },
      lineTo(x, y) {
        if (previous) {
          const dx = x - previous[0];
          const dy = y - previous[1];
          segments.push([
            dx * Math.cos(rotation) - dy * Math.sin(rotation),
            dx * Math.sin(rotation) + dy * Math.cos(rotation),
          ]);
        }
        previous = [x, y];
      },
      stroke() {
        strokes.push({ color: context.strokeStyle, segments: [...segments] });
      },
    },
    { get: (target, key) => (key in target ? target[key] : () => {}) },
  );
  return context;
}

test("chase camera draws far obstacles before the player and the pursuing yeti", () => {
  const ski = Object.create(DownhillSkiElement.prototype);
  const order = [];
  Object.assign(ski, {
    distance: 30,
    yetiY: 20,
    yetiActive: true,
    obstacles: [{ y: 40 }, { y: 10 }],
    drawSnow() {},
    drawHud() {},
    drawObstacle(obstacle) {
      order.push(obstacle.y);
    },
    drawPlayer() {
      order.push("player");
    },
    drawYeti() {
      order.push("yeti");
    },
  });
  ski.drawFrame();
  assert.deepEqual(order, [40, "player", "yeti", 10]);
});

test("ski tracks stop in the air, resume after landing, and remain bounded", () => {
  const ski = Object.create(DownhillSkiElement.prototype);
  Object.assign(ski, {
    tracks: [],
    nextTrackAt: 0,
    trackStart: true,
    runSeconds: 0,
    playerX: 0,
    distance: 0,
    heading: 0,
    jumpHeight: 0,
    crashTimer: 0,
    gameOver: false,
  });
  ski.recordTracks();
  ski.runSeconds = 1;
  ski.jumpHeight = 5;
  ski.recordTracks();
  assert.equal(ski.tracks.length, 1);
  ski.jumpHeight = 0;
  ski.recordTracks();
  assert.equal(ski.tracks[1].start, true, "no track across a jump");
  for (let i = 2; i < 1000; i++) {
    ski.runSeconds = i;
    ski.distance = i / 10;
    ski.recordTracks();
  }
  assert.ok(ski.tracks.length <= 180);
  assert.ok(ski.tracks.every((point) => point.y > ski.distance - 45));
});

for (const [w, h] of [
  [1280, 720],
  [360, 780],
]) {
  for (const heading of [0, -0.7, 0.7]) {
    test(`skis align with projected travel at heading ${heading} in ${w}×${h}`, () => {
      const view = new Slope(w, h, 4, 30, heading);
      const skier = Object.create(DownhillSkiElement.prototype);
      Object.assign(skier, {
        view,
        heading,
        playerX: 4,
        distance: 30,
        runSeconds: 1,
        jumpHeight: 0,
        context: recordingContext(),
        throttle: 0,
        impact: 0,
        spin: 0,
        crashTimer: 0,
      });
      skier.drawPlayer();
      const rails = skier.context.strokes
        .filter(({ color }) => color === "#1c2933")
        .flatMap(({ segments }) => segments)
        .filter(([x, y]) => Math.hypot(x, y) > 10);
      assert.equal(rails.length, 2, "two distinct ski rails");
      const from = view.project(4, 30);
      const to = view.project(4 + Math.sin(heading) * 1.25, 30 + Math.cos(heading));
      assert.ok(to.y < from.y && to.scale < from.scale, "downhill travel recedes into the scene");
      const travel = [to.x - from.x, to.y - from.y];
      for (const [x, y] of rails) {
        const alignment = (x * travel[0] + y * travel[1]) / (Math.hypot(x, y) * Math.hypot(...travel));
        assert.ok(alignment > 0.99, `ski must point along travel, alignment=${alignment}`);
      }
    });
  }
}

function run(mode, speed = 1, seed = "1991") {
  const ski = Object.create(DownhillSkiElement.prototype);
  const attrs = { mode, speed: String(speed), seed };
  ski.getAttribute = (name) => attrs[name] ?? null;
  ski.requestDraw = () => {};
  ski.keys = new Set();
  ski.resetScene();
  return ski;
}

function withStorage(t, storage) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
}

test("only whole-point records persist per mode and stale runs cannot lower a newer best", (t) => {
  const values = new Map();
  let writes = 0;
  withStorage(t, {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) { values.set(key, value); writes++; },
  });
  const first = run("slalom"), stale = run("slalom");
  first.score = 420.75;
  first.saveBest();
  stale.score = 299;
  stale.saveBest();
  assert.equal(stale.best, 420);
  assert.equal(writes, 1);
  assert.deepEqual([...values], [["screenjoy:powder-run:slalom", "420"]]);
  const reloaded = run("slalom", 1, "different");
  assert.equal(reloaded.best, 420);
  assert.equal(reloaded.score, 0);
  assert.equal(reloaded.distance, 0);
  assert.equal(run("tree-slalom").best, 0);
  reloaded.score = 421;
  reloaded.saveBest();
  assert.equal(run("slalom").best, 421);
});

test("invalid ski records are ignored and storage failures leave a playable session", (t) => {
  let value;
  withStorage(t, {
    getItem() {
      if (value === undefined) throw new Error("Blocked");
      return value;
    },
    setItem() { throw new Error("Quota"); },
  });
  for (value of ["bad", "-1", "1.5", "1e7", "9007199254740992", undefined]) {
    const ski = run("free-ride");
    assert.equal(ski.best, 0);
    ski.score = 250.5;
    ski.saveBest();
    ski.restart();
    assert.equal(ski.best, 250);
    assert.equal(ski.score, 0);
  }
});

for (const mode of ["free-ride", "slalom", "freestyle", "tree-slalom"]) {
  test(`${mode} autopilot plays the objective, meets the yeti and loops`, () => {
    const ski = run(mode);
    const initial = structuredClone(ski.obstacles);
    let spin = 0;
    for (let i = 0; i < 30 * 180 && !ski.gameOver; i++) {
      ski.updateFrame(1 / 30);
      spin = Math.max(spin, Math.abs(ski.spin));
      if (ski.distance < 2000) assert.equal(ski.yetiActive, false);
      assert.ok(ski.obstacles.length < 150 && ski.tracks.length <= 180);
    }
    if (mode.endsWith("slalom")) {
      assert.ok(ski.gates > 50 && ski.gates > ski.missedGates * 5);
    } else {
      assert.ok(spin > (mode === "freestyle" ? 3 : 1) * Math.PI, "perform aerial tricks");
    }
    assert.ok(ski.gameOver && ski.yetiActive && ski.distance >= 2000);
    assert.equal(ski.restartCountdown, 10);
    for (let i = 0; i < 301; i++) ski.updateFrame(1 / 30);
    assert.ok(!ski.gameOver && ski.autoplaying && !ski.yetiActive);
    assert.deepEqual(ski.obstacles, initial, "restart repeats the seeded opening");
  });
}

test("fastest playback still detects a hazard between frame endpoints", () => {
  const ski = run("free-ride", 8);
  ski.lastInputAt = 0;
  ski.obstacles = [{ type: "stump", x: 0, y: 4.6, radius: 1.8 }];
  ski.updateFrame(0.05);
  assert.ok(ski.crashTimer > 0 && ski.obstacles[0].passed);
});

test("held steering blocks autopilot, then idle play resumes", () => {
  const ski = run("slalom");
  ski.pointerActive = true;
  ski.targetHeading = -0.2;
  for (let i = 0; i < 160; i++) ski.updateFrame(1 / 30);
  assert.equal(ski.autoplaying, false);
  ski.pointerActive = false;
  ski.noteInput();
  ski.keys.add("s");
  for (let i = 0; i < 160; i++) ski.updateFrame(1 / 30);
  assert.equal(ski.autoplaying, false);
  assert.equal(ski.throttle, 1);
  ski.keys.clear();
  ski.noteInput();
  for (let i = 0; i < 134; i++) ski.updateFrame(1 / 30);
  assert.equal(ski.autoplaying, false);
  ski.updateFrame(0.05);
  assert.equal(ski.autoplaying, true);
});

test("long traverses keep the woods populated without retaining past rows", () => {
  const ski = run("free-ride");
  ski.keys.add("d");
  for (let i = 0; i < 30 * 360 && !ski.gameOver; i++) {
    ski.updateFrame(1 / 30);
    assert.ok(ski.woods.length < 24);
    assert.ok(ski.obstacles.length < 500);
  }
  assert.ok(ski.playerX > 150, "traverse beyond the opening valley");
  const trees = ski.obstacles.filter((o) => o.type === "tree" && Math.abs(o.x - ski.playerX) < 40);
  assert.ok(trees.length > 5);
});

function manualRun(speed = 1) {
  const ski = run("freestyle", speed);
  ski.noteInput();
  ski.obstacles = [];
  ski.generateCourse = () => {};
  return ski;
}

function advance(ski, seconds, fps = 30) {
  for (let t = 0; t < seconds - 1e-9; t += 1 / fps) {
    ski.updateFrame(Math.min(1 / fps, seconds - t));
  }
}

for (const fps of [20, 30, 60]) {
  test(`manual doubles accept the entire gold window and settle upright at ${fps} fps`, () => {
    for (const delay of [0, 0.15, 0.32, 0.55, 0.8, 0.95]) {
      const ski = manualRun();
      ski.keys.add("a");
      ski.tryJump();
      const initial = ski.jumpCue();
      assert.match(initial.text, /720°/);
      assert.equal(initial.fraction, 1);
      advance(ski, delay, fps);
      assert.ok(ski.jumpCue().fraction > 0);
      ski.keys.clear();
      ski.keys.add("d");
      ski.tryJump();
      assert.match(ski.jumpCue().text, /LOCKED/);
      advance(ski, 1.55 - delay, fps);
      assert.equal(ski.spin, -4 * Math.PI, "finish both spins before touching down");
      advance(ski, 0.15, fps);
      assert.equal(ski.airborne, false);
      assert.equal(ski.crashTimer, 0);
      assert.ok(ski.score >= 800);
    }
  });
}

test("late taps queue one jump and the next landing clears the buffer", () => {
  for (const delay of [1, 1.2, 1.55, 1.6]) {
    const ski = manualRun();
    ski.tryJump();
    advance(ski, delay);
    assert.match(ski.jumpCue().text, /NEXT JUMP/);
    ski.tryJump();
    ski.tryJump();
    assert.equal(ski.jumpCue().text, "JUMP QUEUED");
    advance(ski, 1.8 - delay);
    assert.equal(ski.jumpQueued, false);
    assert.ok(ski.jumpHeight > 0 && ski.score >= 400 && ski.score < 500);
    advance(ski, 1.6);
    assert.equal(ski.airborne, false);
    assert.ok(ski.score >= 800 && ski.score < 900);
    assert.equal(ski.crashTimer, 0);
  }
});

test("recovery accepts a buffered press and restart cancels it", () => {
  const ski = manualRun();
  ski.crash();
  ski.tryJump();
  assert.equal(ski.jumpQueued, false);
  advance(ski, 1.1);
  ski.tryJump();
  assert.equal(ski.jumpQueued, true);
  advance(ski, 0.4);
  assert.ok(ski.airborne);
  advance(ski, 1);
  ski.tryJump();
  assert.equal(ski.jumpQueued, true);
  ski.restart();
  assert.equal(ski.jumpQueued, false);
  assert.equal(ski.autoplaying, true);
  assert.equal(ski.jumpCue(), undefined);
});

test("ramps catch early jumps without snapping height or stealing the spin", () => {
  for (const early of [0.1, 0.25, 0.45]) {
    const ski = manualRun();
    ski.addObstacle("ramp", 5.7, 5.2 + 23 * early, 3.5);
    ski.tryJump();
    advance(ski, early + 0.04);
    assert.ok(ski.obstacles[0].passed);
    assert.ok(ski.jumpHeight > 1 && ski.spin > 0);
    assert.ok(ski.timeToLand + ski.runSeconds > 1.95);
    advance(ski, 2.2 - early);
    assert.ok(ski.score >= 450 && ski.score < 500);
    assert.equal(ski.crashTimer, 0);
  }
});

test("natural launches give players time to react or coast safely", () => {
  for (const [type, delay] of [
    ["ramp", 1.3],
    ["mogul", 0.47],
  ]) {
    for (const spin of [true, false]) {
      const ski = manualRun();
      ski.addObstacle(type, 0, 1, type === "ramp" ? 3.5 : 2.3);
      assert.equal(ski.jumpCue(), undefined);
      ski.updateFrame(0.03);
      advance(ski, delay);
      assert.match(ski.jumpCue().text, /360°/);
      if (spin) ski.tryJump();
      advance(ski, 1);
      assert.equal(ski.crashTimer, 0);
      assert.equal(ski.airborne, false);
      assert.equal(ski.score >= 400, spin);
    }
  }
});

test("jump warning gives time to react, including a last instant save at the boots", () => {
  for (const speed of [0.8, 1, 2.2]) {
    for (const reaction of [0, 0.55, 1.1, 1.2, null]) {
      const ski = manualRun(speed);
      ski.addObstacle("rock", 0, 1.2 * 23 * speed, 2.1);
      assert.match(ski.jumpCue().text, /JUMP/);
      if (reaction !== null) {
        advance(ski, reaction);
        assert.equal(ski.crashTimer, 0);
        ski.tryJump();
        advance(ski, 1.8);
        assert.equal(ski.crashTimer, 0);
      } else {
        advance(ski, 1.55);
        assert.ok(ski.crashTimer > 0, "unavoided hazards still count");
      }
    }
  }
});

test("a hazard clipped on touchdown is forgiven, but a later obstacle still counts", () => {
  const ski = manualRun();
  ski.addObstacle("tree", 0, 39, 2.6);
  ski.addObstacle("stump", 0, 48, 1.8);
  ski.tryJump();
  advance(ski, 1.9);
  assert.ok(ski.score >= 400 && !ski.crashTimer);
  advance(ski, 0.4);
  assert.ok(ski.crashTimer > 0);
});

test("sunlight stays on the same side of every sprite through a traverse", () => {
  const ski = run("free-ride");
  Object.defineProperty(ski, "canvasWidth", { value: 1000 });
  ski.pine = {};
  ski.yetiY = 0;
  ski.yetiX = 0;
  const scales = [];
  ski.context = recordingContext();
  ski.context.scale = (x, y) => scales.push([x, y]);
  for (const x of [-24, -5, -4, 0, 24]) {
    ski.view = new Slope(1000, 600, x, 0, x / 24);
    for (const type of ["tree", "rock", "gate-left", "ramp", "dog", "skier"]) {
      scales.length = 0;
      ski.drawObstacle({ type, x: 0, y: 0, radius: 2.6, phase: 1, pair: 1 });
      assert.ok(scales[1][0] < 0 && scales[1][1] > 0, type + " shadow points down-left");
      if (type === "tree") assert.ok(scales[2][0] > 0, "lit boughs never mirror");
    }
    for (const draw of ["drawPlayer", "drawYeti"]) {
      scales.length = 0;
      ski[draw]();
      assert.ok(scales[1][0] < 0 && scales[1][1] > 0);
    }
  }
});
