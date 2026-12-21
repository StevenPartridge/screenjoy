import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { packages } from '../scripts/release/packages.mjs';

test('build discovery ignores loose files and builds the runtime first', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'screenjoy-workspaces-'));
  t.after(() => rm(dir, { recursive: true }));
  await writeFile(join(dir, '.DS_Store'), '');
  for (const name of ['brick-maze', 'runtime']) {
    await mkdir(join(dir, name));
    await writeFile(join(dir, name, 'package.json'), JSON.stringify({ name }));
  }
  assert.deepEqual((await packages(dir)).map(p => p.manifest.name), ['runtime', 'brick-maze']);
});
