import assert from "node:assert/strict";
import test from "node:test";
import { createRandom } from "@screenjoy/runtime";
import { bestFive, category, code, deck, handName, score, shuffle } from "../packages/night-train-poker/dist/cards.js";
import { act, deal, options, pot, reveal, showdown } from "../packages/night-train-poker/dist/holdem.js";
import { leaving, logLines, nextHand, readLine, start, step, unlocked, winningHand } from "../packages/night-train-poker/dist/journey.js";
import { milestones, passengers } from "../packages/night-train-poker/dist/passengers.js";
import { Bookmark, keyFor } from "../packages/night-train-poker/dist/save.js";
import { decide, observe } from "../packages/night-train-poker/dist/strategy.js";
import { table } from "../packages/night-train-poker/dist/table.js";
import { journal } from "../packages/night-train-poker/dist/journal.js";

const cards = text => text.split(" ").map(name => {
  const value = deck.find(c => code(c) === name);
  assert.notEqual(value, undefined, name);
  return value;
});
const setup = (...stacks) => deal(stacks.map((stack, id) => ({ stack, id: id - 1, stay: 22 })), 0, createRandom(123));
const balance = h => h.players.reduce((sum, p) => sum + p.stack, 0) + (h.awards.length ? 0 : pot(h));

test("rank order, kickers, wheels, double trips, three pairs and a board that plays", () => {
  const hands = [
    "A♣ 9♥ 6♣ 4♥ 2♠", "3♣ 3♥ 6♣ 4♥ 2♠", "3♣ 3♥ 6♣ 6♥ 2♠",
    "3♣ 3♥ 3♦ 4♥ 2♠", "A♣ 5♥ 4♣ 3♥ 2♠", "A♣ 9♣ 6♣ 4♣ 2♣",
    "A♣ A♥ A♠ K♣ K♥ K♦ 2♠", "4♣ 4♦ 4♥ 4♠ J♦", "6♣ 5♣ 4♣ 3♣ 2♣",
  ].map(cards);
  assert.deepEqual(hands.map(c => category(score(c))), hands.map((_, i) => i));
  assert.equal(handName(score(hands[6])), "Aces full of Kings");
  assert.ok(score(cards("2♦ 3♠ 4♥ 5♥ 6♥")) > score(hands[4]));
  assert.ok(score(cards("K♣ K♥ J♠ J♦ 9♣ 9♥ A♠")) > score(cards("K♦ K♠ J♥ J♣ Q♠")));
  const royal = cards("10♦ J♦ Q♦ K♦ A♦");
  assert.deepEqual(bestFive([0, 1, ...royal]), royal);
  assert.equal(handName(score(royal)), "Royal flush");
});

test("seven-card evaluator agrees with all 21 five-card subsets", () => {
  const random = createRandom(11);
  for (let n = 0; n < 2000; n++) {
    const draw = shuffle([...deck], random).slice(0, 7);
    let best = 0;
    for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) {
      best = Math.max(best, score(draw.filter((_, i) => i !== a && i !== b)));
    }
    assert.equal(score(draw), best);
    assert.equal(score(bestFive(draw)), best);
  }
});

test("heads-up button posts small, acts first pre-flop and last post-flop", () => {
  const h = setup(200, 200);
  assert.deepEqual(h.players.map(p => p.bet), [1, 2]);
  assert.equal(h.actor, 0);
  assert.deepEqual(options(h), { call: 1, min: 4, max: 200, canRaise: true });
  for (const move of [NaN, 3, 4.5, 202]) assert.equal(act(h, move), false);
  assert.ok(act(h, "call"));
  assert.equal(h.actor, 1);
  assert.equal(options(h).call, 0);
  assert.equal(reveal(h), false);
  assert.ok(act(h, "call"));
  assert.ok(reveal(h));
  assert.equal(h.board.length, 3);
  assert.equal(h.actor, 1);
  assert.ok(act(h, 10));
  assert.equal(options(h).min, 20);
  assert.ok(act(h, "fold"));
  assert.equal(showdown(h), false);
  assert.equal(pot(h), 4);
  assert.equal(balance(h), 400);
});

test("a short all-in leaves raising closed unless cumulative increases reach a full raise", () => {
  for (const [stack, reopen] of [[15, false], [18, true]]) {
    const h = setup(200, 12, stack, 200);
    assert.ok(act(h, 10));
    assert.ok(act(h, "call"));
    assert.ok(act(h, 12));
    assert.ok(act(h, stack));
    assert.equal(options(h).canRaise, reopen);
    assert.equal(options(h).min, stack + 8);
    assert.equal(act(h, stack + 8), reopen);
  }
});

