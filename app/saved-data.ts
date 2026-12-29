// Storage is shared by every app on this origin. Match only records we own.
const records = new Set([
  "screenjoy.atlas-quest.feedback.v1",
  "screenjoy:pocket-golf:progress:v1",
  "screenjoy:pocket-golf:score:v1",
  "screenjoy:pocket-golf:bests:v1",
  "screenjoy:golf-generation-reviews:v1",
  ...["free-ride", "slalom", "freestyle", "tree-slalom"].map(mode => "screenjoy:powder-run:" + mode),
]);

function isSavedKey(key: string) {
  return records.has(key) || /^screenjoy\.archive\.0\.(?:1\.0|2\.[012]|[34]\.0|5\.[01]):screenjoy[.:]/.test(key) || key.startsWith("screenjoy.crooked-crown.v1:") || key.startsWith("screenjoy.night-train-poker.v1:") || /^screenjoy\.atlas-quest\.v[12]:/.test(key);
}

function savedKeys(storage: Pick<Storage, "key" | "length">) {
  // Collect keys before deleting since removal can change their order.
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && isSavedKey(key)) keys.push(key);
  }
  return keys;
}

export function clearSavedData(storage: Pick<Storage, "key" | "length" | "removeItem">) {
  for (const key of savedKeys(storage)) storage.removeItem(key);
}

export function returnToGallery() {
  // Stop in-flight shots and animation callbacks before navigation starts.
  pauseGames();
  window.location.replace("/");
}

export function pauseGames() {
  for (const game of document.querySelectorAll("[data-archive-game], pocket-golf, atlas-quest, downhill-ski, night-train-poker, tavern-poker")) {
    game.setAttribute("paused", "");
  }
}

// A tab with an active game still holds the old course, totals or bookmark in memory.
// Listen only on Screenjoy game pages. Lab notes have their own live reconciliation.
export function watchGameReset(target: Window, reset: () => void) {
  let resetting = false;
  let suspended: string[] = [];
  function removed(key: string | null) {
    if (resetting || (key !== null && !isSavedKey(key))) return;
    // A successful Quest migration also removes a v1 bookmark.
    if (key?.startsWith("screenjoy.atlas-quest.v1:") &&
        target.localStorage.getItem(key.replace(".v1:", ".v2:")) !== null) return;
    resetting = true;
    reset();
  }
  function changed(event: StorageEvent) {
    if (event.newValue !== null) return;
    try { if (event.storageArea === target.localStorage) removed(event.key); }
    catch { /* The user may have revoked access to storage. */ }
  }
  function hide(event: PageTransitionEvent) {
    if (!event.persisted) return;
    try { suspended = savedKeys(target.localStorage); }
    catch { suspended = []; }
  }
  function show(event: PageTransitionEvent) {
    if (!event.persisted) return;
    try {
      for (const key of suspended) if (target.localStorage.getItem(key) === null) removed(key);
    } catch { /* Storage can be unavailable in an embedded browser. */ }
    suspended = [];
  }
  target.addEventListener("storage", changed);
  target.addEventListener("pagehide", hide);
  target.addEventListener("pageshow", show);
  return () => {
    target.removeEventListener("storage", changed);
    target.removeEventListener("pagehide", hide);
    target.removeEventListener("pageshow", show);
  };
}
