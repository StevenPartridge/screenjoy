# @screenjoy/fractal-generator

A seeded journey through three fractal families in one framework-agnostic
custom element. The WebGL shader lights the folds of the surface using the
direction and speed at which neighboring orbits separate.

- **Mandelbrot** follows a chain of spirals through Seahorse Valley. Deep
  dives begin in double precision so nearby pixels keep their own paths.
- **Julia** moves between two mirrored spirals. The camera follows a moving
  fixed point as the islands change shape.
- **Burning Ship** crosses a skyline of glowing towers, then descends into
  the smaller structures inside the hull. The horizon stays nearly level.

## Install

```sh
npm install @screenjoy/fractal-generator@0.5.1
```

Import the package in a client entry point using a bundler such as Vite.

```js
import "@screenjoy/fractal-generator";
```

Give the element an explicit size.

```html
<fractal-generator style="height:360px"></fractal-generator>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<fractal-generator seed="314159" mode="mandelbrot" speed="0.65" style="height:360px"></fractal-generator>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.
The animated fallback needs a worker. If your content security policy
restricts workers, include `blob:` in `worker-src`.

The ESM package includes TypeScript declarations. For server rendering,
register on the client after mount. The root entry registers the element.
Import `registerFractalGenerator` from `@screenjoy/fractal-generator/element`
for manual registration.

## Playback

```js
const scene = document.querySelector("fractal-generator");
scene.mode = "julia";
scene.regenerate("amethyst");
scene.speed = 0.4;
```

Changing `seed` or `mode` starts a new journey. Use `regenerate()` for a
random seed or pass a string or number to reproduce a starting view.
Adjusting `speed` preserves the current shot.

Use `pause()` and `play()` to freeze and resume. The `paused` attribute is
boolean, so `paused="false"` still pauses. Remove it or set the property
to `false`. Playback pauses offscreen, in hidden documents, and with reduced
motion enabled. Set `motion="allow"` only to explicitly override reduced motion.

The live shader uses up to 180 iterations. Fullscreen playback targets at most
12 fps and 1920 × 1080 pixels in total. If drawing consistently falls behind,
the renderer lowers its internal resolution until the next resize. When WebGL
is unavailable, the component draws a still of the selected fractal. A lost
WebGL context resumes from the same shot once restored.

## Animated backgrounds

```html
<fractal-generator fit="cover" fps="15" power-preference="low-power"
  pixel-budget="1000000" mode="burning-ship" style="height:360px"></fractal-generator>
```

Cover starts Burning Ship four seconds into its flight. It also selects
`fallback="animate"`, which moves the software painter to a worker. You can
request `animate` or `still` independently of cover. A restored WebGL
context continues the same flight. The worker keeps only one frame in
flight. Lower the pixel budget for slower devices. If both renderers fail,
the element emits `unavailable`. A restrictive content security policy
must allow `blob:` workers for animated fallback.

## Browser playback

Version 0.2.0+ and hosted browser sources accept speeds from `0` (stop)
through `8`, plus the boolean attributes `keepalive` and `fullscreen`. See the
[browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md) for OBS settings.

Licensed under MIT. Copyright 2026 Steven Partridge.
