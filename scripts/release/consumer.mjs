import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile, mkdtemp, readdir, lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { candidate, verifiedCandidate } from './candidate.mjs';
import { installFromRegistry } from './verify-release.mjs';
import { root } from './packages.mjs';
import { packageBlockers, releasePlan } from './readiness.mjs';

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, {cwd, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024});
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')}\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
}
const plan = await releasePlan();
assert.deepEqual(packageBlockers(plan), []);
const { all, workspace } = plan;
const browser = process.argv.includes('--browser');
const registry = process.argv.includes('--registry');
const fromArtifact = process.argv.includes('--candidate');
assert(!(registry && fromArtifact), 'Choose either the registry or the reviewed tarballs.');
if (!registry && !fromArtifact && !process.argv.includes('--skip-build')) run('npm', ['run', 'build:packages']);
const output = registry || fromArtifact ? await mkdtemp(join(tmpdir(), 'screenjoy-report-')) : resolve(root, 'outputs/release');
await mkdir(output, {recursive:true});
const consumer = await mkdtemp(join(tmpdir(), 'screenjoy-consumer-'));
async function pack() {
  const report = [];
  for (const {path, manifest} of all) {
    const [packed] = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', consumer, '--ignore-scripts'], path));
    assert.equal(packed.name, manifest.name);
    assert.equal(packed.version, manifest.version);
    const files = packed.files.map(f => f.path);
    assert(files.includes('LICENSE'), `${manifest.name} must carry its license`);
    assert(files.includes('dist/index.js') && files.includes('dist/index.d.ts'));
    assert(files.some(f => f.startsWith('src/')), 'source maps need source files');
    assert(!files.some(f => /(^|\/)(\.env|\.git|\.scratch|node_modules|app)(\/|$|\.)/.test(f)), 'private/unrelated content in package');
    for (const entry of Object.values(manifest.exports)) {
      if (typeof entry !== 'object') continue;
      for (const file of Object.values(entry)) assert(files.includes(file.replace(/^\.\//,'')), `Missing export ${file}`);
    }
    if (manifest.name.endsWith('/night-train-poker')) {
      assert.equal(files.filter(f => f.endsWith('-LICENSE.txt')).length, 3);
      assert.equal(files.filter(f => f.endsWith('.woff2')).length, 3);
    }
    if (manifest.name.endsWith('/fishtank')) assert.equal(files.filter(f => f.endsWith('.glb')).length, 7);
    if (manifest.name === '@screenjoy/atlas-quest') {
      for (const part of ['bridge', 'instruments', 'commands']) {
        assert(files.includes('dist/' + part + '.js'), 'LCARS must ship its ' + part + ' module');
      }
      assert(files.includes('REFERENCES.md'), 'Atlas Quest must include its editorial index');
      assert.equal(files.filter(f => f.startsWith('assets/post-') && f.endsWith('.webp')).length, 25, 'Cloud Post needs ten horizons, ten landmarks, three pilot cels, clouds and the launch cliff');
      assert.equal(files.filter(f => f.startsWith('assets/comic-') && f.endsWith('.webp')).length, 8, 'Panel Break needs four poses, the visor, skyline, landmarks and aerial view');
      assert.equal(files.filter(f => f.endsWith('.webp')).length, 12 + 25 + 8, 'Atlas Quest must include all train, flight and comic artwork');
    }
    report.push({name:manifest.name,version:packed.version,filename:packed.filename,size:packed.size,unpackedSize:packed.unpackedSize,integrity:packed.integrity,fileCount:files.length});
  }
  return report;
}
const report = registry || fromArtifact ? (await verifiedCandidate()).packages : await pack();
if (fromArtifact) {
  for (const { filename } of report) await copyFile(join(candidate, 'npm', filename), join(consumer, filename));
}
const dependencies = Object.fromEntries(report.map(p=>[p.name, registry ? p.version : `file:./${p.filename}`]));
await writeFile(join(consumer,'package.json'), JSON.stringify({name:'screenjoy-installed-consumer',private:true,type:'module',dependencies,devDependencies:{...(browser && {playwright:'1.60.0'}),vite:workspace.devDependencies.vite,typescript:workspace.devDependencies.typescript,vue:'3.5.42','@vitejs/plugin-vue':'6.0.8',react:workspace.dependencies.react,'react-dom':workspace.dependencies['react-dom'],'@types/react':workspace.devDependencies['@types/react'],'@types/react-dom':workspace.devDependencies['@types/react-dom']}},null,2));
if (registry) await installFromRegistry(report, consumer);
else run('npm',['install','--prefer-online','--ignore-scripts','--no-audit','--no-fund','--package-lock','--registry=https://registry.npmjs.org/'],consumer);
const installedLock = JSON.parse(await readFile(join(consumer, 'package-lock.json'), 'utf8'));
const license = await readFile(join(root, 'LICENSE'), 'utf8');
for (const { name, version, integrity } of report) {
  const directory = join(consumer, 'node_modules', name);
  assert(!(await lstat(directory)).isSymbolicLink());
  const installed = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  assert.equal(installed.name, name);
  assert.equal(installed.version, version);
  const locked = installedLock.packages[`node_modules/${name}`];
  if (registry) assert.ok(locked.resolved.startsWith('https://registry.npmjs.org/'), name);
  assert.equal(locked.integrity, integrity, `${name} tarball mismatch`);
  assert.equal(await readFile(join(directory, 'LICENSE'), 'utf8'), license, `${name} license mismatch`);
  if (name !== '@screenjoy/runtime') {
    assert.equal(installed.dependencies?.['@screenjoy/runtime'], version, `${name} must pin the matching runtime`);
  }
}
// Each component must actually inherit from the single runtime in this install.
await writeFile(join(consumer, 'ssr.mjs'), `
  import assert from 'node:assert/strict';
  import { SaverElement } from '@screenjoy/runtime';
  await import('@screenjoy/night-train-poker/tavern');
  for (const name of ${JSON.stringify(Object.keys(dependencies))}) {
    if (name === '@screenjoy/runtime') continue;
    const scene = await import(name);
    assert(Object.values(scene).some(value => typeof value === 'function' && value.prototype instanceof SaverElement),
      name + ' did not load the shared runtime');
  }
`);
run('node',['ssr.mjs'],consumer);
const tags = ['atlas-quest','brick-maze','code-rain','downhill-ski','fish-tank','fractal-generator','game-of-life','night-train-poker','pipes-saver','pocket-golf','star-liner'];
await writeFile(join(consumer,'index.html'),`<!doctype html><html lang="en"><meta charset="UTF-8"><title>Installed Screenjoy consumer</title><body>${tags.map(t=>`<${t} seed="2026" style="width:320px;height:240px"></${t}>`).join('\n')}<div id="vue-root"></div><div id="react-root"></div><script type="module" src="/main.ts"></script></body></html>`);
await writeFile(join(consumer,'main.ts'),all.map(p=>`import ${JSON.stringify(p.manifest.name)};`).join('\n')+'\nconst scene = document.querySelector("star-liner"); scene?.pause(); scene?.play();\n');
await writeFile(join(consumer,'tsconfig.json'),JSON.stringify({compilerOptions:{strict:true,noEmit:true,target:'ES2022',module:'ESNext',moduleResolution:'Bundler',lib:['DOM','ES2022'],types:[],skipLibCheck:false,jsx:'react-jsx',esModuleInterop:true},include:['main.ts','react.tsx','vue.d.ts']},null,2));
await writeFile(join(consumer,'vite.config.js'), `import vue from '@vitejs/plugin-vue'; export default { plugins: [vue({ template: { compilerOptions: { isCustomElement: tag => tag === 'star-liner' } } })] };`);
await writeFile(join(consumer,'Scene.vue'), `<script setup>import {onMounted} from 'vue'; onMounted(() => { void import('@screenjoy/starliner'); });</script><template><star-liner seed="2026" mode="cruise" style="width:320px;height:240px" /></template>`);
await writeFile(join(consumer,'vue.d.ts'), `declare module '*.vue' { import type {DefineComponent} from 'vue'; const component: DefineComponent; export default component; }`);
await writeFile(join(consumer,'react.tsx'), `import {useEffect} from 'react'; import type {StarlinerElement} from '@screenjoy/starliner/element'; import type {DetailedHTMLProps,HTMLAttributes} from 'react'; declare module 'react' { namespace JSX { interface IntrinsicElements { 'star-liner': DetailedHTMLProps<HTMLAttributes<StarlinerElement>,StarlinerElement> & {seed?:string;mode?:'cruise'|'ftl'}; } } } export default function Scene() { useEffect(() => { void import('@screenjoy/starliner'); }, []); return <star-liner seed="2026" mode="cruise" style={{width:320,height:240}} />; }`);
await writeFile(join(consumer,'examples.ts'), await readFile(join(root,'scripts/release/fixtures/examples.ts')));
const main = await readFile(join(consumer,'main.ts'),'utf8');
await writeFile(join(consumer,'main.ts'), main + `import './examples'; import {createApp} from 'vue'; import VueScene from './Scene.vue'; createApp(VueScene).mount('#vue-root'); import {createRoot} from 'react-dom/client'; import {createElement} from 'react'; import ReactScene from './react'; createRoot(document.querySelector('#react-root')!).render(createElement(ReactScene));`);
run('node',['node_modules/typescript/bin/tsc','--noEmit'],consumer);
run('node',['node_modules/vite/bin/vite.js','build'],consumer);
const assets = await readdir(join(consumer,'dist/assets'));
assert.equal(assets.filter(f=>f.endsWith('.webp')).length,16 + 25 + 8,'consumer must emit Train, Tavern, Midnight Express, Cloud Post and Panel Break illustrations');
assert.equal(assets.filter(f=>f.endsWith('.woff2')).length,3,'consumer must emit all Tavern fonts');
assert.equal(assets.filter(f=>f.endsWith('.glb')).length,7,'consumer must emit all seven fish models');
// Reuse existing behavioral tests against the installed archives, without workspace links.
const testSource = await readFile(resolve(root,'tests/pocket-golf-package.test.mjs'),'utf8');
await writeFile(join(consumer,'package.test.mjs'),testSource);
await writeFile(join(consumer, 'api.test.mjs'), await readFile(join(root, 'tests/consumer-api.test.mjs')));
for (const name of ['upgrade.test.mjs', 'saves.json']) {
  await copyFile(join(root, 'scripts/release/fixtures', name), join(consumer, name));
}
run('node',['--test','package.test.mjs','api.test.mjs','upgrade.test.mjs'],consumer);
if (browser) {
  await writeFile(join(consumer,'browser.mjs'), await readFile(join(root,'scripts/release/fixtures/browser.mjs')));
  console.log(run('node', ['browser.mjs'], consumer));
}
const reportName = registry ? 'registry-consumer-report.json' : 'consumer-report.json';
await writeFile(join(output,reportName),JSON.stringify({checkedAt:new Date().toISOString(),consumer,checks:['tarball contents and integrity','matching MIT notices','no workspace symlinks','exact runtime pins and shared runtime instance','Node import without DOM','strict consumer TypeScript', 'Vue SFC and React TSX integration','Vite production build','seven emitted GLBs','installed Golf lifecycle tests','public save parsers and poker engine','Tavern assets',...(browser ? ['Chromium embeds, games and backgrounds'] : [])],packages:report},null,2)+'\n');
console.log(`Passed: ${report.length} installed tarballs at ${workspace.version}, shared runtime, strict types, SSR imports, Vite build, seven GLBs, and Golf lifecycle.\nConsumer: ${consumer}\nReport: ${join(output,reportName)}`);
