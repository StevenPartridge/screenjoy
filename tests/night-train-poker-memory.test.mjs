import assert from "node:assert/strict";
import test from "node:test";
import { createRandom, seedFrom } from "@screenjoy/runtime";
import { act, deal, reveal } from "../packages/night-train-poker/dist/holdem.js";
import { emptyMemory, remember, tendencies, witnessed } from "../packages/night-train-poker/dist/memory.js";
import { journal } from "../packages/night-train-poker/dist/journal.js";
import { nextHand, readLine, start, step } from "../packages/night-train-poker/dist/journey.js";
import { passengers } from "../packages/night-train-poker/dist/passengers.js";
import { Bookmark, keyFor } from "../packages/night-train-poker/dist/save.js";
import { decide, observe } from "../packages/night-train-poker/dist/strategy.js";

function trained(style, action, hands = 6) {
  const memory = emptyMemory();
  for (let i = 0; i < hands; i++) remember(memory, action, style.recall);
  return memory;
}

const push = { faced: true, lastBet: 0, shoved: true, overbet: true };
const headsUp = (chips = 200) => deal([{ id: -1, stack: 200, stay: 0 },
  { id: 0, stack: chips, stay: 23 }], 0, createRandom(37));

test("all passengers defend aces, count eligible chips only and challenge a repeat shover more often", () => {
  const short = headsUp(20);
  act(short, 200);
  assert.equal(observe(short).eligible, 22);
  assert.equal(observe(short).call, 18);
  act(short, "call");
  while (reveal(short)) { /* runout */ }
  assert.equal(short.players[0].total, 20);

  const opening = start("all-in").hand;
  act(opening, 200);
  const view = observe(opening);
  assert.equal(view.committed, 1);
  assert.equal(view.rivals, 3);
  const rates = [];
  for (const { style } of passengers) {
    const memory = trained(style, push);
    let fresh = 0, learned = 0;
    for (let i = 0; i < 140; i++) {
      const hand = start(String(i)).hand;
      act(hand, 200);
      const v = observe(hand);
      assert.equal(decide({ ...v, hole: [12, 25] }, style, createRandom(i)), "call");
      if (decide(v, style, createRandom(i)) === "call") fresh++;
      if (decide(v, style, createRandom(i), memory) === "call") learned++;
    }
    assert.ok(learned > fresh + 12 && learned < 115);
    rates.push(learned);
  }
  assert.ok(rates[7] > rates[5], "Felix adjusts more readily than Rafael");
});

test("a shove, a call for the whole stack and a forced blind leave different evidence", () => {
  const h = headsUp();
  assert.equal(h.tells, undefined);
  assert.equal(act(h, 3), false);
  assert.equal(h.tells, undefined);
  act(h, "call");
  act(h, 200);
  act(h, "call");
  while (reveal(h)) { /* runout */ }
  assert.equal(witnessed(h).called, true);
  assert.equal(witnessed(h).shoved, undefined);

  const hidden = headsUp();
  act(hidden, 200);
  act(hidden, "fold");
  const publicInfo = witnessed(hidden);
  assert.equal(publicInfo.shoved, true);
  assert.equal(publicInfo.light, undefined);
  hidden.players[0].hole = [12, 25];
  assert.deepEqual(witnessed(hidden), publicInfo);
  const shown = headsUp();
  shown.players[0].hole = [0, 18];
  act(shown, 200);
  act(shown, "call");
  while (reveal(shown)) { /* runout */ }
  assert.equal(witnessed(shown).light, true);
});

test("folds invite steals, calls encourage value bets and an old read softens with new evidence", () => {
  const style = passengers[3].style;
  const folds = trained(style, { faced: true, folded: true }, 18);
  const calls = trained(style, { faced: true, called: true }, 18);
  const hand = headsUp();
  act(hand, "call");
  const v = observe(hand);
  const bets = (hole, memory, position = v) => Array.from({ length: 100 }, (_, i) =>
    decide({ ...position, hole }, style, createRandom(i), memory)).filter(Number.isInteger);
  assert.ok(bets([0, 18], folds).length > bets([0, 18], calls).length);
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  // In a limped pot both sizes can round up to the minimum. Compare
  // value bets on the flop in a raised pot, with top set.
  const raised = headsUp();
  act(raised, 10);
  act(raised, "call");
  reveal(raised);
  const flop = observe(raised);
  assert.ok(mean(bets([12, 25], calls, flop)) > mean(bets([12, 25], folds, flop)));
  const memory = trained(style, push);
  assert.ok(tendencies(memory).reckless > .8);
  for (let i = 0; i < 30; i++) remember(memory, {}, style.recall);
  assert.equal(tendencies(memory).reckless, 0);
  assert.ok(tendencies(memory).quiet > .4);
  assert.equal(memory.shoves, 6);
});

test("only witnesses learn, even after folding, and their memories wait while they are away", () => {
  const seed = "table", g = start(seed);
  const id = g.hand.players[1].id;
  g.hand.players[1].stay = 1;
  const observer = g.queue[0];
  assert.ok(step(g, seed, 200));
  while (!g.hand.awards.length) assert.ok(step(g, seed));
  assert.equal(g.memories[id].shoves, 1);
  assert.deepEqual(g.memories[observer], emptyMemory());
  const saved = structuredClone(g.memories[id]);
  assert.equal(step(g, seed), false);
  for (let i = 0; i < 300; i++) {
    assert.ok(nextHand(g, seed));
    assert.deepEqual(g.memories[id], saved);
    if (g.hand.players.some(p => p.id === id)) break;
    while (!g.hand.awards.length) assert.ok(step(g, seed, g.hand.actor === 0 ? "call" : undefined));
  }
  assert.equal(g.regulars[id].visits, 2);
  assert.match(journal(g, "person-" + id), /1 hand watched · 1 shove/);
});

test("the same v1 bookmark carries old public reads and a live hand through reloads exactly once", t => {
  const seed = "legacy", game = start(seed);
  const witness = game.hand.players[1].id;
  const absent = game.queue[0];
  assert.ok(readLine(game, witness, 0));
  step(game, seed, 200);
  while (!game.hand.awards.length) step(game, seed);
  nextHand(game, seed);
  while (game.hand.actor !== 0 && !game.hand.awards.length) step(game, seed);
  assert.ok(step(game, seed, "call"));
  delete game.memories;
  delete game.hand.tells;
  delete game.hand.aggressor;
  const payload = JSON.stringify(game), raw = seedFrom(payload) + "/" + payload;
  const values = new Map([[keyFor(seed), raw]]);
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
  } });
  t.after(() => original ? Object.defineProperty(globalThis, "localStorage", original) : delete globalThis.localStorage);
  const first = new Bookmark(seed);
  assert.equal(first.warning, "");
  assert.equal(values.get(keyFor(seed)), raw);
  assert.equal(first.game.memories[witness].shoves, 1);
  assert.equal(first.game.memories[absent].hands, 0);
  const restored = structuredClone(first.game);
  delete restored.memories;
  delete restored.hand.tells;
  assert.deepEqual(restored, game);
  first.save();
  assert.deepEqual(new Bookmark(seed).game, first.game);
});
