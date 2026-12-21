import assert from 'node:assert/strict';
import test from 'node:test';
import example from '../release.config.example.json' with { type: 'json' };
import { configBlockers, packageBlockers, registryStatus, releasePlan } from '../scripts/release/readiness.mjs';

const plan = await releasePlan();
const { all } = plan;
const runtime = '@screenjoy/runtime';
const quest = '@screenjoy/atlas-quest';

test('the complete workspace and example release list agree, without granting approvals', () => {
  assert.deepEqual(packageBlockers(plan), []);
  assert.equal(all.length, 11);
  assert.equal(example.packages[0], runtime);
  assert(example.packages.includes(quest));
  assert.deepEqual(example.packages, all.map(p => p.manifest.name));
  assert.equal(configBlockers(example, all).length, 3);
});

test('release selection requires all packages exactly once and explicit confirmations', () => {
  const fixture = {
    ...example,
    namespaceOwnershipConfirmed: true,
    assetRightsConfirmed: true,
    publicIdentityConfirmed: true,
  };
  assert.deepEqual(configBlockers(fixture, all), []);
  assert.equal(configBlockers({ ...fixture, assetRightsConfirmed: 'false' }, all).length, 1);
  for (const missing of [quest, runtime]) {
    const packages = fixture.packages.filter(name => name !== missing);
    assert.deepEqual(configBlockers({ ...fixture, packages }, all), [`Missing release package: ${missing}`]);
  }
  for (const extra of [runtime, '@screenjoy/unknown']) {
    assert.equal(configBlockers({ ...fixture, packages: [...fixture.packages, extra] }, all).length, 1);
  }
  for (const packages of [null, [], 'invalid']) {
    assert(configBlockers({ ...fixture, packages }, all).length);
  }
});

test('a simultaneous install cannot mask missing or incompatible scene runtime pins', () => {
  const scene = all.find(p => p.manifest.name === quest);
  for (const pin of [undefined, '^0.2.0', '0.1.0']) {
    const copy = structuredClone(scene);
    copy.manifest.dependencies[runtime] = pin;
    const issues = packageBlockers({ ...plan, all: all.map(p => p === scene ? copy : p) });
    assert.match(issues.join('\n'), /atlas-quest: pin @screenjoy\/runtime to exactly/);
  }
});

test('release checks reject changes to one package, the workspace, or the lockfile alone', () => {
  const cases = [
    p => { p.all[0].manifest.version = '0.1.0'; },
    p => { p.all = p.all.filter(entry => entry.manifest.name !== quest); },
    p => { p.workspace.dependencies[quest] = '^0.2.0'; },
    p => { p.workspace.version = '00.2.0'; },
    p => { p.lock.packages['packages/atlas-quest'].dependencies[runtime] = '0.1.0'; },
    p => { delete p.lock.packages['node_modules/@screenjoy/runtime']; },
  ];
  for (const mutate of cases) {
    const copy = structuredClone(plan);
    mutate(copy);
    assert(packageBlockers(copy).length, String(mutate));
  }
});

const candidate = { name: runtime, version: '0.2.0' };
function registry(latest) {
  return {
    name: runtime,
    'dist-tags': { latest },
    versions: { [latest]: { version: latest } },
  };
}

test('public npm preflight distinguishes free, used, withdrawn and outdated versions', async () => {
  const available = await registryStatus(candidate, async (url, options) => {
    assert.equal(url, 'https://registry.npmjs.org/@screenjoy%2fruntime');
    assert.equal(options.redirect, 'error');
    assert(options.signal instanceof AbortSignal);
    return Response.json(registry('0.1.0'));
  });
  assert.equal(available, 'latest 0.1.0');
  for (const data of [registry('0.2.0'), { ...registry('0.1.0'), time: { '0.2.0': '2026-12-01' } }]) {
    await assert.rejects(registryStatus(candidate, async () => Response.json(data)), /already published/);
  }
  await assert.rejects(registryStatus(candidate, async () => Response.json(registry('0.10.0'))), /newer than/);
});

test('only a public npm package-not-found response for new Atlas Quest is accepted', async () => {
  const absent = async () => Response.json({ error: 'Not found' }, { status: 404 });
  const firstRelease = { ...candidate, name: quest };
  assert.equal(await registryStatus(firstRelease, absent), 'new package');
  await assert.rejects(registryStatus(candidate, absent), /HTTP 404/);
  for (const request of [
    async () => Response.json({ error: 'unknown' }, { status: 404 }),
    async () => Response.json({ error: 'Not found' }, { status: 503 }),
    async () => Response.json({}),
    async () => Response.json(registry('0.1.0')),
    async () => { throw new Error('timeout'); },
  ]) {
    await assert.rejects(registryStatus(firstRelease, request));
  }
});