test("a lone stack cannot bet into a dry side pot, and uncalled excess returns before the flop", () => {
  const h = setup(30, 11);
  assert.ok(act(h, 30));
  assert.equal(options(h).canRaise, false);
  assert.ok(act(h, "call"));
  assert.equal(h.players[0].stack, 19);
  assert.equal(pot(h), 22);
  for (let i = 0; i < 3; i++) {
    assert.equal(h.actor, -1);
    assert.ok(reveal(h));
    assert.ok(h.players.every(p => p.bet === 0));
  }
  assert.equal(balance(h), 41);
  assert.equal(reveal(h), false);
  const short = setup(200, 1);
  assert.equal(short.actor, -1);
  assert.equal(pot(short), 2);
});

test("each all-in cap awards only matched chips to eligible players", () => {
  const h = setup(10, 20, 50, 50);
  h.players.forEach((p, i) => { p.hole = cards(["A♥ A♠", "K♥ K♣", "Q♠ Q♣", "J♦ J♥"][i]); });
  h.runout = cards("2♥ 4♠ 7♥ 8♣ 10♦");
  for (const m of [50, "call", "call", "call"]) assert.ok(act(h, m));
  while (reveal(h)) { /* all in */ }
  assert.deepEqual(h.awards, [
    { chips: 40, winners: [0] }, { chips: 30, winners: [1] }, { chips: 60, winners: [2] },
  ]);
  assert.deepEqual(h.players.map(p => p.stack), [40, 30, 60, 0]);
  assert.match(logLines(h).join(" "), /Side pot 2/);
});

test("showdown explains the deciding kicker even when the board supplies both pairs", () => {
  const h = setup(10, 10);
  h.runout = cards("5♠ 10♥ 5♥ 9♥ 10♦");
  h.players[0].hole = cards("7♠ 6♥");
  h.players[1].hole = cards("4♦ Q♦");
  act(h, 10);
  act(h, "call");
  while (reveal(h)) { /* all in */ }
  assert.equal(winningHand(h), "Tens and Fives · Q kicker");
  assert.ok(logLines(h).some(line => line.startsWith("Best five") && line.includes("Q♦")));
});

test("a folded blind stays in a split pot, with the odd chip left of the dealer", () => {
  const h = setup(10, 10, 10);
  h.runout = cards("10♦ J♦ Q♦ K♦ A♦");
  assert.ok(act(h, 10));
  assert.ok(act(h, "fold"));
  assert.ok(act(h, "call"));
  while (reveal(h)) { /* all in */ }
  assert.deepEqual(h.players.map(p => p.stack), [10, 9, 11]);
});

test("opponents use public information and their own cards, with distinctive policies", () => {
  const h = setup(200, 200);
  act(h, "call");
  const observed = observe(h);
  [h.players[0].hole[0], h.runout[2]] = [h.runout[2], h.players[0].hole[0]];
  assert.deepEqual(observe(h), observed);
  const decisions = passengers.map(p => Array.from({ length: 40 }, (_, i) =>
    decide(observed, p.style, createRandom(i))).join());
  assert.equal(new Set(decisions).size, passengers.length);
});

test("turns wait forever and conversation choices cannot affect the hand", () => {
  const seed = "1944", game = start(seed), twin = start(seed);
  for (let i = 0; i < 100; i++) assert.equal(step(game, seed), false);
  assert.deepEqual(game, twin);
  const id = game.hand.players[1].id;
  assert.equal(unlocked(game, id), 1);
  assert.equal(readLine(game, id, 1), false);
  assert.equal(readLine(game, id, 4), false);
  assert.equal(readLine(game, id, 0), true);
  assert.equal(readLine(game, id, 0), false);
  assert.equal(readLine(game, id, 1), true);
  assert.match(journal(game, "people"), /2 \/ 180/);
  assert.match(table(game, ""), /Your turn/);
  do {
    const move = game.hand.actor === 0 ? "call" : undefined;
    assert.ok(step(game, seed, move));
    assert.ok(step(twin, seed, move));
    assert.deepEqual(game.hand, twin.hand);
  } while (!game.hand.awards.length);
  const before = structuredClone(game);
  assert.equal(step(game, seed), false);
  assert.deepEqual(game, before);
  assert.equal(game.stats.hands, 1);
});

