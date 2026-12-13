'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { observations, nearest, change, domain, linePath } = require('../src/analytics.js');

test('history windows end at the selected month and replace stale snapshots after edits', () => {
  const history = [0, 12, 24, 36, 48, 60, 72].map(month => ({month}));
  const edit = {month: 60, world: {gdp: 97}};
  const window = observations(history, edit, 3);
  assert.deepEqual(window.map(o => o.month), [24, 36, 48, 60]);
  assert.strictEqual(window.at(-1), edit);
  assert.deepEqual(observations(history, {month: 77}, 1), [{month: 72}, {month: 77}]);
  assert.deepEqual(observations(history, history[0]), [history[0]]);
  assert.equal(history.length, 7);
});

test('inspection uses elapsed months across downsampled years and a partial year', () => {
  const samples = [0, 48, 72, 84, 85].map(month => ({month}));
  for (const [month, index] of [[-1, 0], [24, 1], [70, 2], [81, 3], [84, 3], [84.75, 4], [86, 4]]) {
    assert.equal(nearest(samples, month), index);
  }
});

test('percentages and points have distinct baselines, with no fictitious pre-independence growth', () => {
  assert.equal(change([80, 100], true), 25);
  assert.equal(change([80, 100], false), 20);
  assert.equal(change([3, 0], true), -100);
  assert.equal(change([0, 0], true), 0);
  assert.equal(change([0, 7], true), null);
  assert.equal(change([undefined, 1, 2], false), null);
  assert.equal(change([4], false), null);
});

test('chart bounds remain usable for flat indices, missing years, tiny changes and discrete borders', () => {
  for (const values of [[0], [100, 100], [null, 90, 90.001], [1, 99.9], [0, 0.001], [undefined]]) {
    const {min, max, step} = domain(values, false, true);
    assert.ok(0 <= min && min < max && max <= 100 && step > 0);
    assert.ok(values.every(v => !Number.isFinite(v) || (min <= v && v <= max)));
  }
  const borders = domain([2, 3, 4], true, false);
  assert.equal(borders.step, 1);
});

test('new states start a new path and border changes are drawn as steps', () => {
  const path = values => linePath(values, i => 10 * i, v => 20 - v, true);
  assert.equal(path([1, 4, undefined, 7, 9]), 'M0,19H10V16M30,13H40V11');
  assert.equal(path([null, 5]), 'M10,15');
});
