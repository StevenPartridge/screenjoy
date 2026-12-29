# @screenjoy/game-of-life

A wrapping colony you can watch, paint and step through. Start with Conway's
Game of Life under a fluorescent microscope, or try a garden of flowers,
faceted crystals, a circuit board or flowing contours.

## Install

```sh
npm install @screenjoy/game-of-life@0.5.2
```

```js
import "@screenjoy/game-of-life";
```

```html
<game-of-life style="height:360px"></game-of-life>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<game-of-life seed="1970" stats="off" style="height:360px"></game-of-life>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

Use a bundler such as Vite to resolve the import. Register on the client
after mount for server rendering. The root entry registers the element.
The `/element` entry exports `registerGameOfLife()` for manual registration.
Both entries ship TypeScript declarations.

## Pick a look

Try a quiet background that varies on each mount.
Pin any attributes you care about and let `randomize` fill the rest.

```html
<game-of-life randomize speed="0.6" stats="off" style="height: 360px"></game-of-life>
```

Or specify the entire composition.

```html
<game-of-life rule="waves" lens="silk" palette="lagoon" pattern="mirror"
  scale="fine" seed="118" density="0.28" speed="0.9" trails="long"
  stats="off" style="height: 360px"></game-of-life>
```

| Setting | Default | Options |
| --- | --- | --- |
| `rule` | `conway` | See the seven rules below |
| `lens` | `microscope` | `microscope`, `garden`, `crystal`, `circuit`, `silk` |
| `palette` | `neon` | `neon`, `lagoon`, `ember`, `orchid`, `meadow`, `sorbet`, `polar`, `porcelain`, `poppy`, `ink` |
| `pattern` | `scatter` | `scatter`, `mirror`, `rosette`, `islands`, `rings` |
| `scale` | `classic` | `classic`, `fine` for more cells, `bold` for larger ones |
| `trails` | `long` | `long` (16 turns), `short` (5 turns), `off` |
| `stats` | `on` | `on` or `off` |
| `density` | `0.28` | 0.12–0.48, the starting fill probability before shaping |
| `seed` | `1970` | A number or text |
| `speed` | `1` | 0–8, with 4.5 generations per second at 1× |

`randomize` chooses a seed, rule, starting pattern, lens, palette, cell
size, density, speed and trails once. Read the resulting attributes to
save the combination. The same setup and grid size reproduce the same
starting colony. Resizing rebuilds the grid. Changing the lens, palette,
stats or trails preserves the current board, including edits.

In the gallery, **Shuffle Life** changes the rule, palette, lens and
pattern every time. **Undo** goes back to the previous setup. **New seed**
keeps the other choices. Shares open from the start of the selected setup.
The `/settings` entry exports `choices`, `rules`, `palettes` and
`shuffleLife(previousSettings)` for hosts that want their own controls.

## Explore the colony

| Rule | Birth and survival |
| --- | --- |
| `conway` | Three neighbors give birth. Two or three keep a cell alive. |
| `highlife` | Conway with an extra birth at six neighbors. Tap an open patch to plant a replicator and watch it double in 12 steps. |
| `maze` | Three give birth. One to five keep corridor walls alive. |
| `day-night` | Birth at 3, 6, 7 or 8. Survival at 3, 4, 6, 7 or 8. The same rule works with live and dead exchanged. |
| `seeds` | Two neighbors give birth. Every live cell dies on the next step. |
| `brain` | Brian's Brain fires at two active neighbors and then rests for one step. |
| `waves` | A Greenberg–Hastings model with eight neighbors. One or more excited cells trigger a pulse followed by six resting steps. |

All rules count only live neighbors, including across the edges. The
[LifeWiki rule list](https://conwaylife.com/wiki/List_of_Life-like_cellular_automata)
and [Carnegie Mellon's introduction to Greenberg–Hastings](https://magazine.mcs.cmu.edu/math/2018-2/greenberg-hastings-cellular-automation/)
give more background.

- **Click or tap** to plant a pattern. Try launching Conway gliders from
  opposite corners or starting a pulse in Brian's Brain.
- **Drag** with a mouse or pen to paint live cells. **Shift-drag** to erase.
- **Shift-click** to toggle one cell. Pause, draw, then choose **Step** or
  call `step()` to advance one generation without resuming.

Editing keeps the generation and seed and restarts cycle detection.
Edits last until the grid resets. In the microscope, one nucleus marks
each live cell. A newborn inherits the most common parent dye. Three
different parents give it the fourth dye. Silk maps recent activity to
contours instead. Where space permits, the readout shows the generation,
population, shares of the four lineages and the last 96 population counts.

## Playback

Set `seed` or call `regenerate(seed)` for another colony. Use `fps`
(12–60, default 30) to set the target frame rate independently of speed.
Pause or set `speed="0"` to see a completed generation. When a colony
settles, becomes too sparse, repeats or reaches 1,200 generations, the
element advances to the next seed. Automatic restarts update the `seed`
attribute and emit a bubbling `seedchange` event with the new numeric
seed in `event.detail.seed`.

Call `pause()` and `play()` or use the `paused` property. The HTML attribute
is boolean, so `paused="false"` still pauses. Remove the attribute to resume.
The runtime pauses when offscreen, when the document is hidden and when
the viewer prefers reduced motion. Use `motion="allow"` only to explicitly
override reduced motion. For `keepalive` and `fullscreen`, see the
[browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).

Licensed under MIT. Copyright 2026 Steven Partridge.
