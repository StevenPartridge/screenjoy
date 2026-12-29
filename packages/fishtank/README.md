# @screenjoy/fishtank

A sunlit reef channel in one Three.js custom element. A selection of seven
species swims between sea fans, branching corals and beds of anemones. Look
for a shoal of juveniles or watch the sand for a waving crab and a clam that opens to
reveal a pearl. Tap the water to feed the fish.

Each seed picks the species mix, sizes, palettes, flank markings, shoals and
starting positions as well as reef growth and swimming routes. Call
`tank.regenerate()` for another scene or `tank.regenerate("moon")` to revisit a
specific one. The opening composition works as a still scene for reduced
motion. The channel narrows on phones and
widens in panoramic windows while the fish keep their proportions.

```sh
npm install @screenjoy/fishtank@0.5.1
```

```js
// Bundler entry, such as src/main.js
import "@screenjoy/fishtank";
```

```html
<fish-tank style="height:360px"></fish-tank>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<fish-tank seed="728" population="11" speed="0.8" style="height:360px"></fish-tank>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

Give the element a width and height. It pauses when hidden or offscreen and
honors reduced-motion preferences by default.

## Attributes

- `seed`: any deterministic scene seed
- `speed`: current and swimming speed from `0` (stop) to `8` (default `0.8`)
- `population`: number of fish from `4` to `18`
- `fps`: animation target from `12` to `60`
- `paused`: pauses the aquarium while present
- `keepalive`: keeps playback active in hidden or offscreen browser sources
- `fullscreen`: uses the fullscreen rendering budget for a browser source
- `motion="allow"`: keeps moving when reduced motion is enabled

## Feeding

Tap or click the water to drop food. Up to two nearby fish at a time pick
separate pellets, turn toward them and open their jaws as they close in.
Each pellet disappears on contact with a mouth or when it reaches the sand.
For a keyboard-accessible control, call `feed()` from a button.

```js
document.querySelector("fish-tank").feed();
```

`feed(x, y)` accepts normalized element coordinates from `0` to `1`. The default
is near the surface center. Meals are rate-limited and the scene keeps at most
24 pellets; uneaten food disappears at the sand. Feeding is disabled while paused.

## Rendering

The reef grows into one indexed mesh. Shaders animate the fronds, suspended
particles, surface ripples and sunbeams. The same moving caustics cross the
sand, coral and scales. A travelling wave bends each fish from its shoulders
to its tail as it accelerates, glides and banks. Bubbles, food and fish shadows
use instanced geometry.

Embedded canvases render up to 1280 × 800, with the shared runtime's 1080p
fullscreen budget. Resizing preserves the simulation and any uneaten pellets.
Seed and population changes rebuild the scene. Disconnection releases scene
and model resources. If a model fails to load, its procedural counterpart
takes its place.

## Editing the fish in Blender

The source models live in `models/`:

- `angel.glb`
- `tang.glb`
- `clown.glb`
- `butterfly.glb`
- `mint.glb`
- `ruby.glb`
- `tetra.glb`

Import any file with Blender's **File → Import → glTF 2.0** command. Blender
handles the glTF Y-up conversion automatically; in the exported model, each
fish faces `+X`.

You can freely change meshes, topology, materials, markings, and object counts.
Keep these animation nodes and their pivots:

- `Tail` — origin at the tail/body joint
- `FinPectoralL` — origin at the left fin root
- `FinPectoralR` — origin at the right fin root

They may be Blender empties or ordinary object parents; the runtime only relies
on their exact names and transform pivots, not a specific Three.js node class.

`FinDorsal` and `FinVentral` are optional animated parts. Put the origin of
the optional `Mouth` node at the lip opening for precise feeding. Fish without
it use a fallback point 0.83 units forward of the root.

The supplied models carry a `modelVersion` custom property of `3` on their
roots. It enables the body wave and underwater light on standard materials.
Material names ending in `Scales` also receive scale highlights. Custom fish
without that property still use the named joints for tail and fin motion.
The supplied roots also have `reefVariants` enabled. This allows seeded
pigments on `Body` and fin meshes named `*Membrane`, extra flank markings
and mouth animation. Remove that property to preserve custom colors and rigging.

Export the edited root and its children as **glTF Binary (.glb)** over the same
file in `models/`. The regular package build copies those source assets into
`dist/models/` without regenerating them:

```bash
npm run build --workspace=@screenjoy/fishtank
```

To intentionally restore every starter model from the code-native model
factory, run:

```bash
npm run export:starter-models --workspace=@screenjoy/fishtank
```

That reset command overwrites all seven source GLBs in `models/`.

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

## Browser playback

The expanded speed range, `keepalive` and `fullscreen` apply to version 0.2.0+
and hosted playback. See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).
