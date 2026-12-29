# @screenjoy/atlas-quest

Walk through an illuminated archive, follow a spark around a neon circuit
or ride a night train through snowy mountains.
Each gate asks a question. Take as long as you like, open a hint or try
another answer. A correct choice opens the way and reveals an explanation.

Use a bundler such as Vite to resolve the package import.

```sh
npm install @screenjoy/atlas-quest@0.5.1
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
you enter the next of eight districts. The default route starts in the
Celestial Library. It visits the Hanging Gardens, Violet Observatory,
Sunken Palace, Ember Spires and Aurora Cloister, then reaches Pulse Circuit
at gate 61 and Midnight Express at gate 71. Gate 81 begins another lap.

Use `seed="1930"` to board **Midnight Express**. Walk through the sleeper,
dining car, greenhouse, aquarium, mail van, cinema, ballroom, clockmaker’s
workshop, observation dome and engine. Each exit has one untimed question.
Look through the round window for a glimpse of what’s ahead. A correct
answer punches your ticket and saves your progress. Read the explanation
and choose when to enter the next car. The engine opens onto the Celestial
Library on this route.

The train loads its WebP artwork from the package as you approach each car.
Keep the emitted assets alongside the app when hosting offline. The gallery’s
standalone HTML download embeds all twelve images.

Use `seed="1982"` to start in **Pulse Circuit**. The spark stops at a gap
before each orange diamond. Solve the question to draw the missing rails,
then choose **Ride the pulse** when you’re ready. After ten signals the
route enters the Celestial Library. On this seed the train follows the
Aurora Cloister and returns to Pulse Circuit. Each seed keeps its own bookmark.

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
At zero, motion stops and **Go to gate** lets you play manually. With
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
