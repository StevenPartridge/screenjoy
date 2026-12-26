import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { load } from 'js-yaml';
import { assemble, releaseIdentity, verify } from '../scripts/release/candidate.mjs';
import { checkCI, checkEnvironment, checkRef, checkPublisher, environment, publicationPlan, publishPackages } from '../scripts/release/workflow.mjs';
import { published, verifySite, waitForRegistry } from '../scripts/release/verify-release.mjs';
import { root } from '../scripts/release/packages.mjs';

const read = file => readFile(join(root, file), 'utf8');
const workflow = load(await read('.github/workflows/release.yml'));
const commit = '1'.repeat(40);
const tag = 'v' + JSON.parse(await read('package.json')).version;
const identity = await releaseIdentity(tag, commit);

test('release is manual, read-only by default and has no credentialed build or approval bypass', () => {
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch']);
  assert.equal(workflow.on.workflow_dispatch.inputs.release.default, false);
  assert.equal(workflow.concurrency['cancel-in-progress'], false);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  const { build, production, live } = workflow.jobs;
  assert.match(build.if, /!github.event.repository.fork/);
  assert.match(build.if, /github.ref_protected/);
  assert.equal(production.if, 'inputs.release');
  assert.equal(environment, 'cloudflare-production');
  assert.equal(production.environment.name, environment);
  assert.equal(production.needs, 'build');
  assert.deepEqual(live.needs, ['build', 'production']);
  assert.deepEqual(production.permissions, { actions: 'read', contents: 'read', 'id-token': 'write' });
  const source = JSON.stringify(workflow);
  assert.doesNotMatch(source, /npm stage|NPM_TOKEN|NODE_AUTH_TOKEN|pull_request_target/);
  assert.equal(source.match(/secrets\./g)?.length, 1);
  assert.match(production.steps.at(-1).env.CLOUDFLARE_API_TOKEN, /secrets\.CLOUDFLARE_API_TOKEN/);
  assert.deepEqual(production.steps.slice(-5).map(step => step.run), [
    'node scripts/release/workflow.mjs guard', 'node scripts/release/workflow.mjs publish',
    'node scripts/release/workflow.mjs guard', 'node scripts/release/workflow.mjs verify',
    'bash scripts/release/deploy.sh',
  ]);
  for (const job of Object.values(workflow.jobs)) {
    if (job !== production) {
      assert(!job.permissions?.['id-token']);
      assert(!job.environment);
    }
    assert.equal(job.steps[0].with['persist-credentials'], false);
    for (const step of job.steps) {
      if (step.uses) assert.match(step.uses, /^actions\/[a-z-]+@[0-9a-f]{40}$/);
    }
    if (job !== build) {
      const download = job.steps.find(step => step.uses?.startsWith('actions/download-artifact@'));
      assert.match(download.with['artifact-ids'], /needs.build.outputs.artifact/);
      assert.equal(download.with['digest-mismatch'], 'error');
      assert.match(job.env.MANIFEST_SHA256, /needs.build.outputs.manifest/);
    }
  }
});

test('the upload configuration matches the local site without build hooks or bindings', async () => {
  const config = JSON.parse(await read('wrangler.jsonc'));
  delete config.$schema;
  delete config.build;
  delete config.routes;
  config.assets.directory = '../../outputs/candidate/site';
  const upload = JSON.parse(await read('scripts/release/wrangler.jsonc'));
  assert.deepEqual(upload, config);
  assert.deepEqual(Object.keys(upload).sort(), ['assets','compatibility_date','name','preview_urls','workers_dev']);
  assert.equal(upload.name, 'screenjoy');
});

test('a release requires the actual main push workflow on the candidate commit', () => {
  const run = { path: '.github/workflows/ci.yml', head_branch: 'main', head_sha: commit,
    event: 'push', status: 'completed', conclusion: 'success' };
  checkCI({ workflow_runs: [run] }, commit);
  for (const change of [{ path: 'verify' }, { head_branch: 'other' }, { head_sha: '2'.repeat(40) },
    { event: 'pull_request' }, { status: 'in_progress' }, { conclusion: 'failure' }, { conclusion: 'skipped' }]) {
    assert.throws(() => checkCI({ workflow_runs: [{ ...run, ...change }, run] }, commit), /GitHub Actions CI/);
  }
  assert.throws(() => checkCI({ workflow_runs: [] }, commit), /GitHub Actions CI/);
});

