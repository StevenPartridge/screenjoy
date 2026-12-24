# @screenjoy/game-of-life

Watch four fluorescent colonies grow, collide and trade colors on a wrapping
grid. One bright nucleus marks one live cell. Adjacent cells share a membrane,
older cells develop a ring, and empty shells fade over 16 generations.

The simulation uses Conway's B3/S23 rules. A cell is born with three live
neighbors and survives with two or three. A newborn takes the majority color
of its three parents. If all three have different colors, it takes the fourth.
Only the live cells count toward survival and cycle detection.

## Install

```sh
npm install @screenjoy/game-of-life@0.2.1
```

```js
import "@screenjoy/game-of-life";
```

```html
<game-of-life
  seed="1970"
  speed="1"
  density="0.28"
  style="width: 100%; height: 360px;"
></game-of-life>
```

Give the element explicit dimensions. The same seed, density and grid size
reproduce the starting colony. The grid adapts to the element's dimensions.
Use a bundler such as Vite to resolve the ESM import. For server rendering,
register on the client after mount. The root entry registers the custom
element. The `/element` entry exposes `registerGameOfLife()` for manual
registration. Both entries ship TypeScript declarations.

## Explore the colony

- **Click or tap** an open patch to send a glider toward the middle. Try
  launching two from opposite corners. They move entirely by Conway's rules.
- **Drag** with a mouse or pen to draw live cells. **Shift-drag** to erase.
- **Shift-click** to toggle one cell. Pause first to build a precise pattern,
  then resume to see what survives.

Editing leaves the generation and seed intact and restarts cycle detection.
Edits last until the grid resets. Touch scrolling remains available.

Where space permits, the strip below the grid shows the generation, current
population and a graph of the last 96 population counts. The colored line
along its top shows each lineage's share of the living cells.

## Playback

Set `seed` or call `regenerate(seed)` for another colony. The initial
`density` ranges from 0.12 to 0.48. At `speed="1"` the simulation targets
4.5 generations per second. Use `fps` (12–60, default 30) to set the target
frame rate independently of the generation speed.

Between generations, membranes blend and nuclei grow or shrink toward
the next state. The counters and population graph track completed steps.
Pause or set `speed="0"` to inspect the current generation exactly.
At speeds that advance at least one generation per requested frame, the
renderer shows the latest complete board directly.

Once a colony settles, becomes too sparse, repeats or reaches 1,200
generations, playback advances to the next seed. Automatic restarts update
the `seed` attribute and emit a bubbling `seedchange` event with the new
numeric seed in `event.detail.seed`.

Call `pause()` and `play()` or use the `paused` property. The HTML attribute
is boolean, so `paused="false"` still pauses. Remove the attribute to resume.
The runtime pauses when offscreen, when the document is hidden and when
the viewer prefers reduced motion. Use `motion="allow"` only to explicitly
override reduced motion.

## Browser playback

Version 0.2.0+ includes the fluorescent renderer and direct editing.
It supports `speed="0"` (stop) through `speed="8"`, plus the `keepalive` and
`fullscreen` boolean attributes.
See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).

Licensed under MIT. Copyright 2026 Steven Partridge.
