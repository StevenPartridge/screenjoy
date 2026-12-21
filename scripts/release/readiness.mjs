import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { packages, root } from './packages.mjs';

const runtime = '@screenjoy/runtime';
const stableVersion = /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}$/;

export async function releasePlan() {
  const read = async file => JSON.parse(await readFile(resolve(root, file), 'utf8'));
  return {
    all: await packages(),
    workspace: await read('package.json'),
    lock: await read('package-lock.json'),
  };
}

// A local install containing every tarball can hide a missing dependency or
// fall back to a nested registry copy. Check the declared graph before packing.
export function packageBlockers({ all, workspace, lock }) {
  const { version, dependencies } = workspace;
  const locked = lock.packages;
  const issues = [];
  if (typeof version !== 'string' || !stableVersion.test(version)) issues.push('Set a stable workspace release version.');
  if (lock.version !== version || locked?.['']?.version !== version) {
    issues.push('Update the workspace version in package-lock.json.');
  }
  const names = new Set(all.map(p => p.manifest.name));
  if (!names.has(runtime)) issues.push(`Missing workspace: ${runtime}`);
  for (const name of Object.keys(dependencies)) {
    if (name.startsWith('@screenjoy/') && !names.has(name)) issues.push(`Missing workspace: ${name}`);
  }
  for (const { directory, manifest } of all) {
    const { name } = manifest;
    const location = `packages/${directory}`;
    const entry = locked?.[location];
    const link = locked?.[`node_modules/${name}`];
    if (name !== `@screenjoy/${directory}`) issues.push(`${location}: unexpected package name ${name}.`);
    if (manifest.version !== version) issues.push(`${name}: expected version ${version}.`);
    if (entry?.name !== name || entry?.version !== version || !link?.link || link.resolved !== location) {
      issues.push(`${name}: update its workspace entry and link in package-lock.json.`);
    }
    if (name === runtime) continue;
    if (dependencies[name] !== version || locked?.['']?.dependencies?.[name] !== version) {
      issues.push(`${name}: pin the workspace dependency to ${version} in package.json and package-lock.json.`);
    }
    if (manifest.dependencies?.[runtime] !== version || entry?.dependencies?.[runtime] !== version) {
      issues.push(`${name}: pin ${runtime} to exactly ${version} in dependencies and package-lock.json.`);
    }
  }
  return issues;
}

export function configBlockers(config, all) {
  const issues = [];
  if (config?.namespaceOwnershipConfirmed !== true) issues.push('Confirm npm namespace ownership in release.config.json.');
  if (config?.assetRightsConfirmed !== true) issues.push('Confirm ownership and redistribution rights for code and shipped assets.');
  if (config?.publicIdentityConfirmed !== true) issues.push('Confirm the public identity and repository destination.');
  if (!Array.isArray(config?.packages)) {
    return [...issues, 'List all release package names in release.config.json.'];
  }
  const remaining = new Set(all.map(p => p.manifest.name));
  for (const name of config.packages) {
    if (!remaining.delete(name)) issues.push(`Unknown or duplicate release package: ${name}`);
  }
  for (const name of remaining) issues.push(`Missing release package: ${name}`);
  return issues;
}

// Query public package metadata without credentials. A 404 for a previously
// published workspace could indicate a registry or routing problem.
export async function registryStatus({ name, version }, request = fetch) {
  const url = 'https://registry.npmjs.org/' + name.replace('/', '%2f');
  const response = await request(url, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
  if (response.status === 404 && name === '@screenjoy/atlas-quest' && (await response.json())?.error === 'Not found') {
    return 'new package';
  }
  if (response.status !== 200) throw new Error(`npm registry returned HTTP ${response.status}`);
  const data = await response.json();
  const latest = data?.['dist-tags']?.latest;
  if (data?.name !== name || typeof latest !== 'string' || !stableVersion.test(latest) || data.versions?.[latest]?.version !== latest) {
    throw new Error('invalid npm registry metadata');
  }
  if (Object.hasOwn(data.versions, version) || Object.hasOwn(data.time ?? {}, version)) {
    throw new Error(`version ${version} already published`);
  }
  if (latest.localeCompare(version, 'en', { numeric: true }) >= 0) {
    throw new Error(`version ${version} must be newer than npm latest ${latest}`);
  }
  return `latest ${latest}`;
}
