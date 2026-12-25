import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

function createInspectableElement(ElementClass) {
  const element = Object.create(ElementClass.prototype);
  const attributes = new Map();
  element.setAttribute = (name, value) => {
    attributes.set(name, String(value));
  };
  element.getAttribute = (name) => attributes.get(name) ?? null;
  element.removeAttribute = (name) => {
    attributes.delete(name);
  };
  return element;
}

test("Game of Life properties support assignment from React", async () => {
  const { GameOfLifeElement } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const life = createInspectableElement(GameOfLifeElement);

  life.speed = "1.75";
  life.density = "0.31";

  assert.equal(life.getAttribute("speed"), "1.75");
  assert.equal(life.speed, 1.75);
  assert.equal(life.getAttribute("density"), "0.31");
  assert.equal(life.density, 0.31);
});

test("Game of Life follows Conway's B3/S23 rules", async () => {
  const { stepLifeGrid } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const columns = 5;
  const rows = 5;
  const verticalBlinker = new Uint8Array(columns * rows);
  verticalBlinker[1 * columns + 2] = 1;
  verticalBlinker[2 * columns + 2] = 1;
  verticalBlinker[3 * columns + 2] = 1;
  const horizontalBlinker = new Uint8Array(columns * rows);

  const result = stepLifeGrid(
    verticalBlinker,
    horizontalBlinker,
    columns,
    rows,
  );

  assert.deepEqual(
    [...horizontalBlinker],
    [
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 1, 2, 1, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
    ],
  );
  assert.deepEqual(result, { changed: 4, population: 3 });
});

test("Game of Life detects repeating patterns without treating age as state", async () => {
  const { GameOfLifeElement, lifeStateKey } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const columns = 5;
  const rows = 5;
  const blinker = new Uint8Array(columns * rows);
  blinker[1 * columns + 2] = 1;
  blinker[2 * columns + 2] = 1;
  blinker[3 * columns + 2] = 1;
  const agedBlinker = Uint8Array.from(blinker, (cell) => cell * 17);

  assert.equal(lifeStateKey(blinker), lifeStateKey(agedBlinker));

  const life = createInspectableElement(GameOfLifeElement);
  Object.assign(life, {
    columns,
    rows,
    cells: blinker,
    nextCells: new Uint8Array(columns * rows),
    trails: new Uint8Array(columns * rows),
    generation: 0,
    population: 3,
    stillGenerations: 0,
    sparseGenerations: 0,
    stateHistory: new Map(),
    stateOrder: [],
    loopDetectedAt: -1,
    loopPeriod: 0,
    needsDraw: false,
  });
  let advancedSeeds = 0;
  life.advanceSeed = () => {
    advancedSeeds += 1;
  };
  life.rememberCurrentState();

  life.advanceGeneration();
  assert.equal(life.needsDraw, true);
  assert.equal(life.loopDetectedAt, -1);
  life.advanceGeneration();
  assert.equal(life.loopPeriod, 2);

  for (let generation = 0; generation < 18; generation += 1) {
    life.advanceGeneration();
  }
  assert.equal(advancedSeeds, 1);
});

test("Game of Life skips canvas work between unchanged generations", async () => {
  const { GameOfLifeElement } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const life = Object.create(GameOfLifeElement.prototype);
  life.needsDraw = false;
  Object.defineProperty(life, "context", {
    get() {
      throw new Error("unchanged frames must not touch the canvas");
    },
  });

  assert.doesNotThrow(() => life.drawFrame());
});

test("automatic Game of Life restarts increment and announce the seed", async () => {
  const { GameOfLifeElement } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const life = createInspectableElement(GameOfLifeElement);
  const events = [];
  let resets = 0;
  life.setAttribute("seed", "41");
  life.resetScene = () => {
    resets += 1;
  };
  life.dispatchEvent = (event) => {
    events.push(event);
    return true;
  };

  life.advanceSeed();

  assert.equal(life.getAttribute("seed"), "42");
  assert.equal(resets, 1);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "seedchange");
  assert.deepEqual(events[0].detail, { seed: 42 });
});

test("Game of Life is an independent deterministic canvas saver", async () => {
  const packageJson = JSON.parse(
    await readFile(
      new URL("../packages/game-of-life/package.json", import.meta.url),
      "utf8",
    ),
  );
  const implementation = await readFile(
    new URL("../packages/game-of-life/dist/game-of-life.js", import.meta.url),
    "utf8",
  );

  assert.deepEqual(packageJson.dependencies, {
    "@screenjoy/runtime": packageJson.version,
  });
  assert.match(implementation, /CanvasSaverElement/);
  assert.match(implementation, /stepLifeGrid/);
  assert.match(implementation, /lifeStateKey/);
  assert.match(implementation, /seedFrom/);
  assert.doesNotMatch(
    implementation,
    /@screenjoy\/(?:brick-maze|pipes|fishtank|downhill-ski|fractal-generator|code-rain)/i,
  );
});

