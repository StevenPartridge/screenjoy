import assert from "node:assert/strict";
import test from "node:test";
import { BrickMazeElement } from "../packages/brick-maze/dist/brick-maze.js";
import { DIRECTIONS } from "../packages/brick-maze/dist/plan.js";

function maze(seed, speed) {
  const scene = Object.create(BrickMazeElement.prototype);
  const attributes = new Map([["seed", String(seed)]]);
  if (speed !== undefined) attributes.set("speed", String(speed));
  scene.getAttribute = name => attributes.get(name) ?? null;
  scene.setAttribute = (name, value) => {
    attributes.set(name, value);
    scene.attributeDidChange(name);
  };
  scene.resetScene();
  return scene;
}

test("1× advances the walk and the animation clock by half a cell per second", () => {
  for (const speed of [undefined, 1, -1, 0.5, 2, -8, 8, 0]) {
    const scene = maze(1995, speed);
    assert.equal(scene.speed, speed ?? 1);
    const { x, y } = scene.camera;
    const time = scene.time;
    for (let i = 0; i < 16; i++) scene.updateFrame(1 / 32);
    const travel = Math.abs(speed ?? 1) * 0.25;
    assert.equal(Math.hypot(scene.camera.x - x, scene.camera.y - y), travel);
    assert.equal(scene.time, time + travel);
  }
});

test("every street is reachable, has a way through, and agrees with the visible gates", () => {
  for (let seed = 0; seed < 32; seed++) {
    const { camera, plan: { grid, faces } } = maze(seed);
    const pending = [[camera.cellX, camera.cellY]];
    const seen = new Set();
    while (pending.length) {
      const [x, y] = pending.pop();
      const key = y * grid.length + x;
      if (seen.has(key)) continue;
      seen.add(key);
      let exits = 0;
      for (const [heading, d] of DIRECTIONS.entries()) {
        const a = x + d.x, b = y + d.y;
        if (grid[b][a] !== 0) continue;
        const face = faces[y][x][heading];
        assert.ok(!face || face === "arch" || face === "arcade");
        assert.equal(faces[b][a][(heading + 2) % 4], face);
        exits++;
        pending.push([a, b]);
      }
      assert.ok(exits >= 2, `blind alley in seed ${seed} at ${x}, ${y}`);
    }
    assert.equal(seen.size, grid.flat().filter(tile => !tile).length);
  }
});

test("the seeded walk rounds turns without stopping or crossing a wall in either direction", () => {
  for (const seed of [1995, 2026, "the moon"]) {
    const forward = maze(seed, 8), reverse = maze(seed, -8);
    let turns = 0;
    for (let i = 0; i < 3000; i++) {
      const { x, y, angle } = forward.camera;
      forward.updateFrame(1 / 32);
      reverse.updateFrame(1 / 32);
      const next = forward.camera;
      assert.deepEqual(reverse.camera, next);
      assert.equal(forward.grid[Math.floor(next.y)][Math.floor(next.x)], 0);
      assert.ok(Math.abs(reverse.viewAngle - forward.viewAngle - Math.PI) < 1e-9);
      const distance = Math.hypot(next.x - x, next.y - y);
      assert.ok(distance > 0.085 && distance <= 0.125);
      const yaw = Math.acos(Math.min(1, Math.cos(next.angle - angle)));
      assert.ok(yaw < 0.3);
      if (yaw > 0.01) turns++;
    }
    assert.ok(turns > 0);
  }
});

test("frame cadence, stops, and seed changes preserve the route and viewing direction", () => {
  const scene = maze(1995, -1), reference = maze(1995);
  for (let i = 0; i < 384; i++) {
    scene.updateFrame(1 / 32);
    scene.updateFrame(1 / 64);
    for (let j = 0; j < 3; j++) reference.updateFrame(1 / 64);
  }
  assert.deepEqual(scene.camera, reference.camera);
  const view = scene.viewAngle, time = scene.time;
  scene.speed = 0;
  scene.updateFrame(0.05);
  assert.equal(scene.time, time);
  assert.equal(scene.viewAngle, view);
  assert.deepEqual(scene.camera, reference.camera);
  scene.speed = 1;
  assert.equal(scene.viewAngle, reference.viewAngle);
  scene.regenerate("new");
  assert.notDeepEqual(scene.grid, reference.grid);
  scene.regenerate(1995);
  const restart = maze(1995);
  assert.deepEqual(scene.plan, restart.plan);
  assert.deepEqual(scene.camera, restart.camera);
  assert.equal(scene.time, restart.time);
});
