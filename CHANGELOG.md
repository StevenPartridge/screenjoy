# Changelog

## 0.5.2 — 2026-12-28

- In Tavern and Train, every fifth arrival favors the longest-waiting
  opponent who still has a chapter to unlock. Regulars who go broke
  return with their own buy-in. Existing tables keep their progress.
- Atlas Quest adds three districts. Deliver ten letters by air in Cloud Post
  with seed `1992`, or ride a scooter across the rooftops of ten comic
  panels in Panel Break with seed `1964`. Use seed `2364` to operate ten
  instruments aboard the Wayfarer in LCARS.
- The gallery keeps 0.5.1 downloads and players. Earlier Tavern links
  open the current table with the same save slots.

## 0.5.1 — 2026-12-28

- Tavern Poker adds optional Weighted confirm. Checks stay instant and
  larger bets take longer to confirm. Release early to cancel.
- Gold piles grow with your stack, with a ruby at 1,000 GP and a crown
  at 2,000 GP. Coins fly from the pot to each winner’s pile at the end
  of a hand. Bigger pots send more coins. Reduced motion skips the shower.

- Board Midnight Express in Atlas Quest with seed `1930`. Each of the
  ten cars has an untimed question at the exit. A correct answer punches
  your ticket and opens the door until you choose to cross.
- Atlas Quest adds Pulse Circuit, a seventh district with ten neon
  crossings. Choose seed `1982` to start there. Solve a question to rebuild
  the rails, then ride the spark to the next signal.
- Train and Tavern support an optional `onTurn` callback for server-controlled
  play. It accepts synchronous or asynchronous replies. Local play, save keys,
  and the existing snapshot and event protocol remain available.
- `createStorage` in the runtime connects any game to preloaded records and
  one optional writer. Pending updates to the same key are combined. Use
  `flush()` to check asynchronous persistence.
- Package guides show default and seeded embeds, background sizing and
  optional storage. The upgrade suite checks historical saves and compares
  500 poker turns with the published 0.5.0 engine.
- The gallery keeps 0.5.0 players and downloads. Older Tavern links open
  the current edition with the same save slots.

## 0.5.0 — 2026-12-25

- All eleven scenes accept a `seed` property. With `randomize` an explicit
  seed also repeats omitted settings. Copy `scene.settings` to replay a setup.
- Games accept an optional synchronous `storage` provider before connection.
  Quest, Ski and Golf expose save readers and keys through `/saves`. Quest
  also exports its seeded question helper through `/questions`.
- Seven backgrounds support `fit="cover"`, a pixel budget and a pixel ratio.
  WebGL scenes accept a power preference and emit `unavailable` on failure.
  Fractals can animate in a worker during WebGL loss and return on restoration.
- Night Train Poker includes The Crooked Crown through `/tavern`. Both editions
  support host snapshots and `poker-action`. The DOM-free `/engine` entry
  validates turns and resumes v1 tables. The gallery uses the packaged Tavern.
  Existing 0.4.0 Tavern URLs and save slots continue to work.
- The gallery keeps 0.4.0 players alongside 0.5.0. Clearing saved data
  now includes archived Ski, Quest and Golf records from 0.3.0 and 0.4.0.

## 0.4.0 — 2026-12-25

- Code Rain replaces the pool and splashes with edge-to-edge code. Choose
  Classic, Dive, Anime or Ambient. Shapes emerge from the moving glyphs
  and fade away. Each shape and message varies in size, position, contrast
  and duration. Shuffle changes all 15 settings and keeps your message.
- Game of Life adds seven rules including Conway, five lenses, ten palettes,
  five starting patterns, cell size, trails, a readout toggle and `step()`.
  Shuffle Life changes the rule, lens, palette and starting pattern.
- Undo restores the previous setup in Code Rain and Game of Life.
- All eleven scenes pin the shared 0.4.0 runtime. Use `randomize` on any
  component to fill omitted settings once. Explicit attributes win.
  Poker and Atlas Quest retain their saved-game seeds.
