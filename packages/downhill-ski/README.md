# @screenjoy/downhill-ski

Powder Run is a downhill arcade game and autoplaying screensaver. Carve past
snow-covered firs, ride the kickers and watch for a hungry yeti after 2,000 m.
The chase camera, mountain panoramas, skier and powder are drawn with Canvas 2D.
The only dependency is `@screenjoy/runtime`.

## Install

```bash
npm install @screenjoy/downhill-ski@0.5.1
```

```js
import "@screenjoy/downhill-ski";
```

```html
<downhill-ski style="height:360px"></downhill-ski>
```

Play and save locally with the import above. A seed repeats the course. Each mode keeps its own best score.

```html
<downhill-ski seed="1991" mode="slalom" style="height:360px"></downhill-ski>
```

**Optional host saves.** Set `storage` before inserting the element.
This example keeps the game in the current tab.

```js
const game = document.createElement("downhill-ski");
game.style.height = "360px";
game.storage = sessionStorage;
document.body.append(game);
```

For a database, use [`createStorage`](https://github.com/StevenPartridge/screenjoy/blob/main/docs/integration.md#host-saves)
with preloaded records and a single write function.

Give the element a sized container or explicit dimensions. The root ESM entry
registers the element. To register it manually, import `registerDownhillSki`
from `@screenjoy/downhill-ski/element` and call it on the client after mount.
Use a bundler such as Vite for npm imports. TypeScript declarations are included.

## Choose a run

| Mode | Terrain and objective |
| --- | --- |
| `free-ride` | Weave through sunset glades, dodge rocks, dogs and other skiers, and catch air. |
| `slalom` | Follow the numbered flags in daylight. Cross between each pair to score. |
| `freestyle` | Line up with the yellow chevrons and land rotations under a violet sky. |
| `tree-slalom` | Race through tighter gates among the trees under the aurora. |

Each run starts on autopilot. Mouse movement alone leaves it running until you
click. Autopilot returns after 4.5 seconds without input. The results screen
starts a new run after ten seconds. Only the highest whole-point score in
each mode carries over between runs and seeds. Every visit starts a fresh run.
Scores stay in this browser under `screenjoy:powder-run:<mode>`. If local
storage is blocked, the element keeps its best scores until you leave.

## Play

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Carve | Left / Right or A / D | Click or tap to take over, then steer left or right of center. Drag on touchscreens. |
| Brake or tuck | Up / Down or W / S | Move toward the top to brake or the bottom to tuck. |
| Jump and spin | Space | Click or tap. |
| Restart | R, or Enter / Space on the results screen | Click or tap the results screen. |

Focus the element for keyboard play. Use **Space**, a click or a tap for each
jump input. A jump starts a 360° spin and the skier lines up the landing for
you. Follow the cue below the skier.

- **JUMP** warns of an obstacle on your line up to 1.2 seconds ahead.
- **720°** means another press adds a second spin. The gold bar shows how
  much time is left, about a second on a regular jump. Each spin earns 400
  points on landing.
- **NEXT JUMP** appears in the final 0.65 seconds of airtime. Press once to
  queue another jump when you touch down. **JUMP QUEUED** confirms it.

Yellow ramps and blue-marked moguls launch you automatically. Press during
the **360°** cue to add a spin. A ramp also boosts an early jump if you reach
the lip within half a second of takeoff. Keep steering throughout the jump.

## Playback

- `seed` sets the course seed and defaults to `1991`.
- `mode` selects a run and defaults to `free-ride`.
- `speed` sets the playback multiplier, with `1` as the default.
- `fps` requests 12–60 frames per second and defaults to 30.
- `paused` pauses playback. As a boolean HTML attribute, even `paused="false"`
  pauses. Remove the attribute or set the property to `false` to resume.
- The runtime respects reduced motion by default. Use `motion="allow"` for an
  explicit override. Offscreen and hidden scenes normally pause.
- Call `restart(seed?)`, `play()` or `pause()` on the element to control a run.

Version 0.2.0+ and hosted browser sources support `speed="0"` (stop) through
`speed="8"`, `keepalive` for background playback, and `fullscreen` for higher
rendering resolution. See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).

Licensed under MIT. Copyright 2026 Steven Partridge.

## Optional host storage

Set `game.storage` before insertion to supply synchronous `getItem`,
`setItem` and `removeItem` methods. Throw on failure. Omit this property for
browser storage. The host handles network confirmation and synchronization.

Read mode keys and validate stored integers with `recordKey(mode)` and
`parseRecord(raw)` from `@screenjoy/downhill-ski/saves`. Each new high
score may trigger a write, so batch network updates in the host.
