import assert from "node:assert/strict";
import test from "node:test";
import { SaverElement } from "../packages/runtime/dist/index.js";
import { AtlasQuestElement, registerAtlasQuest } from "../packages/atlas-quest/dist/index.js";
import { Expedition } from "../packages/atlas-quest/dist/expedition.js";
import { cars, districts, journey, camera, portal, stations, stop } from "../packages/atlas-quest/dist/journey.js";
import { question } from "../packages/atlas-quest/dist/questions.js";
import { trivia } from "../packages/atlas-quest/dist/trivia.js";

test("safe to import without a browser, registration idempotent and attributes bounded", () => {
  registerAtlasQuest();
  const registry = new Map();
  const globals = {window: {}, customElements: {
    get: tag => registry.get(tag),
    define: (tag, Type) => { assert.equal(registry.size, 0); registry.set(tag, Type); },
  }};
  try {
    Object.assign(globalThis, globals);
    registerAtlasQuest();
    registerAtlasQuest();
    assert.equal(registry.get("atlas-quest"), AtlasQuestElement);
  } finally {
    for (const key of Object.keys(globals)) delete globalThis[key];
  }
  assert.deepEqual(AtlasQuestElement.observedAttributes, [...SaverElement.observedAttributes, "seed", "speed"]);
  const el = element();
  assert.equal(el.seed, "1996");
  assert.equal(el.speed, 1);
  for (const [input, output] of [[20, 8], ["0.01", 0.01], [-1, 0], [0, 0], ["NaN", 1], [null, 1]]) {
    el.speed = input;
    assert.equal(el.speed, output);
    assert.equal(el.animationStopped, output === 0);
  }
});

test("the first walk stops at an untimed gate and no clock or mistake can pass it", () => {
  const game = new Expedition("1996");
  let ticks = 0;
  for (; ticks < 500 && game.phase === "walking"; ticks++) {
    assert.equal(game.answer(game.challenge.correct), false);
    game.step(1 / 30);
  }
  assert.ok(ticks >= 240 && ticks <= 390);
  assert.equal(game.phase, "asking");
  const { travel, challenge } = game;
  for (let i = 0; i < 4; i++) {
    if (i === challenge.correct) continue;
    assert.equal(game.answer(i), false);
    game.proceed();
    game.step(3600 * 24);
    assert.equal(game.travel, travel);
    assert.equal(game.challenge, challenge);
    assert.equal(game.index, 0);
    assert.equal(game.phase, "asking");
  }
  assert.equal(game.answer(challenge.correct), true);
  assert.equal(game.door, 0);
  assert.equal(game.index, 1);
  game.step(0.7);
  assert.ok(game.door > 0 && game.door < 1);
  game.step(7200);
  assert.equal(game.door, 1);
  assert.equal(game.travel, -stop);
  assert.equal(game.phase, "solved");
  assert.equal(game.answer(challenge.correct), false);
  game.proceed();
  assert.equal(game.phase, "walking");
  game.step(2);
  assert.ok(game.travel > 0);
  assert.deepEqual(game.challenge, new Expedition("1996", 1).challenge);
});

test("archive routes round corners continuously and reach a matching pair of hinged doors", () => {
  for (let n = 0; n < 100; n++) {
    const route = journey("folio", n);
    assert.deepEqual(route, journey("folio", n));
    if (route.kind !== "archive") continue;
    const { tiles, length } = route;
    assert.ok(tiles.some(t => t.turn));
    assert.equal(new Set(tiles.map(t => [t.x, t.z].join())).size, length);
    let previous = camera(route, -stop);
    for (let s = -stop; s < length - stop; s += 0.05) {
      const point = camera(route, s);
      assert.ok(Math.hypot(point.x - previous.x, point.z - previous.z) <= 0.0501);
      assert.ok(Math.abs(point.angle - previous.angle) < 0.12);
      previous = point;
    }
    const closed = portal(route, false, 0);
    const view = camera(route, length - stop);
    const [left, right] = closed.faces.filter(f => f.art === "left" || f.art === "right");
    assert.equal(left.x + left.dx, right.x);
    assert.equal(left.z + left.dz, right.z);
    assert.ok(Math.abs(Math.hypot(right.x - view.x, right.z - view.z) - stop) < 1e-10);
    for (const open of [0, 0.1, 0.5, 0.9, 1]) {
      const entry = portal(route, true, open);
      const door = entry.faces.find(f => f.art === "right");
      assert.ok(Math.abs(door.x + door.dx - 0.335) < 1e-10);
      assert.ok(Math.abs(Math.hypot(door.dx, door.dz) - 0.335) < 1e-10);
      if (open > 0) assert.ok(door.x > 0 && door.z > 0);
    }
  }
});

