import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { PipesSaverElement } from "../packages/pipes/dist/pipes-saver.js";

// Use the package's real geometry, materials and instance buffers without a GL context.
function sculpture(mode = "classic", seed = "95", density = 1) {
  const pipes = Object.create(PipesSaverElement.prototype);
  const attributes = new Map(Object.entries({ mode, seed, density: String(density) }));
  pipes.getAttribute = (key) => attributes.get(key) ?? null;
  pipes.setAttribute = (key, value) => attributes.set(key, String(value));
  pipes.canvas = { removeEventListener() {}, width: 640, height: 360, style: {} };
  pipes.initializeSculpture();
  pipes.resetScene();
  return pipes;
}

test("Pipes opens on a reproducible sculpture even at zero speed", () => {
  const pipes = sculpture("classic", "Copper");
  const opening = structuredClone(pipes.segments);
  const density = pipes.lighting.field.texture.image.data.slice();
  const visible = opening.filter((s) => s.progress > 0);
  assert.equal(visible.length, 6 * 18);
  assert.equal(new Set(visible.map((s) => s.color)).size, 6);
  assert.ok(density.some((value) => value > 0));
  assert.equal(pipes.canvas.style.opacity, "1");
  pipes.speed = 0;
  pipes.updateFrame(1);
  assert.deepEqual(structuredClone(pipes.segments), opening);
  assert.equal(pipes.travel, 0);

  pipes.speed = 1;
  pipes.updateFrame(9);
  assert.ok(pipes.segments.filter((s) => s.progress > 0).length > visible.length);
  pipes.resetScene();
  assert.deepEqual(structuredClone(pipes.segments), opening);
  assert.deepEqual(pipes.lighting.field.texture.image.data, density);
  assert.equal(pipes.segmentMesh.count, opening.length);
});

test("Pipes bends meet on the same tangent and terminals have distinct fittings", () => {
  for (const mode of ["classic", "single"]) {
    const pipes = sculpture(mode, "95", 1.5);
    assert.equal(pipes.jointMesh.count, mode === "single" ? 2 : 12);
    assert.equal(
      new Set(pipes.joints.map((joint) => joint.band)).size,
      pipes.jointMesh.count,
    );
    assert.ok(pipes.bandMesh.count > pipes.jointMesh.count);
    for (const { band, lens } of pipes.joints) {
      const center = (mesh, index) =>
        new Vector3().fromArray(mesh.instanceMatrix.array, index * 16 + 12);
      assert.deepEqual(center(pipes.bandMesh, band), center(pipes.jointMesh, lens));
    }
    pipes.updateFrame(300);
    assert.ok(pipes.segments.length <= 500);
    assert.equal(pipes.jointMesh.count, mode === "single" ? 2 : 0);
    let end, tangent;
    for (const [i, { frame, bend, from, to }] of pipes.segments.entries()) {
      const incoming = new Vector3(0, 1, 0).transformDirection(frame);
      if (i > 0) {
        const start = new Vector3(0, -0.5, 0).applyMatrix4(frame);
        assert.ok(end.distanceTo(start) < 1e-6);
        assert.ok(tangent.distanceTo(incoming) < 1e-6);
      }
      tangent = (bend ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).transformDirection(
        frame,
      );
      assert.ok(tangent.distanceTo(new Vector3().subVectors(to, from)) < 1e-6);
      end = new Vector3().lerpVectors(from, to, 0.5);
    }
    if (mode === "single") {
      assert.ok(end.distanceTo(pipes.lighting.tip.value) < 1e-6);
    } else {
      const start = pipes.segments[0].frame;
      assert.ok(end.distanceTo(new Vector3(0, -0.5, 0).applyMatrix4(start)) < 1e-6);
      assert.ok(
        tangent.distanceTo(new Vector3(0, 1, 0).transformDirection(start)) < 1e-6,
      );
    }
  }
});