async function galleryColony() {
  const { GameOfLifeElement } = await import(
    "../packages/game-of-life/dist/game-of-life.js"
  );
  const life = createInspectableElement(GameOfLifeElement);
  Object.assign(life, {
    getBoundingClientRect: () => ({ width: 704, height: 528 }),
    stateHistory: new Map(),
    cells: new Uint8Array(),
  });
  life.resetScene();
  return life;
}

test("the higher resolution renderer preserves seed 1970 and its evolution", async () => {
  const { lifeStateKey } = await import("../packages/game-of-life/dist/game-of-life.js");
  const life = await galleryColony();
  const initialDyes = life.lineage.dye.slice();
  assert.deepEqual([life.columns, life.rows], [58, 44]);
  assert.equal(lifeStateKey(life.cells), "2552:673:2978046284:1299380262");

  for (let i = 0; i < 16; i += 1) life.advanceGeneration();
  assert.equal(lifeStateKey(life.cells), "2552:408:2772118875:1058374803");
  assert.equal(life.lineage.trace.at(-1), life.population);
  assert.ok(life.lineage.trails.some(Boolean));

  life.resetScene();
  assert.deepEqual(life.lineage.dye, initialDyes);
  assert.deepEqual(life.lineage.trace, [673]);
  assert.ok(!life.lineage.trails.some(Boolean));
});

test("three parents across a corner pass on the majority dye or the fourth dye", async () => {
  const { stepLifeGrid } = await import("../packages/game-of-life/dist/game-of-life.js");
  const { Lineage } = await import("../packages/game-of-life/dist/lineage.js");
  const previous = new Uint8Array(25);
  const current = new Uint8Array(25);
  const parents = [24, 20, 4];
  for (const index of parents) previous[index] = 255;
  const result = stepLifeGrid(previous, current, 5, 5);
  assert.equal(current[0], 1);
  for (const [dyes, inherited] of [[[1, 3, 1], 1], [[1, 2, 0], 3]]) {
    const lineage = new Lineage(5, 5, 1970, 3);
    parents.forEach((index, i) => { lineage.dye[index] = dyes[i]; });
    lineage.project(previous, current);
    lineage.commit(result.population);
    assert.equal(lineage.dye[0], inherited);
    assert.deepEqual(parents.map(index => lineage.dye[index]), dyes);
    assert.deepEqual(parents.map(index => current[index]), [255, 255, 255]);
  }
});

test("abandoned cells fade completely and the population trace stays bounded", async () => {
  const { Lineage, TRACE_LENGTH, TRAIL_LENGTH } = await import(
    "../packages/game-of-life/dist/lineage.js"
  );
  const lineage = new Lineage(5, 5, 1970, 1);
  const previous = new Uint8Array(25);
  previous[12] = 1;
  const empty = new Uint8Array(25);
  lineage.project(previous, empty);
  lineage.commit(0);
  assert.equal(lineage.trails[12], TRAIL_LENGTH);
  for (let i = 0; i < TRACE_LENGTH; i += 1) {
    lineage.project(empty, empty);
    lineage.commit(0);
    assert.equal(lineage.trails[12], Math.max(0, TRAIL_LENGTH - i - 1));
  }
  assert.deepEqual(lineage.trace, Array(TRACE_LENGTH).fill(0));
});

test("edits break a loop and a planted glider crosses the seam by ordinary Life steps", async () => {
  const life = await galleryColony();
  life.cells.fill(0);
  life.population = 0;
  life.resetHistory();
  life.advanceGeneration();
  assert.equal(life.loopPeriod, 1);

  let draws = 0;
  life.requestDraw = () => { draws += 1; };
  life.plantGlider(0, 0, 2);
  life.commitStroke();
  assert.equal(draws, 1);
  assert.equal(life.generation, 1);
  assert.equal(life.loopDetectedAt, -1);
  assert.equal(life.stillGenerations, 0);
  assert.equal(life.stateHistory.size, 1);
  assert.equal(life.population, 5);
  assert.equal(life.lineage.trace.at(-1), 5);
  assert.equal(life.cells[(life.rows - 1) * life.columns], 1);

  for (let step = 0; step < 4; step += 1) life.advanceGeneration();
  const live = Array.from(life.cells.keys()).filter(i => life.cells[i]);
  const w = life.columns;
  assert.deepEqual(live, [1, w + 2, w * 2, w * 2 + 1, w * 2 + 2]);
  assert.ok(live.every(i => life.lineage.dye[i] === 2 && !life.lineage.trails[i]));
});

