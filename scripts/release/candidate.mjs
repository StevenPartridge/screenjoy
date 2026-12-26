import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './packages.mjs';
import { packageBlockers, releasePlan } from './readiness.mjs';

export const candidate = join(root, 'outputs/candidate');
const hash = data => createHash('sha256').update(data).digest('hex');
const integrity = data => 'sha512-' + createHash('sha512').update(data).digest('base64');

async function files(directory, prefix = '') {
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.match(entry.name, /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/, 'Unexpected artifact path');
    const path = prefix + entry.name;
    if (entry.isDirectory()) paths.push(...await files(join(directory, entry.name), path + '/'));
    else {
      assert(entry.isFile(), 'Only regular files are accepted');
      paths.push(path);
    }
  }
  return paths.sort();
}

// A new build tag can correct release tooling before publication without
// moving a protected tag or changing the version exposed to npm consumers.
export function packageTagVersion(tag) {
  const match = /^v(\d+\.\d+\.\d+)(?:\+build\.[1-9]\d*)?$/.exec(tag);
  assert(match, 'Expected a package release tag');
  return match[1];
}

export async function releaseIdentity(tag, commit, galleryOnly = false) {
  const plan = await releasePlan();
  const { version } = plan.workspace;
  assert.deepEqual(packageBlockers(plan), []);
  if (galleryOnly) {
    assert.match(tag, /^v\d+\.\d+\.\d+-gallery\.[1-9]\d*$/);
    assert.equal(tag.split('-')[0], 'v' + version);
  } else assert.equal(packageTagVersion(tag), version, 'Tag must match every workspace version');
  assert.match(commit, /^[a-f0-9]{40}$/);
  const names = plan.all.map(p => p.manifest.name);
  const example = JSON.parse(await readFile(join(root, 'release.config.example.json')));
  assert.deepEqual(names, example.packages);
  assert.equal(names[0], '@screenjoy/runtime');
  for (const { manifest } of plan.all) {
    assert.deepEqual(manifest.publishConfig, { access: 'public' });
    assert.equal(manifest.repository.url, 'git+https://github.com/StevenPartridge/screenjoy.git');
    assert(!manifest.private && manifest.license === 'MIT' && manifest.homepage && manifest.bugs?.url);
  }
  return galleryOnly ? { version: tag.slice(1), commit, names, galleryOnly } : { version, commit, names };
}

function filename(name, version) {
  return name.replace('@screenjoy/', 'screenjoy-') + '-' + version + '.tgz';
}

async function inventory(directory, { version, commit, names, galleryOnly }) {
  const paths = await files(directory);
  const packages = [];
  const site = {};
  for (const name of galleryOnly ? [] : names) {
    const file = filename(name, version);
    const data = await readFile(join(directory, 'npm', file));
    packages.push({ name, version, filename: file, integrity: integrity(data) });
  }
  for (const path of paths.filter(path => path.startsWith('site/'))) {
    const asset = path.slice(5);
    assert.match(asset, /(?:^_headers$|\.(?:html|js|css|glb|webp|png|svg|ico|txt|woff2)$)/);
    site[asset] = hash(await readFile(join(directory, path)));
  }
  for (const file of ['index.html', '404.html', '_headers', 'licenses.txt', 'robots.txt', 'release.txt', 'golf/index.html',
    'golf/lab/index.html', ...names.slice(1).map(name => 'scene/' + name.split('/')[1] + '/index.html')]) {
    assert(site[file], 'Missing ' + file);
  }
  assert.equal(site['release.txt'], hash(version + ' ' + commit + '\n'));
  assert.deepEqual(paths.filter(path => path !== 'manifest.json' && !path.startsWith('site/')),
    packages.map(pkg => 'npm/' + pkg.filename).sort(), 'Unlisted artifact files');
  return { version, commit, packages, site };
}

export async function assemble(directory, identity, report, siteRoot) {
  // Never reuse an output tree. The report itself contains private absolute paths.
  await mkdir(directory);
  if (!identity.galleryOnly) await mkdir(join(directory, 'npm'));
  assert.deepEqual(report.packages.map(pkg => pkg.name), identity.galleryOnly ? [] : identity.names);
  for (const pkg of report.packages) {
    assert.equal(pkg.version, identity.version);
    assert.equal(pkg.filename, filename(pkg.name, identity.version));
    await copyFile(join(report.consumer, pkg.filename), join(directory, 'npm', pkg.filename));
  }
  for (const path of await files(siteRoot)) {
    const dest = join(directory, 'site', path);
    await mkdir(join(dest, '..'), { recursive: true });
    await copyFile(join(siteRoot, path), dest);
  }
  const marker = identity.version + ' ' + identity.commit + '\n';
  await writeFile(join(directory, 'site/release.txt'), marker, { flag: 'wx' });
  const manifest = await inventory(directory, identity);
  assert.deepEqual(manifest.packages.map(pkg => pkg.integrity), report.packages.map(pkg => pkg.integrity));
  const data = JSON.stringify(manifest, null, 2) + '\n';
  await writeFile(join(directory, 'manifest.json'), data);
  return hash(data);
}

// The expected digest comes from a job output, outside the downloaded artifact.
export async function verify(directory, identity, expected) {
  const data = await readFile(join(directory, 'manifest.json'));
  assert.equal(hash(data), expected, 'Manifest digest mismatch');
  const manifest = JSON.parse(data);
  assert.deepEqual(await inventory(directory, identity), manifest, 'Candidate does not match the tested build');
  return manifest;
}

export async function verifiedCandidate() {
  const identity = await releaseIdentity(process.env.RELEASE_TAG, process.env.GITHUB_SHA, process.env.GALLERY_ONLY === 'true');
  return verify(candidate, identity, process.env.MANIFEST_SHA256);
}
