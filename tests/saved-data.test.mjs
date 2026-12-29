import test from "node:test";
import assert from "node:assert/strict";
import { clearSavedData, watchGameReset } from "../app/saved-data.ts";

function openGame() {
  const values = new Map();
  const tab = new EventTarget();
  tab.localStorage = {
    get length() { return values.size; },
    key: i => [...values.keys()][i],
    getItem: key => values.get(key) ?? null,
  };
  let resets = 0;
  const stop = watchGameReset(tab, () => { resets++; });
  const change = (key, newValue = null, storageArea = tab.localStorage) =>
    tab.dispatchEvent(Object.assign(new Event("storage"), { key, newValue, storageArea }));
  const transition = name => tab.dispatchEvent(Object.assign(new Event(name), { persisted: true }));
  return { values, change, transition, stop, resets: () => resets };
}

test("other games reset once after a clear, ignoring normal saves, migrations and unrelated data", () => {
  const tab = openGame();
  const key = "screenjoy.atlas-quest.v2:one";
  tab.values.set(key, "2/1");
  tab.change(key, "2/1");
  tab.change("screenjoy.atlas-quest.v1:one");
  tab.change("another-app");
  tab.change(key, null, {});
  assert.equal(tab.resets(), 0);
  tab.values.clear();
  tab.change(key);
  tab.change("screenjoy:pocket-golf:score:v1");
  assert.equal(tab.resets(), 1);
  const disconnected = openGame();
  disconnected.stop();
  disconnected.change(null);
  assert.equal(disconnected.resets(), 0);
});

test("restored pages notice a clear that happened while frozen", () => {
  const tab = openGame();
  tab.values.set("screenjoy:pocket-golf:progress:v1", "saved");
  tab.transition("pagehide");
  tab.transition("pageshow");
  assert.equal(tab.resets(), 0);
  tab.transition("pagehide");
  tab.values.clear();
  tab.transition("pageshow");
  assert.equal(tab.resets(), 1);
});

test("clearing gallery saves includes all seeds and previous bookmarks and preserves other site data", () => {
  const other = ["another-app", "screenjoy:unrelated", "screenjoy.archive.0.5.2:screenjoy:other", "screenjoy:powder-run:custom", "screenjoy.atlas-quest.v20:a"];
  const keys = [
    "screenjoy.crooked-crown.v1:play:1944",
    "screenjoy.archive.0.2.0:screenjoy:pocket-golf:progress:v1",
    "screenjoy.archive.0.3.0:screenjoy:powder-run:slalom",
    "screenjoy.archive.0.5.0:screenjoy:pocket-golf:progress:v1",
    "screenjoy.archive.0.5.1:screenjoy:pocket-golf:progress:v1",
    "screenjoy.archive.0.4.0:screenjoy.atlas-quest.feedback.v1",
    "screenjoy.night-train-poker.v1:1944",
    "screenjoy.atlas-quest.feedback.v1",
    "screenjoy.atlas-quest.v1:1",
    "screenjoy.atlas-quest.v2:☀:test",
    "screenjoy.atlas-quest.v2:",
    "screenjoy:golf-generation-reviews:v1",
    "screenjoy:pocket-golf:score:v1",
    "screenjoy:pocket-golf:bests:v1",
    "screenjoy:pocket-golf:progress:v1",
    ...["free-ride", "tree-slalom", "slalom", "freestyle"].map(mode => "screenjoy:powder-run:" + mode),
    ...other,
  ];
  const storage = {
    get length() { return keys.length; },
    key(i) { return keys[i]; },
    removeItem(key) { keys.splice(keys.indexOf(key), 1); },
  };
  clearSavedData(storage);
  clearSavedData(storage);
  assert.deepEqual(keys, other);
});

test("failed deletion reaches the UI instead of reporting success", () => {
  assert.throws(() => clearSavedData({
    length: 1,
    key: () => "screenjoy:pocket-golf:score:v1",
    removeItem() { throw new Error("Storage blocked"); },
  }), /Storage blocked/);
});
