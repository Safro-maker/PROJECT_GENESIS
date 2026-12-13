'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {roadPlanner} = require('../src/atlas.js');
const cellAt = (geo, point) => Math.floor(point.x * geo.width) +
  geo.width * Math.floor(point.y * geo.heightPx);

test('geography is reproducible and seed dependent', () => {
  const geo = Atlas.generate('Elysium');
  const twin = Atlas.generate('Elysium');
  assert.deepEqual(twin.regions, geo.regions);
  assert.deepEqual(twin.cells, geo.cells);
  assert.notDeepEqual(Atlas.generate('Utopia').cells, geo.cells);
});

test('town locations are fixed, unique and on their own land even on one-cell islands', () => {
  for (const [seed,count,land] of [['Elysium',16,.48],['B',24,.32],['Генезис',8,.6]]) {
    const geo = Atlas.generate(seed,count,land);
    const initialRegions = structuredClone(geo.regions);
    const sites = Atlas.settlementSites(geo);
    assert.deepEqual(Atlas.settlementSites(geo),sites);
    assert.deepEqual(geo.regions,initialRegions);
    for (const r of geo.regions) {
      const points = [r,...sites[r.id]];
      assert.equal(points.length,4);
      assert.equal(new Set(points.map(p=>[p.x,p.y].join(','))).size,4);
      for (const p of points) assert.equal(geo.cells[cellAt(geo,p)],r.id);
    }
  }
});

test('roads connect both hubs and towns on continuous paths, preferring land over sea', () => {
  const geo=Atlas.generate();
  const {width:w,regions}=geo, sites=Atlas.settlementSites(geo);
  const find=roadPlanner(geo);
  for (const r of regions) {
    const neighbors=r.neighbors.filter(j=>j>r.id).map(j=>regions[j]);
    for (const b of [...neighbors,...sites[r.id]]) {
      const road=find(r,b);
      assert.equal(road[0],cellAt(geo,r));
      assert.equal(road.at(-1),cellAt(geo,b));
      assert.equal(new Set(road).size,road.length);
      for(let j=1;j<road.length;j++) {
        const u=road[j-1],v=road[j];
        assert.ok(Math.abs((v%w)-(u%w))<=1);
        assert.ok(Math.abs(Math.floor(v/w)-Math.floor(u/w))<=1);
      }
    }
  }
  const {heightPx:h}=geo;
  const a={x:7.5/w,y:10.5/h}, b={x:13.5/w,y:10.5/h};
  geo.cells.fill(0); geo.ridges.fill(0); geo.height.fill(0);
  geo.cells[10*w+10]=-1;
  const detour=find(a,b);
  assert.ok(detour.every(k=>geo.cells[k]===0));
  assert.deepEqual(find(a,b),detour);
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
