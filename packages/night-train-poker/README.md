# Night Train Poker

A no-limit Texas Hold’em table for one person and one to three computer
opponents. Play chips only. The train runs on hands played, with no clock,
daily reset or penalty for putting a game down.

```sh
npm install @screenjoy/night-train-poker@0.5.0
```

```js
import "@screenjoy/night-train-poker";
```

```html
<night-train-poker seed="1944" speed="1" style="width:100%;height:600px"></night-train-poker>
```

Use a bundler that handles asset URLs relative to ES modules. The element
uses CSS container queries, Shadow DOM and the shared Screenjoy runtime.
Allow at least 320 × 480 pixels for comfortable play. The two local WebP
illustrations travel with the package. For manual registration import
`registerNightTrainPoker` from `@screenjoy/night-train-poker/element`.

## The Crooked Crown

Version 0.5.0 includes the Tavern edition. The default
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

## Life on board

- Start with 200 chips. Blinds stay at 1 and 2. Fold, check, call, bet or
  raise using the table buttons. The raise amount includes chips committed
  on this street. Choose a preset or enter a whole number, then confirm.
  Open the question mark for hand rankings and rules.
- Nothing advances while it’s your turn, while a panel is open or after a
  result. **Skip ahead** finishes computer decisions up to the next stop.
  A fresh buy-in is always available after going broke. Your net chip
  record excludes buy-ins.
- Passengers sit for 20–30 hands or until they run out of chips. New
  arrivals come from a queue. Each plays using only their own cards,
  public information and simulations of possible unseen cards.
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

For a single-player game managed by a server, supply the server's JSON
before mounting. Set `snapshot = null` for a fresh controlled table. Omit
the property entirely for local play. Both editions use the same protocol.

```js
import '@screenjoy/night-train-poker/tavern';

export function mountTable(parent, initialJSON, submit) {
  const table = document.createElement('tavern-poker');
  table.style.height = '600px';
  table.snapshot = initialJSON;
  table.addEventListener('poker-action', async ({ detail: turn }) => {
    table.snapshot = await submit(turn);
  });
  parent.append(table);
  return table;
}
```

`submit` is your host's transport. Resolve it with the accepted or refreshed
snapshot, handling retries and conflicting revisions in the host. Until the
host assigns a snapshot, the element holds the displayed game and blocks
duplicate input. It never writes local storage in controlled mode. With Vue,
bind `:snapshot.prop` and listen for `@poker-action`. To acknowledge an
unchanged value, assign the DOM property directly.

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