test("Life interpolates between ticks without committing the next board early", async () => {
  const life = await galleryColony();
  const initial = life.cells.slice();
  const dyes = life.lineage.dye.slice();
  life.needsDraw = false;

  for (let frame = 1; frame <= 6; frame += 1) {
    life.updateFrame(1 / 30);
    assert.equal(life.needsDraw, true, "show intermediate motion on each tick");
    life.needsDraw = false;
    assert.equal(life.generation, 0);
    assert.deepEqual(life.cells, initial);
    assert.deepEqual(life.lineage.dye, dyes);
    assert.deepEqual(life.lineage.trace, [673]);
  }

  life.updateFrame(1 / 30);
  assert.equal(life.generation, 1);
  assert.equal(life.lineage.trace.length, 2);
});

test("changing Life speed preserves fractional progress without a catch-up burst", async () => {
  const life = await galleryColony();
  life.speed = 0.1;
  for (let i = 0; i < 20; i += 1) life.updateFrame(0.05);
  assert.equal(life.generation, 0);
  life.speed = 8;
  life.updateFrame(0.01);
  assert.equal(life.generation, 0);
  life.updateFrame(0.01);
  assert.equal(life.generation, 1);
});

test("split ticks, different frame rates and fast playback agree on exact generations", async () => {
  const reference = await galleryColony();
  for (let i = 0; i < 36; i += 1) reference.advanceGeneration();

  for (const [fps, speed] of [[12, 1], [30, 1], [60, 2], [30, 8]]) {
    const life = await galleryColony();
    life.setAttribute("fps", fps);
    life.speed = speed;
    const parts = fps === 12 ? 2 : 1;
    for (let i = 0; i < 8 * fps * parts / speed; i += 1) {
      life.updateFrame(1 / (fps * parts));
      if (speed === 8) assert.equal(life.blend, 0);
    }
    assert.equal(life.generation, 36);
    assert.deepEqual(life.cells, reference.cells);
    assert.deepEqual(life.lineage.dye, reference.lineage.dye);
    assert.deepEqual(life.lineage.trails, reference.lineage.trails);
    assert.deepEqual(life.lineage.trace, reference.lineage.trace);
    assert.deepEqual(life.stateOrder, reference.stateOrder);
  }
});

test("edits discard a forecast without stalling the generation clock", async () => {
  const life = await galleryColony();
  const reference = await galleryColony();
  life.updateFrame(0.05);
  assert.ok(life.blend > 0);
  for (const colony of [life, reference]) {
    colony.requestDraw = () => {};
    colony.plantGlider(5, 6, 1);
    colony.commitStroke();
  }
  assert.equal(life.blend, 0);
  for (let i = 0; i < 4; i += 1) life.updateFrame(0.05);
  reference.advanceGeneration();
  assert.equal(life.generation, 1);
  assert.deepEqual(life.cells, reference.cells);
  assert.deepEqual(life.lineage.dye, reference.lineage.dye);
});

test("pausing or stopping resolves the current board without recording a preview", async () => {
  for (const name of ["paused", "speed", "motion"]) {
    const life = await galleryColony();
    life.updateFrame(0.05);
    assert.ok(life.blend > 0);
    life.needsDraw = false;
    if (name === "speed") life.speed = 0;
    life.attributeDidChange(name);
    assert.equal(life.needsDraw, true);
    assert.equal(life.blend, 0);
    assert.equal(life.generation, 0);
    assert.deepEqual(life.lineage.trace, [673]);
  }
});

