# @screenjoy/atlas-quest

Walk through an illuminated archive, follow a spark around a neon circuit,
ride a night train through snowy mountains, fly the mail between floating
islands, jump between the pages of a rooftop caper or take command of a research ship.
Each gate asks a question. Take as long as you like, open a hint or try
another answer. A correct choice opens the way and reveals an explanation.

Use a bundler such as Vite to resolve the package import.

```sh
npm install @screenjoy/atlas-quest@0.5.2
```

```js
import "@screenjoy/atlas-quest";
```

```html
<atlas-quest style="height:420px"></atlas-quest>
```

Play and save locally with the import above. The seed selects a route and its bookmark. Ratings are shared across routes.

```html
<atlas-quest seed="1996" speed="1" style="height:420px"></atlas-quest>
```

**Optional host saves.** Set `storage` before inserting the element.
This example keeps the game in the current tab.

```js
const game = document.createElement("atlas-quest");
game.style.height = "420px";
game.storage = sessionStorage;
document.body.append(game);
```

For a database, use [`createStorage`](https://github.com/StevenPartridge/screenjoy/blob/main/docs/integration.md#host-saves)
with preloaded records and a single write function.

For manual registration,
import `registerAtlasQuest` from `@screenjoy/atlas-quest/element` and call it
on the client after mount. The element fills its container. Allow at least
380px of height on phones when possible. In smaller embeds the question
panel can scroll. The artwork, trivia, puzzle generators and explanations all
work offline.

## Playing

Click or tap an answer. With the game focused, press **A–D** or **1–4**
to answer, or use the arrow keys to focus a choice and press **Enter** or
**Space** to activate it. **H** toggles the hint. After a correct answer,
**Enter** or **Space** continues. Tab also reaches each control.

Each seed determines the route and shuffled questions. Every ten gates,
you enter the next of eleven districts. The default route starts in the
Celestial Library. It visits the Hanging Gardens, Violet Observatory,
Sunken Palace, Ember Spires and Aurora Cloister, then reaches Pulse Circuit
at gate 61, Midnight Express at gate 71, Cloud Post at gate 81, Panel
Break at gate 91 and LCARS at gate 101. Gate 111 starts another lap at
the Library.

Use `seed="2364"` for **LCARS**. Operate ten instruments aboard the
research ship Wayfarer. Each correct answer powers the instrument and
saves your next gate. Read the explanation, then choose the command
to carry out the maneuver. Start with **Power up** on Ship Systems.
Continue through Orbital Plot, Signal Analysis, Fusion Core, Star Chart,
Relay Array, Surface Scan, Debris Field and Library Approach. On Archive
Uplink, transmit your discovery to the Celestial Library at gate 11.
The console and its diagrams use Canvas 2D and system fonts.

Use `seed="1964"` to ride straight into **Panel Break**. The courier stops
her yellow scooter at the ink border. A correct answer cracks it and saves
the next gate. Read the explanation, then choose **Jump the gutter** to
leap across the white gap. The chase takes you through Alley Cut, Hot
Pursuit, Chimney Row, Lipstick Alley, High Water, Clock Tower, Suspension
Span, Vertigo, The Vise and Special Delivery. The final splash page turns
to reveal the Celestial Library at gate 11.

Use `seed="1992"` to launch **Cloud Post**. When the wind drops, choose a
stamp on the dispatch. A correct answer clears the mail and saves the next
gate. Read the explanation, then choose **Catch the updraft** to bank
through the windsocks and deliver a letter. Fly from Bellflower Cape to
Sunflower Mill, Gale Ridge, Ribbon Falls, the Cloudsea Clipper, Needle
Pass, Stormwatch, Blossom Hill, Amber Harbour and First Light. The last
delivery lights the beacon and takes you to the Celestial Library.

Use `seed="1930"` to board **Midnight Express**. Walk through the sleeper,
dining car, greenhouse, aquarium, mail van, cinema, ballroom, clockmaker’s
workshop, observation dome and engine. Each exit has one untimed question.
Look through the round window for a glimpse of what’s ahead. A correct
answer punches your ticket and saves your progress. Read the explanation
and choose when to enter the next car. The engine opens onto the Celestial
Library on this route.

The train, flight and comic load their WebP artwork from the package as you
approach each crossing. Keep the emitted assets alongside the app when
hosting offline. The gallery’s standalone HTML download embeds the artwork.

Use `seed="1982"` to start in **Pulse Circuit**. The spark stops at a gap
before each orange diamond. Solve the question to draw the missing rails,
then choose **Ride the pulse** when you’re ready. After ten signals the
route enters the Celestial Library. Each seed keeps its own bookmark.

The six archive districts run from the Library through the Cloister in
the order above. Each row gives the gate ranges for one 110-gate lap.

| Seed | Archive | Pulse Circuit | Midnight Express | Cloud Post | Panel Break | LCARS |
| --- | --- | --- | --- | --- | --- | --- |
| `1996` | 1–60 | 61–70 | 71–80 | 81–90 | 91–100 | 101–110 |
| `1992` | 11–70 | 71–80 | 91–100 | 1–10 | 81–90 | 101–110 |
| `1930` | 11–70 | 71–80 | 1–10 | 81–90 | 91–100 | 101–110 |
| `1982` | 11–70 | 1–10 | 91–100 | 71–80 | 81–90 | 101–110 |
| `1964` | 11–70 | 71–80 | 81–90 | 91–100 | 1–10 | 101–110 |
| `2364` | 11–70 | 71–80 | 81–90 | 91–100 | 101–110 | 1–10 |

The engine door opens onto LCARS on the 1982 and 1992 routes. The last
comic page leads to LCARS on 1996, 1930 and 2364. On 1964 the final
delivery opens onto LCARS. At the end of each lap, play continues in
that seed’s starting district. Other seeds begin in one of the
six archive districts and follow the default order from there. Each bookmark
keeps its gate number and question sequence when districts are added.

Every five gates mix three written cards with two generated puzzles. A full
circuit lasts 1,000 gates. All 600 cards appear before the deck reshuffles,
and all 24 puzzle families appear once per 60 gates. The first ten gates
sample six topics. Expect music, film, TV, games, the web, sports, science,
history, technology, wordplay, math and more.

## Progress and ratings

A correct answer saves the number of gates cleared for that seed in local
storage. Returning to the same site in the same browser resumes at the next
gate. A bookmark from the 148-card archive also keeps the gate number at
upgrade so the first expanded deck can defer cards you already cleared.
Clearing site data resets progress. If storage is unavailable, you can keep
playing in the current element.

Select **Thumbs up** or **Thumbs down** before or after solving. Choose the
same thumb to undo, or the other to switch. Ratings follow a question across
seeds without changing its place in the deck. They stay in this browser
unless you choose **Export** and share the downloaded file.

**Export** downloads `atlas-quest-ratings.json` with the latest vote for each
rated question, its ID, prompt, category, puzzle family, timestamp, seed and
zero-based gate index. An optional `legacy` field records the upgrade offset.
The answer stays blank until you solve the rated question. Use the
[editorial index](REFERENCES.md) to find a written card by ID. No account
or network connection is needed.

## Controls

```js
const quest = document.querySelector("atlas-quest");
quest.pause();
quest.seed = "solstice";
quest.speed = 1.5;
quest.play();
console.log(quest.gatesCleared);
```

The default seed is `1996`. Speed ranges from 0 to 8 and defaults to 1.
At zero, motion stops and **Go to gate** (**Go to gutter** in Panel Break)
lets you play manually. With
reduced motion, the game goes straight to each challenge unless you set
`motion="allow"`. The boolean `paused` attribute suspends motion and
game input. Remove it or call `play()` to resume.

The shared runtime also supports `fps`, `fullscreen` and `keepalive`.
Offscreen and hidden scenes suspend by default. The canvas resolution
stays bounded in fullscreen while the controls and
text scale with the element.

Licensed under MIT. Copyright 2026 Steven Partridge.

## Optional host storage

Set `game.storage` before insertion to supply synchronous `getItem`,
`setItem` and `removeItem` methods. Throw on failure. Omit this property for
browser storage. The host handles network confirmation and synchronization.

This covers both gate bookmarks and ratings. Import `bookmarkKey`,
`legacyBookmarkKey`, `parseBookmark`, `FEEDBACK_KEY` and `parseRatings` from
`@screenjoy/atlas-quest/saves`. For a reproducible question, import
`question` from `@screenjoy/atlas-quest/questions`.
