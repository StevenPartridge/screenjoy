# Night Train Poker

A no-limit Texas Hold’em table for one person and one to three computer
opponents. Play chips only. The train runs on hands played, with no clock,
daily reset or penalty for putting a game down.

```sh
npm install @screenjoy/night-train-poker@0.4.0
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