test("Pipes keeps completed sections static while the head moves around a bend", () => {
  const pipes = sculpture("single");
  const { pitch, front, tip } = pipes.lighting;
  pitch.value.set(1.6, 1, 1.6);
  for (let i = 0; i < 20 && !pipes.activeSegment?.bend; i++) {
    pipes.updateFrame(1 / 1.75);
  }
  assert.ok(pipes.activeSegment.bend);
  const before = tip.value.clone();
  const matrices = pipes.segmentMesh.instanceMatrix.version;
  const colors = pipes.jointMesh.instanceColor.version;
  const initialLength = front.value;
  pipes.updateFrame(0.05);
  assert.ok(front.value > initialLength);
  assert.ok(before.distanceTo(tip.value) > 0);
  assert.equal(pipes.segmentMesh.instanceMatrix.version, matrices);
  assert.equal(pipes.jointMesh.instanceColor.version, colors);
  const { frame } = pipes.activeSegment;
  const local = tip.value.clone().applyMatrix4(frame.clone().invert());
  assert.ok(Math.abs(Math.hypot(local.x - 0.5, local.y + 0.5) - 0.5) < 1e-6);
});

test("Pipes frames the opening in tall and wide hosts without changing its route", () => {
  const pipes = sculpture();
  pipes.renderer = { setSize() {} };
  const front = pipes.lighting.front.value;
  for (const [width, height] of [
    [390, 844],
    [1920, 1080],
    [320, 320],
  ]) {
    Object.assign(pipes.canvas, { width, height });
    pipes.canvasDidResize();
    const pitch = pipes.lighting.pitch.value;
    pipes.frameSculpture(pipes.camera, pitch);
    for (const { from, progress } of pipes.segments) {
      if (!progress) continue;
      const p = new Vector3().copy(from).multiply(pitch).project(pipes.camera);
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) < 1);
    }
    assert.equal(pipes.lighting.front.value, front);
  }
});

test("Classic grows the two existing ends to a shared face and pulses on contact", () => {
  const pipes = sculpture();
  const { lighting, segments, run, jointMesh, segmentMesh } = pipes;
  const { tip, tipB, lockPoint, flash } = lighting;
  const n = segments.length;
  const matrices = segmentMesh.instanceMatrix.version;
  const colors = segmentMesh.instanceColor.version;
  const contact = new Vector3().lerpVectors(segments.at(-1).from, segments[0].from, 0.5);
  assert.notEqual(segments.at(-1).color, segments[0].color);
  assert.equal(flash.visible, false);
  pipes.updateFrame(3.75);
  // The two partial sweeps use the original tube instances on either side of zero.
  assert.equal(run.getZ(n - 1), 0);
  assert.equal(run.getW(n - 1), 0.5625);
  assert.equal(run.getZ(0), 0.4375);
  assert.equal(run.getW(0), 1);
  assert.equal(jointMesh.count, 12);
  assert.equal(flash.visible, false);
  const gap = tip.value.distanceTo(tipB.value);
  pipes.updateFrame(0.2);
  assert.ok(tip.value.distanceTo(tipB.value) < gap);
  pipes.updateFrame(0.051);
  assert.ok(tip.value.distanceTo(contact) < 1e-6);
  assert.ok(tipB.value.distanceTo(contact) < 1e-6);
  assert.ok(lockPoint.value.distanceTo(contact) < 1e-6);
  assert.equal(run.getW(n - 1), 1);
  assert.equal(run.getZ(0), 0);
  assert.equal(jointMesh.count, 10);
  assert.equal(segmentMesh.instanceMatrix.version, matrices);
  assert.equal(segmentMesh.instanceColor.version, colors);
  assert.equal(flash.visible, true);
  assert.deepEqual(lighting.wave.value.toArray(), [0, 25, 25, 10]);

  pipes.speed = 0;
  const age = lighting.lockAge.value;
  pipes.updateFrame(1);
  assert.equal(lighting.lockAge.value, age);
  pipes.speed = 2;
  pipes.updateFrame(0.7);
  assert.equal(flash.visible, false);
  assert.ok(lighting.lightB.value.length() > 0);
  pipes.mode = "single";
  pipes.resetScene();
  assert.equal(lighting.circuitLength.value, 0);
  assert.equal(lighting.lightB.value.length(), 0);
  assert.equal(jointMesh.count, 2);
  assert.equal(flash.visible, false);
});