test("24 puzzle families rotate and the entire trivia bank is exhausted before a repeat", () => {
  assert.equal(trivia.length, 600);
  const cards = new Map(trivia.map(entry => [entry[1], entry]));
  assert.equal(cards.size, trivia.length);
  for (const seed of ["1996", "a", "other", "雪"]) {
    const seen = [], families = new Set();
    for (let i = 0; seen.length <= trivia.length; i++) {
      const q = question(seed, i);
      assert.deepEqual(q, question(seed, i));
      assert.equal(new Set(q.answers).size, 4);
      assert.ok(q.hint && q.explanation && q.category && q.answers[q.correct]);
      if (cards.has(q.prompt)) {
        assert.equal(q.answers[q.correct], cards.get(q.prompt)[2]);
        seen.push(q.prompt);
      } else if (i < 60) {
        families.add(q.category);
      }
    }
    assert.equal(new Set(seen.slice(0, -1)).size, trivia.length);
    assert.notEqual(seen.at(-2), seen.at(-1));
    assert.equal(families.size, 24);
  }
});

function element() {
  const el = Object.create(AtlasQuestElement.prototype);
  const attrs = new Map();
  el.getAttribute = key => attrs.get(key) ?? null;
  el.setAttribute = (key, value) => attrs.set(key, String(value));
  el.hasAttribute = key => attrs.has(key);
  el.toggleAttribute = (key, on) => on ? attrs.set(key, "") : attrs.delete(key);
  el.removeAttribute = key => attrs.delete(key);
  el.panel = { pause() {}, walking() {}, show() {}, clue() {}, miss() {}, solved() {} };
  el.focus = el.requestDraw = () => {};
  el.isConnected = true;
  el.preference = { matches: true };
  return el;
}

test("reduced motion and speed zero play through without frames, respecting pause and per-seed bookmarks", () => {
  const data = new Map();
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => data.get(key),
    setItem: (key, value) => data.set(key, value),
  } });
  globalThis.document = { visibilityState: "visible" };
  try {
    const el = element();
    el.resetScene();
    assert.equal(el.game.phase, "asking");
    el.pause();
    el.act(el.game.challenge.correct);
    assert.equal(el.gatesCleared, 0);
    el.play();
    el.act((el.game.challenge.correct + 1) % 4);
    assert.equal(data.size, 0);
    el.panel.solved = (_q, _index, persisted) => assert.equal(persisted, true);
    el.act(el.game.challenge.correct);
    assert.deepEqual([...data], [["screenjoy.atlas-quest.v2:1996", "1"]]);
    assert.equal(el.gatesCleared, 1);
    assert.equal(el.game.door, 1);
    el.act("pass");
    assert.equal(el.game.phase, "asking");
    const resumed = element();
    resumed.resetScene();
    assert.equal(resumed.gatesCleared, 1);
    assert.deepEqual(resumed.game.challenge, el.game.challenge);
    resumed.seed = 49;
    resumed.setAttribute("motion", "allow");
    resumed.speed = 0;
    resumed.attributeDidChange("seed");
    assert.equal(resumed.gatesCleared, 0);
    assert.equal(resumed.game.phase, "walking");
    resumed.act("visit");
    resumed.act(resumed.game.challenge.correct);
    resumed.act("pass");
    resumed.act("visit");
    assert.equal(resumed.gatesCleared, 1);
    assert.equal(resumed.game.phase, "asking");
    Object.defineProperty(globalThis, "localStorage", { get() { throw Error("denied"); } });
    const blocked = element();
    blocked.resetScene();
    blocked.panel.solved = (_q, _index, persisted) => assert.equal(persisted, false);
    blocked.act(blocked.game.challenge.correct);
    blocked.resetScene();
    assert.equal(blocked.gatesCleared, 1);
    assert.equal(blocked.game.phase, "solved");
  } finally {
    delete globalThis.document;
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete globalThis.localStorage;
  }
});