test('release tags, protected refs and reviewer settings fail closed', async () => {
  const env = {
    GITHUB_REPOSITORY: 'StevenPartridge/screenjoy', GITHUB_REF: 'refs/heads/main',
    GITHUB_REF_PROTECTED: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_SHA: commit, RELEASE_TAG: tag,
  };
  checkRef(env, () => commit);
  for (const change of [{ GITHUB_REPOSITORY: 'fork/screenjoy' }, { GITHUB_REF_PROTECTED: 'false' },
    { GITHUB_REF: 'refs/heads/test' }, { GITHUB_EVENT_NAME: 'push' }, { RELEASE_TAG: 'v1; echo' }]) {
    assert.throws(() => checkRef({ ...env, ...change }, () => commit));
  }
  for (const ref of ['HEAD', 'refs/remotes/origin/main', 'refs/tags/' + tag + '^{commit}']) {
    assert.throws(() => checkRef(env, value => value === ref ? '2'.repeat(40) : commit));
  }
  await assert.rejects(releaseIdentity('v0.0.0', commit));
  const data = { can_admins_bypass: false, protection_rules: [{ type: 'required_reviewers', reviewers: [{}] }],
    deployment_branch_policy: { custom_branch_policies: true } };
  const rules = { total_count: 1, branch_policies: [{ type: 'branch', name: 'main' }] };
  checkEnvironment(data, rules);
  for (const can_admins_bypass of [true, undefined, null, 'false']) {
    assert.throws(() => checkEnvironment({ ...data, can_admins_bypass }, rules), /administrator bypass/);
  }
  assert.throws(() => checkEnvironment({ ...data, protection_rules: [] }, rules));
  assert.throws(() => checkEnvironment(data, { ...rules, total_count: 2 }));
  assert.throws(() => checkEnvironment(data, { ...rules, branch_policies: [{ type: 'tag', name: 'main' }] }));
});

test('a build tag keeps the npm version and requires the exact protected tag at main', async () => {
  const build = tag + '+build.1';
  const env = {
    GITHUB_REPOSITORY: 'StevenPartridge/screenjoy', GITHUB_REF: 'refs/heads/main',
    GITHUB_REF_PROTECTED: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_SHA: commit, RELEASE_TAG: build,
  };
  assert.deepEqual(await releaseIdentity(build, commit), identity);
  checkRef(env, ref => ['HEAD', 'refs/remotes/origin/main', 'refs/tags/' + build + '^{commit}'].includes(ref) ? commit : '');
  assert.throws(() => checkRef(env, ref => ref.includes('+build.') ? '2'.repeat(40) : commit));
  for (const suffix of ['+build.0', '+build.01', '+build.1.2', '+build.1/test', '-rc.1', '+anything']) {
    assert.throws(() => checkRef({ ...env, RELEASE_TAG: tag + suffix }, () => commit));
    await assert.rejects(releaseIdentity(tag + suffix, commit));
  }
  await assert.rejects(releaseIdentity('v0.0.0+build.1', commit));
  await assert.rejects(releaseIdentity(build, commit, true));
});

test('the candidate and registry checks mount every consumer test read-only', async () => {
  const script = await read('scripts/release/check-installed.sh');
  const consumer = await read('scripts/release/consumer.mjs');
  const tests = [...consumer.matchAll(/['"](tests\/[^'"]+\.test\.mjs)['"]/g)].map(match => match[1]);
  assert.ok(tests.includes('tests/consumer-api.test.mjs'));
  const mounts = script.match(/for path in ([\s\S]*?); do/)[1].split(/\s+/);
  for (const file of tests) assert.ok(mounts.includes(file), 'Missing consumer fixture ' + file);
  assert.match(script, /dst=\/app\/\$path,readonly/);
  assert.match(script, /candidate\).*consumer\.mjs --candidate/);
});

