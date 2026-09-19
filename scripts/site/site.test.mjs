import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import test from 'node:test';
import { resolve } from 'node:path';
import { render } from '../../outputs/site-renderer/prerender.js';

const output = resolve(import.meta.dirname, '../../dist/site');

test('static pages contain readable content and all their entry assets exist', async () => {
  for (const [path, text] of [
    ['index.html', 'Find your little world.'],
    ['golf/index.html', 'Seed or hole address'],
    ['golf/lab/index.html', 'Hole lab'],
    ['404.html', 'This window opens onto nothing.'],
  ]) {
    const html = await readFile(resolve(output, path), 'utf8');
    assert.ok(html.includes(text), path);
    const canonicalPath = path === 'index.html' ? '/' : path === '404.html' ? '/404' : '/' + path.replace('/index.html', '');
    assert.ok(html.includes(`rel="canonical" href="https://screenjoy.didish.art${canonicalPath}"`), path);
    assert.ok(html.includes('content="https://screenjoy.didish.art/og-game-of-life.png"'), path);
    assert.ok(!html.includes('<!--screenjoy-html-->'), path);
    for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)) {
      assert.ok((await stat(resolve(output, `.${asset}`))).isFile(), asset);
    }
  }
});

test('shared scene URLs keep their selection and validated flight settings', () => {
  for (const [name, tag] of Object.entries({ starliner: 'star-liner', golf: 'pocket-golf', life: 'game-of-life', rain: 'code-rain', fractal: 'fractal-generator', ski: 'downhill-ski', tank: 'fish-tank', pipes: 'pipes-saver', maze: 'brick-maze' })) {
    assert.ok(render(`/?saver=${name}`).includes(`<${tag}`), name);
  }
  assert.match(render('/?saver=starliner&seed=42&mode=cruise&speed=0.65'), /<star-liner[^>]*seed="42"[^>]*speed="0.65"[^>]*mode="cruise"/);
  assert.match(render('/?saver=starliner&seed=bad&speed=Infinity'), /<star-liner[^>]*seed="2026"[^>]*speed="1.00"/);
  assert.match(render('/?saver=starliner&seed=0&speed=99'), /<star-liner[^>]*seed="0"[^>]*speed="8.00"/);
  assert.ok(render('/?saver=unknown').includes('<game-of-life'));
  assert.ok(render('/not-a-page').includes('This window opens onto nothing.'));
});

test('the deployment contains only static files within Cloudflare limits, including seven fish models', async () => {
  const files = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      assert.ok(!entry.isSymbolicLink(), path);
      if (entry.isDirectory()) await walk(path);
      else {
        files.push(path);
        assert.ok((await stat(path)).size <= 25 * 1024 * 1024, path);
        assert.match(entry.name, /(?:\.(?:html|js|css|glb|png|svg|ico|txt)|^_headers)$/);
      }
    }
  }
  await walk(output);
  assert.equal(files.filter(path => path.endsWith('.glb')).length, 7);
  assert.ok(files.length < 20000);
  assert.ok(!files.some(path => /(?:\.env|\.map$|\/server\/|hosting\.json|wrangler\.json)/.test(path)));
  assert.match(await readFile(resolve(output, '_headers'), 'utf8'), /\/assets\/\*\n  Cache-Control: public, max-age=31536000, immutable/);
});

test('each scene has a direct static route with fullscreen and readable validation states', async () => {
  const { SCENES } = await import('../../outputs/site-renderer/prerender.js');
  for (const scene of SCENES) {
    const html = await readFile(resolve(output, `scene/${scene.slug}/index.html`), 'utf8');
    assert.ok(html.includes('scene-source-fullscreen'), scene.slug);
    assert.ok(html.includes(`https://screenjoy.didish.art/scene/${scene.slug}`));
    assert.ok(!html.includes('collection-intro'));
    assert.ok(render(`/scene/${scene.slug}?fullscreen=false`).includes('scene-source-window'));
    assert.ok(render(`/scene/${scene.slug}?fullscreen=maybe`).includes('Check this scene URL'));
  }
  assert.ok(render('/scene/unknown').includes('This window opens onto nothing.'));
});

