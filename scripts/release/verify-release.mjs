import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { verifiedCandidate } from './candidate.mjs';

const registry = 'https://registry.npmjs.org/';
const options = () => ({ signal: AbortSignal.timeout(15_000), redirect: 'error', cache: 'no-store' });

export async function published(pkg, request = fetch) {
  const response = await request(registry + pkg.name.replace('/', '%2f') + '/' + pkg.version, options());
  if (response.status === 404) return false;
  assert.equal(response.status, 200, pkg.name);
  const data = await response.json();
  assert.equal(data.name, pkg.name);
  assert.equal(data.version, pkg.version);
  assert.equal(data.dist?.integrity, pkg.integrity, 'Unexpected registry bytes for ' + pkg.name);
  assert.equal(data.dist.tarball, registry + pkg.name + '/-/' + pkg.filename.replace(/^screenjoy-/, ''));
  return true;
}

// npm's version endpoint can become visible before its installation indexes.
export async function indexed(pkg, request = fetch) {
  const url = registry + pkg.name.replace('/', '%2f');
  for (const accept of ['application/vnd.npm.install-v1+json', 'application/json']) {
    const response = await request(url, { ...options(), headers: { accept } });
    if (response.status === 404) return false;
    assert.equal(response.status, 200, pkg.name);
    const data = await response.json();
    assert.equal(data.name, pkg.name);
    const entry = data.versions?.[pkg.version];
    if (!entry) return false;
    assert.equal(entry.version, pkg.version);
    assert.equal(entry.dist?.integrity, pkg.integrity, 'Unexpected registry index bytes for ' + pkg.name);
    if (data['dist-tags']?.latest !== pkg.version) return false;
  }
  return true;
}

export async function waitForRegistry(packages, request = fetch, pause = delay) {
  const waiting = new Set(packages);
  for (let attempt = 0; attempt < 30; attempt++) {
    for (const pkg of waiting) {
      if (await published(pkg, request) && await indexed(pkg, request)) waiting.delete(pkg);
    }
    if (!waiting.size) return;
    console.log('Waiting for npm indexes: ' + [...waiting].map(pkg => pkg.name).join(', '));
    await pause(10000);
  }
  throw new Error('npm propagation timed out. Check the registry before retrying failed jobs.');
}

async function verifyRuntime(runtime) {
  const cwd = await mkdtemp(join(tmpdir(), 'screenjoy-runtime-'));
  await writeFile(join(cwd, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--prefer-online', '--ignore-scripts', '--no-audit', '--no-fund',
    '--registry=' + registry, runtime.name + '@' + runtime.version], { cwd, stdio: 'inherit' });
  const lock = JSON.parse(await readFile(join(cwd, 'package-lock.json')));
  assert.equal(lock.packages['node_modules/' + runtime.name].integrity, runtime.integrity);
  execFileSync('node', ['--input-type=module', '-e', `
    import { SaverElement, normalizeSpeed } from '@screenjoy/runtime';
    if (typeof SaverElement !== 'function' || normalizeSpeed('3', 1) !== 3) process.exit(1);
  `], { cwd, stdio: 'inherit' });
  console.log('Runtime verified.');
}

// Only remove one leading managed block. The original bytes, including
// whitespace, must still match the reviewed file exactly.
function originRobots(body) {
  const text = body.toString('latin1');
  const begin = /^# BEGIN Cloudflare Managed content$/gmi;
  const end = /^# END Cloudflare Managed content\r?\n\r?\n/gmi;
  const starts = [...text.matchAll(begin)];
  const ends = [...text.matchAll(end)];
  if (starts.length !== 1 || ends.length !== 1 || starts[0].index >= ends[0].index) return body;
  const preamble = text.slice(0, starts[0].index);
  const directives = text.slice(starts[0].index + starts[0][0].length, ends[0].index);
  if (!preamble.split(/\r?\n/).every(line => !line.trim() || line.startsWith('#'))) return body;
  if (!/^User-agent: /mi.test(directives) || !/^(?:Content-Signal|Disallow): /mi.test(directives)) return body;
  return body.subarray(ends[0].index + ends[0][0].length);
}

export async function verifySite(site, request = fetch) {
  for (const [file, digest] of Object.entries(site)) {
    if (file === '_headers') continue;
    const missing = file === '404.html';
    const route = missing ? 'screenjoy-release-missing' : file.replace(/(^|\/)index\.html$/, '');
    const url = new URL(route, 'https://screenjoy.didish.art/');
    url.searchParams.set('check', digest.slice(0, 12));
    const response = await request(url, options());
    assert.equal(response.status, missing ? 404 : 200, file);
    const cache = response.headers.get('cache-control') ?? '';
    // Header order and casing may vary. Preserve duplicates to catch overlapping rules.
    const expected = file.startsWith('assets/')
      ? ['public', 'max-age=31536000', 'immutable']
      : ['public', 'max-age=0', 'must-revalidate'];
    assert.deepEqual(cache.toLowerCase().split(',').map(value => value.trim()).sort(), expected.sort(),
      'Unexpected Cache-Control for ' + file + ': ' + cache);
    const body = Buffer.from(await response.arrayBuffer());
    const original = file === 'robots.txt' ? originRobots(body) : body;
    assert.equal(createHash('sha256').update(original).digest('hex'), digest, file);
  }
}

if (process.argv[1] === import.meta.filename) {
  const { packages, site } = await verifiedCandidate();
  if (process.argv[2] === 'runtime') {
    await waitForRegistry([packages[0]]);
    await verifyRuntime(packages[0]);
  } else if (process.argv[2] === 'registry') {
    await waitForRegistry(packages);
    execFileSync('node', ['scripts/release/consumer.mjs', '--registry'], { stdio: 'inherit' });
  } else if (process.argv[2] === 'site') {
    for (let attempt = 1; ; attempt++) {
      try { await verifySite(site); break; }
      catch (error) {
        if (attempt >= 5) throw error;
        console.warn('Live assets not yet verified. Retrying in 10 seconds.');
        await delay(10000);
      }
    }
  } else throw new Error('Expected registry or site');
}
