# @screenjoy/pocket-golf

Play a seeded island tour at `/golf`, in the gallery, or on your own site. Each nine opens with a par 3, 4 and 5 in shuffled order and adds up to par 36. The course continues for as many holes as you like. Wind, green speed, slope and hazards vary with each hole. Sharing a hole preserves all of them.

Watch the windmill at Honeyhill, falling blossoms at Petal Falls, chalet smoke at Timber Sound, the lighthouse at Beacon Bay, seabirds at Palm Cove and the telescope at Moonrise. Each seed picks a starting island. Trees, buildings and ducks are decorative. A ball under a palm is still playable.

## Install and embed

```sh
npm install @screenjoy/pocket-golf@0.5.1
```

```js
import '@screenjoy/pocket-golf';
```

```html
<pocket-golf style="height:440px"></pocket-golf>
```

Play and save locally with the import above. The bare element resumes your last settled lie. Explicit course settings select a matching hole.

```html
<pocket-golf seed="2026" hole-index="0" style="height:440px"></pocket-golf>
```

**Optional host saves.** Set `storage` before inserting the element.
This example keeps the game in the current tab.

```js
const game = document.createElement("pocket-golf");
game.style.height = "440px";
game.storage = sessionStorage;
document.body.append(game);
```

For a database, use [`createStorage`](https://github.com/StevenPartridge/screenjoy/blob/main/docs/integration.md#host-saves)
with preloaded records and a single write function.

Import from your site's JavaScript entry point using a package-aware bundler. The import registers the element automatically. No React component, Screenjoy app route, external stylesheet, image assets, or manual setup call is required. The package owns generation, rendering, swing controls, putting, hole transitions, and browser scores. Its only dependency is `@screenjoy/runtime`, installed with it. Match the host element's size to the space on your site; all game styling lives in its shadow root.

Use `seed` for a repeatable course and `hole-index` for its starting hole. Both accept HTML attributes or the `seed` and `holeIndex` JavaScript properties. Changing either starts a new hole without clearing completed totals. Unlike the passive savers, Pocket Golf keeps its approved swing timing fixed and does not expose a `speed` attribute. Surrounding controls such as fullscreen, copying a link, or the feedback lab are optional host UI.

To reproduce a specific terrain from the gallery, also set `version` (`g1`, `g2`, `g3` or the default `g4`), `layout` (`mixed`, `straight`, `bend`, `dogleg` or `islands`) and `hazards` (`mixed`, `none`, `water` or `sand`). Layout and hazards default to `mixed`.

```html
<pocket-golf seed="greenskeeper" hole-index="4" version="g1" layout="dogleg" hazards="water"></pocket-golf>
```

The gallery and `/golf` share one saved game in this browser. Return without a link to resume the latest hole. A hole link reproduces its exact generator version, seed, index and settings. It resumes a matching saved hole and starts a different hole at the tee. Links never include your ball position or score. In free play, **Replay hole** returns to the tee. **New course** or **Play** starts fresh.

## Play a round

Open **Scorecard** on the trophy, choose **9 holes** or **18 holes**, then start from the selected tee. The standalone player also has shortcuts below the course. Free play is unlimited. In a scored round, restarting takes you back to the first tee of that round.

Open the card between shots to see the par and strokes for each hole. Circles mark scores under par and squares mark scores over par. **Out** totals the first nine and **In** totals the second nine. The running score counts finished holes, including penalties. On a replay, the **Best** row shows the holes from your lowest complete round and the card compares your pace through the same holes.

The final card stays available after the last putt. Choose **Replay course** to try again with identical holes, wind and greens. **Scorecard → Best rounds** lets you return to a course after playing others. The game keeps separate records for each round length, starting tee, seed, generator version, layout and hazard setting. A tie leaves the previous best intact.

## Play a hole

1. **Read the hole.** The flag panel shows the hole number, par and direct distance to the pin. The wind arrow points downwind. Pick a landing area on a long hole, or cut across the bend if you have enough carry.
2. **Pick a club.** The caddie suggests a club for your lie. Tap its name to see the bag. Each yardage is the maximum carry in still air from that surface. The driver rolls farthest, the 3 wood can skip water once at 75% power or higher, and the irons and wedges land progressively softer. The sand wedge has the best range from a bunker.
3. **Aim.** Tap the course or drag the amber reticle to set your direction and intended carry. The dots follow the projected flight in the wind. The line shows the roll to the small resting marker. Red warns of a penalty. You can grip beside the marker on a touchscreen.
4. **Swing.** Tap Swing, then tap at the gold mark on either pass to lock power. Tap in the green zone on the return for accuracy. The playfield and the button both work. A late power selection waits for the next pass. Missing the return cancels without a stroke. A perfect strike leaves a trail of gold sparks.
5. **Putt.** The camera closes in when the ball settles on the green. The grid arrows and the percentage show the direction and steepness of the downhill slope. Drag to aim, or use the two arrow buttons to turn the putter one degree at a time. The pace slider sets how far the ball would roll on a flat, medium-speed green. The curved guide accounts for slope and green speed. Adjust until the guide turns mint and the readout says **On line!** Tap Putt once to roll. There is no timing step on the green.

Water or out of bounds costs one penalty and returns the ball to its last lie. The rough shortens carry. Sand stops a landing immediately. The fringe slows a ball rolling off the green. Land on or roll through the turquoise chevrons for a burst of speed in your direction of travel. A shot can also fly over them.

With Swing or Putt focused, use arrow keys to aim and hold Shift for larger steps. C cycles clubs, Escape cancels a swing, and Enter or Space activates the focused button. A hole result stays on screen for 2.2 seconds. Next hole advances immediately. Hover or focus the trophy for holes played.

Classic `g1`–`g3` links and saved rounds keep the original four islands, fixed range per lie and three-click putting. Choose **New course** in the player or gallery to switch to the island tour.

The localStorage record `screenjoy:pocket-golf:progress:v1` holds the hole address, strokes, last settled ball position and any active scorecard. Refresh during a swing or flight to return to the previous lie. The game rebuilds the island and putting view when you resume. A penalty saves both strokes and the original lie. As soon as the ball drops, the saved round and the player URL move to the next tee, even during the celebration. On the last hole, they stay at the finished card. Completed course records are stored in `screenjoy:pocket-golf:bests:v1`.

Completed holes update `screenjoy:pocket-golf:score:v1`, containing cumulative score relative to par and holes played. An unfinished hole contributes nothing. A replay counts again only when you finish it. Invalid data is ignored. If storage is blocked, the app shows a notice and keeps scores in memory for this tab. Lab play leaves all three records alone. Simultaneous cross-tab writes are not merged atomically, and scores do not sync across devices.

Supports `seed`, `hole-index`, `version`, `layout` and `hazards`, the shared `fps`, `paused` and `motion` attributes, plus `play()`, `pause()` and `restart()`. Restart replays the current round or free-play hole without clearing lifetime totals or records. Reduced motion replaces the timed meter with Take shot, keeps the pace controls for tour putts, and resolves travel and view changes immediately. The result briefly remains visible before advancing. Pausing or hiding the page suspends that countdown. `motion="allow"` opts back into animation.

## Generation lab

Open `/golf/lab`. Use Next hole to sample the weighted mix or choose Straight, Gentle bend, Dogleg, or Islands. Hazards can be mixed, absent, water only, or sand only. Generate applies the controls; Next continues the settings of the hole currently on screen. Previous returns to recently viewed holes. Replay returns the current hole to its tee.

A hole address includes generator version, seed, index, requested shape and hazard mix. Copy hole link produces a URL that regenerates that address. Invalid or unsupported addresses produce a visible error. New sessions use Island tour (`g4`). Its generator picks a par, builds landing areas, and checks a route using the same wind, carry, roll and lie rules as the player. It makes at most 24 attempts before using a deterministic fallback. The lab labels fallbacks.

**Show a checked landing route** draws the resting positions of one safe approach. Try a shortcut or a different club to beat it. Use Original, Larger water, and Rough buffer to compare the three classic versions. These share base geometry, with different bunker, lake and shoreline rules.

Feedback has an overall verdict, optional tags and notes. Save feedback retains the exact address, a geometry fingerprint, terrain counts, and current ball/last-shot details. Draft notes stay attached to their hole while browsing within the tab. Saved feedback survives reloads. Copy feedback formats a report for the conversation; Export JSON downloads all saved records. Exports can include seeds, timestamps and free-text notes. Review them before sharing. Nothing is sent automatically. In the gallery, **About → Clear saved data** removes saved games and lab feedback for that site. Storage failure leaves records in the tab with a visible export reminder; clipboard failure exposes selectable text.

The Lab refreshes saved notes across tabs and reads the latest list before each save or export. Browsers with Web Locks serialize simultaneous saves and clears. In browsers without Web Locks, save in one tab at a time to avoid simultaneous writes. Clearing saved data leaves unsaved drafts in their current tab.

The lab holds completed holes for review rather than automatically advancing. It continues to support the shared fullscreen control. Set `review` before connecting the element to isolate lab scores from saved play.

```js
import { registerPocketGolf } from '@screenjoy/pocket-golf/element';
registerPocketGolf();
const golf = document.querySelector('pocket-golf');
golf.startCourse({ seed: 'greenskeeper', index: 12, layout: 'dogleg', hazards: 'water' });
const state = golf.getSnapshot();
```

A bare element resumes the latest round. Explicit attributes only restore a matching address. `resumeCourse(fallbackSettings, address?)` resumes the latest round or opens a specific hole link. It uses the fallback settings when neither a saved round nor a link is present. An invalid link returns `false` and leaves the game untouched. `startCourse(settings)` always starts at the tee. Calling it before connection lets a browser source open a configured course without replacing a saved round until play begins. `loadHole(hole)` copies supplied geometry and skips progress saving for that custom hole.

`selectedClub` returns the current club name, `Putter` on the green, or `null` on a classic course. While aiming off the green, `selectClub(name)` accepts `Driver`, `3 wood`, `5 iron`, `8 iron`, `Pitching wedge` or `Sand wedge` and returns whether it succeeded.

`startRound(9)` and `startRound(18)` start from the current tee. Pass optional course settings as the second argument to choose a different start. `showScorecard()` opens the in-game card, and `replayRound()` resets the same attempt. `getRound()` returns `null` in free play or a copy of the round with its starting address, length, pars, completed scores, stroke total, score to par, completion status and best card. A negative `vsBest` means you're ahead, and `null` means there's no comparison yet. The finished round also includes the previous best.

`getSnapshot()` returns a copy of the ball and last shot, including the club on tour holes. `getTotals()` returns `{ version, score, holes }`. Check `scoreSaved` and `progressSaved` for browser persistence. `holeAddress` exposes the current replay address. The element emits `holechange` with `{ address, settings }`, `progresschange` with `{ address, saved }` for the next resume point and `scorechange` with `{ version, score, holes, saved }`. `review` holds the completion screen and `show-route` displays the checked approach route.

The package depends only on `@screenjoy/runtime`. `course.ts` owns terrain queries and the deterministic shot calculation. `generator.ts` routes versioned requests to the preserved `generator-v1.ts`, hazard tuning in `generator-v2.ts`, rough shoreline rules in `generator-v3.ts`, or the island tour in `generator-v4.ts`. `clubs.ts` describes club behavior and `caddie.ts` owns club, wind and putting controls. `scores.ts` owns saved totals and result names. `reviews.ts` owns feedback serialization.

`island.ts` projects the 256-unit square onto the screen and inverts that projection for aiming. It paints and caches the scenery for the current view using the course geometry and the artwork in `illustration.ts`. `playfield.ts` draws the guide, ball and shot effects. `controls.ts` sizes the controls to their container. The opening animation settles after a few seconds. Resizing and fullscreen preserve world coordinates.

## Installation notes

Use a bundler such as Vite to resolve the npm import. The package is ESM and
ships TypeScript declarations. For server rendering, register on the client
after mount. Give the element explicit dimensions. The root entry registers
the custom element; `/element` exposes manual registration.

`paused` is a boolean HTML attribute: `paused="false"` still pauses. Remove it
or set the property to `false`. The runtime respects reduced motion and pauses
when offscreen or the document is hidden. `motion="allow"` explicitly overrides
reduced motion; leave it unset by default.

Licensed under MIT. Copyright 2026 Steven Partridge.

## Optional host storage

Set `game.storage` before insertion to supply synchronous `getItem`,
`setItem` and `removeItem` methods. Throw on failure. Omit this property for
browser storage. The host handles network confirmation and synchronization.

The same provider handles progress, lifetime totals and best rounds.
Import `PROGRESS_STORAGE_KEY`, `SCORE_STORAGE_KEY`, `BEST_ROUNDS_KEY`,
`parseProgress`, `parseTotals`, `parseRound`, `roundFinished` and
`settingsFromAddress` from `@screenjoy/pocket-golf/saves`. Check each
card in the JSON array of best rounds with `parseRound` and `roundFinished`.
