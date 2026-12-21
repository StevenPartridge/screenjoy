import assert from "node:assert/strict";
import test from "node:test";
import { hash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Box3, Matrix4, Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { createRandom, seedFrom } from "../packages/runtime/dist/index.js";
import { FishTankElement } from "../packages/fishtank/dist/fish-tank.js";
import { FISH_ARCHETYPES, createFishModel } from "../packages/fishtank/dist/fish-models.js";
import { createReefEnvironment } from "../packages/fishtank/dist/reef-environment.js";

function tankHarness(seed = "728", population = 11) {
  const tank = Object.create(FishTankElement.prototype);
  const attributes = new Map([["seed", seed], ["population", String(population)]]);
  tank.getAttribute = name => attributes.get(name) ?? null;
  tank.hasAttribute = name => attributes.has(name);
  tank.setAnimationSettled = () => {};
  tank.requestDraw = () => {};
  Object.assign(tank, {
    random: createRandom(seedFrom(seed)), elapsed: 0, sceneGeneration: 0, templateGeneration: 0,
    fish: [], fishTemplates: new Map(FISH_ARCHETYPES.map(type => [type, createFishModel(type).group])),
    bubbles: [], food: [], lastFeed: -10, scene: new Scene(), camera: new PerspectiveCamera(42, 1.6, 0.1, 65),
  });
  tank.camera.position.set(0, 1.3, 13.6);
  tank.camera.lookAt(0, 0.25, -0.6);
  tank.camera.updateMatrixWorld(true);
  return tank;
}

function release(tank) {
  tank.disposeScene();
  tank.disposeFishTemplates();
}

test("sculpted fish have finite geometry, outward body normals and animated fin pivots", () => {
  for (const type of FISH_ARCHETYPES) {
    const { group, tail, fins } = createFishModel(type);
    assert.equal(tail.name, "Tail");
    assert.equal(fins.length, 4);
    const body = group.getObjectByName("Body");
    const positions = body.geometry.getAttribute("position");
    const normals = body.geometry.getAttribute("normal");
    for (let i = 0; i < positions.count; i++) {
      assert.ok(Number.isFinite(positions.getX(i)) && Number.isFinite(positions.getY(i)) && Number.isFinite(positions.getZ(i)));
      assert.ok(Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i)) > 0.95);
      if (Math.abs(positions.getY(i)) > 0.15) assert.ok(positions.getY(i) * normals.getY(i) > 0);
    }
    const bounds = new Box3().setFromObject(group);
    assert.ok(bounds.max.x < 0.9 && bounds.min.x > -1.6);
    const tank = tankHarness();
    tank.scene.add(group);
    release(tank);
  }
});

test("reef geometry stays within a small draw-call budget and animates without allocations of scene objects", () => {
  const tank = tankHarness();
  const reef = createReefEnvironment(tank.scene, tank.random);
  let meshCount = 0;
  tank.scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    meshCount++;
    for (const value of object.geometry.getAttribute("position").array) assert.ok(Number.isFinite(value));
  });
  assert.ok(meshCount < 50, `reef uses ${meshCount} mesh draws`);
  const children = tank.scene.children.length;
  for (let t = 0; t < 120; t += 0.1) reef.update(t);
  assert.equal(tank.scene.children.length, children);
  assert.equal(reef.obstacles.length, 2);
  release(tank);
});

test("maximum population remains finite and inside the tank during a long fast run", () => {
  const tank = tankHarness("reef-stress", 18);
  tank.reef = { obstacles: [{ center: new Vector3(-4.6, -1.65, -1.35), radius: 1.78 }, { center: new Vector3(4.55, -1.65, -2.1), radius: 1.46 }] };
  tank.fish = Array.from({ length: 18 }, (_, i) => tank.createFish(i));
  tank.scene.add(...tank.fish.map(fish => fish.group));
  let minimumRockClearance = Infinity;
  for (let frame = 0; frame < 3600; frame++) {
    tank.elapsed += 0.15;
    tank.updateFish(0.15);
    for (const fish of tank.fish) {
      assert.ok(fish.position.x >= -6.1 && fish.position.x <= 6.1);
      assert.ok(fish.position.y >= -1.9 && fish.position.y <= 3.1);
      assert.ok(fish.position.z >= -3.6 && fish.position.z <= 2.1);
      assert.ok(fish.velocity.length() < 1.2);
      assert.ok(Number.isFinite(fish.group.rotation.y));
      if (frame > 60) {
        for (const obstacle of tank.reef.obstacles) minimumRockClearance = Math.min(minimumRockClearance, fish.position.distanceTo(obstacle.center) - obstacle.radius);
      }
    }
  }
  assert.ok(minimumRockClearance > -0.1, `fish entered a rock by ${-minimumRockClearance}`);
  release(tank);
});

