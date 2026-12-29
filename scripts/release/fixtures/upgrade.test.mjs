// Portable upgrade checks. Copy this file and saves.json into a consuming project.
import test from 'node:test';
import assert from 'node:assert/strict';
import records from './saves.json' with { type: 'json' };
import { createStorage } from '@screenjoy/runtime';
import { bookmarkKey, legacyBookmarkKey, parseBookmark, FEEDBACK_KEY, parseRatings } from '@screenjoy/atlas-quest/saves';
import { question } from '@screenjoy/atlas-quest/questions';
import { recordKey, parseRecord } from '@screenjoy/downhill-ski/saves';
import { PROGRESS_STORAGE_KEY, SCORE_STORAGE_KEY, BEST_ROUNDS_KEY, parseProgress,
  parseTotals, parseRound, roundFinished } from '@screenjoy/pocket-golf/saves';
import { advance, resume, keyFor, parseBookmark as pokerBookmark } from '@screenjoy/night-train-poker/engine';

// Synthetic 0.4.0 storage formats, including a partially completed round.
test('legacy Quest gates, migrated ratings and Ski records keep their keys and meanings', () => {
  const store = createStorage(records);
  assert.equal(store.getItem(legacyBookmarkKey('legacy')), '5');
  assert.deepEqual(parseBookmark(store.getItem(bookmarkKey('1996'))), { index: 6, legacy: 5 });
  const [vote] = parseRatings(store.getItem(FEEDBACK_KEY));
  const card = question(vote.seed, vote.index, vote.legacy);
  assert.equal(card.id, vote.id);
  assert.equal(card.answers[card.correct], vote.answer);
  assert.equal(vote.rating, 'up');
  assert.equal(parseRecord(store.getItem(recordKey('slalom'))), 1742);
});

test('Golf resumes the ninth hole, the settled ball, lifetime totals and a finished best card', () => {
  const store = createStorage(records);
  const { ball, strokes, round, hole } = parseProgress(store.getItem(PROGRESS_STORAGE_KEY));
  assert.equal(hole.id, 'g4:greenskeeper:9:mixed:mixed');
  assert.deepEqual(ball, { x: 159, y: 63 });
  assert.equal(strokes, 2);
  assert.equal(round.scores.length, 8);
  assert.deepEqual(parseTotals(store.getItem(SCORE_STORAGE_KEY)), { version: 1, score: -2, holes: 17 });
  const best = parseRound(JSON.parse(store.getItem(BEST_ROUNDS_KEY))[0]);
  assert.equal(best.start, round.start);
  assert.ok(roundFinished(best));
});

// The 0.5.0 Train bookmark contains a read story and a flop. Tavern hosts
// using the original server identity should retain the same plain game JSON.
test('a checksummed v1 table resumes mid-hand and retains story choices on the next turn', () => {
  const raw = records[keyFor('1944')];
  const game = pokerBookmark(raw);
  const json = raw.slice(raw.indexOf('/') + 1);
  assert.deepEqual(game, resume(json));
  assert.deepEqual(game.hand.board, [33, 17, 13]);
  assert.deepEqual(game.regulars[4].read, [0, 1]);
  const next = resume(advance(json, 'fold'));
  assert.deepEqual(next.regulars[4].read, [0, 1]);
  assert.deepEqual(next.hand.log.slice(0, game.hand.log.length), game.hand.log);
});
