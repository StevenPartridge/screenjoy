import assert from "node:assert/strict";
import test from "node:test";
import { AtlasQuestElement } from "../packages/atlas-quest/dist/atlas-quest.js";
import { Feedback } from "../packages/atlas-quest/dist/feedback.js";
import { Panel } from "../packages/atlas-quest/dist/panel.js";
import { question } from "../packages/atlas-quest/dist/questions.js";

const key = "screenjoy.atlas-quest.feedback.v1";
function storage(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: name => data.get(name) ?? null,
    setItem: (name, value) => data.set(name, value),
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  return data;
}

class Control extends EventTarget {
  attributes = new Map();
  getAttribute(key) { return this.attributes.get(key); }
  setAttribute(key, value) { this.attributes.set(key, value); }
  removeAttribute(key) { this.attributes.delete(key); }
  append(...nodes) { this.lastChild = nodes.at(-1); }
  focus() {}
  click() { if (!this.disabled) this.dispatchEvent(new Event("click")); }
}

function element(seed = "1996") {
  const el = Object.create(AtlasQuestElement.prototype);
  const attrs = new Map([["seed", seed]]);
  el.getAttribute = key => attrs.get(key) ?? null;
  el.setAttribute = (key, value) => {
    attrs.set(key, value);
    el.attributeDidChange(key);
  };
  el.hasAttribute = key => attrs.has(key);
  el.toggleAttribute = (key, on) => {
    if (on) attrs.set(key, "");
    else attrs.delete(key);
    el.attributeDidChange(key);
  };
  el.isConnected = true;
  el.preference = { matches: true };
  el.focus = el.requestDraw = () => {};
  el.panel = new Panel(new Control(), action => el.act(action));
  el.resetScene();
  return el;
}

test("reduced motion keeps the circuit controls through the last answer and restores archive controls on entry", t => {
  const data = storage(t);
  data.set("screenjoy.atlas-quest.v2:1982", "8");
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  const el = element("1982");
  const { title, pass, hint, note, up, answers } = el.panel;
  assert.match(title.textContent, /Signal 09/);
  hint.click();
  assert.equal(note.hidden, false);
  up.click();
  answers[el.game.challenge.correct].click();
  assert.equal(JSON.parse(data.get(key))[0].index, 8);
  assert.match(pass.textContent, /Ride the pulse/);
  pass.click();
  assert.match(title.textContent, /Signal 10/);
  answers[el.game.challenge.correct].click();
  assert.match(title.textContent, /Circuit closed/);
  assert.match(pass.textContent, /Enter The Celestial Library/);
  pass.click();
  assert.match(title.textContent, /Gate 11/);
  assert.equal(data.get("screenjoy.atlas-quest.v2:1982"), "10");
  assert.deepEqual(element("1982").game.challenge, el.game.challenge);
});

test("tickets retain their question, hint and rating through the punch and restore the next car on reload", t => {
  const data = storage(t);
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  const el = element("1930");
  const { answers, title, hint, pass, note, up } = el.panel;
  assert.match(title.textContent, /Car 01 · Sleeper/);
  const q = el.game.challenge;
  hint.click();
  assert.equal(note.textContent, q.hint);
  answers[(q.correct + 1) % 4].click();
  assert.equal(data.size, 0);
  el.pause();
  answers[q.correct].click();
  assert.equal(el.gatesCleared, 0);
  el.play();
  answers[q.correct].click();
  assert.match(title.textContent, /Sleeper ✦ Ticket punched/);
  assert.equal(el.panel.explain.textContent, q.explanation);
  assert.match(pass.textContent, /Dining Car/);
  up.click();
  const [vote] = JSON.parse(data.get(key));
  assert.equal(vote.seed, "1930");
  assert.equal(vote.index, 0);
  assert.equal(vote.answer, q.answers[q.correct]);
  const resumed = element("1930");
  assert.equal(resumed.game.route.car, 1);
  assert.equal(element("1996").gatesCleared, 0);
  pass.click();
  assert.deepEqual(el.game.challenge, resumed.game.challenge);
  assert.match(title.textContent, /Car 02 · Dining Car/);
  for (let i = 1; i < 10; i++) {
    answers[el.game.challenge.correct].click();
    if (i === 9) assert.match(pass.textContent, /Enter The Celestial Library/);
    pass.click();
  }
  assert.equal(data.get("screenjoy.atlas-quest.v2:1930"), "10");
  assert.match(title.textContent, /Gate 11/);
});

