# @screenjoy/code-rain

Columns of glowing code write themselves from edge to edge. Pick a steady
background or let faint shapes and hidden messages drift through the code.
The renderer draws its own glyphs in Canvas 2D and uses the
system monospace font to lay out messages. No downloads or external images
are needed at runtime.

```sh
npm install @screenjoy/code-rain@0.5.1
```

```js
// Bundler entry, such as src/main.js
import "@screenjoy/code-rain";
```

```html
<code-rain style="height:360px"></code-rain>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<code-rain seed="10101" mode="ambient" density="0.8" signals="off" style="height:360px"></code-rain>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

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

The gallery toolbar’s **Shuffle** changes the seed, styling, motion,
brightness and signal settings. Your custom message stays intact. If the
scene is paused, it stays paused. **Undo** restores the previous setup
until you edit another setting. **Share scene** copies a reproducible link.

Under **Customize → Look**, **Shuffle look** keeps the speed, brightness
and signal settings. **New seed** changes only the pattern.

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
| `contrast` | 0.6 | 0–1, maximum contrast of shapes and messages. Zero hides both, including manual previews. |
| `interval` | 90 | 15–300 playback seconds between reveals on average |
| `message` | empty | Up to 32 characters. Leave blank to cycle through built-in messages. Shared links contain this text. |

The element reflects these settings as properties. The `choices` and `ranges`
exports in `@screenjoy/code-rain/settings` describe the allowed values.

## Signals

Look through the streams as they fall. Some characters linger in place
and grow slightly. Others shrink into shadow. For a moment, you might see
a rabbit or a face in dark glasses. The code keeps its alphabet, colors
and motion. Messages appear one letter at a time in a single row.

Every appearance has its own size, position, contrast and timing. Each
builds and fades over 3–10 playback seconds. Most stay faint, with a few
approaching **Max signal contrast**. The same seed repeats the sequence.

In **Customize → Signals**, preview a shape or message even with automatic
reveals off. Try the same button again for a different variation. A paused
preview shows the midpoint of the effect.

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
