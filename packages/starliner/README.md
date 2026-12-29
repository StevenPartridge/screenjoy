# Starliner

A window seat in your quarters aboard a starliner. Put a hot drink beside your journals and watch the ship cross interstellar space or settle into a quiet orbit.

```sh
npm install @screenjoy/starliner@0.5.1
```

```js
// Bundler entry, such as src/main.js
import "@screenjoy/starliner";
```

```html
<star-liner style="height:520px"></star-liner>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<star-liner seed="2026" mode="cruise" style="height:520px"></star-liner>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

## Two views from the same seat

**Warp** (`mode="ftl"`, the default) takes you through interstellar space. Close streaks overtake distant points of light, and long clouds of luminous gas follow the flight axis. A forward seat sees stars spread outward. An aft seat sees them converge. In a side window, they sweep across the glass. The planet, moons, and local sun are out of sight.

**Orbit** (`mode="cruise"`) keeps the stars steady. With seed `2026`, watch the moons pass in front of the rings and disappear behind the planet. As the sun slips into eclipse, the glare on the glass and the reflection on the walnut handrail fade together. Try seed `42` to follow a companion ship over an ocean world. Look for city lights tracing the coastlines on the night side.

Switch modes with the same element to keep your seat. On departure the planetary system recedes before the stars stretch into trails. On arrival the trails subside before the planet comes into view. Changing modes while paused, at zero speed, or with reduced motion active shows the selected view immediately without advancing time.

## Window seats

The default seat, `2026`, looks aft past a luminous engine through an oval of brushed titanium. Seat `11` looks aft into open space. Seat `19` travels with an asteroid tow. Each seed fixes the cabin material, window shape, camera, starfield, pace, planetary system, and nearby structures.

A seat can have any of five exterior views.

- Open stars, with no ship hardware in the foreground.
- A nacelle with glowing ribs and a support pylon, fixed relative to the cabin.
- A view across terraced hull decks with lit passenger windows.
- A companion ship keeping pace in the convoy.
- A rare asteroid tow, with two small tugs and slowly rotating cargo.

Attached structures stay fixed while companions drift slowly within a bounded area. Ship geometry follows the flight axis, so viewing angles change both the star motion and the exterior silhouette. In this fictional setting, convoy ships and asteroid tows share the liner's FTL corridor. No objects dart toward the passenger or interrupt the flight.

## Playback

| Attribute | Default | Behavior |
| --- | --- | --- |
| `seed` | `2026` | String or number selecting a reproducible seat |
| `mode` | `ftl` | `cruise` or `ftl`, with a gradual transition during animation |
| `speed` | `1` | Multiplier from 0 to 8 since 0.2.0 |
| `fps` | `30` | Shared runtime frame limit, from 12 to 60 |
| `paused` | absent | Boolean attribute that freezes the view |
| `motion` | absent | Set to `allow` to override reduced-motion preferences |

`speed`, `mode`, `fps`, and `paused` also support property assignment. Use `regenerate(seed?)`, `pause()`, and `play()` from JavaScript. Resizing preserves flight progress.

The collection’s **Copy seat link** preserves the seed, mode, and speed. Opening the link starts that seat at the beginning of its flight. Existing links keep their camera, cabin, starfield, and exterior assignments.

Starliner draws everything in Canvas 2D without external assets or network requests. The cabin, attached structures, and sky layers are generated as needed and cached until resize or regeneration. The shared runtime drives the steam, reflections, orbital motion, and stellar flight.

Import `@screenjoy/starliner/element` for manual registration with `registerStarliner()`. The package entry registers `<star-liner>` automatically.

## Installation notes

Use a bundler such as Vite to resolve the npm import. The package is ESM and
ships TypeScript declarations. For server rendering, register on the client
after mount. Give the element explicit dimensions.

Because `paused` is a boolean HTML attribute, `paused="false"` still pauses. Remove it
or set the property to `false`. The runtime respects reduced motion and pauses
when offscreen or the document is hidden. Use `keepalive` to bypass the visibility
checks for a browser source. Only `motion="allow"` overrides reduced motion.

Licensed under MIT. Copyright 2026 Steven Partridge.

## Browser playback

Version 0.2.0+ and hosted browser sources accept `speed="0"` (stop) through
`speed="8"`, plus `keepalive` and `fullscreen` boolean attributes. The latter requests
a higher pixel budget without entering browser fullscreen. See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).
