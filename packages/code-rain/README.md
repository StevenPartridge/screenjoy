# @screenjoy/code-rain

Columns of glowing code write themselves from edge to edge. Pick a steady
background or let faint shapes and hidden messages drift through the code.
The renderer draws its own glyphs in Canvas 2D and uses the
system monospace font to lay out messages. No downloads or external images
are needed at runtime.

The modes and signals below are part of the development build.

```js
// Bundler entry, such as src/main.js
import "@screenjoy/code-rain";
```

```html
<code-rain seed="10101" mode="ambient" density="0.8" signals="off"
  style="width: 100%; height: 360px;"></code-rain>
```

Give the element an explicit size. For server rendering, import the package
on the client after mount. The ESM entry registers the custom element and
ships TypeScript declarations. To register it manually, import
`registerCodeRain` from `@screenjoy/code-rain/element` and call it once.

## Choose a look

| Mode | Motion | Auto palette |
| --- | --- | --- |
| `classic` (default) | Bright tips trace fixed columns of code | Green |
| `dive` | Fly forward through layers that grow and drift past the screen | Ice |
| `anime` | Diagonal streams cross a moving band of displaced glyphs | Neon |
| `ambient` | Slow, dim columns sway gently | Green |

In the gallery, **New seed** varies the pattern while keeping the controls.
**Shuffle look** changes the seed and styling together, preserving speed,
brightness and signal settings. **Share scene** copies a reproducible link.

| Attribute | Default | Options or range |
| --- | --- | --- |
| `palette` | `auto` | `auto`, `green`, `ice`, `neon`, `amber`, `crimson`, `mono` |
| `glyphs` | `cipher` | `cipher` mixes mirrored kana, Latin letters, digits and symbols. Also accepts `katakana`, `binary`, `hex`, `symbols`. |
| `flow` | `down` | `down`, `up`, `mixed` |
| `size` | 1 | 0.6–2, glyph size |
| `density` | 1 | 0.45–1.6, column packing |
| `trail` | 1 | 0.25–2, length behind each tip |
| `mutation` | 1 | 0–4, rate of character substitution |
| `glow` | 1 | 0–2, soft light around the streams |
| `brightness` | 1 | 0.1–1.5, including reveals |
| `signals` | `both` | Alternate art and messages, use `art` or `messages` alone, or set `off` for uninterrupted code. |
| `contrast` | 0.6 | 0–1, strength of shapes and messages. Zero hides both, including manual previews. |
| `interval` | 90 | 15–300 playback seconds between reveals on average |
| `message` | empty | Up to 32 characters. Leave blank to cycle through built-in messages. Shared links contain this text. |

The element reflects these settings as properties. The `choices` and `ranges`
exports in `@screenjoy/code-rain/settings` describe the allowed values.

## Signals

Look through the streams as they fall. Some characters linger in place
and grow slightly. Others shrink into shadow. For a moment, you might see
a rabbit or a face in dark glasses. The code keeps its alphabet, colors
and motion. The seed determines where and when each shape appears.

Each signal builds and fades over eight playback seconds. Messages appear
one letter at a time in a single row. In **Customize → Signals**, adjust
**Signal contrast** and preview a shape or message, even with automatic
reveals off. A paused preview shows the midpoint of the effect.

```js
const rain = document.querySelector("code-rain");
rain.contrast = 0.55;
rain.reveal("rabbit");
```

Use `"rabbit"`, `"face"`, `"figure"`, `"eye"`, `"moth"`, `"fox"` or
`"message"` with `reveal()`. Omit the argument to cycle through the selection.

## Playback

- Set `seed` to a string or call `regenerate(seed)` to select a pattern.
  Call `regenerate()` to pick a random seed.
- `speed` runs from 0 to 8. The default is 1. At 0.5, the streams and reveals
  run at half speed. At 0, the whole scene stops.
- Call `pause()` and `play()` to freeze and resume. The `paused` attribute is
  boolean, so even `paused="false"` pauses. Remove it or set the property
  to `false` to resume.

The element pauses automatically offscreen or in a hidden document.
With reduced motion enabled, the scene stays still. Use `motion="allow"`
for an explicit override. The [browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md)
covers `keepalive`, `fullscreen` and URL settings.

Licensed under MIT. Copyright 2026 Steven Partridge.
