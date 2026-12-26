# @screenjoy/atlas-quest

Walk through a never-ending archive of illuminated books, sky bridges and
celestial instruments. Each gate asks a question. Take as long as you like,
open a hint or try another answer. A correct choice opens the doors and
reveals an explanation. Choose **Pass through** when you’re ready to walk on.

Use a bundler such as Vite to resolve the package import.

```sh
npm install @screenjoy/atlas-quest@0.5.0
```

```js
import "@screenjoy/atlas-quest";
```

```html
<atlas-quest seed="1996" speed="1" style="width:100%;height:420px"></atlas-quest>
```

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
the doors open onto the next of six districts. The default route starts
in the Celestial Library and reaches the Hanging Gardens at gate 11.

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
Offscreen and hidden scenes suspend by default. The pixel-art renderer
retains a bounded canvas resolution in fullscreen while the controls and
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
