import assert from 'node:assert/strict';
import test from 'node:test';
import { createStorage, resolveCanvasSize, seedFrom } from '@screenjoy/runtime';
import { question } from '@screenjoy/atlas-quest/questions';
import { bookmarkKey, legacyBookmarkKey, parseBookmark, parseRatings, FEEDBACK_KEY } from '@screenjoy/atlas-quest/saves';
import { recordKey, parseRecord } from '@screenjoy/downhill-ski/saves';
import {
  parseProgress, PROGRESS_STORAGE_KEY, parseTotals, SCORE_STORAGE_KEY,
  BEST_ROUNDS_KEY, parseRound, roundFinished, settingsFromAddress,
} from '@screenjoy/pocket-golf/saves';
import {
  advance, keyFor, options, parseBookmark as parsePoker, resume, tavernKey, unlocked,
} from '@screenjoy/night-train-poker/engine';

test('one callback bridges preloaded game saves and deletes without touching browser storage', () => {
  const key = bookmarkKey('1996');
  const writes = [];
  const saves = createStorage({ [key]: '5' }, (key, value) => {
    if (value === 'bad') throw Error('refused');
    writes.push([key, value]);
  });
  assert.equal(saves.getItem(key), '5');
  assert.equal(createStorage().getItem(key), null);
  saves.setItem(key, '6/5');
  assert.throws(() => saves.setItem(key, 'bad'), /refused/);
  assert.equal(saves.getItem(key), '6/5');
  saves.removeItem(key);
  assert.equal(saves.getItem(key), null);
  assert.deepEqual(writes, [[key, '6/5'], [key, null]]);
});

test('async saves serialize writes, collapse pending scores and expose persistence failures', async () => {
  const first = Promise.withResolvers();
  const writes = [];
  const saves = createStorage({}, async (key, value) => {
    writes.push([key, value]);
    if (value === '1') await first.promise;
    if (value === '3') throw Error('offline');
  });
  saves.setItem('score', '1');
  saves.setItem('score', '2');
  saves.setItem('score', '3');
  assert.equal(saves.getItem('score'), '3');
  assert.deepEqual(writes, [['score', '1']]);
  first.resolve();
  await assert.rejects(saves.flush(), /offline/);
  assert.deepEqual(writes, [['score', '1'], ['score', '3']]);
  await assert.rejects(saves.flush(), /offline/);
  saves.setItem('score', '4');
  await saves.flush();
  assert.deepEqual(writes.at(-1), ['score', '4']);
});

test('a failed async save cannot delete a legacy bookmark before a successful retry', async () => {
  const old = legacyBookmarkKey('1996');
  const key = bookmarkKey('1996');
  const db = new Map([[old, '5']]);
  let offline = true;
  const saves = createStorage(Object.fromEntries(db), async (k, value) => {
    if (value === null) db.delete(k);
    else if (offline) throw Error('offline');
    else db.set(k, value);
  });
  saves.setItem(key, '6/5');
  saves.removeItem(old);
  await assert.rejects(saves.flush(), /offline/);
  assert.equal(db.get(old), '5');
  offline = false;
  await saves.flush();
  assert.deepEqual([...db], [[key, '6/5']]);
});

test('cover uses the full logical box and caps physical pixels, including portrait and small boxes', () => {
  for (const [width, height] of [[1379, 821], [320, 710], [61, 39], [2740, 512]]) {
    for (const devicePixelRatio of [1, 1.5, 2, 3]) {
      const size = resolveCanvasSize({ width, height, devicePixelRatio, fit: 'cover',
        pixelBudget: 990001, resolutionScale: .5, maxWidth: 320, maxHeight: 200 });
      assert.deepEqual([size.layoutWidth, size.layoutHeight], [width, height]);
      assert.ok(size.renderWidth * size.renderHeight <= 990001);
      assert.ok(Math.abs(size.renderWidth / size.renderHeight - width / height) < .025);
      assert.ok(size.renderWidth >= Math.min(width, Math.floor(Math.sqrt(990001 * width / height))) - 2);
    }
  }
});

