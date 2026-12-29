import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(new URL(path, "http://localhost"), {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the Screenjoy package demo", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Screenjoy — Live screensavers and games<\/title>/i);
  assert.match(html, /<star-liner[^>]*seed="2026"/);
  assert.match(html, /Window seat 2026 · Warp/);
  assert.match(html, /Enter orbit/);
  assert.match(html, /View Starliner full screen/);
  assert.match(html, /npm install @screenjoy\/starliner/);
  assert.match(html, /screenjoy\.png/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton/i);
});

test("Game of Life explains gliders and painting when opened directly", async () => {
  const html = await (await render("/?saver=life")).text();
  assert.match(html, /<game-of-life[^>]*seed="1970"/);
  assert.match(html, /Game of Life seed/);
  assert.match(html, /launch a glider or drag to paint cells/);
  assert.match(html, /View Game of Life full screen/);
  assert.match(html, /Shuffle Life/);
  assert.match(html, /Copy embed/);
  const shipped = await (await render("/?saver=life&release=0.3.0")).text();
  assert.match(shipped, /npm install @screenjoy\/game-of-life@0\.3\.0/);
  assert.doesNotMatch(shipped, /Shuffle Life/);
});

test("keeps the finished demo free of starter preview code", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /<ScreensaverDemo\b/);
  assert.match(layout, /Screenjoy — Live screensavers and games/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.deepEqual(
    await readdir(new URL("app/_sites-preview", projectRoot)).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    }),
    [],
  );
});

test("Fishtank can be opened directly with feeding controls", async () => {
  const response = await render("/?saver=tank");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Tap anywhere in the water/);
  assert.match(html, /Feed the fish/);
  assert.match(html, /<fish-tank[^>]*seed="728"/);
  assert.match(html, /View Fishtank full screen/);
});

test("Pocket Golf is available in the gallery and as a dedicated playable page", async () => {
  for (const path of ["/golf", "/?saver=golf"]) {
    const response = await render(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Enter Pocket Golf fullscreen|View Pocket Golf full screen/);
    assert.match(html, /Seed or hole address|Pocket Golf seed/);
    assert.match(html, /Copy hole link/);
    assert.match(html, /Completed holes count toward your saved score/);
    assert.doesNotMatch(html, /Prototype 01|No score saved|One practice hole/);
    if (path === "/?saver=golf") {
      assert.match(html, /<pocket-golf\b/);
      assert.match(html, /Drag the amber target/);
      assert.match(html, /Pocket Golf starting hole/);
      assert.match(html, /Replay hole/);
      assert.match(html, /href="\/golf\/lab"/);
      assert.doesNotMatch(html, /golf-embedded|class="golf-player/);
    } else {
      assert.match(html, /Play 9 holes/);
      assert.match(html, /Play 18 holes/);
      assert.match(html, /Scorecard/);
      assert.match(html, /Best rounds/);
    }
  }
});

test("Pocket Golf exposes the same package installation section as the other savers", async () => {
  const html = await (await render("/?saver=golf")).text();
  assert.match(html, /Pocket Golf installation example/);
  assert.match(html, /npm install @screenjoy\/pocket-golf/);
  assert.match(html, /import &quot;@screenjoy\/pocket-golf&quot;/);
  assert.match(html, /&lt;pocket-golf/);
  assert.match(html, /hole-index=&quot;0&quot;/);
  assert.doesNotMatch(html, /speed=&quot;/);
});

test("game tips and Poker version controls stay outside the play surface", async () => {
  for (const [name, tag] of [
    ["ski", "downhill-ski"],
    ["golf", "pocket-golf"],
    ["quest", "atlas-quest"],
    ["poker", "night-train-poker"],
  ]) {
    const html = await (await render("/?saver=" + name)).text();
    const end = html.indexOf("</" + tag + ">");
    assert.ok(end > 0);
    const toolbar = html.indexOf('class="toolbar"', end);
    assert.ok(toolbar > end);
    const control = name === "poker" ? 'aria-label="Poker version"' : 'class="game-tip" role="status"';
    assert.ok(html.indexOf(control) > toolbar);
  }
});

test("Starliner seat links restore the seed, flight mode, and speed", async () => {
  const response = await render("/?saver=starliner&seed=42&mode=cruise&speed=0.65");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /window seat/);
  assert.match(html, /Window seat 42 · Orbit/);
  assert.match(html, /Jump to warp/);
  assert.match(html, /<star-liner[^>]*seed="42"[^>]*speed="0.65"[^>]*mode="cruise"/);
  assert.match(html, /Copy seat link/);
  assert.match(html, /View Starliner full screen/);
  assert.match(html, /npm install @screenjoy\/starliner/);
});

test("Starliner rejects malformed shared settings and clamps speed", async () => {
  const html = await (await render("/?saver=starliner&seed=oops&mode=warp&speed=Infinity")).text();
  assert.match(html, /<star-liner[^>]*seed="2026"[^>]*speed="1.00"[^>]*mode="ftl"/);
  const fast = await (await render("/?saver=starliner&seed=0&speed=99")).text();
  assert.match(fast, /<star-liner[^>]*seed="0"[^>]*speed="8.00"/);
});

