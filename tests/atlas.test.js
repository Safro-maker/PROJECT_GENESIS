'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/atlas.js');

test('geography is reproducible and seed dependent', () => {
  const geo = Atlas.generate('Elysium');
  const twin = Atlas.generate('Elysium');
  assert.deepEqual(twin.regions, geo.regions);
  assert.deepEqual(twin.cells, geo.cells);
  assert.notDeepEqual(Atlas.generate('Utopia').cells, geo.cells);
});

test('settlements have land, resources and connected routes across generation extremes', () => {
  for (const [seed, count, land] of [['Elysium', 16, .48], ['A', 24, .32], ['B', 8, .60], ['Генезис', 24, .60]]) {
    const { regions, cells, width, heightPx } = Atlas.generate(seed, count, land);
    const sizes = new Array(count).fill(0);
    let area = 0;
    for (const r of regions) {
      assert.equal(cells[Math.floor(r.x * width) + Math.floor(r.y * heightPx) * width], r.id);
      assert.equal(regions[r.id], r);
      assert.ok(r.area > 0);
      area += r.area;
      sizes[r.owner]++;
      for (const res of [r.food, r.ore, r.energy]) assert.ok(.4 <= res && res <= 1.7);
      for (const id of r.neighbors) assert.ok(id !== r.id && regions[id].neighbors.includes(r.id));
    }
    assert.ok(Math.abs(area - cells.length * land) < 1.01);
    assert.ok(sizes.every(n => n >= 4 && n <= 9));
    const reachable = new Set([0]);
    for (const node of reachable) regions[node].neighbors.forEach(id => reachable.add(id));
    assert.equal(reachable.size, regions.length);
  }
});
