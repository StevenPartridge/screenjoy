import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import test from 'node:test';
import { resolve } from 'node:path';
import { render } from '../../outputs/site-renderer/prerender.js';

const root = resolve(import.meta.dirname, '../..');
const output = resolve(root, 'dist/site');

test('static pages contain readable content and all their entry assets exist', async () => {
  for (const [path, text] of [
    ['index.html', 'aria-label="Choose a scene"'],
    ['golf/index.html', 'Seed or hole address'],
    ['golf/lab/index.html', 'Hole lab'],
    ['404.html', 'This window opens onto nothing.'],
  ]) {
    const html = await readFile(resolve(output, path), 'utf8');
    assert.ok(html.includes(text), path);
    const canonicalPath = path === 'index.html' ? '/' : path === '404.html' ? '/404' : '/' + path.replace('/index.html', '');
    assert.ok(html.includes(`rel="canonical" href="https://screenjoy.didish.art${canonicalPath}"`), path);
    assert.ok(html.includes('content="https://screenjoy.didish.art/screenjoy.png"'), path);
    assert.ok(!html.includes('<!--screenjoy-html-->'), path);
    for (const [, asset] of html.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)) {
      assert.ok((await stat(resolve(output, `.${asset}`))).isFile(), asset);
    }
  }
});

test('shared scene URLs keep their selection and validated flight settings', () => {
  for (const [name, tag] of Object.entries({ poker: 'night-train-poker', quest: 'atlas-quest', starliner: 'star-liner', golf: 'pocket-golf', life: 'game-of-life', rain: 'code-rain', fractal: 'fractal-generator', ski: 'downhill-ski', tank: 'fish-tank', pipes: 'pipes-saver', maze: 'brick-maze' })) {
    assert.ok(render(`/?saver=${name}`).includes(`<${tag}`), name);
  }
  assert.match(render('/?saver=starliner&seed=42&mode=cruise&speed=0.65'), /<star-liner[^>]*seed="42"[^>]*speed="0.65"[^>]*mode="cruise"/);
  assert.match(render('/?saver=starliner&seed=bad&speed=Infinity'), /<star-liner[^>]*seed="2026"[^>]*speed="1.00"/);
  assert.match(render('/?saver=starliner&seed=0&speed=99'), /<star-liner[^>]*seed="0"[^>]*speed="8.00"/);
  assert.ok(render('/?saver=unknown').includes('<game-of-life'));
  assert.ok(render('/not-a-page').includes('This window opens onto nothing.'));
});

test('the deployment contains only static files within Cloudflare limits, including original and current fish models', async () => {
  const files = [];
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      assert.ok(!entry.isSymbolicLink(), path);
      if (entry.isDirectory()) await walk(path);
      else {
        files.push(path);
        assert.ok((await stat(path)).size <= 25 * 1024 * 1024, path);
        assert.match(entry.name, /(?:\.(?:html|js|css|glb|webp|png|svg|ico|txt|woff2)|^_headers)$/);
      }
    }
  }
  await walk(output);
  assert.equal(files.filter(path => path.endsWith('.glb')).length, 14);
  assert.ok(files.length < 20000);
  assert.ok(!files.some(path => /(?:\.env|\.map$|\/server\/|hosting\.json|wrangler\.json)/.test(path)));
});

test('the static gallery and Docker preview assign one cache lifetime per path', async () => {
  const headers = await readFile(resolve(output, '_headers'), 'utf8');
  const caddy = await readFile(resolve(import.meta.dirname, 'Caddyfile'), 'utf8');
  const pages = 'public, max-age=0, must-revalidate';
  const assets = 'public, max-age=31536000, immutable';
  // Workers apply both matching rules and append values unless the inherited header is removed.
  assert.deepEqual(headers.split('\n').filter(line => /^\/|cache-control/i.test(line)), [
    '/*', '  Cache-Control: ' + pages, '/downloads/*',
    '/assets/*', '  ! Cache-Control', '  Cache-Control: ' + assets,
  ]);
  assert.deepEqual(caddy.split('\n').map(line => line.trim()).filter(line => /^@pages |cache-control/i.test(line)), [
    '@pages not path /assets/*',
    'header @pages Cache-Control "' + pages + '"',
    'header /assets/* Cache-Control "' + assets + '"',
  ]);
});

