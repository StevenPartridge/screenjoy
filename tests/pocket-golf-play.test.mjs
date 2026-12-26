import assert from 'node:assert/strict';
import test from 'node:test';
import { GolfScores, SCORE_STORAGE_KEY, parseTotals, holeResult } from '../packages/pocket-golf/dist/scores.js';
import { PocketGolfElement, generateHole } from '../packages/pocket-golf/dist/pocket-golf.js';
import { aimAt, simulateShot } from '../packages/pocket-golf/dist/course.js';
import { GolfProgress, parseProgress } from '../packages/pocket-golf/dist/progress.js';
import { BestRounds, BEST_ROUNDS_KEY } from '../packages/pocket-golf/dist/round.js';

function storage() {
  const values = new Map([[SCORE_STORAGE_KEY, JSON.stringify({ version: 1, score: 0, holes: 0 })]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
function game(index = 0, review = false) {
  const hole = generateHole({ seed: 'greenskeeper', index });
  const element = Object.create(PocketGolfElement.prototype);
  const events = [];
  Object.assign(element, {
    lifetimeScores: new GolfScores(() => element.storage),
    progress: new GolfProgress(() => element.storage),
    bestRounds: new BestRounds(() => element.storage),
    hole, ball: { ...hole.tee }, target: aimAt(hole.tee, hole.cup, hole), strokes: 0,
    total: 0, holes: 0, phase: 'aim', green: false, result: '', elapsed: 0, initialized: true,
    events, dispatchEvent(event) { events.push(event); }, cancelInput() {}, syncUI() {}, requestDraw() {}, setAnimationSettled() {},
    getAttribute() { return null; }, hasAttribute(name) { return name === 'review' && review; } });
  return element;
}
function sink(element, strokes) {
  const { cup } = element.hole;
  const start = { x: cup.x - 3, y: cup.y };
  element.strokes = strokes;
  element.shot = simulateShot(start, cup, undefined, 0, element.hole);
  assert.equal(element.shot.outcome, 'cup');
  element.finishShot();
}
function useStorage(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const backing = storage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: backing });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return backing;
}

test('saved score survives a new session, counts only completed holes, and can cross par in either direction', () => {
  const backing = storage();
  const first = new GolfScores(() => backing);
  assert.deepEqual(first.read(), { version: 1, score: 0, holes: 0 });
  assert.deepEqual(first.complete(3, 4), { version: 1, score: -1, holes: 1 });
  const reloaded = new GolfScores(() => backing);
  assert.deepEqual(reloaded.read(), first.read());
  assert.deepEqual(reloaded.complete(6, 4), { version: 1, score: 1, holes: 2 });
  assert.deepEqual(reloaded.complete(3, 4), { version: 1, score: 0, holes: 3 });
  assert.deepEqual(JSON.parse(backing.getItem(SCORE_STORAGE_KEY)), reloaded.read());
});

test('clearing stored scores in another tab also resets the next total', () => {
  const backing = storage();
  const scores = new GolfScores(() => backing);
  scores.complete(2, 4);
  backing.setItem(SCORE_STORAGE_KEY, null);
  assert.deepEqual(scores.complete(4, 4), { version: 1, score: 0, holes: 1 });
});

test('bad score records are rejected without breaking play', () => {
  for (const raw of [null, '', '{', 'null', '[]', '{}', '{"version":2,"score":0,"holes":0}',
    '{"version":1,"score":2,"holes":0}', '{"version":1,"score":0.2,"holes":1}',
    '{"version":1,"score":0,"holes":-1}', '{"version":1,"score":"0","holes":1}']) {
    assert.equal(parseTotals(raw), null);
    const scores = new GolfScores(() => ({ getItem: () => raw, setItem() {} }));
    assert.equal(scores.complete(4, 4).holes, 1);
  }
});

test('storage access and quota failures retain scores for the session', () => {
  for (const storage of [() => { throw new Error('Blocked'); }, () => null,
    () => ({ getItem: () => '{"version":1,"score":-2,"holes":3}', setItem() { throw new Error('Quota'); } })]) {
    const scores = new GolfScores(storage);
    const before = scores.read();
    scores.complete(3, 4); scores.complete(6, 4);
    assert.deepEqual(scores.read(), { version: 1, score: before.score + 1, holes: before.holes + 2 });
    assert.equal(scores.saved, false);
  }
});

test('a golf bookmark requires an exact supported address and playable settled lie', () => {
  const hole = generateHole({ seed: 'validation', hazards: 'water' });
  const record = { version: 1, address: hole.id, strokes: 2, ball: hole.tee };
  assert.deepEqual(parseProgress(JSON.stringify(record)), { hole, strokes: 2, ball: hole.tee });
  assert.equal(parseProgress(JSON.stringify(record), 'g3:different:0:mixed:water'), null);
  for (const raw of [null, '{', 'null', '[]', '{}']) assert.equal(parseProgress(raw), null);
  for (const invalid of [
    { version: 2 }, { address: 'g9:unsupported:0:mixed:water' }, { address: 3 },
    { strokes: -1 }, { strokes: 1.5 }, { strokes: Number.MAX_SAFE_INTEGER }, { strokes: 0 },
    { ball: undefined }, { ball: { x: '45', y: 8 } }, { ball: { x: -1, y: 0 } },
    { ball: hole.cup }, { ball: hole.water[0] },
  ]) assert.equal(parseProgress(JSON.stringify({ ...record, ...invalid })), null);
});

test('blocked storage and quota failures retain the current golf round in memory', () => {
  const hole = generateHole();
  for (const storage of [
    () => { throw new Error('Blocked'); },
    () => ({ getItem: () => null, setItem() { throw new Error('Quota'); } }),
  ]) {
    const progress = new GolfProgress(storage);
    assert.equal(progress.read(), null);
    progress.write(hole.id, 2, hole.tee);
    assert.equal(progress.saved, false);
    assert.deepEqual(progress.read(), { hole, ball: hole.tee, strokes: 2 });
    progress.write(hole.id);
    assert.equal(progress.read().strokes, 0);
  }
});

test('celebration uses golf names with the completed hole score', () => {
  assert.equal(holeResult(3, 4), 'Birdie · -1');
  assert.equal(holeResult(4, 4), 'Par · 0');
  assert.equal(holeResult(5, 4), 'Bogey · +1');
  assert.equal(holeResult(2, 4), 'Eagle · -2');
  assert.equal(holeResult(1, 4), 'Hole in one · -3');
  assert.equal(holeResult(8, 4), '8 strokes · +4');
});

test('twelve completed holes advance exactly once each and preserve the seed and saved total', t => {
  const backing = useStorage(t);
  const element = game(96);
  for (let index = 96; index < 108; index++) {
    assert.equal(element.hole.id, `g4:greenskeeper:${index}:mixed:mixed`);
    sink(element, element.hole.par - 1);
    element.finishShot();
    assert.equal(element.getTotals().holes, index - 95);
    assert.equal(element.result, 'Birdie · -1');
    element.updateFrame(2.19);
    assert.equal(element.phase, 'complete');
    element.updateFrame(0.02);
    assert.equal(element.phase, 'fade');
    element.updateFrame(0.28);
    element.applyFade();
    element.updateFrame(0.28);
    assert.equal(element.phase, 'aim');
    assert.equal(element.holeIndex, index + 1);
    assert.equal(element.strokes, 0);
    assert.equal(element.lastShot, null);
    assert.deepEqual(element.ball, element.hole.tee);
  }
  assert.deepEqual(JSON.parse(backing.getItem(SCORE_STORAGE_KEY)), { version: 1, score: -12, holes: 12 });
  assert.equal(element.events.filter(event => event.type === 'scorechange').length, 12);
  assert.equal(element.events.filter(event => event.type === 'holechange').length, 12);
});

test('replay and reconnect do not recount completion; another completed replay counts normally', t => {
  const backing = useStorage(t), element = game(96);
  sink(element, element.hole.par);
  const record = backing.getItem(SCORE_STORAGE_KEY);
  element.preserveOnConnect = true; element.resetScene();
  element.finishShot();
  assert.equal(element.phase, 'complete');
  assert.equal(backing.getItem(SCORE_STORAGE_KEY), record);
  element.restart();
  assert.equal(element.holeIndex, 96);
  assert.equal(element.strokes, 0);
  assert.equal(backing.getItem(SCORE_STORAGE_KEY), record);
  sink(element, element.hole.par + 1);
  assert.deepEqual(element.getTotals(), { version: 1, score: 1, holes: 2 });
});

test('the lab keeps its own score and holds completed holes for review', t => {
  const backing = useStorage(t), element = game(96, true);
  sink(element, element.hole.par - 1);
  element.updateFrame(10);
  assert.equal(element.phase, 'complete');
  assert.equal(element.getTotals().score, -1);
  assert.equal(JSON.parse(backing.getItem(SCORE_STORAGE_KEY)).holes, 0);
  element.beginFade(false, true); element.finishFade();
  assert.equal(element.holeIndex, 96);
});

test('reduced motion advances after the result without an animated fade and clears its timer', t => {
  useStorage(t);
  const element = game(96);
  Object.defineProperty(element, 'reducedMotion', { value: true });
  sink(element, element.hole.par);
  assert.ok(element.celebrationTimer);
  element.updateFrame(2.2);
  assert.equal(element.phase, 'aim');
  assert.equal(element.holeIndex, 97);
  assert.equal(element.celebrationTimer, undefined);
});

test('switching a course abandons unfinished strokes without changing completed totals', t => {
  const backing = useStorage(t), element = game(96);
  sink(element, element.hole.par - 1);
  element.restart(); element.strokes = 7;
  element.startCourse({ version: 'g2', seed: 'shared', index: 12 });
  assert.equal(element.holeAddress, 'g2:shared:12:mixed:mixed');
  assert.equal(element.phase, 'aim');
  assert.equal(element.strokes, 0);
  assert.deepEqual(JSON.parse(backing.getItem(SCORE_STORAGE_KEY)), { version: 1, score: -1, holes: 1 });
});

test('records use one complete card, keep ties and distinguish every course field', () => {
  const backing = storage();
  const bests = new BestRounds(() => backing);
  const card = { start: 'g4:2026:0:mixed:mixed', length: 9, scores: [3, 4, 4, 5, 3, 3, 4, 5, 4] };
  assert.throws(() => bests.record({ ...card, scores: [1] }));
  assert.equal(bests.record(card), null);
  for (const score of [4, 5]) {
    const rival = { ...card, scores: [score, 3, ...card.scores.slice(2)] };
    assert.deepEqual(bests.record(rival), card.scores);
    assert.deepEqual(bests.best(card), card.scores);
  }
  const reloaded = new BestRounds(() => backing);
  assert.deepEqual(reloaded.best(card), card.scores);
  for (const start of ['g3:2026:0:mixed:mixed', 'g4:2027:0:mixed:mixed', 'g4:2026:1:mixed:mixed',
    'g4:2026:0:straight:mixed', 'g4:2026:0:mixed:water']) {
    assert.equal(reloaded.best({ ...card, start }), null);
  }
  backing.setItem(BEST_ROUNDS_KEY, null);
  assert.equal(reloaded.best(card), null);
});

test('invalid cards, incompatible tees and broken bests never become playable scores', () => {
  const start = 'g4:2026:0:mixed:mixed';
  const card = { start, length: 9, scores: [3] };
  const tee = { version: 1, address: 'g4:2026:1:mixed:mixed', strokes: 0 };
  const read = round => parseProgress(JSON.stringify({ ...tee, round }));
  assert.deepEqual(read(card).round, card);
  for (const invalid of [null, {}, { ...card, start: 'bogus' }, { ...card, start: 'g4:abc:0:mixed:mixed' },
    { ...card, length: 10 }, { ...card, scores: [1, 2] }, { ...card, scores: Array(10).fill(4) },
    { ...card, previousBest: [4] }, ...[0, '3', -1, 1.2, null].map(n => ({ ...card, scores: [n] }))]) {
    assert.equal(read(invalid), null);
  }
  const backing = storage();
  const bests = new BestRounds(() => backing);
  for (const raw of ['{', 'null', '{}', JSON.stringify([card, { ...card, scores: Array(9).fill(-1) }])]) {
    backing.setItem(BEST_ROUNDS_KEY, raw);
    assert.deepEqual(bests.list(), []);
  }
});

test('storage failures keep records available for replay in this session', () => {
  const card = { start: 'g4:2026:0:mixed:mixed', length: 9, scores: Array(9).fill(4) };
  for (const unavailable of [() => { throw new Error('Blocked'); },
    () => ({ getItem: () => null, setItem() { throw new Error('Quota'); } })]) {
    const bests = new BestRounds(unavailable);
    bests.record(card);
    assert.equal(bests.saved, false);
    assert.deepEqual(bests.best(card), card.scores);
  }
});