test("a seed visits each district for ten gates and resumes on the same side of a transition", () => {
  assert.equal(districts.length, 11);
  const presets = {
    "1982": [6, 0, 1, 2, 3, 4, 5, 8, 9, 7, 10],
    "1930": [7, 0, 1, 2, 3, 4, 5, 6, 8, 9, 10],
    "1992": [8, 0, 1, 2, 3, 4, 5, 6, 9, 7, 10],
    "1996": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    "1964": [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10],
    "2364": [10, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  };
  for (const seed of [...Object.keys(presets), "a", "雪"]) {
    const start = journey(seed, 0).district;
    const lap = presets[seed] ?? districts.map((_, i) => (start + i) % districts.length);
    for (let index = 0; index <= 110; index++) {
      const game = new Expedition(seed, index);
      assert.equal(game.route.district, lap[Math.floor(index / 10) % lap.length]);
      game.arrive();
      game.answer(game.challenge.correct);
      game.proceed();
      const resumed = new Expedition(seed, index + 1);
      assert.equal(resumed.previous, game.previous);
      assert.deepEqual(resumed.route, game.route);
      assert.deepEqual(resumed.challenge, game.challenge);
    }
  }
});

test("Midnight Express asks once per car and holds the open door until the player crosses", () => {
  assert.deepEqual(cars, ["Sleeper", "Dining Car", "Greenhouse", "Aquarium", "Mail Van",
    "Cinema", "Ballroom", "Clockmaker’s Workshop", "Observation Dome", "Engine"]);
  for (const [seed, index, source, destination] of [
    ["1930", 0, null, "archive"], ["1996", 70, "pulse", "post"], ["1982", 90, "comic", "lcars"],
    ["1992", 90, "comic", "lcars"], ["1964", 80, "pulse", "post"],
  ]) {
    const game = new Expedition(seed, index ? index - 1 : 0);
    if (source) {
      game.arrive();
      assert.ok(game.answer(game.challenge.correct));
      assert.equal(game.crossing.kind, source);
      game.proceed();
    }
    for (let car = 0; car < cars.length; car++) {
      const { route, challenge } = game;
      assert.equal(route.kind, "train");
      assert.equal(route.car, car);
      assert.deepEqual(challenge, question(seed, index + car));
      assert.equal(game.phase, "walking");
      for (let i = 0; i < 360; i++) game.step(1 / 30);
      assert.equal(game.phase, "asking");
      assert.equal(game.crossing, undefined);
      assert.equal(game.answer((challenge.correct + 1) % 4), false);
      game.step(86400);
      assert.equal(game.index, index + car);
      assert.equal(game.travel, route.length - stop);
      assert.ok(game.answer(challenge.correct));
      assert.equal(game.crossing, route);
      game.step(0.78);
      assert.equal(game.door, 0.5);
      game.step(86400);
      assert.equal(game.phase, "solved");
      assert.equal(game.challenge, challenge);
      assert.equal(game.travel, -stop);
      assert.equal(game.index, index + car + 1);
      game.proceed();
      game.step(0.4);
      assert.ok(game.travel > -stop && game.travel < 0);
    }
    assert.equal(game.route.kind, destination);
    assert.equal(game.route.district, { archive: 0, lcars: 10, post: 8 }[destination]);
  }
});

test("Pulse Circuit spans ten signals, waits for the answer and lets the player choose when to ride", () => {
  assert.equal(journey("1996", 59).kind, "archive");
  assert.equal(journey("1996", 60).kind, "pulse");
  const game = new Expedition("1982");
  for (let i = 0; i < 10; i++) {
    const route = game.route;
    assert.equal(route.kind, "pulse");
    assert.equal(districts[route.district].name, "Pulse Circuit");
    game.step(12);
    assert.equal(game.phase, "asking");
    assert.equal(game.answer((game.challenge.correct + 1) % 4), false);
    game.step(100);
    assert.equal(game.route, route);
    assert.equal(game.travel, route.length - stop);
    assert.ok(game.answer(game.challenge.correct));
    assert.equal(game.door, 0);
    game.step(0.78);
    assert.equal(game.door, 0.5);
    game.step(100);
    assert.equal(game.phase, "solved");
    assert.equal(game.travel, -stop);
    assert.equal(game.index, i + 1);
    game.proceed();
  }
  assert.equal(game.route.kind, "archive");
  assert.equal(game.route.district, 0);
  game.arrive();
  assert.equal(game.crossing, undefined);
});

test("generated puzzles and cards have distinct prompts within each archive deck", () => {
  const cards = new Set(trivia.map(entry => entry[1]));
  for (const seed of ["1996", "x", "雪"]) {
    const prompts = new Set();
    let drawn = 0;
    for (let i = 0; i < 2100; i++) {
      const { prompt } = question(seed, i);
      if (cards.has(prompt) && drawn % trivia.length === 0) prompts.clear();
      assert.ok(!prompts.has(prompt), `Repeated at ${i + 1} on seed ${seed}: ${prompt}`);
      prompts.add(prompt);
      if (cards.has(prompt)) drawn++;
    }
  }
});

test("v1 progress keeps gate numbers and defers answered cards on the first expanded circuit", t => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map([["screenjoy.atlas-quest.v1:1996", "10"]]);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } });
  globalThis.document = { visibilityState: "visible" };
  t.after(() => {
    delete globalThis.document;
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else delete globalThis.localStorage;
  });
  const el = element();
  el.resetScene();
  assert.equal(el.gatesCleared, 10);
  assert.equal(el.game.route.district, 1);
  el.act(el.game.challenge.correct);
  el.act("pass");
  const resumed = element();
  resumed.resetScene();
  assert.equal(resumed.gatesCleared, 11);
  assert.deepEqual(resumed.game.challenge, el.game.challenge);
  assert.deepEqual([...data], [["screenjoy.atlas-quest.v2:1996", "11/10"]]);
  // Original seed 1996 drew IDs 48, 30, 28, 8, 138, 127. Card 28 was retired.
  const ids = Array.from({ length: 1000 }, (_, i) => question("1996", i + 10, 10).id)
    .filter(id => id.startsWith("card:"));
  assert.deepEqual(ids.slice(-5).sort(), [8, 30, 48, 127, 138].map(i => "card:archive-" + String(i).padStart(3, "0")));
  assert.equal(new Set(ids).size, 600);
});

