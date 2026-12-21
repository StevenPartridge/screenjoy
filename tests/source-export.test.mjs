import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { exportSource } from '../scripts/release/export.mjs';

const entries = ['package.json', '.github', 'docs'];

// Keep the temporary fixture's Git directory and index independent of any parent hooks.
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));

function track(root, ...files) {
  execFileSync('git', ['add', '--force', '--', ...files], { cwd: root, env: gitEnv });
}

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'screenjoy-export-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'docs'));
  await mkdir(join(root, '.github'));
  await writeFile(join(root, 'package.json'), JSON.stringify({ scripts: { 'db:generate': 'private', test: 'node --test' } }));
  execFileSync('git', ['init', '--quiet'], { cwd: root, env: gitEnv });
  track(root, 'package.json');
  return root;
}

test('source exports contain only scanned files with anonymous tar headers', async t => {
  const root = await fixture(t);
  for (const dir of ['.git', '.scratch', 'agents', 'node_modules', 'dist', 'outputs']) {
    await mkdir(join(root, 'docs', dir));
    await writeFile(join(root, 'docs', dir, 'notes.txt'), 'private');
  }
  for (const file of ['.env.local', '.npmrc', 'release.config.json', 'AGENTS.md', 'secret.pem', 'chatgpt-auth.ts']) {
    await writeFile(join(root, 'docs', file), 'private');
  }
  await writeFile(join(root, '.github/ci.yml'), 'public');
  await writeFile(join(root, 'docs/first run.md'), 'x'.repeat(513));
  await mkdir(join(root, '.openai'));
  await writeFile(join(root, '.openai/hosting.json'), 'appgprj_' + '123');
  track(root, '.github/ci.yml', 'docs/first run.md', '.openai/hosting.json', 'docs/agents/notes.txt');
  const { archive, destination, inventory } = await exportSource(root, entries);
  const paths = inventory.map(file => file.path);
  assert.deepEqual(paths.sort(), ['.github/ci.yml', '.openai/hosting.json', 'docs/first run.md', 'package.json']);
  assert.deepEqual(JSON.parse(await readFile(join(destination, '.openai/hosting.json'))), { d1: null, r2: null });
  assert.deepEqual(JSON.parse(await readFile(join(destination, 'package.json'))).scripts, { test: 'node --test' });

  // Read the raw ustar fields. Listing tools can resolve IDs to local account names.
  const tar = gunzipSync(await readFile(archive));
  let offset = 0;
  for (const { path, bytes, sha256 } of inventory) {
    const header = tar.subarray(offset, offset + 512);
    assert.equal(header.toString('utf8', 0, 100).replace(/\0.*$/, ''), './' + path);
    assert.equal(header.toString('ascii', 257, 262), 'ustar');
    assert.equal(parseInt(header.toString('ascii', 108, 116), 8), 0, 'uid');
    assert.equal(parseInt(header.toString('ascii', 116, 124), 8), 0, 'gid');
    assert.ok(header.subarray(265, 329).every(byte => byte === 0), 'empty user and group names');
    assert.equal(parseInt(header.toString('ascii', 124, 136), 8), bytes);
    offset += 512;
    assert.equal(createHash('sha256').update(tar.subarray(offset, offset + bytes)).digest('hex'), sha256);
    offset += Math.ceil(bytes / 512) * 512;
  }
  assert.ok(tar.subarray(offset).every(byte => byte === 0), 'no unreviewed entries');
});

test('only tracked source files may ship, including when Git ignores an ordinary file', async t => {
  const root = await fixture(t);
  await writeFile(join(root, '.gitignore'), '**/dist/\n*.tsbuildinfo\nprivate.md\n');
  await mkdir(join(root, 'docs/dist'));
  await writeFile(join(root, 'docs/dist/output.js'), 'generated');
  await writeFile(join(root, 'docs/cache.tsbuildinfo'), 'generated');
  const path = 'docs/first\nrun.md';
  await writeFile(join(root, path), 'public');
  track(root, path);
  for (const file of ['notes.md', 'private.md']) {
    const notes = join(root, 'docs', file);
    await writeFile(notes, 'private draft');
    await assert.rejects(exportSource(root, entries), /Untracked file in export/);
    await rm(notes);
  }
  await rm(join(root, path));
  await assert.rejects(exportSource(root, entries), /Missing file from export/);
  assert.deepEqual(await readdir(join(root, 'outputs/release')), []);
  await writeFile(join(root, path), 'public');
  const { inventory } = await exportSource(root, entries);
  assert.deepEqual(inventory.map(file => file.path).sort(), ['.openai/hosting.json', path, 'package.json']);
});

test('archive re-exports require a trusted inventory and reproduce the reviewed files', async t => {
  const root = await fixture(t);
  await writeFile(join(root, 'docs/guide.md'), 'reviewed');
  await writeFile(join(root, '.github/ci.yml'), 'public');
  track(root, 'docs', '.github');
  const { inventory, archive } = await exportSource(root, entries);
  const report = join(root, 'outputs/release/source-export.json');
  const unpacked = join(root, 'unpacked');
  await mkdir(unpacked);
  execFileSync('tar', ['-xzf', archive, '-C', unpacked]);
  await assert.rejects(exportSource(root, entries, report), /must use the tracked inventory/);
  await assert.rejects(exportSource(unpacked, entries), /--inventory/);
  assert.deepEqual((await exportSource(unpacked, entries, report)).inventory, inventory);
  await writeFile(join(unpacked, 'docs/guide.md'), 'changed');
  await assert.rejects(exportSource(unpacked, entries, report), /Source inventory mismatch/);
  await writeFile(join(unpacked, 'docs/draft.md'), 'private');
  await assert.rejects(exportSource(unpacked, entries, report), /Untracked file in export/);
});

test('source exports reject private content and symlinks without leaving a snapshot', async t => {
  const root = await fixture(t);
  const file = join(root, 'docs/example.txt');
  await writeFile(file, 'public');
  track(root, file);
  for (const value of [
    'github_pat_' + 'a'.repeat(50), 'npm_' + 'b'.repeat(36), 'appgprj_' + '123',
    'cfat_' + 'a'.repeat(40), 'cfut_' + 'b'.repeat(40),
    'CLOUDFLARE_API_TOKEN=' + 'x'.repeat(40), 'oauth_token = "' + 'x'.repeat(40) + '"',
    JSON.stringify({ refresh_token: 'x'.repeat(40) }), '//registry.npmjs.org/:_authToken=' + 'x'.repeat(40),
    ['','Users','person','file'].join('/'), ['','home','person','file'].join('/'),
    ['C:', 'Users', 'person', 'file'].join('\\'), ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
  ]) {
    await writeFile(file, value);
    await assert.rejects(exportSource(root, entries), /Export requires review/);
  }
  await symlink(file, join(root, 'docs/alias'));
  await assert.rejects(exportSource(root, entries), /Symlinks/);
  assert.deepEqual(await readdir(join(root, 'outputs/release')), []);
});

test('the scanner rejects tokens in tracked filenames without echoing them', async t => {
  const root = await fixture(t);
  const path = 'docs/cfat_' + 'c'.repeat(40) + '.md';
  await writeFile(join(root, path), 'example');
  track(root, path);
  await assert.rejects(exportSource(root, entries), { message: 'Potential secret in an export filename.' });
  assert.deepEqual(await readdir(join(root, 'outputs/release')), []);
});