test('save validators and the seeded Quest helper work in a DOM-free server', () => {
  assert.equal(bookmarkKey('1996'), 'screenjoy.atlas-quest.v2:1996');
  assert.equal(legacyBookmarkKey('1996'), 'screenjoy.atlas-quest.v1:1996');
  assert.deepEqual(parseBookmark('19/7'), { index: 19, legacy: 7 });
  assert.deepEqual(parseBookmark('19'), { index: 19, legacy: 0 });
  for (const bad of ['2/3', '1/0/3', '0', 'Infinity', '-1', '1000000000']) assert.equal(parseBookmark(bad), null);
  assert.equal(FEEDBACK_KEY, 'screenjoy.atlas-quest.feedback.v1');
  const q = question('1996', 0);
  const vote = { id: q.id, prompt: q.prompt, category: q.category, answer: q.answers[q.correct],
    seed: '1996', family: null, index: 0, rating: 'up', ratedAt: '2026-01-01T00:00:00.000Z' };
  assert.deepEqual(parseRatings(JSON.stringify([vote])), [vote]);
  assert.equal(parseRatings(JSON.stringify([vote, {}])), null);
  assert.equal(recordKey('tree-slalom'), 'screenjoy:powder-run:tree-slalom');
  assert.equal(parseRecord('732'), 732);
  for (const bad of [null, 'NaN', '-1', '3.2', '9007199254740992']) assert.equal(parseRecord(bad), null);
  assert.deepEqual([PROGRESS_STORAGE_KEY, SCORE_STORAGE_KEY, BEST_ROUNDS_KEY],
    ['progress', 'score', 'bests'].map(key => 'screenjoy:pocket-golf:' + key + ':v1'));
  for (const version of ['g1', 'g2', 'g3', 'g4']) {
    const address = version + ':greenskeeper:5:mixed:mixed';
    assert.equal(parseProgress(JSON.stringify({ version: 1, address, strokes: 0 })).hole.id, address);
    const round = parseRound({ start: address, length: 9, scores: Array(9).fill(3) });
    assert.ok(roundFinished(round));
    assert.equal(settingsFromAddress(round.start).seed, 'greenskeeper');
  }
  assert.equal(parseProgress('{"version":1}'), null);
  assert.equal(parseTotals('{"version":1,"score":-2,"holes":4}').score, -2);
  assert.equal(parseTotals('{"version":1,"score":-2,"holes":0}'), null);
});

test('the v1 table accepts only a legal action, preserves Train identities and resumes mid-turn', () => {
  assert.equal(keyFor(), 'screenjoy.night-train-poker.v1:1944');
  assert.equal(tavernKey(), 'screenjoy.crooked-crown.v1:play:1944');
  assert.equal(tavernKey('71', true), 'screenjoy.crooked-crown.v1:tour:71');
  const first = resume(null);
  assert.equal(first.hand.players[1].id, 4);
  assert.equal(options(first.hand).call, 2);
  assert.notDeepEqual(first.hand, resume(null, '71').hand);
  assert.throws(() => resume('corrupt'), /Invalid poker/);
  for (const invalid of [null, undefined, first, 'deal', 'auto', 'skip', '1', 1, 201, 3.1,
    { passenger: 4, line: 1 }, { passenger: 4, line: 4 }, { passenger: 4, line: 0, hand: first.hand },
    { passenger: -1, line: 0 }, { passenger: '4', line: 0 }, { passenger: 999, line: 0 }]) {
    assert.equal(advance(null, invalid), null);
  }
  const chat = advance(advance(null, { passenger: 4, line: 0 }), { passenger: 4, line: 1 });
  assert.deepEqual(resume(chat).hand, first.hand);
  assert.equal(advance(chat, { passenger: 4, line: 0 }), null);
  const called = advance(chat, 'call');
  assert.equal(advance(called, 'call'), null);
  assert.equal(resume(called).hand.actor, 1);
  const flop = advance(advance(called, 'auto'), 'skip');
  assert.equal(resume(flop).hand.board.length, 3);
  assert.equal(advance(flop, 'skip'), null);
  const won = advance(advance(flop, 'fold'), 'skip');
  assert.equal(resume(won).stats.net, -2);
  assert.match(resume(won).recent[0].lines.join('\n'), /Kit · /);
  const next = advance(won, 'deal');
  assert.deepEqual(resume(next).regulars[4].read, [0, 1]);
  assert.deepEqual(parsePoker(seedFrom(next) + '/' + next), resume(next));
  assert.equal(parsePoker('0/' + next), undefined);
});