test("Cloud Post waits for one correct answer and explicit clearance before every flight", () => {
  for (const [seed, start, destination] of [["1992", 0, 0], ["1996", 80, 9], ["1982", 70, 9], ["1930", 80, 9], ["1964", 90, 10]]) {
    const game = new Expedition(seed, start);
    for (let delivery = 0; delivery < 10; delivery++) {
      const { route, challenge } = game;
      assert.equal(route.kind, "post");
      assert.equal(route.delivery, delivery);
      assert.equal(districts[route.district].name, "Cloud Post");
      assert.deepEqual(challenge, question(seed, start + delivery));
      game.step(7);
      assert.equal(game.phase, "asking");
      assert.equal(game.answer((challenge.correct + 1) % 4), false);
      game.proceed();
      game.step(86400);
      assert.equal(game.phase, "asking");
      assert.equal(game.index, start + delivery);
      assert.equal(game.answer(challenge.correct), true);
      assert.equal(game.answer(challenge.correct), false);
      game.step(86400);
      assert.equal(game.phase, "solved");
      assert.equal(game.crossing, route);
      assert.equal(game.travel, -stop);
      assert.equal(game.challenge, challenge);
      game.proceed();
      game.proceed();
      game.step(2);
      assert.ok(game.travel < 0 && game.travel > -stop);
      assert.equal(game.index, start + delivery + 1);
      game.step(4);
      assert.equal(game.travel, 0);
      assert.equal(game.phase, "walking");
    }
    assert.equal(game.route.district, destination);
  }
});