test('manifest binds all package bytes, site assets, release identity and file inventory', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'screenjoy-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const directory = join(temp, 'candidate');
  const site = join(temp, 'static');
  const packages = identity.names.map(name => ({
    name, version: identity.version, filename: name.replace('@screenjoy/', 'screenjoy-') + '-' + identity.version + '.tgz',
    integrity: 'sha512-' + createHash('sha512').update(name).digest('base64'),
  }));
  for (const pkg of packages) await writeFile(join(temp, pkg.filename), pkg.name);
  for (const file of ['index.html', '404.html', 'licenses.txt', 'robots.txt', '_headers', 'golf/index.html', 'golf/lab/index.html',
    ...packages.slice(1).map(pkg => 'scene/' + pkg.name.split('/')[1] + '/index.html')]) {
    await mkdir(join(site, file, '..'), { recursive: true });
    await writeFile(join(site, file), file);
  }
  const digest = await assemble(directory, identity, { consumer: temp, packages }, site);
  const manifest = await verify(directory, identity, digest);
  assert(!JSON.stringify(manifest).includes(temp));
  await assert.rejects(verify(directory, identity, 'wrong digest'));
  await assert.rejects(verify(directory, { ...identity, commit: '2'.repeat(40) }, digest));
  for (const file of ['npm/' + packages[0].filename, 'site/index.html', 'manifest.json']) {
    const path = join(directory, file);
    const original = await readFile(path);
    await writeFile(path, 'changed');
    await assert.rejects(verify(directory, identity, digest));
    await writeFile(path, original);
  }
  await writeFile(join(directory, 'site/extra.js'), 'extra');
  await assert.rejects(verify(directory, identity, digest));
  await symlink(site, join(directory, 'site/link'));
  await assert.rejects(verify(directory, identity, digest), /regular files/);
});

test('registry verification rejects missing packages and altered bytes', async () => {
  const runtime = { name: identity.names[0], version: '0.2.0' };
  const missing = () => Response.json({ error: 'Not found' }, { status: 404 });
  await assert.rejects(publicationPlan([runtime], false, missing), /HTTP 404/);
  const pkg = { ...runtime, filename: 'screenjoy-runtime-0.2.0.tgz', integrity: 'sha512-example' };
  const dist = { integrity: pkg.integrity, tarball:'https://registry.npmjs.org/@screenjoy/runtime/-/runtime-0.2.0.tgz' };
  assert.equal(await published(pkg, missing), false);
  assert(await published(pkg, async () => Response.json({ ...runtime, dist })));
  for (const change of [{ integrity: 'different' }, { tarball: 'https://example.com/runtime.tgz' }]) {
    await assert.rejects(published(pkg, async () => Response.json({ ...runtime, dist: { ...dist, ...change } })));
  }
});

const revalidate = 'public, max-age=0, must-revalidate';
const immutable = 'public, max-age=31536000, immutable';

test('live verification checks bytes and canonical URLs including the error page', async () => {
  const paths = [];
  const files = ['index.html', 'golf/index.html', 'scene/atlas-quest/index.html', '404.html', 'licenses.txt', 'release.txt', 'assets/site-123.js', '_headers'];
  const site = Object.fromEntries(files.map(file => [file, createHash('sha256').update(file).digest('hex')]));
  await verifySite(site, async url => {
    assert.equal(url.origin, 'https://screenjoy.didish.art');
    const file = files[paths.length];
    paths.push(url.pathname);
    return new Response(file, {
      status: file === '404.html' ? 404 : 200,
      headers: { 'Cache-Control': file.startsWith('assets/') ? immutable : revalidate },
    });
  });
  assert.deepEqual(paths, ['/', '/golf', '/scene/atlas-quest', '/screenjoy-release-missing', '/licenses.txt', '/release.txt', '/assets/site-123.js']);
  await assert.rejects(verifySite(site, async () => new Response('stale', { headers: { 'Cache-Control': revalidate } })), /index.html/);
});

test('live verification requires one cache lifetime per response even when the bytes match', async () => {
  const digest = createHash('sha256').update('body').digest('hex');
  for (const [file, wrong] of [['index.html', immutable], ['release.txt', immutable], ['assets/model-123.glb', revalidate]]) {
    for (const value of [null, wrong, revalidate + ', ' + immutable, immutable + ', max-age=31536000']) {
      const headers = value ? { 'Cache-Control': value } : {};
      await assert.rejects(verifySite({ [file]: digest }, async () => new Response('body', { headers })), /Cache-Control/);
    }
  }
  await verifySite({ 'assets/site-123.css': digest }, async () => new Response('body', {
    headers: { 'Cache-Control': 'IMMUTABLE,public, max-age=31536000' },
  }));
});

