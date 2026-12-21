import assert from 'node:assert/strict';
import test from 'node:test';
import { holeLink, labFeedback, withReviewLock } from '../app/golf/lab/feedback.ts';
import { clearSavedData } from '../app/saved-data.ts';
import * as golf from '@screenjoy/pocket-golf/element';

const key = golf.REVIEW_STORAGE_KEY;
const hole = golf.generateHole({ seed: 'Lake & pond #1' });
const note = text => golf.createReview(hole, null, 'keep', [], text);
const notes = items => items.map(item => item.note);

function session(t, locks) {
  const values = new Map();
  const storage = {
    get length() { return values.size; },
    key(i) { return [...values.keys()][i]; },
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  const events = new EventTarget();
  const tabs = [];
  globalThis.window = Object.assign(events, { localStorage: storage, location: new URL('https://example.org/golf/lab?ref=private#canary') });
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { locks }, configurable: true });
  t.after(() => {
    for (const close of tabs) close();
    delete globalThis.window;
    Object.defineProperty(globalThis, 'navigator', navigator);
  });
  function open() {
    const state = {};
    const feedback = labFeedback(golf, (items, warning) => {
      state.notes = notes(items);
      state.warning = warning;
    });
    const close = feedback.listen();
    tabs.push(close);
    return { ...feedback, state, close };
  }
  return {
    open, storage, values,
    change: key => events.dispatchEvent(Object.assign(new Event('storage'), { key })),
    restore: () => events.dispatchEvent(new Event('pageshow')),
    clear: () => withReviewLock(() => clearSavedData(storage)),
  };
}

test('two Lab tabs without Web Locks save before storage events and see both notes on reload', async t => {
  const { open, change } = session(t);
  const first = open(), second = open();
  await first.save(note('A'));
  await second.save(note('B'));
  assert.deepEqual(open().state.notes, ['B', 'A']);
  change(key);
  assert.deepEqual(first.state.notes, ['B', 'A']);
});

test('simultaneous saves and gallery clear read only inside the shared exclusive lock', async t => {
  const requests = [];
  const { open, clear, values } = session(t, {
    request(name, run) {
      assert.equal(name, key);
      return new Promise(resolve => requests.push(() => resolve(run())));
    },
  });
  const first = open(), second = open();
  const saves = Promise.all([first.save(note('A')), second.save(note('B'))]);
  assert.equal(requests.length, 2);
  assert.equal(values.size, 0);
  requests.shift()();
  requests.shift()();
  await saves;
  assert.deepEqual(open().state.notes, ['B', 'A']);
  const actions = Promise.all([clear(), second.save(note('C'))]);
  requests.shift()();
  requests.shift()();
  await actions;
  assert.deepEqual(open().state.notes, ['C']);
});

test('stale tabs cannot copy, export or revive erased feedback before receiving a storage event', async t => {
  const { open, clear } = session(t);
  const old = note('old');
  await open().save(old);
  const copyOne = open(), copyAll = open(), download = open(), writer = open();
  assert.match(copyOne.copyText(old.id), /Notes: old/);
  await clear();
  assert.equal(copyOne.copyText(old.id), '');
  assert.equal(copyAll.copyText(), '');
  assert.equal(download.exportJSON(), undefined);
  await writer.save(note('new'));
  assert.deepEqual(open().state.notes, ['new']);
});

test('storage removals, clear and page restoration refresh open tabs until cleanup', async t => {
  const { open, restore, change, clear } = session(t);
  const tab = open(), writer = open();
  await writer.save(note('first'));
  change('unrelated');
  assert.deepEqual(tab.state.notes, []);
  restore();
  assert.deepEqual(tab.state.notes, ['first']);
  await clear();
  change(key);
  assert.deepEqual(tab.state.notes, []);
  await writer.save(note('later'));
  change(key);
  assert.deepEqual(tab.state.notes, ['later']);
  await clear();
  change(null);
  assert.deepEqual(tab.state.notes, []);
  tab.close();
  await writer.save(note('after cleanup'));
  change(key);
  restore();
  assert.deepEqual(tab.state.notes, []);
});

test('read failures never overwrite storage and failed saves stay exportable across refresh and recovery', async t => {
  const { open, storage, values, clear, change } = session(t);
  const tab = open();
  await tab.save(note('saved'));
  const { getItem, setItem } = storage;
  storage.getItem = () => { throw new Error('blocked'); };
  assert.equal(await tab.save(note('read failed')), false);
  assert.match(tab.state.warning, /unavailable/);
  assert.deepEqual(notes(golf.parseReviews(values.get(key))), ['saved']);
  assert.deepEqual(notes(JSON.parse(tab.exportJSON()).reviews), ['read failed']);
  storage.getItem = getItem;
  storage.setItem = () => { throw new Error('quota'); };
  assert.equal(await tab.save(note('write failed')), false);
  assert.deepEqual(tab.state.notes, ['write failed', 'read failed', 'saved']);
  await clear();
  change(key);
  assert.deepEqual(tab.state.notes, ['write failed', 'read failed']);
  storage.setItem = setItem;
  await tab.save(note('new'));
  assert.match(tab.state.warning, /tab only/);
  assert.match(tab.copyText(), /Notes: write failed/);
  assert.deepEqual(notes(JSON.parse(tab.exportJSON()).reviews), ['write failed', 'read failed', 'new']);
  assert.deepEqual(open().state.notes, ['new']);
});

test('hole links contain only the current hole, preserving encoded seeds', t => {
  session(t);
  const url = new URL(holeLink(window.location.origin, hole.id));
  assert.equal(url.origin + url.pathname, 'https://example.org/golf/lab');
  assert.deepEqual([...url.searchParams], [['hole', hole.id]]);
  assert.equal(url.hash, '');
});