test("seeded swimming is reproducible", () => {
  const a = tankHarness("same-reef"), b = tankHarness("same-reef");
  for (const tank of [a, b]) {
    tank.fish = Array.from({ length: 11 }, (_, i) => tank.createFish(i));
    tank.scene.add(...tank.fish.map(fish => fish.group));
    for (let i = 0; i < 600; i++) { tank.elapsed += 1 / 30; tank.updateFish(1 / 30); }
  }
  assert.deepEqual(a.fish.map(fish => fish.position.toArray()), b.fish.map(fish => fish.position.toArray()));
  release(a); release(b);
});

test("feeding has a fixed particle limit, attracts fish and expires on the sand", () => {
  const tank = tankHarness();
  tank.buildFood();
  for (let i = 0; i < 10; i++) { tank.elapsed += 1; tank.feed(); }
  assert.equal(tank.food.length, 24);
  assert.equal(tank.foodMesh.count, 24);
  tank.fish = [tank.createFish(0)];
  tank.scene.add(tank.fish[0].group);
  const fish = tank.fish[0];
  fish.position.set(0, 1, 0.8); fish.velocity.set(0.5, 0, 0); fish.group.rotation.set(0, 0, 0);
  tank.food = [{ position: new Vector3(1.5, 1, 0.8), phase: 0 }];
  for (let i = 0; i < 300 && tank.food.length; i++) {
    tank.elapsed += 1 / 30; tank.updateFish(1 / 30); tank.updateFood(1 / 30);
  }
  assert.equal(tank.food.length, 0, "the fish should eat a nearby pellet");
  tank.food = [{ position: new Vector3(5, 2, 0.8), phase: 0 }];
  for (let i = 0; i < 1000; i++) tank.updateFood(0.05);
  assert.equal(tank.food.length, 0, "uneaten food must expire");
  release(tank);
});

test("restocking replaces the scene and releases particle GPU resources", async () => {
  const tank = tankHarness();
  tank.resetScene();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(tank.fish.length, 11);
  const originalFish = tank.fish[0].group;
  let disposed = 0;
  tank.bubbleMesh.addEventListener("dispose", () => disposed++);
  tank.foodMesh.addEventListener("dispose", () => disposed++);
  tank.resetScene();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(disposed, 2);
  assert.equal(tank.fish.length, 11);
  assert.ok(!tank.scene.children.includes(originalFish));
  assert.equal(tank.food.length, 0);
  release(tank);
});

test("the built glTF assets preserve the editable sources and animation pivots", async () => {
  const root = new URL("../packages/fishtank/", import.meta.url);
  const loader = new GLTFLoader();
  const tank = tankHarness();
  for (const type of FISH_ARCHETYPES) {
    const source = await readFile(new URL(`models/${type}.glb`, root));
    const packaged = await readFile(new URL(`dist/models/${type}.glb`, root));
    assert.deepEqual(packaged, source);
    const bytes = packaged.buffer.slice(packaged.byteOffset, packaged.byteOffset + packaged.byteLength);
    const { scene } = await loader.parseAsync(bytes, "");
    for (const pivot of ["Tail", "FinPectoralL", "FinPectoralR"]) {
      assert.ok(scene.getObjectByName(pivot), `${type} needs a ${pivot} joint`);
    }
    tank.scene.add(scene);
  }
  release(tank);
});

test("resizing reframes a still aquarium and preserves feed coordinates and swimming state", async () => {
  const tank = tankHarness();
  tank.renderer = { setSize() {} };
  tank.resetScene();
  await new Promise(resolve => setImmediate(resolve));
  const positions = tank.fish.map(fish => fish.position.clone());
  const reef = tank.reef;
  for (const [width, height] of [[375, 812], [320, 200], [1920, 1080], [1200, 400]]) {
    tank.canvas = { width, height };
    tank.canvasDidResize();
    assert.equal(tank.reef, reef);
    assert.deepEqual(tank.fish.map(fish => fish.position), positions);
    for (const { group } of tank.fish) {
      const point = group.position.clone().project(tank.camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1);
      assert.equal(group.scale.x, group.scale.y);
    }
    const first = tank.fish[0].group;
    const left = first.position.clone().project(tank.camera);
    const right = first.position.clone().add(new Vector3(first.scale.x, 0, 0)).project(tank.camera);
    assert.ok(right.x - left.x > 0.05, "the fish should remain readable");
    if (!tank.food.length) tank.feed(0.72, 0.42);
    assert.equal(tank.foodMesh.count, 8);
    const center = new Vector3();
    for (let i = 0; i < tank.foodMesh.count; i++) {
      const matrix = new Matrix4();
      tank.foodMesh.getMatrixAt(i, matrix);
      center.add(new Vector3().setFromMatrixPosition(matrix).project(tank.camera));
    }
    center.divideScalar(tank.foodMesh.count);
    assert.ok(Math.abs(center.x - 0.44) < 0.12);
    assert.ok(Math.abs(center.y - 0.16) < 0.10);
    tank.elapsed += 1;
    tank.food.length = 0;
  }
  release(tank);
});