test("rating before and after solving keeps the displayed gate, protects the answer and never advances play", t => {
  const data = storage(t);
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  const first = element();
  const q = first.game.challenge;
  assert.ok(first.panel.exportButton.disabled);
  first.panel.down.click();
  assert.deepEqual([...data.keys()], [key]);
  assert.equal(first.gatesCleared, 0);
  assert.equal(JSON.parse(data.get(key))[0].answer, null);
  const el = element();
  const { up, down, exportButton, answers, pass } = el.panel;
  assert.equal(down.getAttribute("aria-pressed"), "true");
  el.pause();
  assert.ok(up.disabled && down.disabled && exportButton.disabled);
  el.act("up");
  el.play();
  assert.equal(JSON.parse(data.get(key))[0].rating, "down");
  answers[(q.correct + 1) % 4].click();
  assert.equal(JSON.parse(data.get(key))[0].answer, null);
  answers[q.correct].click();
  assert.equal(JSON.parse(data.get(key))[0].answer, q.answers[q.correct]);
  up.click();
  assert.equal(down.getAttribute("aria-pressed"), "false");
  assert.equal(up.getAttribute("aria-pressed"), "true");
  assert.equal(el.game.phase, "solved");
  let output;
  el.panel.download = json => { output = JSON.parse(json); };
  exportButton.click();
  assert.equal(output.length, 1);
  const { ratedAt, ...vote } = output[0];
  assert.ok(Number.isFinite(Date.parse(ratedAt)));
  assert.deepEqual(vote, {
    id: q.id, prompt: q.prompt, answer: q.answers[q.correct], category: q.category,
    family: q.id.startsWith("puzzle:") ? q.category : null,
    seed: el.seed, index: 0, rating: "up",
  });
  up.click();
  assert.ok(exportButton.disabled);
  assert.deepEqual(JSON.parse(data.get(key)), []);
  pass.click();
  assert.equal(el.gatesCleared, 1);
  assert.equal(el.game.phase, "asking");
});

test("a rating follows its question across seeds and answer order, independent of other cards and tabs", t => {
  const data = storage(t);
  const gates = Array.from({ length: 10 }, (_, index) => question("1996", index));
  const card = gates.find(q => q.id.startsWith("card:"));
  const puzzle = gates.find(q => q.id.startsWith("puzzle:"));
  const first = new Feedback(), other = new Feedback();
  first.toggle(card, "1996", gates.indexOf(card), "down", false);
  other.toggle(puzzle, "1996", gates.indexOf(puzzle), "up", false);
  const repeat = { ...card, answers: [...card.answers].reverse(), correct: 3 - card.correct };
  assert.equal(new Feedback().load(repeat.id).rating, "down");
  first.toggle(repeat, "other", 96, "up", true);
  const [a, b] = JSON.parse(data.get(key));
  assert.equal(a.seed, "other");
  assert.equal(a.answer, card.answers[card.correct]);
  assert.equal(a.rating, "up");
  assert.equal(a.family, null);
  assert.equal(b.family, puzzle.category);
  other.toggle(puzzle, "1996", gates.indexOf(puzzle), "up", false);
  assert.deepEqual(JSON.parse(first.json()), [a]);
});

test("malformed ratings are ignored individually, and blocked storage still allows edits and export", t => {
  const data = storage(t);
  const q = question("seed", 0);
  const collection = new Feedback();
  data.set(key, "{");
  assert.equal(collection.load(q.id).count, 0);
  collection.toggle(q, "seed", 0, "up", false);
  const [vote] = JSON.parse(collection.json());
  data.set(key, JSON.stringify([null, vote, { ...vote, rating: "wrong" }, { ...vote, index: -1 }]));
  assert.deepEqual(JSON.parse(collection.json()), [vote]);
  localStorage.setItem = () => { throw Error("quota"); };
  assert.equal(collection.toggle(q, "seed", 0, "down", false).saved, false);
  collection.solved(q);
  assert.equal(JSON.parse(collection.json())[0].answer, q.answers[q.correct]);
  assert.equal(collection.load(q.id).rating, "down");
  Object.defineProperty(globalThis, "localStorage", { get() { throw Error("denied"); } });
  const blocked = new Feedback();
  assert.equal(blocked.toggle(q, "seed", 0, "up", false).saved, false);
  assert.equal(JSON.parse(blocked.json())[0].rating, "up");
  assert.equal(blocked.toggle(q, "seed", 0, "up", false).count, 0);
});