test("Classic connects all six colors without growing detached pieces or crossing itself", () => {
  for (const [seed, density] of [
    ["95", 1],
    ["96", 0.5],
    ["Copper", 1.5],
    ["42", 1.0025],
    ["21", 0.8],
  ]) {
    const pipes = sculpture("classic", seed, density);
    const { segments, run, jointMesh, lighting } = pipes;
    const n = segments.length;
    assert.equal(n, pipes.segmentLimit - (pipes.segmentLimit % 2));
    const cells = new Set();
    const seams = [];
    for (const [i, { from, to, color }] of segments.entries()) {
      cells.add(from.toArray().join(","));
      assert.equal(from.manhattanDistanceTo(to), 1);
      assert.ok(to.equals(segments[(i + 1) % n].from));
      if (color !== segments.at(i - 1).color) seams.push(i);
    }
    assert.equal(cells.size, n);
    assert.equal(seams.length, 6);
    let joins = 0;
    for (let frame = 0; frame < 600 && pipes.resetCountdown < 0; frame++) {
      pipes.updateFrame(0.25);
      // Count visible stretches in the actual GPU sweep intervals.
      let stretches = 0;
      for (let i = 0; i < n; i++) {
        if (run.getW(i) === run.getZ(i)) continue;
        const previous = (i + n - 1) % n;
        const connected = run.getW(previous) === 1 && run.getZ(previous) < 1;
        if (run.getZ(i) > 0 || !connected) stretches++;
      }
      assert.equal(stretches * 2, jointMesh.count);
      if (stretches === 6 - joins) continue;
      assert.equal(stretches, 5 - joins);
      assert.equal(lighting.flash.visible, true);
      const i = seams[joins++];
      const face = new Vector3().lerpVectors(
        segments.at(i - 1).from,
        segments[i].from,
        0.5,
      );
      assert.ok(face.distanceTo(lighting.lockPoint.value) < 1e-6);
    }
    assert.equal(joins, 6);
    assert.equal(jointMesh.count, 0);
    assert.ok(segments.every((segment) => segment.progress === 1));
    const { y, z, w } = lighting.wave.value;
    assert.equal(y + z, n);
    assert.ok((y + z) / (2 * w) < pipes.resetCountdown);
  }
});

test("Pipes advances once after the fade and releases the studio on disconnect", () => {
  const pipes = sculpture();
  const changes = [];
  pipes.dispatchEvent = (event) => changes.push(event);
  pipes.updateFrame(300);
  pipes.updateFrame(6);
  pipes.updateFrame(1);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, "seedchange");
  assert.deepEqual(changes[0].detail, { seed: 96 });
  assert.ok(changes[0].bubbles && changes[0].composed);
  pipes.updateFrame(1);
  assert.equal(pipes.canvas.style.opacity, "1");
  const { backdrop, glow, sparks, field, flash } = pipes.lighting;
  const resources = [
    pipes.segmentMesh,
    pipes.jointMesh,
    pipes.bandMesh,
    pipes.bandMesh.geometry,
    pipes.bandMesh.material,
    flash.geometry,
    flash.material,
    field.texture,
    backdrop.geometry,
    backdrop.material,
    glow,
    glow.geometry,
    glow.material,
    sparks,
    sparks.geometry,
    sparks.material,
  ];
  const disposed = new Set();
  for (const resource of resources) {
    resource.addEventListener("dispose", () => disposed.add(resource));
  }
  pipes.elementDidDisconnect();
  assert.equal(disposed.size, resources.length);
  assert.equal(pipes.lighting, undefined);
});
