import assert from "node:assert/strict";
import test from "node:test";
import { start } from "../packages/night-train-poker/dist/journey.js";
import { coins, thresholds } from "../packages/night-train-poker/dist/tavern/art.js";
import { journal } from "../packages/night-train-poker/dist/tavern/journal.js";
import { showerPlan } from "../packages/night-train-poker/dist/tavern/payout.js";
import { raisePanel, table } from "../packages/night-train-poker/dist/tavern/table.js";
import { holdDuration, WeightedConfirm } from "../packages/night-train-poker/dist/tavern/weighted-confirm.js";

test("Tavern prices calls at the amount still owed, including short all-ins and free checks", () => {
  const game = start("1944");
  const h = game.hand;
  h.target = 22;
  h.players[0].bet = 2;
  assert.match(table(game, ""), /data-cost="20"[^>]*>Call 20 GP/);
  h.players[0].stack = 9;
  assert.match(table(game, ""), /data-cost="9"[^>]*>All in 9 GP/);
  h.target = 2;
  assert.match(table(game, ""), /data-cost="0"[^>]*>Check/);
  for (const page of [raisePanel(h), journal(game, "purse"), journal(game, "help")]) {
    assert.match(page, /role="switch" aria-checked="false"/);
  }
  assert.deepEqual([0, 2, 20, 200, 2000, 200000].map(holdDuration), [0, 108, 375, 722, 1080, 1400]);
});

test("a weighted wager needs one uninterrupted hold, independent of the poker clock", t => {
  const previous = globalThis.window;
  t.after(() => { globalThis.window = previous; });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  const button = {
    dataset: { cost: "200" }, isConnected: true, closest: () => null,
    insertAdjacentHTML() {},
    querySelector: () => ({ remove() {}, animate: () => ({ cancel() {} }) }),
    getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 40 }),
  };
  const room = Object.assign(new EventTarget(), {
    querySelector: () => null, querySelectorAll: () => [button], setPointerCapture() {},
  });
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const setting = new WeightedConfirm();
  setting.update(room);
  assert.equal(button.dataset.hold, undefined);
  setting.toggle(room, storage);
  const saved = new WeightedConfirm();
  saved.load(storage);
  saved.update(room);
  assert.equal(button.dataset.hold, "722");
  let accepted = 0;
  const press = () => saved.pointer({
    button: 0, isPrimary: true, pointerId: 1, target: { closest: () => button }, preventDefault() {},
  }, room, () => accepted++);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture", "pointermove", "blur"]) {
    press();
    t.mock.timers.tick(700);
    const target = type === "blur" ? window : room;
    target.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: 120, clientY: 10 }));
    t.mock.timers.tick(500);
    assert.equal(accepted, 0, type);
  }
  press();
  saved.price(button, 2000);
  t.mock.timers.tick(1500);
  assert.equal(accepted, 0, "changing the wager cancels the old confirmation");
  press();
  t.mock.timers.tick(1079);
  assert.equal(accepted, 0);
  t.mock.timers.tick(1);
  t.mock.timers.tick(5000);
  assert.equal(accepted, 1);
  saved.price(button, 0);
  assert.equal(button.dataset.hold, undefined);
});

test("gold stacks grow between guide entries and stay bounded beyond the largest pile", () => {
  assert.equal(coins(0), "");
  const art = amount => coins(amount).match(/<svg.*<\/svg>/)[0];
  const values = [...thresholds, 3, 4, 7, 15, 75, 150, 300, 700, 1500, 3200];
  assert.equal(new Set(values.map(art)).size, values.length);
  assert.equal(art(5000), art(Number.MAX_SAFE_INTEGER));
  const game = start("1944");
  game.hand.players[0].stack = 2100;
  assert.match(journal(game, "purse"), /class="current"><span class="coins" data-tier="2000"/);
});

test("a payout shower grows with the pot, with a bounded number of moving coins", () => {
  const { hand } = start("1944");
  const shower = chips => showerPlan({ ...hand, awards: [{ chips, winners: [0] }] });
  const small = shower(4), medium = shower(40), large = shower(400), huge = shower(4000);
  assert.deepEqual(small.flights, [4, 0, 0, 0]);
  for (const [a, b] of [[small, medium], [medium, large], [large, huge]]) {
    assert.ok(a.flights[0] < b.flights[0]);
    assert.ok(a.intensity < b.intensity);
  }
  assert.equal(huge.flights[0], 30);
  assert.deepEqual(shower(1000000).flights, huge.flights);
});

test("split and side pots send one stream per winning seat, including odd chips and tiny shares", () => {
  const { hand } = start("1944");
  hand.awards = [{ chips: 21, winners: [2, 0] }, { chips: 50, winners: [2, 1] }];
  const before = structuredClone(hand);
  const { total, shares, flights } = showerPlan(hand);
  assert.equal(total, 71);
  assert.deepEqual(shares, [10, 25, 36, 0]);
  assert.ok(flights[2] > flights[1] && flights[1] > flights[0] && flights[0] > 0);
  assert.equal(flights[3], 0);
  assert.deepEqual(hand, before);
  hand.awards = [{ chips: 4, winners: [0] }, { chips: 5000, winners: [1] }];
  assert.deepEqual(showerPlan(hand).flights, [1, 30, 0, 0]);
});
