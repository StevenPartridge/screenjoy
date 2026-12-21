import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { load } from 'js-yaml';
import { assemble, releaseIdentity, verify } from '../scripts/release/candidate.mjs';
import { checkCI, checkEnvironment, checkRef, stagePlan } from '../scripts/release/workflow.mjs';
import { published, verifySite } from '../scripts/release/verify-release.mjs';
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
  const { build, stage, registry, gallery, live } = workflow.jobs;
  assert.match(build.if, /!github.event.repository.fork/);
  assert.match(build.if, /github.ref_protected/);
  assert.equal(stage.if, 'inputs.release');
  assert.equal(stage.environment, 'npm-production');
  assert.deepEqual(stage.permissions, { contents: 'read', 'id-token': 'write' });
  assert.equal(stage.needs, 'build');
  assert.deepEqual(registry.needs, ['build', 'stage']);
  assert.deepEqual(gallery.needs, ['build', 'registry']);
  assert.deepEqual(live.needs, ['build', 'gallery']);
  assert.equal(gallery.environment.name, 'cloudflare-production');
  const source = JSON.stringify(workflow);
  assert.doesNotMatch(source, /npm publish|NPM_TOKEN|NODE_AUTH_TOKEN|pull_request_target/);
  assert.equal(source.match(/secrets\./g)?.length, 1);
  assert.match(gallery.steps.at(-1).env.CLOUDFLARE_API_TOKEN, /secrets\.CLOUDFLARE_API_TOKEN/);
  for (const job of Object.values(workflow.jobs)) {
    if (job !== stage) assert(!job.permissions?.['id-token']);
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
  config.assets.directory = '../../outputs/candidate/site';
  const upload = JSON.parse(await read('scripts/release/wrangler.jsonc'));
  assert.deepEqual(upload, config);
  assert.deepEqual(Object.keys(upload).sort(), ['assets','compatibility_date','name','preview_urls','routes','workers_dev']);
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
  for (const file of ['index.html', '404.html', 'licenses.txt', '_headers', 'golf/index.html', 'golf/lab/index.html',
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

test('only first-time Atlas Quest requires owner staging, registry verification rejects altered bytes', async () => {
  const [runtime, quest] = identity.names.map(name => ({ name, version: identity.version }));
  const missing = () => Response.json({ error: 'Not found' }, { status: 404 });
  const existing = () => Response.json({ name: runtime.name, 'dist-tags': {latest:'0.1.0'}, versions: {'0.1.0':{version:'0.1.0'}} });
  const list = await stagePlan([runtime, quest], async url => url.endsWith('runtime') ? existing() : missing());
  assert.deepEqual(list.map(pkg => pkg.manual), [false, true]);
  await assert.rejects(stagePlan([runtime], missing));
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
