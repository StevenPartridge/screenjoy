import test from 'node:test';
import assert from 'node:assert/strict';
import * as v050 from 'archive-night-train-poker-0.5.0/engine';
import * as v051 from 'archive-night-train-poker-0.5.1/engine';
import * as current from '@screenjoy/night-train-poker/engine';
import saves from '../scripts/release/fixtures/saves.json' with { type: 'json' };
import '../scripts/release/fixtures/upgrade.test.mjs';

for (const [version, prior] of [['0.5.0', v050], ['0.5.1', v051]]) {
  test('500 turns from the same saved flop match the published ' + version + ' engine', () => {
    const bookmark = saves[prior.keyFor('1944')];
    let expected = bookmark.slice(bookmark.indexOf('/') + 1);
    let actual = expected;
    for (let i = 0; i < 500; i++) {
      const { hand } = prior.resume(expected);
      const bet = hand.actor === 0 ? prior.options(hand) : null;
      const turn = hand.awards.length ? 'deal' : hand.actor ? 'auto' :
        i % 13 === 1 ? 'fold' : i % 9 === 3 && bet?.canRaise ? bet.min : 'call';
      expected = prior.advance(expected, turn);
      assert.ok(expected, 'legal baseline turn ' + i);
      actual = current.advance(actual, turn);
      assert.equal(actual, expected, 'snapshot after turn ' + i + ' (' + turn + ')');
    }
    assert.equal(current.resume(actual).stats.hands, 38);
  });
}