test('a busted guest with a locked chapter can return sooner and pays their own buy-in', () => {
  // Two guests bust on the first deal. Play one hand without them.
  const raw = [{ passenger: 1, line: 0 }, 200, 'skip', 'deal', 'skip', 'fold']
    .reduce((previous, turn) => advance(previous, turn, '101'), null);
  const game = resume(raw);
  assert.deepEqual(game.queue.slice(-2), [3, 1]);
  // Model a later opening with all but one story unlocked, though most are unread.
  game.arrival = game.number + 1;
  for (const guest of game.regulars) {
    guest.hands = 52;
    guest.visits = 2;
  }
  game.regulars[8].visits++;
  game.regulars[1].hands = 51;
  const saved = JSON.stringify(game);
  const next = advance(saved, 'deal', '101');
  assert.equal(advance(saved, 'deal', '101'), next);
  const returned = resume(next);
  const guest = returned.hand.players.at(-1);
  assert.equal(guest.id, 1);
  assert.equal(guest.stack + guest.total, 200);
  assert.equal(returned.hand.players[0].stack + returned.hand.players[0].total, 599);
  assert.deepEqual(returned.stats, game.stats);
  assert.deepEqual(returned.queue, game.queue.slice(0, -1));
  assert.deepEqual(returned.memories, game.memories);
  assert.deepEqual(returned.regulars[1], { ...game.regulars[1], visits: 3 });
  assert.equal(unlocked(game, 1), 4);
  assert.equal(unlocked(returned, 1), 5);
});

test('pre-memory v1 saves recover witnesses and retain the last 30 results through 200 hands', () => {
  let raw = advance(null, { passenger: 4, line: 0 });
  const { queue } = resume(raw);
  raw = advance(advance(advance(raw, 200), 'skip'), 'deal');
  const legacy = JSON.stringify(resume(raw), (key, value) =>
    ['memories', 'aggressor', 'tells'].includes(key) ? undefined : value);
  const restored = resume(legacy);
  assert.equal(restored.memories[4].shoves, 1);
  assert.equal(restored.memories[queue.at(-1)].hands, 0);
  assert.deepEqual(restored.recent, resume(raw).recent);
  assert.equal(resume(legacy.replaceAll('Kit · ', 'Grub · ')).memories[4].shoves, 1);
  raw = advance(legacy, { passenger: 4, line: 1 });
  assert.deepEqual(resume(raw).memories, restored.memories);
  let game = resume(raw);
  const sizes = new Set();
  for (let i = 0; i < 3000 && game.stats.hands < 200; i++) {
    sizes.add(game.hand.players.length);
    const turn = game.hand.awards.length ? 'deal' : game.hand.actor ? 'skip' : 'call';
    const next = advance(raw, turn);
    assert.ok(next);
    if (i < 10) assert.equal(next, advance(raw, turn));
    raw = next;
    game = resume(raw);
  }
  assert.equal(game.stats.hands, 200);
  assert.equal(game.regulars.reduce((total, r) => total + r.net, game.stats.net), 0);
  assert.deepEqual(game.regulars[4].read, [0, 1]);
  assert.deepEqual(sizes, new Set([2, 3, 4]));
  assert.equal(game.recent.length, 30);
  assert.equal(game.recent.at(-1).number, 171);
});
