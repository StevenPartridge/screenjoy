import assert from 'node:assert/strict';
import test from 'node:test';
import { createRandom, seedFrom } from '@screenjoy/runtime';
import { distance, surfaceAt } from '../packages/pocket-golf/dist/course.js';
import { generateHole, settingsFromAddress } from '../packages/pocket-golf/dist/generator.js';
import { islandFor } from '../packages/pocket-golf/dist/illustration.js';
import { courseView, duckPond, plantIsland, toWorld } from '../packages/pocket-golf/dist/island.js';

test('resizing keeps the island visible and pointer aiming aligned on both cameras', () => {
  const hole = generateHole({ seed: '2026' });
  for (const [width, height] of [[320, 240], [384, 760], [620, 620], [1920, 1080]]) {
    for (const putting of [false, true]) {
      const view = courseView(width, height, hole, putting);
      const project = ({ x, y }) => ({ x: view.x + x * view.scale, y: view.y + y * view.sy });
      if (putting) {
        assert.ok(Math.abs(project(hole.cup).x - width / 2) < 1e-8);
        assert.ok(view.scale > courseView(width, height, hole, false).scale * 2);
      } else {
        assert.ok(view.x > 0 && view.y > 0);
        const corner = project({ x: 256, y: 256 });
        assert.ok(corner.x < width && corner.y < height);
      }
      for (const point of [hole.tee, hole.cup, ...hole.validation.safeRoute]) {
        assert.ok(distance(toWorld(project(point), view), point) < 1e-8);
      }
    }
  }
});

test('scenery repeats from the shared address and respects each generator’s playable surfaces', () => {
  const names = new Set();
  for (const version of ['g1', 'g2', 'g3']) {
    for (const [index, layout] of ['straight', 'bend', 'dogleg', 'islands'].entries()) {
      const hole = generateHole({ seed: '2026', version, index, layout, hazards: 'water' });
      const original = structuredClone(hole);
      const replay = generateHole(settingsFromAddress(hole.id));
      const plants = plantIsland(hole, createRandom(seedFrom(hole.id)));
      assert.deepEqual(plants, plantIsland(replay, createRandom(seedFrom(replay.id))));
      names.add(islandFor(hole).name);
      assert.equal(islandFor(hole).name, islandFor(replay).name);
      assert.ok(plants.some(p => p.kind === 'landmark'));
      for (const p of plants) assert.equal(surfaceAt(p, hole), 'rough');
      const pond = duckPond(hole);
      if (pond) assert.equal(surfaceAt(pond, hole), 'water');
      assert.deepEqual(hole, original);
    }
  }
  assert.equal(names.size, 4);
});

test('the tour visits all six islands and keeps their decorations clear of play', () => {
  const visited = new Set();
  for (let index = 0; index < 6; index++) {
    const hole = generateHole({ seed: '2026', index });
    visited.add(islandFor(hole).name);
    const plants = plantIsland(hole, createRandom(seedFrom(hole.id)));
    assert.ok(plants.some(p => p.kind === 'landmark'));
    for (const plant of plants) assert.equal(surfaceAt(plant, hole), 'rough');
  }
  assert.equal(visited.size, 6);
});
