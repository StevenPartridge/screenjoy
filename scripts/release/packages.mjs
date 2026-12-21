import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
export const root = resolve(import.meta.dirname, '../..');
export async function packages(workspaces = resolve(root, 'packages')) {
  const entries = await readdir(workspaces, { withFileTypes: true });
  const directories = entries.filter(entry => entry.isDirectory());
  const result = await Promise.all(directories.map(async ({ name: directory }) => {
    const path = resolve(workspaces, directory);
    const manifest = JSON.parse(await readFile(resolve(path, 'package.json'), 'utf8'));
    return { directory, path, manifest };
  }));
  return result.sort((a,b) => a.directory === 'runtime' ? -1 : b.directory === 'runtime' ? 1 : a.directory.localeCompare(b.directory));
}