test('direct publishing is restricted to the production job with GitHub OIDC', () => {
  const env = {
    GITHUB_JOB: 'production', GITHUB_RUN_ATTEMPT: '1',
    GITHUB_WORKFLOW_REF: 'StevenPartridge/screenjoy/.github/workflows/release.yml@refs/heads/main',
    ACTIONS_ID_TOKEN_REQUEST_URL: 'example', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'example',
  };
  checkPublisher(env);
  for (const key of Object.keys(env)) assert.throws(() => checkPublisher({ ...env, [key]: '' }));
  for (const key of ['NPM_TOKEN', 'NODE_AUTH_TOKEN', 'NPM_ID_TOKEN', 'CLOUDFLARE_API_TOKEN']) {
    assert.throws(() => checkPublisher({ ...env, [key]: 'unexpected' }));
  }
});

const packages = identity.names.map(name => ({
  name, version: '0.2.0', filename: name.replace('@screenjoy/', 'screenjoy-') + '-0.2.0.tgz',
  integrity: 'sha512-' + createHash('sha512').update(name).digest('base64'),
}));

function fakeRegistry(publishedNames) {
  return async url => {
    const pkg = packages.find(p => decodeURIComponent(url).includes(p.name));
    const { name, version, filename, integrity } = pkg;
    const dist = { integrity, tarball: 'https://registry.npmjs.org/' + name + '/-/' + filename.slice(10) };
    const present = publishedNames.includes(name);
    if (url === dist.tarball) return present ? new Response(name) : new Response(null, { status: 404 });
    if (url.endsWith('/' + version)) {
      return present ? Response.json({ name, version, dist }) : new Response(null, { status: 404 });
    }
    const latest = present ? version : '0.1.0';
    return Response.json({ name, 'dist-tags': { latest }, versions: { [latest]: { version: latest, dist } } });
  };
}

test('runtime install gates all eleven scenes, including Atlas Quest, before registry checks', async () => {
  const plan = await publicationPlan(packages, false, fakeRegistry([]));
  const events = [];
  const publish = pkg => events.push(pkg.name);
  await publishPackages(plan, publish, phase => events.push(phase));
  assert.deepEqual(events, [identity.names[0], 'runtime', ...identity.names.slice(1), 'registry']);
  events.length = 0;
  await assert.rejects(publishPackages(plan, publish, () => { throw new Error('bad runtime'); }), /bad runtime/);
  assert.deepEqual(events, [identity.names[0]]);
  await assert.rejects(publicationPlan(packages, false, fakeRegistry([identity.names.at(-1)])), /already published/);
});

test('retry verifies published bytes and skips exactly the existing versions', async () => {
  const request = fakeRegistry(identity.names.slice(0, 3));
  const plan = await publicationPlan(packages, true, request);
  const events = [];
  await publishPackages(plan, pkg => events.push(pkg.name), phase => events.push(phase));
  assert.deepEqual(events, ['runtime', ...identity.names.slice(3), 'registry']);
  await assert.rejects(publicationPlan([{ ...packages[0], integrity: 'wrong' }], true, request), /bytes/);
});

test('wait for both npm indexes after the version endpoint becomes visible', async () => {
  const request = fakeRegistry(identity.names);
  let pauses = 0;
  await waitForRegistry([packages[0]], (url, opts) => {
    if (!pauses && opts.headers?.accept === 'application/vnd.npm.install-v1+json') return fakeRegistry([])(url);
    return request(url);
  }, () => { pauses++; });
  assert.equal(pauses, 1);
  await assert.rejects(waitForRegistry([packages[0]], async (url, opts) => {
    const data = await (await request(url)).json();
    if (opts.headers) data.versions['0.2.0'].dist.integrity = 'different';
    return Response.json(data);
  }), /index bytes/);
});