test("the default aquarium stays within the original rendering budget", async () => {
  const tank = tankHarness();
  tank.resetScene();
  await new Promise(resolve => setImmediate(resolve));
  let draws = 0, triangles = 0;
  tank.scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const { index, attributes, groups } = object.geometry;
    const count = object.isInstancedMesh ? object.count : 1;
    if (!count) return;
    draws += Array.isArray(object.material) ? groups.length : 1;
    triangles += (index?.count ?? attributes.position.count) / 3 * count;
  });
  assert.ok(draws <= 177, `${draws} mesh draws`);
  assert.ok(triangles <= 190556, `${triangles} triangles`);
  release(tank);
});

test("opening casts resample species, colors, markings, schools and positions deterministically", async () => {
  const tank = tankHarness();
  const template = tank.fishTemplates.get("clown").getObjectByName("Body");
  const originalColors = template.geometry.attributes.color.array.slice();
  const compositions = new Set(), schools = new Set(), markings = new Set(), clownPigments = new Set();
  const snapshot = async seed => {
    tank.getAttribute = name => name === "seed" ? seed : null;
    tank.resetScene();
    await new Promise(resolve => setImmediate(resolve));
    const entries = tank.fish;
    const frame = entries.map((fish, i) => {
      const colors = fish.group.getObjectByName("Body").geometry.attributes.color.array;
      const pattern = tank.stock[i].markings;
      const pigment = hash("sha256",colors);
      if (fish.archetype === "clown") clownPigments.add(pigment);
      markings.add(pattern);
      return { type: fish.archetype, point: fish.position.toArray(), size: fish.size, pattern, pigment };
    });
    compositions.add(frame.map(f => f.type).sort().join());
    const school = entries.filter(f => f.school);
    schools.add(school[0].archetype + school.length);
    return frame;
  };
  const opening = await snapshot("728");
  for (const seed of ["moon", "2442", "2443", "855", "pearls", "27", "reefs", "1", "214", "36", "37"]) {
    const cast = await snapshot(seed);
    const moved = cast.filter((fish, i) =>
      Math.hypot(fish.point[0] - opening[i].point[0], fish.point[1] - opening[i].point[1]) > 1);
    assert.ok(moved.length >= 6, "at least half of the cast should change screen position");
  }
  assert.ok(compositions.size >= 7);
  assert.ok(schools.size >= 4);
  assert.ok(clownPigments.size >= 3);
  assert.equal(markings.size, 4);
  assert.deepEqual(await snapshot("728"), opening);
  assert.deepEqual(template.geometry.attributes.color.array, originalColors, "seed colors must not leak into templates");
  release(tank);
});

test("a sinking pellet is intercepted by the animated jaw in world space, across sizes and depths", () => {
  const species = new Set();
  for (const [seed, aspect] of [["728", 1.78], ["moon", 375/812], ["2442", 1]]) {
    const tank = tankHarness(seed);
    tank.camera.aspect = aspect;
    for (let i = 0; i < tank.population; i++) {
      const fish = tank.createFish(i);
      tank.scene.add(fish.group);
      tank.fish = [fish];
      const side = i%2 === 0 ? 1 : -1;
      fish.position.set(-side * 1.85, 0.36, i%3 === 1 ? 1.65 : -1.12);
      fish.velocity.set(-0.3 * side, 0, 0.1);
      fish.group.rotation.set(0, side > 0 ? Math.PI : 0, 0);
      tank.placeFish(fish);
      const food = { position: new Vector3(side * 0.75, 1.6, 0.8), phase: 0 };
      tank.food = [food];
      let widest = 0;
      for (let tick = 0; tick < 450 && tank.food.length; tick++) {
        tank.elapsed += 1 / 30;
        tank.updateFish(1 / 30);
        widest = Math.max(widest, fish.jaw.scale.y);
        if (tank.food.length) tank.updateFood(1 / 30);
      }
      assert.equal(tank.food.length, 0, `${fish.archetype} missed the pellet at ${aspect}`);
      assert.ok(widest > 1.4, "jaw opens as the food arrives");
      const lips = fish.group.getObjectByName("Mouth").getWorldPosition(new Vector3());
      const morsel = food.position.clone();
      morsel.x *= tank.channelWidth;
      assert.ok(lips.distanceTo(morsel) < 0.075, "a bite must reach the visible mouth");
      assert.ok(fish.group.position.distanceTo(morsel) > fish.group.scale.x * 0.6);
      species.add(fish.archetype);
    }
    release(tank);
  }
  assert.equal(species.size, 7);
});

test("food cannot be eaten through a belly, a tail or a gap in depth", () => {
  const tank = tankHarness();
  const fish = tank.createFish(0);
  tank.scene.add(fish.group);
  tank.fish = [fish];
  fish.position.set(0, 1, 0);
  fish.group.rotation.set(0, 0, 0);
  tank.placeFish(fish);
  const lips = fish.jaw.getWorldPosition(new Vector3());
  const pellets = [fish.position.clone(), new Vector3(-fish.size,1,0),
    lips.clone().add(new Vector3(0,0,0.17))].map(position => ({position,phase:0}));
  tank.food = pellets;
  tank.updateFish(1/60);
  assert.equal(tank.food.length, 3);
  release(tank);
});
