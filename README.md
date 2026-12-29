# Screenjoy

Small animated scenes and games for ordinary websites. Each Screenjoy is a
TypeScript custom element with its own Shadow DOM. The gallery uses React and
Vite. The elements also work without a framework.

[Source and issues](https://github.com/StevenPartridge/screenjoy) · [MIT license](LICENSE)

Use the release picker beside the scene title to play a particular version.
**Use scene** offers a standalone HTML download, an embed, an OBS browser
source and installation instructions for published packages. Downloads use
default settings. Shares and browser sources include your chosen settings.
The numbered packages run their original code and matching runtime. Each
older game gets its own save slot. Pocket Golf uses `release` for the player
and `version` for the course generator.

In **0.5.2** games still play and save locally with one import. To connect
a database, use [`createStorage`](docs/integration.md#host-saves) with
preloaded records and a writer. For server-controlled poker, set
[`onTurn`](docs/integration.md#poker) to return the next snapshot.
Import `@screenjoy/night-train-poker/tavern` for `<tavern-poker>`.
Existing Tavern links from 0.4.0 through 0.5.1 keep their saves.
See the
[integration guide](docs/integration.md) and [changelog](CHANGELOG.md).

| Package | Element | Rendering |
| --- | --- | --- |
| `@screenjoy/game-of-life` | `<game-of-life>` | Canvas 2D colonies with inherited colors |
| `@screenjoy/fishtank` | `<fish-tank>` | Three.js reef with seven animated fish models |
| `@screenjoy/starliner` | `<star-liner>` | Canvas 2D cabin with orbital and warp views |
| `@screenjoy/pipes` | `<pipes-saver>` | Three.js kinetic pipe sculpture |
| `@screenjoy/downhill-ski` | `<downhill-ski>` | Canvas 2D alpine chase camera |
| `@screenjoy/code-rain` | `<code-rain>` | Layered code, shifting silhouettes and hidden messages |
| `@screenjoy/fractal-generator` | `<fractal-generator>` | WebGL flights through three fractal families |
| `@screenjoy/brick-maze` | `<brick-maze>` | Canvas 2D rooftop labyrinth at sunset |
| `@screenjoy/pocket-golf` | `<pocket-golf>` | Canvas 2D island golf courses |
| `@screenjoy/atlas-quest` | `<atlas-quest>` | Explore an archive, ride a neon circuit and board a night train for untimed puzzles and trivia |
| `@screenjoy/night-train-poker` | `<night-train-poker>` | Illustrated, untimed Texas Hold’em with nine regulars |

All depend on `@screenjoy/runtime`, which manages resizing, frame pacing,
reduced motion, visibility, and disconnect cleanup. Three.js is a runtime
dependency of Pipes and Fishtank only.

## Use a Screenjoy

In a bundler project such as Vite:

```sh
npm install @screenjoy/starliner@0.5.2
```

```js
// src/main.js
import '@screenjoy/starliner';
```

```html
<!-- index.html -->
<star-liner style="height: 360px"></star-liner>
<script type="module" src="/src/main.js"></script>
```

Bare package names are resolved by the bundler. Pasting that import into an
unbundled HTML file will not work without an import map. A standalone CDN build
is not currently provided. Give every element explicit dimensions, including a
height or aspect ratio. See each package README for its controls and events.

```js
const scene = document.querySelector('star-liner');
scene.pause();
scene.play();
```

`paused` is a boolean HTML attribute: even `paused="false"` means paused. Remove
it or assign `scene.paused = false` to resume. Reduced motion pauses animation
unless the host explicitly sets `motion="allow"`. Leave that override unset by
default. Scenes pause when offscreen or the document is hidden.

For server-rendered applications, register elements on the client after mount.
See [framework examples](docs/integration.md). Registration is idempotent; the
`/element` entry exposes a manual registration function. Do not instantiate an
element on a server without a DOM.

### Repeat a setup

One seed can choose the missing settings. Leave it
out for a fresh roll. Save `scene.settings` after mounting to reuse the choices.

```js
const sky = document.createElement('star-liner');
sky.style.height = '360px';
sky.settings = { randomize: true, seed: 'sundown', speed: 0.5 };
document.body.append(sky);
const favorite = sky.settings;
```

### Random settings

Use the boolean `randomize` attribute to fill missing settings once. For
example, this background always moves slowly and hides its readout.

```html
<game-of-life randomize speed="0.6" stats="off" style="height:360px"></game-of-life>
```

All eleven workspace components support this option. The published 0.3.0
packages predate it. See [random settings](docs/integration.md#random-settings)
for the choices available to each scene.

## Keep the gallery running locally

With Docker Desktop running, use `npm run site:up` from this checkout and
bookmark [Screenjoy](http://127.0.0.1:3002/). The command builds and checks
the static gallery in Docker, then starts it in the background on this
computer only. You can close the terminal. Run the same command again to
pick up source changes.

The gallery restarts when Docker starts unless you explicitly stopped it
with `npm run site:stop`. Check its health with `npm run site:status`.
These commands select the Screenjoy Compose file and project explicitly,
even if your shell sets `COMPOSE_FILE` for another service.

## Development

Use Node 22.19 or later. CI uses the version in `.node-version` and npm 11.17.0.

```sh
npm ci
npm run build:packages
npm run dev
```

The Vinext demo defaults to port 3001. Set `PORT` to choose another. For the
gallery with all eleven browser source routes, run `npm run site:dev` after
building the packages and open [the local gallery](http://127.0.0.1:3002/).
If Docker is serving that address, use `npm run site:dev -- --port 3003`
for a separate live-reloading preview.

Choose a scene in the index, press **1–9**, **0** or **P** in the table order
above, or use **←** and **→** to browse. **Space** pauses playback and **F** toggles
fullscreen. When a game has focus, its own controls take priority.
Open **Customize** to tune a scene and **Share scene** to copy a link.

In Starliner, choose **Enter orbit** or **Jump to warp** under the player
to switch views from the same seat. Saved links use `mode=cruise` for orbit
and `mode=ftl` for warp. Brick Maze now takes two seconds per tile at 1×.
Direct links accept `?saver=life`, `tank`, `starliner`, `pipes`, `ski`, `rain`,
`fractal`, `maze`, `golf`, `quest`, or `poker`. Golf also has a standalone player at `/golf`
and an authoring lab at `/golf/lab`.

Open [Game of Life](http://127.0.0.1:3002/?saver=life) or press **1**.
**Shuffle** changes how the colony looks and grows. **Customize → New seed**
keeps the current look. Pause and **Step** through a HighLife replicator,
or try [a living circuit](http://127.0.0.1:3002/?saver=life&lens=circuit&rule=maze&palette=polar&pattern=islands&density=0.16).
See the [Life guide](packages/game-of-life/README.md).

Open [Code Rain](http://127.0.0.1:3002/?saver=rain) or press **6**.
**Shuffle** changes the look, motion and signals. **Undo** brings the
previous setup back. **Customize → Look → New seed** keeps your settings
and changes the pattern. **Reveal signal** previews a shape or message in the
streams. Fine-tune its contrast under **Signals**. For a quiet background,
choose Ambient and turn automatic reveals off. See the [Code Rain guide](packages/code-rain/README.md).

Open [Night Train Poker](http://127.0.0.1:3002/?saver=poker) or press **P**.
Play no-limit Texas Hold’em against one to three fellow passengers. Each
seed remembers the exact turn, stacks, stats and optional conversations.
Choose a portrait to talk or open **Passengers** to revisit a story.
See the [package guide](packages/night-train-poker/README.md) for details.

Select **Tavern · 0.5.2** to visit [The Crooked Crown](https://screenjoy.didish.art/?saver=poker&version=0.5.2).
Play for imaginary gold, spend time with nine regulars and collect their
keepsakes. Regulars who go broke come back with 200 GP of their own.
Every fifth opening favors a regular with a chapter left to unlock.
Choose **Table notes** to see what they remember about your play.
The [story tour](https://screenjoy.didish.art/poker/tales) opens every
chapter in its own slot. Train, Tavern and the tour save separately.

Open [Atlas Quest](http://127.0.0.1:3002/?saver=quest) or press **0**.
Travel is automatic and stops at each gate. Take as long as you like
to answer. Each correct answer saves your progress in this browser and
opens the gate. Every ten gates, you enter the next of eleven districts.
Take the bridge in [LCARS](http://127.0.0.1:3002/?saver=quest&seed=2364).
Power up the Wayfarer, trace a signal across the Pleiades and bring
a discovery back to the Celestial Library.
Ride through [Panel Break](http://127.0.0.1:3002/?saver=quest&seed=1964)
on a yellow scooter. Crack the comic panel border with a correct answer,
then choose **Jump the gutter** to land on the next roof.
Fly [Cloud Post](http://127.0.0.1:3002/?saver=quest&seed=1992)
from a cliff village to a lighthouse at dusk. Clear a dispatch at each
windsock hoop, then catch the updraft to deliver the letter.
Board [Midnight Express](http://127.0.0.1:3002/?saver=quest&seed=1930)
for ten cars with a question at each crossing. Answer to punch your ticket,
then choose when to walk through the open door.
Try [Pulse Circuit](http://127.0.0.1:3002/?saver=quest&seed=1982) to
rebuild a glowing track and ride a spark through ten signals.
A circuit includes 600 written questions and 400 puzzles from 24 generators.
Use the thumb buttons to rate questions and **Export** to download your ratings.
Use **Customize** to change the seed or adjust travel speed.
See the [package guide](packages/atlas-quest/README.md) for embedding and controls.

```sh
npm run lint
npm test
npm run typecheck
npm run test:consumer -- --skip-build
npm run site:build
npm run site:check
```

For browser checks, install Chromium with `npx playwright@1.60.0 install chromium`
and run `npm run test:consumer -- --skip-build --browser`. This runs an
isolated Vite build from tarballs with simulated renderer failures.

`npm test` rebuilds the packages and the Vinext demo. The consumer check uses
those builds to install real tarballs in a temporary directory and checks types,
imports, assets, and production bundling. Omit `--skip-build` when running it
on its own. The site checks cover the static pages, assets, and scene URLs.
See the [release procedure](docs/releasing.md) for separate export and
publication checks.

## Limits and privacy

Test browser support before relying on a scene in production. Canvas 2D scenes
need modern custom elements, Shadow DOM, ResizeObserver and IntersectionObserver.
WebGL scenes also need an available GPU context. Reduced motion may produce a
static scene. Interactive scenes need visible instructions and accessible host
controls. Pocket Golf supports pointer and touch input. With Swing or Putt
focused, use the arrow keys to aim and Enter or Space to play. Open
**Scorecard** to play 9 or 18 holes, see your pace against your best, or
replay a saved course. The course and timing meter rely on visual cues.

Your browser stores Poker tables, conversations and stats, Ski records, Golf totals, the latest round, course bests, Golf lab notes
and Quest bookmarks and ratings in local storage for the host site.
Screenjoy does not upload this data. Choose **About → Clear saved data** in
the gallery to remove these records on that origin. Open Screenjoy games
reset when their saved data is removed. The Lab refreshes saved notes while
keeping unsaved drafts in the tab. Close other tabs first if they are running
an older version. Other sites, browser profiles and downloads are unaffected.
Feedback exports include seeds and timestamps. Golf exports can include
free-text notes. Review files before sharing them. Shared scene URLs include
the seed or hole address, so avoid putting private information in seeds.

Fishtank fetches packaged GLB assets
from the serving origin. The demo has no analytics code or sign-in requirement;
the hosting provider may still keep request logs. See [asset notes](docs/assets.md).

This is a hobby project with no guaranteed support or release schedule.
Contributions are welcome within the scope described in [CONTRIBUTING](CONTRIBUTING.md).

## Public website on Cloudflare

Visit [screenjoy.didish.art](https://screenjoy.didish.art).

The marketing site reuses the live gallery and builds to static HTML and browser assets. Run `npm run cloudflare:check` to build and verify a deployment without publishing, then `npm run cloudflare:dev` to preview it locally. `npm run site:dev` provides the faster Vite development server.

See [Cloudflare deployment](docs/cloudflare-deployment.md) for account setup, the custom domain, deployment commands, and owner deliverables. The npm release and original Vinext preview remain independent.

## Browser sources

Use any scene in OBS without installing a package. Open **Use scene** and
choose **OBS browser source**. See the [browser-source guide](docs/browser-source.md)
for parameters, reverse Maze travel, and OBS setup.
