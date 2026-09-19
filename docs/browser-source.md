# Screenjoy as an OBS Browser Source

Choose a scene on [Screenjoy](https://screenjoy.didish.art), scroll just below
**Install from npm**, adjust the **Give your camera a little world** card, and
copy the source URL. No installation or local server is needed.

In OBS, add a Browser Source, paste the URL, and set its width and height to your
canvas size (for example, 1920 × 1080). Leave **Shutdown source when not visible**
and **Refresh browser source when scene becomes active** off to preserve the
scene between uses. See [OBS’s Browser Source reference](https://obsproject.com/kb/browser-source).

```text
https://screenjoy.didish.art/scene/code-rain?fullscreen=true&speed=0.5&keepalive=true
https://screenjoy.didish.art/scene/brick-maze?fullscreen=true&speed=-0.4&keepalive=true
```

## URL settings

Use `/scene/<scene>` with the component's attribute names as query keys.
The form lists every setting; unknown, repeated, and invalid values show an
error instead of silently falling back. Seeds may be text; percent-encode
special characters (the form does this automatically).

| Shared setting | Default | Meaning |
| --- | --- | --- |
| `fullscreen` | `true` | Fill the browser viewport, hide page controls, and request bounded fullscreen rendering quality. Does not invoke the browser fullscreen API. `false` adds a header and inset window. |
| `keepalive` | `true` | Bypass Screenjoy's offscreen/hidden-document pausing. Browser throttling and OBS unloading still apply. |
| `fps` | `30` | Target frame rate, 12–60. Expensive renderers may cap this lower. |
| `paused` | `false` | Start paused. |
| `motion` | `auto` | Respect reduced motion. Set `allow` to explicitly opt into animation. |
| `seed` | Scene-specific | Reproduce the scene's starting configuration. |
| `speed` | Scene-specific | 0–8 for adjustable scenes; 0 stops motion. Brick Maze also accepts −8–0 to look backward along its route. Golf has no speed setting. |

URL booleans accept `true`/`false` or `1`/`0`; a bare key means true.
Unlike HTML boolean attributes, `paused=false` in a URL does **not** pause.
Keepalive does not override pause, zero speed, reduced motion, or a settled game.
A new URL starts a fresh scene; it does not synchronize playback time.

| Scene path | Additional settings |
| --- | --- |
| `brick-maze` | — |
| `code-rain` | `density=0.45…1.6` |
| `downhill-ski` | `mode=free-ride`, `slalom`, `freestyle`, or `tree-slalom` |
| `fishtank` | `population=4…18` (integer) |
| `fractal-generator` | `mode=mandelbrot`, `julia`, or `burning-ship` |
| `game-of-life` | `density=0.12…0.48` |
| `pipes` | `density=0.5…1.5`; `mode=classic` or `single` |
| `starliner` | `mode=ftl` or `cruise` |
| `pocket-golf` | `hole-index=0…999999`, `review`, `show-route`; course options below |

Golf additionally accepts `version=g1/g2/g3`, `layout=mixed/straight/bend/dogleg/islands`,
`hazards=mixed/none/water/sand`, and a shared `hole` address. A hole address takes
precedence over seed, index, version, layout, and hazards. Golf requires input;
there is no autoplay. OBS's Interact window can operate interactive scenes,
including feeding fish. Downhill Ski starts in its existing autopilot mode.

These hosted features use the current website build. npm 0.1.0 predates
`keepalive`, the `fullscreen` attribute, and the expanded speed range.
