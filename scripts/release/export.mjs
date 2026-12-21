import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { root } from './packages.mjs';

const allowed = [
  'site', 'compose.yaml', 'Dockerfile', '.dockerignore', 'vite.site.config.ts', 'wrangler.jsonc',
  'app', 'packages', 'public', 'scripts', 'build', 'worker', 'tests', '.github', 'docs',
  'README.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'LICENSE', 'package.json', 'package-lock.json',
  'tsconfig.json', 'tsconfig.package.json', 'vite.config.ts', 'next.config.ts', 'eslint.config.mjs',
  'postcss.config.mjs', '.node-version', '.gitignore', 'release.config.example.json',
];
const excluded = /^(?:dist|node_modules|outputs|agents|AGENTS\.md|chatgpt-auth\.ts|release\.config\.json|.*\.(?:pem|key|p12|pfx|tsbuildinfo))$/i;
const secretPatterns = [
  /(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{20,}/,
  /(?:npm_|glpat-|sk-|cfat_|cfut_)[A-Za-z0-9_-]{20,}/,
  // Also catch unprefixed credentials copied from Wrangler or npm configuration.
  /(?:cloudflare_api_token|cloudflare_api_key|cf_api_token|cf_api_key|oauth_token|refresh_token|_authToken)["']?\s*[:=]\s*["']?[A-Za-z0-9_+./=-]{20,}/i,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
  /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/,
  /[/\\](?:Users|home)[/\\]+[^/\\\s]+[/\\]/i,
  /appgprj_[a-z0-9]+/i,
];

const hosting = '.openai/hosting.json';

function included(name, topLevel) {
  return (topLevel || !name.startsWith('.')) && !excluded.test(name);
}

async function expectedFiles(directory, entries, inventoryPath) {
  // An extracted archive can be nested inside another checkout. Never use its parent's index.
  if (!(await readdir(directory)).includes('.git')) {
    if (!inventoryPath) throw new Error('Outside Git, supply a trusted source-export.json with --inventory.');
    const { inventory } = JSON.parse(await readFile(inventoryPath, 'utf8'));
    const files = new Map();
    for (const { path, sha256 } of inventory) {
      if (files.has(path) || !/^[a-f0-9]{64}$/.test(sha256)) throw new Error('Invalid source inventory.');
      files.set(path, sha256);
    }
    return files;
  }
  if (inventoryPath) throw new Error('Git checkouts must use the tracked inventory.');
  const tracked = execFileSync('git', ['--git-dir=.git', 'ls-files', '--cached', '-z'], {
    cwd: directory, encoding: 'utf8',
    env: { ...process.env, GIT_INDEX_FILE: undefined, GIT_WORK_TREE: undefined },
  });
  const files = new Map([[hosting, null]]);
  for (const path of tracked.split('\0')) {
    const parts = path.split('/');
    if (entries.includes(parts[0]) && parts.every((name, index) => included(name, index === 0))) {
      files.set(path, null);
    }
  }
  return files;
}

async function copyEntry(directory, destination, entry, expected) {
  const start = join(directory, entry);
  await cp(start, join(destination, entry), {
    recursive: true,
    async filter(source) {
      const name = basename(source);
      // Only explicitly allowed root entries can be dotfiles.
      if (!included(name, source === start)) return false;
      if (secretPatterns.some(pattern => pattern.test(name))) throw new Error('Potential secret in an export filename.');
      const info = await lstat(source);
      const path = relative(directory, source).split(sep).join('/');
      if (!info.isFile() && !info.isDirectory()) {
        throw new Error(`Symlinks and special files are excluded from the export: ${path}`);
      }
      if (info.isFile() && !expected.has(path)) throw new Error(`Untracked file in export: ${path}`);
      return true;
    },
  });
}

async function scan(directory, destination, inventory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await scan(path, destination, inventory);
      continue;
    }
    const name = relative(destination, path).split(sep).join('/');
    const data = await readFile(path);
    const text = data.toString('utf8');
    if (secretPatterns.some(pattern => pattern.test(text))) {
      throw new Error(`Export requires review. Possible token, private path or deployment identifier in ${name}`);
    }
    inventory.push({ path: name, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
  }
}

function pack(destination, archive, inventory) {
  // ustar omits extended attributes. Clear both numeric IDs and account names.
  const version = execFileSync('tar', ['--version'], { encoding: 'utf8' });
  const owners = version.startsWith('bsdtar') ? ['--uid=0', '--gid=0'] : ['--owner=0', '--group=0'];
  execFileSync('tar', [
    '-czf', archive, '--format=ustar', '--numeric-owner', ...owners, '-C', destination, '--null', '-T', '-',
  ], {
    env: { ...process.env, TAR_OPTIONS: '', COPYFILE_DISABLE: '1' },
    // Archive only the reviewed files, including names with spaces or newlines.
    input: inventory.map(({ path }) => `./${path}\0`).join(''),
  });
}

export async function exportSource(directory, entries = allowed, inventoryPath) {
  const output = join(directory, 'outputs/release');
  await mkdir(output, { recursive: true });
  const destination = await mkdtemp(join(output, 'source-'));
  const archive = `${destination}.tgz`;
  try {
    const expected = await expectedFiles(directory, entries, inventoryPath);
    for (const entry of entries) await copyEntry(directory, destination, entry, expected);
    await mkdir(join(destination, '.openai'));
    await writeFile(join(destination, hosting), JSON.stringify({ d1: null, r2: null }, null, 2) + '\n');
    const manifestPath = join(destination, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    delete manifest.scripts['db:generate'];
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

    const inventory = [];
    await scan(destination, destination, inventory);
    for (const { path, sha256 } of inventory) {
      const digest = expected.get(path);
      if (digest !== null && digest !== sha256) throw new Error(`Source inventory mismatch: ${path}`);
      expected.delete(path);
    }
    if (expected.size) throw new Error(`Missing file from export: ${expected.keys().next().value}`);
    pack(destination, archive, inventory);
    const report = {
      createdAt: new Date().toISOString(), destination, archive, historyIncluded: false, hostingIdentityIncluded: false,
      privacyScan: 'No matching common token, private path or project ID patterns. Human rights and identity review still required.',
      inventory,
    };
    await writeFile(join(output, 'source-export.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } catch (error) {
    await rm(destination, { recursive: true, force: true });
    await rm(archive, { force: true });
    throw error;
  }
}

if (process.argv[1] === import.meta.filename) {
  const { values } = parseArgs({ options: { inventory: { type: 'string' } } });
  const { destination, archive, inventory } = await exportSource(root, allowed, values.inventory);
  console.log(`Prepared ${inventory.length} reviewed-path files with no Git history or live hosting identifier.\nSnapshot: ${destination}\nArchive: ${archive}`);
}
