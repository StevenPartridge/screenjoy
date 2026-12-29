# @screenjoy/pipes

Six long enamel pipes grow through a slowly rotating 3D sculpture. In
Classic mode, two glowing ends meet at full width and a pulse travels
back along both colors. Each pair joins in turn until all six colors
form one continuous loop. A final pulse travels around the whole loop.

At the default speed, the first two ends meet four seconds in.

```sh
npm install @screenjoy/pipes@0.5.2
```

```js
import "@screenjoy/pipes";
```

```html
<pipes-saver style="height:360px"></pipes-saver>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<pipes-saver seed="95" speed="1" style="height:360px"></pipes-saver>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

Use `mode="single"` to follow one continuous pipe without connections.

```html
<pipes-saver mode="single" style="width: 100%; height: 360px;"></pipes-saver>
```

`mode="single"` keeps the same pipe growing until it reaches the scene limit or
becomes boxed in. A boxed-in pipe restarts after its end state. A pipe that
reaches the limit pauses for an on-screen celebration before continuing. The
default is `mode="classic"`, with a 400-segment scene limit at the default
density. Set `density` from `0.5` to `1.5` to change the limit. The scene
allows up to `400 × density` segments, capped at 500.

Each seed opens partway through construction so even a paused embed shows
a sculpture. Use `regenerate(seed)` to choose another route or
`regenerate()` for a random one. Resizing changes the framing and spacing
without restarting the route.

Both modes increment the numeric `seed` after a completed end state and emit a
`seedchange` event with the next seed in `event.detail.seed`. This lets a host UI
keep its seed display in sync with the screensaver.

Pipes uses Three.js with WebGL 2 and the Screenjoy lifecycle runtime. The
geometry, reflections, lighting and sparks are generated locally. There are
no external textures or models to load.

## Installation notes

Use a bundler such as Vite to resolve the npm import. The package is ESM and
ships TypeScript declarations. For server rendering, register on the client
after mount. Give the element explicit dimensions. The root entry registers
the custom element. `/element` exposes manual registration.

`paused` is a boolean HTML attribute, so `paused="false"` still pauses. Remove it
or set the property to `false`. The runtime respects reduced motion and pauses
when offscreen or the document is hidden. `motion="allow"` explicitly overrides
reduced motion. Leave it unset by default.

Licensed under MIT. Copyright 2026 Steven Partridge.

## Browser playback

Version 0.2.0+ and hosted browser sources accept `speed="0"` (stop) through
`speed="8"`, plus `keepalive` and `fullscreen` boolean attributes. See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).
