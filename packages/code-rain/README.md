# @screenjoy/code-rain

Three layers of glowing type fall into a dark pool. Each stream leaves a
reflection and an expanding ring. Watch for a gold character reaching the
water. Its light travels back up through the neighboring columns.

Code Rain draws its own katakana, Latin letters, digits and symbols in Canvas
2D. It needs no font downloads or external images. The same seed, dimensions
and density reproduce the same opening frame.

```sh
npm install @screenjoy/code-rain@0.2.2
```

```js
// Bundler entry, such as src/main.js
import "@screenjoy/code-rain";
```

```html
<code-rain seed="10101" speed="1" density="1" style="width: 100%; height: 360px;"></code-rain>
```

Give the element an explicit size. For server rendering, import the package
on the client after mount. The ESM entry registers the custom element and
ships TypeScript declarations. To register it manually, import
`registerCodeRain` from `@screenjoy/code-rain/element` and call it once.

## Playback

- Set `seed` to a string or call `regenerate(seed)` to select a pattern.
  Call `regenerate()` to pick a random seed.
- Set `density` from `0.45` to `1.6` to space the columns out or pack them
  closer together. The default is `1`.
- Set `speed` to change the pace of the letters, light and water together.
  Try `0.5` for a slow drift or `1` for normal playback.
- Call `pause()` and `play()` to freeze and resume the scene. The `paused`
  attribute is boolean, so even `paused="false"` pauses. Remove it or set
  the property to `false` to resume.

The element pauses automatically offscreen or in a hidden document. With
reduced motion enabled, the scene stays still. Leave `motion` unset to honor
that preference. Use `motion="allow"` for an explicit override.

## Browser playback

Version 0.2.0+ and hosted browser sources accept `speed="0"` (stop) through
`speed="8"`, plus `keepalive` and `fullscreen` boolean attributes. See the [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).

Licensed under MIT. Copyright 2026 Steven Partridge.