test("all seven rules follow the full birth and survival tables, including recovery", async () => {
  const { stepLifeGrid, lifeStateKey } = await import("@screenjoy/game-of-life");
  const ring = [6, 7, 8, 11, 13, 16, 17, 18];
  for (const [rule, born, survive, rest] of [
    ["conway", [3], [2, 3], 0],
    ["highlife", [3, 6], [2, 3], 0],
    ["maze", [3], [1, 2, 3, 4, 5], 0],
    ["day-night", [3, 6, 7, 8], [3, 4, 6, 7, 8], 0],
    ["seeds", [2], [], 0],
    ["brain", [2], [], 1],
    ["waves", [1, 2, 3, 4, 5, 6, 7, 8], [], 6],
  ]) {
    for (let count = 0; count <= 8; count++) {
      const cells = new Uint8Array(25);
      const next = new Uint8Array(25);
      const recovery = { current: new Uint8Array(25), next: new Uint8Array(25) };
      for (const i of ring.slice(0, count)) cells[i] = 27;
      for (const active of [false, true]) {
        cells[12] = active ? 42 : 0;
        const result = stepLifeGrid(cells, next, 5, 5, rule, recovery);
        const expected = active ? (survive.includes(count) ? 43 : 0) : Number(born.includes(count));
        assert.equal(next[12], expected, rule + " with " + count + " neighbors");
        assert.equal(recovery.next[12], active ? rest : 0);
        assert.equal(result.population, next.filter(Boolean).length);
        assert.equal(result.changed, next.filter((v, i) => !!v !== !!cells[i]).length);
      }
      cells[12] = 0;
      for (let wait = 1; wait <= rest; wait++) {
        recovery.current[12] = wait;
        assert.notEqual(lifeStateKey(cells), lifeStateKey(cells, recovery.current));
        stepLifeGrid(cells, next, 5, 5, rule, recovery);
        assert.equal(next[12], 0);
        assert.equal(recovery.next[12], wait - 1);
        assert.equal(recovery.current[12], wait, "a forecast must leave recovery intact");
      }
    }
  }
});

test("HighLife's tap pattern replicates after twelve single steps", async () => {
  const life = await galleryColony();
  life.rule = "highlife";
  life.cells.fill(0);
  life.population = 0;
  life.requestDraw = () => {};
  life.plantGlider(20, 20, 2);
  life.commitStroke();
  life.speed = 0;
  assert.equal(life.population, 12);
  for (let i = 0; i < 12; i++) life.step();
  assert.equal(life.generation, 12);
  assert.equal(life.speed, 0);
  assert.equal(life.population, 24);
});

test("presentation changes preserve the board, edits and pending simulation state", async () => {
  const life = await galleryColony();
  life.rule = "waves";
  life.pattern = "mirror";
  life.scale = "fine";
  life.attributeDidChange("scale");
  life.updateFrame(0.26);
  const current = life.cells.slice();
  const next = life.nextCells.slice();
  const recovery = life.recovery.current.slice();
  for (const [name, value] of Object.entries({ lens: "silk", palette: "ink", trails: "short", stats: "off" })) {
    life[name] = value;
    life.attributeDidChange(name);
    assert.equal(life[name], value);
    assert.equal(life.generation, 1);
    assert.deepEqual(life.cells, current);
    assert.deepEqual(life.nextCells, next);
    assert.deepEqual(life.recovery.current, recovery);
  }
  life.rule = "invalid";
  life.attributeDidChange("rule");
  assert.equal(life.rule, "conway");
  assert.equal(life.generation, 0);
  assert.equal(life.recovery, undefined);
});

test("a shuffled recipe changes four dimensions and replays from concrete settings", async () => {
  const { choices, shuffleLife } = await import("@screenjoy/game-of-life/settings");
  let previous = { speed: "0" };
  for (let i = 0; i < 30; i++) {
    const roll = shuffleLife(previous);
    assert.equal(roll.speed, "0", "a stopped gallery stays stopped");
    assert.ok(Number(roll.density) >= 0.12 && Number(roll.density) <= 0.48);
    for (const key of ["lens", "palette", "rule", "pattern"]) assert.notEqual(roll[key], previous[key]);
    for (const [key, options] of Object.entries(choices)) {
      if (key !== "stats") assert.ok(options.includes(roll[key]), key);
    }
    previous = roll;
  }

  for (const rule of choices.rule) {
    const recipe = shuffleLife({}, rule);
    const run = async () => {
      const life = await galleryColony();
      for (const [key, value] of Object.entries(recipe)) life.setAttribute(key, value);
      life.resetScene();
      life.attributeDidChange("scale");
      for (let i = 0; i < 16; i++) life.advanceGeneration();
      return [life.cells, life.lineage.dye, life.lineage.trails, life.recovery, life.stateOrder];
    };
    assert.deepEqual(await run(), await run(), rule);
  }
});

test("mirror and rosette start symmetric on a portrait grid", async () => {
  const { plant } = await import("../packages/game-of-life/dist/patterns.js");
  const cells = new Uint8Array(18 * 43);
  for (const pattern of ["mirror", "rosette"]) {
    const population = plant(cells, 18, 43, 1970, pattern, 0.28);
    assert.ok(population > 0 && population < cells.length);
    for (let i = 0; i < cells.length; i++) {
      assert.equal(cells[i], cells[cells.length - 1 - i]);
      assert.equal(cells[i], cells[i - 2 * (i % 18) + 17]);
    }
  }
});