test("a story seat leaves the next opening to the guest who waited longest", () => {
  const seed = "1944", game = start(seed);
  // An established table with one guest still waiting to unlock a chapter.
  for (const guest of game.regulars) {
    guest.visits = 2;
    guest.hands = 52;
  }
  const [first, second, third, behind] = game.queue;
  game.regulars[behind].hands = 28;
  const arrivals = [];
  for (let i = 0; i < 4; i++) {
    while (!game.hand.awards.length) step(game, seed, game.hand.actor === 0 ? "call" : undefined);
    for (const player of game.hand.players.slice(1)) player.stay = 1;
    nextHand(game, seed);
    arrivals.push(game.hand.players[1].id);
  }
  // The 20th visit can move up, even though guests ahead have unread replies.
  assert.deepEqual(arrivals, [first, behind, second, third]);
});

test("months of hands conserve chips, rotate 1–3 guests only between deals and unlock every reply", () => {
  const seed = "1944", game = start(seed), sizes = new Set();
  const rng = createRandom(29);
  for (let n = 1; n <= 520; n++) {
    const h = game.hand;
    const seats = h.players.map(p => p.id);
    const chips = balance(h);
    sizes.add(seats.length - 1);
    assert.equal(new Set([...seats, ...game.queue]).size, passengers.length + 1);
    let moves = 0;
    while (!h.awards.length) {
      assert.equal(nextHand(game, seed), false);
      let move;
      if (h.actor === 0) {
        const { min, max, call, canRaise } = options(h);
        move = canRaise && rng() < .25 ? (rng() < .4 ? max : min) : call && rng() < .2 ? "fold" : "call";
      }
      assert.ok(step(game, seed, move));
      assert.deepEqual(h.players.map(p => p.id), seats);
      assert.ok(h.players.every(p => p.bet >= 0 && p.stack >= 0));
      assert.equal(balance(h), chips);
      assert.ok(++moves < 100);
    }
    assert.equal(game.stats.hands, n);
    assert.equal(game.stats.net, h.players[0].stack - (game.stats.rebuys + 1) * 200);
    assert.equal(game.regulars.reduce((sum, r) => sum + r.net, game.stats.net), 0);
    assert.equal(game.recent.length, Math.min(30, n));
    assert.ok(nextHand(game, seed));
    for (const p of h.players.slice(1)) {
      const seat = game.hand.players.find(s => s.id === p.id);
      if (leaving(p)) assert.equal(seat, undefined);
      else assert.deepEqual([seat.stay, seat.stack + seat.total], [p.stay - 1, p.stack]);
    }
    for (const p of game.hand.players.filter(p => !seats.includes(p.id))) assert.ok(p.stay >= 20 && p.stay <= 30);
  }
  assert.deepEqual(sizes, new Set([1, 2, 3]));
  assert.ok(game.stats.rebuys > 0);
  for (const [id, person] of passengers.entries()) {
    assert.ok(game.regulars[id].visits > 1);
    assert.equal(unlocked(game, id), milestones.length);
    assert.equal(person.chapters.length, milestones.length);
    for (let i = 0; i < milestones.length * 4; i++) {
      assert.ok(readLine(game, id, i));
      const chapter = Math.floor(i / 4);
      assert.ok(journal(game, "topic-" + id + "-" + chapter + "-" + i)
        .includes(person.chapters[chapter][2 + Math.floor(i % 4 / 2)][1 + 2 * (i % 2)]));
    }
    assert.ok(journal(game, "person-" + id).includes(person.keepsake));
  }
  assert.match(journal(game, "people"), /180 \/ 180/);
});

test("save mid-action, reload, resume, ignore stale writes, isolate seeds and handle storage failure", t => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  t.after(() => original ? Object.defineProperty(globalThis, "localStorage", original) : delete globalThis.localStorage);
  const seed = "99";
  const first = new Bookmark(seed);
  const stale = new Bookmark(seed);
  readLine(first.game, first.game.hand.players[1].id, 2);
  while (!first.game.hand.awards.length) {
    assert.ok(step(first.game, seed, first.game.hand.actor === 0 ? "call" : undefined));
    first.save();
    assert.deepEqual(new Bookmark(seed).game, first.game);
  }
  stale.save();
  assert.deepEqual(stale.game, first.game);
  assert.equal(new Bookmark("100").game.stats.hands, 0);
  values.set(keyFor(seed), "damaged");
  const broken = new Bookmark(seed);
  assert.match(broken.warning, /Unreadable/);
  broken.save();
  assert.equal(values.get(keyFor(seed)), "damaged");
  storage.setItem = () => { throw Error(); };
  const full = new Bookmark("another");
  full.save();
  assert.match(full.warning, /Couldn’t save/);
  storage.getItem = () => { throw Error(); };
  assert.match(new Bookmark(seed).warning, /Storage unavailable/);
});