test("First Light leads to Panel 01 and the last caption keeps its own vote until the jump", t => {
  const data = storage(t);
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  data.set("screenjoy.atlas-quest.v2:1996", "89");
  const el = element("1996");
  const { title, answers, pass, explain, down } = el.panel;
  assert.match(title.textContent, /First Light/);
  answers[el.game.challenge.correct].click();
  assert.match(pass.textContent, /Enter Panel Break/);
  pass.click();
  for (let i = 0; i < 10; i++) {
    const q = el.game.challenge;
    assert.ok(title.textContent.startsWith("Panel " + String(i + 1).padStart(2, "0")));
    answers[q.correct].click();
    assert.match(title.textContent, /KRAK!/);
    assert.equal(explain.textContent, q.explanation);
    assert.equal(pass.textContent, i === 9 ? "Enter LCARS  ›" : "Jump the gutter");
    if (i === 9) down.click();
    pass.click();
    assert.deepEqual(el.game.challenge, element("1996").game.challenge);
  }
  assert.match(title.textContent, /Gate 101/);
  assert.equal(el.game.route.kind, "lcars");
  assert.equal(JSON.parse(data.get(key))[0].index, 99);
  assert.equal(data.get("screenjoy.atlas-quest.v2:1996"), "100");
  assert.match(element("1964").panel.title.textContent, /Panel 01/);
});

test("each dispatch retains the outgoing rating and returns to Library controls after First Light", t => {
  const data = storage(t);
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  const el = element("1992");
  const { title, pass, answers, hint, up, note, explain } = el.panel;
  assert.match(title.textContent, /Delivery 01 · Bellflower Cape/);
  for (let i = 0; i < 10; i++) {
    const q = el.game.challenge;
    hint.click();
    assert.equal(note.textContent, q.hint);
    answers[(q.correct + 1) % 4].click();
    assert.equal(el.gatesCleared, i);
    answers[q.correct].click();
    assert.match(title.textContent, /Mail cleared/);
    assert.equal(explain.textContent, q.explanation);
    assert.match(pass.textContent, i < 9 ? /Catch the updraft/ : /Enter The Celestial Library/);
    up.click();
    const vote = JSON.parse(data.get(key)).find(v => v.id === q.id);
    assert.equal(vote.index, i);
    assert.equal(vote.seed, "1992");
    assert.equal(vote.answer, q.answers[q.correct]);
    pass.click();
    assert.deepEqual(element("1992").game.challenge, el.game.challenge);
  }
  assert.match(title.textContent, /Gate 11/);
  assert.equal(data.get("screenjoy.atlas-quest.v2:1992"), "10");
  assert.equal(element("1930").gatesCleared, 0);
});

test("LCARS separates the displayed station from its saved successor and keeps manual travel available", t => {
  const data = storage(t);
  globalThis.document = { visibilityState: "visible", createElement: () => new Control() };
  t.after(() => delete globalThis.document);
  const el = element("2364");
  const { answers, hint, pass, up, explain, note, title, visit } = el.panel;
  assert.match(el.panel.live.textContent, /LCARS. Ship systems/);
  for (let i = 0; i < 10; i++) {
    const q = question("2364", i);
    assert.equal(el.game.route.station, i);
    assert.equal(el.panel.columns, 2);
    hint.click();
    assert.equal(note.textContent, q.hint);
    const miss = answers[(q.correct + 1) % 4];
    miss.click();
    assert.equal(miss.getAttribute("aria-disabled"), "true");
    assert.equal(el.gatesCleared, i);
    answers[q.correct].click();
    assert.match(title.textContent, /Correct/);
    assert.equal(explain.textContent, q.explanation);
    if (i === 0) assert.match(pass.textContent, /Power up/);
    if (i === 9) assert.match(pass.textContent, /Transmit log.*Celestial Library/);
    up.click();
    const vote = JSON.parse(data.get(key)).find(v => v.id === q.id);
    assert.deepEqual([vote.seed, vote.index, vote.answer], ["2364", i, q.answers[q.correct]]);
    assert.deepEqual(element("2364").game.challenge, question("2364", i + 1));
    el.preference.matches = false;
    el.speed = 0;
    pass.click();
    assert.equal(el.game.phase, "walking");
    assert.equal(visit.hidden, false);
    visit.click();
    assert.equal(el.game.phase, "asking");
  }
  assert.match(title.textContent, /Gate 11/);
  assert.equal(data.get("screenjoy.atlas-quest.v2:2364"), "10");
});
