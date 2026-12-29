# @screenjoy/brick-maze

Walk the rooftops of a brick city at twilight. A passage lined with lamps
opens onto a terrace above the domes. Follow the arches into halls of
stained glass, tiled stars and sundials. Look back to see the moon rise
over the other side of the maze.

```sh
npm install @screenjoy/brick-maze@0.5.1
```

```js
import "@screenjoy/brick-maze";
```

```html
<brick-maze style="height:360px"></brick-maze>
```

For a repeatable setup, pin a seed and any settings you care about.

```html
<brick-maze seed="1995" speed="0.5" style="height:360px"></brick-maze>
```

**As a background.** Add `fit="cover"` to use the container size independently
of `fullscreen`. Set `pixel-budget` to limit the number of rendered pixels.

Use a bundler such as Vite to resolve the ESM import. The root entry
registers the custom element. For manual registration, import
`registerBrickMaze` from `@screenjoy/brick-maze/element` and call it on
the client after mount. The package includes TypeScript declarations.

## The walk

Brick Maze generates the maze, architecture and route from a seed.
Try `1995` for the sun gate or `2026` for moonlight through amber windows.
The element fills its container, so give it explicit dimensions. A Canvas
2D raycaster draws the masonry, sky and reflections in a deliberately
low-resolution pixel grid. There are no external textures or models.

```js
const maze = document.querySelector("brick-maze");
maze.regenerate();      // Choose a new seed.
maze.regenerate(1995);  // Return to a particular maze.
maze.pause();
maze.play();
```

The element pauses automatically offscreen or in a hidden document.
It respects reduced motion unless you explicitly set `motion="allow"`.
The `paused` attribute is boolean. Even `paused="false"` pauses the
walk. Remove the attribute or set the property to `false` to resume.

## Browser playback

Version 0.2.0+ and hosted browser scenes support `speed` from −8 to 8
with a default of 1. At 1×, the camera travels one cell every two seconds
on a straight path. A negative speed looks back along the same route.
Zero freezes the current view. Use the boolean `keepalive` and
`fullscreen` attributes for browser sources. See the
[browser-source guide](https://github.com/StevenPartridge/screenjoy/blob/main/docs/browser-source.md).

Licensed under MIT. Copyright 2026 Steven Partridge.
