import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assemble, candidate, packageTagVersion, releaseIdentity, verifiedCandidate } from './candidate.mjs';
import { published, indexed } from './verify-release.mjs';
import { registryStatus } from './readiness.mjs';

export function checkRef(env, resolve) {
  assert.equal(env.GITHUB_REPOSITORY, 'StevenPartridge/screenjoy');
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(env.GITHUB_REF, 'refs/heads/main');
  assert.equal(env.GITHUB_REF_PROTECTED, 'true');
  if (env.GALLERY_ONLY === 'true') {
    assert.equal(env.GITHUB_WORKFLOW_REF, 'StevenPartridge/screenjoy/.github/workflows/gallery.yml@refs/heads/main');
    assert.match(env.RELEASE_TAG, /^v\d+\.\d+\.\d+-gallery\.[1-9]\d*$/);
  } else packageTagVersion(env.RELEASE_TAG);
  for (const ref of ['HEAD', 'refs/remotes/origin/main', 'refs/tags/' + env.RELEASE_TAG + '^{commit}']) {
    assert.equal(resolve(ref), env.GITHUB_SHA, 'Unexpected release commit for ' + ref);
  }
}

export function checkEnvironment(data, rules) {
  assert.equal(data.can_admins_bypass, false, data.name + ' must disable administrator bypass');
  assert(data.protection_rules?.some(rule => rule.type === 'required_reviewers' && rule.reviewers?.length),
    data.name + ' needs at least one required reviewer');
  assert(data.deployment_branch_policy?.custom_branch_policies, data.name + ' must restrict deployment branches');
  assert.equal(rules.total_count, 1, data.name + ' must allow only the main branch');
  const [main] = rules.branch_policies;
  assert.equal(main.type, 'branch');
  assert.equal(main.name, 'main');
}

// Check the actual Actions workflow, even if another integration reports a
// successful status named "verify". Only the reviewed main commit can release.
export function checkCI({ workflow_runs: runs }, sha) {
  const run = runs?.[0];
  assert(run && run.path === '.github/workflows/ci.yml' && run.head_sha === sha &&
    run.head_branch === 'main' && run.event === 'push' &&
    run.status === 'completed' && run.conclusion === 'success',
  'Wait for the GitHub Actions CI workflow on this main commit to pass before releasing.');
}

export const environment = 'cloudflare-production';

export async function publicationPlan(packages, retry, request = fetch) {
  assert.equal(packages[0]?.name, '@screenjoy/runtime');
  // Resolve every package before writing anything. On a failed-job retry,
  // skip only already-published versions with the same bytes and latest tag.
  return Promise.all(packages.map(async pkg => {
    if (retry && await published(pkg, request)) {
      assert(await indexed(pkg, request), 'Published version is not current in both npm indexes: ' + pkg.name);
      return { pkg, skip: true };
    }
    await registryStatus(pkg, request);
    return { pkg, skip: false };
  }));
}

export async function publishPackages(plan, publish, check) {
  const [runtime, ...scenes] = plan;
  assert.equal(runtime.pkg.name, '@screenjoy/runtime');
  if (!runtime.skip) await publish(runtime.pkg);
  await check('runtime');
  for (const { pkg, skip } of scenes) {
    if (!skip) await publish(pkg);
  }
  await check('registry');
}

export function checkPublisher(env) {
  assert.equal(env.GITHUB_JOB, 'production');
  assert.equal(env.GITHUB_WORKFLOW_REF,
    'StevenPartridge/screenjoy/.github/workflows/release.yml@refs/heads/main');
  assert.match(env.GITHUB_RUN_ATTEMPT, /^[1-9]\d*$/);
  assert(env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN, 'GitHub OIDC required');
  assert(!env.NPM_TOKEN && !env.NODE_AUTH_TOKEN && !env.NPM_ID_TOKEN && !env.CLOUDFLARE_API_TOKEN,
    'Use GitHub OIDC only');
}

function guard(env) {
  const get = path => JSON.parse(execFileSync('gh', ['api', 'repos/' + env.GITHUB_REPOSITORY + path]));
  for (const ref of ['heads/main', 'tags/' + env.RELEASE_TAG]) {
    const { object } = get('/git/ref/' + ref);
    assert.equal(object.type, 'commit', 'Use a lightweight release tag');
    assert.equal(object.sha, env.GITHUB_SHA, 'Unexpected remote ref ' + ref);
  }
  checkCI(get('/actions/workflows/ci.yml/runs?branch=main&event=push&per_page=1&head_sha=' + env.GITHUB_SHA), env.GITHUB_SHA);
  const endpoint = '/environments/' + environment;
  checkEnvironment(get(endpoint), get(endpoint + '/deployment-branch-policies'));
}

async function main(command) {
  const env = process.env;
  checkRef(env, ref => execFileSync('git', ['rev-parse', '--verify', ref], { encoding: 'utf8' }).trim());
  const identity = await releaseIdentity(env.RELEASE_TAG, env.GITHUB_SHA, env.GALLERY_ONLY === 'true');
  switch (command) {
    case 'guard':
      guard(env);
      break;
    case 'build': {
      const report = identity.galleryOnly ? { packages: [] } : JSON.parse(await readFile('outputs/release/consumer-report.json'));
      const digest = await assemble(candidate, identity, report, 'dist/site');
      if (!identity.galleryOnly) {
        await publicationPlan(report.packages, false);
        // Rehearse the same read-only mounts, fixtures and install checks
        // used after publication, while npm writes are still impossible.
        execFileSync('bash', ['scripts/release/check-installed.sh', 'candidate'], {
          stdio: 'inherit', env: { ...env, MANIFEST_SHA256: digest },
        });
      }
      await appendFile(env.GITHUB_OUTPUT, 'manifest=' + digest + '\n');
      await appendFile(env.GITHUB_STEP_SUMMARY, [
        '## ' + env.RELEASE_TAG + ' at ' + identity.commit, '', 'Manifest SHA-256 `' + digest + '`', '',
        ...report.packages.map(pkg => '- ' + pkg.name + ' `' + pkg.integrity + '`'), '',
      ].join('\n'));
      break;
    }
    case 'publish': {
      assert(!identity.galleryOnly, 'Gallery tags cannot publish packages');
      checkPublisher(env);
      const { packages } = await verifiedCandidate();
      const plan = await publicationPlan(packages, env.GITHUB_RUN_ATTEMPT !== '1');
      await publishPackages(plan, pkg => {
        execFileSync('npm', ['publish', join(candidate, 'npm', pkg.filename), '--ignore-scripts',
          '--access=public', '--registry=https://registry.npmjs.org/'], { stdio: 'inherit' });
      }, phase => execFileSync('bash', ['scripts/release/check-installed.sh', phase], { stdio: 'inherit' }));
      break;
    }
    case 'verify':
      await verifiedCandidate();
      break;
    default: throw new Error('Unknown workflow action');
  }
}

if (process.argv[1] === import.meta.filename) await main(process.argv[2]);