test("Panel Break holds the solved border until the jump and lands before the next question", () => {
  for (const [seed, start, next] of [["1964", 0, 0], ["1996", 90, 10], ["1982", 80, 7], ["1930", 90, 10], ["1992", 80, 7]]) {
    const game = new Expedition(seed, start);
    for (let panel = 0; panel < 10; panel++) {
      const { route, challenge } = game;
      assert.equal(route.kind, "comic");
      assert.equal(route.panel, panel);
      assert.equal(districts[route.district].name, "Panel Break");
      assert.deepEqual(challenge, question(seed, start + panel));
      game.step(4);
      assert.equal(game.phase, "asking");
      assert.equal(game.answer((challenge.correct + 1) % 4), false);
      game.proceed();
      game.step(86400);
      assert.equal(game.travel, route.length - stop);
      assert.equal(game.index, start + panel);
      assert.ok(game.answer(challenge.correct));
      assert.equal(game.answer(challenge.correct), false);
      game.step(0.27);
      assert.equal(game.door, 0.5);
      game.step(86400);
      assert.equal(game.phase, "solved");
      assert.equal(game.crossing, route);
      assert.equal(game.challenge, challenge);
      assert.equal(game.travel, -stop);
      game.proceed();
      game.proceed();
      game.step(1.4);
      assert.equal(game.index, start + panel + 1);
      assert.ok(game.travel > -stop && game.travel < 0);
      assert.equal(game.crossing, route);
      game.step(3);
      assert.equal(game.travel, 0);
      assert.equal(game.phase, "walking");
    }
    assert.equal(game.route.district, next);
  }
});

test("LCARS holds each powered station until the command, then runs it before the next question", () => {
  assert.equal(new Set(stations.map(s => s.name)).size, 10);
  for (const [seed, start, next] of [
    ["2364", 0, 0], ["1996", 100, 0], ["1930", 100, 7],
    ["1982", 100, 6], ["1992", 100, 8], ["1964", 100, 9],
  ]) {
    const game = new Expedition(seed, start);
    game.step(1 / 60);
    for (let i = 0; i < 10; i++) {
      const { route, challenge } = game;
      assert.equal(game.phase, "asking");
      assert.equal(route.kind, "lcars");
      assert.equal(route.station, i);
      assert.deepEqual(challenge, question(seed, start + i));
      assert.equal(game.answer((challenge.correct + 1) % 4), false);
      game.step(86400);
      assert.equal(game.index, start + i);
      assert.ok(game.answer(challenge.correct));
      assert.equal(game.answer(challenge.correct), false);
      game.step(86400);
      assert.equal(game.phase, "solved");
      assert.equal(game.challenge, challenge);
      assert.equal(game.travel, -stop);
      game.proceed();
      game.step(1);
      assert.equal(game.crossing, route);
      assert.ok(game.travel > -stop && game.travel < 0);
      assert.equal(game.phase, "walking");
      game.step(1.6);
    }
    assert.equal(game.crossing.station, 9);
    assert.ok(game.travel < 0, "hold the discovery longer than the ordinary crossings");
    game.step(3);
    assert.equal(game.travel, 0);
    assert.equal(game.route.district, next);
    game.step(120);
    assert.equal(game.phase, "asking");
    assert.equal(game.crossing, undefined);
  }
});
