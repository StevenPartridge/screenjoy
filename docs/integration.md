# Framework integration

These examples assume an installed package and a bundler. The root entry
registers the element. `/element` exports its class and registration function
without automatic registration. Keep browser registration in client code.

## Start with defaults

```sh
npm install @screenjoy/starliner
```

```js
import '@screenjoy/starliner';
```

```html
<star-liner style="height:360px"></star-liner>
```

For explicit registration, use this client entry instead.

```js
import { registerStarliner } from '@screenjoy/starliner/element';
registerStarliner();
```

Install matching versions of the scenes. Each pins the same runtime.
Version **0.5.1** adds an optional [storage helper](#host-saves) and
[poker turn handler](#poker). The 0.5.0 storage and event APIs still work.

## Canvas scenes without third-party dependencies

Starliner, Code Rain, Brick Maze and Atlas Quest draw their own artwork in Canvas 2D.
Each uses only `@screenjoy/runtime`. To serve a single local script, bundle
one package entry with its matching runtime from the same checkout. Keep the
MIT notice with the bundle. These examples show independent options.

| Client import | Example element |
| --- | --- |
| `import '@screenjoy/starliner'` | `<star-liner seed="2026" mode="cruise" speed="0.6"></star-liner>` |
| `import '@screenjoy/code-rain'` | `<code-rain seed="10101" density="0.8" speed="0.5"></code-rain>` |
| `import '@screenjoy/brick-maze'` | `<brick-maze seed="1995" speed="0.4"></brick-maze>` |
| `import '@screenjoy/night-train-poker'` | `<night-train-poker seed="1944" style="display:block;height:600px"></night-train-poker>` |
| `import '@screenjoy/atlas-quest'` | `<atlas-quest seed="1996" speed="1"></atlas-quest>` |

Before publication, run `npm ci` and
`npm run build:packages` in the workspace root. Atlas Quest needs
room for the question and answer buttons. Start with
`width: 100%` and `height: 480px` on the element. Keep the WebP files
emitted by your bundler alongside the app. Midnight Express, Cloud Post and
Panel Break load artwork as you approach each car, delivery or rooftop.

Set the element's width and height in CSS, for example `width: 100%` and
`height: 360px`. Leave `keepalive` and `motion` unset for automatic visibility
and reduced-motion handling. Use `pause()` and `play()` for a host control.
Removing the element disconnects observers and stops animation.

## Random settings

Since 0.4.0, add `randomize` to an element before connecting it. Explicit
attributes win, even `seed="0"`, `speed="0"` or an empty string.

```html
<game-of-life randomize palette="orchid" stats="off" style="height:360px"></game-of-life>
<star-liner randomize mode="cruise" style="height:240px"></star-liner>
```

In JavaScript set the desired attributes first, then set
`scene.randomize = true`. The result is written to ordinary attributes once.
Read them to reproduce a favorite combination or replace them to customize it.
Pausing, resizing and reconnecting the same element keep those choices.
Removing the flag leaves the chosen settings in place. HTML flags are true
when present, so omit the attribute to opt out.

| Component | Eligible settings |
| --- | --- |
| Game of Life | Seed, speed, rule, lens, palette, pattern, cell size, density and trails |
| Code Rain | Seed, speed, mode, palette, alphabet, direction, density, size, trail, mutation, glow, brightness, signals, contrast and interval |
| Starliner, Downhill Ski, Fractal Generator | Seed, speed and mode |
| Fishtank | Seed, speed and fish count |
| Pipes | Seed, speed, mode and density |
| Brick Maze | Seed and speed |
| Pocket Golf | Course seed, layout and hazards |
| Atlas Quest and Night Train Poker | Speed only, keeping the same bookmark or table |

These are starting settings. Life and Pipes still advance their seeds during
automatic restarts. Playback flags, motion preferences, frame rate, text,
version and saved-game controls are never chosen at random.

## Save a look

Each element accepts `seed` as a string or number. With `randomize`,
supplying the same seed and overrides reproduces the setup in the same
release. Omit the seed for a fresh roll. Set options before mounting.

```js
import '@screenjoy/game-of-life';

const life = document.createElement('game-of-life');
life.style.height = '360px';
life.settings = { randomize: true, seed: 42, stats: 'off', speed: 0.5 };
document.body.append(life);

const favorite = JSON.stringify(life.settings);
const replay = document.createElement('game-of-life');
replay.style.height = '360px';
replay.settings = { ...JSON.parse(favorite), speed: 1 };
document.body.append(replay);
```

The getter returns a new object containing the scene attributes that are
present, including resolved random choices. Values are strings. It omits the
randomize flag, unrelated HTML attributes, storage and gameplay state. The
setter accepts attribute names and patches only the supplied settings. Pass
`null` to remove an attribute. Capture settings after connection and before
automatic restarts. Layout, time, interactions and game saves also affect play.

## Backgrounds

```html
<fractal-generator fit="cover" fps="15" power-preference="low-power"
  pixel-budget="1000000" style="width:100%;height:100%"></fractal-generator>
```

Import `@screenjoy/fractal-generator` and size its parent. The seven
backgrounds support `fit="cover"` independently of `fullscreen`. Cover
uses the element's CSS dimensions for layout, then scales the backing
store at device pixel ratio (1–2×) within `pixel-budget`. Defaults are
1,600,000 pixels and 1,024,000 for Brick Maze, which writes physical pixels.
Set `pixel-ratio="1"` to cap density at 1×. The matching properties are
`fit`, `pixelBudget` and `pixelRatio`. Ordinary previews keep their original
composition, as do embeds using only `fullscreen`.

Set `powerPreference` before mounting Pipes, Fishtank or Fractals.
`low-power`, `high-performance` (default) and `default` are GPU hints.
Listen for `unavailable` before insertion to replace a failed renderer.
Fractals uses `fallback="animate"` automatically in cover mode, otherwise
`still`. The worker needs `worker-src blob:` if a content security policy
restricts workers. Pause, visibility, zero speed and reduced motion still
apply. A restored WebGL context takes over the current shot.

## Host saves

Quest, Ski, Golf and both poker editions save locally by default. Assign
`game.storage = sessionStorage` for tab-scoped saves or `createStorage()`
for memory only. Always set the property **before insertion**. In Vue, use
`:storage.prop="gameStorage"` on a registered element. Remount with a fresh
element to switch accounts.

For an asynchronous store, load the account's records as a plain object
of string keys and string values. Give `createStorage` one function that
writes a string or deletes a key for `null`. The same adapter works for
every game. Install `@screenjoy/runtime@0.5.2` directly if your package
manager requires explicit dependencies for imports.

```js
import '@screenjoy/atlas-quest';
import { createStorage } from '@screenjoy/runtime';

// loadRecords and writeRecord belong to your app.
const saves = createStorage(await loadRecords(), writeRecord);
const game = document.createElement('atlas-quest');
game.style.height = '520px';
game.storage = saves;
document.body.append(game);
```

For example, this writer uses a database client with `put` and `delete`.

```js
async function writeRecord(key, value) {
  if (value === null) await db.delete(key);
  else await db.put(key, value);
}

// At a save checkpoint, before showing a sync confirmation or signing out
await saves.flush();
```

The game reads the cache immediately. A synchronous throw leaves the old
value intact. While a write is in flight, only the latest pending value per
key is queued. Writes run one at a time. On asynchronous failure the cache
keeps the new value and the queue stops before any later deletes. `flush()`
waits for the queue and rejects on failure. Catch that error in your UI,
then call `flush()` again to retry when ready. Use idempotent writes.
Keep account checks, revisions and cross-device updates in the host.
If loading fails, handle that before mounting to avoid replacing a real save
with a fresh game.

Already have a synchronous store? Pass a `GameStorage` directly with
`getItem`, `setItem` and `removeItem`. Throw on failure. A failed provider
never redirects to browser storage. Custom messages are optional, for example
`saves.messages = { progress: 'Gate cleared', rating: 'Rating selected' }`.
Golf's `saved` flags reflect acceptance by the cache.

## Poker

Use just the import and element for local play. The same storage choices
above apply to Train and Tavern. Only add a turn handler when a server
controls play.

```js
import '@screenjoy/night-train-poker/tavern';

const table = document.createElement('tavern-poker');
table.style.height = '600px';
table.snapshot = await loadTable(); // Plain JSON, or null for a new table.
table.onTurn = submitTurn;          // Return updated JSON or a promise.
document.body.append(table);
```

The handler receives one turn at a time. Return the server's authoritative
JSON even if unchanged. Returning `null` declines a turn. A failed request
emits `poker-error` and keeps the current hand. A controlled table bypasses
local saves. Snapshots include hidden cards, so this is for trusted
single-player clients. See [controlled poker](../packages/night-train-poker/README.md#host-controlled-play)
for server validation and the event protocol.

## Check an upgrade

Run `npm run test:upgrade` after building the workspace. The suite compares
500 turns with the pinned 0.5.0 engine, including complete hand histories,
opponent memory and story state. The packaged consumer also checks synthetic
Quest, Ski and Golf records and a mid-hand poker bookmark. To run these save
checks in your own project, copy [upgrade.test.mjs](../scripts/release/fixtures/upgrade.test.mjs)
and [saves.json](../scripts/release/fixtures/saves.json) together and run
`node --test upgrade.test.mjs` with the four game packages and runtime installed.
Use synthetic data for new fixtures.

## Public save helpers

| Public import | Server and test helpers |
| --- | --- |
| `@screenjoy/atlas-quest/saves` | `bookmarkKey(seed)`, `legacyBookmarkKey(seed)`, `parseBookmark(raw)`, `FEEDBACK_KEY`, `parseRatings(raw)` |
| `@screenjoy/atlas-quest/questions` | `question(seed, index, legacy)` returns the deterministic prompt and correct answer index |
| `@screenjoy/downhill-ski/saves` | `recordKey(mode)`, `parseRecord(raw)` |
| `@screenjoy/pocket-golf/saves` | `PROGRESS_STORAGE_KEY`, `SCORE_STORAGE_KEY`, `BEST_ROUNDS_KEY`, `parseProgress(raw)`, `parseTotals(raw)`, `parseRound(card)`, `roundFinished(round)`, `settingsFromAddress(address)` |
| `@screenjoy/night-train-poker/engine` | `keyFor(seed)`, `tavernKey(seed)`, `parseBookmark(raw)`, `parseSnapshot(raw)`, `resume`, `advance` and rules |

Golf bests are a JSON array. Parse each card and require a finished round.
A bare Golf element resumes the latest settled lie. Explicit course fields
select a particular starting address. Quest migrates its old gate number
to the `index/legacy` format and stores ratings separately. Ski updates a
record as the score increases, so debounce remote writes in your cache.

## Moving an existing integration off 0.4.0 workarounds

1. Upgrade the eleven packages together and verify a single runtime with
   `npm ls @screenjoy/runtime`. Keep existing key prefixes and serialized data.
2. Replace build-time storage and label rewrites with `storage`. Import the
   public helpers above in server validators and browser checks.
3. Replace sizing subclasses, GPU rewrites and the custom software painter
   with ordinary imports and the background attributes. Retain the host's
   scene picker, motion controls and `unavailable` handler.
4. Replace the copied poker UI with `@screenjoy/night-train-poker/tavern`
   and `<tavern-poker>`. For a server-owned Train v1 game, retain the existing
   `keyFor('1944')` key and pass its JSON as `snapshot`. See
   [controlled poker](../packages/night-train-poker/README.md#host-controlled-play).
   Remove bundler exclusions once no distribution transforms remain.

## React 19

```tsx
'use client';
import { useEffect } from 'react';
import type { StarlinerElement } from '@screenjoy/starliner/element';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'star-liner': DetailedHTMLProps<HTMLAttributes<StarlinerElement>, StarlinerElement>
        & { seed?: string; mode?: 'cruise' | 'ftl' };
    }
  }
}
export function Scene() {
  useEffect(() => { void import('@screenjoy/starliner'); }, []);
  return <star-liner seed="2026" mode="cruise" style={{ width: '100%', height: 360 }} />;
}
```

Use DOM event listeners for custom events when your framework/version does not
support custom-element events directly. Check the package README for event names
and payloads. In Next or another SSR host, the custom element markup can render
on the server, but load and register its class in the browser.

## Vue 3

Configure Vue's compiler to recognize only the tags you use:

```js
// vite.config.js
import vue from '@vitejs/plugin-vue';
export default {
  plugins: [vue({ template: { compilerOptions: {
    isCustomElement: tag => tag === 'star-liner',
  } } })],
};
```

```vue
<script setup>
import { onMounted } from 'vue';
onMounted(() => { void import('@screenjoy/starliner'); });
</script>
<template>
  <star-liner seed="2026" mode="cruise" style="width: 100%; height: 360px;" />
</template>
```

Style the host's dimensions from the parent. Shadow DOM keeps scene styles
inside the element. Avoid importing all Screenjoys into a page that uses only
one. Preserve a static heading or caption so a decorative scene does not carry
information that disappears when animation or WebGL is unavailable.