- Night Train Poker adds untimed Texas Hold’em, nine illustrated opponents,
  optional conversations, hand history and per-seed saves. The Train 0.3.0
  package preserves the original gallery edition. The 0.4.0 package adds
  randomized playback speed.

## Gallery update

- Choose a release beside each scene title. Share the version you picked,
  copy its embed or download a standalone HTML file.
- Poker includes the Train and Tavern editions. The Crooked Crown adds nine
  regulars, a story with 180 replies, keepsakes, coin piles and optional sound.

## 0.3.0 — 2026-12-24

- Pocket Golf adds a six-island tour with seeded wind, par 3–5 holes, club
  selection, new playing surfaces and a close-up putting view with slope
  guides and pace controls. Existing hole links keep their original courses.
- Play 9 or 18 holes, resume from the last settled lie and compare your
  score against your best round on the same course. The scorecard saves
  completed course records in this browser. Free play remains available.
- All ten scenes pin the shared 0.3.0 runtime. Upgrade them together.

## 0.2.2 — 2026-12-24

- All ten scenes pin runtime 0.2.2. Scene behavior and public APIs are unchanged.
- The release workflow checks npm tarball integrity before installation and
  retries delayed downloads within the approved job without republishing.
- The release guide now covers GitHub email privacy for commits and merges.

## 0.2.1 — 2026-12-24

- All ten scenes pin runtime 0.2.1. Scene behavior and public APIs are unchanged.
- After one protected approval, the release workflow publishes directly to npm
  via trusted publishing, verifies the packages, then rolls out the gallery.

## 0.2.0 — 2026-12-24

- All ten scenes pin the matching 0.2.0 runtime. Upgrade them together.
  The new speed controls use `normalizeSpeed`, which is absent in runtime 0.1.0.
- The gallery adds **About → Clear saved data** for local game records,
  progress, ratings and Golf lab notes, and serves licenses at `/licenses.txt`.
- Updated the development and build dependencies. The workspace now needs
  Node 22.19 or higher.

- Game of Life animates between generations. The shared timer now accounts
  for rounding in browser refresh timestamps.
- Fishtank varies schools by seed and lines up each bite with the fish’s mouth.
- Starliner switches between quiet orbit and warp from the same window seat.
- In Classic mode, six full-size pipes join end to end. Each connection sends a pulse of light along the pipes until the last join closes the loop.
- Downhill Ski adds jump cues, queues late inputs and keeps shadows consistent
  through turns.
- Brick Maze defaults to 1×, matching the previous 0.50× walk. Double the
  speed value in an existing link to keep its old pace, up to the 8× limit.
- Atlas Quest, an endless walk through an archive with untimed trivia and
  logic puzzles. Choose it with **0** or open `/?saver=quest`. A circuit spans
  six districts with 600 written cards and 24 puzzle generators. Rate
  questions locally and export your ratings as JSON.
- Pocket Golf resumes your latest round at the last settled ball position.
  Downhill Ski keeps a personal best for each mode across restarts.
- Pocket Golf examples preserve the course version, layout and hazards.
  The Lab shares just the hole address and refreshes saved feedback across tabs.
- `/scene/<scene>` browser sources for all ten scenes, with validated URL
  configuration and a shared OBS URL builder beside the install instructions.
- Opt-in `keepalive` and `fullscreen` component attributes.
- Speed range 0–8, including a true stop at zero; Brick Maze also supports
  negative speed for a backward-facing view along its route.
- The website can be deployed independently of npm releases.

## 0.1.0 — 2026-09-16

- Nine custom-element scenes and games with a shared lifecycle runtime.
- Compact gallery chooser, direct scene links, and scene-first mobile layout.
- Movable demo window with keyboard movement, pause, reset, fullscreen, and an
  in-page expanded fallback.
- Independent package archives, consumer verification, CI, public documentation,
  and a clean source-export procedure.

- MIT license, copyright 2026 Steven Partridge.