test('each scene has a direct static route with fullscreen and readable validation states', async () => {
  const { SCENES } = await import('../../outputs/site-renderer/prerender.js');
  for (const scene of SCENES) {
    const html = await readFile(resolve(output, `scene/${scene.slug}/index.html`), 'utf8');
    assert.ok(html.includes('scene-source-fullscreen'), scene.slug);
    assert.ok(html.includes(`https://screenjoy.didish.art/scene/${scene.slug}`));
    assert.ok(!html.includes('aria-label="Choose a scene"'));
    assert.ok(render(`/scene/${scene.slug}?fullscreen=false`).includes('scene-source-window'));
    assert.ok(render(`/scene/${scene.slug}?fullscreen=maybe`).includes('Check this scene URL'));
  }
  assert.ok(render('/scene/unknown').includes('This window opens onto nothing.'));
});

test('every observed component attribute is configurable through the shared URL contract', async () => {
  const { SCENES } = await import('../../outputs/site-renderer/prerender.js');
  const classes = [
    ['atlas-quest', 'atlas-quest', 'AtlasQuestElement'],
    ['brick-maze', 'brick-maze', 'BrickMazeElement'], ['code-rain', 'code-rain', 'CodeRainElement'],
    ['downhill-ski', 'downhill-ski', 'DownhillSkiElement'], ['fishtank', 'fish-tank', 'FishTankElement'],
    ['fractal-generator', 'fractal-generator', 'FractalGeneratorElement'], ['game-of-life', 'game-of-life', 'GameOfLifeElement'],
    ['pipes', 'pipes-saver', 'PipesSaverElement'], ['starliner', 'starliner', 'StarlinerElement'],
    ['night-train-poker', 'night-train-poker', 'NightTrainPokerElement'],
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
      if (field.type === 'select' && field.name !== 'release') values[field.name] = field.options.at(-1);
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

test('the gallery ships complete notices for Screenjoy, bundled libraries and fonts', async () => {
  const notices = await readFile(resolve(output, 'licenses.txt'), 'utf8');
  assert.equal(notices, await readFile(resolve(root, 'public/licenses.txt'), 'utf8'));
  for (const [title, source] of [
    ['Screenjoy', 'LICENSE'],
    ['React, React DOM and Scheduler', 'node_modules/react/LICENSE'],
    ['React, React DOM and Scheduler', 'node_modules/react-dom/LICENSE'],
    ['React, React DOM and Scheduler', 'node_modules/scheduler/LICENSE'],
    ['Three.js', 'node_modules/three/LICENSE'],
    ['Vite runtime helpers', 'node_modules/vite/LICENSE.md'],
    ['Archivo', 'public/fonts/archivo-license.txt'],
    ['DM Sans', 'public/fonts/dm-sans-license.txt'],
    ['Jersey 10', 'packages/night-train-poker/assets/tavern/jersey-10-LICENSE.txt'],
    ['Jacquard 24', 'packages/night-train-poker/assets/tavern/jacquard-24-LICENSE.txt'],
    ['IBM Plex Sans', 'packages/night-train-poker/assets/tavern/ibm-plex-sans-LICENSE.txt'],
  ]) {
    const text = await readFile(resolve(root, source), 'utf8');
    // Vite's file also lists dependencies used by the build tools.
    const terms = text.split('# Licenses of bundled dependencies')[0].trim();
    assert.ok(notices.includes(`# ${title}\n\n${terms}`), source);
    if (source.startsWith('public/fonts/')) {
      assert.equal(await readFile(resolve(output, source.slice('public/'.length)), 'utf8'), text);
    }
  }
});

test('the gallery serves local artwork and type and links to each live component', async () => {
  const html = await readFile(resolve(output, 'index.html'), 'utf8');
  assert.match(html, /<star-liner[^>]*seed="2026"/);
  assert.match(html, /href="\/\?saver=starliner#demo" aria-current="true"/);
  for (const asset of ['screenjoy.svg', 'screenjoy.png', 'fonts/archivo.woff2', 'fonts/dm-sans.woff2']) {
    assert.ok((await stat(resolve(output, asset))).isFile(), asset);
  }
  const { SCENES } = await import('../../outputs/site-renderer/prerender.js');
  for (const scene of SCENES) {
    assert.ok(html.includes(`href="/?saver=${scene.gallery}#demo"`));
    const selected = render(`/?saver=${scene.gallery}` + (scene.releases ? "&release=0.3.0" : ""));
    if(scene.releases){
      assert.ok(selected.includes(`import &quot;@screenjoy/${scene.slug}&quot;`));
      assert.ok(selected.includes(`npm install @screenjoy/${scene.slug}@0.3.0`), scene.slug);
    } else assert.ok(selected.includes("npm install @screenjoy/night-train-poker@0.3.0"));
    assert.ok(selected.includes(`/scene/${scene.slug}?`));
    assert.ok(selected.includes('aria-label="Share scene"'));
  }
});

test('gallery settings round-trip across scene families and clamp independently', () => {
  assert.match(render('/?saver=quest&seed=19&speed=0.75'), /<atlas-quest[^>]*seed="19"[^>]*speed="0.75"/);
  assert.match(render('/scene/atlas-quest?seed=2364'), /Atlas Quest browser source/);
  assert.match(render('/scene/atlas-quest?speed=-1'), /Check this scene URL/);
  assert.match(render('/?saver=fractal&mode=julia&speed=1.2'), /<fractal-generator[^>]*speed="1.20"[^>]*mode="julia"/);
  assert.match(render('/?saver=maze&seed=77&speed=-0.25'), /<brick-maze[^>]*seed="77"[^>]*speed="-0.25"/);
  assert.match(render('/?saver=ski&mode=tree-slalom'), /<downhill-ski[^>]*mode="tree-slalom"/);
  assert.match(render('/?saver=pipes&mode=single&density=1.35'), /<pipes-saver[^>]*mode="single"[^>]*density="1.35"/);
  assert.match(render('/?saver=tank&seed=bad&speed=9&population=3'), /<fish-tank[^>]*seed="728"[^>]*speed="8.00"[^>]*population="4"/);
});

test('the static gallery and Docker preview restrict scripts to the serving origin', async () => {
  const headers = await readFile(resolve(output, '_headers'), 'utf8');
  const caddy = await readFile(resolve(import.meta.dirname, 'Caddyfile'), 'utf8');
  const policy = headers.match(/^  Content-Security-Policy: (.+)$/m)?.[1];
  assert.ok(policy);
  assert.ok(caddy.includes(`Content-Security-Policy "${policy}"`));
  const rules = policy.split('; ');
  for (const rule of ["default-src 'self'", "script-src 'self'", "worker-src 'self' blob:", "base-uri 'none'", "object-src 'none'"]) {
    assert.ok(rules.includes(rule), rule);
  }
});

test('Code Rain shares custom looks and escaped messages through the gallery and browser source', async () => {
  const { SCENES, parseSceneParameters } = await import('../../outputs/site-renderer/prerender.js');
  const rain = SCENES.find(scene => scene.slug === 'code-rain');
  const query = new URLSearchParams({
    mode: 'anime', palette: 'crimson', glyphs: 'hex', flow: 'mixed',
    size: '1.2', trail: '0.5', glow: '0', brightness: '0.7', mutation: '2.3',
    signals: 'messages', contrast: '0.35', interval: '45', message: 'YOU & <ME>',
  });
  const html = render('/?saver=rain&' + query);
  const tag = html.match(/<code-rain[^>]*>/)[0];
  for (const [key, value] of query) {
    if (key !== 'message') assert.ok(tag.includes(key + '="' + value + '"'), key);
  }
  assert.ok(tag.includes('message="YOU &amp; &lt;ME&gt;"'));
  assert.ok(html.includes('message=YOU+%26+%3CME%3E'));
  assert.deepEqual(parseSceneParameters(rain, query).errors, []);
  for (const value of ['mode=unknown', 'contrast=1.1', 'interval=0', 'palette=bad', 'message=' + 'a'.repeat(33)]) {
    assert.ok(parseSceneParameters(rain, new URLSearchParams(value)).errors.length, value);
  }
});

test("Code Rain offers a full shuffle in 0.5.2 and keeps archived seed controls", async () => {
  const { shuffleRainScene } = await import("@screenjoy/code-rain/settings");
  const roll = shuffleRainScene();
  const html = render("/?saver=rain&" + new URLSearchParams(roll));
  assert.match(html, /aria-label="Shuffle Code Rain"/);
  assert.match(html, /New seed/);
  assert.match(html, /Shuffle look/);
  const tag = html.match(/<code-rain [^>]*>/)[0];
  for (const [key, value] of Object.entries(roll)) {
    const expected = key === "speed" ? Number(value).toFixed(2) : value;
    assert.ok(tag.includes(key + '="' + expected + '"'), key);
  }
  const archived = render("/?saver=rain&release=0.3.0");
  assert.match(archived, /aria-label="Randomize seed"/);
  assert.doesNotMatch(archived, /Shuffle Code Rain/);
});

test("Poker keeps one index entry with selectable versions and pinned shares", async () => {
  const { SCENES, sceneSourceUrl, parseSceneParameters } = await import("../../outputs/site-renderer/prerender.js");
  const scene = SCENES.find(scene => scene.gallery === "poker");
  assert.deepEqual(scene.versions.map(v => v.version), ["0.3.0", "0.5.2"]);
  const train = JSON.parse(await readFile(resolve(root, "node_modules/archive-night-train-poker-0.3.0/package.json"), "utf8"));
  assert.equal(train.version, scene.versions[0].version, "Preserve a pinned train build before changing the package version");
  assert.match(render("/?saver=poker"), /<night-train-poker/);
  assert.match(render("/?saver=poker&version=other"), /<night-train-poker/);
  assert.match(render("/scene/night-train-poker?version=other"), /Check this scene URL/);
  assert.match(render("/scene/night-train-poker?version=0.4.0&version=0.3.0"), /Check this scene URL/);
  assert.match(render("/?saver=poker&version=0.4.0"), /<tavern-poker/);
  assert.match(render("/scene/night-train-poker?version=0.4.0"), /The Crooked Crown browser source/);
  assert.deepEqual(await readFile(resolve(output, "downloads/poker-0.4.0.html")),
    await readFile(resolve(output, "downloads/poker-0.5.0.html")));
  for (const version of ["0.5.0", "0.5.1"]) {
    assert.match(render("/?saver=poker&version=" + version), /<tavern-poker/);
    assert.match(render("/scene/night-train-poker?version=" + version), /The Crooked Crown browser source/);
    const download = await readFile(resolve(output, "downloads/poker-" + version + ".html"), "utf8");
    assert.ok(download.includes("The Crooked Crown · " + version + "</title>"));
  }
  for (const {version, title, tag} of scene.versions) {
    const html = render("/?saver=poker&version="+version+"&seed=71&speed=2");
    assert.equal((html.match(/aria-keyshortcuts="p"/g) ?? []).length, 1);
    assert.ok(html.includes('<'+tag+' seed="71" speed="2.00"'));
    assert.ok(html.includes(title));
    assert.ok(html.includes('href="/downloads/poker-'+version+'.html"'));
    assert.equal(html.includes("npm install @screenjoy/night-train-poker@" + train.version), tag === "night-train-poker");
    assert.ok(!html.includes("@screenjoy/night-train-poker@0.4.0"));
    if (tag === "tavern-poker") {
      assert.ok(html.includes("npm install @screenjoy/night-train-poker@0.5.2"));
      assert.ok(html.includes("@screenjoy/night-train-poker/tavern"));
    }
    const source = new URL(sceneSourceUrl(scene, {version, seed:"71"}));
    assert.equal(source.searchParams.get("version"),version);
    assert.equal(parseSceneParameters(scene, source.searchParams).values.version,version);
    assert.ok(render(source.pathname+source.search).includes(title+" browser source"));
    const file = await readFile(resolve(output, "downloads/poker-"+version+".html"), "utf8");
    assert.ok(file.includes("<"+tag+' seed="1944"'));
    assert.ok(file.includes("data:image/webp;base64,"));
    assert.ok(!file.includes("import.meta.url"));
  }
});

test('the current Atlas Quest download embeds every train, flight and comic illustration from the gallery', async () => {
  const { currentRelease } = await import('../../app/release-players.mjs');
  const html = await readFile(resolve(output, 'downloads/atlas-quest-'+currentRelease+'.html'), 'utf8');
  assert.match(html, /WAYFARER/);
  const images = new Set([...html.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)].map(m => m[1]));
  assert.equal(images.size, 12 + 25 + 8);
  const assets = resolve(output, 'assets');
  for (const file of await readdir(assets)) {
    if (/^(?:\d\d|vestibule|alps|post|comic)-.*\.webp$/.test(file)) assert.ok(images.delete(await readFile(resolve(assets, file), 'base64')), file);
  }
  assert.equal(images.size, 0);
});

test('the release menu, embeds, package pins and downloads match every shipped scene', async () => {
  const { SCENES, parseSceneParameters, sceneSourceUrl } = await import('../../outputs/site-renderer/prerender.js');
  const catalog=JSON.parse(await readFile(resolve(root,'app/release-catalog.json'),'utf8'));
  let count=0;
  for(const scene of SCENES.filter(s=>s.releases)){
    const shipped=Object.keys(catalog).filter(v=>catalog[v].includes(scene.slug)).reverse();
    assert.deepEqual(scene.releases.filter(v=>v!=="preview"),shipped);
    for (const release of shipped) {
      count++;
      const html=render('/?saver='+scene.gallery+'&release='+release);
      const tag=release===scene.release?scene.tag:scene.tag+"-v"+release.replaceAll(".","-");
      assert.ok(html.includes("<"+tag+" "),scene.slug+" "+release);
      assert.ok(html.includes('npm install @screenjoy/'+scene.slug+'@'+release));
      const path='downloads/'+scene.slug+'-'+release+'.html';
      assert.ok(html.includes('href="/'+path+'"'));
      assert.ok((await stat(resolve(output,path))).size>10000);
      if(scene.release!==release) assert.ok((await stat(resolve(output,'releases',release,scene.slug+'.js'))).isFile());
      const url=new URL(sceneSourceUrl(scene,{release,seed:"65"}));
      assert.equal(url.searchParams.get("release"),release);
      const settings=parseSceneParameters(scene,url.searchParams);
      assert.deepEqual(settings.errors,[],scene.slug+" "+release);
      assert.equal(settings.values.release,release);
      assert.ok(!render(url.pathname+url.search).includes("Check this scene URL"));
    }
    for(const invalid of ['release=1.0.0','release=0.2.0&release=0.3.0','release=../../x']){
      assert.match(render('/scene/'+scene.slug+'?'+invalid),/Check this scene URL/);
    }
  }
  assert.equal(count,89);
  for (const slug of ["game-of-life","code-rain"]) {
    const scene = SCENES.find(item => item.slug === slug);
    const legacy = parseSceneParameters(scene, new URLSearchParams("release=preview"));
    assert.deepEqual(legacy.errors, []);
    assert.equal(legacy.values.release, "0.4.0");
    assert.ok(render("/?saver="+scene.gallery+"&release=preview").includes("<"+scene.tag+"-v0-4-0 "));
    for (const version of ["0.5.0", "0.5.1", "0.5.2"]) {
      assert.deepEqual(parseSceneParameters(scene, new URLSearchParams("release="+version+"&fit=cover")).errors, []);
    }
    assert.ok(parseSceneParameters(scene, new URLSearchParams("release=0.4.0&fit=cover")).errors.length);
  }
  assert.doesNotMatch(render('/scene/pocket-golf?release=0.3.0&version=g4'),/Check this scene URL/);
  assert.match(render('/scene/atlas-quest?release=0.1.0'),/Check this scene URL/);
  assert.match(render('/scene/code-rain?release=0.3.0&palette=crimson'),/Check this scene URL/);
  assert.match(render('/scene/brick-maze?release=0.1.0&speed=-1'),/Check this scene URL/);
  assert.match(render('/scene/pocket-golf?release=0.2.2&version=g4'),/Check this scene URL/);
  assert.doesNotMatch(render('/scene/pocket-golf?release=0.2.2&version=g3'),/Check this scene URL/);
});

test('Life 0.5.2 keeps each shuffle editable and reproducible without changing archived controls', async () => {
  const { SCENES, sceneSourceUrl, parseSceneParameters } = await import('../../outputs/site-renderer/prerender.js');
  const scene = SCENES.find(scene => scene.slug === 'game-of-life');
  const values = { release: '0.5.2', seed: '211', rule: 'brain', lens: 'garden', palette: 'poppy',
    pattern: 'islands', scale: 'bold', stats: 'off', trails: 'short', speed: '1.25', density: '0.25' };
  const html = render('/?saver=life&' + new URLSearchParams(values));
  const tag = html.match(/<game-of-life [^>]*>/)[0];
  const source = new URL(sceneSourceUrl(scene, values));
  const result = parseSceneParameters(scene, source.searchParams);
  assert.deepEqual(result.errors, []);
  for (const [key, value] of Object.entries(values)) {
    assert.equal(result.values[key], value);
    if (key !== 'release') assert.ok(tag.includes(key + '="' + value + '"'), key);
  }
  assert.ok(html.includes('Shuffle Life'));
  assert.ok(html.includes('New seed'));
  for (const query of ['lens=invalid', 'rule=bad', 'palette=wrong', 'release=0.3.0&rule=brain']) {
    assert.ok(parseSceneParameters(scene, new URLSearchParams(query)).errors.length, query);
  }
  const archive = render('/?saver=life&release=0.3.0&lens=garden');
  assert.match(archive, /<game-of-life-v0-3-0 /);
  assert.doesNotMatch(archive, /Shuffle Life|lens="garden"/);
});