test("every gallery selection has a stable server-rendered URL and usable window controls", async () => {
  const packageByTag = { "fish-tank": "fishtank", "star-liner": "starliner", "pipes-saver": "pipes" };
  for (const [name, tag] of Object.entries({
    starliner: "star-liner",
    golf: "pocket-golf",
    life: "game-of-life",
    rain: "code-rain",
    fractal: "fractal-generator",
    ski: "downhill-ski",
    tank: "fish-tank",
    pipes: "pipes-saver",
    maze: "brick-maze",
    quest: "atlas-quest",
    poker: "night-train-poker",
  })) {
    const html = await (await render(`/?saver=${name}`)).text();
    assert.ok(html.includes(`<${tag}`), name);
    assert.match(html, /Choose a scene/);
    assert.match(html, /Reset position/);
    for (const label of ["Previous scene", "Next scene", "Pause scene", "Share scene"]) {
      assert.ok(html.includes('aria-label="' + label + '"'), label);
    }
    assert.match(html, /Customize/);
    assert.match(html, /Copy source URL/);
    const slug = packageByTag[tag] ?? tag;
    assert.ok(html.includes("Copy embed"));
    const packageVersion = name === "poker" ? "0.3.0" : "0.5.2";
    assert.ok(html.includes(`npm install @screenjoy/${slug}@${packageVersion}`));
    assert.ok(html.includes(`import &quot;@screenjoy/${slug}&quot;`));
    const navigation = html.match(/<nav [^>]*aria-label="Choose a scene"[^>]*>(.*?)<\/nav>/s)?.[1] ?? "";
    assert.equal(navigation.match(/href="\/\?saver=\w+(?:&amp;[^"]*)?#demo"/g)?.length, 11);
    assert.deepEqual(
      [...navigation.matchAll(/aria-keyshortcuts="(\w)"/g)].map(match => match[1]),
      [..."1234567890p"],
    );
    assert.equal(navigation.match(/class="scene-mark"/g)?.length, 11);
    assert.equal(navigation.match(/aria-current="true"/g)?.length, 1);
    assert.match(navigation, new RegExp('href="/[?]saver=' + name + '(?:&amp;[^"]*)?#demo" aria-current="true"'));
  }
});

test("shared gallery links update the live scene, installation example, and source fields", async () => {
  const quest = await (await render("/?saver=quest&seed=872&speed=0.5")).text();
  assert.match(quest, /<atlas-quest[^>]*seed="872"[^>]*speed="0.50"/);
  assert.match(quest, /scene\/atlas-quest\?release=0\.5\.2&amp;seed=872&amp;speed=0.5/);
  assert.match(quest, /No time limit/);
  assert.match(quest, /Pulse Circuit · 1982/);
  assert.match(quest, /Midnight Express · 1930/);
  assert.match(quest, /Cloud Post · 1992/);
  const cloud = await (await render("/?saver=quest&seed=1992")).text();
  assert.match(cloud, /<atlas-quest[^>]*seed="1992"/);
  assert.match(cloud, /aria-pressed="true">Cloud Post · 1992/);
  assert.match(cloud, /scene\/atlas-quest\?release=[\d.]+&amp;seed=1992&amp;/);
  const comic = await (await render("/?saver=quest&seed=1964")).text();
  assert.match(comic, /<atlas-quest[^>]*seed="1964"/);
  assert.match(comic, /aria-pressed="true">Panel Break · 1964/);
  assert.match(comic, /scene\/atlas-quest\?release=[\d.]+&amp;seed=1964&amp;/);
  const bridge = await (await render("/?saver=quest&seed=2364")).text();
  assert.match(bridge, /<atlas-quest[^>]*seed="2364"/);
  assert.match(bridge, /aria-pressed="true">LCARS · 2364/);
  assert.match(bridge, /scene\/atlas-quest\?release=[\d.]+&amp;seed=2364&amp;/);
  const archived = await (await render("/?saver=quest&release=0.5.0")).text();
  assert.doesNotMatch(archived, /LCARS · 2364/);
  assert.doesNotMatch(archived, /Pulse Circuit · 1982/);
  assert.doesNotMatch(archived, /Midnight Express · 1930/);
  assert.doesNotMatch(archived, /Cloud Post · 1992/);
  assert.doesNotMatch(archived, /Panel Break · 1964/);
  assert.match(quest, /npm install @screenjoy\/atlas-quest@0\.5\.2/);
  const defaultMaze = await (await render("/?saver=maze")).text();
  assert.match(defaultMaze, /<brick-maze[^>]*seed="1995"[^>]*speed="1.00"/);
  assert.match(defaultMaze, /scene\/brick-maze\?release=0\.5\.2&amp;seed=1995&amp;speed=1&amp;/);
  const maze = await (await render("/?saver=maze&seed=55&speed=-2.5")).text();
  assert.match(maze, /<brick-maze[^>]*seed="55"[^>]*speed="-2.50"/);
  assert.match(maze, /speed=&quot;-2.5&quot;/);
  assert.match(maze, /scene\/brick-maze\?release=0\.5\.2&amp;seed=55&amp;speed=-2.5/);
  const rain = await (await render("/?saver=rain&release=0.3.0&density=1.55&speed=0")).text();
  assert.match(rain, /<code-rain[^>]*density="1.55"[^>]*paused=""/);
  assert.match(rain, /aria-label="Resume scene"/);
  assert.match(rain, /density=&quot;1.55&quot;/);
});

test("Vinext ships the scripts and styles preloaded by the gallery, golf player and lab", async () => {
  for (const path of ["/", "/golf", "/golf/lab"]) {
    const response = await render(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    const assets = [...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"?#]+\.(?:css|js))"/g)];
    assert.ok(assets.length > 0, path);
    for (const [, asset] of assets) {
      await readFile(new URL("dist/client" + asset, projectRoot));
    }
  }
});
