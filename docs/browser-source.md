# Screenjoy as an OBS Browser Source

Choose a scene on [Screenjoy](https://screenjoy.didish.art) and open
**Use scene**. Select **OBS browser source**, adjust the settings, and
choose **Copy source URL**. No installation or local server is needed.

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

Since **0.5.0**, the seven backgrounds accept
`fit=cover` to lay out at source size. `pixel-budget` limits backing pixels
to 1–8,294,400. `pixel-ratio` accepts `auto`, `1`, `1.25`, `1.5` or `2`.
Fishtank, Pipes and Fractals accept `power-preference=low-power`, `default`
or `high-performance`. Fractals also accepts `fallback=auto`, `animate` or
`still`. Auto animates in cover mode. Older players retain their original
controls.

URL booleans accept `true`/`false` or `1`/`0`; a bare key means true.
Unlike HTML boolean attributes, `paused=false` in a URL does **not** pause.
Keepalive does not override pause, zero speed, reduced motion, or a settled game.
A new URL starts a fresh scene; it does not synchronize playback time.

| Scene path | Additional settings |
| --- | --- |
| `night-train-poker` | Use `version=0.3.0` for Train (default) or `version=0.5.2` for Tavern. Old `version=0.4.0`, `version=0.5.0` and `version=0.5.1` links still select Tavern. Seed defaults to `1944`. Speed controls opponents. Zero resolves their turns immediately. |
| `atlas-quest` | — |
| `brick-maze` | At `speed=1` the camera travels one tile every two seconds. Use `speed=2` for the previous 1× pace. |
| `code-rain` | `mode=classic`, `dive`, `anime` or `ambient`. See [Code Rain settings](../packages/code-rain/README.md#choose-a-look) for palette, glyphs, flow, density, size, trail, mutation, glow, brightness, signals, contrast, interval and message. |
| `downhill-ski` | `mode=free-ride`, `slalom`, `freestyle`, or `tree-slalom` |
| `fishtank` | `population=4…18` (integer) |
| `fractal-generator` | `mode=mandelbrot`, `julia`, or `burning-ship` |
| `game-of-life` | `density=0.12…0.48`. Versions 0.4.0 through 0.5.2 also accept `rule`, `lens`, `palette`, `pattern`, `scale`, `trails` and `stats`. See [Life settings](../packages/game-of-life/README.md#pick-a-look). |
| `pipes` | `density=0.5…1.5`; `mode=classic` or `single` |
| `starliner` | `mode=ftl` for Warp or `mode=cruise` for Orbit |
| `pocket-golf` | `hole-index=0…999999`, `review`, `show-route`; course options below |

For a full-bleed Life background, try
`/scene/game-of-life?release=0.5.2&fit=cover&rule=waves&lens=silk&palette=lagoon&stats=off&speed=0.6`.
Switch to a numbered release for the controls from that version.

For a quiet Code Rain background, try
`/scene/code-rain?mode=ambient&density=0.8&signals=off`. To catch occasional
silhouettes, try `signals=art&contrast=0.6&interval=60`. The interval sets the
average spacing in playback seconds. Each signal varies in size, position
and duration (3–10 seconds). Most stay well below the selected contrast.
Text in `message` appears in the URL, including when automatic reveals are off.

Golf additionally accepts `version=g1/g2/g3/g4` (default `g4`), `layout=mixed/straight/bend/dogleg/islands`,
`hazards=mixed/none/water/sand`, and a shared `hole` address. A hole address takes
precedence over seed, index, version, layout, and hazards. Golf requires input;
there is no autoplay. OBS's Interact window can operate interactive scenes,
including feeding fish. Downhill Ski starts in its existing autopilot mode.

For Night Train Poker, use **Interact** to play with fictional chips. The
game waits at each decision and after each hand. Each seed has its own save
in the browser source’s storage. Sharing a URL shares the starting setup.

For Atlas Quest, copy the source URL from **Use scene** in the gallery.
Local previews point to the same local server. In OBS, choose **Interact**
to answer the question at each gate.
Use seed `1982` to start in Pulse Circuit, `1930` for Midnight Express,
`1992` for [Cloud Post](http://127.0.0.1:3002/scene/atlas-quest?seed=1992),
`1964` for [Panel Break](http://127.0.0.1:3002/scene/atlas-quest?seed=1964)
or `2364` for [LCARS](http://127.0.0.1:3002/scene/atlas-quest?seed=2364).
On the Wayfarer, answer with a command key and read the explanation.
Choose the highlighted command to run the instrument and advance.
In the comic, answer a question at each rooftop and choose **Jump the gutter**
to cross the gap between panels.
On the flight, answer each dispatch and choose **Catch the updraft** to fly
through the hoop and deliver the letter.
On the train, answer one question in each car and choose when to cross.
Changing travel speed never
adds a time limit. Each seed has its own
bookmark on the current browser and origin. A shared URL gives another
player the same route with their own progress.

For embedded scenes, `keepalive`, `fullscreen` and the expanded speed
range require package version 0.2.0 or later.
