import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { assemble, candidate, releaseIdentity, verifiedCandidate } from './candidate.mjs';
import { registryStatus } from './readiness.mjs';

export function checkRef(env, resolve) {
  assert.equal(env.GITHUB_REPOSITORY, 'StevenPartridge/screenjoy');
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(env.GITHUB_REF, 'refs/heads/main');
  assert.equal(env.GITHUB_REF_PROTECTED, 'true');
  assert.match(env.RELEASE_TAG, /^v\d+\.\d+\.\d+$/);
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

export async function stagePlan(packages, request) {
  // Resolve the entire list before the first write. A new package has no OIDC binding yet.
  const statuses = await Promise.all(packages.map(pkg => registryStatus(pkg, request)));
  return packages.map((pkg, index) => ({ ...pkg, manual: statuses[index] === 'new package' }));
}

async function main(command) {
  const env = process.env;
  checkRef(env, ref => execFileSync('git', ['rev-parse', '--verify', ref], { encoding: 'utf8' }).trim());
  const identity = await releaseIdentity(env.RELEASE_TAG, env.GITHUB_SHA);
  switch (command) {
    case 'guard': {
      const get = path => JSON.parse(execFileSync('gh', ['api', 'repos/' + env.GITHUB_REPOSITORY + path]));
      checkCI(get('/actions/workflows/ci.yml/runs?branch=main&event=push&per_page=1&head_sha=' + env.GITHUB_SHA), env.GITHUB_SHA);
      for (const name of ['npm-production', 'cloudflare-production']) {
        const endpoint = '/environments/' + name;
        checkEnvironment(get(endpoint), get(endpoint + '/deployment-branch-policies'));
      }
      break;
    }
    case 'build': {
      const report = JSON.parse(await readFile('outputs/release/consumer-report.json'));
      const digest = await assemble(candidate, identity, report, 'dist/site');
      const packages = await stagePlan(report.packages);
      await appendFile(env.GITHUB_OUTPUT, 'manifest=' + digest + '\n');
      await appendFile(env.GITHUB_STEP_SUMMARY, [
        '## ' + env.RELEASE_TAG + ' at ' + identity.commit, '', 'Manifest SHA-256 `' + digest + '`', '',
        ...packages.map(pkg => '- ' + pkg.name + (pkg.manual ? ' (owner stages first release)' : '') + ' `' + pkg.integrity + '`'), '',
      ].join('\n'));
      break;
    }
    case 'stage': {
      assert.equal(env.GITHUB_JOB, 'stage');
      const { packages } = await verifiedCandidate();
      if (env.GITHUB_RUN_ATTEMPT !== '1') {
        console.log('No automatic restaging on retries. Reconcile outstanding packages manually before registry verification.');
        break;
      }
      assert(env.ACTIONS_ID_TOKEN_REQUEST_URL && env.ACTIONS_ID_TOKEN_REQUEST_TOKEN, 'GitHub OIDC required');
      assert(!env.NPM_TOKEN && !env.NODE_AUTH_TOKEN && !env.NPM_ID_TOKEN, 'Use GitHub OIDC only');
      for (const pkg of await stagePlan(packages)) {
        if (pkg.manual) {
          console.log('First release requires owner staging of ' + pkg.filename);
          continue;
        }
        execFileSync('npm', ['stage', 'publish', join(candidate, 'npm', pkg.filename),
          '--registry=https://registry.npmjs.org/', '--access=public', '--ignore-scripts'], { stdio: 'inherit' });
      }
      break;
    }
    case 'verify':
      await verifiedCandidate();
      break;
    default: throw new Error('Unknown workflow action');
  }
}

if (process.argv[1] === import.meta.filename) await main(process.argv[2]);
