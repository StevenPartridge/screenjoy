# @screenjoy/pocket-golf

Play a round of miniature golf across four illustrated islands. Start at `/golf`, choose Pocket Golf in the gallery, or embed the game on your own site. The generation lab at `/golf/lab` uses the same aiming, swing, ball flight, and putting controls.

Look for the revolving sails at Honeyhill, falling blossoms at Petal Falls, chalet smoke at Timber Sound, and a lighthouse at Beacon Bay. Each seed picks a starting island. Each new hole moves to the next island. Sharing a hole preserves the course and scenery. Trees, buildings and ducks are decorative. You can play from the rough beneath a tree.

## Install and embed

```sh
npm install @screenjoy/pocket-golf@0.2.1
```

```js
import '@screenjoy/pocket-golf';
```

```html
<pocket-golf
  seed="2026"
  hole-index="0"
  style="width: 100%; aspect-ratio: 1;"
></pocket-golf>
```

Import from your site's JavaScript entry point using a package-aware bundler. The import registers the element automatically. No React component, Screenjoy app route, external stylesheet, image assets, or manual setup call is required. The package owns generation, rendering, swing controls, putting, hole transitions, and browser scores. Its only dependency is `@screenjoy/runtime`, installed with it. Match the host element's size to the space on your site; all game styling lives in its shadow root.

Use `seed` for a repeatable course and `hole-index` for its starting hole. Both accept HTML attributes or the `seed` and `holeIndex` JavaScript properties. Changing either starts a new hole without clearing completed totals. Unlike the passive savers, Pocket Golf keeps its approved swing timing fixed and does not expose a `speed` attribute. Surrounding controls such as fullscreen, copying a link, or the feedback lab are optional host UI.

To reproduce a specific terrain from the gallery, also set `version` (`g1`, `g2` or the default `g3`), `layout` (`mixed`, `straight`, `bend`, `dogleg` or `islands`) and `hazards` (`mixed`, `none`, `water` or `sand`). Layout and hazards default to `mixed`.

```html
<pocket-golf seed="greenskeeper" hole-index="4" version="g1" layout="dogleg" hazards="water"></pocket-golf>
```

The gallery and `/golf` share one saved round in this browser. Return without a link to resume the latest hole. A hole link reproduces its exact generator version, seed, index and settings. It resumes a matching saved hole and starts a different hole at the tee. Links never include your ball position or score. **Replay hole** returns to the tee, and **New course** or **Play** starts fresh.

## Play a hole

1. **Aim.** Tap or click the terrain, or drag the amber marker. On touchscreens, grab just beside the marker to keep it visible. The large ring marks carry and the small ring marks predicted rest. A red marker warns of water or out of bounds. Dragging also shows the predicted result in the control bar. On the green, aim for the stopping point.
2. **Set power.** Press Swing or Putt. Watch the white needle and tap at the gold marker on either pass. The needle starts at the accuracy centerline. Power stays at zero through the green zone, then rises from 0–100% beyond it. The meter keeps bouncing until you choose power.
3. **Set accuracy.** Tap in the green zone on the return. A late power selection waits for the next accuracy pass. Mistiming adds a small directional error. Missing the pass cancels without a stroke.

You can tap the playfield or the button for both timing steps. With the Swing or Putt button focused, use the arrow keys to fine-tune aim, hold Shift for larger steps, or press Escape to cancel a swing. Enter and Space activate the focused button.

Water or out of bounds costs one penalty and returns the ball to its pre-shot position. Sand stops the ball and reduces the next shot's range. Putts can leave the green. Sinking a shot displays a result such as “Birdie · -1” for 2.2 seconds, then fades into the next generated hole. Next hole can advance immediately. The sequence retains its generator version and settings. Hover or focus the score to see completed holes.

The localStorage record `screenjoy:pocket-golf:progress:v1` holds the hole address, strokes and last settled ball position. Refresh during a swing or flight to return to the previous lie. The game rebuilds the island and putting view when you resume. A penalty saves both strokes and the original lie. As soon as the ball drops, the saved round and the player URL move to the next tee, even during the celebration.

Completed holes update `screenjoy:pocket-golf:score:v1`, containing cumulative score relative to par and holes played. An unfinished hole contributes nothing. A replay counts again only when you finish it. Invalid data is ignored. If storage is blocked, the app shows a notice and keeps the round and totals in memory for this tab. Lab play leaves both records alone. Simultaneous cross-tab writes are not merged atomically, and scores do not sync across devices.

Supports `seed`, `hole-index`, `version`, `layout` and `hazards`, the shared `fps`, `paused` and `motion` attributes, plus `play()`, `pause()` and `restart()`. Restart replays the hole without clearing completed totals. Reduced motion replaces the timed meter with Take shot and resolves travel and view changes immediately. The result briefly remains visible before advancing. Pausing or hiding the page suspends that countdown. `motion="allow"` opts back into animation.

## Generation lab

Open `/golf/lab`. Use Next hole to sample the weighted mix or choose Straight, Gentle bend, Dogleg, or Islands. Hazards can be mixed, absent, water only, or sand only. Generate applies the controls; Next continues the settings of the hole currently on screen. Previous returns to recently viewed holes. Replay returns the current hole to its tee.

A hole address includes generator version, seed, index, requested shape and hazard mix. Copy hole link produces a URL that regenerates that address. Invalid or unsupported addresses produce a visible error. New sessions use `g3`, which retains g2's green-side bunkers and larger lakes, gives fairway priority over water, and cuts a rounded rough bank into overlapping water. The bank expands fairway outlines by four world units and uses the same terrain query for rendering and ball contact. Sand placement is unchanged. Use Original, Larger water, and Rough buffer to compare versions for the same seed and index. All retain the same tee, fairway, green, cup and par. Released generator versions remain reproducible; subsequent changes should use a new version.

Every generated candidate is checked for safe approach landings using the actual shot simulation. The base generator retries at most 24 times, then uses a deterministic safe fallback. The g2 hazard pass makes bounded placement attempts and retains the original hazards if a safe replacement does not fit. The lab labels fallbacks. Par is the checked number of approach shots plus two putts, bounded to 3–5. Show a checked landing route draws the validator's resting positions; it is one safe route, not a mandatory path or optimal solution.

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

`getSnapshot()` returns a copy of the ball and last shot. `getTotals()` returns `{ version, score, holes }`. Check `scoreSaved` and `progressSaved` for browser persistence. `holeAddress` exposes the current replay address. The element emits `holechange` with `{ address, settings }`, `progresschange` with `{ address, saved }` for the next resume point and `scorechange` with `{ version, score, holes, saved }`. `review` holds the completion screen and `show-route` displays the checked approach route. Calling `restart()` replays whichever hole is loaded.

The package depends only on `@screenjoy/runtime`. `course.ts` owns terrain queries and the deterministic shot calculation. `generator.ts` routes versioned requests to the preserved `generator-v1.ts`, hazard tuning in `generator-v2.ts`, or rough shoreline rules in `generator-v3.ts`. `scores.ts` owns saved totals and result names. `reviews.ts` owns feedback serialization.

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
