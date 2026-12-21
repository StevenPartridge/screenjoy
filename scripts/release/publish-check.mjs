import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root } from './packages.mjs';
import { configBlockers, packageBlockers, registryStatus, releasePlan } from './readiness.mjs';

const args = process.argv.slice(2);
if (args.some(arg => arg !== '--registry')) throw new Error('Usage: npm run release:check [-- --registry]');
const config = await readFile(resolve(root, 'release.config.json'), 'utf8').then(JSON.parse).catch(() => null);
const plan = await releasePlan();
const blockers = [...packageBlockers(plan), ...configBlockers(config, plan.all)];
const notice = await readFile(resolve(root, 'LICENSE'), 'utf8');
for (const { path, manifest } of plan.all) {
  const license = await readFile(resolve(path, 'LICENSE'), 'utf8').catch(() => '');
  if (manifest.license !== 'MIT' || license !== notice || !license || license.includes('COPYRIGHT HOLDER TO BE CONFIRMED')) {
    blockers.push(`${manifest.name}: include the complete workspace MIT copyright notice.`);
  }
  if (!manifest.repository?.url || !manifest.homepage || !manifest.bugs?.url) {
    blockers.push(`${manifest.name}: set repository, homepage, and bugs URLs.`);
  }
  if (manifest.private || manifest.publishConfig?.access !== 'public') {
    blockers.push(`${manifest.name}: expected a public npm package.`);
  }
}
if (!blockers.length && args.includes('--registry')) {
  const results = await Promise.allSettled(plan.all.map(({ manifest }) => registryStatus(manifest)));
  for (const [index, result] of results.entries()) {
    const { name, version } = plan.all[index].manifest;
    if (result.status === 'rejected') blockers.push(`${name}: ${result.reason.message}`);
    else console.log(`${name}@${version}: ${result.value}, target version absent on public npm.`);
  }
}
if (blockers.length) {
  console.error('Publication is blocked:\n' + blockers.map(x => `- ${x}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Release metadata is complete for ${plan.all.length} packages at ${plan.workspace.version}. Nothing published. Review tested artifacts and publish runtime first.`);
}