test('a seven-minute tarball delay stays inside the same approval for runtime and scenes', async () => {
  const request = fakeRegistry(identity.names);
  const plan = await publicationPlan(packages, false, fakeRegistry([]));
  const writes = [];
  const downloads = [];
  await publishPackages(plan, pkg => writes.push(pkg.name), async phase => {
    const runtime = phase === 'runtime';
    const delayed = runtime ? 'runtime' : 'atlas-quest';
    let elapsed = 0;
    await waitForRegistry(runtime ? packages.slice(0, 1) : packages, (url, opts) => {
      if (url.endsWith('.tgz')) {
        assert.equal(opts.redirect, 'error');
        assert.equal(opts.cache, 'no-store');
        assert(opts.signal instanceof AbortSignal);
        if (url.endsWith('/' + delayed + '-0.2.0.tgz') && elapsed < 420_000) {
          assert.equal(writes.length, runtime ? 1 : packages.length);
          return new Response(null, { status: 404 });
        }
        downloads.push(url);
      }
      return request(url);
    }, ms => { elapsed += ms; });
    assert(elapsed >= 420_000);
  });
  assert.deepEqual(writes, identity.names);
  assert.equal(downloads.length, packages.length + 1);
  assert.equal(new Set(downloads).size, packages.length);
});

test('an unavailable tarball times out and identifies the blocked package', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const request = fakeRegistry(identity.names);
  const missing = url => url.endsWith('.tgz') ? new Response(null, { status: 404 }) : request(url);
  await assert.rejects(waitForRegistry([packages[0]], missing, ms => t.mock.timers.tick(ms)),
    /timed out.*@screenjoy\/runtime.*tarball/);
  assert.equal(Date.now(), 12 * 60_000);
});

test('unexpected tarball bytes, redirects and denied requests fail without retries', async () => {
  const request = fakeRegistry(identity.names);
  for (const [status, message] of [[200, /tarball integrity/], [302, /302/], [403, /403/]]) {
    await assert.rejects(waitForRegistry([packages[0]], url => url.endsWith('.tgz')
      ? new Response('unexpected', { status }) : request(url), () => assert.fail('unexpected retry')), message);
  }
});

test('npm install can see a different cache, but only an exact release tarball 404 is retried', async () => {
  const request = fakeRegistry(identity.names);
  const tarball = 'https://registry.npmjs.org/@screenjoy/runtime/-/runtime-0.2.0.tgz';
  const failure = (url, code = 'E404') => Object.assign(new Error('install failed'), {
    stderr: 'npm error code ' + code + '\nnpm error 404 Not Found - GET ' + url + ' - Not found',
  });
  let attempts = 0;
  let pauses = 0;
  await waitForRegistry(packages, request, () => { pauses++; }, () => {
    if (++attempts === 1) throw failure(tarball);
    if (attempts === 2) {
      const noDetail = failure(tarball);
      noDetail.stderr = noDetail.stderr.replace(' - Not found', '\r\n');
      throw noDetail;
    }
  });
  assert.equal(attempts, 3);
  assert.equal(pauses, 2);
  for (const error of [failure(tarball + '.other'), failure(tarball, 'EINTEGRITY'), failure('https://example.org/file.tgz')]) {
    await assert.rejects(waitForRegistry(packages, request, () => assert.fail('unexpected retry'),
      () => { throw error; }), error);
  }
});

test('only a single Cloudflare-managed robots prefix may precede the exact reviewed bytes', async () => {
  const original = 'User-agent: *\nAllow: /\n';
  const digest = createHash('sha256').update(original).digest('hex');
  const prefix = '# Policy\n\n# BEGIN Cloudflare Managed content\n\nUser-agent: *\nContent-Signal: ai-train=no\n' +
    'Disallow: /private\n# END Cloudflare Managed Content\n\n';
  const check = (body, file = 'robots.txt') => verifySite({ [file]: digest },
    () => new Response(body, { headers: { 'Cache-Control': revalidate } }));
  await check(original);
  await check(prefix + original);
  await check(prefix.replaceAll('\n', '\r\n') + original);
  for (const body of [prefix, prefix + original.trim(), prefix + original + 'x', prefix + prefix + original,
    'User-agent: *\n' + prefix + original, prefix.replace('BEGIN', 'OTHER') + original,
    prefix.replace('END', 'OTHER') + original, prefix + 'Disallow: /\n' + original]) {
    await assert.rejects(check(body), /robots.txt/);
  }
  await assert.rejects(check(prefix + original, 'licenses.txt'), /licenses.txt/);
});