test('every observed component attribute is configurable through the shared URL contract', async () => {
  const { SCENES } = await import('../../outputs/site-renderer/prerender.js');
  const classes = [
    ['brick-maze', 'brick-maze', 'BrickMazeElement'], ['code-rain', 'code-rain', 'CodeRainElement'],
    ['downhill-ski', 'downhill-ski', 'DownhillSkiElement'], ['fishtank', 'fish-tank', 'FishTankElement'],
    ['fractal-generator', 'fractal-generator', 'FractalGeneratorElement'], ['game-of-life', 'game-of-life', 'GameOfLifeElement'],
    ['pipes', 'pipes-saver', 'PipesSaverElement'], ['starliner', 'starliner', 'StarlinerElement'],
    ['pocket-golf', 'pocket-golf', 'PocketGolfElement'],
  ];
  for (const [slug, file, name] of classes) {
    const Type = (await import(`../../packages/${slug}/dist/${file}.js`))[name];
    const fields = SCENES.find(scene => scene.slug === slug).fields;
    for (const attribute of Type.observedAttributes) assert.ok(fields.some(field => field.name === attribute), `${slug}.${attribute}`);
    assert.equal(new Set(fields.map(field => field.name)).size, fields.length);
  }
});

test('source URLs round-trip all settings, reserved seed characters and false boolean values', async () => {
  const { SCENES, defaultSceneValues, parseSceneParameters, sceneSourceUrl } = await import('../../outputs/site-renderer/prerender.js');
  for (const scene of SCENES) {
    const values = defaultSceneValues(scene);
    for (const field of scene.fields) {
      if (field.type === 'boolean') values[field.name] = field.default === 'true' ? 'false' : 'true';
      if (field.type === 'number') values[field.name] = String(field.max);
      if (field.type === 'select') values[field.name] = field.options.at(-1);
    }
    values.seed = 'a & b/#? + ☀';
    if (scene.slug === 'pocket-golf') values.hole = 'g3:a%20%26%20b:4:dogleg:water';
    const url = new URL(sceneSourceUrl(scene, values));
    assert.equal(url.origin, 'https://screenjoy.didish.art');
    assert.equal(url.pathname, `/scene/${scene.slug}`);
    const result = parseSceneParameters(scene, url.searchParams);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.values, values, scene.slug);
    assert.ok(render(`/?saver=${scene.gallery}`).includes('Copy source URL'));
  }
});

test('source URL validation rejects mistakes instead of silently changing the requested scene', async () => {
  const { SCENES, parseSceneParameters } = await import('../../outputs/site-renderer/prerender.js');
  const maze = SCENES.find(scene => scene.slug === 'brick-maze');
  const rain = SCENES.find(scene => scene.slug === 'code-rain');
  for (const query of ['speed=Infinity', 'speed=NaN', 'speed=', 'speed=9', 'speed=-9', 'speed=1&speed=2', 'speeed=1', 'fullscreen=maybe', 'fps=0', 'motion=please']) {
    assert.ok(parseSceneParameters(maze, new URLSearchParams(query)).errors.length, query);
  }
  assert.ok(parseSceneParameters(rain, new URLSearchParams('speed=-1')).errors.length);
  for (const query of ['speed=-.01', 'speed=0', 'speed=8', 'speed=-8']) assert.deepEqual(parseSceneParameters(maze, new URLSearchParams(query)).errors, []);
  const bools = parseSceneParameters(maze, new URLSearchParams('fullscreen=0&keepalive&paused=1'));
  assert.equal(bools.values.fullscreen, 'false'); assert.equal(bools.values.keepalive, 'true'); assert.equal(bools.values.paused, 'true');
});
