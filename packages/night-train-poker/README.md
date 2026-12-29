# Night Train Poker

A no-limit Texas Hold’em table for one person and one to three computer
opponents. Play chips only. The train runs on hands played, with no clock,
daily reset or penalty for putting a game down.

```sh
npm install @screenjoy/night-train-poker@0.5.2
```

```js
import "@screenjoy/night-train-poker";
```

```html
<night-train-poker style="height:600px"></night-train-poker>
```

That's a complete game. Both editions deal, play and save in your browser.
No server or database is required. A seed selects the deal sequence and a
separate save slot. Return to the same seed to resume.

```html
<night-train-poker seed="1944" speed="1" style="height:600px"></night-train-poker>
```

**Optional host saves.** Set `storage` before inserting the element.
This example keeps the game in the current tab.

```js
const game = document.createElement("night-train-poker");
game.style.height = "600px";
game.storage = sessionStorage;
document.body.append(game);
```

For a database, keep play on the device and supply two functions from your
app. Load a dictionary of saved strings once. Write each changed key as a
string or delete it for `null`.

```js
import { createStorage } from '@screenjoy/runtime';

const saves = createStorage(await loadRecords(), writeRecord);
game.storage = saves; // Replace the sessionStorage line above, before append.
```

Use [`await saves.flush()`](https://github.com/StevenPartridge/screenjoy/blob/main/docs/integration.md#host-saves)
to check persistence. Only use [host-controlled play](#host-controlled-play)
if your server also decides which turns are legal.

Use a bundler that handles asset URLs relative to ES modules. The element
uses CSS container queries, Shadow DOM and the shared Screenjoy runtime.
Allow at least 320 × 480 pixels for comfortable play. The two local WebP
illustrations travel with the package. For manual registration import
`registerNightTrainPoker` from `@screenjoy/night-train-poker/element`.

## The Crooked Crown

Version 0.5.0 introduced the Tavern edition. The default
entry still registers Train. Both elements can appear on the same page.

```js
import '@screenjoy/night-train-poker/tavern';
```

```html
<tavern-poker style="height:600px"></tavern-poker>
```

For manual registration import `registerTavernPoker` from
`@screenjoy/night-train-poker/tavern/element`. Tavern includes nine
regulars, 180 story replies, keepsakes, optional sound, two illustrations
and three fonts. Font licenses are under `assets/tavern`.

Select **Your pouch**, **How to play** or the bet panel to turn on
**Weighted confirm**. Checks stay instant. Hold the call or confirm button
until it fills, or let go early or slide off to cancel. You can also hold
**C** to call or **Enter** or **Space** on a focused button. Only the
extra gold going into the pot counts. A 2 GP call takes about 0.1 seconds,
200 GP takes 0.7 seconds and even the largest bets take at most 1.4 seconds.
The switch defaults to off. Local tables remember it separately from your
game at `screenjoy.crooked-crown.v1:weighted-confirm`. Host-controlled
tables keep the setting in memory.

The gold stacks grow as you slide the bet amount. Check the guide in
**Your pouch** to see when rubies and crowns appear. When a hand ends,
coins fly from the pot to each winner’s pile. Larger pots send a bigger
shower. You can deal again immediately. Reduced motion or zero speed
skips the animation.

## Life on board

- Start with 200 chips. Blinds stay at 1 and 2. Fold, check, call, bet or
  raise using the table buttons. The raise amount includes chips committed
  on this street. Choose a preset or enter a whole number, then confirm.
  Open the question mark for hand rankings and rules.
- Nothing advances while it’s your turn, while a panel is open or after a
  result. **Skip ahead** finishes computer decisions up to the next stop.
  A fresh buy-in is always available after going broke. Your net chip
  record excludes buy-ins.
- Opponents stay for 20–30 hands or until they go broke. They return
  automatically with 200 chips (200 GP in Tavern) of their own. Every
  fifth visit gives priority to the longest-waiting opponent with a
  locked chapter. If the first person in line has to wait, they get the
  next seat. Reading replies has no effect on the rotation.
- Each opponent plays using only their own cards, public information
  and simulations of possible unseen cards.
- **Their read on you** in each passenger’s notes reflects the hands you
  played together. Repeated shoves attract more calls. Folding to pressure
  invites steals, and calling often draws bigger value bets. Passengers
  remember across visits, each giving a different weight to recent play.
  Only cards revealed at showdown can expose a weak bet.
- Select a portrait or **Passengers** to read table notes and talk.
  Chapters open after sharing 1, 5, 14, 28 and 52 deals, across visits.
  Both paths and all follow-ups remain available. Reading all 20 replies
  earns a personal keepsake in the journal. No choice affects the deal.
- **Stats** keeps your lifetime results for this table. **History** shows
  the current hand and up to 30 settled hands, including side pots.
  Select a result to open its breakdown. Use Tab and Enter to operate the
  buttons and Escape to close a panel. With the table focused, press
  **C** to check or call, **X** to fold, **R** to open the bet or raise
  controls and **N** to deal another hand.

## Embedding and storage

Each `seed` (default `1944`) selects a reproducible sequence and an
independent local save at `screenjoy.night-train-poker.v1:<seed>`.
The game saves each action, street and reply, including the exact deal and
upcoming cards. Older saves keep their key and deal. On first load, named
actions from the last 30 hand histories seed each witness’s memory.
Use the same origin, browser profile and seed to resume.
A storage warning means changes will only last in memory. Clearing site
data removes progress. There is no account, network service or real money.

`speed` defaults to 1 and accepts 0–8. Zero or reduced motion resolves
computer turns immediately. `motion="allow"` opts into paced turns even
with reduced motion. The runtime supports `fps`, `paused`, `fullscreen`
and `keepalive`. Pause disables interaction. Hidden documents never play
through a human decision. The element exposes `play()`, `pause()`, and
read-only `handsPlayed`.

Tavern uses `screenjoy.crooked-crown.v1:play:<seed>`. The gallery story tour
uses its separate `tour` slot. Both editions accept a synchronous `storage`
property before connection. Their local bookmarks contain a checksum and
the game JSON. Read them with `parseBookmark` from `/engine`.

## Host-controlled play

For server-authoritative games, set `onTurn` before mounting either edition.
Supply the server's plain JSON as `snapshot` to resume. With a handler,
omitting the initial snapshot starts a fresh controlled table. Omit both
properties for ordinary local play.

```js
import '@screenjoy/night-train-poker/tavern';

export function mountTable(parent, initialJSON, submit) {
  const table = document.createElement('tavern-poker');
  table.style.height = '600px';
  table.snapshot = initialJSON;
  table.onTurn = submit;
  parent.append(table);
  return table;
  return table;
}
```

`submit(turn)` returns the accepted or refreshed JSON, directly or as a
promise. Screenjoy waits for one reply at a time, acknowledges even unchanged
values and schedules automatic turns after the callback returns. A `null`
**reply** declines the action and keeps the last table. Throwing, rejecting
or returning malformed JSON shows a warning and emits `poker-error` with
the error in `event.detail`. A stalled opponent waits for **Skip ahead** or
a fresh snapshot. Removing the table or assigning a newer snapshot discards
late replies. The host handles retries and revision conflicts.

Existing event integrations still work. Set `snapshot` before mounting
(`null` for a new game), omit `onTurn`, and listen for `poker-action`.
Assign the DOM property after every turn, even if the value is unchanged.
In Vue use `:snapshot.prop` and `:onTurn.prop` for the callback, or listen
for `@poker-action` for the event protocol. Controlled tables bypass storage.

On the server, load the previous JSON and seed from the trusted record.
Validate the expected revision and apply one turn before committing.

```ts
import { advance, keyFor, resume, type Turn } from '@screenjoy/night-train-poker/engine';

const seed = '1944';
const key = keyFor(seed);
const fresh = resume(null, seed);

function play(previous: string | null, turn: Turn) {
  const next = advance(previous, turn, seed);
  if (next === null) throw new Error('Illegal turn');
  return next;
}
```

`advance` accepts `'call'` (also check), `'fold'`, a whole-number raise
target, `'deal'`, `'auto'`, `'skip'` or `{ passenger, line }`. Auto takes
one opponent or dealing step. Skip runs to the next decision or result.
Reading a story leaves the deal unchanged. `resume` returns a fresh object
and throws on malformed snapshots. `parseSnapshot` returns `undefined`
for malformed data. The DOM-free engine also exports `start`, `step`,
`nextHand`, `options`, `score`, `passengers` and `tendencies`.

Keep existing server keys and plain JSON. The default seed is `1944`.
Tavern translates names when displaying Train history. Stored names, seat
IDs, hand logs and witnessed bets stay intact. A full snapshot includes
the upcoming cards and other players’ hands. Use this protocol for trusted
single-player clients where that information may be visible.