test('Cloudflare deploys exactly the uploaded Worker version and never applies triggers', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'screenjoy-rollout-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const bin = join(cwd, 'node_modules/.bin');
  await mkdir(bin, { recursive: true });
  const id = '12345678-abcd-4321-abcd-1234567890ab';
  await writeFile(join(bin, 'wrangler'), `#!/bin/sh
set -eu
echo "$*" >> commands
case "$1 $2" in
  "deployments list") echo '[{"versions":[{"version_id":"previous","percentage":100}]}]' ;;
  "versions upload") echo "$RECEIPT" > "$WRANGLER_OUTPUT_FILE_PATH" ;;
  "versions deploy") test "$3" = "$EXPECTED@100%" ;;
  *) exit 3 ;;
esac
`, { mode: 0o755 });
  const deploy = receipt => execFileSync('bash', [join(root, 'scripts/release/deploy.sh')], {
    cwd, stdio: 'pipe',
    env: {
      PATH: process.env.PATH, TMPDIR: cwd, RELEASE_TAG: tag, GITHUB_SHA: commit, GITHUB_STEP_SUMMARY: 'summary',
      CLOUDFLARE_API_TOKEN: 'stub', CLOUDFLARE_ACCOUNT_ID: 'stub', RECEIPT: receipt, EXPECTED: id,
    },
  });
  const receipt = JSON.stringify({ type: 'version-upload', version: 1, worker_name: 'screenjoy', version_id: id });
  deploy(receipt);
  for (const bad of ['', receipt.replace('screenjoy', 'other'), receipt.replace(id, 'invalid'), receipt + '\n' + receipt]) {
    assert.throws(() => deploy(bad));
  }
  const log = await readFile(join(cwd, 'commands'), 'utf8');
  assert.equal(log.split('\n').filter(line => line.startsWith('versions deploy')).length, 1);
  assert.doesNotMatch(log, /triggers/);
  assert.match(await readFile(join(cwd, 'summary'), 'utf8'), /Previous version: previous/);
});

test('gallery deployments require a dedicated tag, protected review and no npm authority', async () => {
  const gallery = load(await read('.github/workflows/gallery.yml'));
  assert.deepEqual(Object.keys(gallery.on), ['workflow_dispatch']);
  assert.equal(gallery.on.workflow_dispatch.inputs.release.default, false);
  assert.deepEqual(gallery.concurrency, workflow.concurrency);
  assert.equal(gallery.env.GALLERY_ONLY, 'true');
  const { build, production, live } = gallery.jobs;
  assert.deepEqual(build, workflow.jobs.build);
  assert.deepEqual(live, workflow.jobs.live);
  const original = workflow.jobs.production;
  assert.deepEqual(production.environment, original.environment);
  assert.equal(production.if, 'inputs.release');
  assert.equal(production.needs, 'build');
  assert.deepEqual(production.permissions, { contents: 'read', actions: 'read' });
  assert.deepEqual(production.steps, [...original.steps.slice(0,-5), ...original.steps.slice(-3)]);
  assert.doesNotMatch(JSON.stringify(gallery), /id-token|workflow.mjs publish/);
  const galleryTag = tag + '-gallery.1';
  const release = await releaseIdentity(galleryTag, commit, true);
  assert.equal(release.version, galleryTag.slice(1));
  assert.equal(release.galleryOnly, true);
  await assert.rejects(releaseIdentity(tag, commit, true));
  await assert.rejects(releaseIdentity(galleryTag, commit));
  const env = { GITHUB_REPOSITORY: 'StevenPartridge/screenjoy', GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_REF: 'refs/heads/main', GITHUB_REF_PROTECTED: 'true', RELEASE_TAG: galleryTag, GITHUB_SHA: commit,
    GALLERY_ONLY: 'true', GITHUB_WORKFLOW_REF: 'StevenPartridge/screenjoy/.github/workflows/gallery.yml@refs/heads/main' };
  checkRef(env, () => commit);
  assert.throws(() => checkRef({ ...env, RELEASE_TAG: tag }, () => commit));
  assert.throws(() => checkRef({ ...env, GALLERY_ONLY: '' }, () => commit));
  assert.throws(() => checkRef({ ...env, GITHUB_WORKFLOW_REF: 'other' }, () => commit));
});
